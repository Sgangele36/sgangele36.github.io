// Gathers what the checks found into one page with every changed picture before and after, and decides whether the change may go live.
// Broken behavior always stops it. A new look or a heavier page only waits for a yes: the look-approved label, passed in as APPROVED=true.
import {appendFile, readFile, writeFile} from 'node:fs/promises';
import {browser} from './site.js';

const read = async f => JSON.parse(await readFile(`results/${f}.json`, 'utf8').catch(() => 'null')), approved = process.env.APPROVED === 'true';
const look = await read('look'), weight = await read('weight'), behavior = await read('behavior'), share = (await readFile('results/share.txt', 'utf8').catch(() => '')).trim();
const tests = []; const walk = (s, path) => { for (const k of s.suites || []) walk(k, k.title.endsWith('.js') ? path : [...path, k.title]); for (const t of s.specs || []) tests.push({name: [...path, t.title].join(': '), ok: t.ok, why: t.tests.flatMap(x => x.results).map(r => r.error?.message).find(Boolean)}); };
if (behavior) walk(behavior, []);
const plain = s => (s || '').replace(/\x1b\[[0-9;]*m/g, ''), safe = s => plain(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const broken = tests.filter(t => !t.ok), heavy = (weight || []).filter(r => r.heavy), changed = look?.changed || [], stale = /^STALE$/m.test(share);
const missing = [['snapshots', look], ['speed check', weight], ['behavior checks', behavior && tests.length]].filter(([, x]) => !x).map(([n]) => n);

const stops = [...missing.map(n => `The ${n} didn't finish.`), ...(broken.length ? [`${broken.length} of ${tests.length} behavior checks failed.`] : []), ...(stale ? ['The link preview picture or home screen icon no longer matches the scene. Run node tools/share/make.cjs, look at both, and commit them.'] : [])];
const asks = [...(changed.length ? [`${changed.length} of ${look.total} pictures changed.`] : []), ...(heavy.length ? [`The page got heavier: ${heavy.map(r => `${r.what.toLowerCase()} on ${r.where} x${r.ratio.toFixed(2)}`).join(', ')}.`] : [])];
const verdict = stops.length ? 'Not ready to go live' : asks.length && !approved ? 'Waiting for a yes' : 'Ready to go live';
const next = stops.length ? '' : asks.length ? approved ? 'Approved with the look-approved label.' : 'If this is what you wanted, add the label look-approved to the pull request.' : 'Every picture matches the live site.';

const n = v => v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US');
const table = (weight || []).map(r => [r.where, r.what, n(r.before), n(r.after), `x${r.ratio.toFixed(2)}${r.heavy ? ' heavier' : ''}`]);
let figures = '';
if (changed.length) {
  const chrome = await browser(), page = await chrome.newPage();
  const small = async file => page.evaluate(async src => { const m = new Image(); m.src = src; await m.decode(); const c = document.createElement('canvas'), k = Math.min(1, 1100 / m.width); c.width = m.width * k; c.height = m.height * k; c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .82); }, `data:image/png;base64,${(await readFile(`results/look/${file}.png`)).toString('base64')}`);
  for (const c of changed) {
    const now = await small(c.file + '-after'), was = c.before && await small(c.file + '-before');
    figures += `<figure class="${c.name.split(',')[0]}"><figcaption>${safe(c.name)}</figcaption><div>${was ? `<p>Before<img src="${was}" alt="before"></p>` : ''}<p>${was ? 'After' : 'New'}<img src="${now}" alt="after"></p></div></figure>`;
  }
  await chrome.close();
}
await writeFile('results/report.html', `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${verdict}</title><style>
body{font:17px/1.5 system-ui,sans-serif;max-width:1240px;margin:0 auto;padding:32px 20px;color:#22303a;background:#fbfaf5}h1{margin:0}figure{margin:40px 0 0}figcaption{font-weight:600;font-size:20px}figure div{display:flex;gap:14px}figure p{flex:1;margin:6px 0;color:#5a666d;min-width:0}.phone div{max-width:720px}img{display:block;width:100%;border-radius:8px}td,th{text-align:left;padding:4px 18px 4px 0}pre{white-space:pre-wrap;background:#f0eee4;padding:12px;border-radius:8px;font-size:14px}@media(max-width:700px){.laptop div,.sideways div{display:block}}</style>
<h1>${verdict}</h1><p>${[...stops, ...asks, next].filter(Boolean).map(safe).join('<br>')}</p>
${broken.map(t => `<h3>${safe(t.name)}</h3><pre>${safe(t.why).slice(0, 700)}</pre>`).join('')}${figures}
<h2>Weight</h2><table><tr><th>Where<th>What<th>Before<th>After<th></tr>${table.map(r => `<tr>${r.map(x => `<td>${safe(x)}`).join('')}</tr>`).join('')}</table><p>Measured without a graphics card, so this compares two versions and says nothing about frames per second on a real phone.</p></html>`);

const words = [`## ${verdict}`, ...stops, ...asks, next, ...broken.map(t => `- **${t.name}**: ${plain(t.why).split('\n')[0]}`), ...(share && !stale ? [share] : [])].filter(Boolean).join('\n\n') + '\n';
console.log(words); if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, words);
process.exitCode = verdict === 'Ready to go live' ? 0 : 1;
