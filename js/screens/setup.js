import * as ui from '../ui.js';
import { PROFESSIONS, START_MONTHS, DEFAULT_NAMES, YEAR } from '../game/data.js';
import { newState, money } from '../game/state.js';
import { storeScreen, chicagoAdvice } from './store.js';
import { COMMON } from '../game/data.js';

const { esc } = ui;

async function chooseProfession() {
  for (;;) {
    ui.setMode('text');
    ui.clear();
    ui.line('Many kinds of people made the trip to Wisconsin Territory.', '');
    ui.line('');
    ui.line('You may:');
    const opts = PROFESSIONS.map((p) => `Be a ${p.title.toLowerCase().replace('boston', 'Boston').replace('ohio', 'Ohio').replace('vermont', 'Vermont')}`);
    opts.push('Find out the differences between these choices');
    const v = await ui.menu(opts);
    if (v < 3) return PROFESSIONS[v].id;
    ui.clear();
    ui.line('The Differences', 'bar');
    for (const p of PROFESSIONS) {
      ui.line(`<span class="c15">${esc(p.title)}</span>: starts with <span class="c14">${money(p.money)}</span>.`);
      ui.line(`  ${esc(p.perk)}`);
    }
    ui.line('');
    ui.block('Traveling as a farmer is the hardest, but it earns the most points. A farmer\'s final score is tripled and a blacksmith\'s is doubled.');
    await ui.pause();
  }
}

async function chooseNames() {
  for (;;) {
    ui.setMode('text');
    ui.clear();
    const pool = DEFAULT_NAMES.slice().sort(() => Math.random() - 0.5);
    let leader = await ui.prompt('What is the first name of the wagon leader?', { max: 12 });
    if (!leader) leader = pool.pop();
    ui.line(`<span class="c15">${esc(leader)}</span>`);
    ui.line('');
    ui.line('What are the first names of the four other members of your party? (Leave blank for a suggestion.)');
    const names = [leader];
    for (let i = 2; i <= 5; i++) {
      let n = await ui.prompt(`${i}.`, { max: 12 });
      if (!n) { n = pool.pop(); while (names.includes(n)) n = pool.pop(); }
      names.push(n);
      const last = document.querySelector('#text .prompt:last-child input');
      if (last) last.value = n;
    }
    ui.line('');
    if (await ui.yesNo('Are these names correct?')) return names;
  }
}

async function chooseMonth() {
  for (;;) {
    ui.setMode('text');
    ui.clear();
    ui.block(`It is ${YEAR}. You are in Chicago, Illinois. Your party has a wagon and a dream: 160 acres of black Wisconsin soil to call your own.

You must decide which month to leave Chicago.`);
    ui.line('');
    const opts = START_MONTHS.map((m) => m.label);
    opts.push('Ask for advice');
    const v = await ui.menu(opts);
    if (v < START_MONTHS.length) return START_MONTHS[v].m;
    ui.clear();
    ui.line('Advice', 'bar');
    ui.block(`You attend a meeting of emigrants at the Lake House hotel. An old trader stands to speak:

"Leave in March and you'll fight late snow, frozen rivers, and mud to your axles, though you'll have the best pick of land. Leave in May and the prairies are green and dry. Leave in July and you'll be crossing the marshes in ague season, and the fever will follow you all the way."

Whatever you choose, the trip will take a month or more.`);
    for (const m of START_MONTHS) ui.line(`<span class="c15">${m.label}</span>: ${esc(m.note)}`);
    await ui.pause();
  }
}

export async function setupGame() {
  const profession = await chooseProfession();
  const names = await chooseNames();
  const startMonth = await chooseMonth();
  const s = newState({ profession, names, startMonth });
  ui.setMode('text');
  ui.clear();
  ui.block(`Before leaving Chicago you should buy oxen, food, clothing, and other supplies.

You have <span class="c15">${money(s.money)}</span> in cash, but you don't have to spend it all now. You can buy more supplies along the way, but prices rise the farther you go.

<span class="c14">Whatever is left when you reach the land office will buy your land, at $1.25 an acre.</span>`);
  await ui.pause();
  await chicagoAdvice(s);
  await storeScreen(s, COMMON[0]);
  return s;
}
