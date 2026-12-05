/* C06「带伤作业」通关探针
 *
 * 目的不是跑出一个漂亮数字，而是回答一个问题：
 * 三处火只扑两处，够不够在时限内放飞四架？
 *
 * 三种打法对照：
 *   ignore   —— 完全不派损管，看火自己封住多少路
 *   all      —— 三处全扑（队伍不够，会排队，用来验证「都修一遍」是错的）
 *   smart    —— 只扑前两处，第三处不管，用剩下的两台弹射位放完
 */
var path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'data', 'level6.js'));
var K = require(path.join(__dirname, '..', 'js', 'carrier.js'));
var L6 = global.LEVEL6;

function mk() { return new K.World(JSON.parse(JSON.stringify(L6))); }
function run(w, sec) { var n = Math.round(sec * 30); for (var i = 0; i < n && !w.over; i++) w.step(1 / 30); }
function waitFor(w, ac, states, maxSec) {
  var n = Math.round((maxSec || 60) * 30), list = Array.isArray(states) ? states : [states];
  for (var i = 0; i < n && !w.over; i++) {
    if (list.indexOf(ac.state) >= 0) return true;
    w.step(1 / 30);
  }
  return list.indexOf(ac.state) >= 0;
}
function byId(w, id) { return w.aircraftById(id); }

/* 把一架飞机整备好并送到某台弹射位 */
function pushOut(w, ac, catId) {
  if (!w.nodeFree(ac.node, ac.id)) return 'no free node';
  var r = w.order(ac, 'F');
  if (!r.ok) return 'F: ' + r.msg;
  if (!waitFor(w, ac, 'ready')) return 'fuel timeout';
  r = w.order(ac, 'W');
  if (!r.ok) return 'W: ' + r.msg;
  if (!waitFor(w, ac, 'ready')) return 'arm timeout';
  r = w.order(ac, catId);
  if (!r.ok) return 'cat: ' + r.msg;
  if (!waitFor(w, ac, 'atCat')) return 'atCat timeout';
  r = w.launch(ac);
  if (!r.ok) return 'launch: ' + r.msg;
  return null;
}

/* 清掉某个停机位上的飞机，给下一架让位 */
function clearSpot(w, spotId) {
  var n = w.byId[spotId];
  if (!n || !n.occ) return;
  var ac = w.aircraftById(n.occ);
  var free = null;
  for (var i = 1; i <= 5; i++) {
    var p = w.byId['P' + i];
    if (p && !p.occ && !p.reserved) { free = 'P' + i; break; }
  }
  if (free) w.order(ac, free);
}

/* 把一架飞机送到某个站位，并等到「真的到了且真的做完了」。
 * done(ac) 是业务判据（油满 / 挂完 / 已在弹射位），比看 state 可靠：
 * 加油完和滑到挂弹位都是 ready，只看 state 会漏步。
 * 途中如果被火封路，就一边等队伍一边重试。 */
function gotoService(w, ac, dest, done, dcTick) {
  var t0 = w.t;
  for (;;) {
    if (w.over) return '任务已结束';
    if (done(ac)) return null;
    var r = w.order(ac, dest);
    if (r.ok) break;
    if (/起火|通道/.test(r.msg) || /占用/.test(r.msg)) {
      if (w.t - t0 > 120) return '去' + dest + ' 超时: ' + r.msg;
      run(w, 1); dcTick();
      continue;
    }
    if (/已经在这个站位|已经在弹射器上/.test(r.msg)) return null;
    return '去' + dest + ': ' + r.msg;
  }
  var t1 = w.t;
  while (!w.over && !done(ac)) {
    w.step(1 / 30);
    if (w.t - t1 > 120) return '在' + dest + ' 等超时（' + ac.state + '）';
  }
  return w.over ? '任务已结束' : null;
}

/* 挑一台走得到、又空着的弹射器。优先 C1：它的尾流区不压任何停机位，
 * 这一关真正稀缺的是「不被火断掉的那条路」。 */
function pickCat(w) {
  var reach = w.catsReachable();
  if (!reach.length) return null;
  if (reach.indexOf('C1') >= 0 && !w.byId.C1.occ) return 'C1';
  for (var i = 0; i < reach.length; i++) if (!w.byId[reach[i]].occ) return reach[i];
  return null;
}

/* 腾地方：把压在某台弹射器尾流区里的飞机挪到空着的停机位。
 * 这一关最典型的一步——2 号位尾流盖着 P4/P5，不用它就不用挪。 */
function makeRoom(w, dcTick) {
  var moved = false;
  for (var ci = 0; ci < w.lanes.length; ci++) { /* 只是占位，别让 lint 抱怨未用 */ break; }
  var spots = ['P1', 'P2', 'P3'];
  for (var i = 0; i < w.aircraft.length; i++) {
    var ac = w.aircraft[i];
    if (ac.state === 'airborne' || ac.state === 'launching' || ac.state === 'hangar') continue;
    if (!ac.node) continue;
    var n = w.byId[ac.node];
    if (!n || n.kind !== 'spot') continue;
    /* P1–P3 不在任何尾流区里，已经在那儿就不用动 */
    if (spots.indexOf(ac.node) >= 0) continue;
    for (var s = 0; s < spots.length; s++) {
      if (!w.byId[spots[s]].occ && !w.byId[spots[s]].reserved) {
        var r = w.order(ac, spots[s]);
        if (r.ok) {
          var t0 = w.t;
          while (!w.over && ac.state === 'taxi' && w.t - t0 < 40) { w.step(1 / 30); dcTick(); }
          if (ac.state === 'parked' || ac.state === 'ready') moved = true;
        }
        break;
      }
    }
  }
  return moved;
}

function play(mode) {
  var w = mk();
  var guard = 0, out = {};
  out.plan = [];

  /* 五处火同时烧，两支队伍 —— 永远救不全，必须挑。
   *   ignore —— 一处都不救
   *   eager  —— 谁先冒烟先灭谁（火数组的顺序就是冒烟顺序），命门 A1 排到最后
   *   smart  —— 先 A1（挂弹位通道，不救谁也挂不上弹），再 A5（保住 1 号位），
   *             其余 B5 / B3 / E 一律放弃：1 号位轮着用就能放完四架。 */
  var SMART = ['A1', 'A5'];
  function dcTick() {
    var act = w.activeFires();
    if (mode === 'ignore') return;
    if (mode === 'smart') {
      for (var k = 0; k < SMART.length; k++) {
        for (var m = 0; m < act.length; m++) {
          var fm = act[m];
          if (fm.node !== SMART[k] || w.teamOnFire(fm.id)) continue;
          var rm = w.dispatch(fm.id);
          if (rm.ok) out.plan.push('t' + w.t.toFixed(0) + ' 派队打 ' + fm.node);
        }
      }
      return;
    }
    for (var i = 0; i < act.length; i++) {
      var f = act[i];
      if (w.teamOnFire(f.id)) continue;
      var r = w.dispatch(f.id);
      if (r.ok) out.plan.push('t' + w.t.toFixed(0) + ' 派队打 ' + f.node);
    }
  }

  /* 主循环：每次推进 1 s，顺便处理队伍与放飞。
   * 放飞机用的是「谁先整备好谁先上」，因为这一关真正稀缺的是通道不是顺序。 */
  function tick() {
    dcTick();
    if (w.over) return;
  }

  /* 依次放飞四架。每一步都「下令 → 等到真的站到那儿」，
   * 不能用 state 判完成：加油完是 ready，滑到挂弹位也是 ready，
   * 光看 state 会以为已经在挂弹位了，白白跳过一步。 */
  var order = ['v2', 'v3', 'v1', 'v4'];
  var errs = [];
  for (var oi = 0; oi < order.length && !w.over; oi++) {
    var ac = byId(w, order[oi]);
    if (!ac) continue;

    /* 整备三步：加油位 → 挂弹位 → 弹射位。
     * 已经满油/满弹的飞机就不绕那一趟。 */
    var plan = [];
    if (ac.fuel < 100) plan.push({ dest: 'F', done: function (x) { return x.fuel >= 100; } });
    if (!w.isPrepped(ac)) plan.push({ dest: 'W', done: function (x) { return w.isPrepped(x); } });

    var bad = null;
    for (var pi = 0; pi < plan.length && !bad; pi++) {
      bad = gotoService(w, ac, plan[pi].dest, plan[pi].done, dcTick);
    }
    if (bad) { errs.push(order[oi] + ' ' + bad); continue; }

    /* 挑一台「走得到、又空着」的弹射位。挑不到就先腾地方再挑。
     * 挑到了也要看尾流：2 号位的喷流盖着 P4/P5，后面还停着飞机就点不着。 */
    var target = pickCat(w);
    if (target && w.blastBlockedBy(target, ac.id)) {
      makeRoom(w, dcTick);
      target = pickCat(w);
    }
    if (!target) {
      var moved = makeRoom(w, dcTick);
      if (moved) target = pickCat(w);
    }
    if (!target) { errs.push(order[oi] + ': 没有可达且空着的弹射位'); continue; }
    if (w.blastBlockedBy(target, ac.id)) {
      errs.push(order[oi] + ': ' + target + ' 尾流清不掉');
      continue;
    }
    bad = gotoService(w, ac, target, function (x) { return x.state === 'atCat'; }, dcTick);
    if (bad) { errs.push(order[oi] + ' ' + bad); continue; }

    var lr = w.launch(ac);
    if (!lr.ok) { errs.push(order[oi] + ' 放飞: ' + lr.msg); continue; }
    run(w, 5);
    dcTick();
  }

  /* 收尾：跑到结算或时限 */
  var g2 = 0;
  while (!w.over && g2++ < 5000) { w.step(1 / 30); if (g2 % 30 === 0) dcTick(); }

  return {
    mode: mode, w: w,
    launched: w.launched, won: w.won, over: w.over,
    t: w.t, firesOut: w.firesOut, errs: errs, plan: out.plan
  };
}

function summarize(r) {
  console.log('--- ' + r.mode + ' ---');
  console.log('  t=' + r.t.toFixed(1) + '/' + L6.timeLimit +
    '  放飞=' + r.launched + '/4  灭火=' + r.firesOut + '/' + r.w.fires.length +
    '  结果=' + (r.over ? (r.won ? '胜' : '负') : '未结束'));
  if (r.errs.length) console.log('  卡点: ' + r.errs.join(' | '));
  if (r.plan.length) console.log('  派队: ' + r.plan.join(' '));
  return r;
}

var a = summarize(play('ignore'));
var b = summarize(play('eager'));
var c = summarize(play('smart'));

/* 三条都要成立，这一关才立得住：
 *   一处不救 —— 过不去（说明火真的有阻断力）
 *   全都救   —— 也过不去（说明「救光」是错的解法）
 *   只救命门 —— 能过（说明有正的解法，而且需要判断） */
var ok = c.over && c.won && !a.won && !b.won;
console.log('');
console.log(ok
  ? '达标：救光五处会超时、一处不救又走不通，只有挑出掐命门的两处才放得完。'
  : '不达标：请检查数值。');
process.exit(ok ? 0 : 1);
