/* C03「交替甲板」体检：用最笨的贪心策略跑一遍，确认这一关是可以通关的。
 * 策略就是题面教的那条：先收油最少的，收完立刻重设拦阻索，期间把甲板上的飞机整备好。
 * 跑法：node tools/probe-c03.cjs
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.resolve(__dirname, '..');
var sandbox = { window: {}, console: console, Math: Math };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
['data/level1.js', 'data/level2.js', 'data/level3.js', 'js/carrier.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});

var K = sandbox.window.CARRIER;
var lv = sandbox.window.LEVEL3;

function run(verbose) {
  var w = new K.World(lv);
  var dt = 1 / 30;
  var log = [];
  var guard = 0;

  /* 甲板上的三架：能整备就整备，整备完就往还开着的弹射位滑 */
  function tendDeck() {
    var ac, i;
    var cats = w.catsOnline();
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'parked' || ac.state === 'ready') {
        if (ac.fuel < 100) { w.order(ac, 'F'); continue; }
        if (ac.ord < 2) { w.order(ac, 'W'); continue; }
        var k, destId = null;
        for (k = 0; k < cats.length; k++) {
          if (!w.byId[cats[k]].occ && !w.byId[cats[k]].reserved) { destId = cats[k]; break; }
        }
        if (destId) w.order(ac, destId);
      } else if (ac.state === 'atCat') {
        var r = w.launch(ac);
        if (r.ok) log.push('T+' + w.t.toFixed(1) + ' 放飞 ' + ac.callsign);
        else log.push('T+' + w.t.toFixed(1) + ' 放飞被拒 ' + ac.callsign + '：' + r.msg);
      }
    }
  }

  /* 空中：着舰带空 + 拦阻索就绪 → 让油最少的进场 */
  function tendAir() {
    if (!w.wireReady || w.wireTimer > 0) return;
    if (w.landingBlockedBy(null)) return;
    var best = null, i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'holding' && (!best || ac.fuel < best.fuel)) best = ac;
    }
    if (!best) return;
    var r = w.approach(best);
    log.push('T+' + w.t.toFixed(1) + ' 进场 ' + best.callsign + '（油 ' +
      Math.round(best.fuel) + '%）' + (r.ok ? '' : ' 被拒：' + r.msg));
  }

  /* 落地的飞机立刻拖离跑道；拦阻索一空就重设 */
  function tendRecovered() {
    var i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'landed') {
        var spot = !w.byId.P3.occ ? 'P3' : (!w.byId.P5.occ ? 'P5' : 'PB1');
        w.order(ac, spot);
      }
    }
    if (!w.wireReady && w.wireTimer <= 0 && w.resetWire().ok) log.push('T+' + w.t.toFixed(1) + ' 重设拦阻索');
  }

  while (!w.over && guard++ < 30 * 900) {
    w.step(dt);
    if (guard % 15 === 0) { tendDeck(); tendRecovered(); tendAir(); }
  }

  if (verbose) log.forEach(function (s) { console.log('  ' + s); });
  return w;
}

var w = run(true);
console.log('');
console.log('关卡     = ' + lv.no + ' ' + lv.name + '（' + lv.mode + '）');
console.log('结束     = ' + (w.over ? '是' : '否') + '，胜负 = ' + (w.won ? '胜' : '负'));
console.log('用时     = ' + w.t.toFixed(1) + ' s / 时限 ' + lv.timeLimit + ' s');
console.log('放飞     = ' + w.launched + ' / ' + lv.launchGoal);
console.log('回收     = ' + w.recovered + ' / ' + lv.recoverGoal);
console.log('迫降     = ' + w.ditched);
console.log('事故     = ' + w.incidents);

var bad = 0;
if (!w.over) { console.log('FAIL 未在 900 s 内结束'); bad++; }
if (!w.won) { console.log('FAIL 贪心策略没能通关'); bad++; }
if (w.ditched > 0) { console.log('FAIL 有飞机燃油耗尽'); bad++; }
console.log(bad ? '\n' + bad + ' 项不达标' : '\n全部达标：C03 可以通关');
process.exit(bad ? 1 : 0);
