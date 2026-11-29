import * as ui from '../ui.js';
import * as audio from '../audio.js';
import { LEARN } from '../game/data.js';
import { load, topTen, resetTop } from '../game/state.js';
import { drawTitle } from '../gfx/scenes.js';
import { actionOn, setActionOn } from './minigames.js';

function titleArt() {
  ui.setMode('split');
  ui.hud(`<div class="hud-big" style="top:8%">THE WISCONSIN TRAIL</div>
<div class="hud-center c15" style="top:40%;font-size:4.2cqw">~ Wisconsin Territory, 1837 ~</div>`);
  ui.animate((dt, t) => drawTitle(ui.g, t));
}

export async function titleScreen() {
  let first = true;
  for (;;) {
    titleArt();
    ui.clear();
    if (first) { audio.playTune(audio.TITLE_TUNE, 200); first = false; }
    const saved = load();
    const opts = [];
    if (saved) opts.push({ label: 'Continue your journey', value: 'continue' });
    opts.push({ label: 'Travel the trail', value: 'new' });
    opts.push({ label: 'Learn about the trail', value: 'learn' });
    opts.push({ label: 'See the Badger Ten', value: 'top' });
    opts.push({ label: `Turn sound ${audio.isMuted() ? 'on' : 'off'}`, value: 'sound' });
    opts.push({ label: `Turn action games ${actionOn() ? 'off' : 'on'} <span class="dim">(crossings, mud, repairs)</span>`, value: 'action' });
    ui.line('You may:');
    const v = await ui.menu(opts);
    if (v === 'sound') { audio.setMuted(!audio.isMuted()); if (!audio.isMuted()) audio.sfx.good(); continue; }
    if (v === 'action') { setActionOn(!actionOn()); continue; }
    if (v === 'learn') { await learn(); continue; }
    if (v === 'top') { await showTop(); continue; }
    ui.stopAnim();
    ui.hud('');
    audio.stopMusic();
    return v === 'continue' ? { resume: saved } : { resume: null };
  }
}

async function learn() {
  ui.stopAnim();
  ui.hud('');
  for (let i = 0; i < LEARN.length; i++) {
    ui.setMode('text');
    ui.clear();
    ui.line(LEARN[i].title, 'bar');
    ui.block(ui.esc(LEARN[i].body));
    ui.line('');
    ui.line(`<span class="dim">Page ${i + 1} of ${LEARN.length}</span>`, 'right');
    await ui.pause();
  }
}

export async function showTop({ highlight } = {}) {
  ui.stopAnim();
  ui.hud('');
  ui.setMode('text');
  ui.clear();
  ui.line('The Badger Ten', 'bar');
  const t = topTen();
  ui.block(`<div class="grid3"><span class="c14">Name</span><span class="c14 right">Points</span><span class="c14">Rating</span>${t.map((r) => {
    const cls = highlight && r.name === highlight.name && r.score === highlight.score ? 'c14' : 'c15';
    return `<span class="${cls}">${ui.esc(r.name)}</span><span class="${cls} right">${r.score}</span><span class="c7">${r.rating}</span>`;
  }).join('')}</div>`);
  ui.line('');
  ui.line('<span class="dim">Ratings: Greenhorn, Adventurer, Trail Guide (6000+)</span>');
  if (!highlight) {
    const v = await ui.menu(['Return to the main menu', 'Erase the current Badger Ten']);
    if (v === 1) {
      ui.clear();
      if (await ui.yesNo('Erase the list and restore the original names?')) resetTop();
    }
  } else await ui.pause();
}
