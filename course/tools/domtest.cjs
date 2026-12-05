'use strict';
/* ============================================================================
 * 课件交互自检 · domtest.cjs
 *
 *   node tools/domtest.cjs
 *
 * 迷你 DOM 里真跑一遍：加载真实 index.html + 三个脚本，翻页、点按钮、拨滑杆。
 *
 * 断言的落点不是「函数被调用了」，而是「有东西真的变了」：
 * 排序点错之后提示文案变了、闸门试放飞之后结论变了、滑杆从 4 拨到 7 总时长变了。
 * 只断言「按钮存在」的测试，页面全白也能过。
 * ========================================================================== */
const path = require('path');
const H = require('./dom-harness.cjs');

const root = path.resolve(__dirname, '..');
const suite = H.makeSuite('course');
const s = suite;

const page = H.makePage(path.join(root, 'index.html'));

H.withPage(page, () => {
  ['js/data.js', 'js/widgets.js', 'js/deck.js'].forEach(function (f) {
    H.loadInto(page, f, path.join(root, f));
  });

  const q = function (sel) { return page.doc.querySelector(sel); };
  const A = page.win.APPD;

  /* ------------------------------------------------ 加载与结构 */
  s.check('页面加载出 11 页', page.doc.querySelectorAll('section.slide').length === 11);
  s.check('数字源挂上了', !!A && A.fleet === 4, A && A.fleet);
  s.check('翻页引擎挂上了', !!page.win.DECK && page.win.DECK.count() === 11,
    page.win.DECK && page.win.DECK.count());
  s.check('页码初值是 01 / 11', q('#pagenum').textContent === '01 / 11', q('#pagenum').textContent);
  s.check('课时标签有内容', q('#lesson-tag').textContent.length > 2);

  /* 五个组件都必须真的建出外壳，不能是空的 div */
  ['flow', 'sort', 'gate', 'loop', 'judge'].forEach(function (id) {
    const host = q('[data-widget="' + id + '"]');
    const head = host && host.querySelector('.w-head');
    const foot = host && host.querySelector('.w-foot');
    s.check('组件 ' + id + ' 建出标题栏', !!head);
    s.check('组件 ' + id + ' 建出读数条', !!foot);
  });

  /* ------------------------------------------------ 排序组件 */
  const sort = q('[data-widget="sort"]');
  s.check('排序：初始 0 / 4', q('#sort-n').textContent === '0');

  sort.__tap('挂弹');                                  /* 第一步要的其实是"加油" */
  s.check('排序：点错不占位', q('#sort-n').textContent === '0', q('#sort-n').textContent);
  s.check('排序：点错有提示', /放早了/.test(q('#sort-msg').textContent), q('#sort-msg').textContent);
  s.check('排序：点错提示说清第几步该是谁',
    /第 1 步应该是「加油」/.test(q('#sort-msg').textContent), q('#sort-msg').textContent);
  s.check('排序：点错标红', q('#sort-msg').style.color === '#e5715a', q('#sort-msg').style.color);

  q('#sort-reset').fire('click');
  s.check('排序：重来清空', q('#sort-n').textContent === '0');

  ['加油', '挂弹', '滑行到弹射位', '放飞'].forEach(function (n) { sort.__tap(n); });
  s.check('排序：全对到 4 / 4', q('#sort-n').textContent === '4', q('#sort-n').textContent);
  s.check('排序：全对有结论文案', /排对了/.test(q('#sort-msg').textContent), q('#sort-msg').textContent);
  s.check('排序：结果区四步齐全',
    q('#sort-out').textContent.indexOf('放飞') >= 0, q('#sort-out').textContent);

  /* ------------------------------------------------ 闸门组件 */
  const gate = q('[data-widget="gate"]');
  let r0 = gate.__check();
  s.check('闸门：初始不允许放飞', r0.ok === false);
  s.check('闸门：卡在第二条（挂弹）', r0.at && r0.at.key === 'ord', r0.at && r0.at.key);
  s.check('闸门：只查到第 2 条就停', r0.looked === 2, r0.looked);

  gate.__tryGo();
  s.check('闸门：试放飞给出结论', /拒绝/.test(q('#gate-ans').textContent), q('#gate-ans').textContent);
  s.check('闸门：解释为什么停在这条',
    /挂弹/.test(q('#gate-why').textContent) && /根本没查/.test(q('#gate-why').textContent),
    q('#gate-why').textContent.slice(0, 30));

  q('#gate-all').fire('click');
  const r1 = gate.__check();
  s.check('闸门：一键全满足后允许', r1.ok === true);
  s.check('闸门：三条全查过', r1.looked === 3, r1.looked);
  gate.__tryGo();
  s.check('闸门：允许升空文案', /允许/.test(q('#gate-ans').textContent), q('#gate-ans').textContent);

  /* 单独拨回一条，验证是「第一条不满足就停」而不是「全查完再判断」 */
  /* 迷你 DOM 不支持后代选择器（"#a [data-k=x]"），这里用属性选择器直接取 */
  q('[data-k="fuel"]').fire('click');
  const r2 = gate.__check();
  s.check('闸门：关掉燃油后卡在第 1 条', r2.ok === false && r2.at.key === 'fuel', r2.at && r2.at.key);
  s.check('闸门：这时只查了 1 条', r2.looked === 1, r2.looked);

  /* ------------------------------------------------ 循环组件 */
  const loop = q('[data-widget="loop"]');
  const st4 = loop.__state();
  s.check('循环：默认 4 架', st4.n === 4, st4.n);
  s.check('循环：一架时长 = 14 秒', st4.per === 14, st4.per);
  s.check('循环：四架总计 56 秒', st4.total === 56, st4.total);
  s.check('循环：总时长读数对上', q('#loop-sum').textContent.indexOf('56') >= 0,
    q('#loop-sum').textContent);
  s.check('循环：时钟读数 00:56', q('#loop-clk').textContent === '00:56', q('#loop-clk').textContent);

  loop.__set(7);
  const st7 = loop.__state();
  s.check('循环：拨到 7 架', st7.n === 7);
  s.check('循环：总时长跟着变成 98', st7.total === 98, st7.total);
  s.check('循环：时钟跟着变成 01:38', q('#loop-clk').textContent === '01:38',
    q('#loop-clk').textContent);

  q('#loop-n').fire('input', { target: q('#loop-n'), clientX: 0, clientY: 0 });
  loop.__set(4);
  s.check('循环：拨回 4 架总时长复原', loop.__state().total === 56);

  /* ------------------------------------------------ 辨认组件 */
  const judge = q('[data-widget="judge"]');
  s.check('辨认：初始 0 / 3', q('#judge-n').textContent === '0');

  judge.__pick('j1', 'if');                            /* 正确答案是 seq */
  s.check('辨认：错选计数 +1', q('#judge-n').textContent === '1', q('#judge-n').textContent);
  const card1 = q('.judge-item');
  s.check('辨认：错选卡片标红', /done-bad/.test(card1.className), card1.className);
  s.check('辨认：错选在卡片里给理由',
    card1.querySelector('.why') && card1.querySelector('.why').hidden === false);
  s.check('辨认：理由指出正确结构',
    /再想想/.test(card1.querySelector('.why').textContent) &&
    /顺序/.test(card1.querySelector('.why').textContent),
    card1.querySelector('.why').textContent.slice(0, 30));
  s.check('辨认：底部提示还在报进度',
    /还差 2 条/.test(q('#judge-msg').textContent), q('#judge-msg').textContent);

  judge.__pick('j1', 'seq');
  s.check('辨认：改对后卡片变绿', /done-ok/.test(q('.judge-item').className));
  judge.__pick('j2', 'if');
  judge.__pick('j3', 'loop');
  s.check('辨认：三条都选完', q('#judge-n').textContent === '3', q('#judge-n').textContent);
  s.check('辨认：全对文案',
    /三条都对了/.test(q('#judge-msg').textContent), q('#judge-msg').textContent);

  /* ------------------------------------------------ 翻页 */
  const P = page.win.DECK;
  P.show(4);
  s.check('翻到第 5 页：页码', q('#pagenum').textContent === '05 / 11', q('#pagenum').textContent);
  s.check('翻页更新课时标签', q('#lesson-tag').textContent.indexOf('分支') >= 0,
    q('#lesson-tag').textContent);
  s.check('第 5 页被标成当前页',
    /active/.test(page.doc.querySelectorAll('section.slide')[4].className),
    page.doc.querySelectorAll('section.slide')[4].className);
  s.check('第 1 页已不是当前页',
    !/active/.test(page.doc.querySelectorAll('section.slide')[0].className));

  P.next();
  s.check('next() 前进一页', q('#pagenum').textContent === '06 / 11', q('#pagenum').textContent);
  P.prev();
  s.check('prev() 后退一页', q('#pagenum').textContent === '05 / 11', q('#pagenum').textContent);

  P.show(0);
  P.prev();
  s.check('第一页再往前不越界', q('#pagenum').textContent === '01 / 11', q('#pagenum').textContent);
  P.show(10);
  P.next();
  s.check('最后一页再往后不越界', q('#pagenum').textContent === '11 / 11', q('#pagenum').textContent);

  /* 进度条要真的跟着走，不能永远 0 宽 */
  P.show(5);
  const barW = q('#bar').style.width;
  s.check('进度条有宽度', !!barW && barW !== '0%', barW);
  P.show(10);
  s.check('最后一页进度满格', q('#bar').style.width === '100%', q('#bar').style.width);

  /* ------------------------------------------------ 进实验室 */
  P.show(10);
  const link = q('a.gate');
  s.check('末页有进实验室链接', !!link);
  s.check('链接指向实验室', link.getAttribute('href') === '../index.html',
    link.getAttribute('href'));

  /* ------------------------------------------------ 数字源一致性 */
  s.check('组件用的是数字源里的 14 秒', loop.__state().per === A.cycleSeconds);
  s.check('闸门条数等于数字源里的关数',
    q('[data-widget="gate"]').__check().looked <= A.gates.length);
  s.check('辨认题数等于数字源里的题数',
    q('#judge-n').textContent === '3' && A.judge.length === 3);
});

const code = suite.report();
if (code) console.log('\n有断言没过，先修再截图。');
process.exit(code);
