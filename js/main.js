import * as ui from './ui.js';
import { titleScreen } from './screens/title.js';
import { setupGame } from './screens/setup.js';
import { journey } from './screens/travel.js';

async function main() {
  // Wait for the bitmap-style font so the first screen doesn't reflow.
  try { await document.fonts.load('16px VT323'); } catch { /* ignore */ }
  for (;;) {
    try {
      const { resume } = await titleScreen();
      const s = resume || (await setupGame());
      await journey(s);
    } catch (err) {
      console.error(err);
      ui.stopAnim();
      ui.hud('');
      ui.setMode('text');
      ui.clear();
      ui.line('<span class="c12">Something went wrong on the trail.</span>');
      ui.line(ui.esc(String(err && err.stack || err)), 'dim');
      await ui.pause();
    }
  }
}

main();
