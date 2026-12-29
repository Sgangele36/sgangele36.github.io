// What the page does when someone uses it. A change here is a bug unless this file was changed on purpose.
import {test as base, expect} from '@playwright/test';
import {resolve} from 'node:path';
import {SHAPES, FLOWERS, ROCK, serve, freeze, open, pass, flower, item, middle} from './site.js';

const LINKS = {
  Wealthfront: 'https://apps.apple.com/us/app/wealthfront-save-and-invest/id816020992',
  PBS: 'https://apps.apple.com/us/app/pbs-watch-tv-documentaries/id398349296',
  Gridy: 'https://apps.apple.com/us/app/gridy/id1504019093',
  GitHub: 'https://github.com/Sgangele36',
  Email: 'mailto:sahil.gangele@gmail.com',
  LinkedIn: 'https://www.linkedin.com/in/sahilgangele'
};

const test = base.extend({
  site: [async ({}, use) => { const s = await serve(resolve(process.env.SITE || '..')); await use(s.url); s.close(); }, {scope: 'worker'}],
  // Every address the page tried to leave for. Nothing outside the page is ever really opened.
  left: async ({context, page, site}, use) => {
    const left = [], note = url => { if (!url.startsWith(site) && url !== 'about:blank') left.push(url); };
    await context.route(url => !url.href.startsWith(site), route => { note(route.request().url()); return route.fulfill({contentType: 'text/html', body: 'elsewhere'}); });
    const cdp = await context.newCDPSession(page); await cdp.send('Page.enable'); cdp.on('Page.frameRequestedNavigation', e => { if (e.url.startsWith('mailto:')) note(e.url); });
    await use(left);
  }
});
const visit = async (page, site, options) => { await freeze(page, {blind: true, ...options}); await open(page, site); };
const inside = async (page, box) => { const v = page.viewportSize(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(v.width + .5); expect(box.y + box.height).toBeLessThanOrEqual(v.height + .5); };

test.describe('time of day', () => {
  for (const [hour, look] of [['04:59', 'night'], ['05:00', 'morning'], ['15:59', 'morning'], ['16:00', 'evening'], ['19:59', 'evening'], ['20:00', 'night']])
    test(`${hour} looks like ${look}`, async ({page, site}) => { await freeze(page, {hour, blind: true}); await page.goto(site); await expect(page.locator('body')).toHaveAttribute('data-time', look); });
  test('the light changes while the page stays open', async ({page, site}) => {
    await freeze(page, {hour: '15:59', blind: true}); await page.goto(site); await page.clock.fastForward(61000); await expect(page.locator('body')).toHaveAttribute('data-time', 'evening');
  });
});

test.describe('with a mouse', () => {
  test.use(SHAPES.laptop);
  for (const name of FLOWERS) test(`resting on the ${name} flower opens its card, and the card opens the App Store`, async ({page, site, left}) => {
    await visit(page, site); const card = page.locator('.card'), [x, y] = await middle(flower(page, name));
    await page.mouse.move(x, y); await pass(page, 400); await expect(card, 'the card waits half a second').not.toHaveClass(/open/);
    await pass(page, 200); await expect(card).toHaveClass(/open/); await expect(card.locator('h2')).toHaveText(name); await expect(card.locator('a')).toHaveAttribute('href', LINKS[name]);
    await inside(page, await card.boundingBox());
    await page.mouse.move(...await middle(card.locator('a')), {steps: 4}); await pass(page, 1000); await expect(card, 'the card stays open under the mouse').toHaveClass(/open/);
    const [tab] = await Promise.all([page.context().waitForEvent('page'), card.locator('a').click()]); await tab.waitForLoadState(); expect(tab.url()).toBe(LINKS[name]); expect(new Set(left)).toEqual(new Set([LINKS[name]]));
  });
  for (const name of ROCK) test(`resting on ${name} opens its label, and a click opens the link`, async ({page, site, left}) => {
    await visit(page, site); const label = page.locator('.thing-label'), [x, y] = await middle(item(page, name));
    await page.mouse.move(x, y); await pass(page, 400); await expect(label, 'the label waits half a second').not.toHaveClass(/open/);
    await pass(page, 200); await expect(label).toHaveClass(/open/); await expect(label.locator('b')).toHaveText(name); await expect(label).toHaveAttribute('href', LINKS[name]); await inside(page, await label.boundingBox());
    expect(left).toEqual([]); await page.mouse.click(x, y); await expect.poll(() => left).toEqual([LINKS[name]]);
  });
  test('cards and labels close when the mouse leaves', async ({page, site}) => {
    await visit(page, site);
    for (const [target, box] of [[flower(page, 'PBS'), '.card'], [item(page, 'GitHub'), '.thing-label']]) { await page.mouse.move(...await middle(target)); await pass(page, 600); await expect(page.locator(box)).toHaveClass(/open/); await page.mouse.move(720, 20); await pass(page, 1000); await expect(page.locator(box)).not.toHaveClass(/open/); }
  });
  test('everything can be reached with the keyboard', async ({page, site}) => {
    await visit(page, site); const seen = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); await pass(page, 34); seen.push(await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.href || '')); }
    for (const name of [...FLOWERS, 'GitHub', 'LinkedIn']) expect(seen.some(s => s.startsWith(name + ':')), `${name} in ${seen.join(' | ')}`).toBe(true);
    expect(seen).toContain('Send me an email'); for (const name of FLOWERS) expect(seen).toContain(LINKS[name]);
  });
});

for (const shape of ['phone', 'sideways']) test.describe(`with a finger, phone ${shape === 'phone' ? 'upright' : 'sideways'}`, () => {
  test.use(SHAPES[shape]);
  for (const name of FLOWERS) test(`a tap on the ${name} flower opens its card at once, and the card opens the App Store`, async ({page, site, left}) => {
    await visit(page, site); const card = page.locator('.card'); await page.touchscreen.tap(...await middle(flower(page, name)));
    await expect(card).toHaveClass(/open/); await expect(card.locator('h2')).toHaveText(name); await pass(page, 100); await inside(page, await card.boundingBox()); expect(left).toEqual([]);
    const [tab] = await Promise.all([page.context().waitForEvent('page'), page.touchscreen.tap(...await middle(card.locator('a')))]); await tab.waitForLoadState(); expect(tab.url()).toBe(LINKS[name]);
  });
  for (const name of ROCK) test(`taps on ${name} only open its label, and the label opens the link`, async ({page, site, left}) => {
    await visit(page, site); const label = page.locator('.rock-card'), at = await middle(item(page, name));
    await page.touchscreen.tap(...at); await expect(label).toHaveClass(/open/); await expect(label.locator('b')).toHaveText(name);
    await page.touchscreen.tap(...at); await pass(page, 100); await page.touchscreen.tap(...at); await pass(page, 600); // a double tap, then more time
    await expect(label).toHaveClass(/open/); expect(left, 'taps on the rock never leave the page').toEqual([]); expect(page.context().pages()).toHaveLength(1);
    await inside(page, await label.boundingBox()); await expect(label.locator('.go')).toHaveAttribute('href', LINKS[name]);
    await page.touchscreen.tap(...await middle(label)); await expect.poll(() => left).toEqual([LINKS[name]]);
  });
  test('taps all over the rock open the nearest item and no link', async ({page, site, left}) => {
    await visit(page, site); const rock = await page.locator('.rock-zone').boundingBox(), boxes = {}, label = page.locator('.rock-card'); for (const name of ROCK) boxes[name] = await item(page, name).boundingBox();
    const away = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width), Math.max(b.y - y, 0, y - b.y - b.height));
    for (const u of [.06, .28, .5, .72, .94]) for (const v of [.1, .5, .9]) {
      const x = rock.x + rock.width * u, y = rock.y + rock.height * v, on = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.rock-zone,.thing'), [x, y]); if (!on) continue; // a flower stands in front here
      await page.touchscreen.tap(x, y); await expect(label, `tap at ${u}, ${v}`).toHaveClass(/open/); const got = await label.locator('b').textContent(), near = Object.fromEntries(ROCK.map(n => [n, away(boxes[n], x, y)]));
      expect(near[got], `tap at ${u}, ${v} opened ${got}, but ${JSON.stringify(near)}`).toBeLessThanOrEqual(Math.min(...Object.values(near)) + 14); // two may be about as close
      await pass(page, 34); await page.touchscreen.tap(8, 8); await expect(label).not.toHaveClass(/open/); await pass(page, 34);
    }
    expect(left).toEqual([]); expect(page.context().pages()).toHaveLength(1);
  });
});

test.describe('when something is missing', () => {
  test('without 3D graphics, all six links are plain text', async ({page, site}) => {
    await freeze(page, {blind: true}); await page.addInitScript(() => { const own = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind.startsWith('webgl') ? null : own.call(this, kind, ...a); }; });
    await page.goto(site); await pass(page, 100); for (const [name, url] of Object.entries(LINKS)) await expect(page.locator('section a', {hasText: name})).toHaveAttribute('href', url); await expect(page.locator('h1')).toBeVisible();
  });
  test('with reduced motion, nothing moves and cards open beside their flower', async ({browser, site}) => {
    const context = await browser.newContext({...SHAPES.laptop, reducedMotion: 'reduce'}), page = await context.newPage(); await visit(page, site);
    await page.evaluate(() => { window.blind = false; window.drawn = 0; }); await page.clock.runFor(500); expect(await page.evaluate(() => window.drawn), 'no new pictures').toBe(0);
    await page.evaluate(() => { window.blind = true; }); const [x, y] = await middle(flower(page, 'PBS')); await page.mouse.move(x, y); await pass(page, 600); const card = await page.locator('.card.open').boundingBox();
    expect(Math.abs(card.x + card.width / 2 - x), 'the card is near its flower').toBeLessThan(260); await context.close();
  });
});

test.describe('fits every screen', () => {
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [844, 390], [820, 1180], [1024, 768], [1440, 900], [2560, 1300]]) test(`${width} by ${height}`, async ({page, site}) => {
    const lost = [], errors = []; page.on('response', r => r.status() >= 400 && lost.push(r.url())); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text())); page.on('request', r => { if (!r.url().startsWith(site) && !/^(data|blob):/.test(r.url())) lost.push('outside: ' + r.url()); });
    await page.setViewportSize({width, height}); await visit(page, site);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'no sideways scrolling').toBeLessThanOrEqual(width); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('.bloom')).toHaveCount(3); await expect(page.locator('.thing')).toHaveCount(3);
    const words = await page.locator('h1').boundingBox(); for (const name of ROCK) { const b = await item(page, name).boundingBox(); expect(b.x + b.width > words.x && b.x < words.x + words.width && b.y + b.height > words.y && b.y < words.y + words.height, `${name} stays clear of the words`).toBe(false); }
    expect(lost, 'every file arrives, all from this site').toEqual([]); expect(errors).toEqual([]);
  });
});

// In Safari on an iPhone the meadow carries on below the page, behind the browser's bar. This pretends to be that Safari.
// It can't show the real bars, so a change here still needs a look on an iPhone.
test.describe('Safari on an iPhone', () => {
  test.use({...SHAPES.phone, viewport: {width: 390, height: 664}});
  test('the meadow fills the screen behind the bar, and the page never scrolls', async ({page, site}) => {
    await page.addInitScript(() => { const own = CSS.supports.bind(CSS); CSS.supports = (...a) => a[0] === '-webkit-touch-callout' || own(...a); Object.defineProperty(screen, 'height', {get: () => innerWidth < innerHeight ? 844 : 390}); });
    await visit(page, site); const extra = () => page.evaluate(() => document.querySelector('main > canvas').getBoundingClientRect().height - document.querySelector('main').clientHeight);
    await expect(page.locator('body')).toHaveClass(/whole/); expect(await extra()).toBe(160); await page.evaluate(() => scrollTo(0, 200)); await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await page.setViewportSize({width: 750, height: 342}); await expect(page.locator('body')).not.toHaveClass(/whole/); await expect.poll(extra).toBe(0);
  });
});

// The page draws less sharply if a phone truly can't keep up, but not when the browser only caps the rate, as Safari does to save power
test.describe('sharpness', () => {
  const run = async (page, site, work) => {
    await freeze(page, {blind: true}); await page.setViewportSize({width: 800, height: 500});
    await page.addInitScript(work => { let extra = 0; const now = performance.now.bind(performance); performance.now = () => now() + extra; window.requestAnimationFrame = go => setTimeout(() => go(now()), work > 15 && document.querySelector('canvas').width < 700 ? 17 : 33); WebGL2RenderingContext.prototype.getSyncParameter = function () { extra += work; return this.SIGNALED; }; }, work);
    await page.goto(site); for (let i = 0; i < 24; i++) { await page.clock.runFor(500); await page.evaluate(() => new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = go; c.port2.postMessage(0); })); }
    return page.evaluate(() => document.querySelector('canvas').width);
  };
  test('stays full when the browser caps the rate at 30', async ({page, site}) => { expect(await run(page, site, 3)).toBe(800); });
  test('drops when each picture takes too long', async ({page, site}) => { expect(await run(page, site, 40)).toBeLessThan(800); });
});
