import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { BRANCHES } from '../game/data.js';
import {
  dateOf, fmtDate, route, currentNode, segment, save, tombstones, money, plural, healthLabel, month,
} from '../game/state.js';
import { riverInfo, crossRiver, crossRiverSkill, crossingGame, weatherLabel, frozen } from '../game/sim.js';
import { actionOn, playSteer } from './minigames.js';
import { drawTravel, drawLandmark, drawRiver, drawGraveScene, sceneSeason } from '../gfx/scenes.js';
import {
  statusHTML, showMsgs, stepDay, passDays, suppliesScreen, paceScreen, rationsScreen, restScreen,
  tradeScreen, talkScreen, mapScreen,
} from './common.js';
import { storeScreen } from './store.js';
import { huntScreen } from './hunt.js';
import { fishScreen } from './fish.js';
import { finishScreen, gameOverScreen } from './ending.js';
import { PACES } from '../game/data.js';

const { esc } = ui;
const monitor = document.getElementById('monitor');
// ?fast in the URL speeds up travel (handy for testing).
const DAY_SECONDS = new URLSearchParams(location.search).has('fast') ? 0.12 : 1.1;

export async function journey(s) {
  for (;;) {
    save(s);
    if (!s.party[0].alive) return gameOverScreen(s);
    if (s.at >= 0) {
      const node = currentNode(s);
      if (node.kind === 'end') return finishScreen(s, node);
      const act = await nodeMenu(s, node);
      if (act === 'quit') return 'quit';
      if (act === 'leave') s.at = -1;
      continue;
    }
    const r = await travelScreen(s);
    if (r === 'menu') {
      const a = await trailMenu(s);
      if (a === 'quit') return 'quit';
    }
  }
}

// ---------------- Travel animation ----------------
function travelScreen(s) {
  ui.setMode('split');
  const render = () => {
    ui.clear();
    ui.block(statusHTML(s));
    ui.line(`<span class="blink">${ui.touch ? 'Tap' : 'Press ENTER'} to size up the situation</span>`, 'press');
  };
  render();
  if (s.oxen <= 0) {
    return (async () => {
      ui.clear();
      ui.line('<span class="c12">You have no oxen to pull your wagon. You must trade for oxen before you can go on.</span>');
      await ui.pause();
      return 'menu';
    })();
  }
  return new Promise((resolve) => {
    let scroll = 0, frame = 0, ft = 0, dayT = 0, busy = false, wantMenu = false, moving = true, done = false;
    const onPtr = () => { if (!busy) wantMenu = true; };
    const listen = () => {
      ui.setKeyHandler((e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') wantMenu = true; });
      setTimeout(() => { if (!done) monitor.addEventListener('pointerdown', onPtr); }, 0);
    };
    const finish = (v) => {
      if (done) return;
      done = true;
      ui.stopAnim();
      monitor.removeEventListener('pointerdown', onPtr);
      ui.setKeyHandler(null);
      setTimeout(() => resolve(v), 0);
    };
    function tick(dt, t) {
      if (!busy && moving) {
        scroll += dt * 26;
        ft += dt;
        if (ft > 0.25) { ft = 0; frame++; if (frame % 2) audio.sfx.step(); }
        dayT += dt;
      }
      drawTravel(ui.g, s, scroll, frame, moving && !busy, t);
      if (busy || done) return;
      if (wantMenu) { finish('menu'); return; }
      if (dayT >= DAY_SECONDS) { dayT = 0; busy = true; doDay(); }
    }
    async function doDay() {
      const prevMiles = s.miles;
      monitor.removeEventListener('pointerdown', onPtr);
      const { res, msgs, dead, played } = await stepDay(s, 'travel');
      if (played) { ui.setMode('split'); ui.animate(tick); }
      render();
      if (msgs.length) {
        moving = false;
        await showMsgs(msgs);
        moving = true;
        render();
      }
      if (dead) { finish('dead'); return; }
      // graves left by earlier travelers in this browser
      const seen = s.flags.seenGraves || [];
      for (const tb of tombstones()) {
        const onRoute = tb.mile <= 92 || tb.branch === s.branch;
        if (onRoute && tb.mile > prevMiles && tb.mile <= s.miles && !seen.includes(tb.mile)) {
          s.flags.seenGraves = seen.concat([tb.mile]);
          ui.stopAnim();
          await graveVisit(s, tb);
          ui.setMode('split');
          render();
          ui.animate(tick);
          break;
        }
      }
      if (res.arrived != null) {
        s.at = res.arrived;
        s.next = res.arrived + 1;
        s.fresh = true;
        finish('arrived');
        return;
      }
      if (s.oxen <= 0) { finish('menu'); return; }
      save(s);
      busy = false;
      listen();
    }
    listen();
    ui.animate(tick);
  });
}

async function graveVisit(s, tb) {
  ui.setMode('split');
  drawGraveScene(ui.g, s);
  ui.clear();
  ui.line('You find a lonely grave beside the trail.', 'center');
  ui.line('');
  ui.line(`Here lies <span class="c15">${esc(tb.name)}</span>`, 'center');
  if (tb.date) ui.line(`<span class="dim">died ${esc(tb.date)}</span>`, 'center');
  if (tb.epitaph) ui.line(`<span class="c14">"${esc(tb.epitaph)}"</span>`, 'center');
  await ui.pause();
}

// ---------------- Menus ----------------
function header(s, title) {
  ui.clear();
  ui.line(esc(title), 'bar');
  ui.block(`<div class="grid4"><div>Weather: <span class="c15">${esc(weatherLabel(s))}</span></div><div>Health: <span class="c15">${healthLabel(s.health)}</span></div><div>Pace: <span class="c15">${PACES[s.pace]}</span></div><div>Food: <span class="c15">${Math.floor(s.food)} lb</span></div></div>`);
}

function canFish(s, node) {
  const seg = node || segment(s);
  return !!seg.water || node?.kind === 'river';
}

async function trailMenu(s) {
  for (;;) {
    ui.setMode('split');
    ui.animate((dt, t) => drawTravel(ui.g, s, 0, 0, false, t));
    header(s, fmtDate(dateOf(s)));
    const opts = [
      { label: 'Continue on trail', value: 'go' },
      { label: 'Check supplies', value: 'supplies' },
      { label: 'Look at map', value: 'map' },
      { label: 'Change pace', value: 'pace' },
      { label: 'Change food rations', value: 'rations' },
      { label: 'Stop to rest', value: 'rest' },
      { label: 'Attempt to trade', value: 'trade' },
      { label: 'Go hunting', value: 'hunt' },
    ];
    if (canFish(s)) opts.push({ label: frozenHere(s) ? 'Go ice fishing' : 'Go fishing', value: 'fish' });
    opts.push({ label: 'Save and quit to the title', value: 'quit' });
    const v = await ui.menu(opts, { escValue: 'go' });
    ui.stopAnim();
    const r = await common(s, v, null);
    if (r) return r;
  }
}

function frozenHere(s) { const m = month(s); return (m >= 11 || m <= 2) && s.weather.temp <= 32; }

// shared actions; returns 'go' / 'quit' to leave the menu loop, else undefined
async function common(s, v, node) {
  switch (v) {
    case 'go': return 'go';
    case 'supplies': await suppliesScreen(s); break;
    case 'map': await mapScreen(s); break;
    case 'pace': await paceScreen(s); break;
    case 'rations': await rationsScreen(s); break;
    case 'rest': if (!(await restScreen(s))) return 'dead'; break;
    case 'trade': if (!(await tradeScreen(s))) return 'dead'; break;
    case 'hunt': if (!(await huntScreen(s))) return 'dead'; break;
    case 'fish': if (!(await fishScreen(s, node))) return 'dead'; break;
    case 'talk': await talkScreen(s, node); break;
    case 'store': await storeScreen(s, node); break;
    case 'quit': {
      ui.setMode('text');
      ui.clear();
      if (await ui.yesNo('Save your journey and return to the title screen?')) { save(s); return 'quit'; }
      break;
    }
    default: break;
  }
  save(s);
  return undefined;
}

function drawNode(s, node, t = 0) {
  if (node.kind === 'river') drawRiver(ui.g, s, node, { t, frozen: frozen(s), width: riverInfo(s, node).width });
  else drawLandmark(ui.g, node, s);
}

async function nodeMenu(s, node) {
  if (s.fresh) {
    s.fresh = false;
    ui.setMode('split');
    ui.animate((dt, t) => drawNode(s, node, t));
    ui.clear();
    audio.playTune(audio.ARRIVE_TUNE, 220);
    ui.line(`<span class="c14">${esc(node.name)}</span>`, 'title');
    ui.line(esc(fmtDate(dateOf(s))), 'center');
    ui.line('');
    if (node.kind === 'river') ui.line(`You have reached the ${esc(node.name)}. You must cross it to go on.`, 'center');
    else ui.line(`You have reached ${esc(node.name)}.`, 'center');
    await ui.pause();
  }
  for (;;) {
    ui.setMode('split');
    ui.animate((dt, t) => drawNode(s, node, t));
    header(s, `${node.name}  ·  ${fmtDate(dateOf(s))}`);
    const opts = [
      { label: node.kind === 'river' ? 'Cross the river' : 'Continue on trail', value: 'go' },
      { label: 'Check supplies', value: 'supplies' },
      { label: 'Look at map', value: 'map' },
      { label: 'Change pace', value: 'pace' },
      { label: 'Change food rations', value: 'rations' },
      { label: 'Stop to rest', value: 'rest' },
      { label: 'Attempt to trade', value: 'trade' },
      { label: 'Talk to people', value: 'talk' },
    ];
    if (node.store) opts.push({ label: 'Buy supplies', value: 'store' });
    if (node.kind !== 'town') opts.push({ label: 'Go hunting', value: 'hunt' });
    if (canFish(s, node)) opts.push({ label: frozenHere(s) ? 'Go ice fishing' : 'Go fishing', value: 'fish' });
    opts.push({ label: 'Save and quit to the title', value: 'quit' });
    const v = await ui.menu(opts);
    ui.stopAnim();
    if (v === 'go') {
      if (s.oxen <= 0) {
        ui.clear();
        ui.line('<span class="c12">You have no oxen to pull your wagon!</span>');
        ui.line(node.store ? 'You can buy oxen at the store.' : 'Try trading for oxen.');
        await ui.pause();
        continue;
      }
      if (node.kind === 'river') {
        const r = await crossing(s, node);
        if (r === 'dead') return 'dead';
        if (r !== 'crossed') continue;
      }
      if (node.fork && !s.branch) {
        const b = await forkChoice(s);
        if (!b) continue;
        s.branch = b;
      }
      return 'leave';
    }
    const r = await common(s, v, node);
    if (r === 'quit') return 'quit';
    if (r === 'dead') return 'dead';
  }
}

async function forkChoice(s) {
  for (;;) {
    ui.setMode('split');
    drawLandmark(ui.g, currentNode(s), s);
    ui.clear();
    ui.line('The trail divides here. You may:');
    const v = await ui.menu([
      `Head ${BRANCHES.west.label.replace(/^West/, 'west')} (136 miles to Mineral Point)`,
      `Go ${BRANCHES.north.label.replace(/^North/, 'north')} (128 miles to Green Bay)`,
      'See the map',
      'Stay in Milwaukee for now',
    ]);
    if (v === 0) return 'west';
    if (v === 1) return 'north';
    if (v === 2) await mapScreen(s);
    if (v === 3) return null;
  }
}

// ---------------- River crossings ----------------
async function crossing(s, node) {
  for (;;) {
    const info = riverInfo(s, node);
    ui.setMode('split');
    ui.animate((dt, t) => drawRiver(ui.g, s, node, { t, frozen: info.frozen, width: info.width }));
    ui.clear();
    ui.line(esc(node.name), 'bar');
    const r = node.river;
    if (info.frozen) ui.line(`The river is frozen over. It is ${info.width} feet across. Weather: ${esc(weatherLabel(s))}.`);
    else ui.line(`The river is <span class="c15">${info.width} feet</span> across and <span class="c15">${info.depth} feet</span> deep in the middle. Weather: ${esc(weatherLabel(s))}.`);
    if (!info.frozen && r.ferry) ui.line(`<span class="dim">${esc(r.ferryName[0].toUpperCase() + r.ferryName.slice(1))} is running here.</span>`);
    const opts = [];
    if (info.frozen) opts.push({ label: 'Cross on the ice', value: 'ice' });
    else {
      opts.push({ label: 'Ford the river', value: 'ford' });
      opts.push({ label: 'Caulk the wagon and float it', value: 'float' });
      if (r.ferry) opts.push({ label: `Take the ferry (${money(r.ferry)})`, value: 'ferry', disabled: s.money < r.ferry });
      if (r.guide) {
        const costTxt = Object.entries(r.guide.cost).map(([k, n]) => (k === 'clothing' ? `${n} clothing` : `${n} ${k}`)).join(', ');
        const can = Object.entries(r.guide.cost).every(([k, n]) => s[k] >= n);
        opts.push({ label: `Hire ${r.guide.by.replace(/^A /, 'a ')} (${costTxt})`, value: 'guide', disabled: !can });
      }
    }
    opts.push({ label: 'Wait a day', value: 'wait' });
    opts.push({ label: 'Get more information', value: 'info' });
    opts.push({ label: 'Go back', value: 'back' });
    const v = await ui.menu(opts, { escValue: 'back' });
    ui.stopAnim();
    if (v === 'back') return 'back';
    if (v === 'info') { await crossingInfo(); continue; }
    if (v === 'wait') {
      ui.clear();
      ui.line('You camp by the river for a day.');
      const ok = await passDays(s, 1, 'wait');
      if (!ok) return 'dead';
      continue;
    }
    const skill = actionOn() && (v === 'ford' || v === 'ice' || (v === 'float' && info.depth >= 1.5));
    let res;
    if (skill) {
      const result = await playSteer(crossingGame(s, node, v), s);
      res = crossRiverSkill(s, node, v, result);
      ui.setMode('split');
      drawRiver(ui.g, s, node, { frozen: info.frozen, width: info.width, wagonX: res.tipped ? null : 250, frame: 0, method: v });
    } else {
      res = crossRiver(s, node, v);
      if (!res.crossed) { await showMsgs(res.msgs); continue; }
      await animateCrossing(s, node, v, info, res);
    }
    ui.clear();
    await showMsgs(res.msgs, { clearFirst: false });
    s.crossed[node.id] = true;
    if (!s.party[0].alive) return 'dead';
    if (res.lostDays) {
      const ok = await passDays(s, res.lostDays, 'wait');
      if (!ok) return 'dead';
    }
    return 'crossed';
  }
}

async function crossingInfo() {
  ui.setMode('text');
  ui.clear();
  ui.line('River Crossings', 'bar');
  ui.block(`To <span class="c15">ford</span> a river, you drive the oxen straight through. It is safe if the river is less than 2½ feet deep. Above 3 feet your goods will be soaked and the wagon may overturn.

To <span class="c15">caulk and float</span>, you seal the wagon box with pitch and float it like a boat. It needs at least a foot and a half of water, and the wider the river, the riskier it is.

A <span class="c15">ferry</span> is the safest way across, if one runs and you can pay.

Native people and settlers who know the river can <span class="c15">guide</span> you to a safe crossing in exchange for goods.

After heavy rain the rivers rise. Waiting a few days may help. In the coldest months a frozen river can be crossed on the ice.`);
  await ui.pause();
}

function animateCrossing(s, node, method, info, res) {
  return new Promise((resolve) => {
    ui.setMode('split');
    ui.clear();
    ui.line(method === 'ferry' ? 'The ferryman poles you across...' : method === 'ice' ? 'You inch out onto the ice...' : 'You start across...', 'center');
    let x = 8, frame = 0, ft = 0, sink = 0, splashT = 0, ended = false;
    const geomMid = 160 - 33;
    audio.sfx.moo();
    ui.animate((dt, t) => {
      ft += dt;
      if (ft > 0.2) { ft = 0; frame++; if (method !== 'ice' && x > 90 && x < 210) audio.sfx.splash(); }
      if (res.tipped && x >= geomMid) {
        splashT += dt;
        sink = Math.min(8, sink + dt * 8);
        if (splashT > 1.6 && !ended) { ended = true; ui.stopAnim(); setTimeout(resolve, 0); }
      } else {
        x += dt * (method === 'ferry' ? 55 : method === 'float' ? 60 : 70);
        if (x > 250 && !ended) { ended = true; ui.stopAnim(); setTimeout(resolve, 0); }
      }
      drawRiver(ui.g, s, node, { t, wagonX: Math.round(x), method, frame, depth: info.depth, sink: Math.round(sink), frozen: info.frozen, width: info.width, splash: res.tipped && splashT > 0 });
    });
  });
}

export { sceneSeason };
