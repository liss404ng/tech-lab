/* CV-08 飞行甲板 · 迷你 DOM 交互自检
 * 用法：node tools/domtest.cjs
 */
const path = require('path');
const H = require('./dom-harness.cjs');

const root = path.resolve(__dirname, '..');
const page = H.makePage(path.join(root, 'index.html'));
const files = ['js/canvas-kit.js', 'js/sim-core.js', 'data/types.js', 'data/level1.js', 'data/level2.js',
  'data/level3.js', 'data/level4.js', 'data/level5.js', 'data/level6.js', 'data/level7.js',
  'data/level8.js', 'data/level9.js', 'data/level10.js', 'data/level11.js', 'js/carrier.js', 'js/app.js'];
for (const f of files) H.loadInto(page, f, path.join(root, f));

globalThis.window = page.win;
globalThis.document = page.doc;

const doc = page.doc;
const $ = id => doc.getElementById(id);
const APP = page.win.CARRIERAPP;

let pass = 0, fail = 0;
const fails = [];
function ck(name, cond, detail) {
  if (cond) { pass++; return true; }
  fail++; fails.push(name + (detail ? ' :: ' + detail : ''));
  return false;
}
function step(sec) {
  const n = Math.round(sec * 30);
  for (let i = 0; i < n; i++) APP.G.world.step(1 / 30);
  APP.sync();
}
function waitFor(ac, state, maxSec) {
  const n = Math.round((maxSec || 80) * 30);
  let i = 0;
  for (; i < n; i++) {
    if (ac.state === state) break;
    APP.G.world.step(1 / 30);
  }
  APP.sync();
  return ac.state === state ? i : -1;
}
function clickCanvas(wx, wz) {
  const cam = APP.G.cam;
  const ev = {
    clientX: cam.sx(wx), clientY: cam.sz(wz),
    target: $('scene'), preventDefault() {}
  };
  $('scene').fire('click', ev);
}

/* ------------------------------------------------------------ 加载 */
ck('加载无错误', !page._loadError || page._loadError.length === 0,
  page._loadError && page._loadError.join(' | '));
ck('应用存在', !!APP);
ck('四架飞机', APP.G.world.aircraft.length === 4);
ck('初始暂停', APP.state.running === false);
ck('初始时钟', $('mission-clock').textContent === 'T+00:00');
ck('初始遥测', $('tel-launched').textContent === '0 / 4');
ck('初始可出动 1 架', $('tel-ready').textContent === '1');
ck('初始甲板/机库', $('tel-deck').textContent === '3 / 1');
ck('初始无报警', $('alarm-count').textContent === '0');
ck('遮罩初始隐藏', $('overlay').hidden === true);
ck('帮助初始隐藏', $('help').hidden === true);

/* ------------------------------------------------------------ 版本号
 * 版本号只有一个来源（js/app.js 的 VERSION），顶栏角标、帮助脚注、
 * 页面标题三处都得显示同一个数——三处各写一份是最容易写歪的地方。 */
ck('测试出口带版本', APP.version === '1.1', String(APP.version));
ck('顶栏角标显示 v1.1', $('brand-ver').textContent === 'v1.1', $('brand-ver').textContent);
ck('帮助脚注显示 v1.1', $('help-ver').textContent.indexOf('v1.1') >= 0, $('help-ver').textContent);
ck('帮助脚注带构建日期', $('help-ver').textContent.indexOf(APP.build) >= 0, $('help-ver').textContent);
ck('帮助脚注带关卡数', $('help-ver').textContent.indexOf('十一关') >= 0, $('help-ver').textContent);
ck('文档标题 = CV-08 飞行甲板 · 黎明出动 · v1.1',
  page.win.document.title === 'CV-08 飞行甲板 · 黎明出动 · v1.1', page.win.document.title);

/* ------------------------------------------------------------ 点选 */
clickCanvas(70, 52);
ck('点击命中 v1', APP.G.sel && APP.G.sel.id === 'v1');
ck('选中卡展开', $('sel-card').hidden === false);
ck('选中名为 游隼 01', $('sel-name').textContent === '游隼 01');
ck('选中油量 15%', $('sel-fuel').textContent === '15%');

/* 油耗读数副行：只在空中出现，甲板上必须是隐藏的 */
ck('甲板上不显示油耗副行', $('sel-fuel-sub').hidden === true);
ck('油条上有返航刻度', $('sel-fuel-tick').style.left === '35%');

/* ------------------------------------------------------------ 加油 */
$('act-fuel').fire('click');
ck('下令加油后滑行', APP.G.sel.state === 'taxi');
waitFor(APP.G.sel, 'ready', 40);
ck('到达并加满', APP.G.sel.fuel === 100 && APP.G.sel.state === 'ready');
ck('遥测待整备归零', $('tel-servicing').textContent === '0');
ck('步骤：加油完成', $('task-steps').children.some ?
  $('task-steps').children.some(li => li.getAttribute('data-step') === 'fuel' && li.classList.contains('done')) :
  false);

/* ------------------------------------------------------------ 挂弹 */
$('act-arm').fire('click');
waitFor(APP.G.sel, 'ready', 30);
ck('挂弹完成 2 枚', APP.G.sel.ord === 2 && APP.G.sel.state === 'ready');
ck('挂弹按钮可用时已整备', APP.G.sel.fuel === 100);

/* ------------------------------------------------------------ 弹射 */
$('act-cat1').fire('click');
waitFor(APP.G.sel, 'atCat', 50);
ck('到达 CAT1', APP.G.sel.state === 'atCat' && APP.G.sel.catNode === 'C1');
ck('放飞按钮可用', !$('act-launch').disabled);
$('act-launch').fire('click');
waitFor(APP.G.sel, 'airborne', 8);
ck('第一架升空', APP.G.sel.state === 'airborne');
ck('已放飞 1', $('tel-launched').textContent === '1 / 4');

/* ------------------------------------------------------------ 升降机 */
doc.fire('keydown', { key: '3', preventDefault() {} });
ck('键盘 3 选中 v3', APP.G.sel && APP.G.sel.id === 'v3');
ck('机库按钮可用', !$('act-elev').disabled);
$('act-elev').fire('click');
ck('升降机启动', APP.G.sel.state === 'elevating');
waitFor(APP.G.sel, 'parked', 22);
ck('v3 上到 E', APP.G.sel.state === 'parked' && APP.G.sel.node === 'E');
ck('机库归零', $('tel-deck').textContent === '3 / 0');
ck('步骤：升降机完成', $('task-steps').children.some ?
  $('task-steps').children.some(li => li.getAttribute('data-step') === 'elevator' && li.classList.contains('done')) :
  false);

/* ------------------------------------------------------------ 尾流中止 */
doc.fire('keydown', { key: '2', preventDefault() {} });
ck('键盘 2 选中 v2', APP.G.sel && APP.G.sel.id === 'v2');
APP.order('W');
waitFor(APP.G.sel, 'ready', 30);
ck('v2 挂弹完成', APP.G.sel.ord === 2);
APP.order('C2');
waitFor(APP.G.sel, 'atCat', 50);
ck('v2 到达 CAT2', APP.G.sel.state === 'atCat' && APP.G.sel.catNode === 'C2');
$('act-launch').fire('click');
ck('尾流阻塞：事故+1', APP.G.world.incidents === 1);
ck('尾流阻塞：仍停在弹射器', APP.G.sel.state === 'atCat');
ck('尾流阻塞：有报警', $('alarm-count').textContent === '1');
ck('尾流阻塞：日志提示', $('log-list').textContent.indexOf('清空尾流区') >= 0 ||
  $('alarm-list').textContent.indexOf('清空尾流区') >= 0);

/* 挪走 P4 的 v4 */
doc.fire('keydown', { key: '4', preventDefault() {} });
ck('键盘 4 选中 v4', APP.G.sel && APP.G.sel.id === 'v4');
APP.order('P3');
waitFor(APP.G.sel, 'parked', 30);
ck('v4 挪到 P3', APP.G.sel.node === 'P3' && APP.G.sel.state === 'parked');
doc.fire('keydown', { key: '2', preventDefault() {} });
$('act-launch').fire('click');
waitFor(APP.G.world.aircraftById('v2'), 'airborne', 8);
ck('清空后 v2 升空', APP.G.world.aircraftById('v2').state === 'airborne');
ck('已放飞 2 架', $('tel-launched').textContent === '2 / 4');

/* ------------------------------------------------------------ 滑行中指令 */
doc.fire('keydown', { key: '4', preventDefault() {} });
APP.order('C1');
APP.order('F');
ck('滑行中拒绝改令', $('toast').textContent.indexOf('滑行中') >= 0 ||
  APP.G.world.aircraftById('v4').orderDest === 'C1');

/* ------------------------------------------------------------ 帮助 / 空格 */
$('btn-help').fire('click');
ck('帮助打开', $('help').hidden === false);
$('btn-help-close').fire('click');
ck('帮助关闭', $('help').hidden === true);
/* 空格 / 回车在弹窗开着时是「收到」，所以先把可能还挂着的弹窗收掉，
 * 否则这一按会被弹窗吃掉，测的就不是开始键了。 */
if (APP.G.dlgOpen) APP.dialogSkip();
doc.fire('keydown', { key: ' ', preventDefault() {} });
ck('空格开始', APP.state.running === true);
/* 开始会带出开场对话，同样先跳过再验暂停 */
if (APP.G.dlgOpen) APP.dialogSkip();
doc.fire('keydown', { key: ' ', preventDefault() {} });
ck('空格暂停', APP.state.running === false);

/* ------------------------------------------------------------ 重置 */
$('btn-reset').fire('click');
ck('重置时钟', $('mission-clock').textContent === 'T+00:00');
ck('重置 v1 回 P1', APP.G.world.aircraftById('v1').node === 'P1' &&
  APP.G.world.aircraftById('v1').fuel === 15);
ck('重置事故归零', APP.G.world.incidents === 0 && $('tel-incidents').textContent === '0');
ck('重置报警清空', $('alarm-count').textContent === '0');
ck('重置甲板数', $('tel-deck').textContent === '3 / 1');
ck('重置遮罩隐藏', $('overlay').hidden === true);

/* ------------------------------------------------------------ 结算 UI */
const W = APP.G.world;
W.launched = 4;
W.won = true;
W.over = true;
W.endTime = 226;
W.incidents = 0;
APP.finish();
ck('结算遮罩显示', $('overlay').hidden === false);
ck('结算标题', $('ov-title').textContent === '任务完成');
ck('三星', $('ov-stars').textContent === '●●●');
ck('结算放飞数', $('ov-launched').textContent === '4 / 4');
ck('结算用时', $('ov-used').textContent === '03:46');
$('btn-close-ov').fire('click');
ck('关闭结算', $('overlay').hidden === true);

/* ------------------------------------------------------------ 舰桥通话 */
/* 剧情是「按任务时间逐条放」的，所以测法只有一种：把世界往前推，
 * 看屏上那句话有没有跟着换。只验 DOM 里存不存在，测不出「永远停在第一句」。
 * 第 0 秒那条是开场白，切关后立即就该在屏上，所以起点是 1 / 4 而不是 0 / 4。 */
APP.setLevel('c01');
ck('通话位可见', $('brief-drama').hidden === false);
ck('开场白已放', $('drama-count').textContent === '1 / 4' &&
  $('drama-line').textContent.indexOf('天刚亮') >= 0);
ck('开场说话人', $('drama-who').textContent === '塔台');
step(20);
ck('第 14 秒那条跟上', $('drama-line').textContent.indexOf('一号位') >= 0);
ck('通话计数 2 / 4', $('drama-count').textContent === '2 / 4');
ck('说话人跟着换', $('drama-who').textContent === '舰桥');
step(80);
ck('第 95 秒那条跟上', $('drama-line').textContent.indexOf('海面很静') >= 0);
ck('通话计数 3 / 4', $('drama-count').textContent === '3 / 4');
ck('通话带高亮类', $('drama-line').className.indexOf('hit') >= 0);
/* 换关要重来，否则上一关的台词会跟着下一关跑 */
APP.setLevel('c01');
ck('换关重置通话', $('drama-count').textContent === '1 / 4' &&
  $('drama-line').textContent.indexOf('天刚亮') >= 0);

/* ------------------------------------------------------------ 通话弹窗 */
/* 弹窗不是「又一种日志」：它要停住时间、要人点一下、还要能一次跳过本关剩下的。
 * 三条都得测，否则很容易做成一个盖在甲板图上、点掉就忘的装饰。 */
APP.setLevel('c01');
ck('开局不弹窗', $('dlg-overlay').hidden === true && APP.G.dlgOpen !== true);
APP.toggleRun();
ck('开始即弹开场', $('dlg-overlay').hidden === false && APP.G.dlgOpen === true);
ck('弹窗说话人', $('dlg-who').textContent === '塔台');
ck('弹窗台词', $('dlg-line').textContent.indexOf('天刚亮') >= 0);
APP.dialogNext();
ck('收到后接第二条', $('dlg-overlay').hidden === false &&
  $('dlg-line').textContent.indexOf('一号位') >= 0);
APP.dialogNext();
ck('读完即收', $('dlg-overlay').hidden === true && APP.G.dlgOpen === false);
/* 标了 pop 的那条到点会自动弹出来（C01 是第 14 秒那条，上面已经读过；
 * 这里换 C03 第 70 秒那条验「中途打断」）。 */
APP.setLevel('c03');
APP.toggleRun();
APP.dialogNext();
ck('C03 开场读完', $('dlg-overlay').hidden === true);
step(75);
ck('中途剧情弹窗', $('dlg-overlay').hidden === false && APP.G.dlgOpen === true);
ck('弹窗计数', /^\d+ \/ 4$/.test($('dlg-n').textContent));
APP.dialogSkip();
ck('跳过关掉弹窗', $('dlg-overlay').hidden === true && APP.G.dlgOpen === false);
ck('跳过之后不再弹', APP.G.dlgMuted === true);
step(60);
ck('跳过后仍有播报', $('drama-line').textContent.length > 0);
APP.setLevel('c03');
ck('换关重新允许弹窗', APP.G.dlgMuted === false && $('dlg-overlay').hidden === true);

/* ------------------------------------------------------------ 第二关：回收窗口 */
doc.fire('keydown', { key: 'Escape', preventDefault() {} });
APP.setLevel('c02');
ck('切换到第二关', APP.G.level.id === 'c02' && APP.G.level.mode === 'recover');
ck('第二关时钟归零', $('mission-clock').textContent === 'T+00:00');
ck('第二关标题', $('task-title').textContent === '回收窗口');
ck('遥测标题改为回收', $('tel-title').textContent === '回收遥测');
ck('已回收标签', $('tel-launched-k').textContent === '已回收');
ck('空中待回收标签', $('tel-ready-k').textContent === '空中待回收');
ck('回收进度标题', $('instr-cap').textContent === '回收进度');
ck('回收数初始 0/4', $('tel-launched').textContent === '0 / 4');
ck('空中待回收 4 架', $('tel-ready').textContent === '4');
ck('拦阻索行显示', $('tel-wire-row').hidden === false);
ck('拦阻索初始就绪', $('tel-wire').textContent === '就绪');
ck('回收图例显示', $('strip-recover').hidden === false);
ck('六架飞机', APP.G.world.aircraft.length === 6);
ck('六个步骤', $('task-steps').children.length === 6);

/* 键盘 5 / 6 也能选到占位机 */
doc.fire('keydown', { key: '5', preventDefault() {} });
ck('键盘 5 选中游隼 05', APP.G.sel && APP.G.sel.id === 'v5');
doc.fire('keydown', { key: '6', preventDefault() {} });
ck('键盘 6 选中游隼 06', APP.G.sel && APP.G.sel.id === 'v6');

/* 选中空中的飞机：显示进场按钮 */
APP.select(APP.G.world.aircraftById('v1'));
ck('空中飞机标签', $('sel-tag').textContent === '空中');
ck('进场按钮可见', $('act-approach').hidden === false);
ck('复飞按钮可见', $('act-waveoff').hidden === false);
ck('出动按钮隐藏（弹射位 1）', $('act-cat1').hidden === true);

/* 空中选中卡的油耗读数：副行出来且写着速率与剩余秒数 */
ck('空中显示油耗副行', $('sel-fuel-sub').hidden === false);
ck('油耗副行写着百分比速率', /\d+\.\d+%\/s/.test($('sel-fuel-sub').textContent));
ck('油耗副行写着剩余秒数', /还能撑/.test($('sel-fuel-sub').textContent));

/* 着舰区被占：进场被拒 */
$('act-approach').fire('click');
ck('着舰区被占时进场被拒', APP.G.world.aircraftById('v1').state === 'holding');

/* 挪开两架占位机 */
APP.select(APP.G.world.aircraftById('v5'));
APP.order('PB1');
APP.select(APP.G.world.aircraftById('v6'));
APP.order('PB2');
ck('占位机开始滑行', APP.G.world.aircraftById('v5').state === 'taxi');
for (let i = 0; i < 1600; i++) APP.G.world.step(0.05);
APP.sync();
ck('着舰区已清空', APP.G.world.landingBlockedBy(null) === null);
ck('步骤：挪开占位机完成', (function () {
  return Array.prototype.some.call($('task-steps').children, li =>
    li.getAttribute('data-step') === 'move' && li.classList.contains('done'));
})());
ck('步骤：清空着舰区完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'clear' && li.classList.contains('done')));

/* 允许一架进场 */
APP.select(APP.G.world.aircraftById('v1'));
$('act-approach').fire('click');
ck('获准进场', APP.G.world.aircraftById('v1').state === 'approach');
for (let i = 0; i < 800; i++) APP.G.world.step(0.05);
APP.sync();
ck('拦阻成功 1 架', APP.G.world.recovered === 1);
ck('回收遥测 1 / 4', $('tel-launched').textContent === '1 / 4');
ck('步骤：允许进场完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'approach' && li.classList.contains('done')));
ck('拦阻索需重设', $('tel-wire').textContent !== '就绪');
ck('重设按钮可用', $('act-wire').hidden === false && $('act-wire').getAttribute('disabled') === null);

/* 重设拦阻索 */
$('act-wire').fire('click');
ck('重设中显示秒数', $('tel-wire').textContent.indexOf('重设') >= 0);
ck('重设期间进场被拒', (function () {
  const r = APP.G.world.canApproach(APP.G.world.aircraftById('v2'));
  return r.ok === false && r.msg.indexOf('拦阻索') >= 0;
})());
for (let i = 0; i < 200; i++) APP.G.world.step(0.05);
APP.sync();
ck('8 秒后拦阻索就绪', $('tel-wire').textContent === '就绪');

/* 把已回收的飞机滑走 */
const landed1 = APP.G.world.aircraftById('v1');
ck('已回收标签', (function () {
  APP.select(landed1);
  return $('sel-tag').textContent === '已回收';
})());
APP.order('P3');
for (let i = 0; i < 1400; i++) APP.G.world.step(0.05);
APP.sync();
ck('已回收飞机滑离着舰区', APP.G.world.landingBlockedBy(null) === null);
ck('滑离后步骤完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'vacate' && li.classList.contains('done')));

/* 复飞 */
APP.select(APP.G.world.aircraftById('v2'));
const fuelBefore = APP.G.world.aircraftById('v2').fuel;
$('act-waveoff').fire('click');
ck('复飞扣油', APP.G.world.aircraftById('v2').fuel === fuelBefore - 6);
ck('复飞计事故', APP.G.world.incidents >= 1);

/* 回收结算 */
const W2 = APP.G.world;
W2.recovered = 4;
W2.won = true;
W2.over = true;
W2.endTime = 150;
W2.incidents = 0;
APP.finish();
ck('回收结算标题', $('ov-title').textContent === '任务完成');
ck('回收结算三星', $('ov-stars').textContent === '●●●');
ck('回收结算表头', $('ov-launched-k').textContent === '回收');
ck('回收结算数值', $('ov-launched').textContent === '4 / 4');
$('btn-close-ov').fire('click');

/* 回收超时文案 */
const W3 = APP.G.world;
W3.reset();
W3.over = true;
W3.won = false;
W3.endTime = 300;
W3.recovered = 2;
APP.finish();
ck('回收失败文案', $('ov-desc').textContent.indexOf('只回收了 2 架') >= 0);
$('btn-close-ov').fire('click');

/* ------------------------------------------------------------ 第三关：交替甲板 */
doc.fire('keydown', { key: 'Escape', preventDefault() {} });
APP.setLevel('c03');
ck('切换到第三关', APP.G.level.id === 'c03' && APP.G.level.mode === 'mixed');
ck('第三关时钟归零', $('mission-clock').textContent === 'T+00:00');
ck('第三关标题', $('task-title').textContent === '交替甲板');
ck('放收遥测标题', $('tel-title').textContent === '放收遥测');
ck('已放飞标签', $('tel-launched-k').textContent === '已放飞');
ck('已回收标签', $('tel-ready-k').textContent === '已回收');
ck('放收进度标题', $('instr-cap').textContent === '放收进度');
ck('放飞数初始 0/3', $('tel-launched').textContent === '0 / 3');
ck('回收数初始 0/3', $('tel-ready').textContent === '0 / 3');
ck('拦阻索行显示', $('tel-wire-row').hidden === false);
ck('回收图例显示', $('strip-recover').hidden === false);
ck('六架飞机', APP.G.world.aircraft.length === 6);
ck('六个步骤', $('task-steps').children.length === 6);
ck('空中三架', APP.G.world.aircraft.filter(a => a.state === 'holding').length === 3);
ck('停用弹射器只剩 C3', APP.G.world.catsOnline().length === 1);

/* 停用的弹射位按钮应当禁用 */
APP.select(APP.G.world.aircraftById('v2'));
ck('弹射位 1 按钮禁用', $('act-cat1').getAttribute('disabled') !== null);
ck('弹射位 2 按钮禁用', $('act-cat2').getAttribute('disabled') !== null);
ck('弹射位 3 按钮可用', $('act-cat3').getAttribute('disabled') === null);
ck('甲板上也显示重设拦阻索', $('act-wire').hidden === false);

/* 点停用的弹射位：不改状态 */
$('act-cat1').fire('click');
ck('停用弹射位下令无效', APP.G.world.aircraftById('v2').state !== 'taxi');

/* 让甲板那架去加油 */
APP.order('F');
ck('甲板飞机开始滑行', APP.G.world.aircraftById('v2').state === 'taxi');
ck('到达加油位', waitFor(APP.G.world.aircraftById('v2'), 'ready', 60) >= 0);

/* 甲板本来就空：这时候空中飞机是可以进场的 —— 题眼在下一步 */
ck('甲板空时允许进场', APP.G.world.canApproach(APP.G.world.aircraftById('v4')).ok === true);

/* 把那架推到压着舰带的弹射位 3 上 */
const v2 = APP.G.world.aircraftById('v2');
v2.fuel = 100;
v2.ord = 2;
v2.state = 'ready';
APP.order('C3');
APP.toggleRun();
/* 开始会带出开场通话，横幅这时写的是「舰桥通话」；本段验的是压带提示，先把弹窗收掉 */
if (APP.G.dlgOpen) APP.dialogSkip();
ck('已就位弹射位 3', waitFor(v2, 'atCat', 70) >= 0);
APP.sync();
ck('遥测记下压着舰带', APP.G.world.snapshot().catOnDeck !== null);
ck('压带横幅提示先弹走', $('tel-banner-text').textContent.indexOf('弹射位 3') >= 0);
ck('着舰带仍被占', APP.G.world.landingBlockedBy(null) !== null);

/* 这就是题眼：弹射位一占，空中飞机进不来 */
APP.select(APP.G.world.aircraftById('v4'));
ck('空中标签', $('sel-tag').textContent === '空中');
$('act-approach').fire('click');
ck('压着舰带时进场被拒', APP.G.world.aircraftById('v4').state === 'holding');

/* 弹走它 */
APP.select(v2);
$('act-launch').fire('click');
ck('弹射开始', v2.state === 'launching');
ck('弹射完成升空', waitFor(v2, 'airborne', 20) >= 0);
APP.sync();
ck('已升空一架', APP.G.world.launched === 1);
ck('放飞遥测 1 / 3', $('tel-launched').textContent === '1 / 3');
ck('步骤：放飞第一架完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'launch1' && li.classList.contains('done')));

/* 重复弹射被拒 */
ck('不能重复弹射', APP.G.world.canLaunch(v2).ok === false);

/* 弹射位空出来后，清空着舰带就能进场 */
APP.sync();
ck('弹射位 3 已空', APP.G.world.snapshot().catOnDeck === null);
ck('着舰带已腾空', APP.G.world.landingBlockedBy(null) === null);

const v4 = APP.G.world.aircraftById('v4');
APP.select(v4);
$('act-approach').fire('click');
ck('获准进场', v4.state === 'approach');
ck('拦阻完成', waitFor(v4, 'landed', 40) >= 0);
APP.sync();
ck('拦阻成功一架', APP.G.world.recovered === 1);
ck('回收遥测 1 / 3', $('tel-ready').textContent === '1 / 3');
ck('步骤：回收第一架完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'recover1' && li.classList.contains('done')));
ck('拦阻索待重设', $('tel-wire').textContent !== '就绪');

/* 拖动已回收的飞机离开着舰带，再重设拦阻索 */
APP.select(v4);
APP.order('P3');
ck('已回收飞机滑离', waitFor(v4, 'parked', 60) >= 0 &&
  APP.G.world.landingBlockedBy(null) === null);
ck('步骤：拖离跑道完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'vacate' && li.classList.contains('done')));

APP.select(v4);
$('act-wire').fire('click');
ck('重设中', APP.G.world.wireReady === false && APP.G.world.wireTimer > 0);
ck('步骤：重设拦阻索完成', Array.prototype.some.call($('task-steps').children, li =>
  li.getAttribute('data-step') === 'wire' && li.classList.contains('done')));

/* 放收结算 */
const W4 = APP.G.world;
W4.launched = 3;
W4.recovered = 3;
W4.won = true;
W4.over = true;
W4.endTime = 140;
W4.incidents = 0;
APP.finish();
ck('放收结算标题', $('ov-title').textContent === '任务完成');
ck('放收结算三星', $('ov-stars').textContent === '●●●');
ck('放收结算表头', $('ov-launched-k').textContent === '放飞 / 回收');
ck('放收结算数值', $('ov-launched').textContent.indexOf('3 / 3') >= 0 &&
  $('ov-launched').textContent.indexOf('3 / 3') !== -1);
$('btn-close-ov').fire('click');

/* 星级要落在 160 s 时限之内：压着时限完成只能两星，满星必须留出余量 */
const W3b = APP.G.world;
W3b.over = true;
W3b.won = true;
W3b.endTime = 155;
W3b.incidents = 0;
APP.finish();
ck('压着时限两星', $('ov-stars').textContent === '●●○');
$('btn-close-ov').fire('click');
W3b.endTime = 140;
W3b.incidents = 1;
APP.finish();
ck('有事故不给满星', $('ov-stars').textContent === '●●○');
$('btn-close-ov').fire('click');

/* 交替关失败文案 */
const W5 = APP.G.world;
W5.reset();
W5.over = true;
W5.won = false;
W5.endTime = 160;
W5.launched = 3;
W5.recovered = 2;
APP.finish();
ck('交替失败文案提到回收', $('ov-desc').textContent.indexOf('回收') >= 0);
$('btn-close-ov').fire('click');

/* ------------------------------------------------------------ 第四关：夜间回收 */
APP.setLevel('c04');
const WN4 = APP.G.world;
APP.state.running = true;
ck('切换到第四关', APP.G.level.id === 'c04' && APP.G.level.night === true);
ck('夜间标题', $('task-title').textContent === '夜间回收');
ck('夜间视图标签', $('view-label').textContent.indexOf('夜间回收') >= 0);
ck('四架在空中待回收', $('tel-ready').textContent === '4');
ck('回收进度 0 / 4', $('tel-launched').textContent === '0 / 4');
ck('灯光条显示', $('light-bar').hidden === false);
ck('灯光状态提示不全', $('light-state').textContent.indexOf('助降灯') >= 0);
ck('灯光状态标为不足', $('light-state').classList.contains('warn'));
ck('助降灯按钮未亮', !$('btn-optics').classList.contains('on'));
ck('照明默认亮档', $('btn-deck-full').classList.contains('on'));
ck('七条步骤', $('task-steps').children.length === 7);
ck('步骤含灯光一项', !!$('task-steps').querySelector('[data-step="lights"]'));

/* 点助降灯 */
$('btn-optics').fire('click');
ck('助降灯打开', WN4.lights.optics === true);
ck('助降灯按钮点亮', $('btn-optics').classList.contains('on'));
ck('照明过亮仍拦', $('light-state').textContent.indexOf('过亮') >= 0);

/* 调照明到暗 */
$('btn-deck-dim').fire('click');
ck('照明调到暗', WN4.lights.deck === 'dim');
ck('灯光条件满足', $('light-state').textContent === '可进场');
ck('灯光步已完成', $('task-steps').querySelector('[data-step="lights"]').classList.contains('done'));

/* 照明调回全关 → 又拦 */
$('btn-deck-off').fire('click');
ck('照明全关又拦', $('light-state').textContent.indexOf('全关') >= 0);
$('btn-deck-dim').fire('click');
ck('再调回暗恢复', $('light-state').textContent === '可进场');

/* 灯不对时不能进场 */
$('btn-optics').fire('click');
ck('关掉助降灯', WN4.lights.optics === false);
const hold4 = WN4.aircraft.filter(a => a.state === 'holding').sort((a, b) => a.fuel - b.fuel)[0];
APP.select(hold4);
$('act-approach').fire('click');
ck('灯不对时进场被拒', hold4.state === 'holding');
ck('灯不对时报警文案', $('tel-banner-text').textContent.indexOf('助降灯') >= 0);
$('btn-optics').fire('click');
ck('重新打开助降灯', WN4.lights.optics === true);

/* 把占着舰带的两架挪走 */
const mv5 = WN4.aircraftById('v5'), mv6 = WN4.aircraftById('v6');
APP.select(mv5);
APP.order('PB1');
waitFor(mv5, 'parked', 60);
APP.select(mv6);
APP.order('PB2');
waitFor(mv6, 'parked', 60);
ck('清空着舰带', WN4.landingBlockedBy(null) === null);

/* 灯光对了才能进场 */
APP.select(hold4);
$('act-approach').fire('click');
ck('灯光合格允许进场', hold4.state === 'approach');
ck('进场后横幅提示进近', $('tel-banner-text').textContent.indexOf('进近') >= 0);

/* 进近中关灯 → 复飞 */
const incB = WN4.incidents;
$('btn-deck-off').fire('click');
APP.pump();
ck('进近中关灯触发复飞', hold4.state === 'holding' && WN4.incidents === incB + 1);
ck('复飞有报警', $('alarm-list').children.length > 0);
ck('复飞写入日志', $('log-list').textContent.indexOf('复飞') >= 0);

/* 调回灯并完成一次回收 */
$('btn-deck-dim').fire('click');
APP.state.running = true;
APP.select(hold4);
$('act-approach').fire('click');
ck('复飞后可再次进场', hold4.state === 'approach');
waitFor(hold4, 'landed', 40);
ck('夜间成功回收一架', hold4.state === 'landed' && WN4.recovered === 1);
ck('回收后进度 1 / 4', $('tel-launched').textContent === '1 / 4');
ck('拦阻索待重设', $('tel-wire').textContent.indexOf('待重设') >= 0);
APP.select(hold4);
$('act-wire').fire('click');
ck('点重设拦阻索生效', WN4.wireTimer > 0 && WN4.wireReady === false);

/* 夜间关星级：时限 300 s，盯灯打法实测 137 s，200 s 内零事故满星 */
WN4.won = true; WN4.over = true; WN4.recovered = 4;
WN4.endTime = 190; WN4.incidents = 0;
APP.finish();
ck('夜间关三星', $('ov-stars').textContent === '●●●');
$('btn-close-ov').fire('click');
WN4.endTime = 230; WN4.incidents = 1;
APP.finish();
ck('夜间关两星', $('ov-stars').textContent === '●●○');
$('btn-close-ov').fire('click');

/* 夜间关重置：reset() 会重建 world，之后必须重新取引用 */
APP.reset();
const WN4r = APP.G.world;
ck('夜间关重置灯光回错态', WN4r.lights.optics === false && WN4r.lights.deck === 'full');
ck('夜间关重置故障计数', WN4r.faultCount === 0 && WN4r.faults.every(f => f.fired === false));
ck('夜间关重置回收数', WN4r.recovered === 0 && WN4r.airborneCount() === 4);

/* ------------------------------------------------------------ 第五关：重载波次 */
APP.setLevel('c05');
const WC = APP.G.world;
APP.state.running = true;
APP.sync();
ck('切换到第五关', APP.G.level.id === 'c05' && APP.G.level.mode === 'wave');
ck('波次标题', $('task-title').textContent === '重载波次');
ck('波次视图标签', $('view-label').textContent.indexOf('波次出动') >= 0);
ck('波次遥测标题', $('tel-title').textContent === '波次遥测');
ck('本波进度标签', $('tel-ready-k').textContent === '本波进度');
ck('已放飞 0 / 4', $('tel-launched').textContent === '0 / 4');
ck('本波进度 0 / 2', $('tel-ready').textContent.indexOf('0 / 2') === 0);
ck('甲板 4 机库 0', $('tel-deck').textContent === '4 / 0');
ck('波次条显示', $('wave-bar').hidden === false);
ck('第五关灯光条隐藏', $('light-bar').hidden === true);
/* 没选中飞机时整块操作区都要收起来，否则一排灰按钮看着像已经选好了 */
ck('未选中时隐藏操作区', $('sel-ops').hidden === true && $('sel-empty').hidden === false);
ck('第 1 波开窗', $('wv-1').classList.contains('open'));
ck('第 1 波文案含倒计时', $('wv-1-txt').textContent.indexOf('还剩') >= 0);
ck('第 2 波等待', $('wv-2').classList.contains('wait'));
ck('第 2 波文案含开窗', $('wv-2-txt').textContent.indexOf('后开窗') >= 0);
ck('波次状态文案', $('wave-state').textContent === '第 1 波开窗中');
ck('图例整备位', $('strip-arm-txt').textContent === '整备 / 挂弹位');
ck('六条步骤', $('task-steps').children.length === 6);
ck('步骤含折翼', !!$('task-steps').querySelector('[data-step="fold"]'));
ck('步骤含展翼', !!$('task-steps').querySelector('[data-step="unfold"]'));

/* 预警机：不挂弹、走整备、只能上 1 号位 */
const we1 = WC.aircraftById('v3');
APP.select(we1);
APP.sync();
ck('选中哨兵 01', $('sel-name').textContent === '哨兵 01');
ck('选中后操作区出现', $('sel-ops').hidden === false);
ck('哨兵型号', $('sel-type').textContent === 'EW-08「哨兵」');
ck('哨兵初始折翼', we1.folded === true);
ck('选中卡显示设备', $('sel-ord-k').textContent === '设备');
ck('设备待自检', $('sel-ord-n').textContent === '待自检');
ck('按钮改叫整备', $('act-arm').textContent === '整备');
ck('折翼按钮可见', $('act-fold').hidden === false);
ck('折翼按钮文案展开', $('act-fold').textContent === '展开机翼');
ck('提示先展开机翼', $('sel-hint').textContent.indexOf('展开机翼') >= 0);
ck('预警机 1 号位可用', $('act-cat1').disabled === false);
ck('预警机 2 号位禁用', $('act-cat2').disabled === true);
ck('预警机 3 号位禁用', $('act-cat3').disabled === true);

/* 战斗机没有折翼按钮 */
APP.select(WC.aircraftById('v1'));
APP.sync();
ck('战斗机无折翼按钮', $('act-fold').hidden === true);
ck('战斗机显示挂弹', $('sel-ord-k').textContent === '挂弹');

/* 折翼闸门：展着翼不能滑行 */
APP.select(we1);
APP.sync();
$('act-fold').fire('click');
ck('展开机翼', we1.folded === false && $('act-fold').textContent === '折起机翼');
APP.order('F');
ck('展着翼滑行被拒', $('toast').textContent.indexOf('折起来') >= 0);
ck('被拒后仍在停机位', we1.state === 'parked');
$('act-fold').fire('click');
ck('折回机翼', we1.folded === true);
APP.order('F');
ck('折翼后可滑行', we1.state === 'taxi');
APP.fold();
ck('滑行中拒绝折翼', $('toast').textContent.indexOf('不能折翼') >= 0);

/* 波次记账：窗口内计入、机型不符算白放 */
APP.reset();
const WCw = APP.G.world;
const pw1 = WCw.aircraftById('v1');
pw1.state = 'atCat'; pw1.node = 'C1'; pw1.catNode = 'C1'; pw1.fuel = 100; pw1.ord = 2;
const lw1 = WCw.launch(pw1);
ck('窗口内放飞成功', lw1.ok === true);
ck('第 1 波计数 1 / 2', WCw.waves[0].got === 1);
ck('窗口内不算白放', WCw.wasted === 0);
ck('快照带本波进度', WCw.snapshot().wave.got === 1 && WCw.snapshot().wave.need === 2);

APP.reset();
const WCx = APP.G.world;
WCx.t = 20;
/* 预警机在 1 号位的滑流铺到 z 26..54，P5 那架正好在里面；先把它挪到 2 号位（z 56）再测波次记账 */
const mover = WCx.aircraftById('v4');
mover.node = 'C2'; mover.state = 'parked';
WCx.byId.P5.occ = null;
WCx.byId.C2.occ = 'v4';
const pw3 = WCx.aircraftById('v3');
pw3.folded = false; pw3.serviced = true; pw3.fuel = 100;
pw3.state = 'atCat'; pw3.node = 'C1'; pw3.catNode = 'C1';
const lw3 = WCx.launch(pw3);
ck('机型不符仍能起飞', lw3.ok === true);
ck('机型不符算白放', WCx.wasted === 1 && WCx.waves[0].got === 0);

/* 窗口关闭还没放够 → 立即判负 */
APP.reset();
const WCy = APP.G.world;
const py1 = WCy.aircraftById('v1');
py1.state = 'atCat'; py1.node = 'C1'; py1.catNode = 'C1'; py1.fuel = 100; py1.ord = 2;
WCy.launch(py1);
WCy.t = 125;
for (let i = 0; i < 40; i++) WCy.step(1 / 30);
ck('错过窗口计数', WCy.missed === 1);
ck('错过窗口判负', WCy.over === true && WCy.won === false);
ck('错过窗口写入日志', WCy.events.some(e => String(e.msg).indexOf('第 1 波') >= 0));

/* 最后一架弹射中不提前结算 */
APP.reset();
const WCz = APP.G.world;
WCz.waves[0].got = WCz.waves[0].need;
WCz.waves[1].got = WCz.waves[1].need;
WCz.t = 200;
const lz = WCz.aircraftById('v1');
lz.state = 'launching'; lz.catNode = 'C1'; lz.node = 'C1'; lz.timer = 2;
WCz.step(1 / 30);
ck('弹射中不提前结算', WCz.over === false);
lz.state = 'airborne';
WCz.step(1 / 30);
ck('离舰后才结算', WCz.over === true && WCz.won === true);

/* 波次星级：时限 420 s，正解 300 s；白放会掉到两星 */
WCz.endTime = 300; WCz.incidents = 0; WCz.wasted = 0; WCz.missed = 0;
APP.finish();
ck('波次三星', $('ov-stars').textContent === '●●●');
ck('波次结算标签', $('ov-launched-k').textContent === '按时放飞');
$('btn-close-ov').fire('click');
WCz.endTime = 350; WCz.wasted = 1;
APP.finish();
ck('有白放不给满星', $('ov-stars').textContent === '●●○');
$('btn-close-ov').fire('click');

/* ------------------------------------------------------------ 第六关：带伤作业 */
APP.setLevel('c06');
const W6 = APP.G.world;
APP.state.running = true;
APP.sync();
ck('切换到第六关', APP.G.level.id === 'c06');
ck('损管关标题', $('task-title').textContent === '带伤作业');
ck('损管关视图标签', $('view-label').textContent.indexOf('带伤作业') >= 0);
ck('损管遥测标题', $('tel-title').textContent === '损管遥测');
ck('已灭火标签', $('tel-ready-k').textContent === '已灭火');
ck('已灭火 0 / 5', $('tel-ready').textContent === '0 / 5');
ck('损管条显示', $('fire-bar').hidden === false);
ck('波次条在损管关隐藏', $('wave-bar').hidden === true);
ck('灯光条在损管关隐藏', $('light-bar').hidden === true);
ck('五条任务步骤', $('task-steps').children.length === 5);
ck('步骤含扑火', !!$('task-steps').querySelector('[data-step="fire"]'));
ck('步骤含双队', !!$('task-steps').querySelector('[data-step="both"]'));
ck('步骤含带火整备', !!$('task-steps').querySelector('[data-step="anyway"]'));
ck('损管条状态文案', $('fire-state').textContent.indexOf('待命队 2') >= 0);
ck('初始五处未起火', $('btn-fire-1').textContent.indexOf('正常') >= 0);

/* 火按时烧起来，五个按钮全部转成「起火」 */
step(62);
ck('点火后五处起火', W6.activeFires().length === 5);
ck('损管条显示起火', $('btn-fire-1').textContent.indexOf('起火') >= 0 &&
  $('btn-fire-5').textContent.indexOf('起火') >= 0);
ck('待命队归零前仍写待命', $('fire-state').textContent.indexOf('火 5') >= 0);
ck('可用弹射位减少', $('fire-state').textContent.indexOf('可用弹射位') >= 0);

/* 点火点派队：一次点击要能落在一支队伍上 */
const f1 = W6.activeFires()[0];
$('btn-fire-1').fire('click');
APP.pump();
APP.sync();
ck('点按钮派出队伍', W6.busyTeams === 1);
ck('队伍前往文案', $('btn-fire-1').textContent.indexOf('前往') >= 0 ||
  $('btn-fire-1').textContent.indexOf('灭火') >= 0);
ck('待命队减少', $('fire-state').textContent.indexOf('待命队 1') >= 0);

/* 第二支队伍 */
$('btn-fire-2').fire('click');
APP.pump();
APP.sync();
ck('两支队伍都出动', W6.busyTeams === 2);
ck('两支队伍同时在位里程碑', W6.stats.bothTeams === true && !!$('task-steps').querySelector('[data-step="both"].done'));

/* 再点一次撤回 */
$('btn-fire-2').fire('click');
APP.pump();
APP.sync();
ck('再点一下撤回队伍', W6.busyTeams === 1);
ck('撤回到待命队 1', $('fire-state').textContent.indexOf('待命队 1') >= 0);

/* 消防通道真的封路：选一架去被封的站位要被拦住 */
const v3 = W6.aircraftById('v3');
W6.byId.A0.blocked = true;
APP.select(v3);
APP.sync();
const before = v3.state;
APP.order('F');
APP.pump();
ck('封路时下令被拒', v3.state === before);
ck('封路时给出提示', $('toast').textContent.indexOf('火') >= 0 || $('toast').textContent.indexOf('封') >= 0);
W6.byId.A0.blocked = false;

/* 结算：只救两处也能放完四架 —— 用内核直接推进，界面只验最终文案 */
W6.reset();
W6.launched = 4;
W6.endTime = 222.6;
W6.firesOut = 2;
W6.t = 222.6;
W6.over = true;
W6.won = true;
APP.finish();
ck('损管结算标题', $('ov-title').textContent.indexOf('完成') >= 0);
ck('损管三星', $('ov-stars').textContent === '●●●');
ck('结算含灭火数', $('ov-launched').textContent.indexOf('灭火 2 / 5') >= 0);
$('btn-close-ov').fire('click');
W6.endTime = 250; W6.incidents = 1;
APP.finish();
ck('损管有事故不给满星', $('ov-stars').textContent === '●●○');
$('btn-close-ov').fire('click');

/* ------------------------------------------------------------ 第七关：打击包 */
APP.setLevel('c07');
const W7 = APP.G.world;
APP.state.running = true;
APP.sync();
ck('切换到第七关', APP.G.level.id === 'c07' && APP.G.level.mode === 'wave');
ck('打击包标题', $('task-title').textContent === '打击包');
ck('打击包遥测标题', $('tel-title').textContent === '波次遥测');
ck('打击包四架', W7.aircraft.length === 4);
ck('打击包三种机型', (() => {
  const ts = W7.aircraft.map(a => a.typeId);
  return ts.indexOf('a08') >= 0 && ts.indexOf('ew08') >= 0 && ts.indexOf('fa08') >= 0;
})());

/* 波次格子由脚本建，不是 HTML 写死的两格 —— 这是本次改造的核心 */
ck('波次格子按波数生成', APP.G.waveSlotCount === W7.waves.length);
ck('波次格子 2 格', $('wave-slots').children.length === 2);
ck('第 1 格是哨兵编成', $('wv-1-name').textContent.indexOf('哨 ×1') >= 0);
ck('第 2 格是重锤编成', $('wv-2-name').textContent.indexOf('锤 ×2') >= 0);
ck('第 1 波开窗', $('wv-1').classList.contains('open'));
ck('第 2 波等待', $('wv-2').classList.contains('wait'));
ck('缺机型写进格子里', $('wv-1-txt').textContent.indexOf('哨 ×1') >= 0);

/* 遥测要念出缺的是哪一种机型，不能只报 0 / 1 */
ck('本波进度带缺失清单', $('tel-ready').textContent.indexOf('0 / 1') === 0 &&
  $('tel-ready').textContent.indexOf('缺 哨 ×1') > 0);
ck('波次状态文案', $('wave-state').textContent.indexOf('第 1 波') >= 0);

/* 步骤：C07 用 wave1 / prep / waste / wave2 / all 五条 */
ck('打击包五条步骤', $('task-steps').children.length === 5);
ck('步骤含整备重锤', !!$('task-steps').querySelector('[data-step="prep"]'));
ck('步骤含别白放', !!$('task-steps').querySelector('[data-step="waste"]'));
ck('步骤含两波', !!$('task-steps').querySelector('[data-step="wave1"]') &&
  !!$('task-steps').querySelector('[data-step="wave2"]'));

/* 「别白放」在开局不能自动打钩：只看 wasted===0 会一开始就绿 */
ck('别白放开局不打钩', !$('task-steps').querySelector('[data-step="waste"].done'));

/* 选中重锤：看型号、看弹射位限制（2 号位它上不去） */
const wh = W7.aircraftById('v2');
APP.select(wh);
APP.sync();
ck('重锤型号显示', $('sel-type').textContent.indexOf('重锤') >= 0);
ck('重锤禁 2 号位', $('act-cat2').disabled === true);
ck('重锤可上 1 号位', $('act-cat1').disabled === false);

/* 诱饵游隼满油满弹，界面必须把它显示成「可滑行」而不是「要整备」 */
const decoyAc = W7.aircraftById('v1');
APP.select(decoyAc);
APP.sync();
ck('诱饵机已可滑行', $('sel-state').textContent.indexOf('满油满弹') >= 0);

/* 真跑一遍：把哨兵送上 1 号位弹出去，第 1 波记账。
 * 注意哨兵开局就是折着翼停着的（折叠翼机型的常态），不用先折。 */
const we7 = W7.aircraftById('v3');
APP.select(we7);
APP.sync();
ck('哨兵开局折翼', we7.folded === true);
ck('哨兵有折翼按钮', $('act-fold').hidden === false);
ck('折翼按钮此时是展开', $('act-fold').textContent === '展开机翼');
APP.order('F');
waitFor(we7, 'ready', 90);
/* 哨兵不挂弹，它的「挂弹位」其实是整备位：设备自检 10 s 也得做 */
APP.order('W');
waitFor(we7, 'ready', 90);
ck('哨兵完成自检', we7.serviced === true);
APP.order('C1');
waitFor(we7, 'atCat', 170);
APP.sync();
ck('哨兵到 1 号位', we7.state === 'atCat');
APP.fold();
ck('哨兵已展开', we7.folded === false);
APP.launch();
waitFor(we7, 'airborne', 12);
APP.sync();
ck('第 1 波记账', W7.waves[0].got === 1 && W7.wasted === 0);
ck('第 1 波格子变绿', $('wv-1').classList.contains('done'));
ck('第 2 波变为当前波', $('wave-state').textContent.indexOf('第 2 波') >= 0 ||
  $('wave-state').textContent.indexOf('全部') >= 0);

/* 放诱饵：满油满弹、能弹出去，但编成里没有它 → 白放 */
const dec2 = W7.aircraftById('v1');
APP.select(dec2);
APP.sync();
APP.order('C3');
waitFor(dec2, 'atCat', 170);
APP.launch();
waitFor(dec2, 'airborne', 12);
APP.sync();
ck('诱饵放出去算白放', W7.wasted === 1 && W7.waves[1].got === 0);
ck('白放文案可见', $('tel-banner-text').textContent.indexOf('白放') >= 0 ||
  $('toast').textContent.indexOf('白放') >= 0 ||
  $('wv-1-txt').textContent.indexOf('白放') >= 0);
ck('白放后这一步不打钩', !$('task-steps').querySelector('[data-step="waste"].done'));

/* 结算：波次失败与全部完成的文案不同。
 * 白放要真的扣一颗星——「飞得快」不等于「飞得对」，这是编成关的评分立场。 */
W7.waves[0].got = 1; W7.waves[1].got = 2;
W7.over = true; W7.won = true; W7.endTime = 272.5; W7.t = 272.5;
APP.sync();
APP.finish();
ck('打击包结算标题', $('ov-title').textContent.indexOf('完成') >= 0);
ck('打击包白放扣星', $('ov-stars').textContent === '●●○');
ck('结算写出白放数', $('ov-launched').textContent.indexOf('白放 1') >= 0);
$('btn-close-ov').fire('click');
/* 零白放才是三星 */
W7.wasted = 0;
APP.finish();
ck('打击包零白放三星', $('ov-stars').textContent === '●●●');
$('btn-close-ov').fire('click');

/* 最后一波错过：必须判负，不能因为「前面都满了」被走成判胜 */
APP.setLevel('c07');
const W7b = APP.G.world;
W7b.waves[0].got = 1;
W7b.t = 301;
W7b.step(1 / 30);
APP.sync();
ck('最后一波错过判负', W7b.over === true && W7b.won === false);
ck('判负时波次条告警', $('wave-state').classList.contains('bad'));

/* ============================================================ 第八关 C08 空中警戒 */
APP.setLevel('c08');
const W8 = APP.G.world;
ck('切到第八关', APP.G.level.id === 'c08');
ck('第八关标题', $('task-title').textContent.indexOf('空中警戒') >= 0);
ck('第八关遥测标题', $('tel-title').textContent === '空情遥测');
ck('第八关击落标签', $('tel-ready-k').textContent === '击落');
ck('第八关视图标签', $('view-label').textContent.indexOf('空中警戒') >= 0);
ck('空情关露出雷达', $('radar').hidden === false);
ck('空情关日志仍在', $('log-list') !== null && $('log-list') !== undefined);
/* 日志搬到画布上了：浮窗必须是 #scene-wrap 的子节点，
   而且底栏在没有雷达时必须整条收掉，不然画布永远差 10 px 到窗口底边。 */
ck('日志浮窗挂在画布里', (() => {
  let n = $('log-float');
  while (n && n.id !== 'scene-wrap') n = n.parentNode;
  return !!n;
})());
ck('日志浮窗默认收起', $('log-float').classList.contains('collapsed') === true);
/* 条数牌必须与列表里真实条数一致：底栏时代日志长了就滚，
   没人知道「上面还有没有没看的」；浮窗只显示几行，这个数就是唯一的提示。 */
ck('日志条数牌与条数一致',
  Number($('log-count').textContent) === $('log-list').children.length);
/* 收起态下唯一的可见内容就是「最后一条」，它必须每条都跟着换，
   否则收起之后提示就停在第一条不动了。 */
ck('收起态最后一条跟着换', $('log-last').textContent.indexOf('T+') === 0 &&
  $('log-last').textContent.length > 6);
/* 展开/收起按钮：类名跟着翻，文案在两者之间换 */
ck('日志展开收起按钮', (() => {
  $('log-toggle').fire('click', { preventDefault() {} });
  const a = !$('log-float').classList.contains('collapsed') && $('log-toggle').textContent === '收起';
  $('log-toggle').fire('click', { preventDefault() {} });
  const b = $('log-float').classList.contains('collapsed') && $('log-toggle').textContent === '展开';
  return a && b;
})());
ck('雷达不是 canvas 主画布', $('radar-cv') !== $('scene'));
ck('雷达侧栏读到读数', $('radar-friend').textContent === '0' && $('radar-foe').textContent === '0');
ck('雷达突防分母', $('radar-leak').textContent.indexOf('0 / 2') >= 0);
ck('雷达威胁档位', $('radar-threat').classList.contains('low'));
ck('雷达七步', $('task-steps').querySelectorAll('[data-step]').length === 7);
ck('拦截按钮默认藏起来', $('act-intercept').hidden === true);

/* 起飞一架：垫好弹射位的状态，再走真正的 launch 流程 */
const a8 = W8.aircraftById('v1');
a8.state = 'atCat'; a8.node = 'C1'; a8.catNode = 'C1';
a8.fuel = 100; a8.ord = 2;
W8.byId['C1'].occ = a8.id;
APP.select(a8);
APP.launch();
for (let i = 0; i < 200 && a8.state !== 'airborne'; i++) W8.step(1 / 30);
APP.sync();
ck('弹射后升空', a8.state === 'airborne');
ck('升空即进空域', typeof a8.sector === 'number' && a8.transit === 0);
ck('升空后拦截按钮出现', $('act-intercept').hidden === false);
ck('己方读数为 1', $('radar-friend').textContent === '1');
ck('空情遥测放出数', $('tel-launched').textContent === '1 / 3');
ck('空情遥测击落数', $('tel-ready').textContent === '0');
/* 已升空的飞机不能被告知「先滑行到挂弹位」 */
ck('升空机提示看雷达', $('sel-hint').textContent.indexOf('雷达') >= 0 ||
  $('sel-hint').textContent.indexOf('扇区') >= 0);

/* 让第一批敌机出现，雷达上才有可点的红点 */
W8.t = Math.max(W8.t, W8.air.waves[0].at);
W8.stepAirSpawn();
/* 这一段测的是「点红点 → 锁定 → 按拦截 → 扣弹 → 击落」这条链路，
 * 不是探测。没有预警机时目标要推到 2 环以内才可见，而 spawn 就在 2 环，
 * ring < revealAt 不成立 → 目标不可见、拦截必然被拒。把它标记成已发现即可。 */
W8.air.inbound.forEach(e => { e.revealAt = 99; });
/* 这一段测的是「点红点 → 锁定 → 按拦截 → 扣弹 → 击落」这条链路。
 * 把升空的这架直接放到目标所在扇区：跨扇区需要预警机引导（GCI），
 * 中继规则本身在 check.cjs 里单独测，混在一起会让这条链路读不出来。
 * 目标位于同扇区才是一次「按下去立刻接敌」的操作。 */
a8.sector = W8.air.inbound[0].sector;
APP.sync();
APP.draw();
ck('敌机出现在雷达上', $('radar-foe').textContent === '1');
ck('雷达上有点可选', (APP.G.radarShapes || []).some(s => s.kind === 'foe'));

/* 点红点：只锁定目标，不替玩家决定派哪架 */
const foeShape = (APP.G.radarShapes || []).filter(s => s.kind === 'foe')[0];
const ordBefore = a8.ord;
const pl = APP.pos('v1');
$('radar-cv').fire('click', { clientX: foeShape.x, clientY: foeShape.y, preventDefault() {} });
ck('点红点锁定目标', APP.G.selTarget && APP.G.selTarget.id === foeShape.id);
ck('点红点不自动派机', a8.ord === ordBefore && APP.G.selTarget.state === 'inbound');
ck('锁定后提示拦截', $('radar-sweep').textContent.indexOf('拦截') >= 0 ||
  $('sel-hint').textContent.indexOf('拦截') >= 0);

/* 再按拦截：这一次才扣弹 */
$('act-intercept').fire('click');
ck('拦截扣弹', a8.ord === ordBefore - 1);
ck('目标进入交战', APP.G.selTarget.state === 'engaged');

/* 命中：把随机数钉死，只看判定链路 */
W8.rnd = () => 0;
W8.stepAirspace(0);
for (let i = 0; i < 30 * (W8.air.engageTime + W8.air.sectorTime + 2); i++) W8.stepAirspace(1 / 30);
APP.sync();
ck('击落计数进读数', $('radar-kill').textContent === '1');

/* 突防：拿掉容许值以上的一架，横幅必须转红、判负 */
APP.setLevel('c08');
const W8b = APP.G.world;
W8b.air.leaked = W8b.air.maxLeak + 1;
W8b.step(1 / 30);
APP.sync();
ck('突防超额判负', W8b.over === true && W8b.won === false);
ck('突防超额横幅告警', $('tel-banner').classList.contains('bad') ||
  $('deck-state').textContent.indexOf('突防') >= 0);
ck('判负后雷达威胁超限', $('radar-threat').classList.contains('high'));

/* 结算：星级按「漏了几架」分档，不再看时间（时间已经是胜负线） */
APP.setLevel('c08');
const W8c = APP.G.world;
W8c.air.waves.forEach(x => { x.fired = true; });
W8c.air.kills = 5;
W8c.launched = 4;
W8c.guardUp = 1;             /* 本关要求预警机升空，否则只放 3 架战斗机也算达成 */
W8c.incidents = 0;
W8c.step(1 / 30);
ck('空情关判胜', W8c.over === true && W8c.won === true);
ck('空情关满星要一架没漏', (() => {
  W8c.air.leaked = 0;
  W8c.endTime = W8c.t;
  APP.finish();
  return $('ov-stars').textContent === '●●●';
})());
ck('空情结算写出击落', $('ov-launched').textContent.indexOf('击落') >= 0);
$('btn-close-ov').fire('click');
/* 漏一架只是两星：赢是赢了，但说明有方向没人看着 */
ck('空情关漏一架两星', (() => {
  W8c.air.leaked = 1;
  APP.finish();
  return $('ov-stars').textContent === '●●○';
})());
$('btn-close-ov').fire('click');
/* 预警机没上天就不判胜：只放三架战斗机不能凑数 */
ck('空情关不放预警机不判胜', (() => {
  APP.setLevel('c08');
  const w = APP.G.world;
  w.air.waves.forEach(x => { x.fired = true; });
  w.air.kills = 5;
  w.launched = 3;
  w.guardUp = 0;
  w.step(1 / 30);
  return w.over === false && w.won === false;
})());

/* 演示态：无头环境里没人会去点 #c08demo，而这一段最容易「自己在说谎」
 * （曾经日志写着第二批已到、屏上却写着空域无目标）。 */
APP.setLevel('c08');
APP.demo();
ck('演示态有预警机在空中', (() => {
  const g = APP.G.world.aircraft.filter(a => a.spec && a.spec.relay)[0];
  return g && g.state === 'airborne';
})());
ck('演示态中继读数变绿', $('radar-relay').classList.contains('on') &&
  $('radar-relay').textContent.indexOf('中继 ·') === 0);
ck('演示态转场读数变快', (() => {
  const m = /转场 (\d+) s/.exec($('radar-relay').textContent);
  return !!m && Number(m[1]) < APP.G.level.air.sectorTime;
})());
ck('演示态有战斗机在空中', APP.G.world.airFriendlies().length >= 1);
ck('演示态雷达上有敌机', APP.G.world.airStatus().inbound.length >= 1);
ck('演示态有目标被咬住', APP.G.world.airStatus().engaged >= 1);
ck('演示态日志不说谎', (() => {
  /* 日志里报的空中架数必须与真实空域一致——演示态最容易在措辞上撒谎 */
  const txt = $('log-list').textContent;
  const m = /演示态：(\d+) 架在空中/.exec(txt);
  if (!m) return false;               /* 文案没了说明演示态没跑起来，本身就该失败 */
  return Number(m[1]) === APP.G.world.airFriendlies().length;
})());

/* ============================================================ 第九关 C09 循环出动 */
APP.setLevel('c09');
const W9 = APP.G.world;
/* 两圈「回收→整备→再弹」的流水线在测试里跑得比真人操作慢（每步都等满时
 * 长而不是玩家卡着秒表抢档），会越过 250 秒时限触发判负；一旦 over=true，
 * step() 全部早退，后面所有断言都会冻在半路。所以测试里把时限放开，
 * 测的是循环机制本身，不是限时——限时由 check.cjs 的调度器测试去管。 */
W9.level.timeLimit = 99999;
ck('切到第九关', APP.G.level.id === 'c09');
ck('第九关标题', $('task-title').textContent.indexOf('循环出动') >= 0);
ck('第九关视图标签', $('view-label').textContent.indexOf('循环出动') >= 0);
ck('第九关七步', $('task-steps').querySelectorAll('[data-step]').length === 7);
ck('第九关含 reprep 与 cycle 两步', !!$('task-steps').querySelector('[data-step="reprep"]') &&
  !!$('task-steps').querySelector('[data-step="cycle"]'));
ck('第九关开局在空 1 架', W9.airborneCount() === 1);
ck('第九关拦阻索行可见', $('tel-wire-row').hidden === false);

/* 甲板流水线（与 check.cjs 同一套调度）：索就绪、拖离、加油、挂弹、送弹射位、待机即进场 */
const tick9 = () => {
  if (!W9.wireReady && W9.wireTimer <= 0) W9.resetWire();
  W9.aircraft.forEach(a => {
    if (a.state === 'landed') { W9.order(a, 'F'); return; }
    if (a.state === 'parked' || a.state === 'ready') {
      if (a.fuel < 100) { W9.order(a, 'F'); return; }
      if (a.ord < 2) { W9.order(a, 'W'); return; }
      const cats = W9.catsOnline();
      for (const c of cats) {
        const cn = W9.byId[c];
        if (!cn.occ && !cn.reserved) { if (W9.order(a, c).ok) return; }
      }
    }
    if (a.state === 'holding') W9.approach(a);
  });
};

/* 第一圈：开局空中那架收回 → 甲板那架弹出去 → 归航 */
const back9 = W9.aircraftById('v3');
const deck9 = W9.aircraftById('v2');
APP.select(back9);
APP.approach();
let g9 = 0;
while (back9.state !== 'landed' && g9++ < 30 * 60) { W9.step(1 / 30); tick9(); }
APP.sync();
ck('第九关拦阻成功', back9.state === 'landed' && W9.recovered === 1);
g9 = 0;
while (deck9.state !== 'atCat' && g9++ < 30 * 90) { W9.step(1 / 30); tick9(); }
APP.select(deck9);
APP.launch();
g9 = 0;
while (deck9.state !== 'airborne' && g9++ < 30 * 10) W9.step(1 / 30);
APP.sync();
ck('第九关弹射带归航计时', deck9.airTimer === W9.returnTime);
ck('选中弹射机提示归航', $('sel-hint').textContent.indexOf('等待航线') >= 0);
g9 = 0;
while (deck9.state !== 'holding' && g9++ < 30 * (W9.returnTime + 5)) W9.step(1 / 30);
APP.sync();
ck('第九关归航转等待航线', deck9.state === 'holding');

/* 第二圈：回收的重新整备再弹（甲板第一趟），弹过的那架归航后进场、整备、
 * 再弹 —— sorties 2 才点亮 cycle 步与循环计数 */
g9 = 0;
while (!(back9.fuel >= 100 && back9.ord >= 2 && (back9.state === 'ready' || back9.state === 'parked')) &&
  g9++ < 30 * 90) { W9.step(1 / 30); tick9(); }
g9 = 0;
while (back9.state !== 'atCat' && g9++ < 30 * 90) { W9.step(1 / 30); tick9(); }
APP.select(back9);
APP.launch();
g9 = 0;
while (back9.state !== 'airborne' && g9++ < 30 * 10) W9.step(1 / 30);
APP.sync();
ck('回收机甲板第一趟不点亮循环', back9.sorties === 1 && !W9.stats.recycle);
g9 = 0;
while (deck9.state !== 'holding' && g9++ < 30 * (W9.returnTime + 5)) { W9.step(1 / 30); tick9(); }
g9 = 0;
while (!(deck9.fuel >= 100 && deck9.ord >= 2 && (deck9.state === 'ready' || deck9.state === 'parked')) &&
  g9++ < 30 * 90) { W9.step(1 / 30); tick9(); }
g9 = 0;
while (deck9.state !== 'atCat' && g9++ < 30 * 90) { W9.step(1 / 30); tick9(); }
APP.select(deck9);
APP.launch();
g9 = 0;
while (deck9.state !== 'airborne' && g9++ < 30 * 10) W9.step(1 / 30);
APP.sync();
ck('弹过一次的机点亮 cycle 步', deck9.sorties === 2 && W9.stats.recycle === true);
ck('cycle 步打钩', (() => {
  const li = $('task-steps').querySelector('[data-step="cycle"]');
  return li && li.classList.contains('done');
})());
ck('reprep 步打钩', (() => {
  const li = $('task-steps').querySelector('[data-step="reprep"]');
  return li && li.classList.contains('done');
})());
ck('选中第二次出动提示次数', (() => {
  const txt = $('sel-state') ? $('sel-state').textContent : '';
  return txt.indexOf('第 2 次出动') >= 0;
})());

/* 切到非循环关：reprep/cycle 两步必须消失 */
APP.setLevel('c03');
ck('非循环关无 reprep 步', !$('task-steps').querySelector('[data-step="reprep"]'));
ck('非循环关无 cycle 步', !$('task-steps').querySelector('[data-step="cycle"]'));

/* ============================================================ 第十关 C10 毕业考（分幕剧本） */
APP.setLevel('c10');
const W10 = APP.G.world;
ck('切到第十关', APP.G.level.id === 'c10');
ck('第十关标题', $('task-title').textContent.indexOf('毕业考') >= 0);
ck('第十关视图标签带幕名', $('view-label').textContent.indexOf('黎明突击') >= 0);
ck('第一幕四步', $('task-steps').querySelectorAll('[data-step]').length === 4);
ck('第一幕含挂弹步', !!$('task-steps').querySelector('[data-step="arm"]'));
ck('过场弹窗开局不显示', $('phase-modal').hidden === true);
ck('第一幕无弹窗直接开跑', APP.G.world.phaseIdx === 0);

/* 幕 1 自动化：整备 v1 → 弹射 → 判胜 → 内核推 phase 事件。
 * 幕 2 特殊：launched 是累计值，贪心弹射会在 t≈20 就凑满 3 架判胜，
 * 火点（t=20/25）还没烧起来这一幕就过了——所以火没烧完前压住弹射，
 * 让「甲板遇袭」真的发生，损管队真的出动。 */
const tick10 = () => {
  const holdLaunch = W10.phaseIdx === 1 && W10.fires.length > 0 &&
    W10.fires.some(f => !f.fired);
  W10.aircraft.forEach(a => {
    if (a.state === 'parked' || a.state === 'ready') {
      if (a.fuel < 100) { W10.order(a, 'F'); return; }
      if (a.ord < 2 && !W10.level.night) { W10.order(a, 'W'); return; }
      if (holdLaunch) return;
      if (W10.level.mode === 'wave' && W10.t < W10.waves[0].from) return;
      const cats = W10.catsOnline();
      for (const c of cats) {
        const cn = W10.byId[c];
        if (!cn.occ && !cn.reserved) { if (W10.order(a, c).ok) return; }
      }
    }
    if (a.state === 'atCat' && W10.canLaunch(a).ok) W10.launch(a);
    if (a.state === 'holding' && (W10.level.mode === 'recover' || W10.level.mode === 'air') && W10.canApproach(a).ok) W10.approach(a);
    if (a.state === 'landed') { ['P1','P2','P3','P4','P5'].some(s => W10.order(a, s).ok); return; }
    if (a.state === 'airborne' && a.ord > 0 && !a.transit) {
      const st = W10.airStatus();
      if (st) st.inbound.some(e => e.state === 'inbound' && !e.by && W10.seen(e) && W10.intercept(a.id, e.id).ok);
    }
  });
  if (!W10.wireReady && W10.wireTimer <= 0) W10.resetWire();
  if (W10.level.night) {
    if (!W10.lights.optics) W10.setOptics(true);
    if (W10.lights.deck !== 'dim') W10.setDeckLight('dim');
  }
  W10.fires.forEach(f => { if (f.fired && !f.out && !W10.teamOnFire(f.id) && W10.idleTeams().length) W10.dispatch(f.id); });
};
const pump10 = () => { /* 跑一帧世界 + 处理事件（processEvents 在 app 层） */ W10.step(1 / 30); tick10(); };

/* processEvents 由 frame() 调；domtest 手动调用等价逻辑：直接读 events */
let g10 = 0;
while (W10.phaseIdx === 0 && g10++ < 30 * 200) pump10();
/* 幕 1 判胜 → phase 事件在 events 里。用 APP.pump()（=processEvents，
 * app.js 为自检暴露的入口）走真实链路：事件 → running=false → 弹窗填充。
 * 继续按钮没有 click()（dom-harness 的 El 不实现它），直接触发绑定在
 * 按钮上的 listener —— 那才是真实 handler（含 applyPhaseUI 刷新）。 */
g10 = 0;
while (W10.phaseIdx === 0 && g10++ < 30 * 200) pump10();
APP.pump();
ck('第一幕判胜推进', W10.phaseIdx === 1 && W10.launched >= 1);
ck('过场弹窗显示', $('phase-modal').hidden === false);
ck('弹窗标题带下一幕名', $('pm-title').textContent.indexOf('甲板遇袭') >= 0);
ck('弹窗带下一幕预告', $('pm-next').textContent.indexOf('下一幕') >= 0);
ck('弹窗暂停了世界', APP.G.state.running === false);
(function () {
  const btn = $('btn-phase-go');
  const ls = (btn._ls && btn._ls.click) || [];
  ls.forEach(fn => fn({ preventDefault() {} }));
})();
ck('继续后弹窗关闭', $('phase-modal').hidden === true);
ck('继续后世界恢复运行', APP.G.state.running === true);
ck('继续刷新了视图标签', $('view-label').textContent.indexOf('甲板遇袭') >= 0);
ck('继续后步骤换血', !!$('task-steps').querySelector('[data-step="both"]') &&
  !$('task-steps').querySelector('[data-step="arm"]'));
ck('第二幕损管条显示', $('fire-bar').hidden === false);
ck('第二幕火点待发', W10.fires.length === 2);

/* 幕 2 跑到起火并派队（火点 t=20/25） */
g10 = 0;
while (W10.t < 30 && g10++ < 30 * 60) pump10();
APP.sync();
ck('第二幕起火', W10.fires.every(f => f.fired) && W10.fires.length === 2);
ck('第二幕损管出动', W10.teams.every(t => t.state !== 'idle') || W10.fires.some(f => W10.teamOnFire(f.id)));
ck('损管条显示队伍', $('fire-bar').hidden === false);

/* 幕 2 → 幕 3：夜间回收投影。过场事件同样要走真实链路：
 * pump 弹窗 → 点「继续」→ applyPhaseUI 把灯光条亮出来。 */
g10 = 0;
while (W10.phaseIdx === 1 && g10++ < 30 * 400) pump10();
APP.pump();
ck('第二幕自动通关', W10.phaseIdx === 2 && W10.launched >= 3);
ck('第二幕过场弹窗显示', $('phase-modal').hidden === false);
(function () {
  const btn = $('btn-phase-go');
  ((btn._ls && btn._ls.click) || []).forEach(fn => fn({ preventDefault() {} }));
})();
ck('第三幕夜幕投影', W10.level.night === true && W10.level.mode === 'recover');
ck('第三幕灯光条显示', $('light-bar').hidden === false);
ck('第三幕接住三架待回收', W10.airborneCount() === 3);

/* 换回普通关：幕 UI 全部还原 */
APP.setLevel('c01');
ck('切走后弹窗隐藏', $('phase-modal').hidden === true);
ck('切走后损管条隐藏', $('fire-bar').hidden === true);
ck('切走后灯光条隐藏', $('light-bar').hidden === true);
ck('切走后步骤还原', !!$('task-steps').querySelector('[data-step="fuel"]'));

/* 换到非空情关：雷达不再收起——九关常驻，读的是「甲板外面有几架」 */
APP.setLevel('c01');
ck('非空情关也露雷达', $('radar').hidden === false);
ck('非空情关雷达没有敌人', $('radar-foe').textContent === '—' &&
  $('radar-leak').textContent === '—' && $('radar-threat').className === 'low');
ck('非空情关雷达改口', $('radar-mode').textContent.indexOf('无空情') > 0);
ck('非空情关雷达改名', $('radar-name').textContent === '甲板雷达');
ck('非空情关四架', APP.G.world.aircraft.length === 4);

/* 切回第一关 */
APP.setLevel('c01');
ck('切回第一关', APP.G.level.id === 'c01');
ck('第一关波次条隐藏', $('wave-bar').hidden === true);
ck('第一关损管条隐藏', $('fire-bar').hidden === true);
ck('第一关遥测标题', $('tel-title').textContent === '甲板遥测');
ck('第一关已放飞标签', $('tel-launched-k').textContent === '已放飞');
/* 拦阻索行现在九关都显示：返航通用之后，任何一关都可能接一架回来，
   接完拦阻索就被拉出去，那一行是「为什么接不了下一架」的唯一提示。
   回收图例仍然只给回收/交替关。 */
ck('第一关拦阻索行可见', $('tel-wire-row').hidden === false);
ck('第一关回收图例仍隐藏', $('strip-recover').hidden === true);
ck('第一关四架飞机', APP.G.world.aircraft.length === 4);

/* ------------------------------------------------------------ 状态带 / 编队条 */
/* 这两块是从右栏搬出来的，位置本身就是信息架构，所以连位置一起查：
   状态带必须在甲板图之上（数字压在图上沿），编队条必须在甲板图之下（不遮甲板）。 */
(() => {
  const html = require('fs').readFileSync(path.join(root, 'index.html'), 'utf8');
  const atStatus = html.indexOf('id="status-bar"');
  const atScene = html.indexOf('id="scene-wrap"');
  const atHud = html.indexOf('id="hud-air"');
  const atStrip = html.indexOf('id="deck-strip"');
  ck('状态带在甲板图之上', atStatus >= 0 && atScene > atStatus);
  ck('编队条在甲板图之下', atHud > atScene && atStrip > atHud);
  /* 遥测四格搬了位置但 id 没变——旧断言全部照旧跑，这一条守的是「别再搬回去」 */
  ck('遥测仍在状态带内', !!$('status-bar').querySelector('#tel-launched') &&
    !!$('status-bar').querySelector('#cell-time'));
})();

const hudRows = $('hud-air').children;
ck('编队条一架一格', hudRows.length === APP.G.world.aircraft.length);
/* 编队条用完整呼号：「游隼 01」而不是「隼 01」。
   短呼号是给画布上挤空隙的小标签用的；编队条一格够宽，
   写全才分得清「01」是哪一架——第一关数据里连 short 都没写，
   退回到「把呼号按空格切开取最后一段」会只剩一个 01。 */
ck('编队条首行呼号', hudRows.length > 0 && hudRows[0].children[0].textContent === '游隼 01');
ck('编队条首行状态', hudRows.length > 0 && hudRows[0].children[1].textContent.length > 0);

/* 点编队条一行 = 在甲板上点那架飞机。行是每次换关重建的，
   所以这里必须用事件委托真点一次：直接给行挂监听会在重建后指向旧节点。 */
{
  const rows = $('hud-air').children;
  const target = rows[2];
  /* 监听挂在容器上（事件委托），迷你 DOM 不会冒泡，所以点在容器上传 target=行 */
  $('hud-air').fire('click', { target, preventDefault() {} });
  APP.sync();
  ck('点编队条选中对应飞机', APP.G.sel && APP.G.sel.id === target.getAttribute('data-id'));
  ck('编队条选中高亮', target.classList.contains('on'));
  ck('选中卡跟着切换', $('sel-name').textContent === APP.G.sel.callsign);
}

/* 换关后编队条要按新关重建：第二关 6 架、第一关 4 架，行数必须跟着变，
   否则会留着上一关的残行，点上去命中不到任何飞机。 */
APP.setLevel('c02');
ck('第二关编队条 6 行', $('hud-air').children.length === APP.G.world.aircraft.length &&
  APP.G.world.aircraft.length === 6);
APP.setLevel('c01');
ck('切回后编队条 4 行', $('hud-air').children.length === 4);

/* ------------------------------------------------------------ 返航按钮
   返航是九关通用的：任何一架已经升空、这一关又有着舰几何的飞机，
   都该有一个把它叫回来的按钮。这里在第一关（无 mode 的纯出动关）上走一遍：
   选中→无按钮，升空→按钮出现，点下去→回到等待航线且提示改口。 */
(() => {
  APP.setLevel('c01');
  const w = APP.G.world;
  const ac = w.aircraft[0];
  APP.select(ac);
  APP.sync();
  ck('返航按钮：甲板上不显示', $('act-recall').hidden === true);

  /* 直接把它摆成刚弹射出去的样子，省掉整备滑行的三十秒 */
  ac.state = 'airborne';
  ac.launchedOnce = true;
  ac.sorties = 1;
  APP.sync();
  ck('返航按钮：升空后出现', $('act-recall').hidden === false);
  ck('返航按钮：提示指向返航', $('sel-hint').textContent.indexOf('返航') >= 0);

  APP.G.el.act_recall.fire('click', { target: APP.G.el.act_recall });
  ck('返航按钮：点完回到等待航线', ac.state === 'holding');
  ck('返航按钮：回到等待航线后自己隐藏', $('act-recall').hidden === true);
  ck('返航按钮：提示改为允许进场', $('sel-hint').textContent.indexOf('允许进场') >= 0);

  /* ---- 叫回来之后必须接得下来 --------------------------------
   * 这一步是那个 bug 的回归点：返航按钮用的是「这一关有没有着舰几何」
   * 的判断，进场按钮原先却按 mode === 'recover'/'mixed' 来算。
   * C01 没有 mode，飞机停在等待航线上，进场按钮是 hidden 的，
   * 按文案提示去点它，什么都不会发生。 */
  ck('返航后：进场按钮可见', $('act-approach').hidden === false);
  ck('返航后：进场按钮可用', $('act-approach').getAttribute('disabled') === null);
  ck('返航后：复飞按钮可见', $('act-waveoff').hidden === false);
  ck('返航后：拦阻索按钮可见', $('act-wire').hidden === false);
  /* 甲板那一套该收起来——它已经在空中了 */
  ck('返航后：放飞按钮收起', $('act-launch').hidden === true);
  ck('返航后：加油按钮收起', $('act-fuel').hidden === true);

  /* 真接一次：清空着舰带，点进场，跑到落地 */
  ac.node = 'HOLD';
  w.byId.LZ.occ = null;
  APP.sync();
  ck('返航后：着舰带可用', w.canApproach(ac).ok === true,
    JSON.stringify(w.canApproach(ac)));
  $('act-approach').fire('click');
  ck('返航后：进场获准', ac.state === 'approach');
  /* 一直跑到落地为止，别再往前推——拦阻索 8 秒就重设好了，
   * 多跑几秒会把「刚接完、索还没复位」这个瞬间冲掉。 */
  for (let i = 0; i < 900 && ac.state !== 'landed'; i++) w.step(0.05);
  APP.sync();
  ck('返航后：拦阻成功落地', ac.state === 'landed');
  ck('返航后：已回收计数 +1', w.recovered >= 1);
  ck('返航后：拦阻索需重设', $('act-wire').hidden === false &&
    $('act-wire').getAttribute('disabled') === null);

  /* 波次关同样要能接回来（C05 的 mode 是 wave，不是 recover） */
  APP.setLevel('c05');
  const wc = APP.G.world;
  const ac5 = wc.aircraft[0];
  ac5.state = 'airborne';
  ac5.launchedOnce = true;
  wc.recall(ac5);
  APP.select(ac5);
  APP.sync();
  ck('波次关：返航后进场按钮可见', $('act-approach').hidden === false);

  /* 循环关不出现手动返航：那一关的归航是自动的 */
  APP.setLevel('c09');
  const ac9 = APP.G.world.aircraft.filter(a => a.state === 'airborne')[0];
  if (ac9) {
    APP.select(ac9);
    APP.sync();
    ck('返航按钮：循环关不出现', $('act-recall').hidden === true);
  }
})();

/* ============================================================ 第十一关 C11 自由战役 */
APP.setLevel('c11');
const W11 = APP.G.world;
ck('切到第十一关', APP.G.level.id === 'c11');
ck('第十一关标题', $('task-title').textContent.indexOf('自由战役') >= 0);

/* 一进关就该问编队：这一关没有「默认的牌」 */
ck('开局弹出编队选择', $('squad-overlay').hidden === false);
ck('三套编队卡片', $('squad-list').querySelectorAll('.squad-opt').length === 3);
ck('卡片带编队名', $('squad-list').textContent.indexOf('轻甲') >= 0 &&
  $('squad-list').textContent.indexOf('重锤主') >= 0 &&
  $('squad-list').textContent.indexOf('混编') >= 0);
ck('默认选中第一套', $('squad-list').querySelectorAll('.squad-opt.on').length === 1);

/* 换一套：重锤主是两架重锤 + 一架游隼 + 一架哨兵 */
/* 卡片用事件委托：点哪张都落到 #squad-list 上的一个监听里。
   迷你 DOM 不做冒泡，所以这里直接把 target 交给列表那个监听。 */
const card1 = $('squad-list').querySelectorAll('.squad-opt')[1];
$('squad-list').fire('click', { type: 'click', target: card1, preventDefault: () => {} });
ck('点卡片换选中', $('squad-list').querySelectorAll('.squad-opt.on').length === 1 &&
  $('squad-list').querySelectorAll('.squad-opt')[1].classList.contains('on') === true);
$('btn-squad-start').fire('click');
ck('开始后浮层收起', $('squad-overlay').hidden === true);
ck('换编队后机组跟着换', APP.G.world.aircraft.filter(a => a.typeId === 'a08').length === 2);

const w11 = APP.G.world;
ck('重锤一开局就带六发', w11.aircraft.filter(a => a.typeId === 'a08').every(a => a.ord === 6));
ck('战役关表头换成波次', $('tel-launched-k').textContent === '波次' && $('tel-ready-k').textContent === '突防');
ck('战役关的突防上限来自 campaign', w11.air.maxLeak === 5);

/* 波次自动长出来：跑到首波之后，雷达上该有来向 */
for (let i = 0; i < 30 * (APP.G.level.campaign.firstAt + 4); i++) w11.step(1 / 30);
ck('首波到点自动出现', w11.camp.wave >= 1 && w11.air.inbound.length >= 1);
ck('敌机进了雷达图', APP.G.world.air.inbound.every(e => typeof e.sector === 'number'));

/* 返航机可以直接再弹：飞过一趟、油量 60% 以上不再要求满油 */
const v11 = w11.aircraft[0];
v11.state = 'atCat';
v11.catNode = v11.node;
v11.launchedOnce = true;
v11.fuel = 62;
v11.ord = 6;
v11.serviced = true;
ck('返航机 62% 油可以再弹', w11.canLaunch(v11).ok === true,
  JSON.stringify(w11.canLaunch(v11)));
v11.fuel = 58;
ck('跌破 60% 就得先加油', w11.canLaunch(v11).ok === false &&
  w11.canLaunch(v11).msg.indexOf('燃油不足') >= 0);
v11.launchedOnce = false;
v11.fuel = 58;
ck('新机仍然要满油', w11.canLaunch(v11).ok === false);

/* 突防不封甲板：战役里漏一架只是记分，不是废掉一个弹射器 */
ck('战役关突防不封死弹射器', (() => {
  const w = new page.win.CARRIER.World(APP.G.level);
  w.air.inbound.push({ id: 'x1', sector: 0, ring: 0, prog: 0, off: 0, state: 'inbound', by: null, timer: 0, revealAt: 0 });
  w.airLeak(w.air.inbound[0]);
  const blockedNow = w.catsOnline().filter(id => w.byId[id].blocked).length;
  return blockedNow === 0 && w.air.leaked === 1;
})());

/* 演示锚点 #c11demo：无头环境里没人会去改 hash，这里直接跑 APP.demo()。
   它必须真的把战斗机放上天、把预警机送上去亮中继，并且屏上还有活目标——
   否则截图里只剩一块空雷达，锚点就是在骗人。 */
APP.setLevel('c11');
APP.demo();
ck('C11 演示态有战斗机与预警机在空中', (() => {
  const air = APP.G.world.airFriendlies();
  const relay = APP.G.world.aircraft.filter(a => a.spec && a.spec.relay)[0];
  return air.length >= 2 && relay && relay.state === 'airborne';
})());
ck('C11 演示态中继读数变绿', $('radar-relay').classList.contains('on') &&
  $('radar-relay').textContent.indexOf('中继 ·') === 0);
ck('C11 演示态雷达上有目标被咬住', APP.G.world.airStatus().engaged >= 1);
ck('C11 演示态日志不说谎', (() => {
  const m = /演示态：(\d+) 架在空中/.exec($('log-list').textContent);
  return !!m && Number(m[1]) === APP.G.world.airFriendlies().length;
})());
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  fails.forEach(f => console.log('  FAIL ' + f));
  process.exit(1);
}
