/* C09「循环出动」体检：三种打法各跑一遍，确认这一关「只有循环出动能通关」。
 *
 *   ① idle    一架都不循环：三架飞机只能飞出三个架次，回收三次，
 *              放不满 4 架次、也收不满 5 架次——必输。
 *   ② serial  只循环，不重叠：收完一整架、整备完、再把它弹出去，
 *              然后才处理下一架。能凑够架次，但甲板一直在空等——超时。
 *   ③ pipe    流水线：一边有飞机在进近，另一边甲板上的飞机在整备；
 *              回收机落地立刻拖离、排队加油挂弹，谁先备好谁先上弹射位。
 *              这是题面教的那条，也是唯一能压进时限的打法。
 *
 * 跑法：node tools/probe-c09.cjs
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.resolve(__dirname, '..');
var sandbox = { window: {}, console: console, Math: Math };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
['data/level9.js', 'js/carrier.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});

var K = sandbox.window.CARRIER;
var lv = sandbox.window.LEVEL9;
var DT = 1 / 30;

/* 共用的一段「甲板作业」：能加油就加油、能挂弹就挂弹、备好了就往空着的弹射位滑。
 * 三种打法共用它，区别只在于「要不要放它出去」和「什么时候收谁」。 */
function tendDeck(w, opts, log) {
  var i, ac;
  var cats = w.catsOnline();
  for (i = 0; i < w.aircraft.length; i++) {
    ac = w.aircraft[i];
    if (ac.state === 'parked' || ac.state === 'ready' || ac.state === 'landed') {
      /* 落地的那架第一件事永远是离开着舰区，否则下一架接不回来 */
      if (ac.state === 'landed') { w.order(ac, 'F'); continue; }
      if (ac.fuel < 100) { w.order(ac, 'F'); continue; }
      if (ac.ord < 2) { w.order(ac, 'W'); continue; }
      /* 循环出动关才有这个判断：飞过的那架要真的重新备过才准再上弹射器。
       * 这里不需要额外写条件——油和弹两道闸已经把它卡住了，
       * 上面两行 order('F') / order('W') 就是它必须付的代价。 */
      var k, destId = null;
      for (k = 0; k < cats.length; k++) {
        var cn = w.byId[cats[k]];
        if (!cn.occ && !cn.reserved) { destId = cats[k]; break; }
      }
      if (destId) w.order(ac, destId);
    } else if (ac.state === 'atCat') {
      /* ② serial：只有当前这一架被允许放飞，别的先压着 */
      if (opts.oneAtATime && opts.holder && opts.holder !== ac) continue;
      var r = w.launch(ac);
      if (r.ok) {
        log.push('T+' + w.t.toFixed(1) + ' 放飞 ' + ac.callsign +
          '（第 ' + ac.sorties + ' 次出动）');
        if (opts.oneAtATime) opts.holder = ac;
      }
    }
  }
}

/* 空中：着舰带空 + 拦阻索就绪 → 让油最少的进场 */
function tendAir(w, log) {
  if (!w.wireReady || w.wireTimer > 0) return;
  if (w.landingBlockedBy(null)) return;
  var best = null, i, ac;
  for (i = 0; i < w.aircraft.length; i++) {
    ac = w.aircraft[i];
    if (ac.state === 'holding' && (!best || ac.fuel < best.fuel)) best = ac;
  }
  if (!best) return;
  var r = w.approach(best);
  if (r.ok) log.push('T+' + w.t.toFixed(1) + ' 进场 ' + best.callsign +
    '（油 ' + Math.round(best.fuel) + '%）');
}

function tendWire(w, log) {
  if (!w.wireReady && w.wireTimer <= 0 && w.resetWire().ok) {
    log.push('T+' + w.t.toFixed(1) + ' 重设拦阻索');
  }
}

function run(mode) {
  var w = new K.World(lv);
  var log = [];
  var guard = 0;
  var opts = {};

  if (mode === 'idle') {
    /* ① 一架都不循环：谁飞过就不许再碰弹射器。
     * 这一条不是内核限制（内核已经放开），是我们主动不碰——
     * 用来证明「不管怎么放，三个架次就是三个架次」。 */
    opts.blocked = {};
    opts.oneAtATime = false;
  } else if (mode === 'serial') {
    /* ② 只循环、不重叠：一次只放一架，收完一整圈再放下一架 */
    opts.oneAtATime = true;
  }

  /* idle 打法需要一个「飞过就不许再弹」的钩子：把 launchedOnce 重新当成墙。
   * 直接在 order 到弹射位之前拦下来，这样它连位置都不会去。 */
  function tendDeckIdle() {
    var i, ac, cats = w.catsOnline();
    for (i = 0; i < w.aircraft.length; i++) {
      ac = w.aircraft[i];
      if (ac.state === 'parked' || ac.state === 'ready') {
        if (ac.fuel < 100) { w.order(ac, 'F'); continue; }
        if (ac.ord < 2) { w.order(ac, 'W'); continue; }
        /* 飞过的不再上弹射器 */
        if (ac.launchedOnce) continue;
        var k, destId = null;
        for (k = 0; k < cats.length; k++) {
          var cn = w.byId[cats[k]];
          if (!cn.occ && !cn.reserved) { destId = cats[k]; break; }
        }
        if (destId) w.order(ac, destId);
      } else if (ac.state === 'atCat') {
        var r = w.launch(ac);
        if (r.ok) log.push('T+' + w.t.toFixed(1) + ' 放飞 ' + ac.callsign);
      }
    }
  }

  while (!w.over && guard++ < 30 * 900) {
    w.step(DT);
    if (guard % 15 === 0) {
      if (mode === 'idle') tendDeckIdle();
      else tendDeck(w, opts, log);
      tendWire(w, log);
      tendAir(w, log);
    }
  }
  return { w: w, log: log };
}

/* ③ 流水线：上面那套通用的 tendDeck/tendAir 本身就是流水线打法——
 * 它不看「这一架收完没有」，只看「谁现在能往前推一步」。
 * 这正是题面要教的东西：甲板不是清单，是产线。 */
var modes = [
  { key: 'idle', name: '① 不循环（飞过就压着）', expect: 'lose' },
  { key: 'serial', name: '② 只循环不重叠', expect: 'lose' },
  { key: 'pipe', name: '③ 流水线循环', expect: 'win' }
];

var bad = 0;
modes.forEach(function (m) {
  var r = run(m.key);
  var w = r.w;
  var won = w.won && w.over;
  console.log('');
  console.log(m.name);
  console.log('  结果   = ' + (w.over ? (won ? '胜' : '负') : '未结束') +
    '，T+' + w.t.toFixed(1) + ' s / 时限 ' + lv.timeLimit);
  console.log('  出动   = ' + w.launched + ' / ' + lv.launchGoal +
    '（循环 ' + w.recycleCount() + ' 架次）');
  console.log('  回收   = ' + w.recovered + ' / ' + lv.recoverGoal);
  console.log('  事故   = ' + w.incidents + '，迫降 = ' + w.ditched);
  if (m.expect === 'win' && !won) {
    console.log('  FAIL 应该能赢');
    bad++;
  }
  if (m.expect === 'lose' && won) {
    console.log('  FAIL 不该赢（偷懒打法也过关了，说明时限太松）');
    bad++;
  }
  if (m.key === 'pipe') {
    if (w.recycleCount() < 1) { console.log('  FAIL 一次循环都没发生'); bad++; }
    if (w.ditched > 0) { console.log('  FAIL 有飞机燃油耗尽'); bad++; }
  }
});

console.log('');
console.log(bad ? bad + ' 项不达标' : '全部达标：C09 只有循环出动能通关');
process.exit(bad ? 1 : 0);
