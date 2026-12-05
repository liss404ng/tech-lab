/* 扫一遍时限：找到「交替能赢、两种朴素解都输」的窗口有多宽。
 * 窗口太窄说明这一关靠手速，太宽说明题眼不成立。
 * 跑法：node tools/probe-c03-window.cjs
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.resolve(__dirname, '..');
var src = {};
['data/level1.js', 'data/level2.js', 'data/level3.js', 'js/carrier.js'].forEach(function (f) {
  src[f] = fs.readFileSync(path.join(root, f), 'utf8');
});

function load() {
  var sandbox = { window: {}, console: console, Math: Math };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  ['data/level1.js', 'data/level2.js', 'data/level3.js', 'js/carrier.js'].forEach(function (f) {
    vm.runInContext(src[f], sandbox, { filename: f });
  });
  return sandbox.window;
}

var W = load();
var K = W.CARRIER;
var base = W.LEVEL3;
var dt = 1 / 30;

function play(mode, limit) {
  var lv = JSON.parse(JSON.stringify(base));
  lv.timeLimit = limit;
  var w = new K.World(lv);
  var guard = 0;

  function freeCat() {
    var c = w.catsOnline(), i;
    for (i = 0; i < c.length; i++) if (!w.byId[c[i]].occ && !w.byId[c[i]].reserved) return c[i];
    return null;
  }
  function deckLeft() {
    var n = 0;
    w.aircraft.forEach(function (a) { if (a.startedOnDeck && !a.launchedOnce) n++; });
    return n;
  }
  function tendDeck(allow) {
    w.aircraft.forEach(function (ac) {
      if (!ac.startedOnDeck) return;
      if (ac.state === 'atCat') { if (allow) w.launch(ac); return; }
      if (ac.state !== 'parked' && ac.state !== 'ready') return;
      if (ac.fuel < 100) { w.order(ac, 'F'); return; }
      if (ac.ord < 2) { w.order(ac, 'W'); return; }
      if (!allow) return;
      var c = freeCat();
      if (c) w.order(ac, c);
    });
  }
  function tendAir() {
    if (!w.wireReady || w.wireTimer > 0) return;
    if (w.landingBlockedBy(null)) return;
    var best = null;
    w.aircraft.forEach(function (ac) {
      if (ac.state === 'holding' && (!best || ac.fuel < best.fuel)) best = ac;
    });
    if (best) w.approach(best);
  }
  function tendRecovered() {
    w.aircraft.forEach(function (ac) {
      if (ac.state !== 'landed') return;
      ['P3', 'P5', 'PB1', 'P4', 'P2'].some(function (s) { return w.order(ac, s).ok; });
    });
    if (!w.wireReady && w.wireTimer <= 0) w.resetWire();
  }

  while (!w.over && guard++ < 30 * (limit + 60)) {
    w.step(dt);
    if (guard % 15 !== 0) continue;
    tendRecovered();
    if (mode === 'deck-first') {
      if (deckLeft() > 0) tendDeck(true); else { tendDeck(true); tendAir(); }
    } else if (mode === 'recover-first') {
      var allIn = w.airborneCount() === 0;
      tendDeck(allIn);
      if (!allIn) tendAir();
    } else { tendDeck(true); tendAir(); }
  }
  return w;
}

console.log('时限   甲板优先        回收优先        交替');
console.log('----  --------------  --------------  --------------');
var rows = [];
[150, 160, 165, 170, 175, 180, 190, 200, 220].forEach(function (lim) {
  var a = play('deck-first', lim);
  var b = play('recover-first', lim);
  var c = play('alternate', lim);
  function tag(w) {
    return (w.won ? '胜 ' : '负 ') + (w.launched + '/' + base.launchGoal + ' 放 ' +
      w.recovered + '/' + base.recoverGoal + ' 收').padEnd(4);
  }
  console.log(String(lim).padEnd(5) + tag(a) + '  ' + tag(b) + '  ' + tag(c) + '  ' + c.t.toFixed(0) + 's');
  rows.push({ lim: lim, a: a.won, b: b.won, c: c.won });
});

console.log('');
var good = rows.filter(function (r) { return r.c && !r.a && !r.b; });
rows.forEach(function (r) {
  if (r.c && r.a && r.b) console.log('  ' + r.lim + ' s：三种都赢 —— 题眼不成立');
  else if (!r.c) console.log('  ' + r.lim + ' s：交替也输 —— 这一关不可通关');
});
if (!good.length) { console.log('没有任何时限能区分三种打法'); process.exit(1); }
console.log('可用窗口 = ' + good[0].lim + '–' + good[good.length - 1].lim + ' s（' + good.length + ' 个取样点）');
