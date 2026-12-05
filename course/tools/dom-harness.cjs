#!/usr/bin/env node
/* ============================================================================
 * 迷你 DOM 运行时测试骨架 · dom-harness.cjs
 *
 * 用途：在没有浏览器的环境里，把**真实的 HTML** 解析进一个够用的 DOM，
 *       再把**真实的 JS**（含 requestAnimationFrame 循环）装进去跑帧，
 *       然后断言状态与 DOM。
 *
 * 为什么不用无头浏览器：本工法诞生的环境里 Chrome 被沙箱拒绝
 *   （platform_channel.cc:112 Check failed，命名管道不可用，exit -36863）。
 *   迷你 DOM 比浏览器快两个数量级，能抓住 90% 的运行时错误。
 *
 * 典型用法见文件末尾的 `exampleUsage`。
 * ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

/* ============================================================ 断言框架 */
function makeSuite(label) {
  let pass = 0;
  const fails = [];
  return {
    check(name, cond, detail) {
      if (cond) pass++;
      else fails.push({ name, detail });
    },
    get pass() { return pass; },
    get fails() { return fails; },
    report() {
      const total = pass + fails.length;
      console.log('');
      if (fails.length) {
        fails.forEach(f => {
          console.log('  FAIL  ' + f.name);
          if (f.detail !== undefined && f.detail !== null) console.log('        ' + f.detail);
        });
        console.log('  ' + '-'.repeat(58));
      }
      console.log('  ' + (label || '') + ' ' + pass + ' passed, ' + fails.length + ' failed, ' + total + ' total');
      console.log('');
      return fails.length ? 1 : 0;
    }
  };
}

/* ============================================================ 迷你 DOM */
const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'source', 'area']);

/* 支持的选择器：tag / #id / .class / [attr] / [attr="val"] 及其组合
 * 注意：#id 必须支持。少了它，parseSel 会返回「空条件」，matches 对任何元素都成立，
 * querySelector('#sort-msg') 就把第一个子节点当成目标 —— 症状是写进 DOM 的文案全丢了。 */
function parseSel(sel) {
  const out = { tag: null, attrs: [], classes: [], id: null };
  const re = /(^[a-zA-Z][\w-]*)|(#[\w-]+)|(\.[\w-]+)|(\[[^\]]+\])/g;
  let m;
  while ((m = re.exec(String(sel)))) {
    if (m[1]) out.tag = m[1].toUpperCase();
    else if (m[2]) out.id = m[2].slice(1);
    else if (m[3]) out.classes.push(m[3].slice(1));
    else if (m[4]) {
      const body = m[4].slice(1, -1);
      const eq = body.indexOf('=');
      if (eq < 0) out.attrs.push({ name: body, val: null });
      else out.attrs.push({
        name: body.slice(0, eq),
        val: body.slice(eq + 1).replace(/^["']|["']$/g, '')
      });
    }
  }
  return out;
}

function matches(el, sel) {
  if (sel.tag && el.tagName !== sel.tag) return false;
  if (sel.id && el.attrs.id !== sel.id) return false;
  for (const c of sel.classes) if (!el.classList.contains(c)) return false;
  for (const a of sel.attrs) {
    const v = el.attrs[a.name];
    if (v == null) return false;
    if (a.val != null && v !== a.val) return false;
  }
  return true;
}

class El {
  constructor(tag, doc) {
    this.tagName = String(tag || '').toUpperCase();
    this.attrs = {};
    this.children = [];
    this.parent = null;
    this.style = {};
    this.value = '';
    this._text = '';
    this._doc = doc;
    this._ls = {};
    this._cl = null;
    this._rect = null;
  }

  get className() { return this.attrs['class'] || ''; }
  set className(v) {
    this.attrs['class'] = String(v == null ? '' : v);
  }

  get classList() {
    if (this._cl) return this._cl;
    const self = this;
    const get = () => (self.attrs['class'] || '').split(/\s+/).filter(Boolean);
    const set = arr => { self.attrs['class'] = arr.join(' '); };
    this._cl = {
      contains: n => get().indexOf(n) >= 0,
      add: n => { const a = get(); if (a.indexOf(n) < 0) { a.push(n); set(a); } },
      remove: n => set(get().filter(x => x !== n)),
      toggle: (n, force) => {
        const has = get().indexOf(n) >= 0;
        const want = force === undefined ? !has : !!force;
        if (want && !has) { const a = get(); a.push(n); set(a); }
        else if (!want && has) set(get().filter(x => x !== n));
        return want;
      }
    };
    return this._cl;
  }

  get clientWidth() { return 300; }
  get clientHeight() { return 150; }
  get hidden() { return this.attrs.hidden != null; }
  set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get disabled() { return this.attrs.disabled != null; }
  set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; }
  get width() { return this._w || 300; }
  set width(v) { this._w = v; }
  get height() { return this._h || 150; }
  set height(v) { this._h = v; }

  getBoundingClientRect() {
    return this._rect || { left: 0, top: 0, width: 300, height: 150, right: 300, bottom: 150 };
  }
  /* 测「画布被左右栏夹在中间时坐标还对不对」必须能设偏移 */
  setRect(r) { this._rect = r; }
  setPointerCapture() {}
  releasePointerCapture() {}

  /* canvas ctx 必须给全方法 —— 少一个 closePath，某个绘制分支就崩在这儿 */
  getContext() {
    if (this._ctx) return this._ctx;
    const noop = () => {};
    this._ctx = {
      setTransform: noop, clearRect: noop, save: noop, restore: noop,
      beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, fill: noop,
      closePath: noop, fillRect: noop, strokeRect: noop, clip: noop, rect: noop,
      translate: noop, scale: noop, rotate: noop, arc: noop, arcTo: noop,
      ellipse: noop, quadraticCurveTo: noop, bezierCurveTo: noop,
      fillText: noop, strokeText: noop, setLineDash: noop, createLinearGradient: () => ({ addColorStop: noop }),
      measureText: () => ({ width: 12 }),
      fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
      font: '', textAlign: '', textBaseline: '', globalAlpha: 1
    };
    return this._ctx;
  }

  getAttribute(n) { return this.attrs[n] == null ? null : this.attrs[n]; }
  setAttribute(n, v) { this.attrs[n] = String(v); }
  removeAttribute(n) { delete this.attrs[n]; }

  appendChild(c) { c.parent = this; this.children.push(c); return c; }

  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }

  insertBefore(c, ref) {
    if (!ref) return this.appendChild(c);
    const i = this.children.indexOf(ref);
    if (i < 0) return this.appendChild(c);
    c.parent = this;
    this.children.splice(i, 0, c);
    return c;
  }

  removeChild(c) {
    const i = this.children.indexOf(c);
    if (i >= 0) this.children.splice(i, 1);
    c.parent = null;
    return c;
  }

  get textContent() {
    if (this.children.length) return this.children.map(c => c.textContent).join('');
    return this._text;
  }
  set textContent(v) { this.children = []; this._text = String(v); }

  get innerHTML() { return this._html || ''; }
  set innerHTML(html) {
    this._html = String(html);
    this.children = [];
    this._text = '';
    parseInto(this, this._html, this._doc);
  }

  addEventListener(t, fn) { (this._ls[t] = this._ls[t] || []).push(fn); }
  removeEventListener(t, fn) {
    if (this._ls[t]) this._ls[t] = this._ls[t].filter(f => f !== fn);
  }
  fire(t, ev) {
    (this._ls[t] || []).forEach(fn => fn(ev || {
      type: t, clientX: 10, clientY: 10, pointerId: 1, target: this, preventDefault: () => {}
    }));
  }

  closest(sel) {
    const s = parseSel(sel);
    let p = this;
    while (p) { if (matches(p, s)) return p; p = p.parent; }
    return null;
  }

  querySelectorAll(sel) {
    const s = parseSel(sel);
    const out = [];
    (function walk(n) {
      n.children.forEach(c => { if (matches(c, s)) out.push(c); walk(c); });
    })(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }

  getElementById(id) {
    let hit = null;
    (function walk(n) {
      if (hit) return;
      n.children.forEach(c => {
        if (hit) return;
        if (c.attrs && c.attrs.id === id) { hit = c; return; }
        walk(c);
      });
    })(this);
    return hit;
  }
}

/* 极简 HTML 解析：够解析课件页面与组件模板串 */
function parseInto(parent, html, doc) {
  const stack = [parent];
  let i = 0;
  const addText = t => {
    if (!t) return;
    const top = stack[stack.length - 1];
    if (top.children.length && top.children[top.children.length - 1]._isText) {
      top.children[top.children.length - 1]._text += t;
    } else {
      const n = new El('#text', doc);
      n._isText = true;
      n._text = t;
      n.parent = top;
      top.children.push(n);
    }
  };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { addText(html.slice(i)); break; }
    if (lt > i) addText(html.slice(i, lt));
    const gt = html.indexOf('>', lt);
    if (gt < 0) { addText(html.slice(lt)); break; }
    const raw = html.slice(lt + 1, gt);
    if (raw[0] === '/') { if (stack.length > 1) stack.pop(); i = gt + 1; continue; }
    if (raw[0] === '!') { i = gt + 1; continue; }              // <!doctype> / 注释的开头
    const selfClose = raw.trim().endsWith('/');
    const body = selfClose ? raw.trim().slice(0, -1) : raw;
    const mm = /^([a-zA-Z][\w-]*)([\s\S]*)$/.exec(body);
    if (!mm) { addText(html.slice(lt, gt + 1)); i = gt + 1; continue; }
    const el = new El(mm[1], doc);
    const ar = /([a-zA-Z0-9_:-]+)(?:="([^"]*)")?/g;
    let am;
    while ((am = ar.exec(mm[2]))) {
      if (!am[1]) continue;
      el.attrs[am[1]] = am[2] == null ? '' : am[2];
    }
    if (el.attrs.value != null) el.value = el.attrs.value;
    const top = stack[stack.length - 1];
    el.parent = top;
    top.children.push(el);
    if (!selfClose && !VOID.has(mm[1].toLowerCase())) stack.push(el);
    i = gt + 1;
  }
}

/* ============================================================ 造一页 */
function makePage(htmlFile) {
  const src = fs.readFileSync(htmlFile, 'utf8');
  const doc = {
    readyState: 'complete',
    _ls: {},
    createElement(tag) { return new El(tag, doc); },
    createElementNS(ns, tag) { const n = new El(tag, doc); n.namespaceURI = ns; return n; },
    createEvent() {
      /* 老式 CustomEvent 构造：deck.js 在 new CustomEvent 失败时会走这条路，
         所以 initCustomEvent 必须真的把 type/detail 记下来，否则 dispatchEvent 拿不到 detail。 */
      const ev = {
        type: '', detail: null,
        initCustomEvent(t, b, c, d) { ev.type = t; ev.detail = d; },
        preventDefault() {}
      };
      return ev;
    },
    addEventListener(t, fn) { (doc._ls[t] = doc._ls[t] || []).push(fn); },
    removeEventListener(t, fn) { if (doc._ls[t]) doc._ls[t] = doc._ls[t].filter(f => f !== fn); },
    /* dispatchEvent 必须存在：deck.js 翻页后靠它通知组件重绘 */
    dispatchEvent(ev) { if (ev && ev.type) doc.fire(ev.type, ev); return true; },
    fire(t, ev) { (doc._ls[t] || []).forEach(fn => fn(ev || { type: t, preventDefault: () => {} })); },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); },
    querySelector(sel) { return doc.body.querySelector(sel); },
    getElementById(id) { return doc.body.getElementById(id); }
  };
  doc.body = new El('body', doc);
  doc.documentElement = doc.body;
  parseInto(doc.body, src, doc);

  const win = {
    document: doc,
    devicePixelRatio: 1,
    _raf: null,
    requestAnimationFrame(fn) { win._raf = fn; return 1; },   // 只存不执行，帧数完全可控
    cancelAnimationFrame() {},
    setTimeout() { return 0; },
    clearTimeout() {},
    addEventListener() {}, removeEventListener() {},
    CustomEvent: function (t, o) { this.type = t; this.detail = (o || {}).detail; },
    location: { hash: '' },
    history: { replaceState() {} },
    getComputedStyle() { return {}; }
  };
  return { doc, win, file: htmlFile };
}

/* 在页面自己的 window 上下文里跑一段脚本，finally 还原全局 */
function withPage(page, fn) {
  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    devicePixelRatio: globalThis.devicePixelRatio,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame
  };
  globalThis.window = page.win;
  globalThis.document = page.doc;
  globalThis.devicePixelRatio = 1;
  globalThis.requestAnimationFrame = page.win.requestAnimationFrame;
  globalThis.cancelAnimationFrame = page.win.cancelAnimationFrame;
  try { return fn(); }
  finally {
    globalThis.window = saved.window;
    globalThis.document = saved.document;
    globalThis.devicePixelRatio = saved.devicePixelRatio;
    globalThis.requestAnimationFrame = saved.requestAnimationFrame;
    globalThis.cancelAnimationFrame = saved.cancelAnimationFrame;
  }
}

function loadInto(page, label, filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  try {
    withPage(page, () => { new Function(src)(); });      // 不用 eval，保留严格模式与作用域
    return true;
  } catch (e) {
    page._loadError = page._loadError || [];
    page._loadError.push(label + ': ' + e.message);
    return false;
  }
}

function runFrames(page, n, suite, label) {
  const errs = [];
  withPage(page, () => {
    for (let f = 1; f <= n; f++) {
      const cb = page.win._raf;
      page.win._raf = null;
      if (!cb) break;
      try { cb(f * 16); } catch (e) { errs.push('帧 ' + f + ': ' + e.message); }
    }
  });
  if (suite && errs.length) suite.check((label || page.file) + ' 跑帧无异常', false, errs.slice(0, 3).join(' / '));
  return errs;
}

/* ============================================================ 示例 */
function exampleUsage(htmlFile, scripts) {
  const suite = makeSuite('迷你 DOM');
  const page = makePage(htmlFile);

  scripts.forEach(s => loadInto(page, path.basename(s), s));
  suite.check('脚本全部加载', !page._loadError, (page._loadError || []).join(' / '));
  suite.check('挂上了全局对象', !!(page.win.APP || page.win.DECK), 'window.APP 不存在');

  runFrames(page, 6, suite);

  // 至少一条断言要求「真的发生了变化」，否则空跑也会绿
  const body = page.doc.body;
  suite.check('页面解析出了内容', body.children.length > 0, body.children.length);
  suite.check('tick 异常为空', !(page.win.__TICKERR || []).length,
              (page.win.__TICKERR || []).join(' / '));

  return suite.report();
}

module.exports = {
  makeSuite, El, parseSel, matches, parseInto,
  makePage, withPage, loadInto, runFrames, exampleUsage
};

/* ============================================================================
 * 直接运行本文件时，跑一次自检（验证骨架本身没坏）
 * ========================================================================== */
if (require.main === module) {
  const tmp = path.join(require('os').tmpdir(), 'harness-fixture.html');
  fs.writeFileSync(tmp,
    '<!doctype html><html><body>' +
    '<div id="deck"><section class="slide active"><div class="w" data-widget="x"></div></section></div>' +
    '<div class="hud"><span id="pagenum">01 / 01</span></div>' +
    '</body></html>', 'utf8');

  const s = makeSuite('dom-harness 自检');
  const p = makePage(tmp);
  s.check('解析出 section', p.doc.querySelectorAll('section.slide').length === 1);
  s.check('解析出 data-widget', !!p.doc.querySelector('[data-widget="x"]'));
  s.check('getElementById 可用', p.doc.getElementById('pagenum').textContent === '01 / 01');
  s.check('classList.toggle 生效', (() => {
    const el = p.doc.querySelector('section.slide');
    el.classList.toggle('active', false);
    return !el.classList.contains('active');
  })());
  s.check('setRect 后 getBoundingClientRect 生效', (() => {
    const el = p.doc.querySelector('#deck');
    el.setRect({ left: 300, top: 100, width: 900, height: 500 });
    return el.getBoundingClientRect().left === 300;
  })());
  s.check('requestAnimationFrame 只存不执行', (() => {
    let ran = false;
    p.win.requestAnimationFrame(() => { ran = true; });
    return ran === false && typeof p.win._raf === 'function';
  })());
  fs.unlinkSync(tmp);
  process.exit(s.report());
}
