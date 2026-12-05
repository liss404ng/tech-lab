/* C03「交替甲板」三种打法对照 + 站位预占不变量检查
 *   甲板优先：先把甲板上的三架全放完，再管空中。
 *   回收优先：先把空中的全接下来，再放甲板上的（期间照常整备）。
 *   交替：     放一架、收一架。
 * 设计目标是「前两种会输、交替能赢」。另外检查 reserved 有没有泄漏。
 * 跑法：node tools/probe-c03-strategy.cjs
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
var dt = 1 / 30;

function play(mode) {
  var w = new K.World(lv);
  var guard = 0;
  var leaks = [];

  function freeCat() {
    var c = w.catsOnline(), i;
    for (i = 0; i < c.length; i++) {
      if (!w.byId[c[i]].occ && !w.byId[c[i]].reserved) return c[i];
    }
    return null;
  }

  /* 甲板上的活：整备 + 滑往弹射位；allowLaunch 为假时只整备不放飞 */
  function tendDeck(allowLaunch) {
    var i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'atCat') { if (allowLaunch) w.launch(ac); continue; }
      if (ac.state === 'hangar') continue;
      if (ac.state !== 'parked' && ac.state !== 'ready') continue;
      if (ac.fuel < 100) { w.order(ac, 'F'); continue; }
      if (ac.ord < 2) { w.order(ac, 'W'); continue; }
      if (!allowLaunch) continue;
      var c = freeCat();
      if (c) w.order(ac, c);
    }
  }

  function tendAir() {
    if (!w.wireReady || w.wireTimer > 0) return;
    if (w.landingBlockedBy(null)) return;
    var best = null, i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'holding' && (!best || ac.fuel < best.fuel)) best = ac;
    }
    if (best) w.approach(best);
  }

  function tendRecovered() {
    var i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state !== 'landed') continue;
      var spots = ['P3', 'P5', 'PB1', 'P4', 'P2'];
      for (var s = 0; s < spots.length; s++) {
        if (w.order(ac, spots[s]).ok) break;
      }
    }
    if (!w.wireReady && w.wireTimer <= 0) w.resetWire();
  }

  /* 不变量：reserved 只能指向「正在赶往该站位」的飞机 */
  function checkReserved() {
    for (var id in w.byId) {
      var n = w.byId[id];
      if (!n.reserved) continue;
      var ac = w.aircraftById(n.reserved);
      var ok = ac && ((ac.state === 'taxi' && ac.orderDest === id) ||
        (ac.state === 'taxi' && ac.route && ac.route.indexOf(id) >= 0));
      if (!ok) {
        leaks.push('t=' + w.t.toFixed(1) + ' ' + id + '.reserved=' + n.reserved +
          '（该机状态 ' + (ac ? ac.state : '不存在') + '，目标 ' + (ac ? ac.orderDest : '-') + '）');
      }
    }
  }

  /* 甲板上还没被放走的飞机有几架（看初始在甲板的那几架） */
  function deckLeft() {
    var n = 0, i, ac;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (!ac.startedOnDeck) continue;
      if (!ac.launchedOnce) n++;
    }
    return n;
  }

  while (!w.over && guard++ < 30 * 900) {
    w.step(dt);
    if (guard % 30 === 0) checkReserved();
    if (guard % 15 !== 0) continue;
    tendRecovered();
    if (mode === 'deck-first') {
      /* 甲板优先：甲板上还有没放走的就一架都不收 */
      if (deckLeft() > 0) tendDeck(true);
      else { tendDeck(true); tendAir(); }
    } else if (mode === 'recover-first') {
      /* 回收优先：先接完再放，期间只整备不弹射 */
      var allIn = w.airborneCount() === 0;
      tendDeck(allIn);
      if (!allIn) tendAir();
    } else {
      tendDeck(true);
      tendAir();
    }
  }
  return { w: w, leaks: leaks };
}

function report(label, r) {
  var w = r.w;
  console.log('【' + label + '】');
  console.log('  结果   = ' + (w.won ? '胜' : '负') + '，用时 ' + w.t.toFixed(1) + ' s / ' + lv.timeLimit + ' s');
  console.log('  放飞   = ' + w.launched + ' / ' + lv.launchGoal +
    '，回收 = ' + w.recovered + ' / ' + lv.recoverGoal);
  console.log('  迫降   = ' + w.ditched + '，事故 = ' + w.incidents);
  if (r.leaks.length) {
    console.log('  预占泄漏 = ' + r.leaks.length + ' 次，前 3 条：');
    r.leaks.slice(0, 3).forEach(function (s) { console.log('    ' + s); });
  } else {
    console.log('  预占泄漏 = 无');
  }
  console.log('');
  return r;
}

var a = report('甲板优先：先全放完再收', play('deck-first'));
var b = report('回收优先：先全接完再放', play('recover-first'));
var c = report('交替：放一架、收一架', play('alternate'));

var fails = 0;
if (a.w.won) { console.log('FAIL 甲板优先也赢了'); fails++; }
if (b.w.won) { console.log('FAIL 回收优先也赢了 —— 交替不是必需的'); fails++; }
if (!c.w.won) { console.log('FAIL 交替没赢 —— 这一关不可通关'); fails++; }
if (c.w.ditched > 0) { console.log('FAIL 交替打法也有飞机迫降'); fails++; }
[a, b, c].forEach(function (r) {
  if (r.leaks.length) { console.log('FAIL 存在站位预占泄漏'); fails++; }
});
console.log(fails ? fails + ' 项不达标' : '达标：两种朴素解都会输，交替才赢，且无预占泄漏');
process.exit(fails ? 1 : 0);
