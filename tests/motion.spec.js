// The two things Sahil saw go wrong on a phone: a page that pops while it loads, and one that blinks when it turns.
import {test, expect} from '@playwright/test';
import {resolve} from 'node:path';
import {PNG} from 'pngjs';
import {SHAPES, serve, freeze, open, pass, creep, halt, lettered} from './site.js';

let site; test.beforeAll(async () => { site = await serve(resolve(process.env.SITE || '..')); }); test.afterAll(() => site.close());
// A picture as a small grid of average colours, so grass blades don't matter but a blink or a jump does
async function glance(page) {
  const {width, height, data} = PNG.sync.read(await page.screenshot({animations: 'allow', scale: 'css'})), n = 24, grid = new Float64Array(n * n * 3), many = new Float64Array(n * n);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const k = (y * n / height | 0) * n + (x * n / width | 0), i = (y * width + x) * 4; many[k]++; for (const c of [0, 1, 2]) grid[k * 3 + c] += data[i + c]; }
  return grid.map((v, i) => v / many[i / 3 | 0]);
}
const apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

for (const shape of ['laptop', 'phone']) test.describe(shape, () => {
  test.use(SHAPES[shape]);
  test('loading never pops: every tenth of a second is a small step', async ({page}) => {
    let arrive; const wait = new Promise(r => arrive = r); await page.route('**/kit.js', async route => { await wait; await route.continue(); });
    await freeze(page, {blind: true}); await page.goto(site.url, {waitUntil: 'commit'}); await page.locator('h1').waitFor({state: 'attached'}); await lettered(page);
    const film = [await glance(page)]; await halt(page); await page.evaluate(() => { window.blind = false; }); arrive(); await page.waitForLoadState('load'); await lettered(page); await pass(page, 34, {draw: true}); film.push(await glance(page));
    for (let i = 0; i < 65; i++) { await creep(page, 100); film.push(await glance(page)); }
    const steps = film.slice(1).map((f, i) => apart(f, film[i])), whole = steps.reduce((a, b) => a + b), most = Math.max(...steps), at = steps.indexOf(most);
    expect(most, `the biggest step is ${most.toFixed(1)} of 255, at ${at ? at * 100 + ' ms' : 'the first picture'}, out of ${whole.toFixed(1)} for the whole load`).toBeLessThan(6);
    expect(apart(film.at(-1), film.at(-2)), 'the page has come to rest after 6.5 seconds').toBeLessThan(.5);
  });
});

const turns = [['a phone turned sideways', 'phone', [[844, 390]]], ['a phone turned upright', 'sideways', [[390, 844]]], ['a window dragged narrower', 'laptop', [[1400, 900], [1340, 900], [1260, 880], [1100, 860], [900, 840], [720, 840], [640, 840]]], ['a window dragged wider', 'laptop', [[1000, 700], [1060, 720], [1180, 760], [1300, 800]]]];
for (const [name, shape, sizes] of turns) test.describe(name, () => {
  test.use(SHAPES[shape]);
  test('the scene is there in the very first picture after each new size', async ({page}) => {
    await freeze(page, {blind: true}); await open(page, site.url); await pass(page, 34, {draw: true}); await page.evaluate(() => { window.blind = false; });
    for (const [width, height] of sizes) {
      await page.setViewportSize({width, height}); // the clock stands still, so only what the page draws right away can show
      await page.waitForFunction(([w, h]) => { const c = document.querySelector('main > canvas'); return innerWidth === w && Math.abs(c.width / c.height - w / c.clientHeight) < .02; }, [width, height], {polling: 50});
      expect(await page.evaluate(() => window.drawn), `drawn at once at ${width} by ${height}`).toBeGreaterThan(5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
});
