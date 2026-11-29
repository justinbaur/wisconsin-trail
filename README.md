# The Wisconsin Trail

An old-school wagon trail game in the spirit of the 1980s classroom classics, set in **1837 Wisconsin Territory**. Lead a party of five from Chicago to a government land office and claim your farm.

It is built for GitHub Pages: plain HTML, CSS, and JavaScript modules, with no build step, no dependencies, and no image files. Every scene is drawn in code using the 16-color EGA palette.

## Playing

- **Route:** Chicago → Little Fort → Southport → Milwaukee. At Milwaukee the trail forks: **west** across the Fox and Rock rivers to Madison, Blue Mounds, and the **Mineral Point** land office, or **north** along the lakeshore through Sheboygan and Manitowoc to the **Green Bay** land office.
- **Professions:** land speculator from Boston ($800, score ×1, but exposed to the Panic of 1837), blacksmith from Ohio ($400, ×2, repairs wagons), or farmer from Vermont ($250, ×3, hardier oxen).
- **Mini-games:** hunting with a muzzle-loading rifle (slow reloads, swaying sights, and trees, brush, rocks and logs that block your shots) for deer, turkey, elk, black bear, passenger pigeons…; fishing (walleye, pike, muskie, sturgeon…) and ice fishing in winter.
- **Skill games:**
  - *Steering:* ford a river by following the shallow gravel bar against the current, float the wagon past drifting snags, pick a path across thin ice, or race a prairie fire to the creek.
  - *Timing:* heave the wagon out of a mud slough, lash a broken axle back together (easier for the blacksmith), or light a backfire when the wind dies down.
  - You can turn action games off on the title screen; the outcome is then decided by chance.
- **Rivers:** ford, caulk and float, take a ferry, hire a Native or settler guide, wait, or cross on the ice when the river is frozen.
- **Choices on the trail**, many drawn from 1837 Wisconsin history:
  - Join a settlers' *claim club* so speculators can't outbid you at the land auction.
  - Swap paper bank notes for hard coin before the Panic of 1837.
  - Work three days hauling ore in the lead diggings.
  - Trade at a Menominee or Ho-Chunk maple sugar camp.
  - Stop for a circuit rider's camp meeting.
  - Sail a schooner up Lake Michigan to skip the Sheboygan woods.
  - Give quinine to a family with a sick child (kindness may be repaid down the trail).
  - Help stranded emigrants, trust a stranger's shortcut, or take a peddler's deal.
- **Trading** happens anywhere, and **stores** are in the towns. Prices rise the farther you go from Chicago.
- **Hazards** include ague, cholera, dysentery, lung fever, massasauga rattlesnakes, prairie fires, blizzards, mud, broken axles, and smooth-talking sellers of "paper town" lots.
- **Ending:** at the land auction, settlers outside a claim club may be outbid and pay more than $1.25 an acre.
- **Ending:** buy land at $1.25 an acre. Your score counts survivors, supplies, cash, and acres, and the best scores go on the **Badger Ten**.

Controls: number keys or a click/tap for menus, SPACE/ENTER or a tap to continue. Hunting uses the mouse or arrow keys plus click/SPACE. Fishing works by tapping or pressing SPACE to cast and strike, then holding to reel.

Progress saves automatically in your browser (localStorage). If your party leader dies, the grave and epitaph stay on the trail for later games played in the same browser.

## Running locally

ES modules need an HTTP server (opening `index.html` directly from disk won't work):

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Add `?fast` to the URL to speed up travel days while testing.

## Tests

The simulation (`js/game/`) has no DOM dependencies. A Node test plays thousands of automated games to check that the game stays stable and the difficulty stays balanced:

```bash
npm test
```

## Deploying to GitHub Pages

The workflow in `.github/workflows/pages.yml` runs the tests and deploys the site on every push to `main`. One-time setup: in the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.

## Project layout

```
index.html            page shell
css/style.css         EGA palette, DOS-style text console, layout
fonts/                VT323 (SIL Open Font License)
js/main.js            boot and title → setup → journey loop
js/ui.js              promise-based text console: menus, prompts, pauses
js/audio.js           PC-speaker-style square-wave sound and tunes
js/gfx/ega.js         crisp pixel primitives (rects, dithers, scanline fills)
js/gfx/sprites.js     wagon, oxen, people, trees, buildings, animals, fish
js/gfx/scenes.js      travel parallax, landmarks, rivers, title, map
js/game/data.js       route, professions, goods, historical text
js/game/state.js      game state, dates, saves, Badger Ten
js/game/sim.js        weather, travel, health, illness, events, rivers, scoring
js/game/choices.js    interactive trail events (choices and history)
js/screens/minigames.js  steering and timing skill games
js/screens/*.js       title, setup, store, travel, hunt, fish, ending
tests/sim.test.mjs    headless balance and stability test
```

## A note on history

The game tries to reflect the real Wisconsin of 1837. That includes the new territorial capital at Madison, the lead miners nicknamed "Badgers," the Panic of 1837, and the paper-town speculation of the time. It also includes the Ho-Chunk, Menominee, Potawatomi, and Ojibwe nations, whose lands were being taken through treaties during these same years. Characters you talk to are fictional, but many of the places and events they mention are real.

Font: [VT323](https://fonts.google.com/specimen/VT323) by Peter Hull, SIL Open Font License (see `fonts/OFL.txt`).
