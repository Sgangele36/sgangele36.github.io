# sahilgangele.me

Sahil's personal site: one page, one 3D meadow, no build step. GitHub Pages serves the `main` branch as it is, so whatever is merged into `main` is live a minute or two later. Keep `CNAME` and `.nojekyll`; without `CNAME` the domain disconnects.

## How the page is built

| File | What it does |
|---|---|
| `index.html` | The words, the links for search and previews, and the settings of the scene (where the rock, the flowers and the hill stand) |
| `site.css` | Type, cards, labels, and the layout for each screen shape |
| `kit.js` | The frame loop, the pointer, and the sharpness that drops only when a phone truly can't keep up |
| `field.js` | Sky, land, grass, wind, the three times of day, and the flowers' cards. `COMPANIES` holds their names and links |
| `flowers.js`, `field-flowers.js`, `sway.js` | The three company flowers and how they bend |
| `trees.js`, `valley.js` | The trees, and where they stand |
| `things.js` | The rock with the sketchbook, letter and satchel. `LINKS` holds their addresses |
| `share.jpg`, `apple-touch-icon.png` | The link preview picture and the home screen icon, made by `tools/share/make.cjs` |
| `tests/` | The checks below. The page never loads them |

The visitor's clock picks the light: morning from 5 am, evening from 4 pm, night from 8 pm. Add `#morning`, `#evening` or `#night` to the address to see one.

## When the scene changes, remake the preview picture and icon

If the scene, the flowers, the light or the name changes, run `node tools/share/make.cjs`, look at both pictures, and commit them with the change. Messages and other apps may keep showing the old picture for links already sent. The checks fail until this is done.

## Checks

Every pull request is compared with the live page on GitHub's machines:

- **Pictures** (`look.js`): morning, evening and night on a laptop and on a phone held both ways, every card and label open, loading step by step, turning the phone, and resizing the window.
- **Behavior** (`behavior.spec.js`): the time of day, hover, taps, double taps, the keyboard, where every link goes, nine screen sizes, reduced motion, no 3D graphics, the full-screen view on an iPhone, and sharpness.
- **Loading and turning** (`motion.spec.js`): loading never pops, and the scene is there in the first picture after every turn or resize.
- **Weight** (`weight.js`): shapes, drawing commands, pixels, drawing time, grass time and download size.

There are no stored pictures. The live page and the changed page are photographed on the same machine, with the clock, the wind and chance frozen from outside the page, so an unchanged page matches exactly.

**When a check stops a change**

- Broken behavior has to be fixed. If the new behavior is intended, change the check in the same pull request.
- Changed pictures or a heavier page wait for Sahil's yes. Look at the report linked from the check, then add the label `look-approved`. A new commit takes the label off again. Claude adds the label only after Sahil has seen the pictures and said yes.

**What the checks can't see**

GitHub's machines have no graphics card. The weight check can say a change made the page heavier, but not whether it's smooth on a real iPhone, and everything runs in Chromium, not Safari. After a big change to the scene, try it on the iPhone and Mac too. Simulated phones also can't show Safari's real bars, so any change to the full-screen phone view (`whole` and `--tail`) needs a look on a real iPhone.

**Run them yourself**

```sh
cd tests && npm ci && npx playwright install chromium
npx playwright test                      # behavior, loading and turning
git worktree add /tmp/live origin/main
node look.js /tmp/live ..                # pictures, before and after
node weight.js /tmp/live ..              # weight, before and after
node report.js                           # results/report.html
```
