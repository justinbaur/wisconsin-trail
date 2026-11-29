import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { rect, px, line, ellipse, dither, hash, buffer } from '../gfx/ega.js';
import { drawAnimal, ANIMALS, drawOak, drawPine, drawMaple, drawBush } from '../gfx/sprites.js';
import { drawSky, groundColors, sceneSeason } from '../gfx/scenes.js';
import { month, segment, plural } from '../game/state.js';
import { passDays } from './common.js';

const CARRY = 120;
const DURATION = 30;
const monitor = document.getElementById('monitor');

function spawnTable(s) {
  const m = month(s);
  const winter = m === 11 || m <= 2;
  const migr = [3, 4, 8, 9].includes(m);
  const seg = segment(s);
  return [
    ['deer', 4], ['turkey', 3], ['rabbit', 3], ['squirrel', seg.terrain === 'forest' ? 3 : 1.5],
    ['bear', winter ? 0 : seg.terrain === 'forest' ? 1.2 : 0.5],
    ['elk', seg.terrain === 'prairie' || seg.terrain === 'openings' || seg.terrain === 'hills' ? 0.6 : 0.3],
    ['pigeon', migr ? 2.5 : 0.4],
  ];
}

function pickKind(table) {
  const total = table.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return 'rabbit';
}

function drawBackground(g, s, seed) {
  const se = sceneSeason(s);
  const seg = segment(s);
  drawSky(g, s.weather.kind === 'fog' ? 'fog' : s.weather.kind, 70, 320, 0);
  const [c1, c2, d] = groundColors(se, seg.terrain);
  dither(g, 0, 70, 320, 170, c1, c2, d);
  const treeC = se === 'winter' ? 8 : se === 'fall' ? 6 : 2;
  for (let i = 0; i < 46; i++) ellipse(g, i * 7 + hash(i + seed) * 4, 70, 5 + hash(i) * 3, 4 + hash(i + 2) * 3, treeC);
  const dense = seg.terrain === 'forest' ? 12 : seg.terrain === 'openings' ? 8 : 4;
  const items = [];
  for (let i = 0; i < dense; i++) items.push({ x: hash(i * 3 + seed) * 320, y: 80 + hash(i * 5 + seed + 1) * 150, i });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    const sz = 0.8 + ((it.y - 80) / 150) * 1.4;
    const kind = seg.terrain === 'forest' ? (s.branch === 'north' ? (it.i % 2 ? 'pine' : 'maple') : 'maple') : 'oak';
    if (kind === 'pine') drawPine(g, it.x, it.y, se, sz);
    else if (kind === 'maple') drawMaple(g, it.x, it.y, se, sz, it.i);
    else drawOak(g, it.x, it.y, se, sz, it.i);
  }
  for (let i = 0; i < 30; i++) drawBush(g, hash(i * 9 + seed) * 320, 90 + hash(i * 11 + seed) * 150, se);
}

export async function huntScreen(s) {
  ui.setMode('text');
  ui.clear();
  if (s.shots <= 0) {
    ui.line('You have no powder and shot. You cannot hunt.');
    await ui.pause();
    return true;
  }
  ui.line('Go Hunting', 'bar');
  ui.block(ui.touch
    ? 'Tap an animal to shoot it. Each shot uses powder and lead.\n\nYou have 30 seconds. You can carry about 120 pounds of meat back to the wagon.'
    : 'Move the sights with the MOUSE or the ARROW KEYS.\nClick or press SPACE BAR to shoot.\n\nYou have 30 seconds. You can carry about 120 pounds of meat back to the wagon.');
  await ui.pause();

  const key = Math.floor(s.miles / 25);
  const pressure = s.hunted[key] || 0;
  s.hunted[key] = pressure + 1;
  const seed = (s.miles * 13 + s.day) | 0;
  const bg = buffer(320, 240);
  drawBackground(bg.g, s, seed);
  const sprite = buffer(64, 48);
  const table = spawnTable(s);

  const result = await new Promise((resolve) => {
    ui.setMode('full');
    const st = {
      cx: 160, cy: 140, time: DURATION, animals: [], spawnT: 0.4, meat: 0, shotsUsed: 0, flash: 0, frameT: 0, frame: 0, msg: '', msgT: 0, killed: [],
    };
    let fire = false, done = false;
    const onMove = (e) => { const p = ui.canvasPoint(e); st.cx = p.x; st.cy = p.y; };
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('.hud-btn')) return;
      const p = ui.canvasPoint(e); st.cx = p.x; st.cy = p.y; fire = true;
    };
    monitor.addEventListener('pointermove', onMove);
    setTimeout(() => monitor.addEventListener('pointerdown', onDown), 0);
    ui.setKeyHandler((e) => { if (e.key === ' ' && !e.repeat) fire = true; if (e.key === 'Escape') end(); });
    ui.hud(`<div class="hud-row" style="top:1%"><span id="h-shots"></span><span id="h-meat"></span><span id="h-time"></span></div>
<div class="hud-center c14" id="h-msg" style="top:12%"></div>
<button class="hud-btn" id="h-stop" style="right:2%;bottom:2%">Stop hunting</button>`);
    const elS = document.getElementById('h-shots'), elM = document.getElementById('h-meat'), elT = document.getElementById('h-time'), elMsg = document.getElementById('h-msg');
    document.getElementById('h-stop').addEventListener('click', () => end());

    function end() {
      if (done) return;
      done = true;
      ui.stopAnim();
      monitor.removeEventListener('pointermove', onMove);
      monitor.removeEventListener('pointerdown', onDown);
      ui.setKeyHandler(null);
      ui.hud('');
      setTimeout(() => resolve(st), 0);
    }

    function spawn() {
      const kind = pickKind(table);
      const a = ANIMALS[kind];
      const dir = Math.random() < 0.5 ? 1 : -1;
      const sp = a.speed[0] + Math.random() * (a.speed[1] - a.speed[0]);
      if (kind === 'pigeon') {
        const n = 6 + Math.floor(Math.random() * 10);
        const y0 = 15 + Math.random() * 40;
        for (let i = 0; i < n; i++) {
          st.animals.push({ kind, dir, x: dir > 0 ? -10 - i * 9 - Math.random() * 8 : 330 + i * 9 + Math.random() * 8, y: y0 + (Math.random() - 0.5) * 16, sp, sc: 1, t: 0, dead: 0, phase: Math.random() * 6 });
        }
        return;
      }
      const y = 95 + Math.random() * 135;
      const sc = y > 120 ? 2 : 1;
      st.animals.push({ kind, dir, x: dir > 0 ? -30 : 350, y, sp, sc, t: 0, dead: 0, pause: 0, phase: Math.random() * 6 });
    }

    function bbox(an) {
      const a = ANIMALS[an.kind];
      const w = a.w * an.sc, h = (a.h + (an.kind === 'elk' ? 6 : 0)) * an.sc;
      return { x: an.x - w / 2, y: an.y - h, w, h };
    }

    function shoot() {
      if (s.shots <= 0) { st.msg = 'Out of powder and shot!'; st.msgT = 1.5; return; }
      s.shots--;
      st.shotsUsed++;
      st.flash = 0.08;
      audio.sfx.shot();
      let hit = null;
      const live = st.animals.filter((a) => !a.dead).sort((a, b) => b.y - a.y);
      for (const an of live) {
        const b = bbox(an);
        const pad = an.kind === 'pigeon' ? 3 : 1;
        if (st.cx >= b.x - pad && st.cx <= b.x + b.w + pad && st.cy >= b.y - pad && st.cy <= b.y + b.h + pad) { hit = an; break; }
      }
      if (hit) {
        hit.dead = 1.5;
        st.meat += ANIMALS[hit.kind].lb;
        st.killed.push(hit.kind);
        audio.sfx.hit();
        st.msg = `You shot a ${hit.kind === 'pigeon' ? 'passenger pigeon' : hit.kind}!`;
        st.msgT = 1.2;
      }
      for (const an of live) if (an !== hit && Math.abs(an.x - st.cx) < 120) { an.pause = 0; an.sp *= 1.4; }
    }

    ui.animate((dt) => {
      if (done) return;
      st.time -= dt;
      if (st.time <= 0) { end(); return; }
      const mv = 150 * dt;
      if (ui.keys.has('ArrowLeft')) st.cx -= mv;
      if (ui.keys.has('ArrowRight')) st.cx += mv;
      if (ui.keys.has('ArrowUp')) st.cy -= mv;
      if (ui.keys.has('ArrowDown')) st.cy += mv;
      st.cx = Math.max(0, Math.min(319, st.cx));
      st.cy = Math.max(10, Math.min(239, st.cy));
      if (fire) { fire = false; shoot(); }
      st.spawnT -= dt;
      if (st.spawnT <= 0 && st.animals.filter((a) => !a.dead).length < 5) {
        spawn();
        st.spawnT = (0.8 + Math.random() * 1.6) * (1 + pressure * 0.5);
      }
      st.frameT += dt;
      if (st.frameT > 0.15) { st.frameT = 0; st.frame++; }
      for (const an of st.animals) {
        an.t += dt;
        if (an.dead) { an.dead -= dt; continue; }
        if (an.pause > 0) { an.pause -= dt; continue; }
        an.x += an.dir * an.sp * dt;
        if (an.kind === 'pigeon') an.y += Math.sin(an.t * 6 + an.phase) * 0.4;
        if (an.kind === 'rabbit') an.y += Math.sin(an.t * 10 + an.phase) * 0.5;
        if ((an.kind === 'deer' || an.kind === 'elk' || an.kind === 'turkey') && Math.random() < dt * 0.25) an.pause = 0.8 + Math.random() * 1.5;
      }
      st.animals = st.animals.filter((an) => an.dead >= 0 && (an.dir > 0 ? an.x < 380 : an.x > -60) && an.y < 260);
      // draw
      const g = ui.g;
      g.drawImage(bg.cv, 0, 0);
      const sorted = st.animals.slice().sort((a, b) => a.y - b.y);
      for (const an of sorted) {
        const a = ANIMALS[an.kind];
        sprite.g.clearRect(0, 0, 64, 48);
        const moving = !an.dead && !(an.pause > 0);
        const fr = moving ? st.frame + (an.kind === 'pigeon' ? Math.floor(an.phase) : 0) : 0;
        drawAnimal(sprite.g, an.kind, an.dir > 0 ? 2 : 62, 40, fr, an.dir, !!an.dead && an.kind !== 'pigeon');
        const left = an.dir > 0 ? 2 : 62 - a.w;
        if (an.dead && an.kind === 'pigeon') { an.y += 60 * dt; }
        g.drawImage(sprite.cv, Math.round(an.x - (a.w * an.sc) / 2 - left * an.sc), Math.round(an.y - 40 * an.sc), 64 * an.sc, 48 * an.sc);
      }
      // sights
      const x = Math.round(st.cx), y = Math.round(st.cy);
      for (const [c, o] of [[0, 1], [15, 0]]) {
        line(g, x - 7 + o, y + o, x - 2 + o, y + o, c);
        line(g, x + 2 + o, y + o, x + 7 + o, y + o, c);
        line(g, x + o, y - 7 + o, x + o, y - 2 + o, c);
        line(g, x + o, y + 2 + o, x + o, y + 7 + o, c);
      }
      px(g, x, y, 12);
      if (st.flash > 0) { st.flash -= dt; rect(g, x - 3, y - 3, 7, 7, 14); }
      elS.textContent = `Shots: ${s.shots}`;
      elM.textContent = `Meat: ${st.meat} lb`;
      elT.textContent = `Time: ${Math.ceil(st.time)}`;
      if (st.msgT > 0) { st.msgT -= dt; elMsg.textContent = st.msg; } else elMsg.textContent = '';
    });
  });

  ui.setMode('text');
  ui.clear();
  ui.line('Hunting Results', 'bar');
  ui.line(`You used ${plural(result.shotsUsed, 'shot')}.`);
  if (result.killed.length) {
    const counts = {};
    for (const k of result.killed) counts[k] = (counts[k] || 0) + 1;
    const names = { deer: ['deer', 'deer'], turkey: ['wild turkey', 'wild turkeys'], rabbit: ['rabbit', 'rabbits'], squirrel: ['squirrel', 'squirrels'], bear: ['black bear', 'black bears'], elk: ['elk', 'elk'], pigeon: ['passenger pigeon', 'passenger pigeons'] };
    ui.line(`You shot: ${Object.entries(counts).map(([k, n]) => `${n} ${n === 1 ? names[k][0] : names[k][1]}`).join(', ')}.`);
    ui.line(`From the animals you shot, you got <span class="c15">${result.meat} pounds</span> of meat.`);
    let got = result.meat;
    if (got > CARRY) { got = CARRY; ui.line(`However, you were only able to carry <span class="c15">${CARRY} pounds</span> back to the wagon.`); }
    s.food += got;
    audio.sfx.good();
  } else ui.line('You were unable to shoot any food.');
  if (pressure >= 2) ui.line('<span class="dim">The game around here is growing scarce.</span>');
  await ui.pause();
  return passDays(s, 1, 'activity');
}
