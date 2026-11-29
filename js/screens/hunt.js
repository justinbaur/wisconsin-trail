// Hunting mini-game. A muzzle-loading rifle (slow reload), swaying sights,
// pixel-exact hits, and real cover: trees, thickets, rocks and logs drawn in
// depth order that block shots at animals behind them.
import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { rect, px, line, ellipse, dither, ditherEllipse, hash, buffer } from '../gfx/ega.js';
import { drawAnimal, ANIMALS, drawOak, drawPine, drawMaple } from '../gfx/sprites.js';
import { drawSky, groundColors, sceneSeason } from '../gfx/scenes.js';
import { month, segment, plural } from '../game/state.js';
import { passDays } from './common.js';

const CARRY = 100;
const DURATION = 30;
const RELOAD = 1.7;
const MAX_GROUND = 3;
const monitor = document.getElementById('monitor');

function spawnTable(s) {
  const m = month(s);
  const winter = m === 11 || m <= 2;
  const migr = [3, 4, 8, 9].includes(m);
  const seg = segment(s);
  return [
    ['deer', 4], ['turkey', 3], ['rabbit', 3], ['squirrel', seg.terrain === 'forest' ? 3 : 1.5],
    ['bear', winter ? 0 : seg.terrain === 'forest' ? 0.5 : 0.2],
    ['elk', seg.terrain === 'prairie' || seg.terrain === 'openings' || seg.terrain === 'hills' ? 0.4 : 0.2],
    ['pigeon', migr ? 2.5 : 0.4],
  ];
}

function pickKind(table) {
  const total = table.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of table) { r -= w; if (r <= 0) return k; }
  return 'rabbit';
}

// ---------- cover objects (pre-rendered, with an opacity mask) ----------
function makeCover(kind, x, y, sz, season, seed) {
  const W = Math.ceil(44 * sz) + 6, H = Math.ceil(40 * sz) + 6;
  const b = buffer(W, H);
  const g = b.g;
  const cx = Math.floor(W / 2), base = H - 2;
  const green = season === 'winter' ? [8, 7] : season === 'fall' ? [6, 14] : season === 'late' || season === 'thaw' ? [6, 8] : [2, 10];
  switch (kind) {
    case 'oak': drawOak(g, cx, base, season, sz, seed); break;
    case 'maple': drawMaple(g, cx, base, season, sz, seed); break;
    case 'pine': drawPine(g, cx, base, season, sz); break;
    case 'thicket': {
      const r = (v) => Math.max(1, Math.round(v * sz));
      const dark = green[0] === 2 ? 0 : green[0] === 6 ? 4 : 0;
      ditherEllipse(g, cx - r(7), base - r(5), r(8), r(5), green[0], dark, 1);
      ditherEllipse(g, cx + r(7), base - r(5), r(8), r(5), green[0], dark, 1);
      ditherEllipse(g, cx, base - r(9), r(9), r(6), green[0], dark, 1);
      ditherEllipse(g, cx - r(2), base - r(11), r(6), r(3), green[0], green[1], 1);
      if (season === 'winter') ellipse(g, cx, base - r(14), r(6), r(1), 15);
      break;
    }
    case 'grass': {
      const c = season === 'winter' ? 7 : season === 'fall' || season === 'late' || season === 'thaw' ? 14 : 10;
      for (let i = 0; i < 14 * sz; i++) {
        const gx = cx - 10 * sz + hash(seed + i) * 20 * sz;
        const h = (8 + hash(seed + i * 3) * 10) * sz;
        line(g, gx, base, gx + (hash(i) - 0.5) * 4, base - h, i % 3 ? c : 2);
      }
      break;
    }
    case 'rock': {
      const r = (v) => Math.max(1, Math.round(v * sz));
      ellipse(g, cx, base - r(5), r(11), r(6), 8);
      ellipse(g, cx - r(3), base - r(8), r(6), r(3), 7);
      px(g, cx - r(5), base - r(10), 15);
      if (season === 'winter') ellipse(g, cx, base - r(10), r(7), r(1), 15);
      break;
    }
    case 'log': {
      const L = Math.round(30 * sz), T = Math.max(3, Math.round(5 * sz));
      rect(g, cx - L / 2, base - T, L, T, 6);
      rect(g, cx - L / 2, base - T, L, 1, 14);
      ellipse(g, cx + L / 2, base - T / 2, Math.max(1, T / 3), T / 2, 14);
      ellipse(g, cx + L / 2, base - T / 2, 1, 1, 6);
      if (season !== 'winter') px(g, cx - L / 4, base - T - 1, 2);
      break;
    }
    default: break;
  }
  const data = g.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = data[i * 4 + 3] > 0 ? 1 : 0;
  return { kind, x, y, left: Math.round(x - cx), top: Math.round(y - base), w: W, h: H, cv: b.cv, mask };
}
function coverHit(c, x, y) {
  const lx = Math.floor(x - c.left), ly = Math.floor(y - c.top);
  if (lx < 0 || ly < 0 || lx >= c.w || ly >= c.h) return false;
  return c.mask[ly * c.w + lx] === 1;
}

function buildScene(s, seed) {
  const se = sceneSeason(s);
  const seg = segment(s);
  const bg = buffer(320, 240);
  const g = bg.g;
  drawSky(g, s.weather.kind === 'fog' ? 'fog' : s.weather.kind, 70, 320, 0);
  const [c1, c2, d] = groundColors(se, seg.terrain);
  dither(g, 0, 70, 320, 170, c1, c2, d);
  const treeC = se === 'winter' || se === 'late' || se === 'thaw' ? 8 : se === 'fall' ? 6 : 2;
  for (let i = 0; i < 46; i++) ellipse(g, i * 7 + hash(i + seed) * 4, 70, 5 + hash(i) * 3, 4 + hash(i + 2) * 3, treeC);

  const north = s.branch === 'north';
  const treeKinds = seg.terrain === 'forest' ? (north ? ['pine', 'pine', 'maple'] : ['maple', 'oak']) : ['oak'];
  const counts = {
    forest: { tree: 13, thicket: 9, grass: 2, rock: 2, log: 4 },
    openings: { tree: 9, thicket: 9, grass: 5, rock: 2, log: 3 },
    prairie: { tree: 4, thicket: 8, grass: 14, rock: 2, log: 1 },
    marsh: { tree: 3, thicket: 6, grass: 14, rock: 1, log: 2 },
    hills: { tree: 6, thicket: 7, grass: 6, rock: 7, log: 2 },
  }[seg.terrain] || { tree: 6, thicket: 8, grass: 8, rock: 2, log: 2 };
  const cover = [];
  let n = 0;
  for (const [kind, num] of Object.entries(counts)) {
    for (let i = 0; i < num; i++, n++) {
      const x = 8 + hash(seed + n * 13) * 304;
      const y = 82 + hash(seed + n * 29 + 5) * 152;
      const depth = (y - 80) / 160;
      const sz = kind === 'tree' ? 0.75 + depth * 1.3 : 0.7 + depth * 1.1;
      const k = kind === 'tree' ? treeKinds[Math.floor(hash(seed + n) * treeKinds.length)] : kind;
      cover.push(makeCover(k, x, y, sz, se, n));
    }
  }
  return { bg, cover };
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
  ui.block(`${ui.touch ? 'TAP where you want to shoot.' : 'Aim with the MOUSE or ARROW KEYS. Click or press SPACE BAR to shoot.'}

Your rifle is a muzzle-loader. After every shot it takes a moment to <span class="c15">reload</span>. The sights sway as you breathe, and <span class="c15">holding still</span> steadies them.

Animals behind <span class="c10">trees, brush, rocks and logs</span> are hidden. A shot that hits cover is wasted.

You have 30 seconds. You can carry only <span class="c15">${CARRY} pounds</span> of meat back to the wagon.`);
  await ui.pause();

  const key = Math.floor(s.miles / 25);
  const pressure = s.hunted[key] || 0;
  s.hunted[key] = pressure + 1;
  const seed = (s.miles * 13 + s.day * 7) | 0;
  const { bg, cover } = buildScene(s, seed);
  const sprite = buffer(64, 48);
  const probe = buffer(64, 48);
  const table = spawnTable(s);

  const result = await new Promise((resolve) => {
    ui.setMode('full');
    const st = {
      cx: 160, cy: 140, time: DURATION, animals: [], spawnT: 1.2, meat: 0, shotsUsed: 0, blocked: 0, missed: 0,
      flash: 0, frameT: 0, frame: 0, msg: '', msgT: 0, killed: [], reload: 0, still: 0, puffs: [],
    };
    let fire = false, done = false;
    const onMove = (e) => { const p = ui.canvasPoint(e); st.cx = p.x; st.cy = p.y; st.still = 0; };
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('.hud-btn')) return;
      const p = ui.canvasPoint(e);
      if (ui.touch) { st.cx = p.x; st.cy = p.y; }
      fire = true;
    };
    monitor.addEventListener('pointermove', onMove);
    setTimeout(() => monitor.addEventListener('pointerdown', onDown), 0);
    ui.setKeyHandler((e) => { if (e.key === ' ' && !e.repeat) fire = true; if (e.key === 'Escape') end(); });
    ui.hud(`<div class="hud-row" style="top:1%"><span id="h-shots"></span><span id="h-meat"></span><span id="h-time"></span></div>
<div class="hud-center c14" id="h-msg" style="top:12%"></div>
<div class="hud-center" id="h-reload" style="bottom:3%"></div>
<button class="hud-btn" id="h-stop" style="right:2%;bottom:2%">Stop hunting</button>`);
    const elS = document.getElementById('h-shots'), elM = document.getElementById('h-meat'), elT = document.getElementById('h-time');
    const elMsg = document.getElementById('h-msg'), elR = document.getElementById('h-reload');
    document.getElementById('h-stop').addEventListener('click', () => end());
    const say = (m, t = 1.2) => { st.msg = m; st.msgT = t; };
    if (location.search.includes('debug')) window.__hunt = { st, cover, placement: (an) => placement(an) };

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
      const sp = (a.speed[0] + Math.random() * (a.speed[1] - a.speed[0])) * (kind === 'deer' ? 1.15 : 1);
      if (kind === 'pigeon') {
        const n = 5 + Math.floor(Math.random() * 8);
        const y0 = 14 + Math.random() * 40;
        for (let i = 0; i < n; i++) {
          st.animals.push({ kind, dir, x: dir > 0 ? -10 - i * 10 - Math.random() * 8 : 330 + i * 10 + Math.random() * 8, y: y0 + (Math.random() - 0.5) * 16, sp, sc: 1, t: 0, dead: 0, phase: Math.random() * 6, vy: 0, pause: 0, alert: false });
        }
        return;
      }
      if (st.animals.filter((x) => !x.dead && x.kind !== 'pigeon').length >= MAX_GROUND) return;
      const y = 92 + Math.random() * 140;
      const sc = y > 190 ? 2 : 1;
      st.animals.push({ kind, dir, x: dir > 0 ? -30 : 350, y, sp, sc, t: 0, dead: 0, pause: 0, phase: Math.random() * 6, vy: 0, zig: 0, alert: false, fly: false, hp: kind === 'bear' || kind === 'elk' ? 2 : 1 });
    }

    function alertNear(x, y, radius) {
      for (const an of st.animals) {
        if (an.dead || an.alert) continue;
        if (Math.abs(an.x - x) < radius && Math.abs(an.y - y) < radius) {
          an.alert = true;
          an.pause = 0;
          an.sp *= an.kind === 'bear' ? 1.3 : 1.7;
          if (Math.random() < 0.3 && an.kind !== 'pigeon') an.dir = -an.dir;
          if (an.kind === 'turkey') { an.fly = true; an.sp = 120; }
        }
      }
    }

    // where an animal is drawn (also used for pixel-exact hit tests)
    function placement(an) {
      const a = ANIMALS[an.kind];
      const bob = an.kind === 'deer' && !an.pause && !an.dead ? Math.abs(Math.sin(an.t * 9)) * 3 : 0;
      const left = an.dir > 0 ? 2 : 62 - a.w;
      return { dx: Math.round(an.x - (a.w * an.sc) / 2 - left * an.sc), dy: Math.round(an.y - bob - 40 * an.sc), sc: an.sc };
    }
    function animalFrame(an) {
      const moving = !an.dead && !(an.pause > 0);
      return moving ? st.frame + (an.kind === 'pigeon' ? Math.floor(an.phase) : 0) : 0;
    }
    function animalHit(an, x, y) {
      const pl = placement(an);
      const lx = Math.floor((x - pl.dx) / pl.sc), ly = Math.floor((y - pl.dy) / pl.sc);
      if (lx < 0 || ly < 0 || lx >= 64 || ly >= 48) return false;
      probe.g.clearRect(0, 0, 64, 48);
      drawAnimal(probe.g, an.kind, an.dir > 0 ? 2 : 62, 40, animalFrame(an), an.dir, false);
      return probe.g.getImageData(lx, ly, 1, 1).data[3] > 0;
    }

    function shoot(t) {
      if (st.reload > 0) { audio.sfx.click(); say('Still reloading!', 0.6); return; }
      if (s.shots <= 0) { say('Out of powder and shot!', 1.5); return; }
      s.shots--;
      st.shotsUsed++;
      st.reload = RELOAD;
      st.flash = 0.08;
      audio.sfx.shot();
      const sway = swayAt(t);
      const x = st.cx + sway[0], y = st.cy + sway[1];
      // nearest first: whatever is in front takes the bullet
      const things = [
        ...cover.map((c) => ({ y: c.y, c })),
        ...st.animals.filter((an) => !an.dead).map((an) => ({ y: an.y, an })),
      ].sort((a, b) => b.y - a.y);
      let hit = null, blocker = null;
      for (const th of things) {
        if (th.c && coverHit(th.c, x, y)) { blocker = th.c; break; }
        if (th.an && animalHit(th.an, x, y)) { hit = th.an; break; }
      }
      if (hit && hit.hp > 1) {
        hit.hp--;
        audio.sfx.hit();
        st.puffs.push({ x, y, t: 0.4, c: 4 });
        say(`You wounded the ${hit.kind}! It's running!`);
        hit.alert = false; // let it bolt again even if already alarmed
      } else if (hit) {
        hit.dead = 1.5;
        st.meat += ANIMALS[hit.kind].lb;
        st.killed.push(hit.kind);
        audio.sfx.hit();
        const name = hit.kind === 'pigeon' ? 'passenger pigeon' : hit.kind;
        say(`You shot ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}!`);
      } else if (blocker) {
        st.blocked++;
        st.puffs.push({ x, y, t: 0.5, c: blocker.kind === 'rock' ? 7 : 6 });
        audio.sfx.bad();
        say(blocker.kind === 'rock' ? 'The ball ricochets off a rock!' : blocker.kind === 'grass' ? 'The ball is lost in the tall grass.' : blocker.kind === 'log' ? 'Thunk! The ball buries itself in a log.' : blocker.kind === 'thicket' ? 'The ball tears through the brush.' : 'Thunk! Your shot hits a tree.', 1);
      } else {
        st.missed++;
        st.puffs.push({ x, y, t: 0.3, c: 15 });
      }
      alertNear(x, y, hit ? 160 : 120);
    }

    function swayAt(t) {
      const k = st.still > 0.6 ? 0.35 : 1;
      return [
        (Math.sin(t * 1.7) * 2.6 + Math.sin(t * 3.3 + 1) * 1.2) * k,
        (Math.cos(t * 1.3) * 2.2 + Math.sin(t * 2.7) * 1.1) * k,
      ];
    }

    ui.animate((dt, t) => {
      if (done) return;
      st.time -= dt;
      if (st.time <= 0) { end(); return; }
      const mv = 130 * dt;
      let moved = false;
      if (ui.keys.has('ArrowLeft')) { st.cx -= mv; moved = true; }
      if (ui.keys.has('ArrowRight')) { st.cx += mv; moved = true; }
      if (ui.keys.has('ArrowUp')) { st.cy -= mv; moved = true; }
      if (ui.keys.has('ArrowDown')) { st.cy += mv; moved = true; }
      if (moved) st.still = 0; else st.still += dt;
      st.cx = Math.max(0, Math.min(319, st.cx));
      st.cy = Math.max(10, Math.min(239, st.cy));
      if (st.reload > 0) st.reload -= dt;
      if (fire) { fire = false; shoot(t); }
      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        spawn();
        st.spawnT = (1.6 + Math.random() * 1.8) * (1 + pressure * 0.5);
      }
      st.frameT += dt;
      if (st.frameT > 0.13) { st.frameT = 0; st.frame++; }
      for (const an of st.animals) {
        an.t += dt;
        if (an.dead) { an.dead -= dt; if (an.kind === 'pigeon' || an.fly) an.y += 70 * dt; continue; }
        if (an.pause > 0) { an.pause -= dt; continue; }
        an.x += an.dir * an.sp * dt;
        if (an.kind === 'pigeon') an.y += Math.sin(an.t * 6 + an.phase) * 0.5;
        else if (an.fly) { an.y -= 50 * dt; if (an.y < 20) an.y = 20; }
        else {
          if (an.kind === 'rabbit' || an.kind === 'squirrel' || (an.kind === 'deer' && an.alert)) {
            an.zig -= dt;
            if (an.zig <= 0) { an.zig = 0.25 + Math.random() * 0.4; an.vy = (Math.random() - 0.5) * (an.kind === 'deer' ? 60 : 90); }
            an.y = Math.max(90, Math.min(232, an.y + an.vy * dt));
            an.sc = an.y > 190 ? 2 : 1;
          }
          if (!an.alert && (an.kind === 'deer' || an.kind === 'elk' || an.kind === 'turkey') && Math.random() < dt * 0.15) an.pause = 0.4 + Math.random() * 0.8;
        }
      }
      st.animals = st.animals.filter((an) => an.dead >= 0 && (an.dir > 0 ? an.x < 380 : an.x > -60) && an.y < 260);

      // ---- draw: background, then cover and animals in depth order ----
      const g = ui.g;
      g.drawImage(bg.cv, 0, 0);
      const items = [
        ...cover.map((c) => ({ y: c.y, c })),
        ...st.animals.map((an) => ({ y: an.kind === 'pigeon' || an.fly ? -1 : an.y, an })),
      ].sort((a, b) => a.y - b.y);
      for (const it of items) {
        if (it.c) { g.drawImage(it.c.cv, it.c.left, it.c.top); continue; }
        const an = it.an;
        sprite.g.clearRect(0, 0, 64, 48);
        drawAnimal(sprite.g, an.kind, an.dir > 0 ? 2 : 62, 40, animalFrame(an), an.dir, !!an.dead && an.kind !== 'pigeon' && !an.fly);
        const pl = placement(an);
        g.drawImage(sprite.cv, pl.dx, pl.dy, 64 * pl.sc, 48 * pl.sc);
      }
      for (const p of st.puffs) {
        p.t -= dt;
        for (let i = 0; i < 6; i++) px(g, p.x + (hash(i + p.x) - 0.5) * 8 * (1 - p.t), p.y + (hash(i * 3 + p.y) - 0.5) * 8 * (1 - p.t), p.c);
      }
      st.puffs = st.puffs.filter((p) => p.t > 0);

      // sights
      const sw = swayAt(t);
      const x = Math.round(st.cx + sw[0]), y = Math.round(st.cy + sw[1]);
      const ready = st.reload <= 0;
      for (const [c, o] of [[0, 1], [ready ? 15 : 8, 0]]) {
        line(g, x - 7 + o, y + o, x - 2 + o, y + o, c);
        line(g, x + 2 + o, y + o, x + 7 + o, y + o, c);
        line(g, x + o, y - 7 + o, x + o, y - 2 + o, c);
        line(g, x + o, y + 2 + o, x + o, y + 7 + o, c);
      }
      if (ready) px(g, x, y, 12);
      if (st.flash > 0) { st.flash -= dt; rect(g, x - 2, y - 2, 5, 5, 14); }

      elS.textContent = `Shots: ${s.shots}`;
      elM.innerHTML = `Meat: <span class="${st.meat > CARRY ? 'c12' : 'c15'}">${st.meat}</span>/${CARRY} lb`;
      elT.textContent = `Time: ${Math.ceil(st.time)}`;
      elR.innerHTML = ready ? '' : `<span class="c7">Reloading${'.'.repeat(1 + Math.floor((1 - st.reload / RELOAD) * 6))}</span>`;
      if (st.msgT > 0) { st.msgT -= dt; elMsg.textContent = st.msg; } else elMsg.textContent = '';
    });
  });

  ui.setMode('text');
  ui.clear();
  ui.line('Hunting Results', 'bar');
  const extra = [];
  if (result.blocked) extra.push(`${result.blocked} hit cover`);
  if (result.missed) extra.push(`${result.missed} missed`);
  ui.line(`You fired ${plural(result.shotsUsed, 'shot')}${extra.length ? ` (${extra.join(', ')})` : ''}.`);
  if (result.killed.length) {
    const counts = {};
    for (const k of result.killed) counts[k] = (counts[k] || 0) + 1;
    const names = { deer: ['deer', 'deer'], turkey: ['wild turkey', 'wild turkeys'], rabbit: ['rabbit', 'rabbits'], squirrel: ['squirrel', 'squirrels'], bear: ['black bear', 'black bears'], elk: ['elk', 'elk'], pigeon: ['passenger pigeon', 'passenger pigeons'] };
    ui.line(`You shot: ${Object.entries(counts).map(([k, n]) => `${n} ${n === 1 ? names[k][0] : names[k][1]}`).join(', ')}.`);
    ui.line(`From the animals you shot, you got <span class="c15">${result.meat} pounds</span> of meat.`);
    let got = result.meat;
    if (got > CARRY) {
      got = CARRY;
      ui.line(`However, you were only able to carry <span class="c15">${CARRY} pounds</span> back to the wagon. The other ${result.meat - CARRY} pounds were left for the wolves.`);
    }
    s.food += got;
    audio.sfx.good();
  } else ui.line('You were unable to shoot any food.');
  if (pressure >= 2) ui.line('<span class="dim">The game around here is growing scarce.</span>');
  await ui.pause();
  return passDays(s, 1, 'activity');
}
