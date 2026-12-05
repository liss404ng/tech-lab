/* C04「夜间回收」打法对照：灯光这一层到底有没有构成约束
 *   no-lights  ：从头到尾不管灯（开局就是照明全亮 + 助降灯关）。
 *   set-once   ：开局把灯调对一次，之后不再管（会撞上 t=85 与 t=195 两次故障）。
 *   watch-lights：每半秒看一次灯光条件，不对就调回来。
 * 设计目标是「前两种接不到全部飞机、第三种能赢」。
 * 另外单独验证：进近途中灯一变，正在进近的飞机必须复飞。
 * 跑法：node tools/probe-c04.cjs
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.resolve(__dirname, '..');
var sandbox = { window: {}, console: console, Math: Math };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
['data/level1.js', 'data/level2.js', 'data/level3.js', 'data/level4.js', 'js/carrier.js']
  .forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
  });

var K = sandbox.window.CARRIER;
var lv = sandbox.window.LEVEL4;
var dt = 1 / 30;

/* 把灯调到「可进场」：助降灯开 + 甲板照明暗。
 * 一次只改一项，返回是否动过——因为这两项是两台不同的设备，人也要按两下。 */
function fixLights(w) {
  var lc = w.lightCheck();
  if (lc.ok) return false;
  if (lc.code === 'optics-off') w.setOptics(true);
  else w.setDeckLight('dim');
  return true;
}

/* 循环调到真的可进场为止 */
function fixLightsAll(w) {
  var n = 0;
  while (fixLights(w) && n < 6) n++;
  return n;
}

function play(mode) {
  var w = new K.World(lv);
  var guard = 0;
  var fixed = 0;

  function freeSpot() {
    /* 回收后往舰首空位拖：P3/P5 最稳，其余做兜底 */
    return ['P3', 'P5', 'PB1', 'P4', 'P2', 'P1'];
  }

  function tendBlockers() {
    /* X1/X2 两条白天余机压在着舰带上，先各自滑去远处空位 */
    var ids = ['v5', 'v6'], i, ac, spots, s;
    for (i = 0; i < ids.length; i++) {
      ac = w.aircraftById(ids[i]);
      if (!ac || ac.state !== 'parked') continue;
      spots = ['PB1', 'PB2', 'P1', 'P2'];
      for (s = 0; s < spots.length; s++) {
        if (w.order(ac, spots[s]).ok) break;
      }
    }
  }

  function tendAir() {
    if (!w.lightCheck().ok) return;
    if (!w.wireReady || w.wireTimer > 0) return;
    if (w.landingBlockedBy(null)) return;
    var i, ac, best = null;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'holding' && (!best || ac.fuel < best.fuel)) best = ac;
    }
    if (best) w.approach(best);
  }

  function tendRecovered() {
    var i, ac, spots, s;
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state !== 'landed') continue;
      spots = freeSpot();
      for (s = 0; s < spots.length; s++) {
        if (w.order(ac, spots[s]).ok) break;
      }
    }
    if (!w.wireReady && w.wireTimer <= 0) w.resetWire();
  }

  /* 开局就把两样灯都调对，之后不再看——这样失败的原因只可能是中途的两次故障 */
  if (mode !== 'no-lights') { fixed += fixLightsAll(w); }

  while (!w.over && guard++ < 30 * 600) {
    w.step(dt);
    if (guard % 15 !== 0) continue;
    if (mode === 'watch-lights') { if (fixLights(w)) fixed++; }
    tendBlockers();
    tendRecovered();
    tendAir();
  }
  return { w: w, fixed: fixed };
}

function report(label, r) {
  var w = r.w;
  console.log('【' + label + '】');
  console.log('  结果   = ' + (w.won ? '胜' : '负') + '，用时 ' + w.t.toFixed(1) + ' s / ' + lv.timeLimit + ' s');
  console.log('  回收   = ' + w.recovered + ' / ' + lv.recoverGoal +
    '，迫降 = ' + w.ditched + '，事故 = ' + w.incidents);
  console.log('  故障   = 已发 ' + w.faultCount + ' / 共 ' + w.faults.length +
    '，调灯 = ' + r.fixed + ' 次');
  console.log('');
  return r;
}

/* 单独一条：进近到一半把灯关掉，飞机必须被打回复飞 */
function checkAbort() {
  var w = new K.World(lv);
  fixLightsAll(w);
  w.order(w.aircraftById('v5'), 'PB1');
  w.order(w.aircraftById('v6'), 'PB2');
  var guard = 0;
  while (w.landingBlockedBy(null) && guard++ < 30 * 120) w.step(dt);
  var ac = w.aircraftById('v1');
  var r = w.approach(ac);
  var started = r.ok && ac.state === 'approach';
  var incBefore = w.incidents;
  w.setOptics(false);
  var aborted = ac.state === 'holding' && w.incidents === incBefore + 1;
  return { started: started, aborted: aborted, state: ac.state, incidents: w.incidents, lights: w.lightCheck() };
}

var a = report('全程不管灯', play('no-lights'));
var b = report('开局调对一次，之后不管', play('set-once'));
var c = report('一直盯着灯调', play('watch-lights'));
var ab = checkAbort();

console.log('【进近中断灯】');
console.log('  开始进近 = ' + (ab.started ? '是' : '否') + '，关灯后状态 = ' + ab.state +
  '，事故 = ' + ab.incidents);
console.log('');

var fails = 0;
if (a.w.won) { console.log('FAIL 不管灯也能通关 —— 灯光不是约束'); fails++; }
if (a.w.recovered > 0) { console.log('FAIL 不管灯居然接到了飞机'); fails++; }
if (c.w.won === false) { console.log('FAIL 一直盯着灯调也没通关 —— 这一关不可通关'); fails++; }
if (c.fixed < 2) { console.log('FAIL 盯灯打法只调了 ' + c.fixed + ' 次，两次故障没有都触发'); fails++; }
/* 盯灯打法不许有事故：故障会等甲板空下来才跳，人手快就不该撞上 */
if (c.w.incidents > 0) { console.log('FAIL 盯灯打法仍有 ' + c.w.incidents + ' 次事故'); fails++; }
if (!ab.started) { console.log('FAIL 灯光正常时无法开始进近'); fails++; }
if (!ab.aborted) { console.log('FAIL 进近中关灯没有触发复飞'); fails++; }
console.log(fails ? fails + ' 项不达标' : '达标：不管灯接不到飞机、只调一次会被故障打断、盯灯才能通关');
process.exit(fails ? 1 : 0);
