// Run with: node --test tests/
// Plays many automated games with a simple sensible policy to check the
// simulation never breaks and the difficulty is in a reasonable band.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, route, alive, healthLabel } from '../js/game/state.js';
import { advanceDay, crossRiver, crossRiverSkill, crossingGame, autoGame, riverInfo, scoreFor, makeTrade, acceptTrade, GOODS, storePrice } from '../js/game/sim.js';
import { resolveOption } from '../js/game/choices.js';
import { PROFESSIONS } from '../js/game/data.js';

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buy(s, node, id, qty) {
  const g = GOODS.find((x) => x.id === id);
  const cost = storePrice(g, node) * qty;
  if (cost > s.money) return;
  s.money -= cost;
  s[id] += qty * g.per;
}

const seenEvents = new Set();

async function playGame(seed, profession, startMonth) {
  const rng = mulberry(seed);
  const s = newState({ profession, names: ['A', 'B', 'C', 'D', 'E'], startMonth });
  const r0 = route(s);
  buy(s, r0[0], 'oxen', 2);
  buy(s, r0[0], 'food', 400);
  buy(s, r0[0], 'clothing', 10);
  buy(s, r0[0], 'shots', 2);
  buy(s, r0[0], 'wheel', 1);
  buy(s, r0[0], 'axle', 1);
  buy(s, r0[0], 'tongue', 1);
  buy(s, r0[0], 'quinine', 3);
  s.at = -1;
  let guard = 0;
  while (guard++ < 400) {
    const res = advanceDay(s, { mode: healthLabel(s.health) === 'very poor' ? 'rest' : 'travel' }, rng);
    if (res.choice) {
      const opts = res.choice.options.filter((o) => !o.disabled);
      assert.ok(opts.length > 0, 'every choice has an enabled option');
      seenEvents.add(res.choice.text.slice(0, 30));
      const o = await resolveOption(s, opts[Math.floor(rng() * opts.length)], rng, async (g) => {
        assert.ok(['steer', 'timing'].includes(g.kind));
        return autoGame(g, rng);
      });
      assert.ok(Array.isArray(o.msgs));
      res.lostDays += o.lostDays || 0;
      for (let i = 0; i < (o.restDays || 0); i++) advanceDay(s, { mode: 'rest' }, rng);
      if (o.arrived != null) res.arrived = o.arrived;
    }
    for (let i = 0; i < res.lostDays; i++) advanceDay(s, { mode: 'wait' }, rng);
    if (!s.party[0].alive) return { win: false, s };
    if (s.oxen <= 0) {
      const t = makeTrade(s, rng);
      if (t && t.give === 'oxen') acceptTrade(s, t);
      if (s.day > 300) return { win: false, s, stuck: true };
    }
    if (res.arrived != null) {
      s.at = res.arrived;
      s.next = res.arrived + 1;
      let node = route(s)[s.at];
      if (node.store && s.food < 150) buy(s, node, 'food', 150);
      if (node.kind === 'end') return { win: true, s };
      if (node.fork) { s.branch = rng() < 0.5 ? 'west' : 'north'; }
      if (node.kind === 'river') {
        const info = riverInfo(s, node);
        let m = 'ford';
        if (info.depth >= 2.5) {
          if (node.river.ferry && s.money >= node.river.ferry) m = 'ferry';
          else if (node.river.guide && s.clothing >= 7) m = 'guide';
          else m = 'float';
        }
        const cr = (m === 'ford' || m === 'float') && rng() < 0.5
          ? crossRiverSkill(s, node, m, autoGame(crossingGame(s, node, m), rng), rng)
          : crossRiver(s, node, m, rng);
        if (cr.gameOver) return { win: false, s };
      }
      s.at = -1;
    }
  }
  return { win: false, s, timeout: true };
}

test('simulated games finish and are balanced', async () => {
  for (const prof of PROFESSIONS) {
    for (const m of [2, 4, 6]) {
      let wins = 0, days = 0, survivors = 0, stuck = 0;
      const N = 300;
      for (let i = 0; i < N; i++) {
        const g = await playGame(i * 7919 + m, prof.id, m);
        assert.ok(!g.timeout, 'game must not loop forever');
        if (g.stuck) stuck++;
        if (g.win) { wins++; days += g.s.day; survivors += alive(g.s).length; }
        for (const k of ['food', 'clothing', 'shots', 'oxen', 'wheel', 'axle', 'tongue', 'quinine']) {
          assert.ok(g.s[k] >= 0 && Number.isFinite(g.s[k]), `${k} stays valid (${g.s[k]})`);
        }
      }
      const rate = wins / N;
      console.log(`${prof.id.padEnd(11)} month ${m}: win ${(rate * 100).toFixed(0)}%, avg days ${(days / Math.max(1, wins)).toFixed(1)}, avg survivors ${(survivors / Math.max(1, wins)).toFixed(2)}, stuck ${stuck}`);
      assert.ok(rate > 0.35 && rate < 0.99, `win rate ${rate} in range`);
    }
  }
  console.log(`distinct choice events seen: ${seenEvents.size}`);
  assert.ok(seenEvents.size >= 12, 'most choice events occur');
});

test('score is computed', () => {
  const s = newState({ profession: 'farmer', names: ['A', 'B', 'C', 'D', 'E'], startMonth: 4 });
  s.money = 100; s.oxen = 4;
  const sc = scoreFor(s, 80);
  assert.equal(sc.mult, 3);
  assert.ok(sc.total > 0);
});
