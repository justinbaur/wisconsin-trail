// DOM text console + canvas stage. All prompts are promise based so game
// flow reads top-to-bottom like the old BASIC programs.
import * as audio from './audio.js';

const monitor = document.getElementById('monitor');
const textEl = document.getElementById('text');
const hudEl = document.getElementById('hud');
export const canvas = document.getElementById('scene');
export const g = canvas.getContext('2d', { alpha: false });

export const touch = window.matchMedia('(pointer: coarse)').matches;
export const CONTINUE_MSG = touch ? 'Tap to continue' : 'Press SPACE BAR to continue';

// ---- keyboard / pointer state (for mini-games) ----
export const keys = new Set();
let handler = null;

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.target && e.target.tagName === 'INPUT') return;
  keys.add(e.key);
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  if (handler) handler(e);
});
window.addEventListener('keyup', (e) => keys.delete(e.key));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });

export function setKeyHandler(fn) { handler = fn; }

// ---- modes ----
export function setMode(mode) {
  monitor.dataset.mode = mode;
  const h = mode === 'split' ? 128 : 240;
  if (canvas.width !== 320 || canvas.height !== h) {
    canvas.width = 320;
    canvas.height = h;
  }
  g.imageSmoothingEnabled = false;
}

// ---- text ----
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function clear() { textEl.innerHTML = ''; }
export function line(html = '', cls = '') {
  const d = document.createElement('div');
  d.className = 'ln ' + cls;
  d.innerHTML = html;
  textEl.append(d);
  return d;
}
export function block(html, cls = '') {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  textEl.append(d);
  return d;
}
export function hud(html = '') { hudEl.innerHTML = html; }
export const hudEl_ = hudEl;

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Wait for space/enter/click. Resolves on next tick so the triggering
// event can't leak into the next prompt.
export function pause(msg = CONTINUE_MSG, { silent = false } = {}) {
  return new Promise((resolve) => {
    const d = silent ? null : line(`<span class="blink">${msg}</span>`, 'press');
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      handler = null;
      monitor.removeEventListener('pointerdown', onPtr);
      audio.sfx.click();
      setTimeout(() => { if (d) d.remove(); resolve(); }, 0);
    };
    const onPtr = (e) => { if (e.target.closest && e.target.closest('.hud-btn')) return; finish(); };
    handler = (e) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') finish();
    };
    setTimeout(() => monitor.addEventListener('pointerdown', onPtr), 0);
  });
}

// options: array of strings or {label, value, disabled}
export function menu(options, { prompt = 'What is your choice?', escValue, numbered = true } = {}) {
  const opts = options.map((o, i) => (typeof o === 'string' ? { label: o, value: i } : { value: i, ...o }));
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'menu';
    if (opts.length > 6 && monitor.dataset.mode === 'split' && !window.matchMedia('(orientation: portrait)').matches) {
      wrap.classList.add('cols');
      wrap.style.gridTemplateRows = `repeat(${Math.ceil(opts.length / 2)}, auto)`;
    }
    const btns = [];
    let sel = -1;
    opts.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.type = 'button';
      b.innerHTML = (numbered ? `<span class="n">${i + 1}.</span>` : '') + o.label;
      if (o.disabled) b.disabled = true;
      b.addEventListener('click', () => choose(i));
      b.addEventListener('pointerenter', () => highlight(i));
      wrap.append(b);
      btns.push(b);
    });
    textEl.append(wrap);
    const p = line(`${prompt} <span class="buf c15"></span><span class="cursor">_</span>`, 'prompt');
    const bufEl = p.querySelector('.buf');
    let buf = '';
    let timer = null;
    let done = false;

    function highlight(i) {
      if (sel >= 0 && btns[sel]) btns[sel].classList.remove('sel');
      sel = i;
      if (sel >= 0 && btns[sel]) btns[sel].classList.add('sel');
    }
    function choose(i) {
      if (done || i < 0 || i >= opts.length || opts[i].disabled) return;
      done = true;
      handler = null;
      clearTimeout(timer);
      audio.sfx.select();
      bufEl.textContent = String(i + 1);
      setTimeout(() => resolve(opts[i].value), 0);
    }
    function tryBuf(force) {
      const n = parseInt(buf, 10);
      if (!buf) return;
      const longer = opts.some((_, i) => String(i + 1).length > buf.length && String(i + 1).startsWith(buf));
      if ((force || !longer) && n >= 1 && n <= opts.length && !opts[n - 1].disabled) { choose(n - 1); return; }
      if (force || (!longer && (n < 1 || n > opts.length))) { buf = ''; bufEl.textContent = ''; audio.sfx.bad(); }
    }
    handler = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        buf += e.key;
        bufEl.textContent = buf;
        clearTimeout(timer);
        tryBuf(false);
        if (!done && buf) timer = setTimeout(() => tryBuf(true), 600);
      } else if (e.key === 'Backspace') {
        buf = buf.slice(0, -1);
        bufEl.textContent = buf;
      } else if (e.key === 'Enter') {
        if (buf) tryBuf(true);
        else if (sel >= 0) choose(sel);
      } else if (e.key === 'ArrowDown') {
        let i = sel;
        do { i = (i + 1) % opts.length; } while (opts[i].disabled && i !== sel);
        highlight(i);
      } else if (e.key === 'ArrowUp') {
        let i = sel < 0 ? 0 : sel;
        do { i = (i - 1 + opts.length) % opts.length; } while (opts[i].disabled && i !== sel);
        highlight(i);
      } else if (e.key === 'Escape' && escValue !== undefined) {
        done = true;
        handler = null;
        setTimeout(() => resolve(escValue), 0);
      }
    };
  });
}

export function prompt(label, { max = 14, def = '', numeric = false } = {}) {
  return new Promise((resolve) => {
    const p = line(`${label} `, 'prompt');
    const inp = document.createElement('input');
    inp.maxLength = max;
    inp.value = def;
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    if (numeric) { inp.inputMode = 'numeric'; inp.pattern = '[0-9]*'; }
    p.append(inp);
    const ok = document.createElement('button');
    ok.className = 'opt';
    ok.type = 'button';
    ok.style.display = 'inline';
    ok.style.width = 'auto';
    ok.style.marginLeft = '1ch';
    ok.textContent = '[OK]';
    p.append(ok);
    handler = null;
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      audio.sfx.select();
      const v = inp.value.trim();
      inp.disabled = true;
      ok.remove();
      setTimeout(() => resolve(v), 0);
    };
    inp.addEventListener('keydown', (e) => {
      audio.unlock();
      if (e.key === 'Enter') { e.preventDefault(); finish(); }
    });
    ok.addEventListener('click', finish);
  });
}

export async function number(label, min, max, def = '') {
  for (;;) {
    const v = await prompt(label, { max: 6, numeric: true, def: String(def) });
    const n = v === '' ? 0 : parseInt(v, 10);
    if (Number.isFinite(n) && n >= min && n <= max && /^\d*$/.test(v)) return n;
    line(`<span class="c12">Please enter a number from ${min} to ${max}.</span>`);
  }
}

export function yesNo(question) {
  return new Promise((resolve) => {
    const p = line(`${question} `, 'prompt');
    const mk = (txt, val) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.type = 'button';
      b.style.display = 'inline';
      b.style.width = 'auto';
      b.style.marginRight = '2ch';
      b.innerHTML = txt;
      b.addEventListener('click', () => done(val));
      p.append(b);
    };
    mk('<span class="c15">[Y]</span>es', true);
    mk('<span class="c15">[N]</span>o', false);
    let fin = false;
    function done(v) {
      if (fin) return;
      fin = true;
      handler = null;
      audio.sfx.select();
      setTimeout(() => resolve(v), 0);
    }
    handler = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'y') done(true);
      else if (k === 'n') done(false);
    };
  });
}

// ---- animation loop: one active at a time ----
let animId = 0;
export function animate(fn) {
  const id = ++animId;
  let last = performance.now();
  const step = (t) => {
    if (id !== animId) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    fn(dt, t / 1000);
    if (id === animId) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return id;
}
export function stopAnim() { animId++; }

// Pointer position in canvas pixel coordinates.
export function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * canvas.width,
    y: ((e.clientY - r.top) / r.height) * canvas.height,
  };
}
