// Photographs the page before and after a change, on the same machine, and lists every picture that differs.
//   node look.js <folder before> <folder after>
import {mkdir, rm, writeFile} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import {resolve} from 'node:path';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';
import {SHAPES, HOURS, FLOWERS, ROCK, browser, serve, freeze, zone, open, pass, creep, halt, lettered, flower, item, middle} from './site.js';

const [before, after] = process.argv.slice(2), only = process.env.ONLY, OUT = 'results/look';
const LIMIT = 10; // pixels that may differ before a picture counts as changed
const turned = ({viewport: {width, height}}) => ({width: height, height: width});

// Each scene opens the page once and takes one or more pictures: [name, picture]
const scenes = [];
const scene = (name, shape, go, hour = 'morning') => scenes.push({name, shape, go, hour});
// A card standing between two pixels has its edges smoothed a little differently each time, so set it on a whole one
const photo = async page => { await page.evaluate(() => document.querySelectorAll('.card,.rock-card,.thing-label').forEach(c => { const m = new DOMMatrix(getComputedStyle(c).transform); c.style.transform = `translate(${Math.round(m.e)}px,${Math.round(m.f)}px)`; })); return page.screenshot({animations: 'disabled'}); }, midway = page => page.screenshot({animations: 'allow'});

for (const shape in SHAPES) {
  for (const hour in HOURS) scene(`${shape}, ${hour}`, shape, async (page, url, take) => { await open(page, url); await pass(page, 34, {draw: true}); await take('', photo); }, hour);
  for (const card of [...FLOWERS, ...ROCK]) scene(`${shape}, ${card} open`, shape, async (page, url, take) => {
    await open(page, url); const [x, y] = await middle((FLOWERS.includes(card) ? flower : item)(page, card));
    if (shape === 'laptop') { await page.mouse.move(x, y); await pass(page, 600); } else { await page.touchscreen.tap(x, y); await pass(page, 200); }
    await page.locator('.card.open, .thing-label.open, .rock-card.open').first().waitFor();
    await pass(page, 34, {draw: true}); await take('', photo);
  });
  // Loading, as a film strip. The first picture is what a visitor sees while the scripts are still on their way.
  if (shape !== 'sideways') scene(`${shape}, loading`, shape, async (page, url, take) => {
    let arrive; const wait = new Promise(r => arrive = r); await page.route('**/kit.js', async route => { await wait; await route.continue(); });
    await page.goto(url, {waitUntil: 'commit'}); await page.locator('h1').waitFor({state: 'attached'}); await lettered(page);
    await take(' 1 first colours', midway); await halt(page); await page.evaluate(() => { window.blind = false; }); arrive(); await page.waitForLoadState('load'); await lettered(page); await pass(page, 34, {draw: true});
    let at = 0; for (const [i, ms] of [400, 800, 1300, 2000, 2800, 3600, 5000, 6500].entries()) { await creep(page, ms - at); at = ms; await take(` ${i + 2} after ${ms} ms`, midway); }
  });
  // Turning the phone. The clock stands still, so the first picture is the very first one after the turn.
  if (shape !== 'laptop') scene(`${shape}, turned`, shape, async (page, url, take) => {
    await open(page, url); await halt(page); await pass(page, 34, {draw: true}); await page.evaluate(() => { window.blind = false; }); await page.setViewportSize(turned(SHAPES[shape])); await settled(page); await creep(page, 0);
    await take(' 1 at once', midway); let at = 0; for (const [i, ms] of [300, 1500].entries()) { await creep(page, ms - at); at = ms; await pass(page, 0, {draw: true}); await take(` ${i + 2} after ${ms} ms`, midway); }
  });
}
scene('laptop, window resized', 'laptop', async (page, url, take) => {
  await open(page, url); await pass(page, 34, {draw: true});
  for (const [i, width] of [1200, 900, 640, 1100].entries()) { await page.evaluate(() => { window.blind = false; }); await page.setViewportSize({width, height: 800}); await settled(page); await pass(page, 1000, {draw: true}); await take(` ${i + 1} to ${width} wide`, photo); }
});
// The browser reports a new size with its next picture, and paints the words a moment after the scene, so take a few and throw them away
const settled = async page => { for (let i = 0; i < 3; i++) await page.screenshot({type: 'jpeg', quality: 1}); };

async function photograph(chrome, url, {name, shape, go, hour}) {
  const context = await chrome.newContext({...SHAPES[shape], ...zone}), page = await context.newPage(), taken = new Map();
  try { page.setDefaultTimeout(60000); await freeze(page, {hour, blind: true}); await go(page, url, async (part, how) => taken.set(name + part, await how(page))); }
  catch (e) { return {taken, error: e}; } finally { await context.close(); }
  return {taken};
}

await rm(OUT, {recursive: true, force: true}); await mkdir(OUT, {recursive: true});
const sites = [await serve(resolve(before)), await serve(resolve(after))], chrome = await browser(), changed = [];
const queue = scenes.filter(s => !only || s.name.includes(only)); let total = 0;
function differ(was, picture) {
  if (!was) return Infinity;
  const a = PNG.sync.read(was), b = PNG.sync.read(picture);
  return a.width === b.width && a.height === b.height ? pixelmatch(a.data, b.data, null, a.width, a.height, {threshold: .005, includeAA: true}) : Infinity;
}
async function worker() {
  for (let next; next = queue.shift();) {
    // A picture the old page can't make (a brand new card, say) is a change to look at. One the new page can't make is a failure.
    const take = async () => { const [old, now] = [await photograph(chrome, sites[0].url, next), await photograph(chrome, sites[1].url, next)]; if (now.error) throw now.error; return {old, now}; };
    let {old, now} = await take();
    // A small difference has to show up twice. A real one will.
    const tiny = ([name, picture]) => { const d = differ(old.taken.get(name), picture); return d > LIMIT && d < 2000; };
    if ([...now.taken].some(tiny)) ({old, now} = await take());
    for (const [name, picture] of now.taken) {
      const was = old.taken.get(name), moved = differ(was, picture); total++;
      console.log(`${moved > LIMIT ? 'CHANGED' : 'same   '}  ${name}${moved && moved < Infinity ? `  (${moved} pixels)` : ''}`);
      if (moved <= LIMIT) continue;
      const file = name.replace(/[ ,]+/g, '-').toLowerCase(); changed.push({name, file, before: !!was});
      await writeFile(`${OUT}/${file}-after.png`, picture); if (was) await writeFile(`${OUT}/${file}-before.png`, was);
    }
  }
}
try { await Promise.all(Array.from({length: Math.min(4, availableParallelism())}, worker)); }
finally { await chrome.close(); sites.forEach(s => s.close()); }
changed.sort((a, b) => a.name.localeCompare(b.name, 'en', {numeric: true}));
await writeFile('results/look.json', JSON.stringify({total, changed}));
console.log(`\n${changed.length} of ${total} pictures changed.`);
