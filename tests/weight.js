// Weighs the page before and after a change, side by side on the same machine: how much it asks of the graphics chip,
// how long a picture and a step of the wind take, and how much a visitor downloads.
// There's no graphics card here, so this can say "heavier than before" but never "smooth on an iPhone".
//   node weight.js <folder before> <folder after>
import {mkdir, readdir, stat, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {SHAPES, browser, serve, freeze, zone, open} from './site.js';

const folders = process.argv.slice(2).map(f => resolve(f)), ROUNDS = 5;
// how much heavier each may get before someone has to say yes
const ALLOWED = {shapes: 1.15, calls: 1.25, pixels: 1.05, picture: 1.3, wind: 1.4, download: 1.3};
const SAYS = {shapes: 'Shapes drawn per picture', calls: 'Drawing commands per picture', pixels: 'Pixels per picture', picture: 'Time to draw a picture', wind: 'Time to move the grass', download: 'Download size'};
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];

function count() {
  const gl = WebGL2RenderingContext.prototype, tally = window.tally = {calls: 0, shapes: 0};
  for (const [name, n, times] of [['drawArrays', 2], ['drawElements', 1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4]]) { const own = gl[name]; gl[name] = function (...a) { if (!window.blind && this.canvas.isConnected) { tally.calls++; tally.shapes += a[n] * (times ? a[times] : 1); } own.apply(this, a); }; }
}
async function visit(chrome, url, shape) {
  const context = await chrome.newContext({...SHAPES[shape], viewport: shape === 'laptop' ? {width: 960, height: 600} : SHAPES[shape].viewport, ...zone}), page = await context.newPage(); page.setDefaultTimeout(60000);
  await freeze(page, {blind: true}); await page.addInitScript(count); await open(page, url); return page;
}
async function weigh(pages) {
  const seen = pages.map(() => ({picture: [], wind: []}));
  // take turns, so a busy moment on this machine weighs on both
  for (let round = 0; round <= ROUNDS; round++) for (const [i, page] of round % 2 ? [...pages.entries()].reverse() : pages.entries()) {
    const time = async go => { const began = process.hrtime.bigint(); await go(); return Number(process.hrtime.bigint() - began) / 1e6; };
    for (let k = 0; k < 4; k++) await page.mouse.move(200 + k * 120, 350 + (k + round) % 3 * 60); // stir the grass
    const wind = await time(() => page.clock.runFor(17 * 40));
    await page.evaluate(() => { window.blind = false; tally.calls = tally.shapes = 0; });
    const picture = await time(async () => { await page.clock.runFor(17 * 3); await page.evaluate(() => { const c = document.querySelector('main > canvas').getContext('webgl2'); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4)); }); });
    if (round) { seen[i].picture.push(picture / 3); seen[i].wind.push(wind / 40); } // the first round only warms up
    Object.assign(seen[i], await page.evaluate(() => { window.blind = true; const c = document.querySelector('main > canvas'); return {shapes: Math.round(tally.shapes / 3), calls: Math.round(tally.calls / 3), pixels: c.width * c.height}; }));
  }
  return seen;
}
// everything the page itself could ask for, but not the tests, the tools or the pictures only other sites use
const SKIP = /^(\.|tests$|tools$|node_modules$|share\.|apple-touch|.*\.(md|txt)$|CNAME$)/;
const size = async folder => (await Promise.all((await readdir(folder)).filter(f => !SKIP.test(f)).map(async f => { const s = await stat(join(folder, f)); return s.isFile() ? s.size : 0; }))).reduce((a, b) => a + b, 0);

const sites = await Promise.all(folders.map(serve)), chrome = await browser(), rows = [];
const row = (where, what, before, after, ratio = after / before) => rows.push({where, what: SAYS[what], before, after, ratio, heavy: ratio > ALLOWED[what]});
try {
  for (const shape of ['laptop', 'phone']) {
    const pages = []; for (const s of sites) pages.push(await visit(chrome, s.url, shape)); const [a, b] = await weigh(pages);
    for (const what of ['shapes', 'calls', 'pixels']) row(shape, what, a[what], b[what]);
    // each round is its own comparison, and the middle one counts
    for (const what of ['picture', 'wind']) row(shape, what, median(a[what]), median(b[what]), median(a[what].map((v, i) => b[what][i] / v)));
    for (const p of pages) await p.context().close();
  }
  row('everywhere', 'download', ...await Promise.all(folders.map(size)));
} finally { await chrome.close(); sites.forEach(s => s.close()); }
await mkdir('results', {recursive: true}); await writeFile('results/weight.json', JSON.stringify(rows));
for (const r of rows) console.log(`${r.heavy ? 'HEAVIER' : 'fine   '}  ${r.where}: ${r.what}  ${r.before.toFixed(r.before < 1000 ? 1 : 0)} -> ${r.after.toFixed(r.after < 1000 ? 1 : 0)}  (x${r.ratio.toFixed(2)})`);
