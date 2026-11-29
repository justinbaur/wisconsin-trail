import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { PACES, RATIONS, routeFor, MAP_XY, COMMON, BRANCHES } from '../game/data.js';
import { dateOf, fmtDate, healthLabel, route, alive, money, plural, nextNode } from '../game/state.js';
import { advanceDay, weatherLabel, makeTrade, acceptTrade, itemLabel, ILLNESS } from '../game/sim.js';
import { drawMap } from '../gfx/scenes.js';
import { resolveOption } from '../game/choices.js';
import { runGame } from './minigames.js';

const { esc } = ui;

export function statusHTML(s) {
  const nx = nextNode(s);
  const rows = [
    ['Date:', fmtDate(dateOf(s))],
    ['Weather:', weatherLabel(s)],
    ['Health:', healthLabel(s.health)],
    ['Food:', `${Math.floor(s.food)} pounds`],
  ];
  if (nx && s.at === -1) rows.push(['Next landmark:', `${nx.mile - s.miles} miles`]);
  rows.push(['Miles traveled:', `${s.miles} miles`]);
  return `<div class="status">${rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${esc(v)}</span>`).join('')}</div>`;
}

export function playSfx(name) {
  if (!name) return;
  if (name === 'death') audio.play(audio.DIRGE, 90);
  else if (audio.sfx[name]) audio.sfx[name]();
}

// Show a list of sim messages, then wait.
export async function showMsgs(msgs, { clearFirst = true } = {}) {
  if (!msgs.length) return;
  if (clearFirst) ui.clear();
  for (const m of msgs) {
    ui.line(esc(m.text), (m.cls || '') + (m.big ? ' box' : ''));
    playSfx(m.sfx);
  }
  await ui.pause();
}

// Advance one day with full handling of choices and lost days.
// Returns { res, msgs, dead }
export async function stepDay(s, mode) {
  const res = advanceDay(s, { mode });
  let msgs = res.msgs.slice();
  let played = false;
  if (res.choice) {
    if (msgs.length) await showMsgs(msgs);
    msgs = [];
    ui.clear();
    ui.line(esc(res.choice.text));
    ui.line('');
    const opts = res.choice.options.map((o, i) => ({ label: esc(o.label), value: i, disabled: !!o.disabled }));
    const idx = await ui.menu(opts, { prompt: 'What will you do?' });
    const o = await resolveOption(s, res.choice.options[idx], Math.random, async (game) => { played = true; return runGame(game, s); });
    if (played) ui.setMode(mode === 'travel' ? 'split' : 'text');
    msgs = o.msgs.slice();
    res.lostDays += o.lostDays || 0;
    for (let i = 0; i < (o.restDays || 0) && s.party[0].alive; i++) msgs.push(...advanceDay(s, { mode: 'rest' }).msgs);
    if (o.arrived != null) res.arrived = o.arrived;
  }
  for (let i = 0; i < res.lostDays && s.party[0].alive; i++) {
    const r2 = advanceDay(s, { mode: 'wait' });
    msgs.push(...r2.msgs);
  }
  const dead = !s.party[0].alive;
  return { res, msgs, dead, played };
}

// Pass n days (rest, hunting, trading...). Returns false if the leader died.
export async function passDays(s, n, mode) {
  const all = [];
  for (let i = 0; i < n; i++) {
    const { msgs, dead } = await stepDay(s, mode);
    all.push(...msgs);
    if (dead) { await showMsgs(all); return false; }
  }
  if (all.length) await showMsgs(all);
  return true;
}

export async function suppliesScreen(s) {
  ui.setMode('text');
  ui.clear();
  ui.line('Your Supplies', 'bar');
  const items = [
    ['oxen', s.oxen],
    ['sets of clothing', s.clothing],
    ['shots of powder', s.shots],
    ['wagon wheels', s.wheel],
    ['wagon axles', s.axle],
    ['wagon tongues', s.tongue],
    ['bottles of quinine', s.quinine],
    ['pounds of food', Math.floor(s.food)],
    ['money left', money(s.money)],
  ];
  ui.block(`<div class="status">${items.map(([k, v]) => `<span class="k">${k}</span><span class="v">${v}</span>`).join('')}</div>`);
  if (s.broken) ui.line(`<span class="c12">Your wagon ${s.broken} is broken. You need a spare.</span>`, 'center');
  ui.line('');
  ui.line('Your Party', 'title');
  ui.block(`<div class="grid2">${s.party.map((p, i) => {
    const st = !p.alive ? '<span class="c8">dead</span>' : p.ill ? `<span class="c12">${ILLNESS[p.ill].name}</span>` : '<span class="c10">well</span>';
    return `<div>${esc(p.name)}${i === 0 ? ' <span class="c8">(leader)</span>' : ''}: ${st}</div>`;
  }).join('')}</div>`);
  await ui.pause();
}

export async function paceScreen(s) {
  ui.setMode('text');
  ui.clear();
  ui.line('Change Pace', 'bar');
  ui.line(`The current pace is <span class="c15">${PACES[s.pace]}</span>.`);
  ui.line('');
  ui.block(`<span class="c15">steady</span>: About 8 hours a day, with rests. The party stays fit.
<span class="c15">strenuous</span>: 12 hours a day, starting at sunrise. The party grows tired.
<span class="c15">grueling</span>: 16 hours a day, from sunrise to dark. Health suffers.`);
  ui.line('');
  const v = await ui.menu(['a steady pace', 'a strenuous pace', 'a grueling pace', 'keep the current pace'], { prompt: 'Change the pace to:', escValue: 3 });
  if (v < 3) s.pace = v + 1;
}

export async function rationsScreen(s) {
  ui.setMode('text');
  ui.clear();
  ui.line('Change Food Rations', 'bar');
  ui.line(`The current ration is <span class="c15">${RATIONS[s.rations]}</span>.`);
  ui.line('');
  ui.block(`<span class="c15">filling</span>: Meals are large and generous. (3 lb a person each day)
<span class="c15">meager</span>: Meals are small, but adequate. (2 lb a person each day)
<span class="c15">bare bones</span>: Meals are very small. Everyone stays hungry. (1 lb)`);
  ui.line('');
  const v = await ui.menu(['filling', 'meager', 'bare bones', 'keep the current ration'], { prompt: 'Change the food ration to:', escValue: 3 });
  if (v < 3) s.rations = v + 1;
}

export async function restScreen(s) {
  ui.setMode('text');
  ui.clear();
  ui.line('Stop to Rest', 'bar');
  ui.line('Resting lets your party regain its health and helps the sick recover.');
  const n = await ui.number('How many days would you like to rest? (0-9)', 0, 9, 2);
  if (!n) return true;
  ui.clear();
  ui.line(`You rest for ${plural(n, 'day')}...`);
  await ui.wait(500);
  const ok = await passDays(s, n, 'rest');
  return ok;
}

export async function tradeScreen(s) {
  ui.setMode('text');
  for (;;) {
    ui.clear();
    ui.line('Attempt to Trade', 'bar');
    const t = makeTrade(s);
    ui.line('You spend a day looking for someone to trade with.');
    ui.line('');
    if (!t) {
      ui.line('You have nothing anyone wants to trade for.');
    } else {
      ui.line(`${esc(t.who)} offers <span class="c15">${itemLabel(t.give, t.giveQty)}</span> in exchange for <span class="c15">${itemLabel(t.want, t.wantQty)}</span>.`);
      ui.line(`<span class="dim">(You have ${itemLabel(t.want, s[t.want])}.)</span>`);
      ui.line('');
      const yes = await ui.yesNo('Are you willing to trade?');
      if (yes) { acceptTrade(s, t); audio.sfx.good(); ui.line('<span class="c10">The trade is made.</span>'); }
    }
    const ok = await passDays(s, 1, 'activity');
    if (!ok) return false;
    if (!t) await ui.pause();
    ui.clear();
    ui.line('Attempt to Trade', 'bar');
    const again = await ui.yesNo('Look for another trade?');
    if (!again) return true;
  }
}

export async function talkScreen(s, node) {
  const idx = s.talkIdx[node.id] || 0;
  const q = node.talk[idx % node.talk.length];
  s.talkIdx[node.id] = idx + 1;
  ui.setMode('split');
  ui.clear();
  ui.line(`${esc(q.who)} tells you:`, 'c14');
  ui.block(`"${esc(q.text)}"`, 'box');
  await ui.pause();
}

const LABEL_POS = {
  foxriver: ['c', 9], milwaukee: ['r', -6], madison: ['c', -9], bluemounds: ['c', 9], mineralpoint: ['c', 9],
  rockriver: ['c', -9], greenbay: ['l', 0],
};

export async function mapScreen(s) {
  ui.setMode('full');
  ui.clear();
  const routes = [];
  const traveled = s.miles;
  if (s.branch) routes.push({ nodes: routeFor(s.branch), traveled });
  else {
    routes.push({ nodes: COMMON, traveled });
    routes.push({ nodes: [COMMON[COMMON.length - 1], ...BRANCHES.west.nodes], traveled: -1 });
    routes.push({ nodes: [COMMON[COMMON.length - 1], ...BRANCHES.north.nodes], traveled: -1 });
  }
  const labels = [];
  const seen = new Set();
  for (const r of routes) for (const n of r.nodes) {
    if (seen.has(n.id) || n.id === 'milwaukeeriver' || n.id === 'foxgb') continue;
    seen.add(n.id);
    const [x, y] = MAP_XY[n.id];
    const [side, dy] = LABEL_POS[n.id] || [x > 200 ? 'l' : 'r', 0];
    const dx = side === 'l' ? -4 : side === 'r' ? 4 : 0;
    const tx = side === 'l' ? '-100%' : side === 'r' ? '0' : '-50%';
    labels.push(`<div class="hud-label" style="left:${((x + dx) / 320) * 100}%;top:${((y + dy) / 240) * 100}%;transform:translate(${tx},-50%)">${esc(n.name)}</div>`);
  }
  const big = (txt, x, y, c = 'c11') => `<div class="hud-label ${c}" style="left:${x / 3.2}%;top:${y / 2.4}%;font-size:3.2cqw">${txt}</div>`;
  ui.hud(labels.join('') +
    big('LAKE MICHIGAN', 286, 150) + big('WISCONSIN TERRITORY', 70, 66, 'c14') + big('ILLINOIS', 110, 200, 'c14') +
    big('Green Bay', 252, 18, 'c11') + `<div class="hud-row" style="bottom:2%"><span>${esc(fmtDate(dateOf(s)))}</span><span class="blink">${ui.CONTINUE_MSG}</span></div>`);
  ui.animate((dt, t) => drawMap(ui.g, s, t, routes));
  await ui.pause('', { silent: true });
  ui.stopAnim();
  ui.hud('');
}

export function isAlive(s) { return s.party[0].alive; }
export { route, alive };
