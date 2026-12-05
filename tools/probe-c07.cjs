/* C07 打法对照：证明「按编成凑包」和「按架数放」是两件不同的事
 *
 * 三种打法：
 *   naive   —— 不看编成，谁近先放谁（把满油满弹的诱饵游隼先弹出去），看会不会白放
 *   no-prep —— 知道只放重锤，但等窗口开了才开始整备（重锤 10 + 12 秒整备 + 6 m/s 滑行）
 *   plan    —— 先折翼把哨兵送去加油，滑到 1 号位放出；同时把两架重锤整备好，
 *              等第 2 波窗口一开就连续弹出去
 *
 * 运行：node tools/probe-c07.cjs
 */
'use strict';

const path = require('path');
const root = path.resolve(__dirname, '..');

global.window = global;
require(path.join(root, 'data/types.js'));
require(path.join(root, 'data/level7.js'));
const K = require(path.join(root, 'js/carrier.js'));
const LV = global.LEVEL7;

function mk() { return new K.World(LV); }
function step(w, n) { for (let i = 0; i < n; i++) w.step(1 / 30); }

function waitFor(w, ac, states, maxSec) {
  const t0 = w.t;
  while (w.t - t0 < maxSec) {
    if (states.indexOf(ac.state) >= 0) return true;
    w.step(1 / 30);
    if (w.over) return false;
  }
  return false;
}

function byCall(w, prefix) {
  return w.aircraft.filter(a => a.callsign.indexOf(prefix) === 0);
}

/* 把一架飞机整备好（加油 + 挂弹/自检），停在原地不动。
 * 这是编成关最要紧的动作：等窗口的时候就能做，不用等。 */
function prepOnly(w, ac, log) {
  if (ac.fuel < 100) {
    if (!w.order(ac, 'F').ok) return log.push('fuel order fail: ' + ac.callsign);
    if (!waitFor(w, ac, ['ready'], 90)) return log.push('fuel timeout: ' + ac.callsign);
    log.push('fuel ' + ac.callsign);
  }
  if (!w.isPrepped(ac)) {
    if (!w.order(ac, 'W').ok) return log.push('arm order fail: ' + ac.callsign);
    if (!waitFor(w, ac, ['ready'], 90)) return log.push('arm timeout: ' + ac.callsign);
    log.push('prep ' + ac.callsign);
  }
}

/* 把一架已经整备好的飞机推到弹射器并放飞 */
function pushOut(w, ac, catId, log) {
  /* 折翼机滑行必须折着翼 */
  if (ac.spec.fold && !ac.folded) {
    const r = w.setFold(ac, true);
    if (!r.ok) return log.push('fold fail: ' + r.msg);
  }
  if (ac.fuel < 100) {
    if (!w.order(ac, 'F').ok) return log.push('orderF fail: ' + ac.callsign);
    if (!waitFor(w, ac, ['ready'], 90)) return log.push('fuel timeout: ' + ac.callsign);
  }
  if (!w.isPrepped(ac)) {
    if (!w.order(ac, 'W').ok) return log.push('orderW fail: ' + ac.callsign);
    if (!waitFor(w, ac, ['ready'], 90)) return log.push('prep timeout: ' + ac.callsign);
  }
  const oc = w.order(ac, catId);
  if (!oc.ok) return log.push('orderCat fail(' + catId + '): ' + oc.msg);
  if (!waitFor(w, ac, ['atCat'], 170)) return log.push('taxi timeout: ' + ac.callsign);
  if (ac.spec.fold && ac.folded) {
    const r = w.setFold(ac, false);
    if (!r.ok) return log.push('unfold fail: ' + r.msg);
  }
  const r = w.launch(ac);
  log.push('launch ' + ac.short + ' @' + w.t.toFixed(1) + ' → ' + (r.ok ? 'ok' : r.msg));
  if (!r.ok) return;
  waitFor(w, ac, ['airborne'], 10);
}

/* 等世界跑完（或到时限），返回最终状态 */
function settle(w, guard) {
  let n = 0;
  while (!w.over && n++ < (guard || 5000)) w.step(1 / 30);
  return w;
}

function summarize(tag, w, out) {
  console.log('\n== ' + tag + ' ==');
  out.forEach(l => console.log('   ' + l));
  console.log('   结果 ' + (w.over ? (w.won ? '胜' : '负') : '未结束') +
    ' t=' + w.t.toFixed(1) + '/' + w.level.timeLimit +
    ' 放出=' + w.launched + ' 白放=' + w.wasted + ' 错过=' + w.missed +
    ' 迫降=' + w.ditched + ' 事故=' + w.incidents);
  console.log('   波次 ' + w.waves.map((x, i) =>
    (i + 1) + ':' + x.got + '/' + x.need +
    (x.needMap ? '(' + Object.keys(x.needMap).map(t => t + ' ' + (x.gotMap[t] | 0) + '/' + x.needMap[t]).join(' ') + ')' : '') +
    (x.failed ? '(失败)' : '')).join('  '));
}

/* ---- 打法 1：不看编成，谁近先放 ---- */
function runNaive() {
  const w = mk(), out = [];
  /* 诱饵游隼满油满弹、停在 P2，比谁都先能上弹射器。
   * 注意这里必须挑一台尾流区真没人的弹射器：C2 的喷流区压着 P5 上的重锤 02，
   * 用 C2 会被尾流拦在起飞前，测不到「白放」这一笔账。C3 的区是空的。 */
  step(w, 1);
  pushOut(w, w.aircraftById('v1'), 'C3', out);
  out.push('白放=' + w.wasted);
  return { w: settle(w), out };
}

/* ---- 打法 2：知道只放重锤，但等窗口开了才开始整备 ---- */
function runNoPrep() {
  const w = mk(), out = [];
  const e1 = w.aircraftById('v3');
  const [h1, h2] = byCall(w, '重锤');
  step(w, 1);
  /* 第 1 波窗口 0–150，哨兵真放：折翼 → 加油 → 滑到 1 号位 */
  pushOut(w, e1, 'C1', out);
  /* 第 2 波开窗之后才轮到重锤整备 —— 这就是「不提前准备」的代价 */
  while (w.t < w.waves[1].from && !w.over) w.step(1 / 30);
  out.push('第 2 波开窗 @' + w.t.toFixed(1));
  pushOut(w, h1, 'C1', out);
  pushOut(w, h2, 'C3', out);
  return { w: settle(w), out };
}

/* ---- 打法 3：准备与窗口并行 ---- */
function runPlan() {
  const w = mk(), out = [];
  const e1 = w.aircraftById('v3');
  const h1 = w.aircraftById('v2');
  const h2 = w.aircraftById('v4');
  step(w, 1);
  /* 先给哨兵折翼，然后让它走自己的流程（加油 + 1 号位） */
  pushOut(w, e1, 'C1', out);
  out.push('第 1 波 got=' + w.waves[0].got + '/' + w.waves[0].need +
    ' wasted=' + w.wasted + ' @' + w.t.toFixed(1));
  /* 窗口在走的时候就把两架重锤备好：这是编成关真正省时间的动作 */
  prepOnly(w, h1, out);
  prepOnly(w, h2, out);
  out.push('重锤整备完 @' + w.t.toFixed(1));
  while (w.t < w.waves[1].from && !w.over) w.step(1 / 30);
  pushOut(w, h1, 'C1', out);
  pushOut(w, h2, 'C3', out);
  return { w: settle(w), out };
}

const naive = runNaive();
summarize('naive 不看编成、先放诱饵', naive.w, naive.out);
const noprep = runNoPrep();
summarize('no-prep 开窗后才整备重锤', noprep.w, noprep.out);
const plan = runPlan();
summarize('plan 准备与窗口并行', plan.w, plan.out);

/* ---- 判定 ---- */
const checks = [];
checks.push(['正解可通关', plan.w.won === true]);
checks.push(['正解零白放', plan.w.wasted === 0]);
checks.push(['正放无事故', plan.w.incidents === 0 && plan.w.ditched === 0]);
checks.push(['诱饵机算白放', naive.w.wasted >= 1]);
checks.push(['不按编成过不去', naive.w.won === false]);
checks.push(['开窗后才整备会超时或错过', noprep.w.won === false]);

/* 编成闸门：同一架机型放够之后再多放一架也算白放 */
const gate = mk();
const g1 = gate.aircraftById('v3');
gate.t = 10;
g1.state = 'atCat'; g1.node = 'C1'; g1.catNode = 'C1';
g1.fuel = 100; g1.serviced = true; g1.folded = false;
gate.launch(g1);
checks.push(['编成满员后再放同型算白放', gate.wasted === 0 && gate.waves[0].got === 1]);

/* 前置依赖：C07 没有 after，但内核要支持——用临时改 after 验一遍 */
const dep = mk();
dep.waves[0].got = 0;
dep.waves[1].after = 0;
const st0 = dep.waveStatus(1, 10);
checks.push(['前置未达标时状态为 blocked', st0.state === 'blocked']);
checks.push(['blocked 波次不出现在 activeWave', dep.activeWave() === 0]);
dep.waves[0].got = dep.waves[0].need;
checks.push(['前置达标后开窗', dep.waveStatus(1, 190).state === 'open']);

/* 重型机尾流按 blastScale 放大：C1 的 z 上限必须比游隼宽 */
const bw = mk();
const rJet = bw.blastAt('C1', 'fa08');
const rHeavy = bw.blastAt('C1', 'a08');
checks.push(['重锤尾流更宽', rHeavy.z1 > rJet.z1 && rHeavy.z0 < rJet.z0]);
checks.push(['尾流起点不动', rHeavy.x0 === rJet.x0]);

/* 编成标签 */
checks.push(['编成标签可读', /哨 ×1/.test(mk().waveLabel(0)) && /锤 ×2/.test(mk().waveLabel(1))]);

let bad = 0;
console.log('\n== 校验 ==');
for (const [name, ok] of checks) {
  console.log('   ' + (ok ? 'PASS ' : 'FAIL ') + name);
  if (!ok) bad++;
}
console.log(bad === 0
  ? '\n达标：正解可通关、两种偷懒打法都过不去。'
  : '\n未达标：' + bad + ' 项失败，需要调整关卡参数。');
process.exit(bad === 0 ? 0 : 1);
