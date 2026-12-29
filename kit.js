// Shared by the ten versions: pointer tracking, a springy surface, and the frame loop.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const bump = (d, r) => Math.exp(-((d / r) ** 2));
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const mouse = {x: -999, y: -999, vx: 0, vy: 0, on: 0, near: 0};
const still = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector('.view') || document.querySelector('main');

// A line of points joined by springs. The pointer lifts it and ripples travel along it.
class Surface {
  constructor(o = {}) {
    Object.assign(this, {n: 141, pull: .5, radius: 130, reach: 260, spread: .22, stiff: .006, damp: .965, max: 85}, o);
    this.y = new Float32Array(this.n); this.v = new Float32Array(this.n);
  }
  step(len, along, across, speed, rest) {
    const {y, v, n} = this, k = bump(across - rest(along), this.reach) * mouse.near;
    for (let i = 0; i < n; i++) {
      const g = bump(i / (n - 1) * len - along, this.radius) * k;
      v[i] += (y[Math.max(i - 1, 0)] + y[Math.min(i + 1, n - 1)] - 2 * y[i]) * this.spread
        - y[i] * this.stiff - g * this.pull + g * clamp(speed, -30, 30) * .025;
      v[i] *= this.damp;
    }
    for (let i = 0; i < n; i++) y[i] = clamp(y[i] + v[i], -this.max, this.max);
  }
  at(p, len) {
    const i = clamp(p / len, 0, 1) * (this.n - 1), j = Math.min(i | 0, this.n - 2);
    return lerp(this.y[j], this.y[j + 1], i - j);
  }
}

// Where the words sit, so each picture can leave room for them
function textBox() {
  const a = stage.getBoundingClientRect(), b = document.querySelector('section').getBoundingClientRect();
  return {l: b.left - a.left, r: b.right - a.left, t: b.top - a.top, b: b.bottom - a.top};
}

function scene({init, step, draw, leap, spare, webgl, dpr = 2}) {
  const cv = document.querySelector('canvas'), c = cv.getContext(webgl ? 'webgl2' : '2d', {antialias: true, alpha: !webgl});
  let W, H, tail = 0, t = 0, last = 0, owed = 0, frame = 0, pace = 16, seen = 0;
  const below = () => webgl && parseFloat(getComputedStyle(cv).getPropertyValue('--tail')) || 0;
  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight; tail = below(); // the picture may run on below the visible page
    const d = Math.min(devicePixelRatio || 1, dpr);
    const w = Math.floor(W * d), h = Math.floor((H + tail) * d); if (cv.width !== w || cv.height !== h || !webgl) { cv.width = w; cv.height = h; }
    if (webgl) c?.viewport(0, 0, cv.width, cv.height); else c.setTransform(d, 0, 0, d, 0, 0);
    init(W, H, c, tail);
  };
  const tick = () => {
    t += 1 / 60;
    mouse.near += (mouse.on - mouse.near) * .05; mouse.vx *= .88; mouse.vy *= .88;
    step?.(t, W, H);
  };
  let held = !!(webgl && c); // until the first picture is shown there is no point drawing more, and a slow phone would fall behind
  const loop = now => {
    if (held) { last = now; frame = requestAnimationFrame(loop); return; }
    const gap = now - last; if (gap < 1000) { pace += (gap - pace) * .03; seen++; }
    // One step per frame on a 60 Hz display, every other frame at 120 Hz. The slack keeps small timing wobbles from
    // skipping a step and then taking two, which shows as a hitch.
    owed = gap < 25 && Math.abs(pace - 1000 / 60) < .7 ? 1 / 60 : Math.min(owed + gap / 1000, .05); last = now;
    while (owed >= 1 / 60 - SLACK) { tick(); owed -= 1 / 60; }
    draw(c, W, H, t + owed, owed * 60); if (seen > 90 && !settled) ease(); frame = requestAnimationFrame(loop);
  };
  // If frames keep arriving late, draw at a lower resolution instead of stuttering. But some browsers simply cap the rate,
  // as Safari does in low power mode or inside another site's page. So the graphics are timed alone first: if a picture is
  // finished well within a frame, the browser is waiting on purpose, and full sharpness stays.
  const SLACK = .003, full = dpr; let settled = false, trail = [], timing = null;
  const probe = () => {
    const began = performance.now(), mark = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); if (!mark) { timing.push(99); return; }
    const look = () => { const s = c.getSyncParameter(mark, c.SYNC_STATUS), spent = performance.now() - began; if (s === c.SIGNALED || spent > 60) { c.deleteSync(mark); again.port1.close(); timing?.push(spent); } else again.port2.postMessage(0); }, again = new MessageChannel(); // messages, because timers may be slowed too
    again.port1.onmessage = look; again.port2.postMessage(0);
  };
  const ease = () => {
    if (pace <= 24) { seen = 0; trail = []; timing = null; return; }
    if (webgl && !trail.length) {
      timing ||= Object.assign([], {asked: 0}); if (timing.asked < 12) { timing.asked++; probe(); return; } if (timing.length < 12) return;
      const quick = timing.sort((a, b) => a - b)[6] < 15; timing = null; if (quick) { seen = 0; return; }
    }
    trail.push(pace); seen = 0; const d = Math.min(devicePixelRatio || 1, dpr);
    if (trail.length > 2 && pace > trail[trail.length - 3] * .85) { dpr = full; settled = true; }
    else if (d > .8) dpr = Math.max(.8, d * .8); else { settled = true; if (pace < trail[0] * .85) return; dpr = full; }
    pace = 16; size(); draw(c, W, H, t);
  };
  const start = () => {
    cancelAnimationFrame(frame); size();
    for (let i = 0; i < 90; i++) tick();
    if (still.matches || held) draw(c, W, H, t); if (!still.matches) { last = performance.now(); frame = requestAnimationFrame(loop); }
  };
  // Resizing wipes the canvas, so the new picture is drawn at once, before the browser can show the empty one.
  // Where the layout itself changes (see leap), a copy of the old picture lies on top and fades away.
  let ghost;
  const again = force => {
    if (force !== true && stage.clientWidth === W && stage.clientHeight === H && below() === tail) return;
    if (webgl && c && !still.matches && leap?.(stage.clientWidth, stage.clientHeight)) {
      draw(c, W, H, t); ghost?.remove(); ghost = document.createElement('canvas'); ghost.width = cv.width; ghost.height = cv.height; ghost.getContext('2d').drawImage(cv, 0, 0);
      const mine = ghost; mine.className = 'ghost'; mine.setAttribute('aria-hidden', 'true'); mine.onanimationend = () => mine.remove(); cv.after(mine);
    }
    size(); if (webgl || still.matches) draw(c, W, H, t);
  };
  addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (mouse.on) { mouse.vx += (x - mouse.x) * .25; mouse.vy += (y - mouse.y) * .25; }
    mouse.x = x; mouse.y = y; mouse.on = 1;
  }, {passive: true});
  document.documentElement.addEventListener('pointerleave', () => mouse.on = 0);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') mouse.on = 0; });
  start();
  // The first picture is ready when the graphics chip has finished it, not when it was asked for. Only then does it fade in.
  if (webgl && c) {
    const first = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0), began = performance.now(); c.flush(); let drawn = 0;
    const look = () => { if (++drawn < 3 || first && c.getSyncParameter(first, c.SYNC_STATUS) !== c.SIGNALED && performance.now() - began < 3000) return requestAnimationFrame(look); c.deleteSync(first); lettered.then(() => { held = false; wake(); setTimeout(() => spare?.(), 60); }); };
    requestAnimationFrame(look);
  }
  const ro = new ResizeObserver(again); ro.observe(stage); ro.observe(cv);
  document.fonts?.ready.then(() => again(true));
  still.addEventListener('change', start);
}
