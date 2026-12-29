// Makes the two pictures other apps show for the site:
//   share.jpg             the link preview in Messages, Slack, LinkedIn and so on
//   apple-touch-icon.png  the icon when someone saves the site to their iPhone's home screen
//
//   node tools/share/make.cjs            remake both
//   node tools/share/make.cjs --check    change nothing; exit 1 if either no longer matches the site
//
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
const http = require('http'), fs = require('fs'), path = require('path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../..'), check = process.argv.includes('--check');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.otf': 'font/otf', '.jpg': 'image/jpeg', '.png': 'image/png'};
const FLOWER_PAGE = '<!DOCTYPE html><style>body{margin:0}canvas{display:block;width:180px;height:180px}</style><canvas width="720" height="720"></canvas><script src="/flowers.js"></script><script src="/sway.js"></script><script src="/tools/share/flower-stage.js"></script>';

(async () => {
  const server = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]);
    if (url === '/flower') { r.writeHead(200, {'content-type': 'text/html'}); return r.end(FLOWER_PAGE); }
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root)) { r.writeHead(404); return r.end(); }
    fs.readFile(file, (e, b) => { r.writeHead(e ? 404 : 200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream'}); r.end(b); });
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const home = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const errors = [];

  // The real page on a summer evening, standing still, with only the name on it and the name large enough for a small preview
  const page = await browser.newPage({viewport: {width: 1200, height: 630}, reducedMotion: 'reduce', timezoneId: 'America/New_York'});
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-06-15T18:00:00-04:00'));
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = 'section p{display:none!important}.low section{max-width:none!important;margin-left:36px!important;padding-bottom:44px!important}h1{font-size:120px!important;margin:0!important}';
    document.head.append(s);
  }));
  await page.goto(home + '/');
  await page.evaluate(() => document.fonts.ready);
  // The scene fades in once its first picture is finished, which can take a while without a graphics card
  await page.waitForFunction(() => document.body.classList.contains('awake'), null, {timeout: 60000});
  await page.evaluate(async () => { await Promise.all(document.getAnimations().map(a => a.finished)); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const share = await page.screenshot({type: 'jpeg', quality: 84, timeout: 60000});

  // The Wealthfront flower from above, in the same evening light. iPhones round the corners themselves.
  const flower = await browser.newPage({viewport: {width: 180, height: 180}});
  flower.on('pageerror', e => errors.push(e.message));
  await flower.goto(home + '/flower');
  await flower.evaluate(() => {
    const name = 'Compound dahlia', i = FLOWERS.findIndex(f => f.name === name), cv = document.querySelector('canvas');
    garden.set('evening'); for (let k = 0; k < 80; k++) garden.ease(.2);
    garden.draw(cv.getContext('2d'), 720, 720, {t: 4, wide: false, trail: new Float32Array(40), breeze: 0, pitch: .5, fov: .6, dist: 1.22, aim: [.0, .9, 0], plants: [{i, x: 0, z: 0, yaw: 0, sway: new Sway(name, 0)}]});
  });
  const icon = await flower.screenshot({type: 'png'});
  if (errors.length) throw new Error('The page reported errors: ' + errors.join('; '));

  let stale = false;
  for (const [name, made] of [['share.jpg', share], ['apple-touch-icon.png', icon]]) {
    const file = path.join(root, name);
    if (!check) { fs.writeFileSync(file, made); console.log(`${name}  ${Math.round(made.length / 1024)} KB`); continue; }
    if (!fs.existsSync(file)) { stale = true; console.log(`${name} is missing`); continue; }
    // Compare in small squares, so one moved flower counts but grain and compression don't
    const moved = await flower.evaluate(async pair => {
      const px = await Promise.all(pair.map(async src => { const m = new Image(); m.src = src; await m.decode(); const c = document.createElement('canvas'); c.width = Math.ceil(m.width / 12); c.height = Math.ceil(m.height / 12); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height).data; }));
      if (px[0].length !== px[1].length) return 1;
      let n = 0; for (let i = 0; i < px[0].length; i += 4) if (Math.max(...[0, 1, 2].map(k => Math.abs(px[0][i + k] - px[1][i + k]))) > 24) n++;
      return n / (px[0].length / 4);
    }, [fs.readFileSync(file), made].map(b => `data:image/${name.endsWith('png') ? 'png' : 'jpeg'};base64,${b.toString('base64')}`));
    const old = moved > .002; stale ||= old;
    console.log(`${name}: ${(moved * 100).toFixed(2)}% differs from the site today${old ? '. Run node tools/share/make.cjs and look at the result.' : ', which is fine'}`);
  }
  await browser.close(); server.close();
  process.exitCode = stale ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
