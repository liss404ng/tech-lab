/* C10「毕业考」体检：四种打法各跑一遍，确认这一关「五幕课全学会才能毕业」。
 *
 *   ① full       正解：五幕全做——流水线弹射、着火就派损管、夜幕开灯、
 *                等波次窗口再放、空中带弹就拦。应该五幕全过、毕业。
 *   ② nolight    幕 3 偷懒：不开光学助降灯。夜里 canApproach 全被拒，
 *                三架在等待航线上把油烧干——夜幕回收那一课没学会，卡死在幕 3。
 *   ③ lazywave   幕 4 偷懒：窗口开着也不整备不弹射。窗口 170 秒关闭时
 *                编成还是 0/2——「窗口不会等你」，卡死在幕 4。
 *                （「窗前白放」试过，不成立：整备加油挂弹滑行加起来
 *                五六十秒，飞机根本赶不在窗口打开前备好——这本身就是
 *                一个值得写进教师手册的发现：这一幕的白放只能靠机型错，
 *                而本幕三架全是隼，所以真正的坑只有「磨蹭」。）
 *   ④ nointercept 幕 5 偷懒：只管放、不管拦。漏网超过 maxLeak，
 *                防空判胜条件永远凑不齐——卡死在幕 5。
 *
 * 跑法：node tools/probe-c10.cjs
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.resolve(__dirname, '..');
var sandbox = { window: {}, console: console, Math: Math };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
['data/level10.js', 'js/carrier.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});

var K = sandbox.window.CARRIER;
var lv = sandbox.window.LEVEL10;
var DT = 0.1;

/* 与 check.cjs 同一款自动驾驶，外加三个「偷懒开关」：
 *   noLight      夜幕不开灯（幕 3 的课没学会）
 *   lazyWave     波次窗口开着也不动（幕 4 的课没学会）
 *   noIntercept  空中带弹也不拦（幕 5 的课没学会）
 * 关掉开关，其余行为与正解完全一致——这样失败只能归因于那一课。 */
function autopilot(w, opts) {
  var i, a, c, ci;
  /* ③ 幕 4 偷懒：整幕磨蹭，什么都不做 */
  if (opts.lazyWave && w.level.mode === 'wave') return;
  for (i = 0; i < w.aircraft.length; i++) {
    a = w.aircraft[i];
    if (a.state === 'parked' || a.state === 'ready') {
      if (a.fuel < 100) { w.order(a, 'F'); continue; }
      if (a.ord < 2 && !w.level.night) { w.order(a, 'W'); continue; }
      /* ③ 幕 4 偷懒：不等窗口 */
      if (!opts.earlyLaunch && w.level.mode === 'wave' &&
          w.waves.length && w.t < w.waves[0].from) continue;
      for (ci = 0; ci < 3; ci++) {
        c = ['C1', 'C2', 'C3'][ci];
        if (!w.isOffline(c) && !w.byId[c].occ && !w.byId[c].reserved) {
          if (w.order(a, c).ok) break;
        }
      }
    }
    if (a.state === 'atCat' && w.canLaunch(a).ok) w.launch(a);
    if (a.state === 'holding') {
      if ((w.level.mode === 'recover' || w.level.mode === 'air') && w.canApproach(a).ok) w.approach(a);
    }
    if (a.state === 'landed') {
      for (ci = 0; ci < 5; ci++) if (w.order(a, ['P1','P2','P3','P4','P5'][ci]).ok) break;
    }
    /* ④ 幕 5 偷懒：看见了也不拦 */
    if (!opts.noIntercept && a.state === 'airborne' && a.ord > 0 && !a.transit) {
      var st = w.airStatus();
      if (st) for (var ei = 0; ei < st.inbound.length; ei++) {
        var e = st.inbound[ei];
        if (e.state === 'inbound' && !e.by && w.seen(e)) { if (w.intercept(a.id, e.id).ok) break; }
      }
    }
  }
  if (!w.wireReady && w.wireTimer === 0) w.resetWire();
  /* ② 幕 3 偷懒：夜幕不开灯 */
  if (!opts.noLight && w.level.night) {
    if (!w.lights.optics) w.setOptics(true);
    if (w.lights.deck !== 'dim') w.setDeckLight('dim');
  }
  for (i = 0; i < w.fires.length; i++) {
    var f = w.fires[i];
    if (f.fired && !f.out && !w.teamOnFire(f.id) && w.idleTeams().length) w.dispatch(f.id);
  }
}

var modes = [
  { key: 'full', name: '① 正解：五幕全做', opts: {}, expect: 'win', dieAt: null },
  { key: 'nolight', name: '② 幕 3 不开助降灯', opts: { noLight: true }, expect: 'lose', dieAt: 2 },
  { key: 'lazywave', name: '③ 幕 4 磨蹭错过窗口', opts: { lazyWave: true }, expect: 'lose', dieAt: 3 },
  { key: 'nointercept', name: '④ 幕 5 只放不拦', opts: { noIntercept: true }, expect: 'lose', dieAt: 4 }
];

var bad = 0;
modes.forEach(function (m) {
  var w = new K.World(lv);
  var guard = 0;
  while (!w.over && guard++ < 30 * 1300) {
    w.step(DT);
    autopilot(w, m.opts);
  }
  var won = w.won && w.over;
  var leaks = w.air ? w.air.leaked : 0;
  console.log('');
  console.log(m.name);
  console.log('  结果     = ' + (w.over ? (won ? '胜（毕业）' : '负') : '未结束') +
    '，全天 T+' + w.wallT.toFixed(1) + ' s');
  console.log('  死在第   = ' + (w.phaseIdx + 1) + ' 幕「' + (w.ph ? w.ph.name : '?') + '」' +
    (m.dieAt !== null ? '（预期卡在幕 ' + (m.dieAt + 1) + '）' : '（预期通关）'));
  console.log('  累计出动 = ' + w.launched + '，回收 = ' + w.recovered +
    '，事故 = ' + w.incidents + '，迫降 = ' + w.ditched +
    (w.level.mode === 'air' || w.air ? '，漏网 = ' + leaks : ''));
  if (m.expect === 'win' && !won) { console.log('  FAIL 正解应该能毕业'); bad++; }
  if (m.expect === 'lose' && won) { console.log('  FAIL 偷懒也毕业了，说明某一幕的闸没关紧'); bad++; }
  if (m.expect === 'lose' && !w.over) { console.log('  FAIL 偷懒打法既没赢也没输（时限太松或判负没触发）'); bad++; }
  if (m.expect === 'lose' && m.dieAt !== null && w.phaseIdx !== m.dieAt) {
    console.log('  FAIL 应该卡在幕 ' + (m.dieAt + 1) + '，实际停在幕 ' + (w.phaseIdx + 1));
    bad++;
  }
});

console.log('');
console.log(bad ? bad + ' 项不达标' : '全部达标：C10 五幕课全学会才能毕业');
process.exit(bad ? 1 : 0);
