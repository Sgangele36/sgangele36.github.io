// A flat rock in the field that carries three quiet links: a sketchbook (GitHub), a letter (email) and one
// object for LinkedIn. Original shapes, grown from numbers when the page opens. No models, no image files, no logos.
//   Things.shaders(common)       [vs, fs], built on the field's own `common` GLSL
//   new Things(gl, prog, view)   prog.thing is {p, u}; view is the element that receives the link areas
//   things.set({book, letter, work})   choose the designs; can be called at any time
//   things.draw(use, place, t)   place = {x, d, size, turn}
//   things.track(screen, land)   keeps the link areas and the label over the objects
// Units match the meadow. x is right, y is up, z is away from the viewer, and the rock's foot is at 0.
const LINKS = {
  book: {name: 'GitHub', note: 'Sgangele36', url: 'https://github.com/Sgangele36'},
  letter: {name: 'Email', mail: ['sahil.gangele', 'gmail.com']}, // joined only when someone uses the letter
  work: {name: 'LinkedIn', note: 'sahilgangele', url: 'https://www.linkedin.com/in/sahilgangele'}
};
const Things = (() => {
  const {sin, cos, PI, sqrt, pow, abs, min, max, hypot} = Math, TAU = PI * 2;
  const mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => max(a, min(b, v)), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
  const move = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z];
  const turnY = a => p => [p[0] * cos(a) - p[2] * sin(a), p[1], p[0] * sin(a) + p[2] * cos(a)];
  const turnX = a => p => [p[0], p[1] * cos(a) - p[2] * sin(a), p[1] * sin(a) + p[2] * cos(a)];
  const turnZ = a => p => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a), p[2]];
  const chain = (...f) => p => f.reduceRight((q, g) => g(q), p);
  // surface kinds, for the shader
  const PLAIN = 0, ROCK = 1, PAPER = 2, LEATHER = 3, CLOTH = 4, METAL = 5, WOOD = 6, WAX = 7;
  // drawings, as [x, y, w, h] in a 1024 picture. The first corner stays white for anything without one.
  const ART = {none: [4, 4, 8, 8], left: [32, 0, 330, 440], right: [372, 0, 330, 440], under: [712, 0, 300, 440], badge: [32, 460, 300, 400], card: [372, 460, 400, 250], front: [372, 730, 400, 270]};

  class Mesh {
    constructor() { this.v = []; this.f = p => p; this.lo = [9, 9, 9]; this.hi = [-9, -9, -9]; }
    at(f, go) { const old = this.f; this.f = p => old(f(p)); go(); this.f = old; }
    // A curved surface from a function of u and v, with normals from its real shape
    sheet(nu, nv, at, col, {mat = PLAIN, art = 'none', loose = null, flip = false} = {}) {
      const P = [], N = [], w = nu + 1, ix = [], A = ART[art], color = typeof col === 'function' ? col : () => col;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(this.f(at(i / nu, j / nv))); N.push([0, 0, 0]); }
      const face = (a, b, c) => { const n = cross(add(P[b], P[a], -1), add(P[c], P[a], -1)); for (const k of [a, b, c]) N[k] = add(N[k], n, flip ? -1 : 1); ix.push(a, b, c); };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * w + i; face(k, k + w, k + 1); face(k + 1, k + w, k + w + 1); }
      for (const p of P) for (const k of [0, 1, 2]) { this.lo[k] = min(this.lo[k], p[k]); this.hi[k] = max(this.hi[k], p[k]); }
      for (const k of ix) { const u = k % w / nu, v = (k / w | 0) / nv; this.v.push(...P[k], ...unit(N[k]), ...color(u, v), art === 'none' ? u + 2 : (A[0] + 1 + u * (A[2] - 2)) / 1024, art === 'none' ? v : (A[1] + 1 + (1 - v) * (A[3] - 2)) / 1024, mat, loose ? loose(u, v) : 0); }
    }
    // A box with rounded edges, centred on 0. top: a drawing for its upper face.
    box(w, h, d, r, col, {mat = PLAIN, top, n = 6} = {}) {
      r = min(r, w / 2, h / 2, d / 2); const H = [w / 2, h / 2, d / 2];
      const spread = (u, s) => { const k = u * n, i = H[s] - r; return k <= 2 ? -i - r + k / 2 * r : k >= n - 2 ? i + (k - n + 2) / 2 * r : mix(-i, i, (k - 2) / (n - 4)); };
      for (const [a, b, c, s] of [[0, 2, 1, 1], [0, 2, 1, -1], [0, 1, 2, -1], [0, 1, 2, 1], [2, 1, 0, 1], [2, 1, 0, -1]]) this.sheet(n, n, (u, v) => {
        const p = [0, 0, 0]; p[a] = spread(u, a); p[b] = spread(v, b); p[c] = H[c] * s; const q = p.map((x, k) => cl(x, -H[k] + r, H[k] - r)), e = unit(add(p, q, -1)); return add(q, e, r);
      }, col, {mat, art: c === 1 && s === 1 && top || 'none', flip: ([a, b, c].join('') === '021') === (s < 0) ? [a, b, c].join('') === '021' : true && !(([a, b, c].join('') === '021') === (s < 0))});
    }
    tube(points, r, col, {mat = PLAIN, sides = 8, steps = 8, loop = false} = {}) {
      const n = points.length, seg = loop ? n : n - 1, get = i => loop ? points[(i + n) % n] : points[cl(i, 0, n - 1)], rings = seg * steps;
      const on = x => { const i = min(x | 0, seg - 1), f = x - i, [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
      const frames = []; let side = null;
      for (let j = 0; j <= rings; j++) { const x = j / steps, p = on(x), t = unit(add(on(min(x + .02, seg)), on(max(x - .02, 0)), -1)); side = unit(side ? add(side, t, -(side[0] * t[0] + side[1] * t[1] + side[2] * t[2])) : cross(t, abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); frames.push([p, side, cross(t, side)]); }
      this.sheet(sides, rings, (u, v) => { const [p, s, q] = frames[Math.round(v * rings)], a = u * TAU, R = typeof r === 'function' ? r(v) : r; return add(add(p, s, cos(a) * R), q, sin(a) * R); }, col, {mat});
    }
    ring(R, r, col, o = {}) { this.tube(Array.from({length: 8}, (_, i) => [cos(i / 8 * TAU) * R, 0, sin(i / 8 * TAU) * R * (o.oval || 1)]), r, col, {mat: METAL, sides: 6, steps: 3, loop: true, ...o}); }
    disc(R, h, col, o = {}) { this.sheet(o.n || 20, 6, (u, v) => { const a = u * TAU, w = R * (1 + (o.wave ? o.wave * (sin(a * 3 + 1) + .6 * sin(a * 5)) : 0)), k = v < .5 ? 1 : 1 - (v - .5) * 2; return [cos(a) * w * k, v < .5 ? h * sin(v * PI) * .9 : h * (o.dish && k < .72 ? .62 : 1), sin(a) * w * k]; }, col, {mat: o.mat ?? METAL}); }
  }

  // ---- the rock: a low, weathered slab with a nearly level top
  const RX = .6, RZ = .43, TOP = .33;
  const rim = a => 1 + .055 * sin(2 * a + 1.1) + .045 * sin(3 * a + .4) + .025 * sin(5 * a + 2) + .012 * sin(9 * a);
  const reach = (x, z) => { const X = x / RX, Z = z / RZ; return pow(pow(abs(X), 2.5) + pow(abs(Z), 2.5), .4) / rim(Math.atan2(Z, X)); };
  const rockY = (x, z) => { const q = reach(x, z); return q >= 1 ? -.1 : (TOP + .1) * pow(1 - pow(q, 9), .42) - .1 + (.012 * sin(x * 9 + 1) + .01 * sin(z * 13 + x * 5)) * q * q; };
  function rock(m) {
    m.sheet(128, 44, (u, v) => {
      const a = u * TAU, q = 1 - pow(1 - v, 2.6), c = cos(a), s = sin(a), k = rim(a) / pow(pow(abs(c), 2.5) + pow(abs(s), 2.5), .4) * q, x = c * k * RX, z = s * k * RZ;
      const y = v === 1 ? -.1 : rockY(x, z), low = cl((.28 - y) / .3), out = low * (.05 + .035 * sin(y * 34 + a * 2) + .02 * sin(a * 11 + y * 9)); return [x * (1 + out), y, z * (1 + out)];
    }, hex('#8d9088'), {mat: ROCK, flip: true});
  }

  // ---- the sketchbook
  function book(m, kind) {
    const ringy = kind === 'rings', w = ringy ? .19 : .185, d = ringy ? .235 : .25, thick = .02;
    const cover = hex(ringy ? '#a98a5f' : '#47706b'), page = hex('#f4ecd6'), gap = ringy ? .012 : 0;
    const lift = u => ringy ? thick : thick * .55 + .017 * pow(sin(PI * pow(cl(u), .48)), .8) + .006 * (1 - u);
    for (const s of [-1, 1]) {
      m.at(move(s * (w / 2 + gap + .003), .005, 0), () => m.box(w + .012, .009, d + .016, .004, cover, {mat: ringy ? PAPER : CLOTH}));
      const top = (e = 0) => (u, v) => { const x = s < 0 ? 1 - u : u; return [s * (gap + x * w), .009 + lift(x) + e, (v - .5) * d]; };
      m.sheet(14, 4, top(), page, {mat: PAPER, art: s < 0 ? 'left' : 'under'});
      const edge = hex('#d8ccae'); // the block of pages below
      m.sheet(14, 1, (u, v) => [s * (gap + u * w), .009 + lift(u) * v, -d / 2], edge, {mat: PAPER, flip: s > 0});
      m.sheet(14, 1, (u, v) => [s * (gap + u * w), .009 + lift(u) * v, d / 2], edge, {mat: PAPER, flip: s < 0});
      m.sheet(6, 1, (u, v) => [s * (gap + w), .009 + lift(1) * v, (u - .5) * d], edge, {mat: PAPER, flip: s < 0});
    }
    // one loose page that the breeze can lift: the last number is its distance from the spine
    m.sheet(14, 8, (u, v) => [gap + u * w * .985, .0108 + lift(u), (v - .5) * d * .985], page, {mat: PAPER, art: 'right', loose: (u, v) => u * w * (.8 + .2 * v) + .0001});
    if (ringy) for (let i = 0; i < 11; i++) m.at(chain(move(0, .02, (i / 10 - .5) * d * .86), turnX(PI / 2)), () => m.ring(.021, .0022, hex('#5b5a55'), {sides: 5}));
    else { const red = hex('#b4553a'); m.sheet(2, 14, (u, v) => { const z = -d / 2 * (v * 1.42 - .1), over = max(0, -z - d / 2); return [(u - .5) * .009 + .004 + sin(v * 5) * .004, .0245 * (1 - cl(over / .03)) + .004, z]; }, red, {mat: CLOTH}); }
    // a pencil, resting beside the drawing
    m.at(chain(ringy ? move(.115, .038, .01) : move(-.1, .034, .0), turnY(ringy ? 1.95 : 1.15)), () => {
      const L = .15; m.tube([[-L / 2, 0, 0], [0, 0, 0], [L / 2 - .02, 0, 0]], .0046, hex(ringy ? '#3f6d5c' : '#c98b2f'), {sides: 6, steps: 2, mat: WOOD});
      m.tube([[L / 2 - .02, 0, 0], [L / 2 - .008, 0, 0], [L / 2, 0, 0]], v => mix(.0046, .0005, v), (u, v) => v > .7 ? hex('#2d2b2a') : hex('#dcb887'), {sides: 6, steps: 3});
      m.tube([[-L / 2 - .01, 0, 0], [-L / 2, 0, 0]], .0048, hex('#b46a5c'), {sides: 6, steps: 2});
    });
  }

  // ---- the letter
  function letter(m, kind) {
    const w = .2, d = .135, kraft = kind === 'twine', paper = hex(kraft ? '#c4a071' : '#efe4c9'), h = .011;
    m.at(move(0, h / 2, 0), () => m.box(w, h, d, .004, paper, {mat: PAPER}));
    // the flap comes down from the far edge to a soft point just past the middle
    const flap = (u, v) => { const half = (w / 2 - .003) * (1 - pow(v, 1.25) * .97); return [(u * 2 - 1) * half, h + .0035 - v * .001, d / 2 - .002 - v * d * .6]; };
    m.sheet(10, 10, flap, paper.map(x => x * .93), {mat: PAPER});
    m.tube(Array.from({length: 9}, (_, i) => { const k = i / 8 * 2 - 1, v = 1 - abs(k); return flap(k < 0 ? 0 : 1, v); }), .0011, paper.map(x => x * .58), {sides: 4, steps: 3, mat: PAPER});
    if (kraft) {
      const string = hex('#efe3c4'), y = h + .005;
      m.tube([[-w / 2 - .002, .002, .004], [-w / 2, y, .004], [0, y + .002, 0], [w / 2, y, -.003], [w / 2 + .002, .002, -.003]], .0024, string, {mat: CLOTH, sides: 6});
      m.tube([[-.02, .002, -d / 2 - .002], [-.02, y, -d / 2], [-.02, y + .002, 0], [-.02, y, d / 2], [-.02, .002, d / 2 + .002]], .0024, string, {mat: CLOTH, sides: 6});
      for (const s of [-1, 1]) m.tube([[-.02, y + .003, 0], [-.02 + s * .022, y + .012, .014], [-.02 + s * .036, y + .006, .002], [-.02 + s * .018, y + .006, -.007], [-.02, y + .004, 0]], .0022, string, {mat: CLOTH, sides: 6});
      // a sprig from the meadow, tucked under the string
      const green = hex('#5f8a4d'); m.tube([[-.06, y + .003, -.03], [0, y + .006, .004], [.06, y + .004, .028]], .0016, green, {sides: 5});
      for (let i = 0; i < 7; i++) m.at(chain(move(mix(-.03, .064, i / 6), y + .005, mix(-.012, .03, i / 6)), turnY((i % 2 ? 1.25 : -.45) + .3)), () => m.sheet(4, 5, (u, v) => [v * .026, .004 * sin(v * PI), (u - .5) * .013 * sin(PI * pow(cl(v, .02, 1), .7))], green.map(x => x * (.9 + i % 3 * .12))));
    } else m.at(move(0, h + .002, -.014), () => {
      m.disc(.02, .0065, hex('#a5372d'), {mat: WAX, wave: .06, dish: 1, n: 28});
      for (const [x, z, a] of [[0, .004, PI / 2], [-.004, -.003, 2.5], [.004, -.003, .64]]) m.at(chain(move(x, .0045, z), turnY(a)), () => m.sheet(4, 5, (u, v) => [v * .009 - .001, .0022 * sin(v * PI), (u - .5) * .006 * sin(PI * cl(v, .03, 1))], hex('#bd4a3c'), {mat: WAX}));
    });
  }

  // ---- four ideas for LinkedIn
  const brass = hex('#b58f4a');
  const WORK = {
    satchel: {at: [.315, 0, .115], turn: -.2, foot: [.185, .06], go(m) {
      const hide = hex('#8a5733'), dark = hide.map(x => x * .72), w = .32, h = .235, d = .09;
      m.at(chain(move(0, -.006, 0), p => p.map(x => x * 1.16), turnX(.13)), () => {
        m.at(move(0, h / 2, 0), () => m.box(w, h, d, .028, dark, {mat: LEATHER, n: 8}));
        const path = v => v < .3 ? [h + .004 + .008 * sin(v / .3 * PI), mix(d / 2 - .01, -d / 2 + .008, v / .3)] : [mix(h, h * .34, (v - .3) / .7), -d / 2 - .009 - .006 * sin((v - .3) / .7 * PI)];
        m.sheet(18, 20, (u, v) => { const x = u * 2 - 1, [y, z] = path(v), e = cl((v - .5) * 2); return [x * w * .505, y + e * .05 * pow(abs(x), 5), z + .012 * pow(abs(x), 6)]; }, hide, {mat: LEATHER});
        for (const s of [-1, 1]) {
          m.at(move(s * .085, h * .47, -d / 2 - .019), () => m.box(.026, h * .62, .007, .003, dark, {mat: LEATHER}));
          m.at(chain(move(s * .085, h * .33, -d / 2 - .025), turnX(PI / 2)), () => m.ring(.018, .003, brass, {oval: .8}));
        }
        m.tube([[-.05, h + .004, 0], [-.045, h + .035, 0], [0, h + .045, 0], [.045, h + .035, 0], [.05, h + .004, 0]], .0075, dark, {mat: LEATHER});
        m.tube([[w / 2 - .005, h * .86, 0], [w / 2 + .05, h * .75, -.03], [w / 2 + .07, .1, -.05], [w / 2 + .035, .02, -.075], [.08, .012, -.105], [-.06, .012, -.112], [-.15, .014, -.09], [-w / 2 - .02, .04, -.04], [-w / 2 - .02, h * .6, 0], [-w / 2 + .005, h * .86, 0]], .008, hide, {mat: LEATHER});
      });
    }},
    badge: {at: [.36, 0, .03], turn: -.2, foot: [.075, .1], go(m, y0) {
      const w = .135, d = .18;
      m.at(move(0, .006, 0), () => m.box(w, .011, d, .004, hex('#7d4f31'), {mat: LEATHER}));
      m.sheet(2, 2, (u, v) => [(u - .5) * (w - .022), .0125, (v - .5) * (d - .04) - .009], hex('#f6efdc'), {mat: PAPER, art: 'badge'});
      m.at(move(0, .014, d / 2 - .012), () => m.box(.034, .004, .008, .002, hex('#3c2a20')));
      m.at(chain(move(0, .017, d / 2 + .004), turnX(.2)), () => m.ring(.013, .0024, brass));
    }, cord(m) {
      // the cord loops over the slab and hangs off its near edge
      const g = [[.375, .14], [.44, .19], [.5, .1], [.49, -.04], [.42, -.17], [.3, -.26], [.2, -.33], [.13, -.385]], drop = [[.09, .2, -.475], [.1, .1, -.5], [.15, .09, -.5], [.18, .2, -.475]], back = [[.2, -.385], [.32, -.3], [.46, -.19], [.525, -.03], [.525, .11], [.45, .205], [.36, .14]];
      const on = ([x, z]) => [x, rockY(x, z) + .006, z]; m.tube([...g.map(on), ...drop, ...back.map(on)], .0052, hex('#466f6d'), {mat: CLOTH, sides: 6, steps: 6});
    }},
    tin: {at: [.36, 0, .05], turn: -.3, foot: [.1, .07], go(m) {
      const w = .185, d = .115, h = .052, skin = hex('#7b8f86'), card = hex('#f3ead2');
      m.at(move(0, .004, 0), () => m.box(w, .007, d, .003, skin, {mat: METAL}));
      for (const s of [-1, 1]) { m.at(move(s * w / 2, h / 2, 0), () => m.box(.005, h, d, .002, skin, {mat: METAL})); m.at(move(0, h / 2, s * d / 2), () => m.box(w, h, .005, .002, skin, {mat: METAL})); }
      m.at(chain(move(0, h, d / 2 + .003), turnX(.3)), () => { m.at(move(0, d / 2, 0), () => m.box(w + .004, d, .006, .003, skin, {mat: METAL})); m.at(move(0, d / 2, -.004), () => m.box(w - .02, d - .02, .003, .001, skin.map(x => x * 1.25), {mat: METAL})); });
      for (let i = 0; i < 7; i++) m.at(chain(move((i % 3 - 1) * .002, .044 + (i === 4 ? .03 : i % 3 * .004), -.038 + i * .011), turnX(-.24)), () => m.box(w - .022, .075, .0028, .001, i === 2 ? hex('#c9705a') : card.map(x => x * (.92 + i % 2 * .08)), {mat: PAPER}));
    }},
    stick: {at: [0, 0, 0], turn: 0, foot: null, go(m) {
      const wood = hex('#8b6844'), a = [.74, -.05, .1], b = [.36, .74, .24], on = k => a.map((v, i) => mix(v, b[i], k) + (i === 0 ? .012 * sin(k * 9) : i === 2 ? .008 * sin(k * 7 + 1) : 0));
      m.tube(Array.from({length: 9}, (_, i) => on(i / 8)), v => .0175 + .003 * sin(v * 23) + (v > .94 ? .006 : 0), (u, v) => v > .8 && v < .93 ? hex('#4d3626') : wood, {mat: WOOD, sides: 10, steps: 5});
      // one small badge for each stop along the way
      [['#e8c56c', .68], ['#7fc0a4', .56], ['#d9704f', .44]].forEach(([c, k], i) => m.at(chain(move(...add(on(k), [0, 0, -.017])), turnZ(.36), turnX(-PI / 2)), () => { m.disc(.026, .005, brass, {n: 24}); m.at(move(0, .0035, 0), () => m.disc([.02, .021, .02][i], .003, hex(c), {n: [24, 6, 5][i], mat: WAX})); }));
      m.tube([on(.86), add(on(.84), [.035, -.03, -.01]), add(on(.78), [.045, -.07, -.015]), add(on(.8), [.02, -.05, -.022]), on(.85)], .0045, hex('#5b3b26'), {mat: LEATHER, sides: 6});
    }}
  };

  function make(pick) {
    const m = new Mesh(), hits = {}, feet = [], bounds = (id, go) => { m.lo = [9, 9, 9]; m.hi = [-9, -9, -9]; go(); hits[id] = [m.lo, m.hi]; };
    rock(m);
    const put = (id, x, z, turn, foot, go) => { const y = foot ? rockY(x, z) + .001 : 0; if (foot) feet.push([x, z, ...foot, cos(turn), sin(turn), y, 0]); bounds(id, () => m.at(chain(move(x, y, z), turnY(turn)), () => go(m))); };
    put('book', -.225, .03, .16, [.19, .127], m => book(m, pick.book));
    put('letter', .1, -.2, -.3, [.1, .067], m => letter(m, pick.letter));
    const W = WORK[pick.work]; put('work', W.at[0], W.at[2], W.turn, W.foot, W.go);
    W.cord?.(m);
    while (feet.length < 4) feet.push([9, 9, .01, .01, 1, 0, 0, 0]);
    return {data: new Float32Array(m.v), count: m.v.length / 13, hits, feet: feet.slice(0, 4)};
  }

  // ---- pencil drawings and small print, drawn once
  function art() {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = 1024; c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024); c.lineCap = c.lineJoin = 'round';
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5;
    const line = (pts, w = 3, ink = '#4a4640') => { c.strokeStyle = ink; c.lineWidth = w; for (const pass of [0, 1]) { c.globalAlpha = pass ? .35 : .85; c.beginPath(); pts.forEach(([x, y], i) => { const p = [x + r() * 2.5, y + r() * 2.5]; if (!i) c.moveTo(...p); else { const q = pts[i - 1]; c.quadraticCurveTo((q[0] + x) / 2 + r() * 4, (q[1] + y) / 2 + r() * 4, ...p); } }); c.stroke(); } c.globalAlpha = 1; };
    const dot = (x, y, R, fill) => { if (fill) { c.fillStyle = fill; c.globalAlpha = .75; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.globalAlpha = 1; } line(Array.from({length: 13}, (_, i) => [x + cos(i / 12 * TAU) * R, y + sin(i / 12 * TAU) * R]), 3); };
    const on = (id, go) => { const [x, y, w, h] = ART[id]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); go(w, h); c.restore(); };
    // left page: a small screen, sketched, with notes beside it
    on('left', () => { line([[90, 60], [220, 60], [236, 78], [236, 330], [220, 348], [90, 348], [74, 330], [74, 78], [90, 60]], 4); line([[136, 78], [176, 78]], 4); for (const [x, y, k] of [[96, 104, '#d98f6d'], [162, 104, '#9dbb8d'], [96, 172, '#9dbb8d'], [162, 172, '#e2c274']]) { c.fillStyle = k; c.globalAlpha = .6; c.fillRect(x, y, 52, 52); c.globalAlpha = 1; line([[x, y], [x + 52, y], [x + 52, y + 52], [x, y + 52], [x, y]], 2.5); } for (const y of [252, 276, 300]) line([[98, y], [y === 300 ? 160 : 212, y]], 3); line([[246, 128], [292, 112]], 2.5); line([[280, 108], [292, 112], [284, 122]], 2.5); for (const y of [388, 408]) line([[74, y], [y === 408 ? 170 : 244, y]], 2.5, '#7b756a'); });
    // right page: a branching sprig, one bud for every idea that grew
    on('right', () => { line([[160, 410], [163, 330], [158, 240], [166, 150], [164, 70]], 5); for (const [y, x2, y2, k] of [[330, 250, 250, '#d98f6d'], [282, 74, 208, '#9dbb8d'], [222, 244, 150, '#e2c274'], [170, 92, 104, '#d98f6d']]) { line([[162, y], [(162 + x2) / 2 + (x2 > 162 ? 22 : -22), y - 26], [x2, y2 + 13]], 3.5); dot(x2, y2, 14, k); } dot(164, 56, 15, '#9dbb8d'); for (const y of [330, 282, 222, 170]) dot(162, y, 6, '#4a4640'); line([[60, 424], [270, 424]], 2.5, '#7b756a'); });
    on('under', () => { for (let y = 60; y < 390; y += 34) line([[44, y], [130 + (r() + .5) * 130, y]], 2.5, '#8b8579'); });
    on('badge', (w, h) => { c.fillStyle = '#7fa79a'; c.fillRect(0, 0, w, 84); c.fillStyle = '#fff8e6'; for (const x of [w / 2 - 34, w / 2, w / 2 + 34]) { c.beginPath(); c.arc(x, 42, 8, 0, TAU); c.fill(); } c.fillStyle = '#c98a68'; c.globalAlpha = .75; c.beginPath(); c.arc(w / 2, 172, 38, 0, TAU); c.fill(); c.beginPath(); c.ellipse(w / 2, 276, 72, 54, 0, PI, TAU); c.fill(); c.globalAlpha = 1; line([[60, 318], [240, 318]], 9); line([[92, 352], [208, 352]], 6, '#857e72'); });
    on('card', (w, h) => { line([[40, 70], [220, 70]], 9); line([[40, 110], [170, 110]], 5, '#857e72'); line([[40, 190], [250, 190]], 4, '#857e72'); dot(330, 80, 26, '#7fa79a'); });
    return cv;
  }

  const shaders = common => [common + `in vec3 v,nr,col;in vec4 ex;uniform vec4 at;uniform float air,stir;out vec3 N,V,k,L0;out vec4 e;
void main(){vec3 g=v,m=nr;
  if(ex.w>0.){float l=max(0.,sin(air*.9)*.5+sin(air*.37+1.)*.6-.35)*.55+stir*.5,a=l*(.35+ex.w*4.)+.012*sin(air*5.+v.z*22.)*l;g.y+=sin(a)*ex.w;g.x-=(1.-cos(a))*ex.w;m=vec3(m.x*cos(a)-m.y*sin(a),m.x*sin(a)+m.y*cos(a),m.z);}
  float c=cos(at.w),s=sin(at.w);L0=g;e=ex;k=col;N=vec3(m.x*c-m.z*s,m.y,m.x*s+m.z*c);g=vec3(g.x*c-g.z*s,g.y,g.x*s+g.z*c)*at.z;g+=vec3(at.x,land(at.xy),at.y);V=vec3(cx,eye,0.)-g;gl_Position=clip(g);}`,
  common + `in vec3 N,V,k,L0;in vec4 e;uniform vec4 at;uniform vec3 sunC,sky0;uniform sampler2D art;uniform vec4 foot[8];out vec4 f;
float n3(vec3 p){return (n(p.xy+p.z*1.7)+n(p.yz*1.03+p.x*1.3+9.)+n(p.zx*.97+p.y*1.9+4.))/3.;}
void main(){vec3 nn=normalize(N),vv=normalize(V),c=k;float m=floor(e.z+.5),gloss=.05;if(m!=1.&&dot(nn,vv)<0.)nn=-nn;
  vec3 L=normalize(vec3(sun.x*1.2,.95+sun.y*.5,-.45));float occ=1.,shadow=1.;
  if(m>.5&&m<1.5){ // weathered stone: broad stains, fine grain, pale lichen, moss where it meets the grass
    float a=n3(L0*5.),b=n3(L0*21.+3.),g=n3(L0*85.);c*=.72+.42*a+.22*(b-.5)+.2*(g-.5);c=mix(c,c*vec3(1.12,1.03,.88),smoothstep(.4,.7,n3(L0*3.+7.)));
    float li=smoothstep(.6,.66,n3(L0*13.+20.))*smoothstep(.44,.6,n3(L0*4.+2.));c=mix(c,vec3(.74,.76,.62),li*.55);
    float mo=smoothstep(.16,-.02,L0.y+(b-.5)*.22+(a-.5)*.2);c=mix(c,vec3(.27,.38,.17)*(.7+.6*g),mo*.85);c*=1.-.35*smoothstep(.47,.42,n(vec2(L0.x*3.+L0.z*7.,L0.y*40.)))*(1.-smoothstep(.2,.31,L0.y));
    vec3 h=vec3(n3(L0*26.),n3(L0*26.+5.),n3(L0*26.+11.))-.5;nn=normalize(nn+h*.5);
    float ca=cos(at.w),sa=sin(at.w);vec2 l=vec2(L.x*ca+L.z*sa,-L.x*sa+L.z*ca)/L.y;
    for(int i=0;i<4;i++){vec4 A=foot[i*2],B=foot[i*2+1];if(abs(L0.y-B.z)>.06)continue;
      for(int j=0;j<2;j++){vec2 q=L0.xz-A.xy+(j==0?vec2(0.):l*.022);q=vec2(q.x*B.x+q.y*B.y,-q.x*B.y+q.y*B.x);vec2 d=abs(q)-A.zw;float s=length(max(d,0.))+min(max(d.x,d.y),0.);if(j==0)occ*=mix(.5,1.,smoothstep(-.005,.035,s));else shadow*=mix(.35,1.,smoothstep(-.008,.01,s));}}
    occ*=mix(.35,1.,smoothstep(-.04,.2,L0.y));}
  else{ occ=mix(.4,1.,smoothstep(-.02,.13,L0.y));
    if(e.x<1.5)c*=texture(art,e.xy).rgb;
    float g=n3(L0*150.);
    if(m==2.)c*=.95+.1*g;
    else if(m==3.){c*=.72+.35*n3(L0*28.)+.25*g;gloss=.16;if(e.x>1.5){vec2 u=vec2(e.x-2.,e.y),w=fwidth(u);vec2 b=min(u,1.-u);float edge=min(b.x,b.y);if(max(w.x,w.y)<.03)c=mix(c,vec3(.86,.72,.5),smoothstep(.012,.0,abs(edge-.055))*step(.4,fract((b.x<b.y?u.y:u.x)*22.))*.6);}}
    else if(m==4.){c*=.86+.28*(.5+.5*sin(L0.x*900.)*sin(L0.z*900.))*step(fwidth(L0.x)*900.,2.)+.05*g;}
    else if(m==5.){c*=.8+.35*n3(L0*30.);gloss=.6;}
    else if(m==6.){c*=.78+.4*n(vec2(e.x*9.,e.y*26.));gloss=.08;}
    else if(m==7.)gloss=.45;}
  float d=dot(nn,L)*.5+.5,rim=pow(1.-max(dot(nn,vv),0.),4.);
  vec3 lightC=mix(mix(vec3(1.),sunC,.45),vec3(.62,.86,.9),night),amb=mix(vec3(.5),sky0,.35)*mix(1.,.95,night);
  c=(c*(lightC*d*d*shadow*.95+amb*.55)+lightC*(rim*.05+gloss*shadow*pow(max(dot(reflect(-L,nn),vv),0.),22.)))*occ;
  vec3 dim=mix(vec3(1.),lit(at.xy),.6);c*=mix(dim,vec3(dot(dim,vec3(.33))),.55);f=vec4(haze(c,at.y),1.);}`];

  return class Things {
    static shaders = shaders; static make = make; static radius = [RX, RZ];
    constructor(g, prog, view) {
      Object.assign(this, {g, prog, view, buf: g.createBuffer(), vao: g.createVertexArray(), stir: 0, near: null, open: null});
      g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, this.buf);
      for (const [name, n, off] of [['v', 3, 0], ['nr', 3, 12], ['col', 3, 24], ['ex', 4, 36]]) { const l = g.getAttribLocation(prog.thing.p, name); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 52, off); }
      g.bindVertexArray(null); this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, art()); g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const any = g.getExtension('EXT_texture_filter_anisotropic'); if (any) g.texParameterf(g.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      this.links();
    }
    set(pick) { const {g} = this; Object.assign(this, make(pick)); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, this.data, g.STATIC_DRAW); }
    // A label appears after the mouse has rested for half a second, or at once with the keyboard. On a touch screen
    // the first tap shows the label, and a tap on the label (or a second tap on the object) opens the link.
    links() {
      const tag = this.tag = document.createElement('a'); tag.className = 'thing-label'; tag.tabIndex = -1; tag.target = '_blank'; tag.rel = 'noopener'; tag.append(document.createElement('b'), document.createElement('span'));
      let wait, leave, touch = false; const mail = l => l.mail.join('@');
      const href = l => l.url || 'mai' + 'lto:' + mail(l);
      const show = q => { clearTimeout(leave); clearTimeout(wait); this.open = q; tag.firstChild.textContent = q.link.name; tag.lastChild.textContent = q.link.note || mail(q.link); tag.href = href(q.link); if (q.link.mail) tag.removeAttribute('target'); else tag.target = '_blank'; tag.classList.add('open'); this.changed?.(); };
      const hide = () => { clearTimeout(wait); this.open = null; tag.classList.remove('open'); }, later = () => { clearTimeout(wait); clearTimeout(leave); leave = setTimeout(hide, 350); };
      // A finger gets the object nearest to it, so the areas have no gaps and never overlap
      const tap = e => { const box = this.view.getBoundingClientRect(), q = this.nearest(e.clientX - box.left, e.clientY - box.top); if (this.picked !== q) present(q); };
      // On a touch screen a tap only ever opens the card. The one way out of the page is the card itself.
      const card = this.card = document.createElement('div'), name = document.createElement('b'), note = document.createElement('span'), go = document.createElement('a'); let since = 0;
      card.className = 'rock-card'; card.setAttribute('role', 'group'); go.className = 'go'; go.rel = 'noopener'; card.append(name, note, go); card.inert = true; this.view.append(card);
      const present = q => { hide(); this.picked = q; since = performance.now(); const l = q.link, says = l.mail ? 'Write an email' : `View ${l.name} profile`; name.textContent = l.name; note.textContent = l.note || mail(l); go.setAttribute('aria-label', l.mail ? says : says + ' (opens in a new tab)'); go.href = href(l); if (l.mail) go.removeAttribute('target'); else go.target = '_blank'; card.setAttribute('aria-label', l.name); card.inert = false; card.classList.add('open'); this.changed?.(); };
      const dismiss = this.dismiss = () => { this.picked = null; card.inert = true; card.classList.remove('open'); this.changed?.(); };
      go.addEventListener('click', e => { if (performance.now() - since < 400) e.preventDefault(); }); // the second half of a double tap is not a choice
      addEventListener('keydown', e => e.key === 'Escape' && dismiss()); addEventListener('pointerdown', e => { if (this.picked && !e.target.closest('.rock-card,.rock-zone,.thing')) dismiss(); });
      // A phone may hand a tap that lands beside a link to that link, so what counts is the last finger or mouse anywhere on the page
      addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true); addEventListener('keydown', () => { touch = false; }, true);
      const finger = matchMedia('(pointer:coarse)');
      this.areas = Object.entries(LINKS).map(([id, link]) => {
        const el = document.createElement('a'), q = {id, link, el}; el.className = 'thing'; el.setAttribute('aria-label', link.mail ? 'Send me an email' : `${link.name}: ${link.note}`); el.href = link.url || '#'; el.rel = 'noopener'; el.draggable = false; if (link.url) el.target = '_blank';
        // With a finger there is no link here at all, only something to tap, so no browser can follow it by mistake
        const fit = () => { if (finger.matches) { el.removeAttribute('href'); el.removeAttribute('target'); el.setAttribute('role', 'button'); el.tabIndex = 0; } else { el.href = link.url || '#'; if (link.url) el.target = '_blank'; el.removeAttribute('role'); el.removeAttribute('tabindex'); } }; fit(); finger.addEventListener('change', fit);
        el.addEventListener('keydown', e => { if (finger.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); present(q); go.focus(); } });
        el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; this.near = id; clearTimeout(leave); if (this.open === q) return; if (this.open) hide(); wait = setTimeout(show, 500, q); });
        el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.near = null; later(); } });
        el.addEventListener('focus', () => { if (el.matches(':focus-visible') && !touch) show(q); }); el.addEventListener('blur', later);
        el.addEventListener('click', e => {
          if (touch || finger.matches) { e.preventDefault(); tap(e); } else if (link.mail) { e.preventDefault(); location.href = href(link); } });
        this.view.append(el); return q;
      });
      // On a touch screen the whole rock and a little grass around it take taps. This lies under the flowers, so they keep theirs.
      const zone = this.zone = document.createElement('div'); zone.className = 'rock-zone'; this.view.insertBefore(zone, this.view.querySelector('.bloom')); zone.addEventListener('click', tap);
      tag.addEventListener('pointerenter', () => clearTimeout(leave)); tag.addEventListener('pointerleave', e => e.pointerType === 'mouse' && later()); this.view.append(tag);
      addEventListener('keydown', e => e.key === 'Escape' && hide()); addEventListener('pointerdown', e => { if (this.open && !e.target.closest('.thing,.thing-label,.rock-zone')) hide(); });
    }
    // the object whose outline is closest; where two are equally close, the nearer middle wins
    nearest(x, y) { let best, least = 1e9; for (const q of this.areas) { const [l, t, r, b] = q.tight, v = hypot(max(l - x, 0, x - r), max(t - y, 0, y - b)) + hypot(x - (l + r) / 2, y - (t + b) / 2) * .35; if (v < least) { least = v; best = q; } } return best; }
    draw(use, place, t) {
      const {g} = this, u = use('thing', this.vao); this.place = place; this.stir += ((this.near === 'book' ? .55 : 0) - this.stir) * .03;
      g.uniform4f(u.at, place.x, place.d, place.size, place.turn); g.uniform1f(u.air, t); g.uniform1f(u.stir, this.stir); g.uniform4fv(u.foot, this.feet.flat());
      g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.art, 3); g.activeTexture(g.TEXTURE0); g.drawArrays(g.TRIANGLES, 0, this.count);
    }
    track(screen, land, W, H) {
      const {x, d, size, turn} = this.place, c = cos(turn), s = sin(turn), y0 = land(x, d);
      for (const q of this.areas) {
        const [lo, hi] = this.hits[q.id], X = [], Y = [];
        for (let i = 0; i < 8; i++) { const a = i & 1 ? hi[0] : lo[0], b = i & 2 ? hi[1] : lo[1], e = i & 4 ? hi[2] : lo[2], [px, py] = screen(x + (a * c - e * s) * size, y0 + b * size, d + (a * s + e * c) * size); X.push(px); Y.push(py); }
        let l = min(...X), r = max(...X), t = min(...Y), b = max(...Y); q.tight = [l, t, r, b]; const coarse = matchMedia('(pointer:coarse)').matches, least = coarse ? 44 : 24, gx = max(0, least - r + l) / 2, gy = max(0, least - b + t) / 2; l -= gx; r += gx; t -= gy; b += gy;
        q.top = t; Object.assign(q.el.style, {width: r - l + 'px', height: b - t + 'px', transform: `translate(${l.toFixed(1)}px,${t.toFixed(1)}px)`});
        if (q === this.open) { const w = this.tag.offsetWidth, h = this.tag.offsetHeight, under = !coarse && q.id === 'letter' && b + h + 14 < H, top = coarse ? min(...this.areas.map(a => a.top ?? t)) : t; // the label never covers another object
          this.tag.style.transform = `translate(${cl((l + r - w) / 2, 10, W - w - 10)}px,${under ? b + 6 : max(8, top - h - 6)}px)`; }
      }
      const T = this.areas.map(q => q.tight), [rl] = screen(x - RX * size, y0, d), [rr] = screen(x + RX * size, y0, d), [, foot] = screen(x, y0, d - RZ * size), L = max(0, min(rl, ...T.map(q => q[0])) - 16), R = min(W, max(rr, ...T.map(q => q[2])) + 16), U = min(...T.map(q => q[1])) - 20, D = min(H, max(foot, ...T.map(q => q[3])) + 16);
      if (this.picked) { const w = this.card.offsetWidth, h = this.card.offsetHeight, [l, , r] = this.picked.tight; this.card.style.setProperty('--at', `translate(${cl((l + r - w) / 2, 12, W - w - 12)}px,${max(8, U - 2 - h)}px)`); }
      Object.assign(this.zone.style, {width: R - L + 'px', height: D - U + 'px', transform: `translate(${L.toFixed(1)}px,${U.toFixed(1)}px)`});
    }
  };
})();
