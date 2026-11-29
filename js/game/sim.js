// Pure simulation of the trail: weather, travel, food, health, illness,
// random events, river crossings, trading and scoring. No DOM access.
import { PROFESSIONS, GOODS } from './data.js';
import { CHOICE_EVENTS } from './choices.js';
import {
  dateOf, month, route, segment, alive, sickCount, healthLabel, plural, money,
} from './state.js';

const CLIMATE = [25, 29, 40, 55, 67, 77, 81, 79, 71, 59, 45, 31];
const PRECIP = [0.22, 0.22, 0.3, 0.33, 0.33, 0.32, 0.3, 0.3, 0.28, 0.27, 0.27, 0.24];

export const rint = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function tempLabel(t) {
  if (t <= 10) return 'very cold';
  if (t <= 32) return 'cold';
  if (t <= 50) return 'cool';
  if (t <= 76) return 'warm';
  if (t <= 88) return 'hot';
  return 'very hot';
}
export function weatherLabel(s) {
  const k = s.weather.kind;
  return tempLabel(s.weather.temp) + (k === 'clear' ? '' : ', ' + k);
}
export function season(m) {
  if (m === 11 || m <= 1) return 'winter';
  if (m === 2) return 'thaw';
  if (m <= 4) return 'spring';
  if (m <= 7) return 'summer';
  if (m <= 9) return 'fall';
  return 'late';
}
export function frozen(s) { const m = month(s); return (m >= 11 || m <= 2) && s.weather.temp <= 28; }

export function rollWeather(s, rng = Math.random) {
  const m = month(s);
  const target = CLIMATE[m] + (rng() + rng() + rng() - 1.5) * 16;
  const temp = Math.round(s.weather.temp * 0.45 + target * 0.55);
  let kind = 'clear';
  const r = rng();
  if (r < PRECIP[m]) {
    if (temp <= 33) kind = rng() < 0.2 ? 'heavy snow' : 'snow';
    else kind = rng() < 0.25 ? 'heavy rain' : 'rain';
  } else if (r < PRECIP[m] + 0.05) kind = 'fog';
  else if (r < PRECIP[m] + 0.3) kind = 'cloudy';
  s.weather = { temp, kind };
  if (kind === 'rain') { s.wet += 1.5; s.mud += 1.5; }
  if (kind === 'heavy rain') { s.wet += 3; s.mud += 3; }
  if (kind === 'snow') s.snow += 1;
  if (kind === 'heavy snow') s.snow += 3;
  if (temp > 38 && s.snow > 0) {
    const melt = Math.min(s.snow, temp > 55 ? 3 : 1.2);
    s.snow -= melt; s.mud += melt; s.wet += melt * 0.6;
  }
  s.wet = clamp(s.wet * 0.86, 0, 10);
  s.mud = clamp(s.mud * (temp > 60 ? 0.72 : 0.84), 0, 10);
  s.snow = clamp(s.snow, 0, 10);
}

const TERRAIN = { prairie: 1, openings: 0.95, forest: 0.8, marsh: 0.75, hills: 0.85 };
const WEATHER_SPEED = { clear: 1, cloudy: 1, fog: 0.7, rain: 0.85, 'heavy rain': 0.6, snow: 0.7, 'heavy snow': 0.25 };

export function milesToday(s) {
  if (s.oxen <= 0) return 0;
  const base = [0, 10, 14, 18][s.pace];
  const oxF = Math.min(1.1, 0.35 + s.oxen * 0.1625);
  const seg = segment(s);
  const terr = TERRAIN[seg.terrain] || 1;
  const w = WEATHER_SPEED[s.weather.kind] || 1;
  const mudF = 1 / (1 + s.mud * 0.08);
  const snowF = 1 / (1 + s.snow * 0.1);
  const sickF = 1 - 0.06 * sickCount(s);
  const brokeF = s.broken ? 0.5 : 1;
  return Math.max(0, Math.round(base * oxF * terr * w * mudF * snowF * sickF * brokeF));
}

export const ILLNESS = {
  ague: { name: 'the ague', risk: 0.012, days: [6, 14], quinine: true },
  fever: { name: 'a fever', risk: 0.02, days: [4, 9], quinine: true },
  dysentery: { name: 'dysentery', risk: 0.03, days: [5, 10] },
  cholera: { name: 'cholera', risk: 0.08, days: [3, 6] },
  typhoid: { name: 'typhoid fever', risk: 0.035, days: [7, 14] },
  measles: { name: 'measles', risk: 0.015, days: [5, 10] },
  exhaustion: { name: 'exhaustion', risk: 0.012, days: [3, 6] },
  lungfever: { name: 'lung fever', risk: 0.035, days: [5, 10] },
  frostbite: { name: 'frostbite', risk: 0.01, days: [4, 8] },
  snakebite: { name: 'a snakebite', risk: 0.04, days: [3, 7] },
  brokenleg: { name: 'a broken leg', risk: 0.008, days: [8, 14] },
  brokenarm: { name: 'a broken arm', risk: 0.002, days: [6, 12] },
  burns: { name: 'bad burns', risk: 0.03, days: [4, 9] },
};
const HEALTH_RISK = { good: 0.6, fair: 1.0, poor: 1.6, 'very poor': 2.5 };

export function makeIll(s, p, id, rng, msgs) {
  const ill = ILLNESS[id];
  p.ill = id;
  p.illDays = rint(rng, ill.days[0], ill.days[1]);
  p.treated = false;
  msgs.push({ text: `${p.name} has ${ill.name}.`, cls: 'c12', sfx: 'bad' });
  if (ill.quinine && s.quinine > 0) {
    s.quinine--;
    p.treated = true;
    p.illDays = Math.ceil(p.illDays / 2);
    msgs.push({ text: `You give ${p.name} a dose of quinine. (${plural(s.quinine, 'bottle')} left)`, cls: 'c11' });
  }
}

function chooseIllness(s, rng) {
  const m = month(s);
  const seg = segment(s);
  const summer = m >= 5 && m <= 8;
  const t = s.weather.temp;
  const w = {
    ague: 1 + (summer ? 3 : 0) + (seg.terrain === 'marsh' ? 3 : 0),
    fever: 1.5,
    dysentery: 2,
    cholera: summer ? 0.9 : 0.3,
    typhoid: 0.8,
    measles: 0.7,
    exhaustion: s.pace >= 2 ? 2.5 : 0.3,
    lungfever: t < 40 ? 2 : 0.2,
    frostbite: t < 15 && s.clothing < alive(s).length * 2 ? 2 : 0,
  };
  let total = 0;
  for (const k in w) total += w[k];
  let r = rng() * total;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'fever';
}

export function killMember(s, p, cause, msgs) {
  p.alive = false;
  p.ill = null;
  s.deaths.push({ name: p.name, cause, day: s.day, mile: s.miles });
  msgs.push({ text: `${p.name} has died of ${cause}.`, cls: 'c12', sfx: 'death', death: p.name });
}

// ---- One day on the trail ----
// mode: 'travel' | 'rest' | 'wait' (stopped, no events) | 'activity'
export function advanceDay(s, { mode = 'travel' } = {}, rng = Math.random) {
  const res = { msgs: [], arrived: null, gameOver: false, choice: null, lostDays: 0, prevMiles: s.miles, miles: 0 };
  const msgs = res.msgs;
  s.day++;
  rollWeather(s, rng);

  // auto-fix a limping wagon once a spare is on hand
  if (s.broken && s[s.broken] > 0) {
    s[s.broken]--;
    msgs.push({ text: `You replace the broken wagon ${s.broken} with your spare.`, cls: 'c11' });
    s.broken = null;
  }

  // travel
  if (mode === 'travel' && s.at === -1) {
    let d = milesToday(s);
    if (s.oxen <= 0 && !s.flags.noOxenWarned) {
      s.flags.noOxenWarned = true;
      msgs.push({ text: 'You have no oxen to pull the wagon! You must trade for oxen.', cls: 'c12', sfx: 'bad' });
    }
    const r = route(s);
    const nx = r[s.next];
    if (s.miles + d >= nx.mile) {
      d = nx.mile - s.miles;
      res.arrived = s.next;
    }
    s.miles += d;
    res.miles = d;
  }

  // food
  const people = alive(s);
  const need = people.length * [0, 3, 2, 1][s.rations];
  if (s.food >= need) { s.food = Math.round((s.food - need) * 10) / 10; s.starving = false; }
  else {
    s.food = 0;
    if (!s.starving) msgs.push({ text: 'You have run out of food!', cls: 'c12', sfx: 'bad' });
    s.starving = true;
  }

  // health
  let p = 0;
  if (mode === 'travel') p += [0, 1, 3, 5][s.pace];
  p += [0, 0, 2, 4][s.rations];
  if (s.starving) p += 8;
  const t = s.weather.temp;
  const per = s.clothing / Math.max(1, people.length);
  if (t <= 10) p += per >= 2 ? 1 : per >= 1 ? 4 : 7;
  else if (t <= 32) p += per >= 2 ? 0 : per >= 1 ? 2 : 4;
  else if (t <= 50 && per < 1) p += 1;
  if (t > 88) p += 2;
  else if (t > 76 && s.pace === 3) p += 1;
  if (mode === 'travel' && /rain|snow/.test(s.weather.kind)) p += 1;
  p += sickCount(s);
  s.health = Math.max(0, s.health * (mode === 'rest' ? 0.78 : 0.9) + p);

  // illness progress & new illness
  const label = healthLabel(s.health);
  for (const m of people) {
    if (m.ill) {
      const ill = ILLNESS[m.ill];
      let risk = ill.risk * HEALTH_RISK[label];
      if (mode === 'rest') risk *= 0.5;
      if (m.treated) risk *= 0.5;
      if (rng() < risk) { killMember(s, m, ill.name.replace(/^(a|the) /, ''), msgs); continue; }
      m.illDays -= mode === 'rest' ? 2 : 1;
      if (m.illDays <= 0) {
        m.ill = null;
        msgs.push({ text: `${m.name} is well again.`, cls: 'c10' });
      }
    } else {
      const m0 = month(s);
      const summer = m0 >= 5 && m0 <= 8;
      const chance = 0.02 + s.health / 2000 + (summer ? 0.006 : 0) + (summer && segment(s).terrain === 'marsh' ? 0.01 : 0);
      if (rng() < chance) makeIll(s, m, chooseIllness(s, rng), rng, msgs);
    }
  }
  if (s.health > 140 && rng() < 0.25) {
    const live = alive(s);
    if (live.length) killMember(s, pick(rng, live), 'exhaustion', msgs);
  }

  // dated historical events
  dateEvents(s, msgs);

  // random events
  if (mode === 'travel' || mode === 'rest') {
    const chance = mode === 'travel' ? 0.15 : 0.05;
    if (!res.arrived && (s.flags.forceEvent || rng() < chance)) runRandomEvent(s, rng, res, mode);
  }

  if (!s.party[0].alive) res.gameOver = true;
  return res;
}

function dateEvents(s, msgs) {
  const d = dateOf(s);
  const m = d.getUTCMonth(), day = d.getUTCDate();
  if (s.flags.beforePanic && !s.flags.panic && (m > 4 || (m === 4 && day >= 20))) {
    s.flags.panic = true;
    if (s.flags.hardMoney) {
      msgs.push({ text: 'News reaches the Territory: on May 10 the banks of New York stopped paying out gold and silver. The Panic of 1837 has begun! Paper money is suddenly worth much less, but you carry hard coin. Your money is safe.', cls: 'c14', sfx: 'good', big: true });
      return;
    }
    const loss = s.profession === 'speculator' ? 0.35 : 0.1;
    const lost = Math.round(s.money * loss * 100) / 100;
    s.money = Math.round((s.money - lost) * 100) / 100;
    msgs.push({
      text: `News reaches the Territory: on May 10 the banks of New York stopped paying out gold and silver. The Panic of 1837 has begun! Your paper bank notes are suddenly worth much less. You lose ${money(lost)}.`,
      cls: 'c14', sfx: 'bad', big: true,
    });
  }
  if (m === 6 && day === 4 && !s.flags.july4) {
    s.flags.july4 = true;
    s.health = Math.max(0, s.health - 8);
    msgs.push({ text: 'Independence Day! Settlers along the trail fire their guns and drink to the young Territory. Your party\'s spirits are lifted.', cls: 'c14', sfx: 'good' });
  }
  if (m >= 10 && !s.flags.winter) {
    s.flags.winter = true;
    msgs.push({ text: 'Long skeins of geese are flying south. Winter is coming to the Territory.', cls: 'c11' });
  }
}

export function regionPeople(s) {
  if (s.branch === 'north') return 'Menominee';
  if (s.branch === 'west') return 'Ho-Chunk';
  return 'Potawatomi';
}

export const PARTS = ['wheel', 'axle', 'tongue'];

const EVENTS = [
  {
    id: 'oxdied',
    w: (s) => (s.oxen > 0 ? (s.profession === 'farmer' ? 0.35 : 0.8) : 0),
    run(s, rng, out) {
      s.oxen--;
      out.push({ text: `One of your oxen has died. You have ${plural(s.oxen, 'ox', 'oxen')} left.`, cls: 'c12', sfx: 'bad' });
    },
  },
  {
    id: 'thief',
    w: () => 0.45,
    run(s, rng, out) {
      const opts = [];
      if (s.food > 20) opts.push('food');
      if (s.shots > 10) opts.push('shots');
      if (s.clothing > 1) opts.push('clothing');
      if (!opts.length) return;
      const k = pick(rng, opts);
      let n;
      if (k === 'food') { n = Math.min(s.food, rint(rng, 15, 50)); s.food -= n; out.push({ text: `A thief came in the night and stole ${n} pounds of food.`, cls: 'c12', sfx: 'bad' }); }
      if (k === 'shots') { n = Math.min(s.shots, rint(rng, 10, 30)); s.shots -= n; out.push({ text: `A thief came in the night and stole powder and shot for ${n} shots.`, cls: 'c12', sfx: 'bad' }); }
      if (k === 'clothing') { n = 1; s.clothing -= n; out.push({ text: 'A thief came in the night and stole a set of clothing.', cls: 'c12', sfx: 'bad' }); }
    },
  },
  {
    id: 'thunder',
    w: (s, c) => (c.month >= 4 && c.month <= 8 && /rain/.test(s.weather.kind) ? 1.6 : 0),
    run(s, rng, out, res) {
      s.wet += 2; s.mud += 2;
      res.lostDays += 1;
      out.push({ text: 'A violent thunderstorm rolls in off the prairie. Lose a day.', sfx: 'thunder' });
      if (rng() < 0.3 && s.food > 20) { const f = rint(rng, 10, 30); s.food -= f; out.push({ text: `Rain soaked through the wagon cover. ${f} pounds of flour are ruined.` }); }
    },
  },
  {
    id: 'hail',
    w: (s, c) => (c.month >= 4 && c.month <= 7 ? 0.3 : 0),
    run(s, rng, out) {
      const f = Math.round(s.food * 0.08);
      s.food -= f;
      out.push({ text: `A hailstorm batters the wagon. ${f} pounds of food are ruined.`, sfx: 'bad' });
    },
  },
  {
    id: 'blizzard',
    w: (s, c) => (c.temp <= 30 ? 1.4 : 0),
    run(s, rng, out, res) {
      const n = rint(rng, 1, 3);
      s.snow += 3;
      s.health += 10;
      res.lostDays += n;
      out.push({ text: `A blizzard howls in off Lake Michigan. You huddle in the wagon for ${plural(n, 'day')}.`, cls: 'c15', sfx: 'bad' });
    },
  },
  {
    id: 'badwater',
    w: () => 0.6,
    run(s, rng, out) {
      s.health += 12;
      out.push({ text: 'Bad water. The only water nearby is a stagnant slough.', sfx: 'bad' });
    },
  },
  {
    id: 'mosquito',
    w: (s, c) => (c.month >= 5 && c.month <= 8 ? 1 + (c.terrain === 'marsh' ? 1.5 : 0) : 0),
    run(s, rng, out) {
      out.push({ text: 'Clouds of mosquitoes rise from the marsh. Nobody sleeps.' });
      const well = alive(s).filter((p) => !p.ill);
      if (well.length && rng() < 0.6) makeIll(s, pick(rng, well), 'ague', rng, out);
    },
  },
  {
    id: 'snake',
    w: (s, c) => (c.month >= 4 && c.month <= 8 && (c.terrain === 'prairie' || c.terrain === 'marsh') ? 0.5 : 0),
    run(s, rng, out) {
      const well = alive(s).filter((p) => !p.ill);
      if (!well.length) return;
      const p = pick(rng, well);
      out.push({ text: `${p.name} was bitten by a massasauga rattlesnake hidden in the grass!`, cls: 'c12' });
      makeIll(s, p, 'snakebite', rng, []);
    },
  },
  {
    id: 'injury',
    w: () => 0.35,
    run(s, rng, out) {
      const well = alive(s).filter((p) => !p.ill);
      if (!well.length) return;
      const p = pick(rng, well);
      makeIll(s, p, rng() < 0.5 ? 'brokenarm' : 'brokenleg', rng, out);
    },
  },
  {
    id: 'wolves',
    w: (s) => (s.oxen > 0 ? 0.4 : 0),
    run(s, rng, out, res) {
      out.push({ text: 'Wolves circle the camp at night, howling. The oxen panic and stampede.' });
      if (rng() < 0.4) { s.oxen--; out.push({ text: 'One ox was never found.', cls: 'c12', sfx: 'bad' }); }
      else { res.lostDays += 1; out.push({ text: 'You lose a day rounding them up.' }); }
    },
  },
  {
    id: 'abandoned',
    w: () => 0.4,
    run(s, rng, out) {
      const r = rng();
      if (r < 0.2) { out.push({ text: 'You find an abandoned wagon, but it has been picked clean.' }); return; }
      const found = [];
      if (rng() < 0.6) { const n = rint(rng, 20, 60); s.food += n; found.push(`${n} pounds of food`); }
      if (rng() < 0.4) { const n = rint(rng, 1, 2); s.clothing += n; found.push(plural(n, 'set') + ' of clothing'); }
      if (rng() < 0.4) { const n = rint(rng, 10, 30); s.shots += n; found.push(`powder and shot for ${n} shots`); }
      if (rng() < 0.3) { const k = pick(rng, PARTS); s[k]++; found.push(`a wagon ${k}`); }
      if (rng() < 0.15) { s.quinine++; found.push('a bottle of quinine'); }
      if (!found.length) { s.food += 15; found.push('15 pounds of food'); }
      out.push({ text: `You find an abandoned wagon with ${found.join(', ')}.`, cls: 'c10', sfx: 'good' });
    },
  },
  {
    id: 'berries',
    w: (s, c) => ([5, 6, 7, 8, 9].includes(c.month) ? 1 : 0),
    run(s, rng, out) {
      const m = month(s);
      const what = m === 5 ? 'wild strawberries' : m <= 7 ? (s.branch === 'north' ? 'blueberries' : 'blackberries and raspberries') : 'hazelnuts and hickory nuts';
      const n = rint(rng, 10, 30);
      s.food += n;
      out.push({ text: `You find ${what}. You gather ${n} pounds.`, cls: 'c10', sfx: 'good' });
    },
  },
  {
    id: 'wildrice',
    w: (s, c) => (c.month === 8 && (c.terrain === 'marsh' || c.water) ? 1.2 : 0),
    run(s, rng, out) {
      const n = rint(rng, 20, 40);
      s.food += n;
      out.push({ text: `A ${regionPeople(s)} family is harvesting wild rice from canoes. They share ${n} pounds with you.`, cls: 'c10', sfx: 'good' });
    },
  },
  {
    id: 'pigeons',
    w: (s, c) => ([3, 4, 8, 9].includes(c.month) ? 1 : 0),
    run(s, rng, out) {
      out.push({ text: 'A flock of passenger pigeons passes overhead. There are so many that they darken the sky for hours.' });
      if (s.shots >= 5) {
        const used = Math.min(s.shots, rint(rng, 5, 10));
        s.shots -= used;
        const n = rint(rng, 25, 50);
        s.food += n;
        out.push({ text: `Using ${used} shots, you bring down ${n} pounds of birds.`, cls: 'c10', sfx: 'good' });
      }
    },
  },
  {
    id: 'settlers',
    w: () => 0.6,
    run(s, rng, out) {
      s.health = Math.max(0, s.health - 12);
      const n = rint(rng, 5, 15);
      s.food += n;
      out.push({ text: `A settler family invites you to share fresh milk, johnnycake, and venison. They send you off with ${n} pounds of food.`, cls: 'c10', sfx: 'good' });
    },
  },
  {
    id: 'shortcut',
    w: (s) => (s.at === -1 ? 0.4 : 0),
    run(s, rng, out) {
      const nx = route(s)[s.next];
      const gain = Math.min(rint(rng, 3, 6), Math.max(0, nx.mile - s.miles - 1));
      if (gain <= 0) return;
      s.miles += gain;
      out.push({ text: `A ${regionPeople(s)} hunter shows you a shorter path around a marsh. You gain ${gain} miles.`, cls: 'c10', sfx: 'good' });
    },
  },
  {
    id: 'flood',
    w: (s) => (s.wet > 4 ? 1 : 0),
    run(s, rng, out, res) {
      res.lostDays += 1;
      out.push({ text: 'Heavy rains have flooded the trail. Lose a day.' });
    },
  },
  {
    id: 'spoil',
    w: (s, c) => (c.temp > 80 && s.food > 30 ? 0.8 : 0),
    run(s, rng, out) {
      const n = Math.round(s.food * (0.1 + rng() * 0.15));
      s.food -= n;
      out.push({ text: `Your salt pork has spoiled in the heat. You throw out ${n} pounds of food.`, sfx: 'bad' });
    },
  },
  {
    id: 'lostperson',
    w: (s) => (alive(s).length > 1 ? 0.3 : 0),
    run(s, rng, out, res) {
      const p = pick(rng, alive(s).slice(1));
      res.lostDays += 1;
      out.push({ text: `${p.name} got lost in the woods. You lose a day searching.` });
    },
  },
];

function runRandomEvent(s, rng, res, mode) {
  if (s.flags.forceEvent) { // test hook: force a specific event next day
    const e = EVENTS.concat(CHOICE_EVENTS).find((x) => x.id === s.flags.forceEvent);
    delete s.flags.forceEvent;
    if (e) { e.run(s, rng, res.msgs, res); return e.id; }
  }
  const seg = segment(s);
  const c = { terrain: seg.terrain, water: seg.water, month: month(s), temp: s.weather.temp };
  const pool = EVENTS.concat(CHOICE_EVENTS).filter((e) => mode === 'travel' || ['oxstray', 'thief', 'wolves', 'badwater', 'mosquito', 'settlers'].includes(e.id))
    .map((e) => ({ e, w: e.w(s, c) })).filter((x) => x.w > 0);
  let total = pool.reduce((a, x) => a + x.w, 0);
  let r = rng() * total;
  for (const x of pool) {
    r -= x.w;
    if (r <= 0) { x.e.run(s, rng, res.msgs, res); return x.e.id; }
  }
  return null;
}
export const _events = EVENTS;

// ---- Rivers ----
export function riverInfo(s, node) {
  const depth = Math.round(node.river.depth * (1 + 0.1 * s.wet) * 10) / 10;
  const width = Math.round(node.river.width * (1 + 0.05 * s.wet));
  return { depth, width, frozen: frozen(s) };
}

export function loseSupplies(s, rng, severity, out) {
  const lost = [];
  const take = (key, label, fmt) => {
    if (s[key] > 0 && rng() < 0.65) {
      const n = Math.max(1, Math.round(s[key] * severity * (0.5 + rng() * 0.5)));
      s[key] -= n;
      lost.push(fmt(n));
    }
  };
  take('food', 'food', (n) => `${n} pounds of food`);
  take('clothing', 'clothing', (n) => plural(n, 'set') + ' of clothing');
  take('shots', 'shots', (n) => `${n} shots of powder`);
  for (const k of PARTS) take(k, k, (n) => plural(n, k === 'axle' ? 'axle' : k));
  take('quinine', 'quinine', (n) => plural(n, 'bottle') + ' of quinine');
  out.push({ text: lost.length ? 'You lost: ' + lost.join(', ') + '.' : 'Luckily, nothing was lost.' });
}

export function drown(s, rng, chance, out) {
  if (rng() < chance) {
    const p = pick(rng, alive(s));
    killMember(s, p, 'drowning', out);
  }
  if (s.oxen > 0 && rng() < chance) {
    s.oxen--;
    out.push({ text: 'An ox was swept away and drowned.', cls: 'c12' });
  }
}

// method: 'ford' | 'float' | 'ferry' | 'guide' | 'ice'
export function crossRiver(s, node, method, rng = Math.random) {
  const { depth, width } = riverInfo(s, node);
  const out = [];
  const res = { msgs: out, ok: true, lostDays: 0, tipped: false, crossed: true };
  if (method === 'ice') {
    const risk = clamp(0.04 + (s.weather.temp - 15) * 0.012, 0.02, 0.3);
    if (rng() < risk) {
      res.tipped = true;
      out.push({ text: 'Crack! The ice gives way under the rear wheels!', cls: 'c12', sfx: 'bad' });
      loseSupplies(s, rng, 0.3, out);
      drown(s, rng, 0.2, out);
    } else out.push({ text: 'The ice holds. You ease the wagon across the frozen river.', cls: 'c10' });
  } else if (method === 'ford') {
    if (depth < 2.5) {
      if (rng() < 0.1) { res.lostDays = 1; out.push({ text: 'You made it across, but the far bank is soft mud. Lose a day.' }); } else out.push({ text: 'You forded the river safely.', cls: 'c10' });
    } else if (depth < 3.3) {
      res.lostDays = 1;
      out.push({ text: 'The water came up over the wagon bed. Your supplies are soaked. Lose a day drying them out.' });
      if (rng() < 0.3) loseSupplies(s, rng, 0.1, out);
    } else {
      const tip = Math.min(0.9, 0.3 + (depth - 3.3) * 0.35);
      if (rng() < tip) {
        res.tipped = true;
        out.push({ text: 'The current is too strong! The wagon tips over in the river!', cls: 'c12', sfx: 'bad' });
        loseSupplies(s, rng, 0.45, out);
        drown(s, rng, 0.3, out);
      } else {
        res.lostDays = 1;
        out.push({ text: 'You barely make it across. Everything is soaked. Lose a day.' });
      }
    }
  } else if (method === 'float') {
    if (depth < 1.5) {
      res.crossed = false;
      out.push({ text: 'The river is too shallow to float the wagon. It would run aground.' });
      return res;
    }
    const fail = 0.07 + width / 3000 + Math.max(0, depth - 5) * 0.04;
    if (rng() < fail) {
      res.tipped = true;
      out.push({ text: 'The wagon takes on water and rolls over in the current!', cls: 'c12', sfx: 'bad' });
      loseSupplies(s, rng, 0.35, out);
      drown(s, rng, 0.2, out);
    } else out.push({ text: 'You caulked the wagon box with pitch and floated it across safely.', cls: 'c10' });
  } else if (method === 'ferry') {
    s.money -= node.river.ferry;
    const wait = rng() < 0.4 ? rint(rng, 1, 2) : 0;
    res.lostDays = wait;
    if (wait) out.push({ text: `You wait ${plural(wait, 'day')} for your turn on the ferry.` });
    if (rng() < 0.02) {
      out.push({ text: 'The ferry lurches against a snag. Some goods slide into the river!', cls: 'c12' });
      loseSupplies(s, rng, 0.1, out);
    } else out.push({ text: 'The ferry carries you safely across.', cls: 'c10' });
  } else if (method === 'guide') {
    const cost = node.river.guide.cost;
    for (const k in cost) s[k] -= cost[k];
    if (rng() < 0.03) {
      out.push({ text: 'Even with the guide, a wheel slips off a hidden ledge. A few goods are lost.' });
      loseSupplies(s, rng, 0.08, out);
    } else out.push({ text: 'Your guide leads you along a gravel bar to a safe crossing.', cls: 'c10' });
  }
  if (!s.party[0].alive) res.gameOver = true;
  return res;
}

// ---- Skill-based crossings (steering mini-game) ----
// Parameters for the steering game, derived from the river's condition.
export function crossingGame(s, node, method) {
  const { depth, width } = riverInfo(s, node);
  const risk = clamp((depth - 2) / 4 + width / 1500 + (method === 'float' ? 0.1 : 0), 0.05, 0.95);
  if (method === 'ice') {
    return {
      kind: 'steer', variant: 'ice', title: `Cross the ${node.name} on the ice`,
      length: 420 + width * 1.2, current: 0, thin: Math.round(4 + width / 60 + Math.max(0, s.weather.temp - 15) / 3),
      risk: clamp(0.04 + (s.weather.temp - 15) * 0.012, 0.02, 0.3),
    };
  }
  return {
    kind: 'steer', variant: method, title: method === 'ford' ? `Ford the ${node.name}` : `Float across the ${node.name}`,
    length: 420 + width * 1.4,
    current: 16 + depth * 8 + (method === 'float' ? 8 : 0),
    depth,
    offBar: method === 'ford' ? Math.max(0, depth - 2.3) * 13 : 0,
    rocks: Math.round((method === 'ford' ? 4 : 2) + width / 120),
    snags: Math.round((method === 'float' ? 3 : 1) + width / 140 + depth / 3),
    risk,
  };
}

// result: { damage 0-100, swept, broke }
export function crossRiverSkill(s, node, method, result, rng = Math.random) {
  const out = [];
  const res = { msgs: out, ok: true, lostDays: 0, tipped: false, crossed: true };
  if (method === 'ice') {
    if (result.broke) {
      res.tipped = true;
      out.push({ text: 'Crack! The ice gives way under the rear wheels!', cls: 'c12', sfx: 'bad' });
      loseSupplies(s, rng, 0.3, out);
      drown(s, rng, 0.15, out);
    } else out.push({ text: 'The ice holds. You ease the wagon safely across the frozen river.', cls: 'c10' });
  } else if (result.swept || result.damage >= 75) {
    res.tipped = true;
    out.push({ text: result.swept ? 'The current sweeps the wagon downstream and rolls it over!' : 'The battered wagon tips over in the river!', cls: 'c12', sfx: 'bad' });
    loseSupplies(s, rng, result.swept ? 0.45 : 0.35, out);
    drown(s, rng, method === 'ford' ? 0.25 : 0.18, out);
  } else if (result.damage >= 35) {
    res.lostDays = 1;
    out.push({ text: 'You made it across, but water poured into the wagon box. Your supplies are soaked. Lose a day drying them out.' });
    if (rng() < 0.5) loseSupplies(s, rng, 0.1, out);
  } else {
    out.push({ text: result.damage < 10 ? 'A perfect crossing! You reach the far bank without a drop in the wagon.' : 'You crossed safely. A little water got in, but nothing was lost.', cls: 'c10', sfx: 'good' });
  }
  if (!s.party[0].alive) res.gameOver = true;
  return res;
}

// Resolve a mini-game by chance (used when action games are turned off, and by tests).
export function autoGame(game, rng = Math.random) {
  if (game.kind === 'steer') {
    const r = game.risk ?? 0.4;
    if (game.variant === 'ice') return { damage: 0, swept: false, broke: rng() < r };
    const damage = clamp(Math.round(rng() * 110 * r + rng() * 20), 0, 100);
    return { damage, swept: rng() < r * 0.25, broke: false };
  }
  const success = rng() < (game.autoP ?? 0.5);
  return { success, good: success ? game.needed : 0, bad: success ? 0 : 2 };
}

// ---- Trading ----
const VALUE = { oxen: 20, food: 0.1, clothing: 4, shots: 0.1, wheel: 6, axle: 6, tongue: 6, quinine: 2 };
const TRADE_UNIT = { oxen: 1, food: 25, clothing: 1, shots: 10, wheel: 1, axle: 1, tongue: 1, quinine: 1 };
export function itemLabel(k, n) {
  switch (k) {
    case 'oxen': return plural(n, 'ox', 'oxen');
    case 'food': return `${n} pounds of food`;
    case 'clothing': return plural(n, 'set') + ' of clothing';
    case 'shots': return `powder and shot for ${n} shots`;
    case 'quinine': return plural(n, 'bottle') + ' of quinine';
    default: return plural(n, `wagon ${k}`);
  }
}
export function makeTrade(s, rng = Math.random) {
  const keys = Object.keys(VALUE);
  const have = keys.filter((k) => s[k] >= TRADE_UNIT[k] * (k === 'oxen' ? 2 : 1));
  if (!have.length) return null;
  const want = pick(rng, have);
  let give = pick(rng, keys.filter((k) => k !== want));
  if (s.broken && rng() < 0.4 && want !== s.broken) give = s.broken;
  const giveQty = Math.max(1, Math.round((rint(rng, 1, 3) * TRADE_UNIT[give])));
  const giveVal = giveQty * VALUE[give];
  const markup = 0.9 + rng() * 0.7;
  let wantQty = Math.max(1, Math.round((giveVal * markup) / VALUE[want] / TRADE_UNIT[want]) * TRADE_UNIT[want]);
  if (wantQty > s[want]) wantQty = s[want];
  if (wantQty <= 0) return null;
  const seg = segment(s);
  const who = pick(rng, [
    'A settler', 'A Yankee peddler', 'A French-Canadian voyageur', `A ${regionPeople(s)} trader`,
    s.branch === 'west' ? 'A lead miner' : 'A sawmill hand', seg.water ? 'A fisherman' : 'A surveyor',
  ]);
  return { who, give, giveQty, want, wantQty };
}
export function acceptTrade(s, t) {
  s[t.want] -= t.wantQty;
  s[t.give] += t.giveQty;
}

// ---- Scoring ----
export function scoreFor(s, acres = 0) {
  const lbl = healthLabel(s.health);
  const perPerson = { good: 500, fair: 400, poor: 300, 'very poor': 200 }[lbl];
  const people = alive(s).length;
  const rows = [
    ['Survivors in ' + lbl + ' health', people, people * perPerson],
    ['Wagon', 1, 50],
    ['Oxen', s.oxen, s.oxen * 4],
    ['Spare wagon parts', s.wheel + s.axle + s.tongue, (s.wheel + s.axle + s.tongue) * 2],
    ['Sets of clothing', s.clothing, s.clothing * 2],
    ['Shots of powder', s.shots, Math.floor(s.shots / 50)],
    ['Pounds of food', Math.round(s.food), Math.floor(s.food / 25)],
    ['Bottles of quinine', s.quinine, s.quinine],
    ['Cash', money(s.money), Math.floor(Math.max(0, s.money) / 5)],
    ['Acres claimed', acres, acres * 2],
  ];
  const sub = rows.reduce((a, r) => a + r[2], 0);
  const mult = PROFESSIONS.find((p) => p.id === s.profession).mult;
  return { rows, sub, mult, total: sub * mult };
}

export function storePrice(good, node) { return Math.round(good.price * (node.store || 1) * 100) / 100; }
export { GOODS };
