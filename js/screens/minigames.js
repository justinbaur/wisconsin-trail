// Skill mini-games shared by river crossings and trail events.
//   playSteer:  top-down steering (ford, float, ice, prairie fire)
//   playTiming: press-in-the-zone meter (heave out of mud, repair, backfire)
import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { rect, px, line, ellipse, dither, ditherEllipse, stipple, hash, circleOutline } from '../gfx/ega.js';
import { drawWagon } from '../gfx/sprites.js';
import { drawSky, groundColors, sceneSeason } from '../gfx/scenes.js';
import { autoGame } from '../game/sim.js';

const monitor = document.getElementById('monitor');

// ---- action-game setting (accessibility: can be turned off) ----
export function actionOn() { try { return localStorage.getItem('wt-action') !== '0'; } catch { return true; } }
export function setActionOn(v) { try { localStorage.setItem('wt-action', v ? '1' : '0'); } catch { /* ignore */ } }

// Play a game descriptor from the simulation, or resolve it by chance if
// action games are turned off.
export async function runGame(game, s) {
  if (!actionOn()) return autoGame(game);
  const r = game.kind === 'steer' ? await playSteer(game, s) : await playTiming(game, s);
  return r;
}

async function intro(title, body) {
  ui.stopAnim();
  ui.setMode('text');
  ui.clear();
  ui.line(ui.esc(title), 'bar');
  ui.block(body);
  await ui.pause(ui.touch ? 'Tap to begin' : 'Press SPACE BAR to begin');
}

// ======================================================================
// Steering
// ======================================================================
function drawWagonTop(g, x, y, frame, float) {
  x = Math.round(x); y = Math.round(y);
  const leg = frame % 2;
  // oxen
  for (const oy of [-4, 4]) {
    rect(g, x + 18 + (leg ? 1 : 0), y + oy - 3, 2, 1, 0);
    rect(g, x + 24 - (leg ? 1 : 0), y + oy + 3, 2, 1, 0);
    ellipse(g, x + 22, y + oy, 6, 2, 6);
    rect(g, x + 28, y + oy - 1, 3, 3, 6);
    px(g, x + 29, y + oy - 2, 15); px(g, x + 29, y + oy + 2, 15);
  }
  rect(g, x + 26, y - 6, 1, 13, 8); // yoke
  rect(g, x + 13, y, 6, 1, 6); // tongue
  if (!float) {
    rect(g, x - 12, y - 8, 5, 2, 0); rect(g, x + 6, y - 8, 4, 2, 0);
    rect(g, x - 12, y + 7, 5, 2, 0); rect(g, x + 6, y + 7, 4, 2, 0);
  }
  rect(g, x - 14, y - 6, 28, 13, 6);
  rect(g, x - 12, y - 7, 24, 15, 15);
  for (const bx of [-8, -3, 2, 7]) rect(g, x + bx, y - 7, 1, 15, 7);
  if (float) {
    for (let i = 0; i < 6; i++) px(g, x - 16 + i * 6 + (frame % 3), y + 9, 11);
    for (let i = 0; i < 6; i++) px(g, x - 14 + i * 6 - (frame % 3), y - 9, 11);
  }
}

function hud(title) {
  ui.hud(`<div class="hud-row" style="top:1%"><span>${ui.esc(title)}</span><span id="g-meter"></span></div>
<div class="hud-center c14" id="g-msg" style="top:9%"></div>
<div class="hud-row" style="bottom:1%"><span id="g-hint" class="c7"></span><span id="g-prog"></span></div>`);
  return { meter: document.getElementById('g-meter'), msg: document.getElementById('g-msg'), hint: document.getElementById('g-hint'), prog: document.getElementById('g-prog') };
}

function meterText(label, v) {
  const n = Math.round(Math.min(100, v) / 10);
  const c = v >= 70 ? 'c12' : v >= 35 ? 'c14' : 'c10';
  return `${label} <span class="${c}">${'█'.repeat(n)}</span><span class="c8">${'█'.repeat(10 - n)}</span>`;
}

export async function playSteer(p, s) {
  const v = p.variant;
  const how = ui.touch ? 'Drag your finger up and down' : 'Steer with the UP and DOWN arrow keys, or move the mouse';
  const bodies = {
    ford: `${how} to guide the oxen across.

Follow the <span class="c11">pale shallow water</span> of the gravel bar. Off the bar the river is ${p.depth} feet deep and water pours into the wagon. The current will push you downstream. Don't get swept away!

Dodge rocks and drifting snags.`,
    float: `${how} to steer the floating wagon.

The current is strong and pushes you downstream. Dodge the <span class="c6">drifting snags</span> and <span class="c7">rocks</span>, and don't get swept away!`,
    ice: `${how} to pick a path across the ice.

Avoid the <span class="c9">dark patches of thin ice</span>. They crack under the wagon's weight. The ice is slippery, so the wagon slides!`,
    fire: `${how} to drive the oxen.

The fire is coming from behind you! Race for the creek ahead. Dodge <span class="c6">stumps</span> and <span class="c8">badger holes</span>, which slow you down.`,
  };
  await intro(p.title, bodies[v]);

  const season = sceneSeason(s);
  const L = Math.round(p.length);
  const BANK = 60;
  const speed = v === 'fire' ? 74 : v === 'float' ? 52 : v === 'ice' ? 46 : 56;
  const seed = (s.day * 31 + L) | 0;
  const phase = hash(seed) * 6;
  const barY = (x) => 128 + Math.sin(x / 105 + phase) * 52 + Math.sin(x / 41 + phase * 2) * 10;
  const rocks = [], snags = [], thin = [], holes = [], stumps = [];
  const rand = (i) => hash(seed + i * 7.13);
  if (v === 'ford' || v === 'float') {
    for (let i = 0; i < p.rocks; i++) {
      const x = BANK + 40 + rand(i) * (L - BANK - 60);
      let y = 30 + rand(i + 50) * 200;
      if (v === 'ford' && Math.abs(y - barY(x)) < 22) y = barY(x) + (y > barY(x) ? 30 : -30);
      rocks.push({ x, y, r: 4 + Math.floor(rand(i + 9) * 3) });
    }
    for (let i = 0; i < p.snags; i++) snags.push({ x: BANK + 60 + rand(i + 100) * (L - BANK - 80), y: rand(i + 200) * 240, vy: 0.8 + rand(i + 300) * 0.5 });
  }
  if (v === 'ice') {
    for (let i = 0; i < p.thin; i++) thin.push({ x: BANK + 30 + rand(i) * (L - BANK - 40), y: 30 + rand(i + 40) * 200, rx: 14 + rand(i + 80) * 18, ry: 8 + rand(i + 90) * 12 });
  }
  if (v === 'fire') {
    for (let i = 0; i < 26; i++) (i % 2 ? holes : stumps).push({ x: 120 + rand(i) * (L - 160), y: 30 + rand(i + 33) * 200 });
  }

  return new Promise((resolve) => {
    ui.setMode('full');
    const H = hud(p.title);
    const st = { x: 26, y: 128, vy: 0, damage: 0, crack: 0, fireX: -50, frame: 0, ft: 0, hitCd: 0, slow: 0, msgT: 0, swept: false, end: 0, done: false, target: null, cracks: [] };
    const say = (m, t = 1) => { H.msg.textContent = m; st.msgT = t; };
    if (location.search.includes('debug')) window.__steer = { st, barY, rocks, snags, thin, holes, stumps, L, v };
    H.hint.textContent = ui.touch ? 'Drag to steer' : '↑ ↓ or mouse to steer';
    const onMove = (e) => { st.target = ui.canvasPoint(e).y; };
    const onDown = (e) => { st.target = ui.canvasPoint(e).y; };
    const onLeave = () => { if (ui.touch) st.target = null; };
    monitor.addEventListener('pointermove', onMove);
    monitor.addEventListener('pointerdown', onDown);
    monitor.addEventListener('pointerup', onLeave);
    ui.setKeyHandler(() => {});
    const finish = () => {
      if (st.done) return;
      st.done = true;
      ui.stopAnim();
      monitor.removeEventListener('pointermove', onMove);
      monitor.removeEventListener('pointerdown', onDown);
      monitor.removeEventListener('pointerup', onLeave);
      ui.setKeyHandler(null);
      ui.hud('');
      setTimeout(() => resolve({ damage: Math.round(Math.min(100, st.damage)), swept: st.swept, broke: st.crack >= 100 }), 0);
    };

    ui.animate((dt, t) => {
      const g = ui.g;
      const inRiver = st.x > BANK && st.x < L;
      const prof = inRiver ? 0.45 + 0.55 * Math.sin(Math.PI * (st.x - BANK) / (L - BANK)) : 0;
      if (!st.end) {
        // input
        let input = 0;
        if (ui.keys.has('ArrowUp') || ui.keys.has('w')) input -= 1;
        if (ui.keys.has('ArrowDown') || ui.keys.has('s')) input += 1;
        if (input) st.target = null;
        if (st.target != null) input = Math.max(-1, Math.min(1, (st.target - st.y) / 18));
        if (v === 'ice') { st.vy += input * 140 * dt; st.vy *= Math.pow(0.55, dt); }
        else st.vy = input * 95;
        let drift = 0;
        if (v === 'ford' || v === 'float') {
          drift = p.current * prof;
          if (v === 'ford' && Math.abs(st.y - barY(st.x)) < 16) drift *= 0.35;
        }
        st.y += (st.vy + drift) * dt;
        const fwd = speed * (st.slow > 0 ? 0.45 : 1);
        st.slow -= dt;
        st.x += fwd * dt;
        st.hitCd -= dt;
        st.ft += dt;
        if (st.ft > 0.18) { st.ft = 0; st.frame++; }
        // hazards
        if (v === 'ford' && inRiver && Math.abs(st.y - barY(st.x)) >= 16 && p.offBar > 0) {
          st.damage += p.offBar * dt;
          if (st.msgT <= 0) say('Water is pouring in! Get back on the bar!', 0.8);
        }
        if (v === 'ford' || v === 'float') {
          for (const r of rocks) {
            if (st.hitCd <= 0 && Math.abs(st.x - r.x) < r.r + 12 && Math.abs(st.y - r.y) < r.r + 6) {
              st.damage += v === 'ford' ? 12 : 18; st.hitCd = 0.6; st.y += st.y < r.y ? -8 : 8;
              audio.sfx.bad(); say('Crunch! You hit a rock!');
            }
          }
          for (const sn of snags) {
            sn.y += p.current * sn.vy * dt;
            if (sn.y > 250) sn.y = -12;
            if (st.hitCd <= 0 && Math.abs(st.x - sn.x) < 20 && Math.abs(st.y - sn.y) < 9) {
              st.damage += 18; st.hitCd = 0.7; st.y += 10;
              audio.sfx.bad(); say('A drifting snag slams into the wagon!');
            }
          }
          if (st.y > 232) { st.swept = true; st.end = 1.4; audio.sfx.splash(); say('Swept away!', 2); }
          if (st.damage >= 100) { st.end = 1.4; audio.sfx.splash(); say('The wagon is going over!', 2); }
          if (st.y < 22) st.y = 22;
          if (inRiver && st.frame % 3 === 0 && st.ft === 0) audio.sfx.splash();
        }
        if (v === 'ice') {
          st.y = Math.max(22, Math.min(232, st.y));
          let onThin = false;
          for (const th of thin) {
            const dx = (st.x - th.x) / (th.rx + 8), dy = (st.y - th.y) / (th.ry + 4);
            if (dx * dx + dy * dy < 1) onThin = true;
          }
          if (onThin && inRiver) {
            st.crack += 75 * dt;
            if (Math.random() < dt * 8) { st.cracks.push({ x: st.x + (Math.random() - 0.5) * 30, y: st.y + (Math.random() - 0.5) * 20, a: Math.random() * 6 }); audio.sfx.snap(); }
            if (st.msgT <= 0) say('The ice is cracking!', 0.6);
          }
          st.damage = st.crack;
          if (st.crack >= 100) { st.end = 1.6; audio.sfx.splash(); say('The ice breaks!', 2); }
        }
        if (v === 'fire') {
          st.y = Math.max(24, Math.min(232, st.y));
          st.fireX += 68 * dt + (st.x - st.fireX > 130 ? 40 * dt : 0);
          for (const h of holes) if (st.hitCd <= 0 && Math.abs(st.x - h.x) < 12 && Math.abs(st.y - h.y) < 7) { st.slow = 0.8; st.damage += 4; st.hitCd = 0.6; audio.sfx.bad(); say('A wheel drops into a badger hole!'); }
          for (const h of stumps) if (st.hitCd <= 0 && Math.abs(st.x - h.x) < 14 && Math.abs(st.y - h.y) < 7) { st.slow = 0.6; st.damage += 8; st.hitCd = 0.6; audio.sfx.bad(); say('Thump! A stump!'); }
          if (st.fireX > st.x - 30) { st.damage += 45 * dt; if (st.msgT <= 0) say('The flames are on you! Faster!', 0.6); if (Math.random() < dt * 6) audio.sfx.snap(); }
          if (st.damage >= 100) { st.end = 1.2; say('The fire engulfs the wagon!', 2); }
        }
        if (st.x >= L + 40 && !st.end) { st.end = 0.9; audio.sfx.good(); say(v === 'fire' ? 'You made it to the creek!' : 'You reached the far bank!', 2); }
      } else {
        st.end -= dt;
        if (st.end <= 0) { finish(); return; }
      }
      if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0) H.msg.textContent = ''; }

      // ---- draw ----
      const cam = Math.max(0, Math.min(L + 120 - 320, st.x - 100));
      const sx = (wx) => wx - cam;
      if (v === 'fire') {
        const [c1, c2, d] = groundColors(season === 'winter' ? 'late' : season, 'prairie');
        dither(g, 0, 0, 320, 240, c1, c2, d);
        for (let i = 0; i < 60; i++) { const wx = i * 23; const x = sx(wx) ; if (x > -10 && x < 330) px(g, x, (hash(i) * 240) | 0, 14); }
        // creek
        ditherEllipse(g, sx(L + 60), 120, 26, 140, 1, 9, 1);
        for (const h of holes) if (sx(h.x) > -10 && sx(h.x) < 330) { ellipse(g, sx(h.x), h.y, 4, 2, 0); px(g, sx(h.x) - 4, h.y - 2, 6); }
        for (const h of stumps) if (sx(h.x) > -10 && sx(h.x) < 330) { ellipse(g, sx(h.x), h.y, 4, 3, 6); ellipse(g, sx(h.x), h.y - 1, 2, 1, 14); }
        // burned ground and flames
        const fx = sx(st.fireX);
        if (fx > 0) dither(g, 0, 0, Math.min(320, fx), 240, 0, 8, 1);
        for (let y = 0; y < 240; y += 4) {
          const j = Math.sin(y * 0.3 + t * 9) * 4 + hash(y + Math.floor(t * 12)) * 6;
          rect(g, fx - 8 + j, y, 10, 4, 4);
          rect(g, fx - 2 + j, y, 6, 4, 12);
          rect(g, fx + 2 + j, y + 1, 3, 2, 14);
        }
        stipple(g, Math.max(0, fx - 10), 0, 80, 240, 8, 1);
      } else if (v === 'ice') {
        dither(g, 0, 0, 320, 240, 15, 11, 1);
        for (const th of thin) if (sx(th.x) > -40 && sx(th.x) < 360) { ditherEllipse(g, sx(th.x), th.y, th.rx, th.ry, 11, 9, 0); ellipse(g, sx(th.x) - th.rx / 3, th.y - th.ry / 3, 2, 1, 15); }
        for (const c of st.cracks) { const x = sx(c.x); line(g, x, c.y, x + Math.cos(c.a) * 10, c.y + Math.sin(c.a) * 6, 8); line(g, x, c.y, x - Math.cos(c.a + 1) * 8, c.y + Math.sin(c.a + 1) * 6, 8); }
      } else {
        dither(g, 0, 0, 320, 240, 1, 9, 1);
        for (let i = 0; i < 70; i++) {
          const wx = hash(i) * (L + 200);
          const x = sx(wx);
          if (x < -5 || x > 325) continue;
          const y = (hash(i + 5) * 260 + t * (p.current || 20) * 1.2) % 260 - 10;
          rect(g, x, y, 1, 4, 11);
        }
        if (v === 'ford') {
          for (let wx = Math.floor(cam / 4) * 4; wx < cam + 324; wx += 4) {
            if (wx < BANK || wx > L) continue;
            const by = barY(wx);
            dither(g, sx(wx), by - 16, 4, 32, 9, 11, 1);
          }
        }
        for (const r of rocks) if (sx(r.x) > -10 && sx(r.x) < 330) { ellipse(g, sx(r.x), r.y, r.r + 1, r.r - 1, 15); ellipse(g, sx(r.x), r.y, r.r, r.r - 2, 8); px(g, sx(r.x) - 1, r.y - 2, 7); }
        for (const sn of snags) if (sx(sn.x) > -20 && sx(sn.x) < 340) {
          const x = sx(sn.x);
          rect(g, x - 9, sn.y - 1, 18, 3, 6); rect(g, x - 9, sn.y - 1, 18, 1, 14);
          line(g, x + 3, sn.y, x + 7, sn.y - 4, 6); line(g, x - 4, sn.y + 1, x - 7, sn.y + 5, 6);
        }
      }
      // banks (river & ice)
      if (v !== 'fire') {
        const bankC = groundColors(season, 'prairie');
        const drawBank = (x0, x1, edge) => {
          if (x1 < 0 || x0 > 320) return;
          dither(g, x0, 0, x1 - x0, 240, bankC[0], bankC[1], bankC[2]);
          rect(g, edge, 0, 3, 240, v === 'ice' ? 7 : 14);
          for (let i = 0; i < 7; i++) {
            const tx = x0 + 8 + hash(i + x0) * Math.max(1, x1 - x0 - 16);
            const ty = 20 + i * 32;
            if (season === 'winter' || s.branch === 'north') ditherEllipse(g, tx, ty, 7, 7, 2, 0, 1);
            else ellipse(g, tx, ty, 7, 6, season === 'fall' ? 6 : 2);
          }
        };
        drawBank(sx(-200), sx(BANK), sx(BANK) - 3);
        drawBank(sx(L), sx(L + 400), sx(L));
      }
      // wagon
      const sinking = st.end && (st.swept || st.damage >= 100) && v !== 'fire';
      if (!(sinking && Math.floor(t * 8) % 2)) drawWagonTop(g, sx(st.x), st.y + (sinking ? (1.4 - st.end) * 6 : 0), st.end ? 0 : st.frame, v === 'float' && inRiver);
      if (sinking) for (let i = 0; i < 20; i++) px(g, sx(st.x) - 15 + hash(i + st.frame) * 40, st.y - 10 + hash(i * 3) * 20, 15);
      // HUD
      H.meter.innerHTML = meterText(v === 'ice' ? 'Ice:' : v === 'fire' ? 'Burns:' : 'Water:', st.damage);
      H.prog.textContent = `${Math.min(100, Math.max(0, Math.round((st.x / (L + 40)) * 100)))}% across`;
      if (t > 4 && H.hint.textContent) H.hint.textContent = '';
    });
  });
}

// ======================================================================
// Timing meter
// ======================================================================
function drawTimingArt(g, p, s, st, t) {
  const season = sceneSeason(s);
  if (p.variant === 'repair') {
    drawSky(g, s.weather.kind, 90, 320, t);
    const [c1, c2, d] = groundColors(season, 'prairie');
    dither(g, 0, 90, 320, 150, c1, c2, d);
    // big wheel close-up
    const cx = 160, cy = 120;
    for (let r = 58; r >= 54; r--) circleOutline(g, cx, cy, r, r === 58 || r === 54 ? 0 : 6);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; line(g, cx, cy, cx + Math.cos(a) * 54, cy + Math.sin(a) * 54, 6); }
    ellipse(g, cx, cy, 9, 9, 8); ellipse(g, cx, cy, 4, 4, 0);
    // broken axle with lashings
    rect(g, cx - 110, cy - 4, 100, 8, 6); rect(g, cx - 110, cy - 4, 100, 2, 14);
    rect(g, cx - 64, cy - 6, 4, 12, 0); // the crack
    for (let i = 0; i < st.good; i++) for (let k = 0; k < 3; k++) rect(g, cx - 74 + i * 6 + k, cy - 6, 1, 12, 14);
    // mallet
    const swing = st.flash > 0 ? 0.2 : -0.9;
    const hx = cx - 60, hy = cy - 10;
    const ex = hx + Math.cos(swing - 1.2) * 46, ey = hy + Math.sin(swing - 1.2) * 46;
    line(g, hx + 20, hy + 40, ex, ey, 6);
    rect(g, ex - 6, ey - 5, 12, 10, 8);
    if (st.flash > 0 && st.lastGood) for (let i = 0; i < 10; i++) px(g, cx - 62 + (hash(i + t) - 0.5) * 20, cy - 8 + (hash(i * 3 + t) - 0.5) * 16, 14);
  } else if (p.variant === 'heave') {
    drawSky(g, s.weather.kind, 100, 320, t);
    const [c1, c2, d] = groundColors(season, 'marsh');
    dither(g, 0, 100, 320, 140, c1, c2, d);
    ditherEllipse(g, 160, 196, 150, 22, 6, 0, 1);
    const pull = Math.min(1, st.good / p.needed);
    const wx = 112 + pull * 40;
    const sink = 10 - pull * 8;
    drawWagon(g, wx, 196 + sink, st.flash > 0 ? 1 : 0, 1, { oxen: 2, driver: true });
    ditherEllipse(g, wx + 20, 200, 30, 6, 6, 0, 0); // mud over wheels
    if (st.flash > 0) for (let i = 0; i < 16; i++) px(g, wx + 10 + hash(i + t) * 40, 188 - hash(i * 7 + t) * 16, 6);
    for (let i = 0; i < 6; i++) ellipse(g, 30 + i * 52, 120 + hash(i) * 8, 6, 2, 8);
  } else { // backfire
    drawSky(g, 'cloudy', 90, 320, t);
    const [c1, c2, d] = groundColors(season === 'winter' ? 'late' : season, 'prairie');
    dither(g, 0, 90, 320, 150, c1, c2, d);
    // approaching wildfire on the horizon
    for (let x = 0; x < 320; x += 4) {
      const h = 6 + Math.sin(x * 0.2 + t * 6) * 3 + hash(x + Math.floor(t * 10)) * 4;
      rect(g, x, 92 - h, 4, h, 12); rect(g, x + 1, 92 - h / 2, 2, h / 2, 14);
    }
    stipple(g, 0, 40, 320, 50, 8, 0);
    // burned patch grows with good fires
    const w = 30 + st.good * 50;
    dither(g, 160 - w / 2, 150, w, 60, 0, 8, 1);
    for (let i = 0; i < st.good; i++) for (let k = 0; k < 6; k++) rect(g, 160 - w / 2 + k * (w / 6) + hash(k + t) * 4, 146 - hash(k * 9 + t) * 6, 3, 6, 12);
    drawWagon(g, 130, 186, 0, 1, { oxen: 2, driver: false });
    // wind: grass streaks
    const wind = Math.abs(Math.sin(st.m * Math.PI));
    for (let i = 0; i < 20; i++) line(g, (hash(i) * 320 + t * 120 * (0.3 + wind)) % 330 - 10, 100 + hash(i + 4) * 130, (hash(i) * 320 + t * 120 * (0.3 + wind)) % 330 - 10 + 6 + wind * 10, 100 + hash(i + 4) * 130, 15);
  }
}

export async function playTiming(p, s) {
  await intro(p.title, `${ui.esc(p.hint)}

${ui.touch ? 'TAP' : 'Press SPACE BAR or click'} when the white marker is inside the <span class="c10">green zone</span>. Pressing in the <span class="c12">red</span> counts against you.

You need <span class="c15">${p.needed}</span> good tries out of <span class="c15">${p.tries}</span>.`);
  return new Promise((resolve) => {
    ui.setMode('full');
    ui.hud(`<div class="hud-row" style="top:1%"><span>${ui.esc(p.title)}</span><span id="t-pips"></span></div>
<div class="hud-center c14" id="t-msg" style="top:9%"></div>
<div class="hud-center c15" style="bottom:12%">${ui.touch ? 'TAP' : 'SPACE'} in the green!</div>`);
    const elP = document.getElementById('t-pips'), elM = document.getElementById('t-msg');
    const st = { m: 0, dir: 1, speed: p.speed, zc: 0.3 + Math.random() * 0.4, good: 0, bad: 0, used: 0, flash: 0, wait: 0, lastGood: false, done: false };
    let press = false;
    const onDown = () => { press = true; };
    setTimeout(() => monitor.addEventListener('pointerdown', onDown), 0);
    ui.setKeyHandler((e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press = true; });
    const finish = () => {
      if (st.done) return;
      st.done = true;
      ui.stopAnim();
      monitor.removeEventListener('pointerdown', onDown);
      ui.setKeyHandler(null);
      ui.hud('');
      setTimeout(() => resolve({ success: st.good >= p.needed, good: st.good, bad: st.bad }), 0);
    };
    ui.animate((dt, t) => {
      const g = ui.g;
      if (st.wait > 0) {
        st.wait -= dt;
        if (st.wait <= 0) {
          if (st.good >= p.needed || st.used >= p.tries || p.tries - st.used < p.needed - st.good) { finish(); return; }
          st.zc = 0.2 + Math.random() * 0.6;
          st.speed *= 1.08;
          elM.textContent = '';
        }
        press = false;
      } else {
        st.m += st.dir * st.speed * dt;
        if (st.m > 1) { st.m = 1; st.dir = -1; }
        if (st.m < 0) { st.m = 0; st.dir = 1; }
        if (press) {
          press = false;
          st.used++;
          const d = Math.abs(st.m - st.zc);
          st.flash = 0.35;
          if (d <= p.zone / 2) { st.good++; st.lastGood = true; audio.sfx.good(); elM.textContent = ['Good!', 'Strong!', 'Perfect!'][Math.min(2, Math.floor((1 - d / (p.zone / 2)) * 3))]; }
          else if (d <= p.zone) { st.lastGood = false; audio.sfx.click(); elM.textContent = 'Close... not quite.'; }
          else { st.bad++; st.lastGood = false; audio.sfx.bad(); elM.textContent = p.variant === 'heave' ? 'The oxen slip in the mud!' : p.variant === 'repair' ? 'Missed! The peg splits.' : 'A gust! The flame blows out.'; }
          st.wait = 0.7;
        }
      }
      st.flash -= dt;
      drawTimingArt(g, p, s, st, t);
      // meter
      const X = 50, W = 220, Y = 208;
      rect(g, X - 2, Y - 2, W + 4, 14, 15);
      rect(g, X, Y, W, 10, 4);
      const z0 = (st.zc - p.zone) * W, z1 = (st.zc + p.zone) * W;
      rect(g, X + Math.max(0, z0), Y, Math.min(W, z1) - Math.max(0, z0), 10, 14);
      rect(g, X + (st.zc - p.zone / 2) * W, Y, p.zone * W, 10, 2);
      rect(g, X + (st.zc - p.zone / 4) * W, Y + 2, (p.zone / 2) * W, 6, 10);
      rect(g, X + st.m * W - 1, Y - 4, 3, 18, 15);
      rect(g, X + st.m * W, Y - 4, 1, 18, 0);
      elP.innerHTML = `Tries <span class="c15">${st.used}/${p.tries}</span> · Good <span class="c10">${st.good}/${p.needed}</span>`;
    });
  });
}

