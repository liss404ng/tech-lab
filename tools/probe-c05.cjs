/* C05 打法对照：证明「先放轻的、重的要折翼挪位」这一串动作是必要的
 *
 * 三种打法：
 *   naive    —— 谁在弹射位近就先放谁（不折翼、不清尾流），看会不会卡住
 *   no-fold  —— 不折翼，直接推预警机上弹射位
 *   plan     —— 先放两架战斗机，再折翼、挪走 P5、展开、放两架预警机
 *
 * 运行：node tools/probe-c05.cjs
 */
'use strict';

const path = require('path');
const root = path.resolve(__dirname, '..');

global.window = global;
require(path.join(root, 'data/types.js'));
require(path.join(root, 'data/level5.js'));
const K = require(path.join(root, 'js/carrier.js'));
const LV = global.LEVEL5;

function mk() { return new K.World(LV); }

function step(w, n) { for (let i = 0; i < n; i++) w.step(1 / 30); }

/* 等到某架飞机进入某状态；超时返回 false */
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

/* 一架飞机从当前位置整备到弹射位并放飞 */
function pushOut(w, ac, catId) {
  const log = [];
  if (ac.spec.fold && !ac.folded) {
    const r = w.setFold(ac, true);
    log.push('fold:' + r.msg);
    if (!r.ok) return { ok: false, log };
  }
  if (ac.fuel < 100) {
    if (!w.order(ac, 'F').ok) return { ok: false, log: log.concat('orderF fail') };
    if (!waitFor(w, ac, ['ready'], 90)) return { ok: false, log: log.concat('fuel timeout') };
    log.push('fuel');
  }
  if (ac.ord < 2) {
    if (!w.order(ac, 'W').ok) return { ok: false, log: log.concat('orderW fail') };
    if (!waitFor(w, ac, ['ready'], 90)) return { ok: false, log: log.concat('arm timeout') };
    log.push('arm');
  }
  /* 跑道滑行必须折着翼；到了弹射位再展开 */
  if (ac.spec.fold && !ac.folded) {
    const r = w.setFold(ac, true);
    log.push('refold:' + r.ok);
    if (!r.ok) return { ok: false, log };
  }
  if (!w.order(ac, catId).ok) return { ok: false, log: log.concat('orderCat fail:' + catId) };
  if (!waitFor(w, ac, ['atCat'], 160)) return { ok: false, log: log.concat('taxi timeout') };
  log.push('atCat');
  if (ac.spec.fold && ac.folded) {
    const r = w.setFold(ac, false);
    log.push('unfold:' + r.ok);
    if (!r.ok) return { ok: false, log };
  }
  const r = w.launch(ac);
  log.push('launch:' + (r.ok ? 'ok' : r.msg));
  if (!r.ok) return { ok: false, log };
  if (!waitFor(w, ac, ['airborne'], 10)) return { ok: false, log: log.concat('launch timeout') };
  log.push('air');
  return { ok: true, log };
}

/* 把 P5 上的重型机挪到尾流区外的停机位。
 * 注意：目标停机位必须不在 1 号位尾流里（z<54 之外），
 * 也要在滑行路线上真的可达，所以按顺序试。 */
function clearP5(w) {
  const v4 = w.aircraftById('v4');
  if (!v4) return 'no v4';
  if (!v4.spec.fold) return 'no fold';
  if (!v4.folded) { const r = w.setFold(v4, true); if (!r.ok) return 'fold:' + r.msg; }
  const spots = ['P1', 'P2', 'P3'];
  for (const s of spots) {
    if (s === v4.node) continue;
    const r = w.order(v4, s);
    if (!r.ok) continue;
    if (waitFor(w, v4, ['parked'], 160)) return 'moved to ' + s;
    return 'taxi stuck';
  }
  return 'no free spot';
}

function run(mode) {
  const w = mk();
  const out = [];
  const [v1, v2] = byCall(w, '游隼');
  const [e1, e2] = byCall(w, '哨兵');

  if (mode === 'naive') {
    /* 谁近先放：不动折叠翼，不清尾流，直接推最近的那架 */
    out.push(pushOut(w, e2, 'C1'));
  } else if (mode === 'no-fold') {
    /* 只漏一步：先把机翼展开（以为「要飞就得先展开」），再推去加油位。
     * 这时 order 必须被折翼规则拦下来——展着机翼滑行会刮到停机位。 */
    const u = w.setFold(e2, false);
    out.push('unfold first: ' + (u.ok ? 'ok' : u.msg));
    const r = w.order(e2, 'F');
    out.push('order F with wings out: ' + (r.ok ? 'ok（不该通过）' : r.msg));
  } else {
    /* 正解：先两架战斗机（第一波，都走 1 号位——2 号位的尾流正好罩着 P5 那架预警机），
     * 再把 P5 挪走，等第二波窗口放两架预警机 */
    step(w, 1);
    out.push(pushOut(w, v1, 'C1'));
    out.push(pushOut(w, v2, 'C1'));
    out.push('wave1 got=' + w.waves[0].got);
    out.push(clearP5(w));
    /* 等第二波窗口打开 */
    const wk = w.waves[1];
    while (w.t < wk.from) { w.step(1 / 30); if (w.over) break; }
    out.push(pushOut(w, e1, 'C1'));
    out.push(pushOut(w, e2, 'C1'));
    out.push('wave2 got=' + w.waves[1].got);
  }
  /* 最后一架弹射要 4 s 才离舰，判胜闸门会等它；推进到结算为止 */
  let guard = 0;
  while (!w.over && guard++ < 4000) w.step(1 / 30);
  return { w, out };
}

function summarize(tag, r) {
  const w = r.w;
  console.log('\n== ' + tag + ' ==');
  for (const line of r.out) {
    if (typeof line === 'string') console.log('   ' + line);
    else console.log('   ' + line.log.join(' | '));
  }
  console.log('   结果 ' + (w.over ? (w.won ? '胜' : '负') : '未结束') +
    ' t=' + w.t.toFixed(1) + '/' + w.level.timeLimit +
    ' 放出=' + w.launched + ' 白放=' + w.wasted + ' 错过=' + w.missed +
    ' 事故=' + w.incidents);
  console.log('   波次 ' + w.waves.map((x, i) => (i + 1) + ':' + x.got + '/' + x.need + (x.failed ? '(失败)' : '')).join('  '));
}

const naive = run('naive');
summarize('naive 不管折翼和尾流', naive);
const nofold = run('no-fold');
summarize('no-fold 展开机翼就想滑行', nofold);
const plan = run('plan');
summarize('plan 先轻后重', plan);

const noFoldBlocked = nofold.out.some(s => typeof s === 'string' &&
  s.indexOf('先折起来') >= 0);
const ok = plan.w.over && plan.w.won && plan.w.missed === 0 && noFoldBlocked &&
  !naive.w.won;
console.log('\n折翼闸门 ' + (noFoldBlocked ? '有效' : '失效'));
console.log(ok ? '达标：正解可通关，两种偷懒打法都过不去。' : '未达标：需要调整关卡参数。');
process.exit(ok ? 0 : 1);
