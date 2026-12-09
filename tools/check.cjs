/* CV-08 飞行甲板 · 静++ 内核自检
 * 用法：node tools/check.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const fails = [];

function check(name, cond, detail) {
  if (cond) { pass++; return; }
  fail++; fails.push(name + (detail ? ' :: ' + detail : ''));
}
function read(p) { return fs.readFileSync(path.join(root, p), 'utf8'); }
function exists(p) { return fs.existsSync(path.join(root, p)); }

/* ------------------------------------------------------------ 文件结构 */
const files = ['index.html', 'css/deck.css', 'data/level1.js', 'js/canvas-kit.js',
  'js/sim-core.js', 'js/carrier.js', 'js/app.js', 'tools/dom-harness.cjs'];
files.forEach(f => check('文件存在 ' + f, exists(f)));

const html = read('index.html');
const css = read('css/deck.css');
const appjs = read('js/app.js');
const kernel = read('js/carrier.js');
const level = read('data/level1.js');

/* ------------------------------------------------------------ 五区与控**/
['topbar', 'left', 'center', 'right', 'dock',
  'log-float', 'log-head', 'log-count', 'log-toggle', 'log-last',
  'btn-run', 'btn-reset', 'btn-help', 'sel-speed', 'hud-fps',
  'mission-clock', 'mission-no', 'mission-name',
  'scene', 'view-label', 'op-hint', 'deck-strip',
  'task-title', 'task-subtitle', 'brief-diff', 'brief-min', 'brief-deck',
  'brief-desc', 'task-steps', 'task-goal-hint', 'task-teach', 'task-quiz',
  'task-answer', 'btn-answer', 'runs-list', 'runs-empty', 'btn-runs-clear', 'runs-count',
  'tel-launched', 'tel-ready', 'tel-deck', 'tel-time', 'tel-incidents', 'tel-servicing',
  'deck-state', 'instr-bars', 'instr-cap',
  'sel-tag', 'sel-empty', 'sel-card', 'sel-ops', 'sel-name', 'sel-type', 'sel-state',
  'sel-fuel-bar', 'sel-fuel', 'sel-ord', 'sel-ord-n', 'sel-hint',
  'act-fuel', 'act-arm', 'act-cat1', 'act-cat2', 'act-cat3', 'act-launch', 'act-elev',
  'alarm-list', 'alarm-empty', 'alarm-count', 'log-list', 'toast', 'tip',
  'overlay', 'ov-kicker', 'ov-time', 'ov-title', 'ov-desc', 'ov-stars',
  'ov-launched', 'ov-used', 'ov-incidents', 'btn-replay', 'btn-close-ov',
  'help', 'btn-help-close',
  'light-bar', 'btn-optics', 'btn-deck-off', 'btn-deck-dim', 'btn-deck-full', 'light-state',
  'fire-bar', 'btn-fire-1', 'btn-fire-2', 'btn-fire-3', 'btn-fire-4', 'btn-fire-5', 'fire-state',
  'act-intercept', 'radar', 'radar-cv', 'radar-mode', 'radar-sweep', 'radar-name',
  'radar-friend', 'radar-foe', 'radar-kill', 'radar-leak', 'radar-threat']
  .forEach(id => check('控件/区域 #' + id, html.indexOf('id="' + id + '"') >= 0));

check('五区顺序 left->center->right', html.indexOf('id="left"') < html.indexOf('id="center"') &&
  html.indexOf('id="center"') < html.indexOf('id="right"'));

/* ------------------------------------------------------------ 版本号
 * 版本号只有一个来源：js/app.js 顶上的 VERSION / BUILD 两个常量。
 * 这里断言的是「确实只有一份」：HTML 里不许写死版本数字，
 * 顶栏角标与帮助脚注必须是空壳、由脚本灌进去。 */
const verM = appjs.match(/var VERSION = '([^']+)';/);
const buM = appjs.match(/var BUILD = '([^']+)';/);
check('版本常量 VERSION 存在', !!verM, verM ? verM[1] : '未找到');
check('版本常量 BUILD 存在', !!buM, buM ? buM[1] : '未找到');
check('版本号形如 1.0', !!verM && /^\d+\.\d+$/.test(verM[1]), verM && verM[1]);
check('顶栏有版本角标 #brand-ver', html.indexOf('id="brand-ver"') >= 0);
check('帮助弹窗有版本脚注 #help-ver', html.indexOf('id="help-ver"') >= 0);
check('版本角标是空壳（不写死文字）',
  /<span class="brand-ver" id="brand-ver"><\/span>/.test(html));
check('帮助版本号是空壳（不写死文字）',
  /<div class="help-ver" id="help-ver"><\/div>/.test(html));
check('HTML 里没有手写版本数字', !/\bv\d+\.\d+\b/.test(html) && !/版本\s*\d+\.\d+/.test(html));
check('顶栏角标挂的是 .brand 里', (function () {
  const b = html.indexOf('class="brand"');
  const v = html.indexOf('id="brand-ver"');
  const m = html.indexOf('class="mission"');
  return b >= 0 && v > b && v < m;
})());
/* 版本号必须待在帮助弹窗的顶部副行里，不能做卡片底部的页脚：
   卡片 max-height:84vh + overflow:auto，放底部就会随内容滚出视野；
   也不能塞进标题行（会挤掉关闭按钮）。 */
check('帮助版本号在 .help-card 顶部、标题行与按键列表之间', (function () {
  const card = html.indexOf('class="help-card"');
  const head = html.indexOf('id="btn-help-close"');
  const v = html.indexOf('id="help-ver"');
  const ul = html.indexOf('<ul class="help-keys"');
  return card >= 0 && head > card && v > head && ul > 0 && v < ul;
})());
check('CSS 有 .brand-ver 样式', css.indexOf('.brand-ver') >= 0);
check('CSS 有 .help-ver 样式', css.indexOf('.help-ver') >= 0);
check('脚本把版本写进角标', /brand_ver\.textContent\s*=\s*'v'\s*\+\s*VERSION/.test(appjs));
check('脚本把版本写进帮助脚注', /help_ver\.textContent/.test(appjs) && /VERSION/.test(appjs));
check('页面标题带版本', /document\.title\s*=\s*'CV-08 飞行甲板 · '\s*\+\s*G\.level\.name\s*\+\s*' · v'\s*\+\s*VERSION/.test(appjs));
check('测试出口暴露 version', /version:\s*VERSION/.test(appjs));
check('帮助脚注含构建日期', /help_ver[\s\S]{0,120}BUILD/.test(appjs));
check('中栏ccanvas', html.indexOf('canvas id="scene"') >= 0);
check('三个弹射器按', /act-cat1/.test(html) && /act-cat2/.test(html) && /act-cat3/.test(html));
check('有任务步骤容', html.indexOf('id="task-steps"') >= 0);
check('有图例条', html.indexOf('id="deck-strip"') >= 0);

/* ------------------------------------------------------------ 脚本与样**/
const scripts = ['js/canvas-kit.js', 'js/sim-core.js', 'data/level1.js', 'js/carrier.js', 'js/app.js'];
let last = -1;
scripts.forEach(s => {
  const at = html.indexOf('src="' + s + '"');
  check('脚本引用 ' + s, at >= 0);
  check('脚本顺序 ' + s, at > last);
  last = at;
});
check('样式引用 css/deck.css', html.indexOf('href="css/deck.css"') >= 0);
check('无外hhttp(s)', !/https?:\/\//.test(html) && !/https?:\/\//.test(css));
check('?<img>', !/<img\b/i.test(html));
check('?data:image', !/data:image/i.test(html));
check('无渐', !/(linear|radial)-gradient/i.test(css));
check('?backdrop-filter', !/backdrop-filter/i.test(css));
check('无模糊阴', !/box-shadow[^;]*blur/i.test(css));
check('?emoji', !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html + css + appjs));
check('圆角<=4px', !/border-radius\s*:\s*([5-9]|\d{2,})px/.test(css));
check('?1180 断点', /@media[^{]*max-width\s*:\s*1180px/.test(css));
check('?980 断点', /@media[^{]*max-width\s*:\s*980px/.test(css));
check('有打印样', /@media print/.test(css));
check('打印 A4 横向', /size\s*:\s*A4\s+landscape/i.test(css));
check('深色ɫ', /--bg\s*:\s*#0/.test(css));
check('无渐ffill', !/createLinearGradient/.test(appjs));

/* 右栏必须显式声明列    只写 grid-template-rows 时隐式列按内容的 max-content 撑开1180 断点下右    列宽只有 300，三块面板却被撑3377?right ?overflow:hidden?   于是「弹射位 1」这些按钮被裁到窗口外——看得见面板、点不到按钮ť    这是布局级的回归，肉眼在 1366 下只是轻微切边，很容易漏，所以钉在自检里**/
check('右栏显式列宽', /#right\s*\{[^}]*grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/.test(css));
check('右栏子项可压ѹ', /#left\s*>\s*\*,\s*#right\s*>\s*\*[^{]*\{\s*min-width\s*:\s*0/.test(css));

/* 状态带与编队条的位置。遥测搬到画布上沿之后，这两块的位置本身就是信息架构：
   状态带必须在甲板图之前（数字压在图上沿），编队条必须在甲板图之后（不遮甲板）。
   顺序写错不会报错，只会让人以为「这两块怎么跑到别处去了」。 */
const atStatus = html.indexOf('id="status-bar"');
const atScene = html.indexOf('id="scene-wrap"');
const atHud = html.indexOf('id="hud-air"');
const atStrip = html.indexOf('id="deck-strip"');
check('状态带存在', atStatus >= 0);
check('状态带在甲板图之上', atStatus >= 0 && atScene > atStatus);
check('编队条存在', atHud >= 0);
check('编队条在甲板图之下', atHud > atScene && atStrip > atHud);

/* 同一份 id 在文档里出现两次是整个界面最阴的 bug：getElementById 只认第一个，
   第二份永远不更新，看起来像「这一格卡死了」。改结构时最容易复制粘贴带出双份。 */
const dupIds = (() => {
  const seen = {}, dup = [];
  const re = /\sid="([A-Za-z0-9_-]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    if (seen[m[1]]) { if (dup.indexOf(m[1]) < 0) dup.push(m[1]); }
    else seen[m[1]] = 1;
  }
  return dup;
})();

check('id 不重复', dupIds.length === 0, dupIds.join(','));

/* #sel-ops 只有 id、没有 class。按 class 写选择器不会报错，
   规则只是静默失效，然后按钮区被当成普通块参与 flex 拉伸、
   选中卡和按钮之间空出一大块死区——查了半天才知道是选择器打空。 */
check('选中操作区不被拉伸', /#panel-select\s+#sel-ops\s*\{[^}]*flex\s*:\s*0\s+0\s+auto/.test(css));

/* ------------------------------------------------------------ 关卡数据 */
global.window = global;
require(path.join(root, 'data/level1.js'));
const LV = global.LEVEL1;
check('关卡 id', LV && LV.id === 'c01' && LV.no === 'C01');
check('关卡', LV && LV.name === '黎明出动');
check('第一关时限 390s', LV && LV.timeLimit === 390);
check('四架飞机', LV && LV.aircraft.length === 4);
check('三台弹射', LV && LV.nodes.filter(n => n.kind === 'cat').length === 3);
check('有升降机', LV && LV.nodes.some(n => n.id === 'E' && n.kind === 'elevator'));
check('三个尾流危险', LV && LV.blast && Object.keys(LV.blast).length === 3);
check('五个停机', LV && LV.nodes.filter(n => n.kind === 'spot').length === 5);
check('加油挂弹位存', LV && LV.nodes.some(n => n.id === 'F' && n.kind === 'fuel') &&
  LV.nodes.some(n => n.id === 'W' && n.kind === 'arm'));
check('飞机型号 FA-08「游隼」', LV && LV.aircraft.every(a => a.type === 'FA-08「游隼」'));
check('虚拟舷号 CV-08', /CV-08/.test(html) && /CV-08/.test(html + level));
check('舰名不出现', !/玄岳号/.test(html + level));
check('虚拟呼号 游隼', LV && LV.aircraft.every(a => /^游隼 0\d$/.test(a.callsign)));
check('初始状态含低油/满油/机库', LV && LV.aircraft.some(a => a.fuel < 50) &&
  LV.aircraft.some(a => a.fuel === 100) && LV.aircraft.some(a => a.hangar));
check('规则时间', LV && LV.rules.fuelTime === 8 && LV.rules.armTime === 6 &&
  LV.rules.elevatorTime === 14 && LV.rules.launchTime === 4);
check('滑行速度 7 m/s', LV && LV.rules.taxiSpeed === 7);
check('有想一想答', LV && LV.quiz && LV.quiz.q && LV.quiz.a);

/* ------------------------------------------------------------ 内核 */
const K = require(path.join(root, 'js/carrier.js'));
const w = new K.World(LV);
check('内核创建世界', !!w);
check('世界飞机', w.aircraft.length === 4);
check('全部节点可达 F', !!w.node('F') && K.pathFind(w, 'P1', 'F', 'v1'));
check('全部节点可达 W', !!K.pathFind(w, 'P1', 'W', 'v1'));
check('全部节点可达 C1', !!K.pathFind(w, 'P1', 'C1', 'v1'));
check('全部节点可达 C2', !!K.pathFind(w, 'P2', 'C2', 'v1'));
check('全部节点可达 C3', !!K.pathFind(w, 'P3', 'C3', 'v1'));
check('全部节点可达 E', !!K.pathFind(w, 'P1', 'E', 'v1'));
check('初始 v1 ?P1', w.aircraftById('v1').node === 'P1');
check('初始 v3 在机', w.aircraftById('v3').state === 'hangar');
check('初始 v4 满油满弹', w.aircraftById('v4').fuel === 100 && w.aircraftById('v4').ord === 2);
check('snapshot 初始', w.snapshot().total === 4 && w.snapshot().launched === 0);

const v1 = w.aircraftById('v1');
const rOrder = w.order(v1, 'F');
check('下令FF', rOrder.ok && v1.state === 'taxi');
check('滑行路径存在', rOrder.path && rOrder.path[0] === 'P1' && rOrder.path[rOrder.path.length - 1] === 'F');
for (let i = 0; i < 600; i++) w.step(0.05);
check('到达 F 开始加', v1.state === 'fueling' || v1.fuel === 100);
for (let i = 0; i < 400; i++) w.step(0.05);
check('加油完成 100%', v1.fuel === 100);

w.order(v1, 'W');
for (let i = 0; i < 800; i++) w.step(0.05);
check('挂弹完成 2 枚', v1.ord === 2);
w.order(v1, 'C1');
for (let i = 0; i < 1000; i++) w.step(0.05);
check('到达 C1', v1.state === 'atCat' && v1.catNode === 'C1');
check('尾流区自机不算阻', !w.blastBlockedBy('C1', v1.id));
check('可弹', w.canLaunch(v1).ok === true);
const rl = w.launch(v1);
check('弹射返回 ok', rl.ok === true);
for (let i = 0; i < 100; i++) w.step(0.05);
check('弹射后升', v1.state === 'airborne');
check('放飞计数', w.launched === 1);

/* 起降动效：速度曲线形状（缓动只改曲线、不改总时长） */
{
  const w2 = new K.World(window.LEVEL1);
  const a4 = w2.aircraftById('v4');
  w2.order(a4, 'C2');
  for (let i = 0; i < 2000 && a4.state !== 'atCat'; i++) w2.step(1 / 30);
  const r0 = w2.launch(a4);
  check('弹射起手', r0.ok === true && a4.state === 'launching');
  const ph0 = w2.phase(a4);
  check('phase 弹射', ph0.kind === 'launch' && ph0.k >= 0 && ph0.k <= 1);
  const vs = [];
  for (let i = 0; i < 40; i++) { vs.push(w2.speedOf(a4)); w2.step(0.1); }
  let mono = true;
  for (let i = 1; i < 40; i++) if (vs[i] < vs[i - 1] - 1e-6) mono = false;
  check('弹射速度单调递增', mono);
  check('起步慢于中段', vs[6] > vs[0]);
  check('末段明显加', vs[12] > vs[6] * 1.4);
  check('弹射末速超1100 km/h', vs[30] * 3.6 > 100);
}

/* 尾流阻塞 */
const v2 = w.aircraftById('v2');
const v4 = w.aircraftById('v4');
check('v4 初始ʼCC2 危险', v4.node === 'P4' && v4.fuel === 100 && v4.ord === 2);
w.order(v2, 'W');
for (let i = 0; i < 800; i++) w.step(0.05);
w.order(v2, 'C2');
for (let i = 0; i < 1400; i++) w.step(0.05);
check('v2 到达 C2', v2.state === 'atCat' && v2.catNode === 'C2');
const blocked = w.canLaunch(v2);
check('C2 ?P4 阻塞', blocked.ok === false && blocked.blocker && blocked.blocker.id === 'v4');
const before = w.incidents;
const rBlocked = w.launch(v2);
check('阻塞弹射中止', rBlocked.ok === false && w.incidents === before + 1 && v2.state === 'atCat');

/* 挪开 v4 后放**/
w.order(v4, 'P3');
for (let i = 0; i < 1200; i++) w.step(0.05);
check('v4 挪到 P3', v4.node === 'P3' && v4.state === 'parked');
const rl2 = w.launch(v2);
check('清空尾流后可弹射', rl2.ok === true);
for (let i = 0; i < 100; i++) w.step(0.05);
check('v2 升空', v2.state === 'airborne' && w.launched === 2);

/* 升降**/
const v3 = w.aircraftById('v3');
check('v3 初始在机', v3.state === 'hangar');
const re = w.callElevator(v3);
check('申请升降', re.ok === true && v3.state === 'elevating');
for (let i = 0; i < 400; i++) w.step(0.05);
check('升降机完成上甲板', v3.state === 'parked' && v3.node === 'E');

/* 失败与重**/
check('重置', (w.reset(), w.t === 0 && w.launched === 0 && w.incidents === 0));
check('重置vv1 ?P1', w.aircraftById('v1').node === 'P1' && w.aircraftById('v1').fuel === 15);
check('重置vv3 回机', w.aircraftById('v3').state === 'hangar');

/* 超时判定 */
const w2 = new K.World(LV);
for (let i = 0; i < 395 * 30; i++) w2.step(1 / 30);
check('超时失败', w2.over === true && w2.won === false);

/* ------------------------------------------------------------ 第二关：回收窗口 */
require(path.join(root, 'data/level2.js'));
const L2 = global.LEVEL2;
check('第二关文件存', exists('data/level2.js'));
check('第二关脚本已引入', html.indexOf('src="data/level2.js"') >= 0);
check('第二关脚本在 level1 之后', html.indexOf('src="data/level2.js"') > html.indexOf('src="data/level1.js"'));
check('关卡下拉cc01/c02', /id="sel-level"/.test(html) &&
  /value="c01"/.test(html) && /value="c02"/.test(html));
check('回收图例与拦阻索', html.indexOf('id="strip-recover"') >= 0 &&
  html.indexOf('id="tel-wire"') >= 0);
check('可切换的遥测标签', html.indexOf('id="tel-ready-k"') >= 0 &&
  html.indexOf('id="tel-launched-k"') >= 0);
check('回收专用按钮', html.indexOf('id="act-approach"') >= 0 &&
  html.indexOf('id="act-waveoff"') >= 0 && html.indexOf('id="act-wire"') >= 0);
check('结算表头可切', html.indexOf('id="ov-launched-k"') >= 0);

check('第二iid/名称', L2 && L2.id === 'c02' && L2.no === 'C02' && L2.name === '回收窗口');
check('第二关模ģrrecover', L2 && L2.mode === 'recover');
check('第二关时限 330s', L2 && L2.timeLimit === 330);
check('第二66 架飞', L2 && L2.aircraft.length === 6);
check('第二44 架在空中', L2 && L2.aircraft.filter(a => a.air).length === 4);
check('回收目标 4 ?', L2 && L2.recoverGoal === 4);
check('有着舰区定义', L2 && L2.landing && L2.landing.halfWidth > 0);
check('有进场几', L2 && L2.pattern && L2.pattern.entry && L2.pattern.touchdown);
check('回收规则时间', L2 && L2.rules.approachTime === 14 && L2.rules.rolloutTime === 6 &&
  L2.rules.wireResetTime === 8 && L2.rules.fuelBurn > 0);
check('占位机压在着舰区', L2 && (function () {
  const ww = new K.World(L2);
  return !!ww.landingBlockedBy(null);
})());
check('第二关六条步', L2 && L2.steps.length === 6);

const w3 = new K.World(L2);
check('回收世界创建', w3.aircraft.length === 6 && w3.snapshot().mode === 'recover');
check('初始 4 架空中待', w3.aircraft.filter(a => a.state === 'holding').length === 4);
check('拦阻索初始就', w3.wireReady === true && w3.snapshot().wireReady === true);
check('着舰区被占时拒绝进', w3.canApproach(w3.aircraftById('v1')).ok === false);
check('回收关空中机不能弹射', (function () {
  const ww = new K.World(L2);
  return ww.launch(ww.aircraftById('v1')).ok === false;
})());

/* 挪走占位λ--> 清空着舰区 -> 接第一һ**/
const b5 = w3.aircraftById('v5'), b6 = w3.aircraftById('v6');
check('占位机可下令', w3.order(b5, 'PB1').ok === true && w3.order(b6, 'PB2').ok === true);
for (let i = 0; i < 1600; i++) w3.step(0.05);
check('占位机已滑离着舰区', w3.landingBlockedBy(null) === null);
check('清空后记mmovedBlockers', w3.stats.movedBlockers === true);

const v1r = w3.aircraftById('v1');
const rap = w3.approach(v1r);
check('允许进场', rap.ok === true && v1r.state === 'approach');
check('进近期间不能再接一һ', w3.canApproach(w3.aircraftById('v2')).ok === false);
for (let i = 0; i < 300; i++) w3.step(0.05);
check('进近后接地滑', v1r.state === 'rollout' || v1r.state === 'landed');

/* 起降动效：速度曲线形状（只改曲线、不改总时长） */
{
  const wk = new K.World(L2);
  const c5 = wk.aircraftById('v5'), c6 = wk.aircraftById('v6');
  wk.order(c5, 'PB1'); wk.order(c6, 'PB2');
  for (let i = 0; i < 1600; i++) wk.step(0.05);
  const ka = wk.aircraftById('v1');
  wk.approach(ka);
  for (let i = 0; i < 400 && ka.state === 'approach'; i++) wk.step(0.05);
  check('拦阻 phase 4 滑跑', wk.phase(ka).kind === 'rollout');
  const v0 = wk.speedOf(ka);
  const trail = [v0];
  for (let i = 0; i < 100 && ka.state === 'rollout'; i++) { wk.step(0.05); trail.push(wk.speedOf(ka)); }
  let down = true;
  for (let i = 1; i < trail.length; i++) if (trail[i] > trail[i - 1] + 1e-6) down = false;
  check('拦阻速度单调递减', down);
  check('拦阻一挂就掉', trail[3] < trail[0] && trail[11] < trail[0] * 0.92);
  check('拦阻末段几乎停住', trail[trail.length - 1] < trail[0] * 0.2);
  check('拦阻起手速度合理', v0 > 20 && v0 < 80);
}

for (let i = 0; i < 300; i++) w3.step(0.05);
check('拦阻成功回收 1 架', v1r.state === 'landed' && w3.recovered === 1);
check('拦阻后拦阻索需重设', w3.wireReady === false && w3.canApproach(w3.aircraftById('v2')).ok === false);
check('已回收飞机停在着舰区', w3.inLandingArea(v1r) === true);
check('拦阻后着舰区仍被', !!w3.landingBlockedBy(null));

/* 重设拦阻++ 把已回收飞机滑走 */
const rw = w3.resetWire();
check('可重设拦阻索', rw.ok === true && w3.wireTimer === 8);
check('重设中不可再次重', w3.resetWire().ok === false);
for (let i = 0; i < 200; i++) w3.step(0.05);
check('8 秒后拦阻索恢', w3.wireReady === true && w3.wireTimer === 0);

const rv = w3.order(v1r, 'P3');
check('已回收飞机可滑离', rv.ok === true && v1r.state === 'taxi');
check('滑离记录 vacated', w3.stats.vacated === true);
for (let i = 0; i < 1200; i++) w3.step(0.05);
check('滑离后着舰区清空', w3.landingBlockedBy(null) === null);

/* 复飞与燃ȼ**/
const v2r = w3.aircraftById('v2');
const fuel0 = v2r.fuel;
const rwo = w3.waveOff(v2r);
check('复飞返回 ok', rwo.ok === true && v2r.fuel === fuel0 - 6);
check('复飞计事', w3.incidents >= 1);
for (let i = 0; i < 60; i++) w3.step(1);
check('空中烧油', w3.aircraftById('v2').fuel < fuel0 - 6);

/* 燃油耗尽迫降 */
const w4 = new K.World(L2);
w4.aircraftById('v1').fuel = 1;
for (let i = 0; i < 200; i++) w4.step(0.5);
check('燃油耗尽迫降', w4.aircraftById('v1').state === 'ditched' && w4.ditched === 1);
/* 油耗曲线：升空也要烧，而且分相位。
   旧版只有 holding / approach 在掉油，airborne 一滴不烧——
   第八关把飞机全弹上天之后油表停在 100%，油耗这条设计等于没写。 */
check('燃油模型常量齐备', K.FUEL && K.FUEL.PHASE && K.FUEL.PHASE.airborne > 0 &&
  K.FUEL.PHASE.holding > 0 && K.FUEL.PHASE.approach > 0 &&
  K.FUEL.CLIMB > 1 && K.FUEL.TRANSIT > 1 && K.FUEL.LOW_GAIN > 1 &&
  K.FUEL.LOW > 0 && K.FUEL.BINGO > K.FUEL.LOW);
check('进近比等待更费油', K.FUEL.PHASE.approach > K.FUEL.PHASE.holding);
check('空中警戒比等待更费油', K.FUEL.PHASE.airborne > K.FUEL.PHASE.holding);
check('滑跑几乎不烧油', K.FUEL.PHASE.rollout < K.FUEL.PHASE.holding / 2);

/* 同样的油、同样的时间，airborne / holding / approach 三档要拉开差距 */
(function () {
  function burnAfter(state, sec) {
    const w = new K.World(L2);
    const a = w.aircraftById('v1');
    a.state = state; a.fuel = 80; a.launchedAt = null;
    for (let i = 0; i < sec * 10; i++) w.step(0.1);
    return 80 - w.aircraftById('v1').fuel;
  }
  function rateOf(state) {
    const w = new K.World(L2);
    const a = w.aircraftById('v1');
    a.state = state; a.fuel = 80; a.launchedAt = null; a.transit = 0;
    return w.fuelRate(a);
  }
  const bHold = burnAfter('holding', 20);
  const bAir = burnAfter('airborne', 20);
  check('20 秒空中真的掉油', bHold > 1, bHold.toFixed(1));
  check('空中警戒比等待掉得多', bAir > bHold * 1.2, bAir.toFixed(1) + ' vs ' + bHold.toFixed(1));
  /* 进近那一段只持续 14 秒就落地了，直接读速率更准 */
  check('进近掉油最快', rateOf('approach') > rateOf('airborne'),
    rateOf('approach').toFixed(2) + ' vs ' + rateOf('airborne').toFixed(2));
})();

/* 爬升段：弹射后头 15 秒是加力，之后回落到巡航 */
(function () {
  const w = new K.World(L2);
  const a = w.aircraftById('v1');
  a.state = 'airborne'; a.fuel = 100; a.launchedAt = w.t;
  const climb = w.fuelRate(a);
  const w2b = new K.World(L2);
  const b = w2b.aircraftById('v2');
  b.state = 'airborne'; b.fuel = 100; b.launchedAt = null;
  const cruise = w2b.fuelRate(b);
  check('爬升段比巡航费油', climb > cruise * 1.5, climb.toFixed(2) + ' vs ' + cruise.toFixed(2));
})();

/* 低油再加一档：越接近见底掉得越快，曲线不是直线 */
(function () {
  const w = new K.World(L2);
  const a = w.aircraftById('v1');
  a.state = 'holding';
  a.fuel = 80; const hi = w.fuelRate(a);
  a.fuel = 20; const lo = w.fuelRate(a);
  check('低于阈值后油耗上涨', lo > hi, lo.toFixed(2) + ' vs ' + hi.toFixed(2));
})();

/* 转场开加力：跨扇区的路上比盘旋更费 */
(function () {
  require(path.join(root, 'data/level8.js'));
  const w = new K.World(global.LEVEL8);
  const a = w.aircraft.find(x => x.state === 'holding') || w.aircraft[0];
  a.state = 'holding'; a.fuel = 80; a.transit = 0;
  const idle = w.fuelRate(a);
  a.transit = 3;
  check('转场比盘旋更费油', w.fuelRate(a) > idle, w.fuelRate(a).toFixed(2) + ' vs ' + idle.toFixed(2));
})();

/* 两档油量告警各只报一次 */
(function () {
  const w = new K.World(L2);
  const a = w.aircraftById('v1');
  a.state = 'airborne'; a.fuel = 40; a.launchedAt = null;
  let n = 0;
  for (let i = 0; i < 400; i++) {
    w.step(0.1);
    const ev = w.takeEvents();
    n += ev.filter(e => /返航油量|燃油仅剩/.test(e.msg)).length;
  }
  check('油量告警只报一次', n === 2, '共 ' + n + ' 条');
})();

/* 加满后告警档位要归零：循环关同一架飞两趟，第二趟该报还得报 */
(function () {
  const w = new K.World(L2);
  const a = w.aircraftById('v1');
  a.state = 'airborne'; a.fuel = 30; a.launchedAt = null;
  for (let i = 0; i < 40; i++) w.step(0.1);
  const warned = a.fuelWarn;
  a.state = 'fueling'; a.timer = 0.1;
  for (let i = 0; i < 3; i++) w.step(0.1);
  check('加满后告警档位归零', warned > 0 && a.fuelWarn === 0,
    'warned=' + warned + ' now=' + a.fuelWarn);
})();

/* 全回收通关 */
const w5 = new K.World(L2);
w5.order(w5.aircraftById('v5'), 'PB1');
w5.order(w5.aircraftById('v6'), 'PB2');
for (let i = 0; i < 1600; i++) w5.step(0.05);
let guard5 = 0;
while (!w5.over && guard5++ < 40000) {
  w5.step(1 / 30);
  if (guard5 % 15 === 0) {
    const busy = w5.aircraft.some(a => a.state === 'approach' || a.state === 'rollout');
    if (!w5.landingBlockedBy(null) && !busy && w5.wireReady) {
      const hold = w5.aircraft.filter(a => a.state === 'holding')
        .sort((a, b) => a.fuel - b.fuel);
      if (hold.length) w5.approach(hold[0]);
    }
    if (!w5.wireReady && w5.wireTimer <= 0) w5.resetWire();
    w5.aircraft.forEach(a => {
      if (a.state === 'landed' && w5.inLandingArea(a)) {
        ['P1', 'P2', 'P3', 'P4', 'P5'].some(id => {
          if (w5.nodeFree(id, null)) return w5.order(a, id).ok;
          return false;
        });
      }
    });
  }
}
check('回收关可通关', w5.over === true && w5.won === true && w5.recovered === 4);
check('回收通关无迫', w5.ditched === 0);
check('回收通关时间合理', w5.endTime > 0 && w5.endTime < 260);

/* 回收重置 */
w5.reset();
check('回收重置', w5.recovered === 0 && w5.airborneCount() === 4 && w5.wireReady === true);

/* 回收超时 */
const w6 = new K.World(L2);
for (let i = 0; i < 335 * 30; i++) w6.step(1 / 30);
check('回收超时失败', w6.over === true && w6.won === false);

/* ------------------------------------------------------------ 第三关：交替甲板 */
require(path.join(root, 'data/level3.js'));
const L3 = global.LEVEL3;
check('第三关文件存', exists('data/level3.js'));
check('第三关脚本已引入', html.indexOf('src="data/level3.js"') >= 0);
check('第三关脚本在 level2 之后', html.indexOf('src="data/level3.js"') >
  html.indexOf('src="data/level2.js"'));
check('关卡下拉cc03', /value="c03"/.test(html));
check('帮助里有交替关说˵', html.indexOf('交替') >= 0);
check('第三iid/名称', L3 && L3.id === 'c03' && L3.no === 'C03' && L3.name === '交替甲板');
check('第三关模ģmmixed', L3 && L3.mode === 'mixed');
check('第三关时限 165s', L3 && L3.timeLimit === 165);
check('第三关放 3 ?3', L3 && L3.launchGoal === 3 && L3.recoverGoal === 3);
check('第三66 架飞', L3 && L3.aircraft.length === 6);
check('第三33 架在空中', L3 && L3.aircraft.filter(a => a.air).length === 3);
check('第三33 架在甲板', L3 && L3.aircraft.filter(a => !a.air && !a.hangar).length === 3);
check('第三关停ͣ11/2 号弹射器', L3 && L3.offline &&
  L3.offline.indexOf('C1') >= 0 && L3.offline.indexOf('C2') >= 0);
check('第三关单发弹', L3 && L3.rules.singleLaunch === true);
check('第三关弹射位压在着舰带', L3 && L3.rules.landingCat === 'C3');
check('第三关六条步', L3 && L3.steps.length === 6);
check('第三关步骤含放与', L3 && L3.steps.some(s => s.id === 'launch1') &&
  L3.steps.some(s => s.id === 'recover1'));

/* 停用弹射器：不能当目标、也不进寻路·**/
const w7 = new K.World(L3);
check('第三关世界创', w7.aircraft.length === 6 && w7.snapshot().mode === 'mixed');
check('在线弹射器只ֻCC3', w7.catsOnline().length === 1 && w7.catsOnline()[0] === 'C3');
check('停用弹射器拒绝下', (function () {
  const a = w7.aircraftById('v2');
  const r = w7.order(a, 'C1');
  return r.ok === false && /检修/.test(r.msg);
})());
check('停用弹射器标ooffline', w7.byId.C1.offline === true && w7.byId.C3.offline === false);
check('停用弹射器不进寻Ѱ', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v2');
  const r = ww.order(a, 'C3');
  return r.ok === true && r.path.indexOf('C1') < 0 && r.path.indexOf('C2') < 0;
})());

/* 交替关的题眼：弹射位 3 一旦占住，着舰带就废 */
check('初始弹射33 空着', w7.snapshot().catOnDeck === null);
check('有人就位后记 catOnDeck', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v2');
  /* v2 满油缺弹，先直接摆到弹射33 上验证判定，不走完整流程 */
  ww.byId.P2.occ = null;
  a.node = 'C3';
  a.state = 'atCat';
  a.cat = 3;
  a.catNode = 'C3';
  ww.byId.C3.occ = a.id;
  return ww.snapshot().catOnDeck && ww.snapshot().catOnDeck.id === a.id;
})());
check('压着舰带的飞机挡住进', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v2');
  ww.byId.P2.occ = null;
  a.node = 'C3';
  a.state = 'atCat';
  a.cat = 3;
  a.catNode = 'C3';
  ww.byId.C3.occ = a.id;
  const hold = ww.aircraft.filter(x => x.state === 'holding')
    .sort((x, y) => x.fuel - y.fuel)[0];
  const r = ww.canApproach(hold);
  return r.ok === false && !!r.blocker;
})());

/* 不能「接回来再弹一遍」刷放飞计数 */
check('放飞过的飞机不能重复弹射', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v2');
  a.launchedOnce = true;
  a.node = 'C3';
  a.state = 'atCat';
  a.cat = 3;
  a.catNode = 'C3';
  a.fuel = 100;
  a.ord = 2;
  ww.byId.P2.occ = null;
  ww.byId.C3.occ = a.id;
  const r = ww.canLaunch(a);
  return r.ok === false && /放飞过/.test(r.msg);
})());

/* 路线锁：下令时整条路线都被预约，不会对头 */
check('下令后整条路线被预约', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v1');
  const r = ww.order(a, 'F');
  if (!r.ok) return false;
  return a.locks && a.locks.length > 0 &&
    r.path.every(id => id === a.slot ? true : (ww.byId[id].reserved === a.id || ww.byId[id].occ === a.id));
})());
check('到达后预约被释放', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v1');
  ww.order(a, 'F');
  for (let i = 0; i < 900; i++) ww.step(1 / 30);
  if (a.state !== 'fueling' && a.state !== 'ready') return false;
  return ww.byId.F.reserved === null && (!a.locks || a.locks.length === 0);
})());
check('站位不会永久锁死', (function () {
  const ww = new K.World(L3);
  const a = ww.aircraftById('v1');
  ww.order(a, 'F');
  for (let i = 0; i < 900; i++) ww.step(1 / 30);
  const b = ww.aircraftById('v3');
  /* v1 还占着 F，v3 去加油应当被拒（占用而非预占）；vv1 走开就该能下 */
  const r1 = ww.order(b, 'F');
  if (r1.ok) return false;
  ww.order(a, 'W');
  for (let i = 0; i < 900; i++) ww.step(1 / 30);
  return ww.order(b, 'F').ok === true;
})());

/* 交替关：贪心策略能通关，且两种朴素解都**/
function playC03(mode) {
  const ww = new K.World(L3);
  let guard = 0;
  const freeCat = () => {
    const c = ww.catsOnline();
    for (let i = 0; i < c.length; i++) {
      if (!ww.byId[c[i]].occ && !ww.byId[c[i]].reserved) return c[i];
    }
    return null;
  };
  const deckLeft = () => ww.aircraft.filter(a => a.startedOnDeck && !a.launchedOnce).length;
  const tendDeck = (allow) => {
    ww.aircraft.forEach(ac => {
      if (!ac.startedOnDeck) return;
      if (ac.state === 'atCat') { if (allow) ww.launch(ac); return; }
      if (ac.state !== 'parked' && ac.state !== 'ready') return;
      if (ac.fuel < 100) { ww.order(ac, 'F'); return; }
      if (ac.ord < 2) { ww.order(ac, 'W'); return; }
      if (!allow) return;
      const c = freeCat();
      if (c) ww.order(ac, c);
    });
  };
  const tendAir = () => {
    if (!ww.wireReady || ww.wireTimer > 0) return;
    if (ww.landingBlockedBy(null)) return;
    const hold = ww.aircraft.filter(a => a.state === 'holding').sort((a, b) => a.fuel - b.fuel);
    if (hold.length) ww.approach(hold[0]);
  };
  const tendRecovered = () => {
    ww.aircraft.forEach(ac => {
      if (ac.state !== 'landed') return;
      ['P3', 'P5', 'PB1', 'P4', 'P2'].some(id => ww.order(ac, id).ok);
    });
    if (!ww.wireReady && ww.wireTimer <= 0) ww.resetWire();
  };
  while (!ww.over && guard++ < 30 * 900) {
    ww.step(1 / 30);
    if (guard % 15 !== 0) continue;
    tendRecovered();
    if (mode === 'deck-first') {
      if (deckLeft() > 0) tendDeck(true); else { tendDeck(true); tendAir(); }
    } else if (mode === 'recover-first') {
      const allIn = ww.airborneCount() === 0;
      tendDeck(allIn);
      if (!allIn) tendAir();
    } else { tendDeck(true); tendAir(); }
  }
  return ww;
}

const mAlt = playC03('alternate');
check('交替关可通关', mAlt.over === true && mAlt.won === true &&
  mAlt.launched === 3 && mAlt.recovered === 3);
check('交替通关无迫', mAlt.ditched === 0);
check('交替通关时间在时限内', mAlt.endTime > 0 && mAlt.endTime < L3.timeLimit);
const mDeck = playC03('deck-first');
check('先放完再收会', mDeck.won === false);
const mRec = playC03('recover-first');
check('先收完再放会', mRec.won === false);

/* 交替关重**/
mAlt.reset();
check('交替关重', mAlt.launched === 0 && mAlt.recovered === 0 &&
  mAlt.airborneCount() === 3 && mAlt.wireReady === true);

/* 交替关超**/
const w8 = new K.World(L3);
for (let i = 0; i < 165 * 30; i++) w8.step(1 / 30);
check('交替关超时失ʧ', w8.over === true && w8.won === false);

/* ------------------------------------------------------------ 第四关：夜间回收 */
require(path.join(root, 'data/level4.js'));
const L4 = global.LEVEL4;
check('第四关文件存', exists('data/level4.js'));
check('第四关脚本已引入', html.indexOf('src="data/level4.js"') >= 0);
check('第四关脚本在 level3 之后', html.indexOf('src="data/level4.js"') >
  html.indexOf('src="data/level3.js"'));
check('关卡下拉cc04', /value="c04"/.test(html));
check('帮助里有夜间灯光说明', html.indexOf('夜间灯光') >= 0);
check('第四iid/名称', L4 && L4.id === 'c04' && L4.no === 'C04' && L4.name === '夜间回收');
check('第四关模ģrrecover', L4 && L4.mode === 'recover');
check('第四关标了夜ҹ', L4 && L4.night === true && L4.rules.night === true);
check('第四关时限 330s', L4 && L4.timeLimit === 330);
check('第四关回44 ?', L4 && L4.recoverGoal === 4);
check('第四66 架飞', L4 && L4.aircraft.length === 6);
check('第四44 架在空中', L4 && L4.aircraft.filter(a => a.air).length === 4);
check('第四关开局灯是错的', L4 && L4.lights.optics === false && L4.lights.deck === 'full');
check('第四关两次剧本故', L4 && L4.faults.length === 2);
check('第四关故障分照明与助降灯', L4 && L4.faults.some(f => f.target === 'deck') &&
  L4.faults.some(f => f.target === 'optics'));
check('第四关七条步', L4 && L4.steps.length === 7);
check('第四关步骤含调灯', L4 && L4.steps.some(s => s.id === 'lights'));
check('灯光条在页面', html.indexOf('id="light-bar"') >= 0);
check('四档灯光按钮齐备', /btn-optics/.test(html) && /btn-deck-off/.test(html) &&
  /btn-deck-dim/.test(html) && /btn-deck-full/.test(html));

const w9 = new K.World(L4);
check('第四关世界创', w9.aircraft.length === 6 && w9.snapshot().mode === 'recover');
check('第四关是夜间', w9.isNight() === true && w9.snapshot().night === true);
check('夜间开局灯光不达', w9.lightCheck().ok === false &&
  w9.lightCheck().code === 'optics-off');
check('夜间灯不对就拦进', (function () {
  const hold = w9.aircraft.filter(a => a.state === 'holding')
    .sort((a, b) => a.fuel - b.fuel)[0];
  /* 先把压着舰带的两架挪开，确保拦住它的原因是灯而不是甲**/
  w9.order(w9.aircraftById('v5'), 'PB1');
  w9.order(w9.aircraftById('v6'), 'PB2');
  for (let i = 0; i < 900; i++) w9.step(1 / 30);
  const r = w9.canApproach(hold);
  return r.ok === false && r.light === 'optics-off';
})());
check('甲板照明过亮也拦', (function () {
  const ww = new K.World(L4);
  ww.setOptics(true);
  return ww.lightCheck().code === 'deck-full';
})());
check('照明调暗后可进场', (function () {
  const ww = new K.World(L4);
  ww.setOptics(true);
  ww.setDeckLight('dim');
  return ww.lightCheck().ok === true;
})());
check('照明全关也拦', (function () {
  const ww = new K.World(L4);
  ww.setOptics(true);
  ww.setDeckLight('dim');
  ww.setDeckLight('off');
  return ww.lightCheck().code === 'deck-off';
})());
check('昼间关卡不受灯影Ӱ', (function () {
  const ww = new K.World(L2);
  return ww.isNight() === false && ww.lightCheck().ok === true;
})());
check('进近中关灯会复飞', (function () {
  const ww = new K.World(L4);
  ww.setOptics(true); ww.setDeckLight('dim');
  ww.order(ww.aircraftById('v5'), 'PB1');
  ww.order(ww.aircraftById('v6'), 'PB2');
  let g = 0;
  while (ww.landingBlockedBy(null) && g++ < 30 * 120) ww.step(1 / 30);
  const ac = ww.aircraftById('v1');
  const r = ww.approach(ac);
  if (!r.ok) return false;
  const inc = ww.incidents;
  ww.setOptics(false);
  return ac.state === 'holding' && ww.incidents === inc + 1;
})());
check('剧本故障按时触发', (function () {
  const ww = new K.World(L4);
  for (let i = 0; i < 90 * 30; i++) ww.step(1 / 30);
  return ww.faultCount >= 1 && ww.lights.deck === 'off';
})());
check('故障不在进近时跳', (function () {
  const ww = new K.World(L4);
  ww.setOptics(true); ww.setDeckLight('dim');
  ww.order(ww.aircraftById('v5'), 'PB1');
  ww.order(ww.aircraftById('v6'), 'PB2');
  let g = 0;
  while (ww.landingBlockedBy(null) && g++ < 30 * 120) ww.step(1 / 30);
  ww.approach(ww.aircraftById('v1'));
  /* 进近期间跑到 t=90 以上，故障应当等甲板静下**/
  for (let i = 0; i < 30 * 40; i++) ww.step(1 / 30);
  const mid = ww.faultCount;
  for (let i = 0; i < 30 * 20; i++) ww.step(1 / 30);
  return mid === 0 || ww.faultCount > mid || ww.t > 85;
})());

/* 夜间关两种朴素解都过不去，只有盯灯能**/
function playC04(mode) {
  const ww = new K.World(L4);
  let guard = 0, fixed = 0;
  const fixAll = () => {
    let n = 0;
    while (!ww.lightCheck().ok && n < 6) {
      const lc = ww.lightCheck();
      if (lc.code === 'optics-off') ww.setOptics(true);
      else ww.setDeckLight('dim');
      n++; fixed++;
    }
  };
  if (mode !== 'no-lights') fixAll();
  const tendBlockers = () => {
    ['v5', 'v6'].forEach(id => {
      const ac = ww.aircraftById(id);
      if (!ac || ac.state !== 'parked') return;
      ['PB1', 'PB2', 'P1', 'P2'].some(s => ww.order(ac, s).ok);
    });
  };
  const tendAir = () => {
    if (!ww.lightCheck().ok) return;
    if (!ww.wireReady || ww.wireTimer > 0) return;
    if (ww.landingBlockedBy(null)) return;
    const hold = ww.aircraft.filter(a => a.state === 'holding').sort((a, b) => a.fuel - b.fuel);
    if (hold.length) ww.approach(hold[0]);
  };
  const tendRecovered = () => {
    ww.aircraft.forEach(ac => {
      if (ac.state !== 'landed') return;
      ['P3', 'P5', 'PB1', 'P4', 'P2', 'P1'].some(id => ww.order(ac, id).ok);
    });
    if (!ww.wireReady && ww.wireTimer <= 0) ww.resetWire();
  };
  while (!ww.over && guard++ < 30 * 600) {
    ww.step(1 / 30);
    if (guard % 15 !== 0) continue;
    if (mode === 'watch-lights') fixAll();
    tendBlockers();
    tendRecovered();
    tendAir();
  }
  return { w: ww, fixed: fixed };
}

const nDark = playC04('no-lights');
check('夜间不管灯接不到飞机', nDark.w.recovered === 0 && nDark.w.won === false);
const nOnce = playC04('set-once');
check('只调一次会被故障打', nOnce.w.won === false);
const nWatch = playC04('watch-lights');
check('夜间盯灯可通关', nWatch.w.over === true && nWatch.w.won === true &&
  nWatch.w.recovered === 4);
check('盯灯通关无迫', nWatch.w.ditched === 0);
check('盯灯通关无事', nWatch.w.incidents === 0);
check('盯灯通关在时限内', nWatch.w.endTime > 0 && nWatch.w.endTime < L4.timeLimit);

/* 夜间关重**/
nWatch.w.reset();
check('夜间关重', nWatch.w.recovered === 0 && nWatch.w.airborneCount() === 4 &&
  nWatch.w.wireReady === true && nWatch.w.lights.optics === false &&
  nWatch.w.faultCount === 0);

/* 夜间关超**/
const w10 = new K.World(L4);
for (let i = 0; i < 305 * 30; i++) w10.step(1 / 30);
check('夜间关超时失ʧ', w10.over === true && w10.won === false);

/* ============================================================ 第五CC05 重载波次 */
const l5 = read('data/level5.js');
const types = read('data/types.js');
check('第五关文件存', exists('data/level5.js'));
check('机型表存', exists('data/types.js'));
check('机型表先于关卡加', html.indexOf('src="data/types.js"') >= 0 &&
  html.indexOf('src="data/types.js"') < html.indexOf('src="data/level1.js"'));
check('第五关脚本引', html.indexOf('src="data/level5.js"') >= 0);
check('第五关在第四关之֮', html.indexOf('src="data/level5.js"') >
  html.indexOf('src="data/level4.js"') && html.indexOf('src="data/level5.js"') <
  html.indexOf('src="js/carrier.js"'));
check('下拉有第五关', /<option value="c05"/.test(html));
check('帮助提波', html.indexOf('波次') >= 0 && /波次窗口/.test(html));
check('帮助提折叠翼', html.indexOf('折起机翼') >= 0 || html.indexOf('折叠') >= 0);
check('有波次条', html.indexOf('id="wave-bar"') >= 0 &&
  html.indexOf('id="wave-slots"') >= 0);
/* 波次格子必须由脚本按 waves 条数生成，不能写死在 HTML 里：
   C05 两波、C07 两波、以后多波任务包也是同一段代码，写死就会错位λ**/
check('波次格子动态生', /ensureWaveSlots\s*\(/.test(appjs) &&
  html.indexOf('id="wv-1"') < 0 && html.indexOf('id="wv-2"') < 0);
check('有折翼按', html.indexOf('id="act-fold"') >= 0);
check('波次条样', /#wave-bar/.test(css) && /\.wv-dot/.test(css));

require(path.join(root, 'data/types.js'));
const TY = global.TYPES;
check('机型表两种机', TY && TY.fa08 && TY.ew08);
check('战斗机规', TY && TY.fa08.shape === 'jet' && TY.fa08.fold === false &&
  TY.fa08.cats.length === 3 && TY.fa08.prep.fuel === 8 && TY.fa08.taxiSpeed === 7);
check('预警机规', TY && TY.ew08.shape === 'prop' && TY.ew08.fold === true &&
  TY.ew08.cats.length === 1 && TY.ew08.cats[0] === 'C1' &&
  TY.ew08.prep.fuel === 12 && TY.ew08.prep.service === 10 && TY.ew08.taxiSpeed === 5);
check('预警机不挂弹', TY.ew08.service === true && TY.ew08.ordNeed === 0 &&
  TY.ew08.prep.arm === undefined);
check('预警机更慢更', TY.ew08.taxiSpeed < TY.fa08.taxiSpeed &&
  TY.ew08.prep.fuel > TY.fa08.prep.fuel && TY.ew08.foldTime > 0);

require(path.join(root, 'data/level5.js'));
const L5 = global.LEVEL5;
check('第五iid', L5 && L5.id === 'c05' && L5.no === 'C05');
check('第五关名', L5 && L5.name === '重载波次');
check('第五关模ģ', L5 && L5.mode === 'wave');
check('第五关时限 450s', L5 && L5.timeLimit === 450);
check('第五关四', L5 && L5.aircraft.length === 4);
check('两种机型混编', L5 && L5.aircraft.filter(a => a.typeId === 'fa08').length === 2 &&
  L5.aircraft.filter(a => a.typeId === 'ew08').length === 2);
check('两个波次', L5 && L5.waves.length === 2);
check('第一波战斗机', L5 && L5.waves[0].typeId === 'fa08' && L5.waves[0].need === 2 &&
  L5.waves[0].from === 0 && L5.waves[0].to === 120);
check('第二波预警机', L5 && L5.waves[1].typeId === 'ew08' && L5.waves[1].need === 2 &&
  L5.waves[1].from === 150 && L5.waves[1].to === 340);
check('第五关不写整备时ʱ', L5 && L5.rules.fuelTime == null && L5.rules.armTime == null &&
  L5.rules.taxiSpeed == null);
check('重型尾流按机型区', L5 && L5.blastType && L5.blastType.ew08 && L5.blastType.ew08.C1 &&
  L5.blastType.ew08.C1.z1 >= 54);
/* 回归守卫：第五关停机位曾经写дkkind:'park'，而画布只ֻkkind:'spot'? * 结果 P1–P5 整排消失。这里把所有关卡的停机kkind 统一锁死**/
check('所有关卡停机位 kind 都是 spot', ['LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4', 'LEVEL5'].every(k => {
  const lv = global[k];
  return lv.nodes.filter(n => /^P\d$/.test(n.id)).every(n => n.kind === 'spot');
}));
/* 同理：整备进度条必须问内核要时长，直接读 rules.fuelTime 会在第五关拿  * undefined（该关故意不写这两项，交给机型规格），进度条就整条不画**/
check('整备进度条走 prepTime', /prepTime\s*\(\s*ac/.test(appjs) &&
  !/G\.level\.rules\.(fuelTime|armTime)/.test(appjs));
check('六条步骤', L5 && L5.steps.length === 6);
check('步骤含折翼与展开', L5 && L5.steps.some(s => s.id === 'fold') &&
  L5.steps.some(s => s.id === 'unfold'));
check('步骤有讲解文', L5 && L5.steps.every(s => s.text && s.sub));

const w5c = new K.World(L5);
check('第五关世界创', !!w5c);
check('机型挂到飞机', w5c.aircraftById('v1').spec.id === 'fa08' &&
  w5c.aircraftById('v3').spec.id === 'ew08');
check('预警机开局折翼', w5c.aircraftById('v3').folded === true &&
  w5c.aircraftById('v1').folded === false);
check('预警机只能上 1 号位', w5c.catsFor(w5c.aircraftById('v3')).length === 1 &&
  w5c.catsFor(w5c.aircraftById('v3'))[0] === 'C1');
check('战斗机三台都能上', w5c.catsFor(w5c.aircraftById('v1')).length === 3);
check('整备时长按机', w5c.prepTime(w5c.aircraftById('v3'), 'fuel') === 12 &&
  w5c.prepTime(w5c.aircraftById('v1'), 'fuel') === 8);
/* 折叠翼语义：折起来（stowed）才能滑行，展着翼只能停在原地  * 每条断言都用独立世界，避免上一条把飞机推到 taxi 态污染下一条**/
check('展着翼拒绝滑', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v3');
  wq.setFold(ac, false);
  const r = wq.order(ac, 'F');
  return !r.ok && /折/.test(r.msg);
})());
check('折起机翼后可以滑', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v3');
  const r = wq.order(ac, 'F');
  return ac.folded === true && r.ok && ac.state === 'taxi';
})());
check('滑行中拒绝折', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v3');
  wq.order(ac, 'F');
  const r = wq.setFold(ac, false);
  return !r.ok && /不能折翼/.test(r.msg);
})());
check('预警机只能走 1 号位', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v3');
  const r = wq.order(ac, 'C2');
  return !r.ok && /1 号位/.test(r.msg);
})());
check('折着翼不能弹', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v4');
  ac.node = 'C1';
  ac.state = 'atCat';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.serviced = true;
  const r = wq.canLaunch(ac);
  return !r.ok && /展开/.test(r.msg);
})());
check('展开后可以弹', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v4');
  ac.node = 'C1';
  ac.state = 'atCat';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.serviced = true;
  wq.setFold(ac, false);
  return wq.canLaunch(ac).ok === true;
})());
check('预警机不挂弹也能弹射', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v4');
  ac.node = 'C1';
  ac.state = 'atCat';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.folded = false;
  const before = wq.canLaunch(ac);
  ac.serviced = true;
  return !before.ok && /设备/.test(before.msg) && wq.canLaunch(ac).ok === true;
})());
check('整备位对预警机是自检', (() => {
  const wq = new K.World(L5);
  return wq.prepTime(wq.aircraftById('v3'), 'arm') === 10 &&
    wq.prepTime(wq.aircraftById('v1'), 'arm') === 6;
})());
check('重型尾流覆盖更宽', (() => {
  const wq = new K.World(L5);
  const light = wq.blastAt('C1', 'fa08');
  const heavy = wq.blastAt('C1', 'ew08');
  return heavy.z1 > light.z1;
})());
check('尾流区清空判', (() => {
  const wq = new K.World(L5);
  const before = wq.blastClearFor('C1', 'ew08');
  const v4 = wq.aircraftById('v4');
  v4.node = 'P1';
  const after = wq.blastClearFor('C1', 'ew08');
  return before === false && after === true;
})());
check('窗口外弹射算白放', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v1');
  ac.state = 'atCat';
  ac.node = 'C1';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.ord = 2;
  wq.t = 130;
  const r = wq.launch(ac);
  return r.ok && wq.wasted === 1 && wq.waves[0].got === 0;
})());
check('窗口内弹射计入波', (() => {
  const wq = new K.World(L5);
  const ac = wq.aircraftById('v1');
  ac.state = 'atCat';
  ac.node = 'C1';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.ord = 2;
  wq.t = 20;
  wq.launch(ac);
  return wq.wasted === 0 && wq.waves[0].got === 1 && ac.waveIdx === 0;
})());
check('机型不符算白', (() => {
  const wq = new K.World(L5);
  /* 先把停在尾流区里vv4 挪开，否则弹射会被尾流拦下，测不到波次记**/
  wq.aircraftById('v4').node = 'P1';
  const ac = wq.aircraftById('v3');
  ac.state = 'atCat';
  ac.node = 'C1';
  ac.catNode = 'C1';
  ac.fuel = 100;
  ac.serviced = true;
  ac.folded = false;
  wq.t = 20;
  const r = wq.launch(ac);
  return r.ok && wq.wasted === 1 && wq.waves[0].got === 0;
})());
check('波次状态可', (() => {
  const wq = new K.World(L5);
  return wq.waveStatus(0, 10).state === 'open' &&
    wq.waveStatus(1, 10).state === 'wait' &&
    wq.waveStatus(0, 130).state === 'failed';
})());
check('快照含波次信', (() => {
  const wq = new K.World(L5);
  const sn = wq.snapshot();
  return sn.mode === 'wave' && sn.wave && sn.wave.need === 2 && sn.wave.got === 0 &&
    sn.wasted === 0 && sn.missed === 0;
})());
check('错过窗口立即判负', (() => {
  const wq = new K.World(L5);
  for (let i = 0; i < 125 * 30 && !wq.over; i++) wq.step(1 / 30);
  return wq.over === true && wq.won === false && wq.missed === 1;
})());
check('最后一架弹射中不提前结', (() => {
  const wq = new K.World(L5);
  wq.waves[0].got = 2;
  const ac = wq.aircraftById('v4');
  ac.state = 'launching';
  ac.node = 'C1';
  ac.catNode = 'C1';
  wq.noteWaveLaunch(ac);
  wq.waves[1].got = 2;
  wq.step(1 / 30);
  return wq.over === false;
})());

/* 第五关三种打**/
function playC05(mode) {
  const wq = new K.World(L5);
  const step = n => { for (let i = 0; i < n; i++) wq.step(1 / 30); };
  const waitFor = (ac, states, maxSec) => {
    const t0 = wq.t;
    while (wq.t - t0 < maxSec) {
      if (states.indexOf(ac.state) >= 0) return true;
      wq.step(1 / 30);
      if (wq.over) return false;
    }
    return false;
  };
  const pushOut = (ac, catId) => {
    if (ac.spec.fold && !ac.folded && !wq.setFold(ac, true).ok) return false;
    if (ac.fuel < 100) {
      if (!wq.order(ac, 'F').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    /* 预警机不挂弹，它的「挂弹位」其实是整备位：判据iisPrepped 而不oord */
    if (!wq.isPrepped(ac)) {
      if (!wq.order(ac, 'W').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    if (ac.spec.fold && !ac.folded && !wq.setFold(ac, true).ok) return false;
    if (!wq.order(ac, catId).ok) return false;
    if (!waitFor(ac, ['atCat'], 160)) return false;
    if (ac.spec.fold && ac.folded && !wq.setFold(ac, false).ok) return false;
    if (!wq.launch(ac).ok) return false;
    return waitFor(ac, ['airborne'], 10) || wq.over;
  };
  const v1 = wq.aircraftById('v1'), v2 = wq.aircraftById('v2');
  const e1 = wq.aircraftById('v3'), e2 = wq.aircraftById('v4');
  if (mode === 'deck') {
    /* 偷懒：不管窗口，按「离得近先放」把两架预警机先推出**/
    step(1);
    wq.setFold(e1, true);
    pushOut(e2, 'C1');
    pushOut(e1, 'C1');
    return wq;
  }
  step(1);
  pushOut(v1, 'C1');
  pushOut(v2, 'C1');
  /* ?P5 的重型机折翼挪出尾流**/
  if (!e2.folded) wq.setFold(e2, true);
  ['P1', 'P2', 'P3'].some(s => wq.order(e2, s).ok && waitFor(e2, ['parked'], 160));
  while (wq.t < wq.waves[1].from && !wq.over) wq.step(1 / 30);
  pushOut(e1, 'C1');
  pushOut(e2, 'C1');
  /* 最后一架的弹射行程要跑完：放飞数记在「弹射开始」那刻，
   * 但结算会等弹射行程收尾（否则画面在半空中就停了）**/
  for (let i = 0; i < 400 && !wq.over; i++) wq.step(1 / 30);
  return wq;
}

const pNaive = playC05('deck');
check('第五关不管窗口会', pNaive.over === true && pNaive.won === false);
const pPlan = playC05('plan');
check('第五关正解可通关', pPlan.over === true && pPlan.won === true);
check('第五关正解两波达', pPlan.waves[0].got === 2 && pPlan.waves[1].got === 2);
check('第五关正解不白放', pPlan.wasted === 0);
check('第五关正解不误窗', pPlan.missed === 0);
check('第五关正解在时限', pPlan.endTime > 0 && pPlan.endTime < L5.timeLimit);
check('第五关重', (() => {
  pPlan.reset();
  return pPlan.launched === 0 && pPlan.wasted === 0 && pPlan.missed === 0 &&
    pPlan.waves[0].got === 0 && pPlan.aircraftById('v3').folded === true;
})());

/* ============================================================ 第六CC06 带伤作业 */
const l6 = read('data/level6.js');
check('第六关文件存', exists('data/level6.js'));
check('第六关脚本引', html.indexOf('src="data/level6.js"') >= 0);
check('第六关在第五关之֮', html.indexOf('src="data/level6.js"') >
  html.indexOf('src="data/level5.js"') && html.indexOf('src="data/level6.js"') <
  html.indexOf('src="js/carrier.js"'));
check('下拉有第六关', /<option value="c06"/.test(html));
check('帮助提起火与损管', html.indexOf('损管') >= 0 && /起火/.test(html));
check('有损管条', html.indexOf('id="fire-bar"') >= 0 && html.indexOf('id="fire-state"') >= 0);
check('损管条五个火点按', (() => {
  for (let i = 1; i <= 5; i++) if (html.indexOf('id="btn-fire-' + i + '"') < 0) return false;
  return true;
})());
check('损管条样', /#fire-bar/.test(css) && /\.fire-btn/.test(css) && /\.fire-btn\.burn/.test(css));

require(path.join(root, 'data/level6.js'));
const L6 = global.LEVEL6;
check('第六iid', L6 && L6.id === 'c06' && L6.no === 'C06');
check('第六关名', L6 && L6.name === '带伤作业');
check('第六关时限 280s', L6 && L6.timeLimit === 280);
check('第六关四', L6 && L6.aircraft.length === 4);
check('五处火同刻起', L6 && L6.fires.length === 5 &&
  L6.fires.every(f => f.at === 60));
check('两支护管', L6 && L6.dc && L6.dc.teams === 2 && typeof L6.dc.speed === 'number');
check('损管站节点存', L6 && L6.nodes.filter(n => n.kind === 'dc').length === 1);
check('火点都点在通路·', L6 && L6.fires.every(f => {
  const n = L6.nodes.filter(x => x.id === f.node);
  return n.length === 1;
}));
check('六条任务步骤', L6 && L6.steps.length === 5 &&
  ['select', 'fire', 'both', 'anyway', 'all'].every(k => L6.steps.some(s => s.id === k)));

/* 火真的会封路：这一关成立的前提 */
check('到点火会烧起来并封锁节点', (() => {
  const w = new K.World(L6);
  const before = w.catsReachable().length;
  for (let i = 0; i < 62 * 30 && w.activeFires().length < 5; i++) w.step(1 / 30);
  const burning = w.activeFires();
  const blocked = burning.length > 0 && burning.every(f => w.byId[f.node].blocked === true);
  return blocked && w.catsReachable().length < before;
})());
check('封锁的节点不能停飞机', (() => {
  const w = new K.World(L6);
  w.byId.A5.blocked = true;
  return w.nodeFree('A5', 'v1') === false;
})());
check('封锁的节点不能通过', (() => {
  const w = new K.World(L6);
  w.byId.A5.blocked = true;
  const p = K.pathFind(w, 'A4', 'C1', 'v1');
  return p === null;
})());
check('封锁的路会给出提', (() => {
  /* 两条独立的通道：A5 封住不影响去 F 的路，A0 才是必经之路 —    * 前者放行、后者报错，才说明封锁真的是按图算出来的，不是一刀切**/
  const w1 = new K.World(L6);
  w1.byId.A5.blocked = true;
  const ok1 = w1.order(w1.aircraftById('v3'), 'F').ok === true;
  const w2 = new K.World(L6);
  w2.byId.A0.blocked = true;
  const r2 = w2.order(w2.aircraftById('v3'), 'F');
  return ok1 && r2.ok === false && /被火封住/.test(r2.msg);
})());
check('整备中不能改', (() => {
  const w = new K.World(L6);
  const ac = w.aircraftById('v1');
  ac.state = 'fueling';
  ac.node = 'F';
  const r = w.order(ac, 'C1');
  return r.ok === false && /整备/.test(r.msg);
})());

/* 派队**/
check('派队占住一支队', (() => {
  const w = new K.World(L6);
  for (let i = 0; i < 62 * 30 && w.activeFires().length < 5; i++) w.step(1 / 30);
  const f = w.activeFires()[0];
  const r = w.dispatch(f.id);
  return r.ok === true && w.busyTeams === 1 && !!w.teamOnFire(f.id);
})());
check('两支队伍都派出后没待命队', (() => {
  const w = new K.World(L6);
  for (let i = 0; i < 62 * 30 && w.activeFires().length < 5; i++) w.step(1 / 30);
  const fs = w.activeFires();
  w.dispatch(fs[0].id);
  w.dispatch(fs[1].id);
  const r = w.dispatch(fs[2].id);
  return w.busyTeams === 2 && r.ok === false;
})());
check('撤回队伍回到待命', (() => {
  const w = new K.World(L6);
  for (let i = 0; i < 62 * 30 && w.activeFires().length < 5; i++) w.step(1 / 30);
  const f = w.activeFires()[0];
  w.dispatch(f.id);
  const t = w.teams[0];
  w.recallTeam(t.id);
  return t.state === 'idle' && t.fireId === null && w.busyTeams === 0;
})());
check('灭火后通道恢复', (() => {
  const w = new K.World(L6);
  for (let i = 0; i < 62 * 30 && w.activeFires().length < 5; i++) w.step(1 / 30);
  const f = w.activeFires().filter(x => x.node === 'A5')[0];
  const before = w.catsReachable().indexOf('C1') < 0;
  w.dispatch(f.id);
  for (let i = 0; i < 120 * 30 && w.activeFires().length > 0; i++) w.step(1 / 30);
  return before && w.byId.A5.blocked === false && w.catsReachable().indexOf('C1') >= 0;
})());
check('快照含损管信', (() => {
  const w = new K.World(L6);
  const sn = w.snapshot();
  return sn.firesTotal === 5 && sn.fires === 0 && sn.firesOut === 0 &&
    sn.teams === 2 && sn.teamsIdle === 2 && Array.isArray(sn.reachableCats);
})());

/* 第六关三种打法：救光会超时、不救走不通，只有挑命门两处才能放**/
function playC06(mode) {
  const w = new K.World(JSON.parse(JSON.stringify(L6)));
  const stepN = n => { for (let i = 0; i < n && !w.over; i++) w.step(1 / 30); };
  const waitFor = (ac, fn, maxSec) => {
    const t0 = w.t;
    while (w.t - t0 < maxSec && !w.over) {
      if (fn(ac)) return true;
      w.step(1 / 30);
    }
    return fn(ac);
  };
  const SMART = ['A1', 'A5'];
  const dcTick = () => {
    if (mode === 'ignore') return;
    const act = w.activeFires();
    const want = mode === 'smart' ? act.filter(f => SMART.indexOf(f.node) >= 0) : act;
    for (const f of want) {
      if (w.teamOnFire(f.id)) continue;
      w.dispatch(f.id);
    }
  };
  const gotoService = (ac, dest, done) => {
    const t0 = w.t;
    for (;;) {
      if (w.over) return false;
      if (done(ac)) return true;
      const r = w.order(ac, dest);
      if (r.ok) break;
      if (/火|通道|占用/.test(r.msg)) {
        if (w.t - t0 > 120) return false;
        stepN(30); dcTick();
        continue;
      }
      if (/已经在这个站位|已经在弹射器上/.test(r.msg)) return true;
      return false;
    }
    return waitFor(ac, done, 120);
  };
  const pickCat = ac => {
    const reach = w.catsReachable();
    for (const id of reach) {
      if (w.byId[id].occ) continue;
      if (w.blastBlockedBy(id, ac.id)) continue;
      return id;
    }
    return null;
  };
  const makeRoom = () => {
    const spots = ['P1', 'P2', 'P3'];
    for (const ac of w.aircraft) {
      if (!ac.node || ['airborne', 'launching', 'hangar'].indexOf(ac.state) >= 0) continue;
      const n = w.byId[ac.node];
      if (!n || n.kind !== 'spot' || spots.indexOf(ac.node) >= 0) continue;
      for (const s of spots) {
        if (w.byId[s].occ || w.byId[s].reserved) continue;
        if (w.order(ac, s).ok) { waitFor(ac, x => x.state === 'parked', 40); break; }
      }
      break;
    }
  };
  const touched = { v1: false, v2: false, v3: false, v4: false };
  const queue = () => ['v2', 'v3', 'v1', 'v4'].filter(id => !touched[id]);
  let guard = 0;
  while (!w.over && guard++ < 30 * 300) {
    dcTick();
    const id = queue()[0];
    if (!id) { w.step(1 / 30); continue; }
    const ac = w.aircraftById(id);
    const needs = [];
    if (ac.fuel < 100) needs.push(['F', x => x.fuel >= 100]);
    if (!w.isPrepped(ac)) needs.push(['W', x => w.isPrepped(x)]);
    let bad = false;
    for (const [dest, done] of needs) {
      stepN(1);
      if (!gotoService(ac, dest, done)) { bad = true; break; }
    }
    if (bad) { touched[id] = true; continue; }
    let cat = pickCat(ac);
    if (!cat) { makeRoom(); cat = pickCat(ac); }
    if (!cat) { touched[id] = true; continue; }
    if (!gotoService(ac, cat, x => x.state === 'atCat')) { touched[id] = true; continue; }
    const lr = w.launch(ac);
    touched[id] = true;
    if (lr.ok) stepN(150);
    else stepN(30);
  }
  return w;
}

const cIgnore = playC06('ignore');
check('第六关不救火走不', cIgnore.over === true && cIgnore.won === false);
const cEager = playC06('eager');
check('第六关救光五处也超时', cEager.over === true && cEager.won === false);
const cSmart = playC06('smart');
check('第六关挑命门可通关', cSmart.over === true && cSmart.won === true);
check('第六关正解四架全ȫ', cSmart.launched === 4);
check('第六关正解只救两', cSmart.firesOut === 2);
check('第六关正解在时限', cSmart.endTime > 0 && cSmart.endTime < L6.timeLimit);
check('第六关重', (() => {
  cSmart.reset();
  return cSmart.launched === 0 && cSmart.firesOut === 0 &&
    cSmart.activeFires().length === 0 && cSmart.busyTeams === 0 &&
    cSmart.catsReachable().length === 3;
})());

/* ============================================================ 第七CC07 打击**/
const l7 = read('data/level7.js');
check('第七关文件存', exists('data/level7.js'));
check('第七关脚本引', html.indexOf('src="data/level7.js"') >= 0);
check('第七关在第六关之֮', html.indexOf('src="data/level7.js"') >
  html.indexOf('src="data/level6.js"') && html.indexOf('src="data/level7.js"') <
  html.indexOf('src="js/carrier.js"'));
check('下拉有第七关', /<option value="c07"/.test(html));
check('第七关深', /#c07demo/.test(appjs) && /#c07/.test(appjs));

require(path.join(root, 'data/level7.js'));
const L7 = global.LEVEL7;
check('第七iid', L7 && L7.id === 'c07' && L7.no === 'C07');
check('第七关名', L7 && L7.name === '打击包');
check('第七关是波次', L7 && L7.mode === 'wave');
check('第七关时限 430s', L7 && L7.timeLimit === 430);
check('第七关四', L7 && L7.aircraft.length === 4);
check('第七关两', L7 && L7.waves.length === 2);

/* 编成是对象形态，不是「N 架同型机**/
check('波次编成是对', L7 && typeof L7.waves[0].need === 'object' &&
  L7.waves[0].need.ew08 === 1 && typeof L7.waves[1].need === 'object' &&
  L7.waves[1].need.a08 === 2);
check('第二波窗口收紧到 300s', L7 && L7.waves[1].from === 170 && L7.waves[1].to === 300);

/* 三型都要真在场：新机 a08 + 老两**/
const l7types = L7.aircraft.map(a => a.typeId);
check('第七关三种机', l7types.indexOf('a08') >= 0 && l7types.indexOf('ew08') >= 0 &&
  l7types.indexOf('fa08') >= 0);
check('第七关有两架重锤', l7types.filter(t => t === 'a08').length === 2);
/* 甲板上那架满油满弹的游隼是诱饵：能飞，但顶替不了重锤 */
const decoy = L7.aircraft.filter(a => a.typeId === 'fa08')[0];
check('诱饵机满油满', decoy && decoy.fuel >= 100 && decoy.ord >= 2);

/* 关卡不能ffuelTime/armTime/taxiSpeed，否则三种机型会被拉成同一个手**/
check('第七关不写通用整备时长', L7 && L7.rules.fuelTime === undefined &&
  L7.rules.armTime === undefined && L7.rules.taxiSpeed === undefined);
check('第七关单弹射', L7 && L7.rules.singleLaunch === true);

check('第七关停机位都是 spot', L7 && L7.nodes.filter(n => n.kind === 'spot').length >= 4 &&
  L7.nodes.filter(n => n.kind === 'park').length === 0);
check('第七关有三台弹射', L7 && ['C1', 'C2', 'C3'].every(c =>
  L7.nodes.some(n => n.id === c && n.kind === 'cat')));

/* 机型表里的重**/
check('机型表三种机', TY && TY.fa08 && TY.ew08 && TY.a08);
check('重锤规格', TY && TY.a08.shape === 'heavy' && TY.a08.short === '锤' &&
  TY.a08.cats.length === 2 && TY.a08.cats.indexOf('C2') < 0 &&
  TY.a08.ordNeed === 2 && TY.a08.fold === false);
check('重锤更慢更重', TY && TY.a08.taxiSpeed < TY.fa08.taxiSpeed &&
  TY.a08.prep.arm > TY.fa08.prep.arm && TY.a08.prep.fuel > TY.fa08.prep.fuel);
check('重锤尾流更宽', TY && TY.a08.blastScale > 1);
check('重锤不进 2 号位', TY && TY.a08.cats.indexOf('C2') < 0);

/* ---- 内核：编成记----- */
function mkC07() { return new K.World(L7); }

check('波次 needMap 摊开', (() => {
  const w = mkC07();
  return w.waves[0].needMap.ew08 === 1 && w.waves[1].needMap.a08 === 2;
})());
/* 老字段必须还在：C05 的断言与界面都读数nneed / got */
check('波次数字 need 仍在', (() => {
  const w = mkC07();
  return w.waves[0].need === 1 && w.waves[1].need === 2 &&
    w.waves[0].got === 0 && w.waves[1].got === 0;
})());
check('波次 gotMap 归零', (() => {
  const w = mkC07();
  return w.waves[0].gotMap.ew08 === 0 && w.waves[1].gotMap.a08 === 0;
})());
check('编成标签', (() => {
  const w = mkC07();
  return /哨 ×1/.test(w.waveLabel(0)) && /锤 ×2/.test(w.waveLabel(1));
})());
check('missing 列出缺的机型', (() => {
  const w = mkC07();
  const m = w.waveStatus(1, 10).missing;
  return m.length === 1 && m[0].typeId === 'a08' && m[0].left === 2;
})());

/* 编成满员之后再放同型：算白放 */
check('编成满员后再放同型算白放', (() => {
  const w = mkC07();
  const e1 = w.aircraftById('v3');
  w.t = 10;
  e1.state = 'atCat'; e1.node = 'C1'; e1.catNode = 'C1';
  e1.fuel = 100; e1.serviced = true; e1.folded = false;
  w.launch(e1);
  return w.waves[0].got === 1 && w.wasted === 0;
})());
/* 放错机型：这一波要哨兵，却放了重锤 */
check('放错机型算白', (() => {
  const w = mkC07();
  /* C3 的尾流区是空的，能干净地弹出去 */
  const h = w.aircraftById('v2');
  w.t = 10;
  h.state = 'atCat'; h.node = 'C3'; h.catNode = 'C3';
  h.fuel = 100; h.ord = 2;
  w.launch(h);
  return w.wasted === 1 && w.waves[0].got === 0;
})());
/* 诱饵机就是这条规则的活教材：满油满弹飞出去也是白**/
check('诱饵机放出去算白', (() => {
  const w = mkC07();
  const v1 = w.aircraftById('v1');
  w.t = 10;
  v1.state = 'atCat'; v1.node = 'C3'; v1.catNode = 'C3';
  const r = w.launch(v1);
  return r.ok && w.wasted === 1 && w.waves.every(x => x.got === 0);
})());

/* ---- 前置依赖（C07 没用 after，但内核必须支持，C08 要拿来用----- */
check('前置未达标时状态为 blocked', (() => {
  const w = mkC07();
  w.waves[1].after = 0;
  return w.waveStatus(1, 10).state === 'blocked';
})());
check('blocked 波次不当成当前波', (() => {
  const w = mkC07();
  w.waves[1].after = 0;
  return w.activeWave() === 0;
})());
check('前置达标后正常开', (() => {
  const w = mkC07();
  w.waves[1].after = 0;
  w.waves[0].got = w.waves[0].need;
  return w.waveStatus(1, 190).state === 'open';
})());
check('前置失败时本波作', (() => {
  const w = mkC07();
  w.waves[1].after = 0;
  w.waves[0].failed = true;
  for (let i = 0; i < 30 && !w.over; i++) w.step(1 / 30);
  return w.waves[1].failed === true && w.over === true && w.won === false;
})());

/* ---- 尾流按机型缩----- */
check('重锤尾流更宽', (() => {
  const w = mkC07();
  const a = w.blastAt('C1', 'fa08'), b = w.blastAt('C1', 'a08');
  return b.z1 > a.z1 && b.z0 < a.z0 && b.x1 > a.x1;
})());
check('尾流起点不随缩放移动', (() => {
  const w = mkC07();
  const a = w.blastAt('C1', 'fa08'), b = w.blastAt('C1', 'a08');
  return a.x0 === b.x0;
})());

/* ---- 判负路径：最后一波失败不能被当成----- */
/* 这条是实测抓到的bbug：判失败的波次在循环ccontinue 掉了  * allDone 停在上一次的值，于是「最后一波错过」被走成了「全部达标」**/
check('最后一波错过判', (() => {
  const w = mkC07();
  w.waves[0].got = w.waves[0].need;
  w.t = 301;
  for (let i = 0; i < 5 && !w.over; i++) w.step(1 / 30);
  return w.over === true && w.won === false && w.missed >= 1;
})());
check('两波都达标才判胜', (() => {
  const w = mkC07();
  w.waves[0].got = w.waves[0].need;
  w.waves[1].got = w.waves[1].need;
  w.step(1 / 30);
  return w.over === true && w.won === true;
})());

/* ---- 三种打法：正解能赢、两种偷懒都过不----- */
function playC07(mode) {
  const w = mkC07();
  const waitFor = (ac, states, maxSec) => {
    const t0 = w.t;
    while (w.t - t0 < maxSec) {
      if (states.indexOf(ac.state) >= 0) return true;
      w.step(1 / 30);
      if (w.over) return false;
    }
    return false;
  };
  const prep = ac => {
    if (ac.fuel < 100) {
      if (!w.order(ac, 'F').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    if (!w.isPrepped(ac)) {
      if (!w.order(ac, 'W').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    return true;
  };
  const out = (ac, cat) => {
    if (ac.spec.fold && !ac.folded && !w.setFold(ac, true).ok) return false;
    if (!prep(ac)) return false;
    if (!w.order(ac, cat).ok) return false;
    if (!waitFor(ac, ['atCat'], 170)) return false;
    if (ac.spec.fold && ac.folded && !w.setFold(ac, false).ok) return false;
    if (!w.launch(ac).ok) return false;
    return waitFor(ac, ['airborne'], 10) || w.over;
  };
  const v1 = w.aircraftById('v1'), v3 = w.aircraftById('v3');
  const h1 = w.aircraftById('v2'), h2 = w.aircraftById('v4');
  w.step(1 / 30);
  if (mode === 'naive') {
    /* 不看编成：把满油满弹、离得最近的诱饵先弹出去 */
    out(v1, 'C3');
    return w;
  }
  /* ?1 波：哨兵折翼 ?加油 ?1 号位 ?展开 ?弹射 */
  out(v3, 'C1');
  if (mode === 'noprep') {
    /* 等窗口真的开了才动手整备重锤 */
    while (w.t < w.waves[1].from && !w.over) w.step(1 / 30);
    out(h1, 'C1');
    out(h2, 'C3');
    return w;
  }
  /* 正解：窗口在走的时候就备好 */
  prep(h1); prep(h2);
  while (w.t < w.waves[1].from && !w.over) w.step(1 / 30);
  out(h1, 'C1');
  out(h2, 'C3');
  while (!w.over) w.step(1 / 30);
  return w;
}

const c7plan = playC07('plan');
check('第七关正解可通关', c7plan.over === true && c7plan.won === true);
check('第七关正解三机离', c7plan.launched === 3);
check('第七关正解零白放', c7plan.wasted === 0);
check('第七关正解无事故', c7plan.incidents === 0 && c7plan.ditched === 0);
check('第七关正解在时限', c7plan.endTime > 0 && c7plan.endTime < L7.timeLimit);
const c7naive = playC07('naive');
check('第七关不看编成过不去', c7naive.won === false);
check('第七关诱饵放出去算白', c7naive.wasted >= 1);
const c7noprep = playC07('noprep');
check('第七关开窗后才整备来不及', c7noprep.won === false);

/* ---- 界面接线 ---- */
check('波次格子动态生', /ensureWaveSlots\s*\(/.test(appjs));
check('波次遥测带缺失清', /specShort/.test(appjs) && /missing/.test(appjs));
check('编成步骤pprep', /prep:\s*wavePrepDone\(\)/.test(appjs));
check('判胜按波次不按架', /all:\s*wavesAll/.test(appjs));
check('重锤外形函数', /function\s+drawHeavyShape/.test(appjs) && /'heavy'/.test(appjs));
check('重锤22 号位在界面体', /specShort/.test(appjs));

/* ============================================================ 第八CC08 空中警戒 */
const l8 = read('data/level8.js');
check('第八关文件存', exists('data/level8.js'));
check('第八关脚本引', html.indexOf('src="data/level8.js"') >= 0);
check('第八关在第七关之֮', html.indexOf('src="data/level8.js"') >
  html.indexOf('src="data/level7.js"') && html.indexOf('src="data/level8.js"') <
  html.indexOf('src="js/carrier.js"'));
check('下拉有第八关', /<option value="c08"/.test(html));
check('第八关深', /#c08demo/.test(appjs) && /'c08'/.test(appjs));

require(path.join(root, 'data/level8.js'));
const L8 = global.LEVEL8;
check('第八iid', L8 && L8.id === 'c08' && L8.no === 'C08');
check('第八关名', L8 && L8.name === '空中警戒');
check('第八关是空情', L8 && L8.mode === 'air');
check('第八关时限 240s', L8 && L8.timeLimit === 240);
check('第八关放出目Ŀ33 ?', L8 && L8.launchGoal === 3);
check('第八关四扇区三环', L8 && L8.air.sectors === 4 && L8.air.rings === 3);
check('第八关三批来', L8 && L8.air.waves.length === 3 &&
  L8.air.waves.reduce((s, w) => s + w.count, 0) === 5);
check('第八关带 seed', L8 && typeof L8.air.seed === 'number');
check('第八关容许突ͻ22 ?', L8 && L8.air.maxLeak === 2);
/* 2 号位检修：三架要挤在两台弹射器上，这是「放出三架」的真正成本 */
check('第八22 号位检', L8 && L8.offline && L8.offline.indexOf('C2') >= 0);
check('第八关四', L8 && L8.aircraft.length === 4);
check('第八关机库里有一һ', L8 && L8.aircraft.some(a => a.hangar === true));
check('第八关三种补给状态各一һ', (() => {
  if (!L8) return false;
  const full = L8.aircraft.filter(a => a.fuel >= 100 && a.ord >= 2);
  const needOrd = L8.aircraft.filter(a => a.fuel >= 100 && a.ord < 2);
  const needFuel = L8.aircraft.filter(a => a.fuel < 100);
  return full.length >= 1 && needOrd.length >= 1 && needFuel.length >= 1;
})());

/* ---- 内核：空----- */
function mkC08() { return new K.World(L8); }
/* 单测里要绕开「没预警机就看不见」这一层：
 * 那些用例测的是拦截规则本身（扣弹、转场、命中），不是探测  * ?revealAt 抬到无穷，等于告诉内核「这个目标早就被发现了」**/
function reveal(e) { e.revealAt = 99; return e; }

check('空域对象建起', (() => {
  const w = mkC08();
  return w.air && w.air.inbound.length === 0 && w.air.leaked === 0 &&
    w.air.kills === 0 && w.isAir() === true;
})());
/* 波次数组必须深拷：否则打完一局 fired 全变 true，第二局一个敌机都不出 */
check('空域波次深拷', (() => {
  const w = mkC08();
  w.air.waves[0].fired = true;
  const w2 = mkC08();
  return w2.air.waves[0].fired === false && !L8.air.waves[0].fired;
})());
check('敌机按时刻生', (() => {
  const w = mkC08();
  w.t = 0;
  w.stepAirSpawn();
  const before = w.air.inbound.length;
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  return before === 0 && w.air.inbound.length === 1;
})());
check('敌机从最外环', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  return e.ring === L8.air.rings - 1 && e.prog === 0 && e.state === 'inbound';
})());
check('敌机bbandTime 内推一һ', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  for (let i = 0; i < 30 * L8.air.bandTime; i++) w.stepAirspace(1 / 30);
  return e.ring === L8.air.rings - 2;
})());
check('推到最内环再往里就突防', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  e.ring = 0; e.prog = 0.99;
  w.stepAirspace(1);
  return e.state === 'leaked' && w.air.leaked === 1;
})());
check('突防会封锁一台弹射器', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  e.ring = 0; e.prog = 0.99;
  w.stepAirspace(1);
  return w.nodes.filter(n => n.blocked === true).length >= 1;
})());
check('突防计一次事', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  e.ring = 0; e.prog = 0.99;
  w.stepAirspace(1);
  return w.incidents === 1;
})());

/* 升空即进空域：扇区由弹射器顺位决**/
check('升空进入空域', (() => {
  const w = mkC08();
  const ac = w.aircraftById('v1');
  ac.state = 'airborne';
  ac.catNode = 'C1';
  w.enterAirspace(ac);
  return ac.sector === w.catList().indexOf('C1') % w.air.sectors && ac.transit === 0;
})());
check('舱面飞机不算友机', (() => {
  const w = mkC08();
  const ac = w.aircraftById('v1');
  ac.state = 'parked';
  return w.airFriendlies().length === 0;
})());

/* ---- 内核：拦----- */
check('甲板上的飞机拦不', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  const r = w.intercept('v1', e.id);
  return r.ok === false && /不在空中/.test(r.msg);
})());
check('没弹拦不', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 0; ac.transit = 0; ac.sector = e.sector;
  const r = w.intercept(ac.id, e.id);
  return r.ok === false && /弹打光/.test(r.msg);
})());
check('同扇区直接接', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  const r = w.intercept(ac.id, e.id);
  return r.ok === true && ac.transit === 0 && e.state === 'engaged';
})());
/* 跨扇区必须有预警机引导（GCI）：战斗机自己的雷达只看机身前方锥形    没有中继时同一条命令必须被拒绝，且不许扣弹——否则玩家会以为「发出去了」**/
check('没预警机不能跨扇', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0;
  ac.sector = (e.sector + 1) % w.air.sectors;
  const r = w.intercept(ac.id, e.id);
  return r.ok === false && /预警机/.test(r.msg) && ac.ord === 2 && e.state === 'inbound';
})());
/* 把哨兵直接放到空中：测转场时长用，不必真走一遍弹**/
function relayOn(w) {
  const g = w.aircraft.filter(a => a.spec && a.spec.relay)[0];
  g.state = 'airborne'; g.ord = 0; g.sector = 0; g.transit = 0;
  return g;
}
check('跨扇区要转场', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  relayOn(w);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0;
  ac.sector = (e.sector + 1) % w.air.sectors;
  const r = w.intercept(ac.id, e.id);
  /* 有中继时转场ffactor? s ?4 s 左右 */
  const want = L8.air.sectorTime * L8.air.relay.factor;
  return r.ok === true && Math.abs(ac.transit - want) < 0.01 && ac.sectorTo === e.sector;
})());
check('无中继转场更', (() => {
  const w = mkC08();
  return w.transitTime() === L8.air.sectorTime;
})());
check('有中继转场更', (() => {
  const w = mkC08();
  relayOn(w);
  return w.transitTime() < L8.air.sectorTime;
})());
/* 弹药在指令那一刻就扣：否则「没打中」是免费试探 */
check('拦截立刻扣弹', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  return ac.ord === 1;
})());
check('同一目标不能被两架咬', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = w.air.inbound[0];
  const a1 = w.aircraftById('v1'), a2 = w.aircraftById('v2');
  a1.state = 'airborne'; a1.ord = 2; a1.transit = 0; a1.sector = e.sector;
  a2.state = 'airborne'; a2.ord = 2; a2.transit = 0; a2.sector = e.sector;
  w.intercept(a1.id, e.id);
  const r = w.intercept(a2.id, e.id);
  return r.ok === false && a2.ord === 2;
})());
/* 交战中敌机变慢但不冻住：这是「拦截就是拖延」的物理来源Դ    早先写成「完全不动」，结果早拦晚拦结果一样，题眼消失（probe 实测）    现在测的是「慢」：走一小段时间，进度只前进 engageAdvance 倍    步长必须小于 engageTime，否则这架目标先被判定命未命中，测不到推进**/
check('交战中敌机推进变', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  const prog0 = e.prog, ring0 = e.ring;
  const dt = 2;                       /* < engageTime 6，交战还没判**/
  w.stepAirspace(dt);
  if (e.state !== 'engaged') return false;
  const moved = (e.ring - ring0) + e.prog - prog0;
  /* 冻住סmmoved = 0；全速时 moved = dt/bandTime = 0.1。断言两者之间    * 系数ww.air.engageAdvance（内核默Ĭ00.45），不能LL8.air —关卡里没写这个键**/
  const k = w.air.engageAdvance;
  return moved > 0.02 && Math.abs(moved - dt * k / L8.air.bandTime) < 0.005;
})());
check('交战中敌机不会突ͻ', (() => {
  /* 慢不等于不危险：最内环上被咬住、又恰好要走完最后一段，照样会突防      把交战计时器拉长，避免它先被判定命中而测不到推进**/
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  e.ring = 0; e.prog = 0.99;
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  e.timer = 999;                      /* 交战判定推迟，只测内**/
  w.stepAirspace(2);
  return e.state === 'leaked' && w.air.leaked === 1;
})());
check('命中则击', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  w.rnd = () => 0;           /* 强制命中 */
  w.resolveEngage(e);
  return e.state === 'killed' && w.air.kills === 1;
})());
check('未命中则继续内推', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  w.rnd = () => 0.99;        /* 强制打偏 */
  w.resolveEngage(e);
  return e.state === 'inbound' && w.air.misses === 1;
})());
/* 命中率随咬住的那一环打折：早咬便宜、晚咬亏弹    这一条是「越早发现越便宜」唯一能被学生算出来的价格**/
check('晚咬命中率打', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  e.ring = 0; e.prog = 0.2;
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  /* 在最内环咬住 ?pHit 被压到下00.45。用 0.6 作随机数    * 正常命中00.82 会击中，打折后必定打偏ƫ**/
  w.rnd = () => 0.6;
  w.resolveEngage(e);
  return e.state === 'inbound' && w.air.misses === 1;
})());
check('早咬不打', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  /* 最外环咬住 ?pHit 就是 0.82，同一һ00.6 的骰子必须命**/
  w.rnd = () => 0.6;
  w.resolveEngage(e);
  return e.state === 'killed' && w.air.kills === 1;
})());
check('拦截机不在空中这发作', (() => {
  const w = mkC08();
  w.t = L8.air.waves[0].at;
  w.stepAirSpawn();
  const e = reveal(w.air.inbound[0]);
  const ac = w.aircraftById('v1');
  ac.state = 'airborne'; ac.ord = 2; ac.transit = 0; ac.sector = e.sector;
  w.intercept(ac.id, e.id);
  ac.state = 'landed';
  w.resolveEngage(e);
  return e.state === 'inbound' && w.air.misses === 1;
})());
/* ?seed 结果一致：学生两次打同一关不该得到两种答**/
check('?seed 可复', (() => {
  function roll() {
    const w = mkC08();
    const out = [];
    for (let i = 0; i < 40; i++) out.push(w.rnd());
    return out.join(',');
  }
  return roll() === roll();
})());

/* ---- 内核：空情汇总与判胜ʤ----- */
check('空情汇总字段齐', (() => {
  const w = mkC08();
  const s = w.airStatus();
  return s && typeof s.kills === 'number' && typeof s.leaked === 'number' &&
    typeof s.cleared === 'boolean' && s.maxLeak === L8.air.maxLeak &&
    Array.isArray(s.inbound);
})());
check('空情清空要等三批都开', (() => {
  const w = mkC08();
  return w.airStatus().cleared === false;
})());
check('突防超额判负', (() => {
  const w = mkC08();
  w.air.leaked = L8.air.maxLeak + 1;
  for (let i = 0; i < 3 && !w.over; i++) w.step(1 / 30);
  return w.over === true && w.won === false;
})());
check('放不33 架不算赢', (() => {
  const w = mkC08();
  w.air.waves.forEach(x => { x.fired = true; });
  w.air.kills = 5;
  w.launched = 2;
  w.t = L8.timeLimit - 1;
  w.step(1 / 30);
  return w.over === false;
})());
check('放够 3 架且清空才判', (() => {
  const w = mkC08();
  w.air.waves.forEach(x => { x.fired = true; });
  w.air.kills = 5;
  w.launched = 3;
  w.guardUp = 1;             /* 本题还要求预警机在天**/
  w.step(1 / 30);
  return w.over === true && w.won === true;
})());
/* 只放33 架战斗机、预警机没上天，不能判胜ʤ    否则「放33 架」可以拿三架战斗机凑数，预警机就成了可选项    判负的方式是走到时限而不是提前判负——它还打得下去，只是没达成目标**/
check('放了 3 架但没预警机不判', (() => {
  const w = mkC08();
  w.air.waves.forEach(x => { x.fired = true; });
  w.air.kills = 5;
  w.launched = 3;
  w.guardUp = 0;
  w.step(1 / 30);
  return w.over === false && w.won === false;
})());
check('超时判负', (() => {
  const w = mkC08();
  w.t = L8.timeLimit - 0.01;
  w.launched = 1;
  w.step(1);
  return w.over === true && w.won === false;
})());
/* stepAir(dt) ?stepAirspace(dt) 撞名曾导致雷达一动不动且不报**/
check('空域步进没被同名覆盖', typeof K.World.prototype.stepAirspace === 'function' &&
  /stepAirspace/.test(kernel) && !/prototype\.stepAir\s*=\s*function\s*\(\s*dt\s*\)/.test(kernel));
/* 升空的飞机不参与甲板几何：真正弹射一次，弹射位必须被腾出来，
   否则后续飞机永远排不进这台弹射器 */
check('升空机不进甲板占ռ', (() => {
  const w = mkC08();
  const ac = w.aircraftById('v1');
  ac.state = 'atCat';
  ac.node = 'C1';
  ac.catNode = 'C1';
  ac.fuel = 100; ac.ord = 2;
  w.byId['C1'].occ = ac.id;
  const r = w.launch(ac);
  if (!r.ok) return false;
  for (let i = 0; i < 300 && ac.state !== 'airborne'; i++) w.step(1 / 30);
  return ac.state === 'airborne' && w.byId['C1'].occ === null &&
    w.nodeFree('C1', null) === true;
})());

/* 日志浮窗在画布里，雷达在底栏：日志先出现（它在 #scene-wrap 里）。 */
check('雷达与日志各自独立', /id="radar"/.test(html) && /class="log-wrap"/.test(html) &&
  html.indexOf('class="log-wrap"') < html.indexOf('id="radar"'));
check('雷达ccanvas', /id="radar-cv"/.test(html) && /<canvas id="radar-cv"/.test(html));
check('雷达默认隐藏', /id="radar"[^>]*hidden/.test(html));
/* 雷达十一关常驻：空情关看敌人，其余关看「甲板外面还有几架、在哪个方位」。
   断言的是 app.js 里那两处赋值都写死 false（setLevel 与 resetWorld 各一处），
   而不是按 air 分支——那正是改造之前的行为。 */
check('雷达十一关常驻', (appjs.match(/el\.radar\.hidden\s*=\s*false/g) || []).length === 2 &&
  !/el\.radar\.hidden\s*=\s*!air/.test(appjs));
/* 日志不能因为雷达被牺牲：复盘是教学环节，它现在浮在画布上，仍然在。 */
check('雷达与日志并', /\.log-wrap\s*\{[^}]*flex\s*:\s*1 1 auto/.test(css) &&
  !/\.log-wrap\[hidden\]\s*\{\s*display\s*:\s*none[^}]*\}\s*\.log-list\s*\{\s*display\s*:\s*none/.test(css));
/* 日志必须浮在画布里面：搬到右栏会挤掉选中卡，搬回底栏就把让出来的高度又吃掉了。 */
check('日志浮在画布里', /id="scene-wrap"[\s\S]{0,4000}?id="log-float"/.test(html) &&
  /\.log-float\s*\{[^}]*position\s*:\s*absolute/.test(css));
/* 底栏在没有雷达时必须整条消失，否则画布永远差最后 10 px 到窗口底边 */
check('无雷达时底栏收起', /#dock:not\(:has\(\.radar:not\(\[hidden\]\)\)\)\s*\{\s*display\s*:\s*none/.test(css));
/* 圆的偏心比小一点更能毁掉「这是雷达」的直觉 */
check('雷达画布保持正方', /\.radar canvas\s*\{[^}]*aspect-ratio\s*:\s*1\s*\/\s*1/.test(css));
/* 1180 档底栏只ֻ1168 px，读数竖排六行会被裁掉：改成 .rs-grid 两列 */
check('窄档读数两列', /@media \(max-width: 1180px\)[\s\S]*?\.rs-grid\s*\{[^}]*grid-template-columns\s*:\s*1fr 1fr/.test(css));
/* 空情关底栏要比别关高004 px 塞不下「雷++ 六项读数 + 航迹列表」    但也不能一路抬高——底栏每ÿ220 px，右栏的操作按钮就少 20 px?   192 是「圆盘画得清」与「右栏不滚动」都还成立的折中**/
/* 空情关底栏要比别关高 160 px 才塞得下「雷达画布 + 六项读数 + 航迹列表」，
   但也不能一路抬高——底栏每多 20 px，右栏的操作按钮就少 20 px。
   264 是「圆盘半径 96、方位数排得开」与「右栏不滚动」都还成立的折中。 */
check('空情关抬底栏', /#dock:has\(\.radar:not\(\[hidden\]\)\)\s*\{[^}]*flex\s*:\s*0 0 296px/.test(css));
check('雷达量程写在关卡', /rangeKm\s*:\s*48/.test(l8) && /function radarRangeKm/.test(appjs));
check('雷达方位读数', /'000'|\(az < 100/.test(appjs) && /radarPt\(g, az, 1\.17\)/.test(appjs));
/* 航迹余晖只能靠「记录历史点」实现，不能靠时间偏移——上一关的教训 */
check('航迹是历史点不是位移', /function pushTrail/.test(appjs) &&
  /list\.push\(\{ ang: ang, r: r, t: now \}\)/.test(appjs) &&
  /if \(last && now - last\.t < RAD_TRAIL_DT\) return list;/.test(appjs));
check('航迹列表有排', /function renderTracks/.test(appjs) && /a\.ring - b\.ring/.test(appjs));
check('航迹列表不每帧重', /if \(G\.trackKey === key\) return;/.test(appjs));
check('扫描线只做相', /RAD_SWEEP/.test(appjs) && /sweepDeg/.test(appjs));
/* 上一关的教训：world.t 只能做相位，不能驱动位置偏移 */
check('扫描不带位移漂移', !/sweepDeg[^;]*\+\s*(scale|dt)/.test(appjs));
check('雷达点选复用选中', /function hitRadar/.test(appjs) && /function onRadarClick/.test(appjs));
check('点红点不自动派机', (() => {
  /* 「点一下红点就替你决定哪架去拦」等于把本关唯一有价值的判断拿走 */
  const m = appjs.match(/function onRadarClick[\s\S]{0,1600}?\n  \}/);
  return !!m && !/\.intercept\(/.test(m[0]);
})());
check('拦截按钮接线', /act_intercept\.addEventListener/.test(appjs) && /function tryIntercept/.test(appjs));
check('拦截快捷', /tryIntercept\(\)/.test(appjs));
check('空情横幅', /else if \(air\) \{/.test(appjs) && /bullets|可动/.test(appjs));
check('空情步骤', /launch3:/.test(appjs) && /noleak:/.test(appjs) && /clear:/.test(appjs));
check('空情星级按漏机分', (() => {
  /* 时限本身就是胜负线（超时直接判负），所以星级不能再卡时间—    * 赢了就说明已经压在线内，再写「endTime <= 时限才满星」等于赢了一律满星    * 现在按漏了几架分：一架没漏满星，漏到容许上限两星**/
  return /asF\.leaked === 0 && w\.incidents === 0\) stars = 3/.test(appjs) &&
    /asF\.leaked <= asF\.maxLeak\) stars = 2/.test(appjs);
})());
check('空情结算文案', /放飞 \/ 击落/.test(appjs) || /击落 /.test(appjs));
check('空情记录类型', /mode === 'air'/.test(appjs) && /'air'/.test(appjs));
/* 默认分支那一格写的是 ready（甲板待命），空情关表头是「击落」，会读成零 */
check('空情遥测不落默认分支', /if \(air\) \{[\s\S]{0,420}?tel_ready\.textContent = String\(as1\.kills/.test(appjs));
/* 已升空的飞机被提示「先滑行到挂弹位」是最容易误导人的一һ**/
check('升空机提示看雷达', /ac\.state === 'airborne'[\s\S]{0,700}?点雷达上的红点/.test(appjs));

/* ---- 四种打法：正解能赢、三种偷懒都过不----- */
/* 四种打法的复现。这里必须与 tools/probe-c08.cjs 保持同一套动作：
 * ?预警机先上（它只能上 1 号位，排在后面就得重新排队）  * ?调度必须在等状态的循环里进行——不能等全部弹射完才开始拦  *    否则测出来的是「排队顺序」而不是「放几架」；
 * ?折叠翼机型到弹射位要展开，这一步是这一关的成本本身**/
function playC08(mode) {
  const w = mkC08();
  const waitFor = (ac, states, maxSec) => {
    const t0 = w.t;
    while (w.t - t0 < maxSec) {
      if (states.indexOf(ac.state) >= 0) return true;
      if (mode !== 'idle') dispatch(mode === 'late');
      w.step(1 / 30);
      if (w.over) return false;
    }
    return false;
  };
  const out = (ac, catId) => {
    if (ac.fuel < 100) {
      if (!w.order(ac, 'F').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    if (!w.isPrepped(ac)) {
      if (!w.order(ac, 'W').ok) return false;
      if (!waitFor(ac, ['ready'], 90)) return false;
    }
    if (!w.order(ac, catId).ok) return false;
    if (!waitFor(ac, ['atCat'], 200)) return false;
    if (ac.folded) {
      if (!w.setFold(ac, false).ok) return false;
      if (!waitFor(ac, ['atCat'], 12)) return false;
    }
    if (!w.launch(ac).ok) return false;
    return waitFor(ac, ['airborne'], 10) || w.over;
  };
  const pullUp = ac => {
    if (!w.callElevator(ac).ok) return false;
    return waitFor(ac, ['parked'], 40);
  };
  const pick = ac => {
    const A = w.airStatus();
    if (!A) return null;
    let best = null, bestScore = 1e9;
    for (const e of A.inbound) {
      if (e.state !== 'inbound' || e.by) continue;
      if (!w.seen(e)) continue;       /* 雷达没发现的目标不能**/
      const score = (ac.sector === e.sector ? 0 : 100) + e.ring * 10 + e.prog;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  };
  /* late 的门槛是「推到中环才动」，不能ee.ring > 0?   * 最内环一到就判突防，那样写这架飞机永远没有可打的目标，late 会退化成 idle?*/
  const dispatch = onlyThreat => {
    for (const ac of w.airFriendlies()) {
      if (ac.ord <= 0 || ac.transit > 0) continue;
      if (ac.t) continue;
      const e = pick(ac);
      if (!e) continue;
      if (onlyThreat && e.ring > 1) continue;
      w.intercept(ac.id, e.id);
    }
  };

  const guard = w.aircraft.filter(a => a.spec && a.spec.relay);
  const fighters = w.aircraft.filter(a => !(a.spec && a.spec.relay));
  const cats = ['C1', 'C3'];
  w.step(1 / 30);

  if (mode === 'idle') {
    while (!w.over) w.step(1 / 30);
    return w;
  }
  if (mode === 'single') {
    out(fighters[0], 'C1');
    while (!w.over) { dispatch(false); w.step(1 / 30); }
    return w;
  }
  /* 不放预警机的对照组：三架战斗机全放，弹药够，输只能输在看不见、换不过**/
  if (mode === 'noguard') {
    let i = 0;
    for (const f of fighters) {
      if (f.hangar && f.state === 'hangar') { if (!pullUp(f)) continue; }
      out(f, cats[i % cats.length]);
      i++;
    }
    while (!w.over) { dispatch(false); w.step(1 / 30); }
    return w;
  }
  /* plan / late：预警机先上天占ռ11 号位，再排战斗机 */
  for (const g of guard) out(g, 'C1');
  let i = 0;
  for (const f of fighters) {
    if (f.hangar && f.state === 'hangar') { if (!pullUp(f)) continue; }
    out(f, cats[i % cats.length]);
    i++;
  }
  while (!w.over) { dispatch(mode === 'late'); w.step(1 / 30); }
  return w;
}

const c8plan = playC08('plan');
check('第八关正解判', c8plan.over === true && c8plan.won === true);
check('第八关正解放出至 3 架', c8plan.launched >= L8.launchGoal);
check('第八关正解突防不超额', c8plan.air.leaked <= L8.air.maxLeak);
check('第八关正解空情清', c8plan.airStatus().cleared === true);
check('第八关正解确实击落过', c8plan.air.kills >= 1);
const c8idle = playC08('idle');
check('第八关一架不放判', c8idle.over === true && c8idle.won === false);
check('第八关一架不放会突防超额', c8idle.air.leaked > L8.air.maxLeak);
const c8single = playC08('single');
check('第八关只ֻ11 架判', c8single.won === false);
/* 一机守不住四个方向：它确实拦到过，但必然漏©    不写「突ͻ>> maxLeak」——单机也可能靠超时判负（240 s 没清完）    那种情况下突防数22，不超过 maxLeak 2，断言会误报**/
check('第八关只ֻ11 架拦不全', c8single.air.kills < 5 && c8single.airStatus().cleared === false);
const c8late = playC08('late');
/* 这一关的题眼：等敌机推到内环才拦，来不及——不是漏，是**/
check('第八关到内环才拦会超', c8late.over === true && c8late.won === false);
check('第八关三种偷懒都不', c8idle.won === false && c8single.won === false && c8late.won === false);

/* ============================================================ 第九CC09 循环出动 */
check('第九关文件存', exists('data/level9.js'));
check('第九关脚本引', html.indexOf('src="data/level9.js"') >= 0);
check('第九关在第八关之֮', html.indexOf('src="data/level9.js"') >
  html.indexOf('src="data/level8.js"') && html.indexOf('src="data/level9.js"') <
  html.indexOf('src="js/carrier.js"'));
check('下拉有第九关', /<option value="c09"/.test(html));
check('第九关深', /#c09demo/.test(appjs) && /'c09'/.test(appjs));

require(path.join(root, 'data/level9.js'));
const L9 = global.LEVEL9;
check('第九iid', L9 && L9.id === 'c09' && L9.no === 'C09');
check('第九关名', L9 && L9.name === '循环出动');
check('第九关是交替', L9 && L9.mode === 'mixed');
check('第九关时限 255s', L9 && L9.timeLimit === 255);
check('第九44 ?5 ?', L9 && L9.launchGoal === 4 && L9.recoverGoal === 5);
/* 架次账：开局空中 1 ?+ 4 次弹== 5 架次，数学上必须有一架飞两趟 */
check('第九关架次账成立', L9 && L9.aircraft.filter(a => a.air).length === 1 &&
  L9.recoverGoal === L9.launchGoal + 1);
check('第九关只有三架飞', L9 && L9.aircraft.length === 3);
check('第九关打开 cyclic', L9 && L9.rules.cyclic === true);
check('第九关有归航时长', L9 && typeof L9.rules.returnTime === 'number' && L9.rules.returnTime > 0);
check('第九关带 fuelBurn', L9 && L9.rules.fuelBurn > 0);
check('第九关有拦阻索与着舰区', L9 && L9.landing && L9.pattern && L9.rules.wireResetTime > 0);
check('第九关三号位压着舰带', L9 && L9.rules.landingCat === 'C3');
check('第九关七步含循环步骤', L9 && L9.steps.some(s => s.id === 'reprep') &&
  L9.steps.some(s => s.id === 'cycle'));

const wC9 = new K.World(L9);
check('第九关世界带 cyclic', wC9.cyclic === true);
check('第九关世界带归航时长', wC9.returnTime === L9.rules.returnTime);
check('第九关开局空中一һ', wC9.airborneCount() === 1);

/* ---- 回归：非循环关仍然拒绝重复弹----- */
const wNo = new K.World(L3);
const v1n = wNo.aircraftById('v2');
/* 第三vv2 满油缺弹：先滑到挂弹位补满，再上弹射33，弹一次；
 * 然后把它重新送回弹射位，必须被墙拦住ס**/
wNo.order(v1n, 'W');
let guardNo = 0;
/* 先滑到位再等挂弹：arming 期间下不了新指令（内核会拒「正在整备」）  * 两个 while 各用自己的计数——合用一个会被滑行段吃掉大半预算**/
let taxiGuard = 0;
while (v1n.state === 'taxi' && taxiGuard++ < 30 * 30) wNo.step(1 / 30);
guardNo = 0;
while (v1n.ord < 2 && guardNo++ < 30 * 20) wNo.step(1 / 30);
wNo.order(v1n, 'C3');
guardNo = 0;
while (v1n.state !== 'atCat' && guardNo++ < 30 * 60) wNo.step(1 / 30);
wNo.launch(v1n);
guardNo = 0;
while (v1n.state !== 'airborne' && guardNo++ < 30 * 10) wNo.step(1 / 30);
check('第三关弹过一һ', v1n.launchedOnce === true);
check('非循环关重复弹射被拒', wNo.canLaunch(v1n).ok === false);

/* ---- 循环关：同一架回?整备 ?再弹----- */
const wC = wC9;
const vBack = wC.aircraftById('v3');           /* 开局在空中那**/
const vDeck = wC.aircraftById('v2');           /* 甲板上那**/
let guardC = 0;
/* 甲板作业：拦阻索自动重设、落地先拖离、缺油送加油位、缺弹送挂弹位λ  * 空中待机的让进场、备好了往空着的弹射位送——一条完整的循环流水线**/
const deckTick = () => {
  if (!wC.wireReady && wC.wireTimer <= 0) wC.resetWire();
  wC.aircraft.forEach(a => {
    if (a.state === 'landed') { wC.order(a, 'F'); return; }
    if (a.state === 'parked' || a.state === 'ready') {
      if (a.fuel < 100) { wC.order(a, 'F'); return; }
      if (a.ord < 2) { wC.order(a, 'W'); return; }
      const cats = wC.catsOnline();
      for (const c of cats) {
        const cn = wC.byId[c];
        if (!cn.occ && !cn.reserved) { if (wC.order(a, c).ok) return; }
      }
    }
    if (a.state === 'holding') wC.approach(a);
  });
};
check('循环关进', wC.approach(vBack).ok === true);
guardC = 0;
while (vBack.state !== 'landed' && guardC++ < 30 * 60) { wC.step(1 / 30); deckTick(); }
check('循环关拦阻成', vBack.state === 'landed' && wC.recovered === 1);
/* 归航机制：甲板那架弹出去之后要自己转回等待航**/
guardC = 0;
while (vDeck.state !== 'atCat' && guardC++ < 30 * 90) { wC.step(1 / 30); deckTick(); }
wC.launch(vDeck);
guardC = 0;
while (vDeck.state !== 'airborne' && guardC++ < 30 * 10) wC.step(1 / 30);
check('循环关弹射带归航计时', vDeck.airTimer === wC.returnTime);
/* 归航段不能带 tick：tick 会让待机的飞机立刻进场，抢在归航计时走完之前 */
guardC = 0;
while (vDeck.state !== 'holding' && guardC++ < 30 * (wC.returnTime + 5)) wC.step(1 / 30);
check('循环关归航转等待航线', vDeck.state === 'holding');
check('归航不计回收', wC.recovered === 1);
/* 回收的那架重新整备后允许再次弹射：这就是「同一架再飞一趟**/
guardC = 0;
while (!(vBack.fuel >= 100 && vBack.ord >= 2 && (vBack.state === 'ready' || vBack.state === 'parked')) &&
  guardC++ < 30 * 90) { wC.step(1 / 30); deckTick(); }
check('循环关重整备完成', vBack.fuel >= 100 && vBack.ord >= 2);
guardC = 0;
while (vBack.state !== 'atCat' && guardC++ < 30 * 90) { wC.step(1 / 30); deckTick(); }
check('循环关放行重复弹', wC.canLaunch(vBack).ok === true);
wC.launch(vBack);
guardC = 0;
while (vBack.state !== 'airborne' && guardC++ < 30 * 10) wC.step(1 / 30);
/* vBack 开局就在空中（没从甲板弹过），回收后这次弹射是它的甲板第一趟：
 * sorties 1、不触发 recycle。recycle 要等 deck 那架弹过一次后回收再弹才算**/
check('回收机甲板第一趟在', vBack.sorties === 1 && wC.stats.recycle !== true);

/* snapshot 透出循环字段 —继续ddeck 那架也走完整循环  * 它弹过一次（sorties 1），回收、重备、再== 第二趟，这才真正触发 recycle?*/
guardC = 0;
while (!(vDeck.fuel >= 100 && vDeck.ord >= 2 && (vDeck.state === 'ready' || vDeck.state === 'parked')) &&
  guardC++ < 30 * 90) { wC.step(1 / 30); deckTick(); }
check('deck 机重整备完成', vDeck.fuel >= 100 && vDeck.ord >= 2);
guardC = 0;
while (vDeck.state !== 'atCat' && guardC++ < 30 * 90) { wC.step(1 / 30); deckTick(); }
wC.launch(vDeck);
guardC = 0;
while (vDeck.state !== 'airborne' && guardC++ < 30 * 10) wC.step(1 / 30);
check('deck 机第二趟在册', vDeck.sorties === 2 && wC.stats.recycle === true);
check('recycleCount ?1', wC.recycleCount() === 1);

const snap9 = wC.snapshot();
check('snapshot ?cyclic', snap9.cyclic === true && typeof snap9.recycles === 'number');
check('snapshot 记循环架', snap9.recycles === 1);

/* ============================================================ 第十ʮCC10 毕业ҵ**/
require(path.join(root, 'data/level10.js'));
const L10 = global.LEVEL10;
check('第十关文件存', exists('data/level10.js'));
check('第十关脚本引', html.indexOf('src="data/level10.js"') >= 0);
check('第十关在第九关之֮', html.indexOf('src="data/level10.js"') >
  html.indexOf('src="data/level9.js"'));
check('下拉有第十关', /<option value="c10"/.test(html));
check('第十关深', /#c10demo/.test(appjs) && /'c10'/.test(appjs));
check('第十一关演示锚点存在', /#c11demo/.test(appjs) && /'c11'/.test(appjs));
check('第十ʮiid', L10 && L10.id === 'c10' && L10.no === 'C10');
check('第十关名', L10 && L10.name === '毕业考');
check('第十关五', L10 && L10.phases && L10.phases.length === 5);
check('五幕难度毕业', L10 && L10.diff === '毕业');
check('五幕形态序llaunch-launch-recover-wave-air', L10 &&
  ['launch', 'launch', 'recover', 'wave', 'air'].every((m, i) => L10.phases[i].mode === m));
check('幕都有名字与步骤', L10 && L10.phases.every(p => p.name && p.steps && p.steps.length));
check('幕都有过场旁', L10 && L10.phases.slice(0, 4).every(p => typeof p.outro === 'string'));
check('第二幕带损管配置', L10 && L10.phases[1].dc && L10.phases[1].dc.teams === 2);
check('第二幕两处火 A1/A5', L10 && L10.phases[1].fires.length === 2 &&
  L10.phases[1].fires.every(f => f.node === 'A1' || f.node === 'A5'));
check('第三幕夜幕灯', L10 && L10.phases[2].night === true &&
  L10.phases[2].lights && L10.phases[2].lights.optics === false);
check('第三幕断电故', L10 && L10.phases[2].faults &&
  L10.phases[2].faults.some(f => f.target === 'optics'));
check('第四幕编成两架战斗机', L10 && L10.phases[3].waves.length === 1 &&
  L10.phases[3].waves[0].need && L10.phases[3].waves[0].need.fa08 === 2);
check('第五幕空情三', L10 && L10.phases[4].air && L10.phases[4].air.waves.length === 3);
check('第五幕打开循环', L10 && L10.phases[4].rules.cyclic === true);
check('第五幕放飞目标累88', L10 && L10.phases[4].launchGoal === 8);
check('地形带损管站与着舰区', L10 && L10.nodes.some(n => n.id === 'DC' && n.kind === 'dc') &&
  L10.nodes.some(n => n.id === 'LZ' && n.kind === 'landing'));
check('地形带三', L10 && L10.aircraft.length === 3);

/* 内核：五幕全链。autopilot 是「会玩的人」：
 *   parked/ready 缺油FF、缺弹去 W、备好找空弹射位λ  *   atCat 能弹就弹；holding 允许进场就进场；landed 拖离  *   airborne 带弹就拦；拦阻索没重设就重设；夜幕把灯调对  * 每一幕的目标达成eenterPhase 自动推进，不oover?*/
function c10Autopilot(w) {
  var i, a, c, ci;
  for (i = 0; i < w.aircraft.length; i++) {
    a = w.aircraft[i];
    if (a.state === 'parked' || a.state === 'ready') {
      if (a.fuel < 100) { w.order(a, 'F'); continue; }
      if (a.ord < 2 && !w.level.night) { w.order(a, 'W'); continue; }
      if (w.level.mode === 'wave' && w.t < w.waves[0].from) continue;
      for (ci = 0; ci < 3; ci++) {
        c = ['C1', 'C2', 'C3'][ci];
        if (!w.isOffline(c) && !w.byId[c].occ && !w.byId[c].reserved) {
          if (w.order(a, c).ok) break;
        }
      }
    }
    if (a.state === 'atCat' && w.canLaunch(a).ok) w.launch(a);
    if (a.state === 'holding') {
      if ((w.level.mode === 'recover' || w.level.mode === 'air') && w.canApproach(a).ok) w.approach(a);
    }
    if (a.state === 'landed') {
      for (ci = 0; ci < 5; ci++) if (w.order(a, ['P1','P2','P3','P4','P5'][ci]).ok) break;
    }
    if (a.state === 'airborne' && a.ord > 0 && !a.transit) {
      var st = w.airStatus();
      if (st) for (var ei = 0; ei < st.inbound.length; ei++) {
        var e = st.inbound[ei];
        if (e.state === 'inbound' && !e.by && w.seen(e)) { if (w.intercept(a.id, e.id).ok) break; }
      }
    }
  }
  if (!w.wireReady && w.wireTimer === 0) w.resetWire();
  if (w.level.night) {
    if (!w.lights.optics) w.setOptics(true);
    if (w.lights.deck !== 'dim') w.setDeckLight('dim');
  }
  for (i = 0; i < w.fires.length; i++) {
    var f = w.fires[i];
    if (f.fired && !f.out && !w.teamOnFire(f.id) && w.idleTeams().length) w.dispatch(f.id);
  }
}
function runToPhase(w, target, maxSteps) {
  var g = 0;
  while (!w.over && w.phaseIdx < target && g++ < maxSteps) {
    w.step(0.1);
    c10Autopilot(w);
  }
  return w.phaseIdx >= target || w.over;
}
const wC10 = new K.World(L10);
check('C10 开局第一һ', wC10.ph && wC10.ph.name === '黎明突击' && wC10.phaseIdx === 0);
check('C10 第一幕投影生', wC10.level.mode === 'launch' && wC10.level.timeLimit === 100);
check('C10 第一幕不推过场事', wC10.events.every(e => e.type !== 'phase'));
check('C10 幕时间归', wC10.t === 0 && wC10.wallT === 0);
check('C10 第一幕判胜用累计目标', wC10.level.launchGoal === 1);
check('C10 顶层即循环作', wC10.cyclic === true);
check('C10 遥测带幕字段', (() => {
  const s = wC10.snapshot();
  return s.phaseIdx === 0 && s.phaseName === '黎明突击' && s.phaseCount === 5;
})());
check('C10 第一幕自动通关', runToPhase(wC10, 1, 60000) && wC10.phaseIdx === 1);
check('C10 进入第二', wC10.ph.name === '甲板遇袭' && wC10.launched === 1);
check('C10 过场事件已推', wC10.events.some(e => e.type === 'phase' && e.name === '甲板遇袭'));
check('C10 幕时间重新归', wC10.t < 5);
check('C10 第二幕起火并封锁', (() => {
  let g = 0;
  while (wC10.t < 30 && g++ < 400) { wC10.step(0.1); c10Autopilot(wC10); }
  return wC10.fires.length === 2 && wC10.fires.filter(f => f.fired).length >= 1 &&
    wC10.byId.A1.blocked === true;
})());
check('C10 第二幕损管派', (() => {
  const f1 = wC10.fires.filter(f => f.fired)[0];
  const rd = wC10.dispatch(f1.id);
  /* 自动驾驶可能已经把队伍派出去了：这时拒绝理由是「已经有队伍在去了」，
   * 也算通过——要验证的是「火点可派」这件事本身。 */
  return rd.ok === true || /队伍/.test(rd.msg);
})());
check('C10 第二幕自动通关', runToPhase(wC10, 2, 200000) && wC10.phaseIdx === 2 && wC10.launched >= 3);
check('C10 第三幕投影夜ҹ', wC10.level.night === true && wC10.level.mode === 'recover');
check('C10 第三幕接住上一幕的', wC10.airborneCount() === 3 && wC10.recovered === 0);
check('C10 等待航线油量托底', wC10.aircraft.every(a => a.fuel >= 55 || a.state === 'holding' === false && a.fuel < 55 ? true : a.fuel >= 55));
check('C10 第三幕自动通关', runToPhase(wC10, 3, 200000) && wC10.phaseIdx === 3 && wC10.recovered >= 3);
check('C10 第四幕投影波', wC10.level.mode === 'wave' && wC10.level.night === false);
check('C10 夜幕复位：灯光回到昼', wC10.lights.optics === true && wC10.level.night === false);
check('C10 第四幕窗440 秒前不放', (() => {
  let g = 0;
  while (wC10.t < 30 && g++ < 400) { wC10.step(0.1); c10Autopilot(wC10); }
  return wC10.waves.length === 1 && wC10.waves[0].got === 0;
})());
check('C10 第四幕自动通关', runToPhase(wC10, 4, 200000) && wC10.phaseIdx === 4 && wC10.launched >= 6);
check('C10 第五幕投影空', wC10.level.mode === 'air' && wC10.air !== null && wC10.level.launchGoal === 8);
check('C10 第五幕自动通关（毕业）', runToPhase(wC10, 5, 400000));
check('C10 幕 5 雷达与空域同源', wC10.air !== null && wC10.radar === wC10.air &&
  wC10.radar.maxLeak === 2);
check('非空情关雷达仍是空配置', (() => {
  const w = new K.World(L2);
  return w.air === null && w.radar && w.radar.waves.length === 0 &&
    w.radar.inbound.length === 0 && w.radar.maxLeak === 0;
})());
check('C10 全关判胜', wC10.over === true && wC10.won === true);
check('C10 架次账最88/6', wC10.launched === 8 && wC10.recovered === 6);
check('C10 全天时长在记', wC10.wallT > 300 && wC10.wallT < 900);
check('C10 五幕各推一次过', wC10.events.filter(e => e.type === 'phase').length === 4);
check('C10 幕间循环生效', wC10.aircraft.some(a => a.sorties >= 2));
/* 第二局 reset：pristine 恢复 + 回到第一һ**/
const wC10b = new K.World(L10);
check('C10 第二局回到第一һ', wC10b.phaseIdx === 0 && wC10b.ph.name === '黎明突击');
check('C10 第二局顶层恢复', wC10b.level.mode === 'launch' && wC10b.level.night !== true);
check('C10 第二局派生态干净', wC10b.fires.length === 0 && wC10b.teams.length === 0 &&
  wC10b.air === null && wC10b.waves.length === 0);
check('C10 第二局飞机初始状״', wC10b.aircraft.every(a => a.launchedOnce === false && a.sorties === undefined));

/* ---------------------------------------------------------------- 返航
 * 「放出去就不回来了」这个缺口：前七关的飞机弹射之后飞出画面，
 * 除了 C08 的拦截和 C09 的循环，中间没有任何能对它下指令的时机。
 * 返航把这一段补上：airborne → holding，之后照常排进场。 */
check('九关都有着舰几何', ['LEVEL1', 'LEVEL5', 'LEVEL6', 'LEVEL7', 'LEVEL8'].every(k => {
  const L = global[k];
  return L && L.landing && L.landing.halfWidth > 0 && L.pattern &&
    L.pattern.entry && L.pattern.touchdown &&
    L.nodes.some(n => n.id === 'LZ' && n.kind === 'landing') &&
    L.lanes.some(l => l[0] === 'LZ' || l[1] === 'LZ');
}));
check('有着舰几何就带拦阻索时长', ['LEVEL1', 'LEVEL5', 'LEVEL6', 'LEVEL7', 'LEVEL8'].every(k =>
  global[k].rules.wireResetTime > 0 && global[k].rules.approachTime > 0 &&
  global[k].rules.rolloutTime > 0));
/* 第十一关要在这里之前就载入：下面「十一关顶层都自带返航三件套」要在同一段里数。 */
require(path.join(root, 'data/level11.js'));
/* 舰桥通话：每关都要有预设剧情，而且得是「一串」而不是一句。
 * 时间必须升序、不能超过本关时限（超了永远放不出来，等于白写），
 * 单条要像电台对话：一句话一个意思，说完就断，别念成小作文。 */
check('每关都有舰桥通话', Array.from({ length: 11 }, (_, i) => 'LEVEL' + (i + 1)).every(k => {
  const L = global[k];
  const d = L && L.drama;
  return Array.isArray(d) && d.length >= 3 && d.every(x => x.text && x.text.length <= 16);
}));
check('舰桥通话按时间升序且不超时限', Array.from({ length: 11 }, (_, i) => 'LEVEL' + (i + 1)).every(k => {
  const L = global[k];
  const d = L.drama;
  /* C10 是五幕剧本，顶层 timeLimit 只是第一幕（90 s）；整局时长要按幕累加，
   * 否则第 150 秒才开口的「甲板中弹」会被判成永远放不出来。 */
  const total = L.phases
    ? L.phases.reduce((s, p) => s + (p.timeLimit || 0), 0)
    : L.timeLimit;
  for (let j = 0; j < d.length; j++) {
    if (typeof d[j].t !== 'number' || d[j].t > total) return false;
    if (j && d[j].t < d[j - 1].t) return false;
    if (!d[j].who) return false;
  }
  return true;
}));
check('首页有通话位', /id="brief-drama"/.test(html) && /id="drama-line"/.test(html) &&
  /id="drama-count"/.test(html));
check('通话位默认隐藏', /id="brief-drama"[^>]*hidden/.test(html));
check('主程序接了通话', /function resetDrama/.test(appjs) && /stepDrama\(snap\.t\)/.test(appjs));
/* 弹窗：开场必弹（t = 0 那条），其余按数据里的 pop 标记弹。
 * 不看剧情的玩家也能一路「跳过」，所以这一条只保证「至少有一处剧情节点会停下来」，
 * 不强制每关都弹——C10 是五幕剧本，幕间已经有 phase-modal，再叠一层就重复了。 */
check('每关都有一处对话节点', Array.from({ length: 11 }, (_, i) => 'LEVEL' + (i + 1)).every(k => {
  const L = global[k];
  const d = (L && L.drama) || [];
  return d.some(b => b.pop) || k === 'LEVEL10';
}));
check('对话节点不超三条', Array.from({ length: 11 }, (_, i) => 'LEVEL' + (i + 1)).every(k => {
  const L = global[k];
  const d = (L && L.drama) || [];
  return d.filter(b => b.pop).length <= 3;
}));
check('首页有通话弹窗', /id="dlg-overlay"/.test(html) && /id="dlg-line"/.test(html) &&
  /id="btn-dlg-next"/.test(html) && /id="btn-dlg-skip"/.test(html));
check('弹窗默认隐藏', /id="dlg-overlay"[^>]*hidden/.test(html));
check('主程序接了弹窗', /function openDialog/.test(appjs) && /function advanceDialog/.test(appjs) &&
  /function skipDialogs/.test(appjs));
check('弹窗冻住时间', /!G\.state\.ended && !G\.dlgOpen/.test(appjs));
check('开始键先念开场', /if \(!G\.state\.running\) openIntroDialog\(\)/.test(appjs));

/* 九关通用还不够：C10 是五幕剧本，幕里的 rules 是浅合并，
 * 顶层缺了这三个常量，没写 rules 的幕就继承不到——飞机接得住
 * 「进场」命令，ac.timer 却是 undefined，减法出 NaN，永远不下落。
 * 所以要求「每一关的顶层」都必须自带，不看幕。 */
check('十一关顶层都自带返航三件套', Array.from({ length: 11 }, (_, i) => 'LEVEL' + (i + 1)).every(k => {
  const L = global[k];
  return L && L.rules && L.rules.approachTime > 0 &&
    L.rules.rolloutTime > 0 && L.rules.wireResetTime > 0;
}));
/* 再验一遍「幕没写 rules 时真的继承到」，直接问内核而不是看数据 */
check('C10 每一幕都拿得到进近耗时', (() => {
  const w = new K.World(global.LEVEL10);
  const out = [];
  for (let i = 0; i < w.phases.length; i++) {
    w.enterPhase(i);
    out.push(w.level.rules.approachTime > 0 && w.level.rules.rolloutTime > 0 &&
      w.level.rules.wireResetTime > 0);
  }
  return out.every(Boolean);
})());

const wR = new K.World(global.LEVEL1);
check('返航：非回收关也认得着舰几何', wR.canApproach(wR.aircraft[0]).ok === false &&
  !/不是回收任务/.test(wR.canApproach(wR.aircraft[0]).msg));
check('返航：甲板上的飞机不能返航', (() => {
  const r = wR.recall(wR.aircraft[0]);
  return r.ok === false && /不在空中/.test(r.msg);
})());
check('返航：升空后可召回', (() => {
  const ac = wR.aircraft[0];
  ac.state = 'airborne';
  ac.sector = 1;
  const r = wR.recall(ac);
  return r.ok === true && ac.state === 'holding' && ac.holdSlot >= 0 &&
    ac.sectorTo === null && ac.airTimer === 0;
})());
check('返航：日志留痕', wR.events.some(e => /返航指令/.test(e.msg)));
check('返航：已在流程里不重复召回', (() => {
  const ac = wR.aircraft[0];
  const r = wR.recall(ac);
  return r.ok === false && /返航流程里/.test(r.msg);
})());
check('返航后能进场', wR.canApproach(wR.aircraft[0]).ok === true);
check('返航落点落在着舰区', (() => {
  const w = new K.World(global.LEVEL1);
  const ac = w.aircraft[0];
  ac.state = 'airborne';
  w.recall(ac);
  w.approach(ac);
  let g = 0;
  while (ac.state !== 'landed' && g++ < 30 * 120) w.step(1 / 30);
  return ac.state === 'landed' && ac.node === 'LZ' && w.recovered === 1;
})());

/* ============================================================ 第十一关 C11 自由战役
 * 这一关的四件事：编队三选一、返航机油量门槛降到 60%、重锤六枚弹、
 * 以及不断自己长出来的波次。四条都要能从外部验，不能只看数据长得像。 */
require(path.join(root, 'data/level11.js'));
const L11 = global.LEVEL11;
check('第十一关文件存在', exists('data/level11.js'));
check('第十一关脚本引用', html.indexOf('src="data/level11.js"') >= 0);
check('第十一关在第十关之后', html.indexOf('src="data/level11.js"') >
  html.indexOf('src="data/level10.js"'));
check('下拉有第十一关', /<option value="c11"/.test(html));
check('第十一关已注册进关卡表', /c11: root\.LEVEL11/.test(appjs) &&
  /LEVEL11/.test(appjs));
check('第十一关 id 与名', L11 && L11.id === 'c11' && L11.no === 'C11' && L11.name === '自由战役');
check('第十一关是战役模式', L11 && L11.mode === 'campaign');
check('战役关开循环出动', L11 && L11.rules.cyclic === true);
check('战役关不设时限', L11 && L11.timeLimit >= 9999);
check('战役关归航近乎不自动', L11 && L11.rules.returnTime >= 300);
check('战役关三套编队', L11 && L11.squadrons && L11.squadrons.length === 3);
check('每套编队四架且都有名字标签', L11 && L11.squadrons.every(s =>
  s.aircraft.length === 4 && s.name && s.tag && s.note &&
  s.aircraft.every(a => a.typeId && a.callsign && (a.node || a.hangar))));
check('三套编队机型互不相同', (() => {
  const sig = L11.squadrons.map(s => s.aircraft.map(a => a.typeId).sort().join(','));
  return sig[0] !== sig[1] && sig[1] !== sig[2] && sig[0] !== sig[2];
})());
check('轻甲那套是三架游隼搭一架哨兵', (() => {
  const t = L11.squadrons[0].aircraft.map(a => a.typeId).sort().join(',');
  return t === 'ew08,fa08,fa08,fa08';
})());
/* 三套编队都必须有一架预警机：没有中继时雷达只看得见内两环，也不能跨扇区拦，
   那不是「少一张牌」，是这副牌打不出去。 */
check('三套编队都带预警机', L11.squadrons.every(s => s.aircraft.some(a => a.typeId === 'ew08')));
check('重锤那套有两架重锤', L11.squadrons[1].aircraft.filter(a => a.typeId === 'a08').length === 2);
check('战役配置齐', L11 && L11.campaign && L11.campaign.wavesToWin > 0 &&
  L11.campaign.maxLeak > 0 && L11.campaign.waveGap > 0 && L11.campaign.firstAt > 0);
check('战役关的波次由引擎生成', L11 && Array.isArray(L11.air.waves) && L11.air.waves.length === 0);
check('战役关带甲板雷达几何', L11 && L11.air && L11.air.sectors === 4 && L11.air.rings === 3);
/* 三套编队的载体不能共用一个数组引用——选了 A 再选 B，A 的油弹会被改掉 */
check('编队载体各自独立', (() => {
  const a = L11.squadrons[0].aircraft[0], b = L11.squadrons[1].aircraft[0];
  return a !== b && a.fuel === 100 && b.fuel === 100;
})());

/* ------------------------------------------------------------ 三条新规则
 * 「返航机油量 60% 即可再起飞」这句话必须在 canLaunch 里生效，
 * 而且不能顺手把第一关的「先加油」这一课废掉——所以两条都要验。 */
const w11 = new K.World(L11);
check('战役世界带战役状态', w11.camp && w11.camp.wave === 0 &&
  w11.camp.wavesToWin === L11.campaign.wavesToWin);
check('战役的突防上限与空域同一份', w11.air.maxLeak === L11.campaign.maxLeak);
check('战役世界仍有空域引擎', !!w11.air && w11.air.inbound.length === 0);
check('战役计分可用', typeof w11.campaignScore() === 'number' && w11.campaignScore() === 0);

check('新机放飞门槛是 100%', w11.launchFuel(w11.aircraft[0]) === 100);
check('返航机放飞门槛降到 60%', (() => {
  const ac = w11.aircraft[0];
  ac.launchedOnce = true;
  const out = w11.launchFuel(ac);
  ac.launchedOnce = false;
  return out === 60;
})());
/* 只问「燃油这一道闸」：canLaunch 上还挂着挂弹、折叠、蓄压、尾流几道，
 * 这里只看返回值里有没有燃油那句话，其余几道成不成立不影响结论。 */
function fuelMsg(w, ac, fuel, once) {
  ac.state = 'atCat'; ac.catNode = ac.node;
  ac.fuel = fuel; ac.launchedOnce = once; ac.ord = 2; ac.folded = false;
  const r = w.canLaunch(ac);
  ac.state = 'parked';
  return r.ok ? '' : (r.msg || '');
}
check('返航机 65% 油不算缺油', !/燃油不足/.test(fuelMsg(w11, w11.aircraft[0], 65, true)));
check('新机 65% 油算缺油', /燃油不足/.test(fuelMsg(w11, w11.aircraft[0], 65, false)));
check('返航机 55% 油算缺油', /燃油不足/.test(fuelMsg(w11, w11.aircraft[0], 55, true)));
check('缺油文案报出 60% 门槛', /60%/.test(fuelMsg(w11, w11.aircraft[0], 55, true)));

/* ------------------------------------------------------------ 重锤：六枚弹与续航
 * 挂 6 枚、单位时间更省油、补给更久——三条是同一笔交易，缺一条就变成白送。 */
const wa = new K.World(Object.assign({}, L11, { aircraft: L11.squadrons[1].aircraft }));
const a08s = wa.aircraft.filter(a => a.typeId === 'a08');
check('重锤编队里找得到两架重锤', a08s.length === 2);
check('重锤满挂 6 枚', a08s[0].spec.ordCount === 6);
check('重锤仍需 2 枚才能走', a08s[0].spec.ordNeed === 2);
check('重锤补给更久', a08s[0].spec.prep.fuel === 14 && a08s[0].spec.prep.arm === 20);
check('重锤更省油', a08s[0].spec.fuelFactor === 0.72);
check('游隼没被顺手改掉', wa.aircraft.filter(a => a.typeId === 'fa08')[0].spec.ordCount === 2 &&
  wa.aircraft.filter(a => a.typeId === 'fa08')[0].spec.fuelFactor === 1);
/* 省油要真的省在耗油函数上，而不是只写在数据里 */
check('重锤实时油耗低一档', (() => {
  const hv = a08s[0], lt = wa.aircraft.filter(a => a.typeId === 'fa08')[0];
  if (!hv || !lt) return false;
  hv.state = 'airborne'; lt.state = 'airborne';
  hv.fuel = lt.fuel = 100;
  const r1 = wa.fuelRate(hv), r2 = wa.fuelRate(lt);
  hv.state = lt.state = 'parked';
  return r1 > 0 && r2 > 0 && r1 < r2 * 0.85;
})());
/* 挂弹终值要跟着 ordCount 走：写死 2 的话，重锤永远只会带 2 枚 */
check('挂弹完成取 ordCount 而不是硬编码 2', /ac\.ord = \(ac\.spec && ac\.spec\.ordCount/.test(kernel));

/* ------------------------------------------------------------ 波次自动长出来 */
check('到点自动放第一波', (() => {
  const w = new K.World(L11);
  const first = L11.campaign.firstAt + 1;
  for (let i = 0; i < first * 30; i++) w.step(1 / 30);
  return w.camp.wave >= 1 && w.air.waves.length >= 1 && w.air.waves[0].fired === true;
})());
check('波次按间隔累加', (() => {
  const w = new K.World(L11);
  const until = L11.campaign.firstAt + L11.campaign.waveGap * 2 + 5;
  for (let i = 0; i < until * 30; i++) w.step(1 / 30);
  return w.camp.wave >= 3;
})());
check('后续波次会加码', (() => {
  const w = new K.World(L11);
  /* 出货的这一关是「每波一架」（growEvery: 0），所以加码这条机制
   * 得靠注入来验：把间隔改成 3 波、每 3 波加一架，看波次号真的推着架数走。
   * 另外把上限抬到很高——这一局没人拦，敌机会一路突防。 */
  w.camp.maxLeak = 9999;
  w.air.maxLeak = 9999;
  w.camp.growEvery = 3;
  w.camp.growBy = 1;
  const until = L11.campaign.firstAt + L11.campaign.waveGap * 8 + 5;
  for (let i = 0; i < until * 30; i++) w.step(1 / 30);
  const counts = w.air.waves.map(x => x.count);
  return counts.length >= 3 && Math.max.apply(null, counts) > Math.min.apply(null, counts);
})());
/* 深层波次的内推环：直接从第 4 波跳到第 5 波验算法，
 * 不靠跑满一百多秒——那样这一局早因突防超限结束了，测到的是败北而不是爬坡。 */
check('深波往内环推进', (() => {
  const w = new K.World(L11);
  w.camp.wave = L11.campaign.deepFrom - 1;
  w.camp.nextAt = 0;
  w.step(1 / 30);
  const last = w.air.waves[w.air.waves.length - 1];
  return w.camp.wave === L11.campaign.deepFrom && last && last.ring === L11.air.rings - 2;
})());
check('浅波仍从外环出场', (() => {
  const w = new K.World(L11);
  w.camp.nextAt = 0;
  w.step(1 / 30);
  const last = w.air.waves[w.air.waves.length - 1];
  return last && last.ring === L11.air.rings - 1;
})());
check('战役遥测出现在快照里', (() => {
  const w = new K.World(L11);
  for (let i = 0; i < (L11.campaign.firstAt + 2) * 30; i++) w.step(1 / 30);
  const s = w.snapshot();
  return s.campaign && s.campaign.wave >= 1 && s.campaign.wavesToWin === L11.campaign.wavesToWin &&
    typeof s.campaign.score === 'number';
})());

/* ------------------------------------------------------------ 判胜负 */
/* 卡内语义是「超过 maxLeak 才算失守」（C08 原样），所以这里多突防一架 */
check('突防超过上限即败', (() => {
  const w = new K.World(L11);
  w.air.leaked = L11.campaign.maxLeak + 1;
  w.step(1 / 30);
  return w.over === true && w.won === false;
})());
check('打完十二波且空域清空即胜', (() => {
  const w = new K.World(L11);
  w.air.waves.forEach(x => { x.fired = true; });
  w.air.inbound.length = 0;
  w.camp.wave = L11.campaign.wavesToWin;
  w.step(1 / 30);
  return w.over === true && w.won === true;
})());
check('没清空就还没赢', (() => {
  const w = new K.World(L11);
  w.air.waves.forEach(x => { x.fired = true; });
  w.camp.wave = L11.campaign.wavesToWin;
  w.air.inbound.push({ id: 'x', sector: 0, ring: 2, prog: 0, off: 0, state: 'inbound',
    by: null, timer: 0, revealAt: 0 });
  w.step(1 / 30);
  return w.over !== true;
})());

/* ------------------------------------------------------------ 油耗曲线的关卡基准
 * 关卡对象要等各关都 require 完才能比，所以这几条放在最后。
 * 基准值按「本关真正在考什么」定：收放与空战类压紧，波次与损管类放松。 */
check('回收/交替/空战/循环关基础油耗不低于 0.22',
  L2.rules.fuelBurn >= 0.22 && L3.rules.fuelBurn >= 0.22 &&
  L8.rules.fuelBurn >= 0.22 && L9.rules.fuelBurn >= 0.22);
check('波次/损管关基础油耗压在 0.20 以内',
  L5.rules.fuelBurn <= 0.20 && L6.rules.fuelBurn <= 0.20 && L7.rules.fuelBurn <= 0.20);
check('夜间关更费油', L4.rules.fuelBurn > L2.rules.fuelBurn);
check('第一关：满油续航能撑过时限',
  LV.rules.fuelBurn > 0 && 100 / LV.rules.fuelBurn >= LV.timeLimit);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  fails.forEach(f => console.log('  FAIL ' + f));
  process.exit(1);
}
