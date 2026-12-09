/* C11 自由战役 · 平衡模拟
 * 走 order()/launch() 这条真实通道（和 domtest 的 tick 同款），
 * 不手改 state、不跳过滑行与补给——测的是「甲板能不能供得上」，
 * 不是「脚本能不能把飞机瞬移上弹射器」。
 * 用法：node tools/sim-campaign.cjs [wavesToWin] [count0] [growEvery] [growBy] [waveGap] [seeds]
 * 不加参数就跑出货的 level11 配置；给了数就覆盖对应一项，用来扫参。
 * 输出是一行一套编队：胜场、平均击落/突防/波次/出动与最好的一局。 */
const path = require('path');
global.window = global;
const ROOT = path.resolve(__dirname, '..');
require(path.join(ROOT, 'data/types.js'));
for (let i = 1; i <= 11; i++) require(path.join(ROOT, 'data/level' + i + '.js'));
const Carrier = require(path.join(ROOT, 'js/carrier.js'));

const A = (n, d) => (+(process.argv[n] || 0) || d);
const OVER = {
  wavesToWin: A(2, null), count0: A(3, null), growEvery: A(4, null),
  growBy: A(5, null), waveGap: A(6, null), seeds: A(7, 7)
};

function runFor(squadIdx, seed) {
  const src = global.LEVEL11;
  const lv = JSON.parse(JSON.stringify(src));
  lv.aircraft = JSON.parse(JSON.stringify(src.squadrons[squadIdx].aircraft));
  for (const k of ['wavesToWin', 'count0', 'growEvery', 'growBy', 'waveGap']) {
    if (OVER[k]) lv.campaign[k] = OVER[k];
  }
  lv.air.seed = seed;
  const w = new Carrier.World(lv);
  const dt = 1 / 30;

  const tick = () => {
    for (const a of w.aircraft) {
      if (a.state === 'hangar') { w.callElevator(a); continue; }
      if (a.state === 'elevating') continue;
      /* 折叠翼只有到弹射位才展开：order() 的滑行门要求「先折再滑行」
       * （carrier.js 里 folding 机型伸着翼展不给走路）。在停机位先展开
       * 再叫它去加油/上弹，会被这道门一直挡住——哨兵 ew08 就这么卡死。 */
      if (a.folded && a.state === 'atCat') {
        w.setFold(a, false);
        continue;
      }
      if (a.state === 'parked' || a.state === 'ready') {
        const maxOrd = (a.spec && a.spec.ordCount != null) ? a.spec.ordCount : 2;
        const needSvc = a.spec && a.spec.service ? a.serviced !== true : a.ord < maxOrd;
        if (a.fuel < w.launchFuel(a)) { w.order(a, 'F'); continue; }
        if (needSvc) { w.order(a, 'W'); continue; }
        const cats = w.catsOnline();
        for (const c of cats) {
          const cn = w.byId[c];
          if (!cn.occ && !cn.reserved) { if (w.order(a, c).ok) break; }
        }
      }
      if (a.state === 'atCat' && w.canLaunch(a).ok) w.launch(a);
      if (a.state === 'holding' && w.canApproach(a).ok) w.approach(a);
      if (a.state === 'landed') {
        /* 落舰后先折翼，再去停机位：P1-P5 也要过 same gate。 */
        if (a.spec && a.spec.fold && !a.folded) { w.setFold(a, true); continue; }
        ['P1', 'P2', 'P3', 'P4', 'P5', 'E'].some(s => w.order(a, s).ok);
        continue;
      }
      if (a.state === 'airborne' && !a.job) {
        /* 预警机尽量留空：它一落地，全队只看得见内两环，也拦不了跨扇区。
           另外，正在咬目标的飞机不能收——中途落地，那一发就算丢了（内核记 miss）。 */
        const isRelay = !!(a.spec && a.spec.relay);
        const firing = w.air.inbound.some(e => e.by === a.id);
        const back = firing ? false : (isRelay ? a.fuel < 20 : (a.ord <= 0 || a.fuel < 60));
        if (back) { w.recall(a); continue; }
        const foes = w.air.inbound.filter(e => e.state === 'inbound' && !e.by && w.seen(e));
        const same = foes.filter(e => e.sector === a.sector);
        const pick = same[0] || foes[0];
        if (pick && !isRelay && a.ord > 0) w.intercept(a.id, pick.id);
      }
    }
    if (!w.wireReady && w.wireTimer <= 0) w.resetWire();
    w.step(dt);
  };

  let guard = 0;
  while (!w.over && w.t < 900 && guard++ < 30 * 900) tick();
  const st = w.airStatus() || {};
  return {
    squad: src.squadrons[squadIdx].name, t: Math.round(w.t), over: w.over, won: !!w.won,
    wave: w.camp.wave, waveOf: w.camp.wavesToWin, kills: st.kills, leaked: st.leaked,
    misses: st.misses, launched: w.launched, live: (w.air.inbound || []).length,
    score: w.campaignScore()
  };
}

const seeds = [];
for (let i = 0; i < OVER.seeds; i++) seeds.push(31100 + i * 7919);
for (let s = 0; s < 3; s++) {
  const rows = seeds.map(sd => runFor(s, sd));
  const wins = rows.filter(r => r.won).length;
  const avg = k => (rows.reduce((x, r) => x + r[k], 0) / rows.length).toFixed(1);
  const best = rows.slice().sort((a, b) => b.kills - a.kills)[0];
  console.log(rows[0].squad.padEnd(5),
    'win', wins + '/' + rows.length,
    'kill', avg('kills'), 'leak', avg('leaked'),
    'wave', avg('wave') + '/' + rows[0].waveOf,
    'launch', avg('launched'), 'score', avg('score'),
    '| best', JSON.stringify({ k: best.kills, l: best.leaked, w: best.wave, won: best.won }));
}
