// EGA 16-colour drawing primitives. Everything is drawn with integer
// rectangles so edges stay crisp (no canvas anti-aliasing).
export const EGA = [
  '#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
  '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF',
];
export const C = {
  BLACK: 0, BLUE: 1, GREEN: 2, CYAN: 3, RED: 4, MAGENTA: 5, BROWN: 6, LGRAY: 7,
  DGRAY: 8, LBLUE: 9, LGREEN: 10, LCYAN: 11, LRED: 12, LMAGENTA: 13, YELLOW: 14, WHITE: 15,
};

export function rect(g, x, y, w, h, c) {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = EGA[c];
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function px(g, x, y, c) {
  g.fillStyle = EGA[c];
  g.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// 2x2 checkerboard dither pattern cache
const patCache = new Map();
function pattern(g, c1, c2, kind) {
  const key = `${c1},${c2},${kind}`;
  let p = patCache.get(key);
  if (!p) {
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 4;
    const x = cv.getContext('2d');
    if (c1 >= 0) {
      x.fillStyle = EGA[c1];
      x.fillRect(0, 0, 4, 4);
    }
    x.fillStyle = EGA[c2];
    for (let yy = 0; yy < 4; yy++) {
      for (let xx = 0; xx < 4; xx++) {
        let on;
        if (kind === 0) on = (xx + yy) % 2 === 0; // 50%
        else if (kind === 1) on = xx % 2 === 0 && yy % 2 === 0; // 25%
        else on = !(xx % 2 === 0 && yy % 2 === 0); // 75%
        if (on) x.fillRect(xx, yy, 1, 1);
      }
    }
    p = g.createPattern(cv, 'repeat');
    patCache.set(key, p);
  }
  return p;
}
// density: 0 = 50%, 1 = 25% of c2, 2 = 75% of c2
export function dither(g, x, y, w, h, c1, c2, density = 0) {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = pattern(g, c1, c2, density);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function hline(g, x0, x1, y, c) {
  if (x1 < x0) [x0, x1] = [x1, x0];
  rect(g, x0, y, x1 - x0 + 1, 1, c);
}

export function line(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  g.fillStyle = EGA[c];
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function ellipse(g, cx, cy, rx, ry, c, fillStyle) {
  g.fillStyle = fillStyle || EGA[c];
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    if (w >= 0) g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
export function ditherEllipse(g, cx, cy, rx, ry, c1, c2, d = 0) {
  ellipse(g, cx, cy, rx, ry, 0, pattern(g, c1, c2, d));
}

export function circleOutline(g, cx, cy, r, c) {
  let x = r, y = 0, err = 1 - r;
  g.fillStyle = EGA[c];
  const plot = (a, b) => g.fillRect(Math.round(cx + a), Math.round(cy + b), 1, 1);
  while (x >= y) {
    plot(x, y); plot(y, x); plot(-y, x); plot(-x, y);
    plot(-x, -y); plot(-y, -x); plot(y, -x); plot(x, -y);
    y++;
    if (err < 0) err += 2 * y + 1;
    else { x--; err += 2 * (y - x) + 1; }
  }
}

// Scanline polygon fill; pts = [[x,y],...]
export function poly(g, pts, c, fillStyle) {
  g.fillStyle = fillStyle || EGA[c];
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  minY = Math.ceil(minY); maxY = Math.floor(maxY);
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const sy = y + 0.5;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) {
        xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
}
// Screen-door overlay: only c pixels drawn, the rest transparent.
export function stipple(g, x, y, w, h, c, density = 0) { dither(g, x, y, w, h, -1, c, density); }

export function ditherPoly(g, pts, c1, c2, d = 0) { poly(g, pts, 0, pattern(g, c1, c2, d)); }

// Deterministic hash noise for scenery placement.
export function hash(n) {
  let x = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b;
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12; x = Math.imul(x, 0x297a2d39);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

// Mirrored drawing helper: coordinates relative to an origin, flipped when dir < 0.
export function painter(g, ox, oy, dir = 1) {
  return {
    R(dx, dy, w, h, c) { rect(g, dir > 0 ? ox + dx : ox - dx - w, oy + dy, w, h, c); },
    P(dx, dy, c) { px(g, dir > 0 ? ox + dx : ox - dx - 1, oy + dy, c); },
    L(x0, y0, x1, y1, c) {
      line(g, dir > 0 ? ox + x0 : ox - x0 - 1, oy + y0, dir > 0 ? ox + x1 : ox - x1 - 1, oy + y1, c);
    },
    E(dx, dy, rx, ry, c) { ellipse(g, dir > 0 ? ox + dx : ox - dx, oy + dy, rx, ry, c); },
  };
}

// Offscreen buffer helper
export function buffer(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  return { cv, g: x };
}
