import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { rating } from '../game/data.js';
import {
  dateOf, fmtDate, alive, money, clearSave, qualifies, addTop, addTombstone, healthLabel,
} from '../game/state.js';
import { scoreFor } from '../game/sim.js';
import { drawLandmark, drawGraveScene } from '../gfx/scenes.js';
import { showTop } from './title.js';

const { esc } = ui;
const ACRE = 1.25;

export async function finishScreen(s, node) {
  ui.setMode('split');
  drawLandmark(ui.g, node, s);
  ui.clear();
  audio.playTune(audio.VICTORY, 200);
  ui.line('Congratulations!', 'title');
  ui.block(`You have reached the land office at <span class="c15">${esc(node.landOffice)}</span> on ${fmtDate(dateOf(s))}, after ${s.day} days on the trail.

${alive(s).length === 5 ? 'Your whole party made it safely.' : `${alive(s).length} of your party of five made it.`} Your party's health is ${healthLabel(s.health)}.`);
  await ui.pause();

  // buy land
  let acres = 0;
  ui.setMode('split');
  drawLandmark(ui.g, node, s);
  ui.clear();
  ui.line(`United States Land Office, ${esc(node.landOffice)}`, 'bar');
  ui.line(`The register tells you that government land sells for <span class="c15">$1.25 an acre</span>, cash only. You have <span class="c15">${money(s.money)}</span>.`);
  const choices = [40, 80, 160, 320, 640].filter((a) => a * ACRE <= s.money + 1e-9);
  if (choices.length) {
    const opts = choices.map((a) => ({ label: `Claim ${a} acres (${money(a * ACRE)})${a === 160 ? ', a quarter section' : a === 40 ? ', a quarter-quarter' : a === 640 ? ', a whole section' : ''}`, value: a }));
    opts.push({ label: 'Claim no land and keep the money', value: 0 });
    acres = await ui.menu(opts, { prompt: 'How much land will you claim?' });
  } else {
    ui.line('');
    ui.line('<span class="c12">You cannot afford even forty acres.</span> You will have to work as a hired hand and save your wages for land of your own.');
    await ui.pause();
  }
  // The public land auction: claim club members are protected from speculators.
  let price = ACRE;
  if (acres > 0) {
    ui.clear();
    ui.line('The Land Auction', 'bar');
    if (s.flags.claimClub) {
      ui.block('A speculator in a fine coat looks over your tract, but the men of your claim club crowd around the auctioneer, arms folded. Nobody dares bid against a club member. You get your land at $1.25 an acre.');
    } else if (Math.random() < 0.45) {
      price = Math.round((1.5 + Math.random() * 0.5) * 100) / 100;
      ui.block(`A speculator bids against you for your tract! The price climbs to <span class="c12">${money(price)} an acre</span> before he gives up. (A claim club would have protected you.)`);
      const afford = Math.floor(s.money / price / 40) * 40;
      if (afford < acres) {
        acres = afford;
        ui.line('');
        ui.line(acres > 0 ? `At that price you can only afford ${acres} acres.` : '<span class="c12">At that price you cannot afford any land at all.</span>');
      }
    } else {
      ui.block('Nobody bids against you. You get your land at $1.25 an acre.');
    }
    await ui.pause();
  }
  s.money = Math.round((s.money - acres * price) * 100) / 100;

  ui.setMode('text');
  ui.clear();
  ui.line('Your New Home', 'bar');
  const lead = node.landOffice === 'Mineral Point'
    ? 'the rolling, oak-dotted hills of the lead region, where the miners will pay good prices for every bushel you can grow'
    : 'the forests near Green Bay, where you will clear the maple and pine one tree at a time';
  if (acres >= 320) ui.block(`You claim ${acres} acres in ${lead}. It is a great estate, and in a few years you may be one of the leading families in the Territory.`);
  else if (acres >= 80) ui.block(`You claim ${acres} acres in ${lead}. With hard work your family will have a fine farm before Wisconsin becomes a state.`);
  else if (acres > 0) ui.block(`You claim ${acres} acres in ${lead}. It is a small start, but it is your own.`);
  else ui.block('You keep your money and look around for opportunities in town.');
  ui.line('');
  ui.block('<span class="dim">Wisconsin became the 30th state on May 29, 1848. By then more than 200,000 people lived there.</span>');
  await ui.pause();

  const sc = scoreFor(s, acres);
  ui.clear();
  ui.line('Final Points', 'bar');
  ui.block(`<div class="grid3">${sc.rows.map(([k, n, p]) => `<span>${esc(k)}</span><span class="right c15">${n}</span><span class="right c14">${p}</span>`).join('')}</div>`);
  ui.line('');
  ui.line(`Subtotal <span class="c15">${sc.sub}</span> x ${sc.mult} for traveling as a ${s.profession === 'speculator' ? 'land speculator' : s.profession}`, 'right');
  ui.line(`<span class="c14">Total score: ${sc.total}</span>   Rating: <span class="c15">${rating(sc.total)}</span>`, 'right');
  await ui.pause();

  clearSave();
  if (qualifies(sc.total)) {
    ui.clear();
    ui.line('The Badger Ten', 'bar');
    ui.line('Congratulations! Your score earns a place on the Badger Ten.');
    let name = await ui.prompt('Enter your name:', { max: 18, def: s.party[0].name });
    if (!name) name = s.party[0].name;
    addTop(name, sc.total);
    await showTop({ highlight: { name, score: sc.total } });
  }
}

export async function gameOverScreen(s) {
  const lead = s.party[0];
  const death = s.deaths.find((d) => d.name === lead.name) || { cause: 'hardship' };
  ui.setMode('split');
  drawGraveScene(ui.g, s);
  ui.clear();
  audio.play(audio.DIRGE, 80);
  ui.line(`${esc(lead.name)} has died of ${esc(death.cause)}.`, 'title');
  ui.line('With its leader gone, the party turns back. The journey to Wisconsin is over.', 'center');
  ui.line('');
  ui.line(`Here lies <span class="c15">${esc(lead.name)}</span>, ${fmtDate(dateOf(s))}, ${s.miles} miles from Chicago.`, 'center');
  ui.line('');
  const ep = await ui.prompt('Write an epitaph:', { max: 40 });
  addTombstone({ mile: s.miles, branch: s.branch, name: lead.name, epitaph: ep, date: fmtDate(dateOf(s)) });
  clearSave();
  ui.line('');
  ui.line('<span class="dim">Other travelers in this browser will pass this grave.</span>', 'center');
  await ui.pause();
}
