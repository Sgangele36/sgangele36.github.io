// Shared by every check: serves a copy of the page and opens it with the clock, the wind and chance held still.
// Nothing in the page knows about this. It all happens in the browser, before the page loads.
import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';

export const SHAPES = {
  laptop: {viewport: {width: 1440, height: 900}},
  phone: {viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true},
  sideways: {viewport: {width: 844, height: 390}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}
};
export const HOURS = {morning: '09:00', evening: '17:00', night: '21:00'};
export const FLOWERS = ['Wealthfront', 'PBS', 'Gridy'];
export const ROCK = ['GitHub', 'Email', 'LinkedIn'];

// Without a graphics card, the browser draws the 3D scene on the processor. That's slow, but the same every time.
export const launch = {args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']};
export const browser = () => chromium.launch(launch);

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.otf': 'font/otf'};
export async function serve(folder) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), file = path.endsWith('/') ? path + 'index.html' : path;
    try { const body = await readFile(join(folder, file)); res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'}).end(body); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return {url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close()};
}

// Runs in the page before any of its own code.
function hold(start) {
  let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  // One frame every 17 ms, counted from the same moment every time, so two runs land on exactly the same picture
  performance.now = () => Date.now() - start;
  window.requestAnimationFrame = go => setTimeout(() => go(performance.now()), 17); window.cancelAnimationFrame = id => clearTimeout(id);
  // Drawing can be switched off while time passes, so half a second of hovering doesn't take half a minute.
  // The page still runs every step. Only the pictures nobody looks at are skipped.
  const gl = WebGL2RenderingContext.prototype; window.blind = false; window.drawn = 0;
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']) {
    const own = gl[name]; gl[name] = function (...a) { if (window.blind) return; if (name !== 'clear' && this.canvas.isConnected) window.drawn++; own.apply(this, a); };
  }
  // Keep the last picture on the canvas while nothing is drawn, as a visitor would see it
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return context.call(this, kind, kind === 'webgl2' ? {...o, preserveDrawingBuffer: true} : o); };
  gl.getSyncParameter = function () { return this.SIGNALED; }; // how long the graphics take is real time, so leave it out
  // Resizing a canvas wipes it. Remember that, to notice when nothing is drawn again before the next picture.
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {...size, set(v) { size.set.call(this, v); if (this.isConnected) window.drawn = 0; }});
}

export async function freeze(page, {hour = 'morning', blind = false} = {}) {
  const at = new Date(`2026-06-15T${HOURS[hour] || hour}:00-04:00`);
  await page.clock.install({time: at.getTime() - 1000}); await page.clock.pauseAt(at);
  await page.addInitScript(hold, at.getTime()); if (blind) await page.addInitScript(() => { window.blind = true; });
}
export const zone = {timezoneId: 'America/New_York', locale: 'en-US', colorScheme: 'light'};

// Let time pass without drawing. With draw, the last moment is drawn.
export async function pass(page, ms, {draw = false} = {}) {
  await page.evaluate(() => { window.blind = true; }); await page.clock.runFor(ms);
  if (draw) { await page.evaluate(() => { window.blind = false; }); await page.clock.runFor(17); await page.evaluate(() => { window.blind = true; }); }
}
// The fonts arrive in real time. The page waits for them before it fades in (`lettered`, in index.html), so wait for that too.
export const lettered = page => page.evaluate(async () => { await document.fonts.ready; if (typeof lettered !== 'undefined') await lettered; });
// Opens the page and waits until it has finished waking up
export async function open(page, url) {
  await page.goto(url); await page.addStyleTag({content: 'canvas:not(.ghost),section *{animation:none!important}.card,.rock-card,.thing-label{transition:none!important}'}); // the fades keep real time, so skip them here. look.js and motion.spec.js step through them.
  await lettered(page); await page.evaluate(() => { const i = new Image(); i.src = 'app-store-badge.svg'; return i.decode().catch(() => {}); });
  for (const ms of [200, 1500, 1300]) { await pass(page, ms); await page.evaluate(() => {}); }
}
// Holds every CSS fade at its start until creep moves it, however slow this machine is
export const halt = page => page.addStyleTag({content: '*{animation-play-state:paused!important}'});
// Moves the page's clock and its CSS fades forward together, in small steps, so a fade can be photographed halfway
export async function creep(page, ms) {
  for (let left = ms; left > 0; left -= 50) {
    const now = Math.min(50, left); await pass(page, now);
    await page.evaluate(now => { const seen = window.fades ||= new WeakSet(); for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; continue; }
      if (a.playState !== 'paused') continue; const to = a.currentTime + now; if (to >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = to;
    } }, now);
  }
}
export const flower = (page, name) => page.locator(`.bloom[aria-label^="${name}:"]`);
export const item = (page, name) => page.locator(name === 'Email' ? '.thing[aria-label="Send me an email"]' : `.thing[aria-label^="${name}:"]`);
export async function middle(target) { const b = await target.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }
