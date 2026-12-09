/* C11「自由战役」体检：
 *   ① 会打：重锤主按正解循环（预警机留空、同扇区优先拦截）应能打到 12 波。
 *   ② 只放不拦：同一套动作关掉拦截，漏网累积到 maxLeak 之前必须判负。
 *
 * 这两条同时守住两个曾经把模拟数字带偏的坑：
 *   - 折叠翼在停机位先展开 → order() 滑行门永远拒绝 → 哨兵卡死；
 *   - 用 a.relay 判预警机（属性不存在）→ 一起飞就被当弹尽召回 → 中继失效。
 * 探头直接断言「预警机真的上过天」，防止第二个坑再悄悄回来。
 *
 * 跑法：node tools/probe-c11.cjs
 */
'use strict';

const path = require('path');
global.window = global;
const ROOT = path.resolve(__dirname, '..');
require(path.join(ROOT, 'data/types.js'));
for (let i = 1; i <= 11; i++) require(path.join(ROOT, 'data/level' + i + '.js'));
const Carrier = require(path.join(ROOT, 'js/carrier.js'));

const DT = 1 / 30;
const SEEDS = [31100, 39019, 46938];
const SQUAD_HEAVY = 1; // level11.squadrons: 轻甲 / 重锤主 / 混编

function run(seed, opts) {
  opts = opts || {};
  const src = global.LEVEL11;
  const lv = JSON.parse(JSON.stringify(src));
  lv.aircraft = JSON.parse(JSON.stringify(src.squadrons[SQUAD_HEAVY].aircraft));
  lv.air.seed = seed;
  const w = new Carrier.World(lv);
  let relayEver = false;

  const tick = () => {
    for (const a of w.aircraft) {
      const isRelay = !!(a.spec && a.spec.relay);
      if (a.state === 'hangar') { w.callElevator(a); continue; }
      if (a.state === 'elevating') continue;
      /* 折叠翼只在弹射位展开；滑行与整备都保持折叠。 */
      if (a.folded && a.state === 'atCat') { w.setFold(a, false); continue; }
      if (a.state === 'parked' || a.state === 'ready') {
        const maxOrd = (a.spec && a.spec.ordCount != null) ? a.spec.ordCount : 2;
        const needSvc = a.spec && a.spec.service ? a.serviced !== true : a.ord < maxOrd;
        if (a.fuel < w.launchFuel(a)) { w.order(a, 'F'); continue; }
        if (needSvc) { w.order(a, 'W'); continue; }
        for (const c of w.catsOnline()) {
          const cn = w.byId[c];
          if (!cn.occ && !cn.reserved) { if (w.order(a, c).ok) break; }
        }
      }
      if (a.state === 'atCat' && w.canLaunch(a).ok) w.launch(a);
      if (a.state === 'holding' && w.canApproach(a).ok) w.approach(a);
      if (a.state === 'landed') {
        if (a.spec && a.spec.fold && !a.folded) { w.setFold(a, true); continue; }
        ['P1', 'P2', 'P3', 'P4', 'P5', 'E'].some(s => w.order(a, s).ok);
        continue;
      }
      if (a.state === 'airborne' && !a.job) {
        const firing = w.air.inbound.some(e => e.by === a.id);
        const back = firing ? false : (isRelay ? a.fuel < 20 : (a.ord <= 0 || a.fuel < 60));
        if (back) { w.recall(a); continue; }
        if (!opts.noIntercept) {
          const foes = w.air.inbound.filter(e => e.state === 'inbound' && !e.by && w.seen(e));
          const pick = foes.filter(e => e.sector === a.sector)[0] || foes[0];
          if (pick && !isRelay && a.ord > 0) w.intercept(a.id, pick.id);
        }
      }
    }
    relayEver = relayEver || !!w.relayUp();
    if (!w.wireReady && w.wireTimer <= 0) w.resetWire();
    w.step(DT);
  };

  let guard = 0;
  while (!w.over && w.t < 900 && guard++ < 30 * 900) tick();
  const st = w.airStatus() || {};
  return {
    won: !!(w.won && w.over), over: !!w.over, t: Math.round(w.t),
    wave: w.camp.wave, kills: st.kills || 0, leaked: st.leaked || 0,
    relayEver
  };
}

let bad = 0;
function fail(msg) { console.log('  FAIL ' + msg); bad++; }

console.log('① 重锤主 · 正解循环（预警机留空 + 同扇区拦截）');
const wins = SEEDS.map(seed => {
  const r = run(seed);
  console.log('  seed ' + seed + ' → ' + (r.won ? '胜' : '负') +
    '，wave ' + r.wave + '/12，击落 ' + r.kills + '，突防 ' + r.leaked +
    '，预警机上过天 ' + (r.relayEver ? '是' : '否') + '，T+' + r.t + ' s');
  if (!r.relayEver) fail('seed ' + seed + '：预警机整局没上过天（中继判定回退了）');
  return r;
});
const winCount = wins.filter(r => r.won).length;
if (winCount < 2) fail('正解 3 局只赢 ' + winCount + ' 局，C11 的循环供不上 12 波');
const best = wins.slice().sort((a, b) => b.kills - a.kills)[0];
if (!(best.won && best.wave >= 12)) fail('正解最好一局没打到 12 波');

console.log('');
console.log('② 同一套动作 · 关掉拦截（只放不拦）');
const lazy = run(SEEDS[0], { noIntercept: true });
console.log('  seed ' + SEEDS[0] + ' → ' + (lazy.won ? '胜' : '负') +
  '，wave ' + lazy.wave + '/12，击落 ' + lazy.kills + '，突防 ' + lazy.leaked + '，T+' + lazy.t + ' s');
if (lazy.won) fail('只放不拦也赢了（漏网判负没生效）');
if (!lazy.over) fail('只放不拦既没赢也没输（时限或判负没触发）');
if (lazy.wave > 6) fail('只放不拦拖到第 ' + lazy.wave + ' 波才输，漏网门槛太松');
if (!(lazy.leaked > 5)) fail('只放不拦只漏 ' + lazy.leaked + ' 架，判负条件没走同一份计数');

console.log('');
if (bad) { console.log(bad + ' 项不达标'); process.exit(1); }
console.log('全部达标：C11 会打能毕业，只放不拦必判负，预警机中继在工作');
