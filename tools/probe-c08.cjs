/* C08 打法对照：证明这一关的胜负在「放几架」上，不在「点得多快」上
 *
 * 四种打法：
 *   idle    —— 一架都不放，看空情自己漏（应该判负：突防超额）
 *   single  —— 只放 1 架出去拦，每批都尽力咬（应该判负：一机守不住三个方向）
 *   late    —— 放 3 架，但等敌机到内环才开始拦（应该判负或险胜：来不及）
 *   plan    —— 放 3 架，敌机一出现就按扇区分配（应该判胜）
 *
 * 运行：node tools/probe-c08.cjs
 */
'use strict';

const path = require('path');
const root = path.resolve(__dirname, '..');

global.window = global;
require(path.join(root, 'data/types.js'));
require(path.join(root, 'data/level8.js'));
const K = require(path.join(root, 'js/carrier.js'));
const LV = global.LEVEL8;

function mk() { return new K.World(LV); }

/* 推进时间，同时顺带调度拦截。
 *
 * 这一步是 probe 能不能反映玩家水平的关键：如果只在「全部弹射完」之后才开始
 * 拦截，那它会因为自己的顺序而输——真人不会看着敌机推到底还在排队等弹射器。
 * 所以每一个等状态的循环里都挂一层 dispatch。 */
let PUMP = null;
function step(w, n) {
  for (let i = 0; i < n; i++) { if (PUMP) PUMP(w); if (w.over) return; w.step(1 / 30); }
}

function waitFor(w, ac, states, maxSec) {
  const t0 = w.t;
  while (w.t - t0 < maxSec) {
    if (states.indexOf(ac.state) >= 0) return true;
    if (PUMP) PUMP(w);
    w.step(1 / 30);
    if (w.over) return false;
  }
  return false;
}

/* 把一架推到指定弹射器并放飞。返回是否成功。
 *
 * 折叠翼机型（预警机）要额外两步：它开局是折着的（能滑行），
 * 到弹射位必须展开才放得出去。这两步不是繁琐，是这一关的成本本身：
 * 整备 10 秒 + 折翼滑行 5 m/s + 展开 3 秒，全都要花在同一个 270 秒里。 */
function pushOut(w, ac, catId, log) {
  if (ac.fuel < 100) {
    if (!w.order(ac, 'F').ok) { log.push('orderF fail: ' + ac.callsign); return false; }
    if (!waitFor(w, ac, ['ready'], 90)) { log.push('fuel timeout: ' + ac.callsign); return false; }
  }
  if (!w.isPrepped(ac)) {
    if (!w.order(ac, 'W').ok) { log.push('orderW fail: ' + ac.callsign); return false; }
    if (!waitFor(w, ac, ['ready'], 90)) { log.push('prep timeout: ' + ac.callsign); return false; }
  }
  const oc = w.order(ac, catId);
  if (!oc.ok) { log.push('orderCat fail(' + catId + '): ' + oc.msg); return false; }
  if (!waitFor(w, ac, ['atCat'], 200)) { log.push('taxi timeout: ' + ac.callsign); return false; }
  if (ac.folded) {
    const fr = w.setFold(ac, false);
    if (!fr.ok) { log.push('unfold fail: ' + fr.msg); return false; }
    if (!waitFor(w, ac, ['atCat'], 12)) { log.push('unfold timeout: ' + ac.callsign); return false; }
  }
  const r = w.launch(ac);
  log.push('launch ' + ac.short + ' @' + w.t.toFixed(1) + ' → ' + (r.ok ? 'ok' : r.msg));
  if (!r.ok) return false;
  return waitFor(w, ac, ['airborne'], 10);
}

/* 从机库把提上来（v4 在机库里，只有 plan/late 打法会用到） */
function pullUp(w, ac, log) {
  const r = w.callElevator(ac);
  if (!r.ok) { log.push('elevator fail: ' + r.msg); return false; }
  if (!waitFor(w, ac, ['parked'], 40)) { log.push('elevator timeout'); return false; }
  log.push('elevator ' + ac.short + ' @' + w.t.toFixed(1));
  return true;
}

/* 给一架在空中的飞机挑一个目标：优先同扇区、其次环数最少。
 * 这是「会玩」的核心动作，也是 plan 与 late 的差别所在。
 * 雷达没发现的目标不能派——这一条把「先放预警机」推到了调度之前。 */
function pickTarget(w, ac) {
  const A = w.airStatus();
  if (!A) return null;
  let best = null, bestScore = 1e9;
  for (const e of A.inbound) {
    if (e.state !== 'inbound' || e.by) continue;
    if (!w.seen(e)) continue;
    const same = ac.sector === e.sector ? 0 : 1;
    /* 同扇区优先；同扇区里挑最靠内的（最危险）。跨扇区要转场，能不去就不去。 */
    const score = same * 100 + e.ring * 10 + e.prog;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

/* 一轮拦截调度：让所有空闲的空中飞机去咬目标。
 * late 打法的差别就在这里——它不肯提前调度，非要等敌机推进到中环才动。 */
function dispatch(w, onlyThreat, log) {
  const A = w.airStatus();
  if (!A || A.leakedOut) return;
  const free = w.airFriendlies().filter(a => a.ord > 0 && a.transit <= 0);
  for (const ac of free) {
    const e = pickTarget(w, ac);
    if (!e) continue;
    /* 只肯打已经推到中环的：这才是「晚拦」而不是「不拦」。
     * 注意不能写 e.ring > 0 —— 最内环一到就判突防，那种写法下
     * 这架飞机永远没有可打的目标，late 就退化成 idle，
     * 测出来的差别是假的（看起来输，其实根本没参战）。 */
    if (onlyThreat && e.ring > 1) continue;
    const r = w.intercept(ac.id, e.id);
    if (r.ok && log && onlyThreat) log.push('late 拦截 ' + ac.short + ' → ' + (e.sector + 1) + ' 号扇区 @' + w.t.toFixed(1));
  }
}

function settle(w, guard) {
  let n = 0;
  while (!w.over && n++ < (guard || 12000)) { if (PUMP) PUMP(w); if (w.over) break; w.step(1 / 30); }
  return w;
}

function summarize(tag, w, out) {
  const A = w.airStatus();
  console.log('\n== ' + tag + ' ==');
  out.forEach(l => console.log('   ' + l));
  console.log('   结果 ' + (w.over ? (w.won ? '胜' : '负') : '未结束') +
    ' t=' + w.t.toFixed(1) + '/' + w.level.timeLimit +
    ' 放出=' + w.launched + ' 击落=' + (A ? A.kills : 0) +
    ' 未命中=' + (A ? A.misses : 0) + ' 突防=' + (A ? A.leaked : 0) + '/' + (A ? A.maxLeak : 0) +
    ' 事故=' + w.incidents);
  if (A) {
    console.log('   空情 在空=' + A.live + ' 交战=' + A.engaged +
      ' 已开波=' + (A.allFired ? '是' : '否') + ' 清空=' + (A.cleared ? '是' : '否'));
  }
  return A;
}

/* ---- 打法 0：一架都不放 ---- */
function runIdle() {
  const w = mk(), out = [];
  out.push('全程不弹射');
  PUMP = null;
  return { w: settle(w), out };
}

/* 统一收尾：弹射做完之后 PUMP 不能清掉——
 * 清掉就等于「放完飞机就不管了」，五种打法会全部退化成同一件事：
 * 谁都没去拦截，结果只差在弹射顺序上。
 * 这里曾经就是这么写的，于是 plan 与 late 连未命中次数都一模一样，
 * 看起来像「迟拦没有代价」，实际是两条都没拦。 */
function finish(w, out) {
  const r = settle(w);
  PUMP = null;
  return { w: r, out: out };
}

/* ---- 打法 1：只放 1 架 ---- */
function runSingle() {
  const w = mk(), out = [];
  step(w, 1);
  /* 边上弹边调度：一架也要尽量拦，否则输在自己没派机上而不是牌不够 */
  PUMP = (ww) => { if (ww === w) dispatch(ww, false, null); };
  pushOut(w, w.aircraftById('v1'), 'C1', out);
  return finish(w, out);
}

/* ---- 打法 2：按正解顺序放出全部，但等到中环才拦 ---- */
function runLate() {
  const w = mk(), out = [];
  step(w, 1);
  /* late 的差别只在门槛：非要等敌机推到中环才肯派机。
   * 它照样会边弹射边调度，所以它输的原因是「太晚」，不是「顺序错」。 */
  PUMP = (ww) => { if (ww === w) dispatch(ww, true, out); };
  launchPlan(w, out);
  out.push('升空 ' + w.launched + ' 架 @' + w.t.toFixed(1));
  return finish(w, out);
}

/* ---- 打法 3：按正解顺序放出全部，一起来就派 ---- */
function launchPlan(w, out, pumpFn) {
  const guard = w.aircraft.filter(a => a.spec && a.spec.relay);
  const fighters = w.aircraft.filter(a => !(a.spec && a.spec.relay));
  /* 预警机只能上 1 号位，先占住 */
  for (const g of guard) pushOut(w, g, 'C1', out);
  const cats = ['C1', 'C3'];
  let i = 0;
  for (const f of fighters) {
    if (f.hangar && f.state === 'hangar') { if (!pullUp(w, f, out)) continue; }
    pushOut(w, f, cats[i % cats.length], out);
    i++;
  }
}

/* ---- 打法 4：不放预警机，只放战斗机 ----
 *
 * 这是这一关真正的对照组。如果「三架战斗机不放眼睛」也能赢，
 * 那预警机就是个可选项，这一关白设计。
 * 三架战斗机各 2 枚弹 = 6 枚，对 5 架敌机，弹药其实是够的——
 * 所以它输（如果输）只可能输在「看不见」和「换不过来」上。 */
function runNoGuard() {
  const w = mk(), out = [];
  step(w, 1);
  PUMP = (ww) => { if (ww === w) dispatch(ww, false, null); };
  const fighters = w.aircraft.filter(a => !(a.spec && a.spec.relay));
  const cats = ['C1', 'C3'];
  let i = 0;
  for (const f of fighters) {
    if (f.hangar && f.state === 'hangar') { if (!pullUp(w, f, out)) continue; }
    pushOut(w, f, cats[i % cats.length], out);
    i++;
  }
  out.push('升空 ' + w.launched + ' 架（无预警机）@' + w.t.toFixed(1));
  return finish(w, out);
}

function runPlan() {
  const w = mk(), out = [];
  step(w, 1);
  /* 顺序有讲究：预警机先上天，之后每一架战斗机换方向都能抄近路；
   * 它只能上 1 号位，所以要第一个占住——排在后面就得重新排队。
   * 同时全程挂调度：边弹边拦才是真人打法。 */
  PUMP = (ww) => { if (ww === w) dispatch(ww, false, null); };
  launchPlan(w, out);
  out.push('升空 ' + w.launched + ' 架 @' + w.t.toFixed(1));
  return finish(w, out);
}

console.log('C08 空中警戒 · 打法对照');
console.log('空域 ' + LV.air.sectors + ' 扇区 × ' + LV.air.rings + ' 环，' +
  '每环 ' + LV.air.bandTime + ' s，交战 ' + LV.air.engageTime + ' s，' +
  '转场 ' + LV.air.sectorTime + ' s，命中率 ' + LV.air.pHit +
  '，容许突防 ' + LV.air.maxLeak);
console.log('来袭 ' + LV.air.waves.length + ' 批共 ' +
  LV.air.waves.reduce((s, x) => s + x.count, 0) + ' 架');

const r0 = runIdle();   const a0 = summarize('idle   一架不放', r0.w, r0.out);
const r1 = runSingle(); const a1 = summarize('single 只放 1 架', r1.w, r1.out);
const r2 = runLate();   const a2 = summarize('late   全放·到内环才拦', r2.w, r2.out);
const r5 = runNoGuard();const a5 = summarize('noguard 全放·不放预警机', r5.w, r5.out);
const r3 = runPlan();   const a3 = summarize('plan   先放预警机·一起来就派', r3.w, r3.out);

/* ---- 判定：五种打法必须拉开差距 ---- */
console.log('\n---- 判定 ----');
let fail = 0;
function ck(name, cond) {
  console.log((cond ? '  PASS ' : '  FAIL ') + name);
  if (!cond) fail++;
}

ck('一架不放必判负', r0.w.over && !r0.w.won);
ck('一架不放会突防超额', a0 && a0.leaked > a0.maxLeak);
ck('只放 1 架判负', r1.w.over && !r1.w.won);
ck('只放 1 架拦不全', a1 && a1.kills < 5);
ck('只放 1 架但确实拦到过', a1 && a1.kills >= 1);
/* 到内环才拦：它照样边弹边调度，只是每次都要等到最内环才肯动。
 * 这一关的时限必须让它过不去——否则「越早发现越好」就成了口号。 */
ck('到内环才拦过不去', r2.w.over && !r2.w.won);
/* 不放预警机是这一关真正的对照组：
 * 三架战斗机的弹药是够的，它若输只能输在看不见、换不过来。 */
ck('不放预警机过不去', r5.w.over && !r5.w.won);
ck('正解判胜', r3.w.over && r3.w.won);
ck('正解突防不超额', a3 && a3.leaked <= a3.maxLeak);
ck('正解空情清空', a3 && a3.cleared);
ck('正解放出 3 架', r3.w.launched >= 3);
ck('正解确实用了预警机', r3.w.guardUp >= 1);

/* 同一 seed 同打法必须同结果：复盘的前提 */
const r3b = runPlan();
ck('同 seed 结果可复现', r3b.w.won === r3.w.won && r3b.w.t.toFixed(1) === r3.w.t.toFixed(1));

/* 突防会封锁弹射器 */
const w4 = mk();
w4.t = 60;
const leaked = w4.air.waves[0];
leaked.fired = true;
w4.air.inbound.push({ id: 'eX', sector: 1, ring: 0, prog: 0.99, off: 0, state: 'inbound', by: null, timer: 0 });
w4.step(1);
ck('突防会封掉一台弹射器', w4.nodes.filter(n => n.blocked).length >= 1);

console.log(fail === 0 ? '\n全部通过' : '\n有 ' + fail + ' 项失败');
process.exit(fail === 0 ? 0 : 1);
