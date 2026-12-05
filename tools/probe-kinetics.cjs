/* 起降动效数值体检：确认「弹射加速 / 拦阻减速」的曲线形状
 * 用法：node tools/probe-kinetics.cjs
 */
const path = require('path');
const root = path.resolve(__dirname, '..');
const fs = require('fs');
const vm = require('vm');

const sandbox = { console: console, Math: Math, module: { exports: {} } };
sandbox.window = sandbox;
vm.createContext(sandbox);
['js/carrier.js', 'data/level1.js', 'data/level2.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});
const K = sandbox.CARRIER;
const L1 = sandbox.LEVEL1, L2 = sandbox.LEVEL2;

function fmt(n) { return (Math.round(n * 10) / 10).toFixed(1); }

/* 弹射：v4 满油满弹，先滑到 C2 再放飞 */
const w = new K.World(L1);
const ac = w.aircraftById('v4');
w.order(ac, 'C2');
let g0 = 0;
while (g0++ < 2000 && ac.state !== 'atCat') w.step(1 / 30);
console.log('到达弹射位 =', ac.state, ac.node, ' 油', ac.fuel, ' 弹', ac.ord);
const r = w.launch(ac);
console.log('弹射 launch ok =', r.ok, ac.state);
const rows = [];
let prevX = null;
for (let i = 0; i <= 40; i++) {
  const p = w.pos(ac);
  if (i % 5 === 0) rows.push('t=' + fmt(i / 10) + 's  x=' + fmt(p.x) + '  v=' + fmt(w.speedOf(ac) * 3.6) + ' km/h');
  prevX = p.x;
  w.step(1 / 10);
}
console.log(rows.join('\n'));

/* 拦阻：v1 请求进场，推进到 rollout 段 */
const w2 = new K.World(L2);
const v5 = w2.aircraftById('v5'), v6 = w2.aircraftById('v6');
w2.order(v5, 'PB1'); w2.order(v6, 'PB2');
let g = 0;
while (g++ < 1200) w2.step(1 / 30);
const a1 = w2.aircraftById('v1');
console.log('\n进场 ok =', w2.approach(a1).ok, a1.state);
g = 0;
while (a1.state === 'approach' && g++ < 900) w2.step(1 / 30);
console.log('接地后状态 =', a1.state, ' 速度 =', fmt(w2.speedOf(a1) * 3.6), 'km/h');
const rows2 = [];
const t0 = w2.t;
while (a1.state === 'rollout') {
  rows2.push('t+' + fmt(w2.t - t0) + 's  x=' + fmt(w2.pos(a1).x) + '  v=' + fmt(w2.speedOf(a1) * 3.6) + ' km/h');
  w2.step(0.5);
}
console.log(rows2.join('\n'));
console.log('回收计数 =', w2.recovered, ' 状态 =', a1.state);
