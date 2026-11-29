// Scene composition for travel, landmarks, rivers, title, map and graves.
import { rect, px, line, ellipse, poly, dither, ditherPoly, ditherEllipse, stipple, hash } from './ega.js';
import {
  drawWagon, drawPerson, drawOak, drawPine, drawMaple, drawBush, drawCattail, drawCabin, drawHouse,
  drawBlockhouse, drawPalisade, drawFlag, drawCapitol, drawStoneHouse, drawHeadframe, drawSchooner,
  drawCanoe, drawLodge, drawGrave, drawMound,
} from './sprites.js';
import { season as seasonFor } from '../game/sim.js';
import { month, segment } from '../game/state.js';
import { MAP_XY } from '../game/data.js';

export const H = 46; // horizon in split-mode scenes

export function sceneSeason(s) {
  const se = seasonFor(month(s));
  if (s.snow > 2.5) return 'winter';
  return se;
}

export function groundColors(season, terrain) {
  switch (season) {
    case 'spring': return [2, 10, 1];
    case 'summer': return terrain === 'prairie' ? [2, 10, 0] : [2, 10, 1];
    case 'fall': return terrain === 'prairie' ? [6, 14, 0] : [2, 6, 0];
    case 'late': return [8, 6, 1];
    case 'thaw': return [6, 15, 1];
    case 'winter': return [15, 7, 1];
    default: return [2, 10, 1];
  }
}

export function drawSky(g, kind, h, w = 320, t = 0) {
  if (kind === 'clear') {
    dither(g, 0, 0, w, 10, 1, 9, 2);
    rect(g, 0, 10, w, h - 22, 9);
    dither(g, 0, h - 12, w, 12, 9, 11, 1);
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 120 + hash(i + 40) * 80 + t * 2) % (w + 60)) - 30;
      const cy = 8 + hash(i + 50) * (h - 24);
      ellipse(g, cx, cy, 12, 2, 15);
      ellipse(g, cx + 6, cy - 2, 7, 2, 15);
    }
  } else if (kind === 'cloudy') {
    rect(g, 0, 0, w, h, 7);
    for (let i = 0; i < 6; i++) {
      const cx = ((hash(i + 7) * w + t * 3) % (w + 60)) - 30;
      ellipse(g, cx, 6 + hash(i + 3) * (h - 18), 22, 4, 15);
    }
    dither(g, 0, h - 8, w, 8, 7, 15, 1);
  } else if (/rain/.test(kind)) {
    rect(g, 0, 0, w, h, 8);
    dither(g, 0, h * 0.4, w, h * 0.6, 8, 7, 1);
  } else if (/snow/.test(kind)) {
    dither(g, 0, 0, w, h, 7, 8, 1);
    dither(g, 0, h * 0.5, w, h * 0.5, 7, 15, 1);
  } else { // fog
    dither(g, 0, 0, w, h, 7, 15, 0);
  }
}

export function weatherOverlay(g, kind, t, w = 320, h = 128) {
  if (/rain/.test(kind)) {
    const n = kind === 'heavy rain' ? 140 : 70;
    for (let i = 0; i < n; i++) {
      const x = (hash(i) * w + t * 40) % w;
      const y = (hash(i + 999) * h + t * 220) % h;
      rect(g, x, y, 1, 3, 9);
    }
  } else if (/snow/.test(kind)) {
    const n = kind === 'heavy snow' ? 160 : 70;
    for (let i = 0; i < n; i++) {
      const x = (hash(i) * w + Math.sin(t * 2 + i) * 4 + t * 10) % w;
      const y = (hash(i + 555) * h + t * 30) % h;
      px(g, x, y, 15);
    }
  } else if (kind === 'fog') {
    stipple(g, 0, 0, w, h, 7, 1);
  }
}

// --------- Travel scene ---------
function treeFor(g, kind, x, y, season, sz, seed) {
  if (kind === 'pine') drawPine(g, x, y, season, sz);
  else if (kind === 'maple') drawMaple(g, x, y, season, sz, seed);
  else drawOak(g, x, y, season, sz, seed);
}

function terrainSpec(terrain, branch) {
  switch (terrain) {
    case 'forest': return { far: 'forest', mid: 0.85, near: 0.35, trees: branch === 'north' ? ['pine', 'pine', 'maple'] : ['maple', 'oak'] };
    case 'openings': return { far: 'groves', mid: 0.45, near: 0.18, trees: ['oak'] };
    case 'marsh': return { far: 'groves', mid: 0.12, near: 0.05, trees: ['oak'], marsh: true };
    case 'hills': return { far: 'hills', mid: 0.3, near: 0.1, trees: ['oak'] };
    default: return { far: 'groves', mid: 0.12, near: 0.05, trees: ['oak'], flowers: true };
  }
}

function drawFarLayer(g, spec, season, shift, lake) {
  const y = H;
  if (lake) {
    dither(g, 0, y - 1, 320, 3, 9, 11, 1);
    rect(g, 0, y + 2, 320, 6, 1);
    stipple(g, 0, y + 2, 320, 6, 9, 1);
  }
  const base = lake ? y + 8 : y;
  if (spec.far === 'hills') {
    for (let i = -1; i < 6; i++) {
      const cx = ((i * 70 + shift * 0.3) % 420) - 50;
      drawMound(g, cx, base + 2, 50 + hash(i + 3) * 20, 10 + hash(i) * 6, 8, 2);
    }
  }
  const treeC = season === 'winter' || season === 'thaw' || season === 'late' ? 8 : season === 'fall' ? 6 : 2;
  const dense = spec.far === 'forest' ? 1 : 0.35;
  for (let i = -2; i < 50; i++) {
    const wx = i * 8;
    const sx = ((wx + shift * 0.15) % 400 + 400) % 400 - 40;
    const k = Math.floor((wx + shift * 0.15) / 400);
    if (hash(i * 31 + k * 7) > dense) continue;
    ellipse(g, sx, base, 5 + hash(i + 17) * 4, 3 + hash(i + 5) * 3, treeC);
    if (treeC === 2) stipple(g, sx - 3, base - 4, 6, 2, 0, 1);
  }
}

export function drawTravel(g, s, scroll, frame, moving, t) {
  const seg = segment(s);
  const season = sceneSeason(s);
  const spec = terrainSpec(seg.terrain, s.branch);
  const lake = seg.water === 'lake';
  drawSky(g, s.weather.kind, H, 320, t);
  const [c1, c2, d] = groundColors(season, seg.terrain);
  dither(g, 0, H, 320, 128 - H, c1, c2, d);
  drawFarLayer(g, spec, season, scroll, lake);

  // marsh pools / snow patches in the mid distance
  for (let i = -2; i < 14; i++) {
    const wx = i * 30;
    const off = scroll * 0.5;
    const cell = Math.floor((wx + off) / 420);
    const sx = (((wx + off) % 420) + 420) % 420 - 50;
    const hsh = hash(i * 13 + cell * 101);
    if (spec.marsh && hsh < 0.6) {
      ditherEllipse(g, sx, H + 22 + hsh * 20, 16 + hsh * 10, 3, 1, 9, 0);
      drawCattail(g, sx - 10, H + 24 + hsh * 20, season);
      drawCattail(g, sx + 12, H + 24 + hsh * 20, season);
    } else if (season === 'thaw' && hsh < 0.4) {
      ellipse(g, sx, H + 18 + hsh * 30, 10, 2, 15);
    }
  }

  // mid trees (parallax 0.5)
  const midY = lake ? H + 20 : H + 14;
  for (let i = -3; i < 30; i++) {
    const wx = i * 14;
    const off = scroll * 0.5;
    const cell = Math.floor((wx + off) / 420);
    const sx = (((wx + off) % 420) + 420) % 420 - 50;
    const hs = hash(i * 7 + cell * 977 + 1);
    if (hs > spec.mid) continue;
    const kind = spec.trees[Math.floor(hash(i + cell * 3) * spec.trees.length)];
    treeFor(g, kind, sx, midY + hash(i + 2) * 6, season, 0.7, i + cell);
  }

  // trail
  const trailTop = 100;
  const [tc1, tc2] = season === 'winter' ? [15, 7] : season === 'thaw' || s.mud > 4 ? [6, 0] : [6, 8];
  dither(g, 0, trailTop, 320, 14, tc1, tc2, 1);
  rect(g, 0, trailTop + 3, 320, 1, tc2);
  rect(g, 0, trailTop + 10, 320, 1, tc2);

  // near trees behind the trail (parallax 1)
  for (let i = -3; i < 14; i++) {
    const wx = i * 34;
    const off = scroll;
    const cell = Math.floor((wx + off) / 476);
    const sx = (((wx + off) % 476) + 476) % 476 - 60;
    const hs = hash(i * 19 + cell * 331 + 2);
    if (hs > spec.near) continue;
    const kind = spec.trees[Math.floor(hash(i + cell * 5 + 1) * spec.trees.length)];
    treeFor(g, kind, sx, trailTop + 1, season, 1.3, i * 3 + cell);
  }

  // wagon
  const bob = moving && frame % 2 ? 1 : 0;
  drawWagon(g, 262, 111 - bob, moving ? frame : 0, -1, { oxen: Math.min(2, s.oxen) });

  // foreground (parallax 1.6)
  for (let i = -3; i < 46; i++) {
    const wx = i * 9;
    const off = scroll * 1.6;
    const cell = Math.floor((wx + off) / 420);
    const sx = (((wx + off) % 420) + 420) % 420 - 50;
    const hs = hash(i * 23 + cell * 17 + 3);
    const yy = 118 + Math.floor(hash(i + cell) * 9);
    if (hs < 0.25) drawBush(g, sx, yy, season);
    else if (hs < 0.5 && season !== 'winter') {
      const fl = season === 'spring' ? [15, 13] : season === 'summer' ? [14, 13] : season === 'fall' ? [14, 14] : [6, 8];
      if (spec.flowers || hs < 0.33) { px(g, sx, yy - 2, fl[0]); px(g, sx + 3, yy - 1, fl[1]); }
      rect(g, sx, yy - 1, 1, 1, c1 === 15 ? 7 : 2);
    } else if (hs < 0.53) {
      rect(g, sx, yy - 3, 4, 3, 6); rect(g, sx, yy - 3, 4, 1, 14); // stump
    }
  }
  weatherOverlay(g, s.weather.kind, t);
}

// --------- Landmark scenes ---------
function base(g, s, { lake = false, far = 'groves', trail = false } = {}) {
  const season = sceneSeason(s);
  drawSky(g, s.weather.kind, H);
  const [c1, c2, d] = groundColors(season, 'prairie');
  dither(g, 0, H, 320, 128 - H, c1, c2, d);
  drawFarLayer(g, { far }, season, 0, lake);
  if (trail) dither(g, 0, 112, 320, 8, 6, 8, 1);
  return season;
}

function lakeShore(g, pts) {
  ditherPoly(g, pts, 1, 9, 1);
}

export function drawLandmark(g, node, s) {
  const snow = sceneSeason(s) === 'winter';
  const fn = LANDMARKS[node.scene] || LANDMARKS.cabins;
  fn(g, s, node, snow);
}

const LANDMARKS = {
  chicago(g, s, node, snow) {
    const se = base(g, s, { lake: true });
    lakeShore(g, [[150, H + 8], [320, H + 8], [320, 128], [232, 128]]);
    poly(g, [[150, H + 8], [158, H + 8], [240, 128], [232, 128]], 14);
    ditherPoly(g, [[0, 104], [190, 100], [205, 106], [0, 110]], 1, 9, 0); // Chicago River
    drawSchooner(g, 270, H + 20);
    drawSchooner(g, 300, H + 40);
    drawPalisade(g, 150, 196, 98, 10);
    drawBlockhouse(g, 154, 98, snow);
    drawBlockhouse(g, 182, 98, snow);
    drawFlag(g, 172, 88);
    const row = [[10, 82, 'h'], [32, 82, 'c'], [56, 84, 'h'], [80, 83, 'h'], [104, 84, 'c'], [126, 82, 'h']];
    for (const [x, y, k] of row) k === 'h' ? drawHouse(g, x, y, 16, 12, hash(x) < 0.5 ? 15 : 7, hash(x + 1) < 0.5 ? 4 : 8, snow) : drawCabin(g, x, y, 16, 9, snow);
    drawHouse(g, 18, 98, 20, 13, 15, 8, snow);
    drawCabin(g, 48, 98, 18, 10, snow);
    drawHouse(g, 76, 99, 18, 14, 7, 4, snow);
    drawHouse(g, 104, 98, 16, 12, 15, 4, snow);
    drawPerson(g, 60, 122, 0, 1, { shirt: 4 });
    drawPerson(g, 66, 122, 1, -1, { shirt: 5, dress: true, hat: 15 });
    drawWagon(g, 140, 124, 0, -1, { team: true, driver: false, oxen: 2 });
    void se;
  },
  cabins(g, s, node, snow) {
    const north = s.branch === 'north';
    const se = base(g, s, { lake: node.water === 'lake', far: north ? 'forest' : 'groves' });
    for (let i = 0; i < 7; i++) {
      const x = 12 + i * 46 + hash(i) * 10;
      north ? drawPine(g, x, 92 + hash(i + 1) * 6, se, 1.2) : drawOak(g, x, 92 + hash(i + 1) * 6, se, 1.1, i);
    }
    drawCabin(g, 60, 104, 22, 11, snow);
    drawCabin(g, 140, 100, 20, 10, snow);
    drawCabin(g, 220, 106, 24, 12, snow);
    for (let i = 0; i < 4; i++) { px(g, 158 + i, 80 - i * 3, 7); px(g, 237 + i, 84 - i * 3, 7); }
    if (node.water === 'lake') drawSchooner(g, 290, H + 8);
    rect(g, 0, 114, 320, 6, 6);
    drawPerson(g, 98, 118, 0, 1, { shirt: 2 });
    drawPerson(g, 110, 118, 0, -1, { shirt: 13, dress: true, hat: 15 });
  },
  port(g, s, node, snow) {
    base(g, s, { lake: true });
    lakeShore(g, [[170, H + 8], [320, H + 8], [320, 128], [250, 128]]);
    poly(g, [[170, H + 8], [176, H + 8], [256, 128], [250, 128]], 14);
    rect(g, 210, 96, 110, 3, 6); // pier
    for (let x = 214; x < 320; x += 10) rect(g, x, 99, 1, 5, 6);
    drawSchooner(g, 280, 95);
    drawHouse(g, 40, 96, 18, 13, 15, 4, snow);
    drawHouse(g, 70, 100, 16, 12, 7, 8, snow);
    drawCabin(g, 100, 98, 18, 10, snow);
    drawCabin(g, 130, 104, 18, 10, snow);
    drawHouse(g, 12, 104, 16, 12, 15, 8, snow);
    rect(g, 0, 112, 200, 6, 6);
    drawPerson(g, 150, 118, 0, 1, { shirt: 1 });
  },
  milwaukee(g, s, node, snow) {
    base(g, s, { lake: true });
    // river winding through the marsh to the lake
    ditherPoly(g, [[0, 112], [120, 106], [200, 92], [240, H + 8], [256, H + 8], [216, 96], [130, 116], [0, 122]], 1, 9, 0);
    ditherEllipse(g, 70, 96, 30, 4, 1, 9, 1);
    drawCattail(g, 50, 100, sceneSeason(s)); drawCattail(g, 92, 99, sceneSeason(s));
    // east side on the bluff
    drawMound(g, 290, 86, 60, 14, sceneSeason(s) === 'winter' ? 15 : 2, 6);
    drawHouse(g, 246, 82, 16, 12, 15, 4, snow);
    drawHouse(g, 266, 80, 18, 14, 15, 8, snow);
    drawHouse(g, 290, 82, 16, 12, 7, 4, snow);
    // west side
    drawCabin(g, 30, 88, 18, 10, snow);
    drawHouse(g, 120, 90, 16, 12, 7, 8, snow);
    drawCabin(g, 150, 84, 22, 11, snow); // Juneau's trading post
    drawSchooner(g, 300, H + 14);
    drawCanoe(g, 110, 113, 2);
  },
  madison(g, s, node, snow) {
    const se = base(g, s, { far: 'groves' });
    const water = (pts) => frozenAware(g, s, pts);
    water([[0, H + 2], [120, H + 2], [140, 84], [0, 92]]);
    water([[196, H + 2], [320, H + 2], [320, 96], [184, 86]]);
    drawMound(g, 160, 92, 46, 20, snow ? 15 : 2, snow ? 7 : 10);
    drawCapitol(g, 160, 74);
    drawCabin(g, 112, 104, 20, 10, snow);
    drawCabin(g, 196, 106, 18, 10, snow);
    drawLodge(g, 40, 104);
    drawLodge(g, 66, 108);
    drawOak(g, 20, 112, se, 1.2, 1);
    drawOak(g, 280, 110, se, 1.3, 2);
    if (!frozenNow(s)) drawCanoe(g, 260, 82, 2);
    drawPerson(g, 140, 118, 0, 1, { shirt: 6 });
  },
  bluemounds(g, s, node, snow) {
    const se = sceneSeason(s);
    drawSky(g, s.weather.kind, H);
    const [c1, c2, d] = groundColors(se, 'prairie');
    dither(g, 0, H, 320, 128 - H, c1, c2, d);
    drawMound(g, 200, H + 10, 130, 30, 8, 9);
    dither(g, 0, H + 6, 320, 128 - H - 6, c1, c2, d);
    drawPalisade(g, 60, 150, 104, 12);
    drawBlockhouse(g, 64, 104, snow);
    drawBlockhouse(g, 132, 104, snow);
    drawFlag(g, 100, 92);
    drawCabin(g, 190, 106, 24, 12, snow);
    drawOak(g, 250, 110, se, 1.3, 4);
    drawOak(g, 24, 108, se, 1.1, 5);
    drawOak(g, 290, 100, se, 0.9, 6);
  },
  mineralpoint(g, s, node, snow) {
    const se = sceneSeason(s);
    drawSky(g, s.weather.kind, H);
    const hillC = snow ? [15, 7] : se === 'fall' || se === 'late' ? [6, 14] : [2, 10];
    drawMound(g, 60, H + 26, 100, 34, hillC[0], hillC[1]);
    drawMound(g, 260, H + 30, 120, 36, hillC[0], hillC[1]);
    dither(g, 0, H + 30, 320, 128 - H - 30, ...groundColors(se, 'hills'));
    for (const [x, y] of [[30, 60], [52, 56], [240, 64], [276, 60]]) ellipse(g, x, y, 3, 2, 0); // badger holes
    drawStoneHouse(g, 90, 96, 20, 11, snow);
    drawStoneHouse(g, 120, 100, 18, 10, snow);
    drawStoneHouse(g, 150, 98, 20, 11, snow);
    drawHouse(g, 180, 102, 22, 14, 15, 8, snow); // land office
    drawFlag(g, 205, 90);
    drawHeadframe(g, 40, 104);
    drawHeadframe(g, 260, 100);
    ellipse(g, 290, 110, 14, 5, 6);
    drawPerson(g, 230, 118, 0, -1, { shirt: 8, hat: 6 });
  },
  greenbay(g, s, node, snow) {
    base(g, s, { lake: true, far: 'forest' });
    frozenAware(g, s, [[0, H + 8], [320, H + 8], [320, 80], [0, 70]]);
    drawPalisade(g, 150, 270, 100, 12);
    drawBlockhouse(g, 152, 100, snow);
    drawBlockhouse(g, 256, 100, snow);
    drawHouse(g, 196, 94, 26, 14, 15, 4, snow);
    drawFlag(g, 210, 80);
    drawHouse(g, 30, 102, 18, 12, 15, 8, snow);
    drawHouse(g, 60, 98, 16, 12, 7, 4, snow);
    drawCabin(g, 92, 104, 20, 10, snow);
    if (!frozenNow(s)) { drawCanoe(g, 80, 66, 3); drawSchooner(g, 280, 70); }
    drawPine(g, 300, 112, sceneSeason(s), 1.3);
    drawPine(g, 128, 110, sceneSeason(s), 1.1);
  },
};

function frozenNow(s) { const m = month(s); return (m >= 11 || m <= 2) && s.weather.temp <= 30; }
function frozenAware(g, s, pts) {
  if (frozenNow(s)) ditherPoly(g, pts, 15, 11, 1);
  else ditherPoly(g, pts, 1, 9, 1);
}

// --------- River crossing ---------
export function riverGeom(width) {
  const bottom = Math.max(48, Math.min(112, 36 + width / 4));
  const top = Math.round(bottom * 0.32);
  return { top, bottom };
}
export function riverHalfAt(geom, y) { return geom.top + (geom.bottom - geom.top) * (y - H) / (128 - H); }

// opts: { wagonX, method, frame, depth, sink, frozen, t }
export function drawRiver(g, s, node, opts = {}) {
  const se = sceneSeason(s);
  const width = opts.width || node.river.width;
  const geom = riverGeom(width);
  base(g, s, { far: segment(s).terrain === 'forest' ? 'forest' : 'groves' });
  const pts = [[160 - geom.top, H], [160 + geom.top, H], [160 + geom.bottom, 128], [160 - geom.bottom, 128]];
  const ice = opts.frozen;
  if (ice) ditherPoly(g, pts, 15, 11, 1);
  else {
    ditherPoly(g, pts, 1, 9, 1);
    const t = opts.t || 0;
    for (let i = 0; i < 30; i++) {
      const y = H + 4 + ((hash(i) * 78 + t * 12) % 78);
      const half = riverHalfAt(geom, y);
      const x = 160 - half + hash(i + 50) * half * 2;
      rect(g, x, y, 4, 1, 11);
    }
  }
  // banks
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = 60 + i * 14;
      const x = 160 + sgn * (riverHalfAt(geom, y) + 14 + hash(i * sgn + 9) * 30);
      const kind = segment(s).terrain === 'forest' && s.branch === 'north' ? 'pine' : 'oak';
      if (y < 100) treeFor(g, kind, x, y, se, 0.7 + i * 0.12, i);
    }
  }
  if (node.river.ferry && !ice) {
    // ferry landing posts
    rect(g, 160 - riverHalfAt(geom, 112) - 2, 104, 2, 10, 6);
    rect(g, 160 + riverHalfAt(geom, 112), 104, 2, 10, 6);
    line(g, 160 - riverHalfAt(geom, 100), 100, 160 + riverHalfAt(geom, 100), 100, 8);
  }
  if (opts.wagonX != null) {
    const x = opts.wagonX;
    const gy = 114;
    const half = riverHalfAt(geom, gy);
    const inWater = !ice && x + 66 > 160 - half && x < 160 + half;
    let y = gy;
    if (inWater && opts.method === 'float') y = gy + 3 + ((opts.frame % 2) ? 1 : 0);
    if (opts.sink) y += opts.sink;
    if (opts.method === 'ferry' && inWater) {
      rect(g, x - 4, gy - 2, 76, 4, 6);
      for (let i = 0; i < 76; i += 6) rect(g, x - 4 + i, gy - 2, 1, 4, 8);
    }
    drawWagon(g, x, y, opts.frame, 1, { oxen: Math.min(2, s.oxen) || 1, driver: true });
    if (opts.method === 'guide') drawPerson(g, x + 76, gy + 1, opts.frame, 1, { shirt: 4, pants: 6, hat: 0 });
    if (inWater && opts.method !== 'ferry') {
      const depthPx = opts.method === 'float' ? 6 : Math.max(2, Math.min(14, Math.round((opts.depth || 2) * 2.4)));
      const x0 = Math.max(x - 2, 160 - half), x1 = Math.min(x + 70, 160 + half);
      ditherPoly(g, [[x0, gy - depthPx], [x1, gy - depthPx], [x1, gy + 2], [x0, gy + 2]], 1, 9, 1);
      for (let i = 0; i < 6; i++) px(g, x0 + hash(i + opts.frame) * (x1 - x0), gy - depthPx, 15);
    }
    if (opts.splash) {
      for (let i = 0; i < 30; i++) px(g, x + 20 + (hash(i + opts.frame * 3) - 0.5) * 60, gy - 30 + hash(i * 7 + opts.frame) * 30, 15);
    }
  }
}

// --------- Title ---------
export function drawTitle(g, t) {
  rect(g, 0, 0, 320, 128, 1);
  dither(g, 0, 18, 320, 14, 1, 5, 1);
  dither(g, 0, 32, 320, 14, 5, 13, 1);
  dither(g, 0, 46, 320, 14, 13, 12, 0);
  dither(g, 0, 60, 320, 10, 12, 14, 0);
  ellipse(g, 236, 72, 16, 16, 14);
  rect(g, 0, 72, 320, 56, 2);
  dither(g, 0, 72, 320, 4, 2, 0, 1);
  dither(g, 0, 76, 320, 52, 2, 10, 1);
  for (let i = 0; i < 40; i++) ellipse(g, hash(i) * 320, 72 + hash(i + 1) * 3, 4 + hash(i + 2) * 6, 2, 0);
  drawOak(g, 56, 114, 'summer', 1.8, 2);
  drawOak(g, 290, 96, 'summer', 1.1, 3);
  dither(g, 0, 112, 320, 10, 6, 8, 1);
  const x = ((t * 14) % 420) - 30;
  drawWagon(g, Math.round(x), 120, Math.floor(t * 4), 1, { oxen: 2 });
  for (let i = 0; i < 5; i++) {
    const bx = (hash(i) * 320 + t * 20) % 340 - 10;
    const by = 30 + hash(i + 9) * 20 + Math.sin(t * 3 + i) * 2;
    px(g, bx, by, 0); px(g, bx - 1, by - 1, 0); px(g, bx + 1, by - 1, 0);
  }
  for (let i = 0; i < 60; i++) {
    const fx = hash(i + 77) * 320, fy = 122 + hash(i + 33) * 6;
    px(g, fx, fy, i % 3 ? 14 : 13);
  }
}

export function drawGraveScene(g, s, epitaphSeason) {
  const se = epitaphSeason || sceneSeason(s);
  drawSky(g, 'cloudy', H);
  const [c1, c2, d] = groundColors(se, 'prairie');
  dither(g, 0, H, 320, 128 - H, c1, c2, d);
  drawFarLayer(g, { far: 'groves' }, se, 0, false);
  drawOak(g, 230, 100, se, 1.6, 9);
  drawGrave(g, 160, 108, se === 'winter');
  for (let i = 0; i < 20; i++) px(g, 140 + hash(i) * 40, 106 + hash(i + 4) * 6, se === 'winter' ? 7 : 14);
}

// --------- Map ---------
const LAKE_MI = [[244, 240], [243, 222], [240, 212], [232, 192], [230, 176], [231, 160], [226, 146], [224, 138], [227, 124], [232, 108], [236, 92], [238, 80], [240, 66], [244, 54], [250, 42], [258, 30], [264, 22], [272, 10], [278, 0], [320, 0], [320, 240]];
const GREEN_BAY = [[211, 36], [218, 30], [230, 20], [244, 6], [250, 0], [264, 0], [256, 8], [246, 20], [236, 30], [226, 38], [217, 42]];
const RIVERS = [
  [[124, 0], [122, 30], [118, 60], [112, 90], [110, 103], [100, 118], [86, 126], [70, 130], [50, 134], [30, 142], [0, 150]],
  [[110, 103], [130, 96], [150, 92], [170, 88], [184, 82]],
  [[190, 59], [198, 50], [206, 42], [211, 37]],
  [[178, 92], [170, 108], [163, 124], [160, 140], [152, 160], [146, 176], [140, 200], [132, 240]],
  [[200, 124], [198, 140], [196, 160], [194, 176], [192, 200], [190, 240]],
  [[222, 138], [218, 120], [214, 104]],
  [[220, 176], [224, 196], [226, 212], [222, 240]],
  [[229, 160], [214, 158], [206, 162]],
  [[233, 88], [220, 88], [210, 90]],
  [[237, 66], [222, 64]],
];

export function drawMap(g, s, t, routes) {
  dither(g, 0, 0, 320, 240, 2, 6, 1);
  ditherPoly(g, LAKE_MI, 1, 9, 1);
  ditherPoly(g, GREEN_BAY, 1, 9, 1);
  ellipse(g, 190, 74, 6, 15, 1);
  ellipse(g, 110, 132, 5, 3, 1);
  ellipse(g, 117, 138, 3, 2, 1);
  for (const r of RIVERS) for (let i = 0; i + 1 < r.length; i++) line(g, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1], 9);
  for (let x = 0; x < 230; x += 6) rect(g, x, 176, 3, 1, 15);
  // routes
  for (const { nodes, traveled } of routes) {
    for (let i = 0; i + 1 < nodes.length; i++) {
      const a = MAP_XY[nodes[i].id], b = MAP_XY[nodes[i + 1].id];
      const done = nodes[i + 1].mile <= traveled;
      if (done) { line(g, a[0], a[1], b[0], b[1], 14); line(g, a[0] + 1, a[1], b[0] + 1, b[1], 14); }
      else {
        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
        for (let k = 0; k <= n; k += 2) px(g, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 15);
      }
    }
    for (const nd of nodes) {
      const [x, y] = MAP_XY[nd.id];
      rect(g, x - 1, y - 1, 3, 3, nd.kind === 'river' ? 11 : nd.kind === 'end' ? 13 : 15);
      rect(g, x, y, 1, 1, 0);
    }
  }
  // current position
  const r = routes[0].nodes;
  let pos = MAP_XY[r[0].id];
  for (let i = 0; i + 1 < r.length; i++) {
    if (s.miles >= r[i].mile && s.miles <= r[i + 1].mile) {
      const a = MAP_XY[r[i].id], b = MAP_XY[r[i + 1].id];
      const f = (s.miles - r[i].mile) / Math.max(1, r[i + 1].mile - r[i].mile);
      pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
  }
  if (Math.floor(t * 3) % 2 === 0) { rect(g, pos[0] - 2, pos[1] - 2, 5, 5, 12); rect(g, pos[0] - 1, pos[1] - 1, 3, 3, 4); }
}
