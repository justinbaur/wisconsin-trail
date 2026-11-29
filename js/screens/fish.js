import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { rect, px, line, ellipse, dither, stipple, hash, buffer } from '../gfx/ega.js';
import { drawFish, FISH, drawPerson, drawPine, drawOak } from '../gfx/sprites.js';
import { drawSky, sceneSeason } from '../gfx/scenes.js';
import { month, segment } from '../game/state.js';
import { passDays } from './common.js';

const DURATION = 40;
const monitor = document.getElementById('monitor');

function species(s, node, ice) {
  const water = node && node.kind === 'river' ? 'river' : (node || segment(s)).water;
  const inland = node && node.id === 'madison';
  let t;
  if (ice) t = [['perch', 4], ['bluegill', 3], ['walleye', 2], ['pike', 2]];
  else if (water === 'river') t = [['bass', 3], ['walleye', 3], ['pike', 2], ['catfish', 2], ['perch', 1], ['muskie', 0.4], ['sturgeon', 0.35]];
  else if (inland) t = [['perch', 3], ['bluegill', 3], ['walleye', 2], ['pike', 2], ['muskie', 0.6], ['bass', 1]];
  else t = [['perch', 4], ['whitefish', 2], ['trout', 1.2], ['walleye', 1.5], ['pike', 1.5], ['sturgeon', 0.25]];
  return t;
}
function pick(t) {
  const tot = t.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * tot;
  for (const [k, w] of t) { r -= w; if (r <= 0) return k; }
  return t[0][0];
}

function drawScene(g, s, ice, t, north) {
  const se = sceneSeason(s);
  drawSky(g, s.weather.kind, 70, 320, t);
  const shoreC = se === 'winter' ? 15 : se === 'fall' || se === 'late' ? 6 : 2;
  rect(g, 0, 62, 320, 10, shoreC);
  for (let i = 0; i < 50; i++) {
    const x = i * 7 + hash(i) * 4;
    if (north) drawPine(g, x, 70, se, 0.6);
    else ellipse(g, x, 66, 5 + hash(i + 3) * 3, 4, se === 'winter' ? 8 : se === 'fall' ? 6 : 2);
  }
  if (ice) {
    dither(g, 0, 72, 320, 168, 15, 11, 1);
    for (let i = 0; i < 12; i++) line(g, hash(i) * 320, 80 + hash(i + 1) * 150, hash(i) * 320 + 20, 82 + hash(i + 1) * 150, 7);
  } else {
    dither(g, 0, 72, 320, 168, 1, 9, 1);
    for (let i = 0; i < 50; i++) {
      const y = 76 + ((hash(i) * 164 + t * 6) % 164);
      const x = (hash(i + 7) * 320 + Math.sin(t + i) * 3);
      rect(g, x, y, 3 + Math.floor((y - 70) / 40), 1, 11);
    }
    // near bank
    ellipse(g, 30, 240, 90, 40, se === 'winter' ? 15 : 6);
    stipple(g, 0, 205, 120, 35, se === 'winter' ? 7 : 2, 1);
    if (!north) drawOak(g, 20, 214, se, 1.8, 3);
  }
}

// draw seated angler scaled 2x via buffer
const angler = buffer(24, 26);
function drawAngler(g, x, y, ice) {
  angler.g.clearRect(0, 0, 24, 26);
  drawPerson(angler.g, 8, 24, 0, 1, { shirt: 4, pants: 8, hat: 6 });
  if (ice) rect(angler.g, 6, 18, 8, 6, 7);
  g.drawImage(angler.cv, x, y, 48, 52);
}

export async function fishScreen(s, node) {
  const m = month(s);
  const ice = (m >= 11 || m <= 2) && s.weather.temp <= 32;
  ui.setMode('text');
  ui.clear();
  ui.line(ice ? 'Ice Fishing' : 'Go Fishing', 'bar');
  ui.block((ice ? 'You chop a hole through the ice with your ax and drop a line.\n\n' : 'You cut a pole and rig a line with a hook and a bit of salt pork.\n\n') +
    (ui.touch
      ? 'TAP to cast. When a fish bites, TAP quickly to set the hook.\nThen HOLD to reel it in. Let go when the line gets too tight, or it will snap!'
      : 'Click or press SPACE to cast. When a fish bites, press quickly to set the hook.\nThen HOLD the button or SPACE BAR to reel. Let go when the line gets too tight, or it will snap!') +
    '\n\nYou have 40 seconds.');
  await ui.pause();
  const north = s.branch === 'north';
  const table = species(s, node, ice);
  const key = Math.floor(s.miles / 25);
  const pressure = s.fished[key] || 0;
  s.fished[key] = pressure + 1;

  const result = await new Promise((resolve) => {
    ui.setMode('full');
    const st = { time: DURATION, state: 'ready', t: 0, wait: 0, bx: 200, by: 160, prog: 0, tension: 0, kind: null, lb: 0, surgeT: 1, caught: [], msg: '', msgT: 0, nib: 0, flyT: 0 };
    let action = false, held = false, done = false;
    const onDown = (e) => { if (e.target.closest && e.target.closest('.hud-btn')) return; action = true; held = true; };
    const onUp = () => { held = false; };
    setTimeout(() => monitor.addEventListener('pointerdown', onDown), 0);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    ui.setKeyHandler((e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) action = true; if (e.key === 'Escape') end(); });
    ui.hud(`<div class="hud-row" style="top:1%"><span id="f-catch"></span><span id="f-time"></span></div>
<div class="hud-center c15" id="f-msg" style="top:13%"></div>
<button class="hud-btn" id="f-stop" style="right:2%;bottom:2%">Stop fishing</button>`);
    const elC = document.getElementById('f-catch'), elT = document.getElementById('f-time'), elMsg = document.getElementById('f-msg');
    document.getElementById('f-stop').addEventListener('click', () => end());
    const say = (m, d = 1.6) => { st.msg = m; st.msgT = d; };
    function end() {
      if (done) return;
      done = true;
      ui.stopAnim();
      monitor.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      ui.setKeyHandler(null);
      ui.hud('');
      setTimeout(() => resolve(st), 0);
    }
    say(ui.touch ? 'Tap to cast' : 'Press SPACE to cast', 99);
    const holeX = 200, holeY = 170;

    ui.animate((dt, t) => {
      if (done) return;
      st.t = t;
      const isHeld = held || ui.keys.has(' ') || ui.keys.has('Enter');
      if (st.state !== 'fight' && st.state !== 'show') st.time -= dt;
      if (st.time <= 0 && (st.state === 'ready' || st.state === 'wait')) { end(); return; }
      const act = action; action = false;
      switch (st.state) {
        case 'ready':
          if (act) {
            st.state = 'cast';
            st.flyT = 0;
            st.bx = ice ? holeX : 150 + Math.random() * 140;
            st.by = ice ? holeY : 110 + Math.random() * 70;
            audio.sfx.click();
            st.msgT = 0;
          }
          break;
        case 'cast':
          st.flyT += dt * 2;
          if (st.flyT >= 1) {
            st.state = 'wait';
            st.wait = (2 + Math.random() * 5) * (1 + pressure * 0.4);
            if (!ice) audio.sfx.splash();
          }
          break;
        case 'wait':
          st.wait -= dt;
          if (Math.random() < dt * 0.6) st.nib = 0.15;
          if (act) { say('Too soon! Wait for a bite.', 1); }
          if (st.wait <= 0) {
            st.state = 'bite'; st.wait = 0.9; st.kind = pick(table);
            const f = FISH[st.kind];
            st.lb = Math.round((f.lb[0] + Math.random() * (f.lb[1] - f.lb[0])) * 10) / 10;
            audio.sfx.bite();
            say('A bite!', 0.9);
          }
          break;
        case 'bite':
          st.wait -= dt;
          if (act) { st.state = 'fight'; st.prog = 20; st.tension = 20; st.surgeT = 1; say('Fish on! Reel it in!', 1.2); }
          else if (st.wait <= 0) { st.state = 'ready'; say('It stole your bait. Cast again.'); }
          break;
        case 'fight': {
          const str = FISH[st.kind].strength;
          if (isHeld) {
            st.prog += (30 - str * 12) * dt;
            st.tension += (25 + str * 40) * dt;
            if (Math.random() < dt * 12) audio.sfx.reel();
          } else {
            st.tension -= 55 * dt;
            st.prog -= (2 + str * 4) * dt;
          }
          st.surgeT -= dt;
          if (st.surgeT <= 0) { st.surgeT = 0.7 + Math.random() * 1.6; st.tension += str * 22; st.prog -= str * 4; }
          st.tension = Math.max(0, st.tension);
          if (st.tension >= 100) { st.state = 'ready'; audio.sfx.snap(); say('SNAP! The line broke.'); }
          else if (st.prog <= 0) { st.state = 'ready'; say('It threw the hook and got away.'); }
          else if (st.prog >= 100) {
            st.state = 'show'; st.wait = 1.8;
            st.caught.push({ kind: st.kind, lb: st.lb });
            audio.sfx.good();
            say(`You caught a ${st.lb} lb ${FISH[st.kind].name}!`, 1.8);
          }
          break;
        }
        case 'show':
          st.wait -= dt;
          if (st.wait <= 0) { st.state = 'ready'; if (st.time > 0) say(ui.touch ? 'Tap to cast' : 'Press SPACE to cast', 99); }
          break;
        default: break;
      }

      // ---- draw ----
      const g = ui.g;
      drawScene(g, s, ice, t, north);
      if (ice) {
        ellipse(g, holeX, holeY, 12, 4, 0);
        ellipse(g, holeX, holeY - 1, 10, 3, 1);
        drawAngler(g, holeX - 70, holeY - 44, true);
      } else drawAngler(g, 40, 160, false);
      const tipX = ice ? holeX - 30 : 100, tipY = ice ? holeY - 34 : 150;
      const rodBase = ice ? [holeX - 50, holeY - 18] : [64, 186];
      line(g, rodBase[0], rodBase[1], tipX, tipY, 6);
      if (st.state !== 'ready') {
        let bx = st.bx, by = st.by;
        if (st.state === 'cast') { bx = tipX + (st.bx - tipX) * st.flyT; by = tipY + (st.by - tipY) * st.flyT - Math.sin(st.flyT * Math.PI) * 50; }
        let dip = 0;
        if (st.state === 'wait' && st.nib > 0) { st.nib -= dt; dip = 1; }
        if (st.state === 'bite') dip = 3;
        if (st.state === 'fight') { dip = 2; bx += Math.sin(t * 9) * 4; by += Math.cos(t * 7) * 2; }
        line(g, tipX, tipY, bx, by + dip, 7);
        if (ice) {
          // tip-up flag
          rect(g, holeX + 14, holeY - 16, 1, 16, 6);
          if (st.state === 'bite' || st.state === 'fight') rect(g, holeX + 15, holeY - 16, 5, 4, 4);
        } else if (st.state !== 'show') {
          rect(g, bx - 1, by - 2 + dip, 3, 2, 4);
          rect(g, bx - 1, by + dip, 3, 1, 15);
          if (st.state === 'bite' || dip >= 2) for (let i = 0; i < 5; i++) px(g, bx - 4 + hash(i + Math.floor(t * 10)) * 8, by - 2 + hash(i + 3) * 3, 15);
        }
      }
      if (st.state === 'fight') {
        // tension and progress bars
        rect(g, 60, 214, 202, 10, 15); rect(g, 61, 215, 200, 8, 0);
        const tc = st.tension > 75 ? 12 : st.tension > 50 ? 14 : 10;
        rect(g, 61, 215, Math.min(200, st.tension * 2), 8, tc);
        rect(g, 60, 228, 202, 8, 15); rect(g, 61, 229, 200, 6, 0);
        rect(g, 61, 229, Math.min(200, st.prog * 2), 6, 9);
      }
      if (st.state === 'show') {
        rect(g, 100, 92, 120, 54, 0); rect(g, 101, 93, 118, 52, 1);
        drawFish(g, st.kind, 162, 119, FISH[st.kind].long ? 3 : 3.4);
      }
      const total = st.caught.reduce((a, c) => a + c.lb, 0);
      elC.textContent = `Caught: ${st.caught.length} fish, ${Math.round(total)} lb`;
      elT.textContent = `Time: ${Math.max(0, Math.ceil(st.time))}`;
      if (st.state === 'fight') {
        elMsg.textContent = isHeld ? (st.tension > 75 ? 'Too tight! Let go!' : 'Reeling...') : 'Hold to reel';
      } else if (st.msgT > 0) { st.msgT -= dt; elMsg.textContent = st.msg; } else elMsg.textContent = '';
    });
  });

  ui.setMode('text');
  ui.clear();
  ui.line('Fishing Results', 'bar');
  if (result.caught.length) {
    for (const c of result.caught) ui.line(`  a ${c.lb} pound ${FISH[c.kind].name}`);
    const total = Math.round(result.caught.reduce((a, c) => a + c.lb, 0) * 0.7);
    ui.line('');
    ui.line(`After cleaning your catch, you add <span class="c15">${total} pounds</span> of food to the wagon.`);
    s.food += total;
  } else ui.line('You did not catch anything.');
  if (pressure >= 2) ui.line('<span class="dim">The fish here are getting wary.</span>');
  await ui.pause();
  return passDays(s, 1, 'activity');
}
