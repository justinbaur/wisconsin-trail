// Procedural EGA sprites: wagon & oxen, people, trees, buildings, animals, fish.
import { rect, px, line, ellipse, circleOutline, poly, ditherPoly, ditherEllipse, painter, hash } from './ega.js';

// ---------- Wagon and team ----------
// (x, y) = rear of wagon at ground level. dir = -1 faces left.
export function drawWagon(g, x, y, frame = 0, dir = -1, { team = true, driver = true, oxen = 2 } = {}) {
  const P = painter(g, x, y, dir);
  const wheel = (dx, dy, r) => {
    const cx = dir > 0 ? x + dx : x - dx;
    const cy = y + dy;
    circleOutline(g, cx, cy, r, 0);
    circleOutline(g, cx, cy, r - 1, 6);
    if (frame % 2 === 0) {
      line(g, cx - r + 1, cy, cx + r - 1, cy, 6);
      line(g, cx, cy - r + 1, cx, cy + r - 1, 6);
    } else {
      const d = Math.round((r - 1) * 0.7);
      line(g, cx - d, cy - d, cx + d, cy + d, 6);
      line(g, cx - d, cy + d, cx + d, cy - d, 6);
    }
    rect(g, cx - 1, cy - 1, 2, 2, 0);
  };
  // team first (behind the wagon tongue)
  if (team && oxen > 0) {
    drawOx(g, P, 47, -2, frame + 1, 8);
    if (oxen > 1) drawOx(g, P, 45, 0, frame, 6);
    P.R(37, -10, 10, 1, 6); // tongue
  }
  // bonnet
  P.E(19, -16, 17, 15, 15);
  for (const bx of [8, 15, 22, 29]) {
    const h = Math.floor(15 * Math.sqrt(Math.max(0, 1 - ((bx - 19) / 17) ** 2)));
    P.R(bx, -16 - h + 1, 1, h, 7);
  }
  P.E(4, -21, 2, 4, 8); // rear opening
  // box
  P.R(1, -17, 36, 6, 6);
  P.R(1, -17, 36, 1, 0);
  P.R(1, -12, 36, 1, 0);
  P.R(9, -16, 1, 4, 0);
  P.R(28, -16, 1, 4, 0);
  P.R(3, -11, 33, 2, 8); // running gear
  wheel(8, -7, 7);
  wheel(31, -5, 5);
  if (team && driver) drawPerson(g, dir > 0 ? x + 52 : x - 52, y + 2, frame, dir, { shirt: 1, goad: true });
}

function drawOx(g, P, dx, dy, frame, color) {
  const legs = frame % 2 === 0 ? [2, 5, 12, 15] : [0, 6, 10, 16];
  for (const lx of legs) { P.R(dx + lx, dy - 7, 2, 7, color); P.R(dx + lx, dy - 1, 2, 1, 0); }
  P.R(dx, dy - 15, 18, 8, color);
  P.R(dx + 10, dy - 16, 5, 1, color);
  P.R(dx + 2, dy - 8, 12, 1, 0);
  P.R(dx - 1, dy - 14, 1, 7, color); // tail
  P.R(dx - 1, dy - 8, 1, 2, 0);
  P.R(dx + 17, dy - 15, 3, 2, 8); // yoke bow
  P.R(dx + 18, dy - 14, 5, 5, color); // head
  P.R(dx + 22, dy - 11, 2, 3, 7); // muzzle
  P.P(dx + 20, dy - 13, 0); // eye
  P.P(dx + 19, dy - 15, 15); P.P(dx + 20, dy - 16, 15); P.P(dx + 21, dy - 16, 15); // horn
}

// Person with feet at (x,y). opts: shirt colour, hat, dress, goad
export function drawPerson(g, x, y, frame = 0, dir = 1, { shirt = 1, pants = 8, dress = false, goad = false, hat = 0, skin = 12 } = {}) {
  const P = painter(g, x, y, dir);
  P.R(0, -18, 4, 1, hat);
  P.R(1, -20, 2, 2, hat);
  P.R(1, -17, 2, 3, skin);
  P.R(0, -14, 4, 6, shirt);
  if (dress) {
    P.R(-1, -8, 6, 6, shirt);
    P.R(0, -2, 1, 2, 0); P.R(3, -2, 1, 2, 0);
  } else {
    P.R(0, -8, 4, 3, pants);
    if (frame % 2 === 0) { P.R(0, -5, 1, 5, pants); P.R(3, -5, 1, 5, pants); }
    else { P.R(1, -5, 1, 5, pants); P.R(2, -5, 1, 5, pants); }
  }
  if (goad) P.L(4, -12, 9, -22, 6);
}

// ---------- Trees ----------
export function drawOak(g, x, y, season, sz = 1, seed = 0) {
  const s = (v) => Math.max(1, Math.round(v * sz));
  rect(g, x - s(1), y - s(11), s(2) + (sz > 1.2 ? 1 : 0), s(11), 6);
  if (season === 'winter' || season === 'late' || season === 'thaw') {
    line(g, x, y - s(10), x - s(6), y - s(17), 6);
    line(g, x, y - s(10), x + s(6), y - s(18), 6);
    line(g, x, y - s(12), x, y - s(21), 6);
    line(g, x - s(3), y - s(14), x - s(7), y - s(13), 6);
    line(g, x + s(3), y - s(15), x + s(8), y - s(15), 6);
    if (season === 'winter') { px(g, x - s(6), y - s(18), 15); px(g, x + s(6), y - s(19), 15); px(g, x, y - s(22), 15); }
    return;
  }
  let c1 = 2, c2 = 10;
  if (season === 'fall') {
    const h = hash(seed * 7 + 3);
    [c1, c2] = h < 0.33 ? [6, 14] : h < 0.66 ? [4, 6] : [6, 2];
  }
  ellipse(g, x - s(5), y - s(13), s(5), s(4), c1);
  ellipse(g, x + s(5), y - s(13), s(5), s(4), c1);
  ellipse(g, x, y - s(17), s(7), s(5), c1);
  ditherEllipse(g, x - s(1), y - s(19), s(4), s(2), c1, c2, 0);
  if (season === 'spring') ditherEllipse(g, x + s(3), y - s(15), s(3), s(2), c1, 10, 0);
}

export function drawPine(g, x, y, season, sz = 1) {
  const s = (v) => Math.max(1, Math.round(v * sz));
  rect(g, x - s(1), y - s(4), s(2), s(4), 6);
  const tiers = [[0, 9, 13], [7, 7, 11], [13, 5, 9]];
  for (const [off, half, h] of tiers) {
    const base = y - s(3) - s(off);
    ditherPoly(g, [[x, base - s(h)], [x - s(half), base], [x + s(half) + 1, base]], 2, 0, 1);
    if (season === 'winter') rect(g, x - s(half) + 1, base - 1, s(half) * 2 - 1, 1, 15);
  }
  if (season === 'winter') px(g, x, y - s(25), 15);
}

export function drawMaple(g, x, y, season, sz = 1, seed = 0) {
  const s = (v) => Math.max(1, Math.round(v * sz));
  rect(g, x - s(1), y - s(9), s(2), s(9), 8);
  if (season === 'winter' || season === 'late' || season === 'thaw') {
    line(g, x, y - s(8), x - s(5), y - s(19), 8);
    line(g, x, y - s(8), x + s(5), y - s(19), 8);
    line(g, x, y - s(9), x, y - s(22), 8);
    return;
  }
  let c1 = 2, c2 = 10;
  if (season === 'fall') { const h = hash(seed + 11); [c1, c2] = h < 0.5 ? [4, 12] : [6, 14]; }
  ellipse(g, x, y - s(16), s(6), s(7), c1);
  ditherEllipse(g, x - s(2), y - s(19), s(3), s(3), c1, c2, 1);
}

export function drawBush(g, x, y, season) {
  if (season === 'winter') { ellipse(g, x, y - 2, 4, 2, 15); return; }
  const c = season === 'fall' || season === 'late' || season === 'thaw' ? 6 : 2;
  ellipse(g, x, y - 2, 4, 2, c);
  px(g, x - 1, y - 4, season === 'summer' ? 10 : c);
}

export function drawCattail(g, x, y, season) {
  const stem = season === 'winter' || season === 'late' ? 6 : 2;
  rect(g, x, y - 7, 1, 7, stem);
  rect(g, x, y - 7, 1, 3, 6);
  rect(g, x + 2, y - 5, 1, 5, stem);
  rect(g, x + 2, y - 5, 1, 2, 6);
}

// ---------- Buildings ----------
export function drawCabin(g, x, y, w = 20, h = 11, snow = false) {
  rect(g, x, y - h, w, h, 6);
  for (let yy = y - h + 1; yy < y; yy += 2) rect(g, x, yy, w, 1, 8);
  rect(g, x - 1, y - h, 1, h, 0);
  poly(g, [[x - 3, y - h], [x + w + 3, y - h], [x + w - 2, y - h - 7], [x + 2, y - h - 7]], 8);
  if (snow) poly(g, [[x - 2, y - h - 1], [x + w + 2, y - h - 1], [x + w - 2, y - h - 7], [x + 2, y - h - 7]], 15);
  rect(g, x + w - 6, y - h - 10, 3, 6, 7);
  rect(g, x + Math.floor(w / 2) - 2, y - 7, 4, 7, 0);
  rect(g, x + 3, y - 8, 3, 3, 14);
}

export function drawHouse(g, x, y, w = 18, h = 14, wall = 15, roof = 4, snow = false) {
  rect(g, x, y - h, w, h, wall);
  for (let yy = y - h + 2; yy < y; yy += 2) rect(g, x, yy, w, 1, 7);
  poly(g, [[x - 2, y - h], [x + w + 2, y - h], [x + w / 2, y - h - 8]], snow ? 15 : roof);
  for (let wx = x + 3; wx + 3 < x + w - 1; wx += 6) {
    rect(g, wx, y - h + 3, 3, 4, 1);
    rect(g, wx, y - 7, 3, 4, 1);
  }
  rect(g, x + w - 5, y - 6, 3, 6, 6);
}

export function drawFlag(g, x, y) {
  rect(g, x, y - 18, 1, 18, 7);
  for (let i = 0; i < 5; i++) rect(g, x + 1, y - 18 + i, 7, 1, i % 2 ? 15 : 4);
  rect(g, x + 1, y - 18, 3, 3, 1);
}

export function drawBlockhouse(g, x, y, snow = false) {
  rect(g, x, y - 14, 14, 14, 6);
  rect(g, x - 2, y - 24, 18, 10, 6);
  for (let yy = y - 23; yy < y; yy += 2) rect(g, x - 2, yy, 18, 1, 8);
  rect(g, x - 2, y - 14, 18, 1, 0);
  poly(g, [[x - 4, y - 24], [x + 18, y - 24], [x + 7, y - 32]], snow ? 15 : 8);
  rect(g, x + 2, y - 20, 2, 2, 0); rect(g, x + 10, y - 20, 2, 2, 0);
  rect(g, x + 5, y - 9, 4, 2, 0);
}

export function drawPalisade(g, x0, x1, y, h = 12) {
  for (let x = x0; x < x1; x += 2) {
    const hh = h + (hash(x) < 0.5 ? 0 : 1);
    rect(g, x, y - hh, 2, hh, (x / 2) % 2 ? 6 : 8);
    px(g, x, y - hh - 1, 6);
  }
}

export function drawCapitol(g, x, y) {
  // Unfinished 1837 capitol on the hill, with scaffolding.
  rect(g, x - 24, y - 14, 48, 14, 7);
  for (let i = 0; i < 6; i++) { rect(g, x - 21 + i * 8, y - 11, 3, 4, 8); }
  rect(g, x - 26, y - 15, 52, 1, 15);
  rect(g, x - 10, y - 24, 20, 9, 7);
  ellipse(g, x, y - 25, 7, 5, 8);
  rect(g, x - 8, y - 25, 16, 1, 7);
  // scaffold
  for (const sx of [x - 12, x - 4, x + 4, x + 12]) rect(g, sx, y - 34, 1, 20, 6);
  for (const sy of [y - 33, y - 27, y - 21]) rect(g, x - 13, sy, 27, 1, 6);
  line(g, x - 12, y - 33, x - 4, y - 21, 6);
  line(g, x + 4, y - 33, x + 12, y - 21, 6);
}

export function drawStoneHouse(g, x, y, w = 18, h = 11, snow = false) {
  rect(g, x, y - h, w, h, 7);
  for (let i = 0; i < w * h / 6; i++) px(g, x + Math.floor(hash(i + x * 13) * w), y - 1 - Math.floor(hash(i * 3 + x) * h), 8);
  poly(g, [[x - 1, y - h], [x + w + 1, y - h], [x + w - 3, y - h - 6], [x + 3, y - h - 6]], snow ? 15 : 8);
  rect(g, x + 2, y - h - 9, 3, 5, 7);
  rect(g, x + w - 6, y - 6, 4, 6, 6);
  rect(g, x + 3, y - 8, 3, 3, 1);
}

export function drawHeadframe(g, x, y) {
  ellipse(g, x, y, 12, 4, 6);
  rect(g, x - 5, y - 14, 1, 14, 6);
  rect(g, x + 5, y - 14, 1, 14, 6);
  rect(g, x - 7, y - 14, 15, 2, 6);
  ellipse(g, x, y - 13, 2, 2, 8);
  rect(g, x, y - 11, 1, 10, 7);
  rect(g, x - 2, y - 2, 4, 2, 0);
}

export function drawSchooner(g, x, y) {
  poly(g, [[x - 10, y - 3], [x + 12, y - 3], [x + 9, y], [x - 8, y]], 0);
  rect(g, x - 10, y - 4, 22, 1, 6);
  rect(g, x - 3, y - 20, 1, 16, 6);
  rect(g, x + 4, y - 18, 1, 14, 6);
  poly(g, [[x - 2, y - 19], [x - 2, y - 6], [x + 3, y - 6]], 15);
  poly(g, [[x + 5, y - 17], [x + 5, y - 6], [x + 10, y - 6]], 15);
  poly(g, [[x - 4, y - 17], [x - 4, y - 6], [x - 11, y - 5]], 7);
}

export function drawCanoe(g, x, y, people = 1) {
  poly(g, [[x - 9, y - 2], [x + 9, y - 2], [x + 7, y], [x - 7, y]], 6);
  px(g, x - 9, y - 3, 6); px(g, x + 9, y - 3, 6);
  for (let i = 0; i < people; i++) {
    const px0 = x - 3 + i * 6;
    rect(g, px0, y - 6, 2, 4, 4);
    rect(g, px0, y - 8, 2, 2, 6);
    line(g, px0 + 2, y - 6, px0 + 4, y + 1, 6);
  }
}

export function drawLodge(g, x, y) {
  // bark-covered domed lodge
  ellipse(g, x, y - 1, 10, 7, 8);
  ditherEllipse(g, x, y - 2, 9, 6, 8, 6, 0);
  for (let i = -6; i <= 6; i += 4) rect(g, x + i, y - 7, 1, 7, 6);
  rect(g, x - 2, y - 5, 4, 5, 0);
  rect(g, x - 10, y, 21, 1, 6);
}

export function drawGrave(g, x, y, snow = false) {
  ellipse(g, x, y, 10, 3, snow ? 15 : 6);
  rect(g, x - 1, y - 16, 3, 16, 7);
  rect(g, x - 6, y - 12, 13, 3, 7);
  rect(g, x - 6, y - 12, 13, 1, 15);
  rect(g, x + 1, y - 16, 1, 16, 8);
}

export function drawMound(g, cx, base, rx, ry, c1, c2) {
  ellipse(g, cx, base, rx, ry, c1);
  ditherEllipse(g, cx - Math.round(rx * 0.2), base - Math.round(ry * 0.4), Math.round(rx * 0.6), Math.round(ry * 0.5), c1, c2, 1);
}

// ---------- Animals (feet at x,y; dir 1 = facing right) ----------
export const ANIMALS = {
  deer: { w: 23, h: 20, lb: 60, speed: [70, 110] },
  turkey: { w: 13, h: 13, lb: 12, speed: [35, 55] },
  rabbit: { w: 9, h: 9, lb: 3, speed: [80, 120] },
  bear: { w: 26, h: 15, lb: 150, speed: [30, 45] },
  elk: { w: 28, h: 26, lb: 250, speed: [50, 70] },
  pigeon: { w: 7, h: 4, lb: 1, speed: [130, 170], fly: true },
  squirrel: { w: 8, h: 7, lb: 1, speed: [60, 90] },
};

export function drawAnimal(g, kind, x, y, frame, dir, dead = false) {
  const P = painter(g, x, y, dir);
  const f = frame % 2;
  if (dead && kind !== 'pigeon') {
    // lying on its side
    const a = ANIMALS[kind];
    const c = kind === 'bear' ? 0 : kind === 'turkey' ? 0 : kind === 'rabbit' || kind === 'squirrel' ? 7 : 6;
    P.R(0, -Math.ceil(a.h / 3), a.w, Math.ceil(a.h / 3), c);
    P.R(a.w - 4, -Math.ceil(a.h / 3) - 1, 3, 2, c);
    P.R(2, -1, a.w - 4, 1, 4);
    return;
  }
  switch (kind) {
    case 'deer': {
      const legs = f ? [1, 7, 13, 19] : [3, 6, 15, 18];
      for (const l of legs) { P.R(l, -7, 1, 7, 6); P.P(l, -1, 0); }
      P.R(2, -13, 17, 6, 6);
      P.R(4, -8, 13, 1, 15);
      P.R(0, -14, 3, 3, 15);
      P.R(16, -18, 3, 6, 6);
      P.R(17, -20, 5, 3, 6);
      P.P(22, -19, 0);
      P.P(19, -20, 0);
      P.R(16, -22, 1, 2, 6);
      if (x % 3 === 0) { P.L(17, -22, 15, -26, 7); P.L(17, -22, 20, -26, 7); }
      break;
    }
    case 'elk': {
      const legs = f ? [1, 8, 16, 23] : [3, 7, 18, 22];
      for (const l of legs) { P.R(l, -9, 2, 9, 6); P.P(l, -1, 0); }
      P.R(2, -17, 22, 8, 6);
      P.R(0, -16, 4, 5, 14);
      P.R(19, -23, 5, 8, 8);
      P.R(21, -25, 6, 4, 6);
      P.P(27, -24, 0);
      P.L(21, -26, 17, -34, 7); P.L(19, -30, 15, -31, 7); P.L(23, -26, 27, -34, 7); P.L(25, -30, 29, -31, 7);
      break;
    }
    case 'turkey': {
      P.R(5, -3, 1, 3, 12); P.R(7, -3, 1, 3, 12);
      if (f) { P.R(4, -1, 1, 1, 12); P.R(8, -1, 1, 1, 12); }
      P.E(5, -7, 4, 3, 0);
      P.R(2, -8, 6, 1, 6);
      P.R(0, -12, 3, 7, 6);
      P.R(0, -10, 3, 1, 14);
      P.R(9, -11, 2, 4, 9);
      P.R(10, -13, 2, 2, 9);
      P.P(12, -12, 14);
      P.P(11, -10, 4);
      break;
    }
    case 'rabbit': {
      P.R(1, -4, 6, 3, 7);
      P.R(5, -6, 3, 3, 7);
      P.R(6, -9, 1, 3, 7);
      P.P(7, -5, 0);
      P.P(0, -4, 15);
      if (f) { P.R(0, -1, 3, 1, 7); P.R(5, -1, 3, 1, 7); } else P.R(2, -1, 4, 1, 7);
      break;
    }
    case 'squirrel': {
      P.R(2, -4, 4, 3, 8);
      P.R(5, -5, 2, 2, 8);
      P.R(0, -7, 2, 5, 7);
      P.R(f ? 1 : 2, -1, 4, 1, 8);
      break;
    }
    case 'bear': {
      const legs = f ? [1, 6, 14, 19] : [3, 5, 16, 18];
      for (const l of legs) P.R(l, -5, 3, 5, 0);
      P.R(1, -13, 20, 9, 0);
      P.R(4, -14, 12, 1, 0);
      P.R(20, -12, 5, 5, 0);
      P.R(24, -10, 2, 2, 6);
      P.P(21, -14, 0); P.P(22, -11, 4);
      P.R(3, -12, 8, 1, 8);
      break;
    }
    case 'pigeon': {
      P.R(1, 0, 5, 1, 9);
      P.P(6, -1, 9);
      P.P(5, 1, 12);
      P.R(0, 0, 1, 1, 8);
      if (f) P.R(2, -2, 2, 2, 8); else P.R(2, 1, 2, 2, 8);
      break;
    }
    default: break;
  }
}

// ---------- Fish ----------
export const FISH = {
  perch: { name: 'yellow perch', lb: [0.4, 1], strength: 0.25, c: [14, 2], bars: 2 },
  bluegill: { name: 'bluegill', lb: [0.3, 0.8], strength: 0.2, c: [9, 14], round: true },
  walleye: { name: 'walleye', lb: [1.5, 7], strength: 0.45, c: [14, 6] },
  pike: { name: 'northern pike', lb: [3, 12], strength: 0.6, c: [2, 10], spots: 10, long: true },
  muskie: { name: 'muskellunge', lb: [10, 30], strength: 0.85, c: [7, 2], bars: 2, long: true },
  bass: { name: 'smallmouth bass', lb: [1, 4], strength: 0.5, c: [6, 2], bars: 6 },
  catfish: { name: 'channel catfish', lb: [2, 10], strength: 0.5, c: [8, 7], whiskers: true },
  sturgeon: { name: 'lake sturgeon', lb: [25, 70], strength: 1, c: [8, 7], long: true, armor: true },
  whitefish: { name: 'whitefish', lb: [2, 5], strength: 0.35, c: [15, 7] },
  trout: { name: 'lake trout', lb: [3, 15], strength: 0.6, c: [8, 7], spots: 15 },
};

export function drawFish(g, kind, cx, cy, scale = 1) {
  const f = FISH[kind];
  const len = Math.round((f.long ? 26 : f.round ? 14 : 20) * scale);
  const ht = Math.round((f.round ? 7 : f.long ? 4 : 5) * scale);
  ellipse(g, cx, cy, Math.floor(len / 2), ht, f.c[0]);
  ditherEllipse(g, cx, cy - Math.ceil(ht / 2), Math.floor(len / 2) - 1, Math.max(1, Math.floor(ht / 2)), f.c[0], f.c[1], 0);
  const tx = cx - Math.floor(len / 2);
  poly(g, [[tx + 1, cy], [tx - Math.round(6 * scale), cy - Math.round(5 * scale)], [tx - Math.round(6 * scale), cy + Math.round(5 * scale)]], f.c[0]);
  if (f.bars) for (let i = 0; i < 4; i++) rect(g, cx - len / 4 + i * Math.round(4 * scale), cy - ht + 1, Math.max(1, Math.round(scale)), ht, f.bars);
  if (f.spots) for (let i = 0; i < 6; i++) px(g, cx - len / 3 + hash(i) * len * 0.6, cy - ht / 2 + hash(i + 9) * ht, f.spots);
  if (f.armor) for (let i = 0; i < 6; i++) px(g, cx - len / 3 + i * len / 9, cy - ht + 1, 15);
  rect(g, cx + Math.floor(len / 2) - Math.round(3 * scale), cy - Math.round(scale), Math.max(1, Math.round(scale)), Math.max(1, Math.round(scale)), 0);
  if (f.whiskers) { line(g, cx + len / 2, cy, cx + len / 2 + 4 * scale, cy + 3 * scale, 0); }
}
