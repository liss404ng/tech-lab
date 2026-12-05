/* 第二关回收关体检 v2：模拟玩家 + 事件时间线 */
var path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'data', 'level1.js'));
require(path.join(__dirname, '..', 'data', 'level2.js'));
var C = require(path.join(__dirname, '..', 'js', 'carrier.js'));

function freeSpot(w) {
  var ids = ['P1', 'P2', 'P3', 'P4', 'P5', 'PB1', 'PB2'];
  for (var i = 0; i < ids.length; i++) {
    if (w.nodeFree(ids[i], null)) return ids[i];
  }
  return null;
}

function play() {
  var w = new C.World(global.LEVEL2);
  var timeline = [];
  var dt = 1 / 30, guard = 0;
  var lastEventIdx = 0;

  w.order(w.aircraftById('v5'), 'PB1');
  w.order(w.aircraftById('v6'), 'PB2');

  while (!w.over && guard++ < 40000) {
    w.step(dt);

    while (lastEventIdx < w.events.length) {
      var e = w.events[lastEventIdx++];
      timeline.push(w.t.toFixed(1) + ' [' + e.type + '] ' + e.msg);
    }

    if (guard % 15 === 0) {
      var busy = w.aircraft.some(function (a) { return a.state === 'approach' || a.state === 'rollout'; });
      var blocker = w.landingBlockedBy(null);
      if (!blocker && !busy && w.wireReady) {
        var holding = w.aircraft.filter(function (a) { return a.state === 'holding'; });
        holding.sort(function (a, b) { return a.fuel - b.fuel; });
        if (holding.length) w.approach(holding[0]);
      }
      if (!w.wireReady && w.wireTimer <= 0) w.resetWire();

      w.aircraft.forEach(function (a) {
        if (a.state === 'landed' && w.inLandingArea(a)) {
          var spot = freeSpot(w);
          if (spot) w.order(a, spot);
        }
      });
    }
  }
  return { w: w, snap: w.snapshot(), timeline: timeline, steps: guard };
}

var r = play();
console.log('--- 结果 ---');
console.log('t=' + r.snap.t.toFixed(1), 'won=' + r.snap.won, 'recovered=' + r.snap.recovered,
  'ditched=' + r.snap.ditched, 'incidents=' + r.snap.incidents, 'air=' + r.snap.air);
console.log('--- 事件时间线 ---');
r.timeline.forEach(function (s) { console.log('  ' + s); });
