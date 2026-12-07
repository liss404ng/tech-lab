'use strict';
/* ============================================================================
 * 课件自检 · check.cjs
 *
 *   node tools/check.cjs
 *
 * 四类断言：
 *   1. 结构：页数、组件占位、脚本顺序、HUD 元素、往返链接
 *   2. 数字漂移：课件里的秒数/架数/时限必须与 ../data/level1.js 一致
 *   3. 风格禁令：无图片、无渐变、无 backdrop-filter、无 emoji、圆角 ≤4px、无外链
 *   4. 打印：@page A4 横向 + page-break
 *
 * 第二条是这套自检的重点。课件里写「加油 8 秒」，实验室里如果改成 10 秒，
 * 课就跟不上课了 —— 而且这种错在页面上完全看不出来，只能靠对账。
 * ========================================================================== */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const labRoot = path.resolve(root, '..');

let pass = 0;
const fails = [];
function check(name, cond, detail) {
  if (cond) { pass++; return; }
  fails.push(name + (detail ? '  ← ' + detail : ''));
}
function read(p) { return fs.readFileSync(p, 'utf8'); }
function exists(p) { return fs.existsSync(p); }

const html = read(path.join(root, 'index.html'));
const css = read(path.join(root, 'css', 'deck.css'));
const datajs = read(path.join(root, 'js', 'data.js'));
const widgets = read(path.join(root, 'js', 'widgets.js'));
const deckjs = read(path.join(root, 'js', 'deck.js'));
const all = html + css + datajs + widgets + deckjs;

/* ---------------------------------------------------- 1. 结构 */
check('index.html 存在', exists(path.join(root, 'index.html')));
check('css/deck.css 存在', exists(path.join(root, 'css', 'deck.css')));
check('js/data.js 存在', exists(path.join(root, 'js', 'data.js')));
check('js/widgets.js 存在', exists(path.join(root, 'js', 'widgets.js')));
check('js/deck.js 存在', exists(path.join(root, 'js', 'deck.js')));

const slides = html.match(/<section class="slide"/g) || [];
check('11 页幻灯片', slides.length === 11, '实际 ' + slides.length);

['flow', 'sort', 'gate', 'loop', 'judge'].forEach(function (id) {
  check('组件占位 ' + id, html.indexOf('data-widget="' + id + '"') >= 0);
});

['lesson-tag', 'bar', 'prev', 'next', 'pagenum'].forEach(function (id) {
  check('HUD 元素 #' + id, html.indexOf('id="' + id + '"') >= 0);
});

/* ---------------------------------------------------- 1b. 版本号对账
 * 课件角标上的版本号必须和实验室 js/app.js 的 VERSION 一致。
 * 这一条和下面「数字漂移」是同一类错：两边各写一份，改一边就悄悄分叉了。 */
const labApp = read(path.join(labRoot, 'js', 'app.js'));
const labVerM = labApp.match(/var VERSION = '([^']+)';/);
const labVer = labVerM ? labVerM[1] : '';
check('实验室有 VERSION 常量', !!labVer, labVer || '未找到');
check('课件有版本角标 #ver-tag', html.indexOf('id="ver-tag"') >= 0);
check('课件角标语形如「CV-08 实验室 v1.0」',
  /<div class="ver-tag" id="ver-tag">CV-08 实验室 v\d+\.\d+<\/div>/.test(html),
  (html.match(/<div class="ver-tag"[^>]*>([^<]*)</) || [])[1]);
check('课件版本号与实验室一致',
  !!labVer && html.indexOf('id="ver-tag">CV-08 实验室 v' + labVer + '<') >= 0,
  '实验室 v' + labVer);
check('CSS 有 .ver-tag 样式', css.indexOf('.ver-tag') >= 0);
check('打印时藏掉版本角标', /\.ver-tag\s*\{[^}]*display:\s*none/.test(css) ||
  /\.progress[^{]*\.ver-tag[^{]*\{[^}]*display:\s*none/.test(css));

check('脚本顺序 data → widgets → deck',
  html.indexOf('js/data.js') < html.indexOf('js/widgets.js') &&
  html.indexOf('js/widgets.js') < html.indexOf('js/deck.js'));

check('最后一页有进实验室的链接', /href="\.\.\/index\.html"/.test(html));
check('实验室顶栏有回课件的入口',
  read(path.join(labRoot, 'index.html')).indexOf('course/index.html') >= 0);

/* 页面编号连续：tb-r 从 01 到 11 */
const nums = (html.match(/<span class="tb-r">(\d\d)<\/span>/g) || [])
  .map(function (s) { return s.replace(/[^\d]/g, ''); });
check('标题栏编号 01–11 连续', nums.length === 11 && nums.every(function (n, i) {
  return n === (i < 9 ? '0' + (i + 1) : String(i + 1));
}), nums.join(','));

/* ---------------------------------------- 2. 数字漂移：与关卡对账 */
global.window = global;
require(path.join(labRoot, 'data', 'level1.js'));
const L1 = global.LEVEL1;

/* 课件侧：把 data.js 在沙箱里跑一遍，拿真的 APPD 对象，而不是用正则去抠数字 */
const APPD = require(path.join(root, 'js', 'data.js'));

Object.keys(APPD.rules).forEach(function (k) {
  check('规则 ' + k + ' 与 C01 一致', APPD.rules[k] === L1.rules[k],
    '课件 ' + APPD.rules[k] + ' / 关卡 ' + L1.rules[k]);
});

check('机队规模与 C01 一致', APPD.fleet === L1.aircraft.length,
  '课件 ' + APPD.fleet + ' / 关卡 ' + L1.aircraft.length);

check('C01 时限一致', APPD.limitC01 === L1.timeLimit,
  '课件 ' + APPD.limitC01 + ' / 关卡 ' + L1.timeLimit);

check('一架的整备时长 = 加油 + 挂弹',
  APPD.cycleSeconds === APPD.rules.fuelTime + APPD.rules.armTime,
  'cycle=' + APPD.cycleSeconds);

check('门槛燃油 100%', APPD.need.fuel === 100);
check('门槛挂弹 2 枚', APPD.need.ord === 2);

/* 四步顺序必须与内核里的整备链条对得上：加油 → 挂弹 → 弹射 */
check('四步顺序是 加油/挂弹/滑行/放飞',
  APPD.stepOrder.join(',') === '加油,挂弹,滑行到弹射位,放飞',
  APPD.stepOrder.join(','));

/* 三道关与内核 canLaunch() 的检查项一一对应 */
check('三道关：燃油 / 挂弹 / 尾流',
  APPD.gates.map(function (g) { return g.key; }).join(',') === 'fuel,ord,blast',
  APPD.gates.map(function (g) { return g.key; }).join(','));

check('三道关各有提示语', APPD.gates.every(function (g) { return g.label && g.hint; }));

/* 辨认组件的三题答案必须正好是三种结构各一次 */
const ansKeys = APPD.judge.map(function (j) { return j.answer; }).sort().join(',');
check('三题答案覆盖顺序/分支/循环', ansKeys === 'if,loop,seq', ansKeys);
check('每道题都有解释', APPD.judge.every(function (j) { return j.why && j.why.length > 8; }));

/* 秒数格式化：56 秒必须显示成 00:56，不能只写 56 */
check('clock() 格式正确', APPD.clock(56) === '00:56' && APPD.clock(360) === '06:00',
  APPD.clock(56) + ' / ' + APPD.clock(360));

/* 幻灯片正文里出现的秒数，必须是文档里出现过的数 */
const bodyNums = (html.match(/\d+\s*秒/g) || []).map(function (s) { return parseInt(s, 10); });
const known = [
  APPD.rules.fuelTime, APPD.rules.armTime, APPD.rules.elevatorTime,
  APPD.rules.launchTime, APPD.cycleSeconds,
  APPD.cycleSeconds * 2, APPD.cycleSeconds * 8 / 2, 112
];
check('正文秒数都来自数字源',
  bodyNums.every(function (n) { return known.indexOf(n) >= 0; }),
  bodyNums.join(','));

/* ---------------------------------------------- 3. 风格禁令 */
check('无 <img>', !/<img/i.test(all));
check('无 data:image', all.indexOf('data:image') < 0);
check('无渐变', !/(linear|radial)-gradient/i.test(all));
check('无 createLinearGradient', all.indexOf('createLinearGradient') < 0);
check('无 backdrop-filter', all.indexOf('backdrop-filter') < 0);
check('无模糊阴影', !/box-shadow[^;]*blur/i.test(all));
/* 富文本里 2600–27BF 区间含 ★ ✓ 等常用符号，一律不用；星级只允许用 ● ○ */
check('无 emoji', !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all));
check('圆角 ≤ 4px', (function () {
  const rs = css.match(/border-radius:\s*([^;]+);/g) || [];
  return rs.every(function (r) {
    const m = /(\d+)px/.exec(r);
    return !m || parseInt(m[1], 10) <= 4;
  });
})(), (css.match(/border-radius:\s*[^;]+;/g) || []).join(' '));
check('无外链', !/https?:\/\//.test(html + datajs + widgets + deckjs));

/* 只用自带字体，不引外部字体文件 */
check('字体只用系统字体', !/@font-face/.test(css) && !/fonts\.googleapis/.test(all));

/* 深色控制台：页面底色必须跟实验室同一个值 */
check('页面底色与实验室一致', /--bg:\s*#0a0f13/i.test(css));
check('强调色与实验室一致', /--amber:\s*#e9b64f/i.test(css));

/* 组件不得写死秒数：必须从 APPD 读。
   检查前先剥掉注释 —— 注释里为了说明道理提到「8 秒」是正常的，
   真正要防的是把它写进 note 字符串里。 */
const widgetsCode = widgets
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
check('组件不写死加油秒数', widgetsCode.indexOf(APPD.rules.fuelTime + ' 秒') < 0 &&
  widgetsCode.indexOf(APPD.rules.fuelTime + '秒') < 0);
check('组件不写死挂弹秒数', widgetsCode.indexOf(APPD.rules.armTime + ' 秒') < 0 &&
  widgetsCode.indexOf(APPD.rules.armTime + '秒') < 0);
check('组件不写死滑行速度', widgetsCode.indexOf('7 m/s') < 0);

/* ---------------------------------------------- 4. 打印 */
check('@page A4 横向', /@page\s*\{[^}]*size:\s*A4 landscape/i.test(css));
check('打印分页', /page-break-after:\s*always/i.test(css));
check('打印强制显示动画元素', /@media print[\s\S]*\.anim[^}]*opacity:\s*1/i.test(css));
check('打印保留底色', css.indexOf('print-color-adjust') >= 0);

/* ---------------------------------------------- 5. 窄屏 */
check('1180 断点', /@media[^{]*1180px/.test(css));
check('900 断点', /@media[^{]*900px/.test(css));

/* ---------------------------------------------- 汇总 */
console.log('');
if (fails.length) {
  fails.forEach(function (f, i) { console.log('  FAIL  ' + (i + 1) + '. ' + f); });
  console.log('');
  console.log(pass + ' passed, ' + fails.length + ' failed');
  process.exit(1);
}
console.log(pass + ' passed, 0 failed');
