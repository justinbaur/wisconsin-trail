// Interactive trail events: each one presents a choice, and some lead to a
// skill mini-game (steering or timing). Pure data and logic, no DOM.
//
// An event's run() sets res.choice = { text, options: [{ label, disabled, pick(s, rng) }] }
// pick() returns an outcome: { msgs, lostDays, restDays, arrived, game }
// A game is { kind: 'steer' | 'timing', variant, ..., finish(s, result, rng) => outcome }
import { rint, pick, PARTS, loseSupplies, makeIll, regionPeople } from './sim.js';
import { route, alive, segment, plural, money, dateOf } from './state.js';

const out = (msgs = [], extra = {}) => ({ msgs, lostDays: 0, ...extra });
const say = (text, cls, sfx) => ({ text, cls, sfx });

function limp(s, part) {
  s.broken = part;
  return say(`You lash the ${part} together with rope and rawhide. Until you get a spare ${part}, the wagon can only creep along.`, 'c12');
}

function lostOxMsg(s) { return `You have ${plural(s.oxen, 'ox', 'oxen')} left.`; }

export const CHOICE_EVENTS = [
  // ---------- Broken wagon part ----------
  {
    id: 'broken',
    w: (s, c) => (s.broken ? 0 : 1.4 + (c.terrain === 'forest' || c.terrain === 'openings' ? 0.8 : 0)),
    run(s, rng, msgs, res) {
      const part = pick(rng, PARTS);
      if (s[part] > 0) {
        s[part]--;
        msgs.push(say(`A wagon ${part} snapped on a hidden stump. You replace it with your spare ${part}.`, 'c12', 'bad'));
        return;
      }
      const smith = s.profession === 'blacksmith';
      res.choice = {
        text: `Crack! A wagon ${part} snapped on a hidden stump, and you have no spare ${part}.${smith ? ' Your blacksmith\'s hands know just what to do.' : ''}`,
        options: [
          {
            label: 'Try to repair it yourself',
            pick: () => out([], {
              game: {
                kind: 'timing', variant: 'repair', part, title: `Repair the wagon ${part}`,
                hint: 'Strike when the marker is inside the green. Four good blows will peg and lash it together.',
                zone: smith ? 0.26 : 0.13, needed: 4, tries: 7, speed: 0.9, autoP: smith ? 0.8 : 0.4,
                finish(s2, r) {
                  if (r.success) return out([say(`You peg and lash the broken ${part}. It's as good as new. Nearly.`, 'c10', 'good')]);
                  return out([say(`The repair won't hold.`, 'c12', 'bad'), limp(s2, part)]);
                },
              },
            }),
          },
          {
            label: `Pay a passing teamster to fix it (${money(8)})`,
            disabled: s.money < 8,
            pick(s2, r2) {
              s2.money -= 8;
              if (r2() < 0.85) return out([say(`The teamster unhitches his own team and helps you fit a new ${part}. You lose a day.`, 'c10')], { lostDays: 1 });
              return out([say('The teamster takes your money, tinkers for an hour, and leaves. The repair falls apart a mile later.', 'c12', 'bad'), limp(s2, part)], { lostDays: 1 });
            },
          },
          { label: 'Lash it together and press on', pick: (s2) => out([limp(s2, part)]) },
        ],
      };
    },
  },

  // ---------- Stuck in the mud ----------
  {
    id: 'stuck',
    w: (s, c) => 0.4 + s.mud * 0.3 + (c.terrain === 'marsh' ? 1 : 0),
    run(s, rng, msgs, res) {
      res.choice = {
        text: 'Your wagon has sunk to the axles in a black mud slough. The oxen stand bawling in the muck.',
        options: [
          {
            label: 'Heave it out with the oxen',
            disabled: s.oxen < 1,
            pick: () => out([], {
              game: {
                kind: 'timing', variant: 'heave', title: 'Heave the wagon free',
                hint: 'Crack the goad when the marker is in the green. The oxen need three strong pulls together.',
                zone: s.profession === 'farmer' ? 0.2 : 0.15, needed: 3, tries: 6, speed: 1.15, autoP: 0.6,
                finish(s2, r, r2) {
                  if (r.success) return out([say('With a mighty heave the oxen drag the wagon free!', 'c10', 'good')]);
                  const m = [say('The wagon won\'t budge. You unload every barrel and crate and dig it out by hand. Lose 2 days.', 'c12', 'bad')];
                  if (r.bad >= 3 && r2() < 0.5) {
                    if (s2.tongue > 0) { s2.tongue--; m.push(say('All that yanking snapped the wagon tongue. You fit your spare.')); } else m.push(limp(s2, 'tongue'));
                  }
                  return out(m, { lostDays: 2 });
                },
              },
            }),
          },
          {
            label: 'Unload the wagon and dig it out',
            pick: (s2) => {
              const n = s2.mud > 5 ? 2 : 1;
              return out([say(`You unload, dig, lay brush under the wheels, and reload. Lose ${plural(n, 'day')}.`)], { lostDays: n });
            },
          },
        ],
      };
    },
  },

  // ---------- Prairie fire ----------
  {
    id: 'fire',
    w: (s, c) => ((c.terrain === 'prairie' || c.terrain === 'openings') && ([2, 3, 9, 10].includes(c.month) || (c.temp > 80 && s.wet < 1)) && !/rain|snow/.test(s.weather.kind) ? 0.8 : 0),
    run(s, rng, msgs, res) {
      const burnOut = (s2, r2, sev) => {
        const m = [];
        const f = Math.round(s2.food * sev * (0.6 + r2() * 0.6));
        s2.food -= f;
        const cl = s2.clothing > 0 && r2() < sev * 2 ? 1 : 0;
        s2.clothing -= cl;
        m.push(say(`The fire caught the wagon. Lost ${f} pounds of food${cl ? ' and a set of clothing' : ''}.`, 'c12', 'bad'));
        if (sev >= 0.3 && s2.oxen > 0 && r2() < 0.4) { s2.oxen--; m.push(say(`One ox was badly burned and had to be put down. ${lostOxMsg(s2)}`, 'c12')); }
        if (sev >= 0.3 && r2() < 0.35) {
          const well = alive(s2).filter((p) => !p.ill);
          if (well.length) makeIll(s2, pick(r2, well), 'burns', r2, m);
        }
        return m;
      };
      res.choice = {
        text: 'Prairie fire! A wall of flame is roaring across the grass toward you, driven by the wind. Smoke blots out the sun.',
        options: [
          {
            label: 'Race the oxen for the creek',
            pick: () => out([], {
              game: {
                kind: 'steer', variant: 'fire', title: 'Outrun the prairie fire', length: 900, risk: 0.45,
                finish(s2, r, r2) {
                  if (r.damage < 30) return out([say('You splash into the creek just ahead of the flames! The fire roars past and burns itself out.', 'c10', 'good')]);
                  if (r.damage < 70) return out(burnOut(s2, r2, 0.15));
                  return out(burnOut(s2, r2, 0.35), { lostDays: 1 });
                },
              },
            }),
          },
          {
            label: 'Set a backfire and stand your ground',
            pick: () => out([], {
              game: {
                kind: 'timing', variant: 'backfire', title: 'Set a backfire',
                hint: 'Light the grass when the wind dies down, inside the green. Two good fires will burn a safe patch.',
                zone: 0.14, needed: 2, tries: 4, speed: 1.35, autoP: 0.65,
                finish(s2, r, r2) {
                  if (r.success) return out([say('Your backfire burns a black patch around the wagon. The wall of flame splits and roars past on both sides.', 'c10', 'good')]);
                  return out([say('The wind shifts and your backfire gets away from you!', 'c12', 'bad'), ...burnOut(s2, r2, 0.25)]);
                },
              },
            }),
          },
        ],
      };
    },
  },

  // ---------- Ox wandered off ----------
  {
    id: 'oxstray',
    w: (s) => (s.oxen > 0 ? (s.profession === 'farmer' ? 0.3 : 0.7) : 0),
    run(s, rng, msgs, res) {
      res.choice = {
        text: 'At dawn one of your oxen is missing. Its tracks lead off into the brush.',
        options: [
          {
            label: 'Spend the day searching for it',
            pick: (s2, r2) => (r2() < (s2.profession === 'farmer' ? 0.9 : 0.75)
              ? out([say('You find the ox grazing in a meadow two miles off. Lose a day.')], { lostDays: 1 })
              : (s2.oxen--, out([say(`You search until dark and find only its tracks in a creek. The ox is gone. ${lostOxMsg(s2)}`, 'c12', 'bad')], { lostDays: 1 }))),
          },
          { label: 'Leave it and move on', pick: (s2) => { s2.oxen--; return out([say(`You leave the ox behind. ${lostOxMsg(s2)}`)]); } },
        ],
      };
    },
  },

  // ---------- Lost the trail ----------
  {
    id: 'lost',
    w: (s, c) => 0.5 + (c.terrain === 'forest' || c.terrain === 'openings' ? 0.5 : 0),
    run(s, rng, msgs, res) {
      const where = segment(s).terrain === 'forest' ? 'deep woods' : 'oak groves';
      res.choice = {
        text: `The wheel ruts have faded away among the ${where}. You have lost the trail.`,
        options: [
          { label: 'Backtrack to the last blazed tree', pick: () => out([say('You find the blaze marks and pick up the trail again. Lose a day.')], { lostDays: 1 }) },
          {
            label: 'Push ahead by the sun',
            pick: (s2, r2) => (r2() < 0.5
              ? out([say('Your guess was a good one. You strike the trail again by noon.', 'c10', 'good')])
              : (() => { const n = rint(r2, 2, 3); return out([say(`You wander in circles through the ${where}. Lose ${plural(n, 'day')}.`, 'c12', 'bad')], { lostDays: n }); })()),
          },
        ],
      };
    },
  },

  // ---------- A stranger's shortcut ----------
  {
    id: 'stranger',
    w: (s) => (s.at === -1 ? 0.5 : 0),
    run(s, rng, msgs, res) {
      res.choice = {
        text: 'A rough-looking stranger at a campfire says he knows a shortcut through the tamarack swamp. "Saves two days, easy," he says, spitting into the fire.',
        options: [
          {
            label: 'Take his shortcut',
            pick(s2, r2) {
              const nx = route(s2)[s2.next];
              if (r2() < 0.5) {
                const gain = Math.min(rint(r2, 10, 16), Math.max(0, nx.mile - s2.miles - 1));
                s2.miles += gain;
                return out([say(`The stranger was telling the truth! You gain ${gain} miles.`, 'c10', 'good')]);
              }
              const n = rint(r2, 2, 3);
              s2.mud += 2;
              return out([say(`The "shortcut" peters out in a quaking bog. You lose ${plural(n, 'day')} hauling the wagon back to the main trail.`, 'c12', 'bad')], { lostDays: n });
            },
          },
          { label: 'Stay on the main trail', pick: () => out([say('You thank him and keep to the trail.')]) },
        ],
      };
    },
  },

  // ---------- Family begs for quinine ----------
  {
    id: 'quininebeg',
    w: (s, c) => (s.quinine > 0 && !s.flags.quininebeg ? (c.month >= 5 && c.month <= 8 ? 0.8 : 0.3) : 0),
    run(s, rng, msgs, res) {
      s.flags.quininebeg = true;
      res.choice = {
        text: 'A young couple from New York flag down your wagon. Their little girl lies shaking with the ague, and they have no quinine. They beg you for a bottle.',
        options: [
          {
            label: `Give them a bottle of quinine (you have ${s.quinine})`,
            pick(s2, r2) {
              s2.quinine--;
              s2.health = Math.max(0, s2.health - 10);
              s2.flags.goodwill = (s2.flags.goodwill || 0) + 1;
              const m = [say('The mother weeps with thanks. Your party feels good about the day.', 'c10', 'good')];
              if (r2() < 0.5) { const f = rint(r2, 20, 40); s2.food += f; m.push(say(`The father insists you take ${f} pounds of smoked ham.`, 'c10')); }
              return out(m);
            },
          },
          { label: 'Refuse. You may need it yourself.', pick: (s2) => { s2.health += 5; return out([say('You drive on. The child\'s crying follows you a long way down the trail.')]); } },
        ],
      };
    },
  },

  // ---------- Kindness repaid ----------
  {
    id: 'goodwill',
    w: (s) => ((s.flags.goodwill || 0) > 0 ? 0.8 : 0),
    run(s, rng, msgs) {
      s.flags.goodwill--;
      const r = rng();
      if (r < 0.4) { s.quinine += 2; msgs.push(say('A doctor riding the trail has heard of your kindness to a sick family. He gives you 2 bottles of quinine.', 'c10', 'good')); }
      else if (r < 0.7) { const k = pick(rng, PARTS); s[k]++; msgs.push(say(`The family you helped catches up with you, and the father gives you a spare wagon ${k} he had been carrying.`, 'c10', 'good')); }
      else { const f = rint(rng, 30, 60); s.food += f; msgs.push(say(`Settlers who heard of your kindness invite you to supper and send you off with ${f} pounds of food.`, 'c10', 'good')); }
    },
  },

  // ---------- Peddler's one-time deal ----------
  {
    id: 'deal',
    w: () => 0.6,
    run(s, rng, msgs, res) {
      const part = pick(rng, PARTS);
      const offers = [
        { who: 'A lead miner heading home to Galena', what: 'a yoke of oxen', key: 'oxen', qty: 2, cost: { money: 28 } },
        { who: 'A Yankee peddler with a tin-covered cart', what: '2 bottles of quinine', key: 'quinine', qty: 2, cost: { money: 3 } },
        { who: 'A miller hauling a wagonload of flour', what: '100 pounds of flour', key: 'food', qty: 100, cost: { money: 6 } },
        { who: 'A wheelwright', what: `a spare wagon ${part}`, key: part, qty: 1, cost: { money: 4 } },
        { who: `A ${regionPeople(s)} hunter`, what: '60 pounds of venison', key: 'food', qty: 60, cost: { clothing: 1 } },
        { who: 'A Yankee peddler', what: 'powder and lead for 40 shots', key: 'shots', qty: 40, cost: { money: 3 } },
      ];
      const o = pick(rng, offers);
      const costTxt = o.cost.money ? money(o.cost.money) : plural(o.cost.clothing, 'set') + ' of clothing';
      const can = o.cost.money ? s.money >= o.cost.money : s.clothing >= o.cost.clothing;
      res.choice = {
        text: `${o.who} offers you ${o.what} for ${costTxt}. "Won't find a better price this side of Chicago."`,
        options: [
          {
            label: `Accept the deal (${costTxt})`,
            disabled: !can,
            pick(s2) {
              if (o.cost.money) s2.money -= o.cost.money; else s2.clothing -= o.cost.clothing;
              s2[o.key] += o.qty;
              return out([say(`You now have ${o.key === 'food' ? Math.floor(s2.food) + ' pounds of food' : o.key === 'oxen' ? plural(s2.oxen, 'ox', 'oxen') : o.key === 'shots' ? s2.shots + ' shots' : o.key === 'quinine' ? plural(s2.quinine, 'bottle') + ' of quinine' : plural(s2[o.key], 'spare ' + o.key)}.`, 'c10', 'good')]);
            },
          },
          { label: 'No, thank you', pick: () => out([say('You wish each other good luck on the road.')]) },
        ],
      };
    },
  },

  // ---------- History: the claim club ----------
  {
    id: 'claimclub',
    w: (s) => (!s.flags.claimClubAsked && s.miles >= 30 ? 0.9 : 0),
    run(s, rng, msgs, res) {
      s.flags.claimClubAsked = true;
      res.choice = {
        text: 'Settlers along the trail have formed a "claim club." Members swear to stand together at the government land auction so no speculator can bid up the price of a settler\'s claim. Dues are $3.',
        options: [
          { label: 'Join the claim club ($3)', disabled: s.money < 3, pick: (s2) => { s2.money -= 3; s2.flags.claimClub = true; return out([say('You sign the club\'s book and shake hands all around. "See you at the land office, neighbor!"', 'c10', 'good')]); } },
          { label: 'Decline. You\'ll take your chances.', pick: () => out([say('The club secretary shrugs. "Hope no speculator wants your quarter section."')]) },
        ],
      };
    },
  },

  // ---------- History: Panic of 1837, hard money ----------
  {
    id: 'hardmoney',
    w: (s) => {
      const d = dateOf(s);
      const early = d.getUTCMonth() < 4 || (d.getUTCMonth() === 4 && d.getUTCDate() < 20);
      return s.flags.beforePanic && early && !s.flags.notesOffer && s.money >= 100 ? 1.4 : 0;
    },
    run(s, rng, msgs, res) {
      s.flags.notesOffer = true;
      const fee = Math.round(s.money * 0.1 * 100) / 100;
      res.choice = {
        text: `A banker's agent offers to exchange your paper bank notes for gold and silver coin, for a 10% fee (${money(fee)}). "Paper is only as good as the bank behind it, friend. Hard money never goes out of style."`,
        options: [
          { label: `Exchange your notes for coin (lose ${money(fee)})`, pick: (s2) => { s2.money = Math.round((s2.money - fee) * 100) / 100; s2.flags.hardMoney = true; return out([say('You sew the coins into the lining of your coat.')]); } },
          { label: 'Keep your bank notes', pick: () => out([say('"Suit yourself," says the agent. "Folks back East are getting nervous, is all."')]) },
        ],
      };
    },
  },

  // ---------- History: work in the lead diggings ----------
  {
    id: 'leadmine',
    w: (s) => (s.branch === 'west' && s.miles >= 175 && !s.flags.leadmine ? 1.5 : 0),
    run(s, rng, msgs, res) {
      s.flags.leadmine = true;
      res.choice = {
        text: 'A mine owner at the lead diggings needs hands to haul ore and wash "mineral." He offers $5 a day, cash in hand, for three days\' work.',
        options: [
          {
            label: 'Work in the diggings for 3 days',
            pick(s2, r2) {
              s2.money += 15;
              const m = [say('You haul buckets of galena from the shafts until your backs ache. You earn $15.', 'c10', 'good')];
              if (r2() < 0.15) { const well = alive(s2).filter((p) => !p.ill); if (well.length) makeIll(s2, pick(r2, well), 'brokenarm', r2, m); }
              return out(m, { lostDays: 3 });
            },
          },
          { label: 'Decline and keep moving', pick: () => out([say('"Suit yourself. Plenty of Cornishmen want the work."')]) },
        ],
      };
    },
  },

  // ---------- History: maple sugar camp ----------
  {
    id: 'maplesugar',
    w: (s, c) => ((c.month === 2 || c.month === 3) && (c.terrain === 'forest' || c.terrain === 'openings') && !s.flags.maplesugar ? 1.4 : 0),
    run(s, rng, msgs, res) {
      s.flags.maplesugar = true;
      res.choice = {
        text: `Smoke drifts from a ${regionPeople(s)} sugarbush. Families are collecting maple sap in birch-bark buckets and boiling it down in great kettles. They offer to trade maple sugar.`,
        options: [
          { label: 'Trade a set of clothing for 40 lb of sugar', disabled: s.clothing < 1, pick: (s2) => { s2.clothing--; s2.food += 40; return out([say('The maple sugar is rich and sweet. It will keep for months.', 'c10', 'good')]); } },
          { label: 'Trade 10 shots of powder for 25 lb of sugar', disabled: s.shots < 10, pick: (s2) => { s2.shots -= 10; s2.food += 25; return out([say('You trade powder and lead for cakes of maple sugar.', 'c10', 'good')]); } },
          { label: 'Thank them and move on', pick: () => out([say('You wave to the sugar makers as you pass.')]) },
        ],
      };
    },
  },

  // ---------- History: circuit rider camp meeting ----------
  {
    id: 'campmeeting',
    w: (s, c) => (c.month >= 4 && c.month <= 8 && !s.flags.campmeeting ? 0.6 : 0),
    run(s, rng, msgs, res) {
      s.flags.campmeeting = true;
      res.choice = {
        text: 'A Methodist circuit rider is holding a camp meeting in an oak grove. Settlers have come from twenty miles around to sing, pray, and trade news.',
        options: [
          { label: 'Stop for the meeting (rest a day)', pick: () => out([say('The singing carries late into the night. Your party is refreshed.', 'c10', 'good')], { restDays: 1, health: -15 }) },
          { label: 'Keep moving', pick: () => out([say('You hear hymns drifting through the trees as you drive on.')]) },
        ],
      };
    },
  },

  // ---------- Fellow emigrants in trouble ----------
  {
    id: 'emigrants',
    w: () => 0.5,
    run(s, rng, msgs, res) {
      res.choice = {
        text: 'A family\'s wagon lies tipped in a ditch beside the trail, one wheel smashed. The father asks if you can spare a day to help.',
        options: [
          {
            label: 'Spend a day helping them',
            pick(s2, r2) {
              s2.flags.goodwill = (s2.flags.goodwill || 0) + 1;
              const r = r2();
              const m = [say('Together you right the wagon and patch the wheel.')];
              if (r < 0.4) { const f = rint(r2, 30, 50); s2.food += f; m.push(say(`They share ${f} pounds of food with you.`, 'c10', 'good')); }
              else if (r < 0.7) { const k = pick(r2, PARTS); s2[k]++; m.push(say(`They give you a spare wagon ${k} in thanks.`, 'c10', 'good')); }
              else if (r < 0.85) { s2.quinine++; m.push(say('They give you a bottle of quinine in thanks.', 'c10', 'good')); }
              else { s2.health = Math.max(0, s2.health - 10); m.push(say('They have little to give, but their thanks lift your spirits.')); }
              return out(m, { lostDays: 1 });
            },
          },
          {
            label: 'Give them your spare wheel',
            disabled: s.wheel < 1,
            pick(s2) {
              s2.wheel--;
              s2.flags.goodwill = (s2.flags.goodwill || 0) + 2;
              s2.food += 30;
              s2.health = Math.max(0, s2.health - 10);
              return out([say('With your wheel they are rolling again within the hour. They press 30 pounds of food on you.', 'c10', 'good')]);
            },
          },
          { label: 'Wish them luck and drive on', pick: () => out([say('You leave them by the roadside.')]) },
        ],
      };
    },
  },

  // ---------- History: schooner up the lake ----------
  {
    id: 'schooner',
    w: (s) => {
      const nx = route(s)[s.next];
      return s.branch === 'north' && nx && nx.id === 'sheboygan' && s.money >= 20 && !s.flags.schooner ? 2 : 0;
    },
    run(s, rng, msgs, res) {
      s.flags.schooner = true;
      res.choice = {
        text: 'At a lakeshore landing, a schooner captain offers to carry your party, wagon, and oxen up the lake to Manitowoc for $20. "Two days with a fair wind," he says. "That road through the woods will take you a week, and there\'s the Sheboygan River to ford besides."',
        options: [
          {
            label: 'Sail to Manitowoc ($20)',
            pick(s2, r2) {
              s2.money -= 20;
              const r = route(s2);
              const idx = r.findIndex((n) => n.id === 'manitowoc');
              s2.miles = r[idx].mile;
              s2.next = idx;
              const m = [say('The schooner\'s sails fill and the shore slides past. The oxen don\'t care for it at all.')];
              if (r2() < 0.15) {
                m.push(say('A squall blows up on the lake! Waves break over the deck and cargo goes overboard.', 'c12', 'bad'));
                loseSupplies(s2, r2, 0.2, m);
              } else m.push(say('Fair winds the whole way. You land at Manitowoc Rapids.', 'c10', 'good'));
              return out(m, { lostDays: 2, arrived: idx });
            },
          },
          { label: 'Stay on the land trail', pick: () => out([say('The captain shrugs and goes back to loading barrels of whitefish.')]) },
        ],
      };
    },
  },

  // ---------- Paper towns ----------
  {
    id: 'papertown',
    w: (s) => (s.money >= 40 && !s.flags.papertown ? 0.5 : 0),
    run(s, rng, msgs, res) {
      s.flags.papertown = true;
      res.choice = {
        text: 'A smooth-talking gentleman in a beaver hat offers to sell you a lot in "the City of New Boston" for $30. He unrolls a handsome printed map showing streets, a courthouse, and a steamboat landing.',
        options: [
          {
            label: 'Buy a town lot ($30)',
            pick(s2, r2) {
              s2.money -= 30;
              if (r2() < 0.2) { s2.money += 75; return out([say('Lucky! A few days later another traveler buys the lot from you for $75. You never do find New Boston.', 'c10', 'good')]); }
              return out([say('You later learn that New Boston is a cattail swamp. It exists only on paper, like dozens of "paper towns" sold to hopeful buyers in 1836 and 1837.', 'c12', 'bad')]);
            },
          },
          { label: 'Keep your money in your pocket', pick: () => out([say('The gentleman tips his hat and rides on.')]) },
        ],
      };
    },
  },
];

// Run the chosen option. If it leads to a mini-game, `runGame(game)` is
// awaited for the result (the UI plays it; tests resolve it by chance).
export async function resolveOption(s, option, rng, runGame) {
  let o = option.pick(s, rng);
  if (o.game) {
    const result = await runGame(o.game);
    const o2 = o.game.finish(s, result, rng);
    o = {
      msgs: o.msgs.concat(o2.msgs), lostDays: (o.lostDays || 0) + (o2.lostDays || 0),
      restDays: (o.restDays || 0) + (o2.restDays || 0), arrived: o2.arrived ?? o.arrived, health: (o.health || 0) + (o2.health || 0),
    };
  }
  if (o.health) s.health = Math.max(0, s.health + o.health);
  return o;
}
