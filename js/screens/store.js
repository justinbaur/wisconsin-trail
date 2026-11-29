import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { GOODS } from '../game/data.js';
import { dateOf, fmtDate, money } from '../game/state.js';
import { storePrice } from '../game/sim.js';

const STORE_NAMES = {
  chicago: "Whitcomb's Lake Street Mercantile",
  southport: 'Southport General Store',
  milwaukee: 'Juneautown Dry Goods & Provisions',
  madison: 'Four Lakes Store',
  bluemounds: "Brigham's Trading Post",
  manitowoc: 'Manitowoc Rapids Trading Post',
};
const MAX = { oxen: 9, food: 2000, clothing: 99, shots: 99, wheel: 3, axle: 3, tongue: 3, quinine: 20 };

function owned(s, g) {
  if (g.id === 'oxen') return `${s.oxen} oxen`;
  if (g.id === 'shots') return `${s.shots} shots`;
  return `${Math.floor(s[g.id])}`;
}

export async function storeScreen(s, node) {
  for (;;) {
    ui.setMode('text');
    ui.clear();
    ui.line(ui.esc(STORE_NAMES[node.id] || `${node.name} Store`), 'bar');
    ui.line(`${ui.esc(node.name)}, ${fmtDate(dateOf(s))}`, 'center c7');
    ui.line('');
    const opts = GOODS.map((g) => {
      const p = storePrice(g, node);
      const priceTxt = g.id === 'food' ? `${(p * 100).toFixed(0)}¢ per pound` : `${money(p)} per ${g.unit}`;
      return { label: `${g.name.padEnd(19, ' ')} <span class="c14">${priceTxt}</span> <span class="dim">(have ${owned(s, g)})</span>`, value: g.id };
    });
    opts.push({ label: 'Leave the store', value: 'leave' });
    ui.line(`You have <span class="c15">${money(s.money)}</span> to spend.`);
    const v = await ui.menu(opts, { prompt: 'Which item would you like to buy?', escValue: 'leave' });
    if (v === 'leave') return;
    const g = GOODS.find((x) => x.id === v);
    const price = storePrice(g, node);
    const afford = Math.floor((s.money + 1e-9) / price);
    const curUnits = g.id === 'oxen' ? Math.floor(s.oxen / 2) : g.id === 'shots' ? Math.floor(s.shots / 20) : s[g.id];
    const max = Math.max(0, Math.min(afford, MAX[g.id] - (g.id === 'food' ? 0 : curUnits)));
    ui.clear();
    ui.line(ui.esc(g.name), 'bar');
    if (g.note) ui.line(ui.esc(g.note));
    ui.line('');
    if (max <= 0) {
      ui.line(afford <= 0 ? 'You cannot afford any.' : 'Your wagon cannot carry any more of that.');
      await ui.pause();
      continue;
    }
    const unitName = g.id === 'food' ? 'pounds' : g.unit === 'box' ? 'boxes' : g.unit + 's';
    const n = await ui.number(`How many ${unitName}? (0-${max})`, 0, max);
    if (n > 0) {
      const cost = Math.round(n * price * 100) / 100;
      s.money = Math.round((s.money - cost) * 100) / 100;
      s[g.id] += n * g.per;
      audio.sfx.good();
      ui.line(`<span class="c10">Bought for ${money(cost)}.</span>`);
      await ui.wait(400);
    }
  }
}

export async function chicagoAdvice(s) {
  ui.setMode('text');
  ui.clear();
  ui.line(STORE_NAMES.chicago, 'bar');
  ui.block(`Hello, I'm Ezra Whitcomb. So you're going to the Territory! You've picked a good year for it. Everyone else is going too.

I can fix you up with what you need:
 - <span class="c15">two or three yoke of oxen</span> to pull your wagon
 - <span class="c15">400 pounds of food</span> or so, for five people
 - <span class="c15">two sets of clothing</span> for each person, since the lake wind is cold
 - <span class="c15">powder and shot</span> for hunting along the way
 - <span class="c15">spare wheels, axles, and tongues</span>. Those roads are murder on a wagon.
 - <span class="c15">quinine</span>, if you value your health in the marsh country

Remember, prices go up the farther you get from Chicago.`);
  await ui.pause();
}
