import { PROFESSIONS, YEAR, routeFor, DEFAULT_TOP, rating } from './data.js';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function newState({ profession, names, startMonth }) {
  const prof = PROFESSIONS.find((p) => p.id === profession);
  const start = Date.UTC(YEAR, startMonth, 1);
  return {
    v: 1,
    profession,
    mult: prof.mult,
    money: prof.money,
    party: names.map((name) => ({ name, alive: true, ill: null, illDays: 0, treated: false })),
    health: 0,
    oxen: 0, food: 0, clothing: 0, shots: 0, wheel: 0, axle: 0, tongue: 0, quinine: 0,
    start,
    day: 0,
    miles: 0,
    branch: null,
    next: 1, // index into route of the next node
    at: 0, // index of node where the wagon is stopped, or -1 on the trail
    pace: 1,
    rations: 1,
    weather: { temp: [25, 29, 40, 55, 67, 77, 81, 79, 71, 59, 45, 31][startMonth], kind: 'clear' },
    wet: startMonth <= 3 ? 3 : 1,
    mud: startMonth <= 3 ? 4 : 1,
    snow: startMonth === 2 ? 3 : 0,
    starving: false,
    broken: null,
    hunted: {},
    fished: {},
    flags: { beforePanic: Date.UTC(YEAR, 4, 20) > start },
    talkIdx: {},
    deaths: [],
    crossed: {},
  };
}

export function dateOf(s, extraDays = 0) { return new Date(s.start + (s.day + extraDays) * 86400000); }
export function fmtDate(d) { return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; }
export function month(s) { return dateOf(s).getUTCMonth(); }
export function route(s) { return routeFor(s.branch); }
export function nextNode(s) { return route(s)[s.next]; }
export function currentNode(s) { return s.at >= 0 ? route(s)[s.at] : null; }
// The stretch of trail the wagon is on (described by the node it leads to).
export function segment(s) {
  const r = route(s);
  if (s.at >= 0 && s.at + 1 < r.length) return r[s.at + 1];
  return r[Math.min(s.next, r.length - 1)];
}
export function alive(s) { return s.party.filter((p) => p.alive); }
export function leader(s) { return s.party[0]; }
export function sickCount(s) { return s.party.filter((p) => p.alive && p.ill).length; }

export function healthLabel(h) {
  if (h < 35) return 'good';
  if (h < 70) return 'fair';
  if (h < 105) return 'poor';
  return 'very poor';
}

export function money(n) {
  const neg = n < 0;
  const v = Math.abs(n);
  return (neg ? '-' : '') + '$' + v.toFixed(2);
}

export function plural(n, one, many = one + 's') { return `${n} ${n === 1 ? one : many}`; }

// ---- persistence ----
const SAVE = 'wt-save-v1';
const TOMB = 'wt-tombstones-v1';
const TOP = 'wt-top-v1';

function store() { try { return window.localStorage; } catch { return null; } }

export function save(s) { const ls = store(); if (!ls) return; try { ls.setItem(SAVE, JSON.stringify(s)); } catch { /* full */ } }
export function load() {
  const ls = store(); if (!ls) return null;
  try { const s = JSON.parse(ls.getItem(SAVE)); return s && s.v === 1 ? s : null; } catch { return null; }
}
export function clearSave() { const ls = store(); if (ls) try { ls.removeItem(SAVE); } catch { /* ignore */ } }

export function tombstones() {
  const ls = store(); if (!ls) return [];
  try { return JSON.parse(ls.getItem(TOMB)) || []; } catch { return []; }
}
export function addTombstone(t) {
  const ls = store(); if (!ls) return;
  const all = tombstones().filter((x) => !(x.branch === t.branch && x.mile === t.mile));
  all.push(t);
  try { ls.setItem(TOMB, JSON.stringify(all.slice(-20))); } catch { /* ignore */ }
}

export function topTen() {
  const ls = store();
  let list = null;
  if (ls) try { list = JSON.parse(ls.getItem(TOP)); } catch { list = null; }
  return Array.isArray(list) && list.length ? list : DEFAULT_TOP.slice();
}
export function qualifies(score) { const t = topTen(); return t.length < 10 || score > t[t.length - 1].score; }
export function addTop(name, score) {
  const t = topTen();
  t.push({ name, score, rating: rating(score) });
  t.sort((a, b) => b.score - a.score);
  const ls = store();
  if (ls) try { ls.setItem(TOP, JSON.stringify(t.slice(0, 10))); } catch { /* ignore */ }
}
export function resetTop() { const ls = store(); if (ls) try { ls.removeItem(TOP); } catch { /* ignore */ } }
