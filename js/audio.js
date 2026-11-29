// PC-speaker style sound using Web Audio square waves.
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('wt-muted') === '1'; } catch { /* storage unavailable */ }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlock() { if (!muted) ac(); }
export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('wt-muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (m) stopMusic();
}

const NOTE_INDEX = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function freq(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!m) return 0;
  let n = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) - 4) * 12;
  return 440 * Math.pow(2, n / 12);
}

export function tone(f, dur, { type = 'square', vol = 0.05, when = 0, slide = 0 } = {}) {
  if (muted) return;
  const a = ac();
  if (!a || !f) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator();
  const gn = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t0 + dur);
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.setValueAtTime(vol, t0 + dur * 0.85);
  gn.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(gn).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.08, when = 0, hp = 600 } = {}) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const gn = a.createGain();
  gn.gain.value = vol;
  src.connect(f).connect(gn).connect(a.destination);
  src.start(a.currentTime + when);
}

let musicTimer = null;
export function stopMusic() { if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; } }

// notes: flat array [note, beats, note, beats, ...]; 'R' is a rest.
export function play(notes, bpm = 220, { vol = 0.04 } = {}) {
  if (muted) return 0;
  const beat = 60 / bpm;
  let t = 0;
  for (let i = 0; i < notes.length; i += 2) {
    const n = notes[i], b = notes[i + 1];
    if (n !== 'R') tone(freq(n), b * beat * 0.92, { when: t, vol });
    t += b * beat;
  }
  return t;
}

// An original fiddle-style tune in G for the title screen.
export const TITLE_TUNE = [
  'D4', .5, 'G4', .5, 'B4', .5, 'G4', .5, 'D5', 1, 'B4', .5, 'D5', .5,
  'E5', .5, 'D5', .5, 'B4', .5, 'G4', .5, 'A4', 1.5, 'R', .5,
  'D4', .5, 'F#4', .5, 'A4', .5, 'F#4', .5, 'C5', 1, 'A4', .5, 'C5', .5,
  'B4', .5, 'A4', .5, 'G4', .5, 'F#4', .5, 'G4', 1.5, 'R', .5,
  'B4', .5, 'C5', .5, 'D5', .5, 'E5', .5, 'D5', .5, 'B4', .5, 'G4', 1,
  'C5', .5, 'B4', .5, 'A4', .5, 'G4', .5, 'E4', .5, 'F#4', .5, 'G4', 1,
  'D5', .5, 'B4', .5, 'A4', .5, 'F#4', .5, 'G4', 2,
];
export const ARRIVE_TUNE = ['G4', .5, 'B4', .5, 'D5', .5, 'G5', 1.5];
export const DIRGE = ['G3', 1, 'G3', .75, 'G3', .25, 'G3', 1, 'Bb3', .75, 'A3', .25, 'A3', .75, 'G3', .25, 'G3', .75, 'F#3', .25, 'G3', 2];
export const VICTORY = [
  'G4', .5, 'G4', .5, 'G4', .5, 'B4', 1, 'D5', 1, 'R', .5,
  'C5', .5, 'C5', .5, 'C5', .5, 'E5', 1, 'D5', 1, 'R', .5,
  'B4', .5, 'D5', .5, 'G5', 1.5, 'D5', .5, 'B4', .5, 'G4', 2,
];

export const sfx = {
  click() { tone(880, 0.03, { vol: 0.03 }); },
  select() { tone(660, 0.04, { vol: 0.03 }); tone(990, 0.05, { vol: 0.03, when: 0.04 }); },
  bad() { tone(220, 0.15, { vol: 0.05 }); tone(165, 0.25, { vol: 0.05, when: 0.15 }); },
  good() { tone(523, 0.08); tone(659, 0.08, { when: 0.08 }); tone(784, 0.14, { when: 0.16 }); },
  shot() { noise(0.18, { vol: 0.25, hp: 300 }); tone(120, 0.08, { vol: 0.06, slide: -60 }); },
  hit() { tone(330, 0.06, { vol: 0.05 }); tone(220, 0.1, { vol: 0.05, when: 0.06 }); },
  splash() { noise(0.35, { vol: 0.12, hp: 1200 }); },
  bite() { tone(1200, 0.05, { vol: 0.05 }); tone(1500, 0.05, { vol: 0.05, when: 0.07 }); },
  snap() { noise(0.06, { vol: 0.2, hp: 2000 }); tone(1800, 0.04, { vol: 0.04, slide: -1200 }); },
  reel() { tone(300 + Math.random() * 80, 0.02, { vol: 0.015 }); },
  moo() { tone(140, 0.5, { vol: 0.04, slide: -30, type: 'sawtooth' }); },
  step() { tone(90, 0.03, { vol: 0.02 }); },
  thunder() { noise(1.2, { vol: 0.2, hp: 60 }); },
};

export function playTune(notes, bpm) {
  stopMusic();
  const len = play(notes, bpm);
  return len;
}
