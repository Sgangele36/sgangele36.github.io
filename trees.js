// Five original trees for the field, grown from numbers when the page opens. No models, no image files.
// Every tree is a real mesh: a fluted trunk, limbs that reach for each mass of foliage, and leaf sprays around those masses.
// Shade inside the crown is worked out once per leaf spray for five sun directions, so light costs almost nothing per frame.
//
//   GROVE.shaders(common)                       {leaf: [vs, fs], wood: [vs, fs]}, built on the field's own `common` GLSL
//   new Grove(gl, prog, seed)                   prog.leaf and prog.wood are {p, u}, as the field's build() returns them
//   grove.plant([[x, depth, height, 'oak']...]) can be called again at any time
//   grove.draw(use, when)                       use(kind, vao) binds and returns uniforms, when = [morning, evening, night] weights
//   GROVE.ground, grove.shadow(u)               the soft shade under each tree, for the grass and ground shaders
//
// Sizes are shares of the tree's height. The base is at 0, y is up, and the viewer looks along +z.
{
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const V = {add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(...a), unit: a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, k) => a.map((v, i) => mix(v, b[i], k))};
const random = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// ---- the five trees
// leaf: colours in shadow, in half light and in full light, for morning, evening and night. bark: dark and light.
// clumps: [x, y, z, half width, half height, half depth]. limbs run from the trunk to each clump.
const TREES = {
  oak: {name: 'Broad oak', note: 'Low and wide on a stout, fluted trunk. Heavy limbs show between separate domes of lobed leaves.', seed: 11, wide: 1.4,
    leaf: [['#1c4a30', '#4b8b35', '#b4d65a'], ['#59331d', '#a8642a', '#f4b95c'], ['#0b2c34', '#1f5a50', '#78b795']], bark: ['#3d3730', '#a39781'], style: [1, 0, 0, 14],
    trunk: {path: [[0, -.02, 0], [.012, .1, 0], [-.012, .21, .01], [.012, .33, 0], [.03, .46, .01], [.02, .62, 0]], r: [.094, .078, .072, .072, .05, .022], flare: .85, lobes: 5, flute: .13, twist: 2},
    fork: [.4, .68], limb: [.036, .5], cards: 900, size: .072, spread: .92, droop: .1,
    clumps: [[.03, .85, .02, .22, .13, .2], [-.29, .74, .08, .18, .115, .18], [.34, .72, .08, .19, .115, .18], [-.57, .53, -.03, .16, .1, .16], [.61, .55, .02, .155, .1, .16], [-.2, .59, -.25, .19, .115, .15], [.2, .55, -.27, .2, .115, .15], [.05, .69, .27, .24, .13, .16], [-.36, .5, .24, .15, .09, .15], [.38, .47, -.18, .12, .07, .12]]},
  cedar: {name: 'Tiered cedar', note: 'Flat shelves of needles on a leaning rust-red trunk, with clear sky between the layers.', seed: 23, wide: 1.05,
    leaf: [['#123f3d', '#2f7660', '#93c795'], ['#3d3a2c', '#84703a', '#e0b968'], ['#08262f', '#184b4c', '#62a290']], bark: ['#4a2a20', '#b9785a'], style: [0, 1, 0, 9],
    trunk: {path: [[-.05, -.02, 0], [-.035, .12, 0], [.02, .3, .01], [.055, .5, .01], [.03, .7, 0], [-.01, .86, 0], [-.005, .95, 0]], r: [.062, .048, .042, .035, .025, .014, .006], flare: .8, lobes: 4, flute: .07, twist: 1},
    fork: [.32, .97], limb: [.022, .1], flat: 1, cards: 980, size: .052, spread: .95, droop: .25,
    clumps: [[0, .955, 0, .1, .034, .1], [-.13, .855, -.02, .17, .032, .14], [.17, .765, .02, .19, .034, .16], [-.2, .665, .02, .23, .036, .18], [.27, .565, -.02, .25, .036, .19], [-.25, .455, -.03, .26, .036, .19], [.3, .37, .05, .17, .03, .14], [.05, .665, -.17, .1, .026, .08]]},
  birch: {name: 'Silver trio', note: 'Three pale stems from one root, marked with dark bands, under a light crown of coin-shaped leaves.', seed: 37, wide: .9,
    leaf: [['#3c6d2e', '#83ac3c', '#e3ea82'], ['#8a4a1c', '#d38d2e', '#ffdc7c'], ['#12403f', '#36736a', '#9fd0a6']], bark: ['#8f8b80', '#f3eedf'], style: [0, 0, 1, 5],
    trunk: {path: [[0, -.02, 0], [.01, .1, 0], [.03, .3, -.01], [.02, .52, 0], [.04, .74, 0], [.03, .9, 0]], r: [.04, .031, .027, .022, .014, .005], flare: .7, lobes: 3, flute: .03, twist: 0},
    more: [{path: [[-.02, -.02, .01], [-.055, .1, .01], [-.12, .3, .03], [-.2, .5, .02], [-.235, .68, .02], [-.25, .8, .02]], r: [.034, .027, .023, .018, .011, .004]}, {path: [[.03, -.02, -.02], [.065, .09, -.03], [.15, .26, -.07], [.2, .44, -.08], [.27, .58, -.07], [.29, .7, -.07]], r: [.03, .024, .02, .016, .01, .004]}],
    fork: [.45, .92], limb: [.011, .3], cards: 820, size: .056, spread: 1.12, droop: -.25,
    clumps: [[.03, .91, .01, .125, .085, .12], [-.08, .81, -.08, .13, .08, .11], [.15, .79, .06, .13, .08, .12], [-.25, .8, .03, .115, .075, .11], [-.33, .65, -.02, .115, .075, .11], [-.17, .63, .12, .13, .08, .1], [.01, .66, -.13, .12, .07, .1], [.3, .68, -.06, .125, .08, .12], [.38, .54, -.09, .105, .065, .1], [.17, .56, -.14, .11, .065, .09], [.12, .62, .15, .13, .075, .1], [-.27, .51, -.07, .09, .055, .08]]},
  linden: {name: 'Bell linden', note: 'A tall, full bell of overlapping skirts, thick with heart-shaped leaves down to a short dark trunk.', seed: 41, wide: .75,
    leaf: [['#1a4a2a', '#3f8440', '#a2d06c'], ['#5b2a1e', '#a9502c', '#f3a058'], ['#0a2a31', '#1c5449', '#74b38c']], bark: ['#33302f', '#8b8178'], style: [.7, 0, 0, 11],
    trunk: {path: [[0, -.02, 0], [0, .08, 0], [.01, .2, 0], [0, .4, 0], [.01, .65, 0], [0, .88, 0]], r: [.058, .047, .043, .034, .02, .006], flare: .9, lobes: 6, flute: .09, twist: .8},
    fork: [.2, .8], limb: [.02, .35], cards: 1050, size: .066, spread: .95, droop: -.35,
    clumps: [[0, .93, 0, .085, .08, .085], [-.075, .8, -.05, .125, .09, .12], [.085, .775, .03, .125, .095, .12], [-.14, .64, .03, .145, .1, .14], [.13, .615, -.07, .15, .1, .13], [-.01, .665, -.13, .13, .09, .1], [.02, .65, .14, .15, .1, .11], [-.215, .465, -.01, .145, .1, .14], [-.06, .48, -.19, .15, .095, .11], [.215, .44, .01, .15, .1, .14], [.1, .455, -.18, .13, .09, .1], [.0, .47, .2, .18, .1, .11], [-.2, .315, -.07, .13, .07, .12], [.03, .32, -.2, .15, .07, .1], [.23, .3, -.05, .12, .065, .12], [.02, .32, .17, .2, .075, .12]]},
  wind: {name: 'Windswept willow', note: 'Shaped by years of wind. A twisted trunk leans one way and silvery narrow leaves stream after it.', seed: 53, wide: 1.25, turn: .45,
    leaf: [['#2f5647', '#6f9a6a', '#cfe0a8'], ['#66402a', '#b67c42', '#f7cf88'], ['#0f3540', '#336a6a', '#a3cfc0']], bark: ['#443a35', '#a08c7c'], style: [.85, 0, 0, 8],
    trunk: {path: [[-.22, -.02, 0], [-.235, .1, 0], [-.19, .22, .02], [-.1, .33, .01], [-.05, .45, -.01], [.02, .58, 0], [.13, .7, 0]], r: [.084, .066, .06, .056, .045, .03, .013], flare: .8, lobes: 4, flute: .16, twist: 7},
    fork: [.45, .97], limb: [.028, -.15], cards: 1040, size: .07, spread: 1, droop: -.6, stream: .7,
    clumps: [[.02, .87, .01, .2, .1, .17], [-.19, .74, .02, .15, .09, .15], [.25, .84, -.02, .19, .085, .16], [.46, .72, .03, .18, .08, .15], [.12, .7, -.19, .19, .085, .13], [.14, .72, .2, .2, .085, .13], [.36, .61, -.13, .17, .075, .13], [.63, .59, -.01, .14, .06, .12], [-.07, .58, -.13, .12, .065, .1], [.42, .53, .15, .13, .06, .11]]},
  cherry: {name: 'Cherry blossom', note: 'One for Washington, D.C. A dark, low-forking trunk under a wide, pale pink canopy, letting go of a few petals.', seed: 67, wide: 1.4, petals: 44, boughs: 1,
    leaf: [['#b06a86', '#f0a9bf', '#fff0f1'], ['#9c4a66', '#f2929f', '#ffe2d2'], ['#4a4a72', '#a285aa', '#f0cfe0']], bark: ['#2c2226', '#83696a'], style: [.35, 0, .28, 6],
    trunk: {path: [[-.01, -.02, 0], [.0, .07, 0], [.025, .16, 0], [.01, .25, .01], [-.02, .36, 0], [-.01, .5, 0]], r: [.066, .053, .049, .042, .029, .012], flare: .75, lobes: 4, flute: .09, twist: 2.5},
    more: [{path: [[.015, .12, 0], [.09, .23, -.03], [.2, .35, -.06], [.31, .47, -.08], [.4, .56, -.08]], r: [.04, .036, .029, .02, .009], lobes: 3, bare: 1}, {path: [[0, .13, .01], [-.09, .24, .03], [-.21, .35, .02], [-.33, .46, .01], [-.42, .55, 0]], r: [.036, .032, .026, .018, .008], lobes: 3, bare: 1}],
    fork: [.45, 1], limb: [.018, .25], cards: 1040, size: .062, spread: 1, droop: -.15,
    clumps: [[0, .86, 0, .2, .1, .18], [-.23, .79, .05, .19, .095, .17], [.25, .77, -.04, .2, .095, .18], [-.45, .66, 0, .17, .085, .15], [.47, .65, -.07, .18, .085, .16], [-.12, .7, -.21, .19, .09, .13], [.13, .69, -.23, .18, .085, .12], [.05, .7, .21, .23, .09, .14], [-.62, .52, .02, .1, .06, .1], [.63, .51, -.05, .11, .06, .11], [-.33, .57, -.17, .14, .065, .11], [.33, .55, -.21, .14, .065, .11]]}
};
const IDS = Object.keys(TREES); // the five to choose from, then the one cherry

// ---- shade: how much light reaches a point from each of five directions, through the ellipsoids of foliage
const SUNS = [[-1, 1.1, -1], [1, 1.1, -1], [-1, 1.1, 1], [1, 1.1, 1], [0, 1, 0]].map(V.unit);
const thick = (p, d, clumps) => { let sum = 0; for (const c of clumps) {
  const o = [(p[0] - c[0]) / c[3], (p[1] - c[1]) / c[4], (p[2] - c[2]) / c[5]], e = [d[0] / c[3], d[1] / c[4], d[2] / c[5]], A = V.dot(e, e), B = V.dot(o, e), D = B * B - A * (V.dot(o, o) - 1);
  if (D > 0) { const q = Math.sqrt(D), a = Math.max(0, (-B - q) / A), b = (-B + q) / A; if (b > a) sum += b - a; } } return sum; };
const lightAt = (p, clumps, k) => SUNS.map(d => Math.exp(-thick(p, d, clumps) * k));

// ---- wood
const along = (path, u) => { const n = path.length - 1, x = cl(u) * n, i = Math.min(x | 0, n - 1), f = x - i, a = path[Math.max(i - 1, 0)], b = path[i], c = path[i + 1], d = path[Math.min(i + 2, n)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
const widthAt = (r, u) => { const x = cl(u) * (r.length - 1), i = Math.min(x | 0, r.length - 2); return mix(r[i], r[i + 1], x - i); };
function tube(out, path, radii, rings, sides, o, clumps) {
  const start = out.v.length / 14; let side = null, run = 0, last = null;
  const base = path[0];
  for (let j = 0; j <= rings; j++) {
    const u = o.flare ? Math.pow(j / rings, 1.35) : j / rings, p = along(path, u), t = V.unit(V.sub(along(path, u + .01), along(path, u - .01)));
    if (last) run += V.len(V.sub(p, last)); last = p;
    side = V.unit(side ? V.add(side, t, -V.dot(side, t)) : V.cross(t, Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1])); const up = V.cross(t, side), r = widthAt(radii, u);
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * TAU, h = Math.max(0, p[1] - base[1]), foot = o.flare ? Math.exp(-h / .045) * o.flare : 0, lobe = .5 + .5 * Math.cos(a * (o.lobes || 1) + 1 + (o.twist || 0) * u);
      const rr = r * (1 + foot * (.35 + 1.1 * lobe * lobe) + (o.flute || 0) * (lobe * 2 - 1) * (1 - u * .6)), dir = V.add(V.add([0, 0, 0], side, Math.cos(a)), up, Math.sin(a));
      const n = V.unit(V.add(V.add(dir, V.cross(dir, t), (o.flute || 0) * 2.2 * Math.sin(a * (o.lobes || 1) + 1 + (o.twist || 0) * u)), [0, 1, 0], foot * .5)), q = V.add(p, dir, rr), L = lightAt(V.add(q, dir, .01), clumps, 7);
      out.v.push(...q, ...n, i / sides, run, r, ...L);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const k = start + j * (sides + 1) + i, m = k + sides + 1; out.i.push(k, k + 1, m, k + 1, m + 1, m); }
}
// ---- finer wood, for a tree that stands right in front of you. The trunk and its limbs are pulled onto one shared
// surface, so a limb swells out of the trunk instead of being pushed into it, and the bark's broad ridges are real shape.
function fineWood(parts, clumps) {
  const out = {v: [], i: []}, [stem] = parts, steps = 24, spine = Array.from({length: steps + 1}, (_, k) => along(stem.path, k / steps)), y0 = stem.path[0][1], y1 = spine[steps][1];
  const limbs = parts.filter(p => p.limb).map(p => ({p, pts: Array.from({length: 7}, (_, k) => [...along(p.path, k / 6), widthAt(p.radii, k / 6) * (1 + .5 * Math.pow(1 - k / 6, 5))])}));
  const heart = y => { const x = cl((y - y0) / (y1 - y0)) * steps, i = Math.min(x | 0, steps - 1), a = spine[i], b = spine[i + 1]; return [mix(a[0], b[0], x - i), mix(a[2], b[2], x - i), (i + x - i) / steps]; };
  const soft = (r, u) => (widthAt(r, u - .07) + widthAt(r, u) * 2 + widthAt(r, u + .07)) / 4;
  // the trunk's own outline: buttressed roots, slow flutes, and a dozen uneven ridges
  const girth = (y, a, u) => { const h = Math.max(0, y - y0), foot = Math.exp(-h / .05) * stem.o.flare, tw = stem.o.twist * u, l = .5 + .5 * Math.cos(a * stem.o.lobes + 1 + tw), root = Math.pow(l, 1.6) * (.75 + .35 * Math.sin(a * 2 + .7));
    const w = a + tw / stem.o.lobes + .12 * Math.sin(y * 21 + a * 2), rib = Math.pow(Math.abs(Math.sin(w * 6.5 + .5 * Math.sin(y * 13 + a))), .7) - .6;
    return soft(stem.radii, u) * (1 + foot * (.3 + 1.15 * root) + stem.o.flute * (l * 2 - 1) * (1 - u * .6) + .035 * Math.sin(a * 2 + y * 17) + .03 * rib * (1 - foot * .4)); };
  const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const trunkAt = p => { const [x, z, u] = heart(p[1]), dx = p[0] - x, dz = p[2] - z; return (Math.hypot(dx, dz) - girth(p[1], Math.atan2(dz, dx), u)) * .9 + Math.max(0, p[1] - y1); };
  for (const l of limbs) { l.seg = new Float64Array(l.pts.slice(1).flatMap((b, i) => { const a = l.pts[i], e = V.sub(b, a); return [...a, ...e, 1 / (V.dot(e, e) + 1e-9), b[3] - a[3]]; })); l.mid = l.pts[3]; l.far = Math.max(...l.pts.map(q => V.len(V.sub(q, l.mid)) + q[3])); }
  const limbAt = (l, p) => { const s = l.seg; let m = 9; for (let i = 0; i < s.length; i += 9) { const a = p[0] - s[i], b = p[1] - s[i + 1], c = p[2] - s[i + 2], f = cl((a * s[i + 4] + b * s[i + 5] + c * s[i + 6]) * s[i + 7]), x = a - s[i + 4] * f, y = b - s[i + 5] * f, z = c - s[i + 6] * f, d = Math.sqrt(x * x + y * y + z * z) - s[i + 3] - s[i + 8] * f; if (d < m) m = d; } return m; };
  const add = (rings, sides, at, K, tall, near, own) => { // near = the parts this one can melt into; own = this part's own distance
    const start = out.v.length / 15, reach = .13;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
      const [c, q0, run] = at(j / rings, i / sides * TAU), by = near.filter(f => f(q0) < reach), field = p => by.reduce((m, f) => join(m, f(p), .045), own(p)); let q = q0, n = V.unit(V.sub(q0, c));
      for (let s = by.length ? 0 : 4; s < 5; s++) { const e = .0015, d = field(q), g = V.unit([field([q[0] + e, q[1], q[2]]) - d, field([q[0], q[1] + e, q[2]]) - d, field([q[0], q[1], q[2] + e]) - d]); n = g; if (s < 4) q = V.add(q, g, -Math.max(-.03, Math.min(.03, d))); }
      // where another part covers this one, sink out of its way; the two trade places exactly along the join
      const gap = own(q) - Math.min(9, ...by.map(f => f(q))), seam = Math.exp(-Math.abs(gap) / .008); q = V.add(q, n, -cl((gap - .001) / .015) * .012);
      out.v.push(...q, ...n, i / sides * K, run / tall, K, ...lightAt(V.add(q, n, .012), clumps, 7), seam);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const k = start + j * (sides + 1) + i, m = k + sides + 1; out.i.push(k, m, k + 1, k + 1, m, m + 1); }
    if (rings > 20) { // let the crown's shade fade down the trunk instead of ending in a line
      const w = sides + 1, was = out.v.slice(start * 15); for (let j = 0; j <= rings; j++) for (let i = 0; i < w; i++) for (let c = 9; c < 14; c++) { let sum = 0, all = 0; for (let s = -14; s <= 14; s++) { const q = j + s; if (q < 0 || q > rings) continue; const m = 15 - Math.abs(s); sum += was[(q * w + i) * 15 + c] * m; all += m; } out.v[(start + j * w + i) * 15 + c] = sum / all; }
    }
  };
  const fields = limbs.map(l => p => Math.hypot(p[0] - l.mid[0], p[1] - l.mid[1], p[2] - l.mid[2]) - l.far > .13 ? 9 : limbAt(l, p));
  add(64, 78, (u, a) => { const y = mix(y0, y1, Math.pow(u, 1.15)), [x, z, w] = heart(y), r = girth(y, a, w); return [[x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], y]; }, 28, .062, fields, trunkAt);
  limbs.forEach((l, k) => { let side = null, run = 0, last = null; const frames = Array.from({length: 13}, (_, j) => { const u = j / 12, p = along(l.p.path, u), t = V.unit(V.sub(along(l.p.path, u + .01), along(l.p.path, u - .01))); if (last) run += V.len(V.sub(p, last)); last = p; side = V.unit(side ? V.add(side, t, -V.dot(side, t)) : V.cross(t, Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1])); return {p, side, up: V.cross(t, side), run, r: widthAt(l.p.radii, u)}; });
    add(12, 14, (u, a) => { const f = frames[Math.round(u * 12)]; return [f.p, V.add(V.add(f.p, f.side, Math.cos(a) * f.r), f.up, Math.sin(a) * f.r), f.run + k * .37]; }, 12, .062, [trunkAt, ...fields.filter((_, i) => i !== k)], fields[k]); });
  for (const p of parts) if (!p.limb && p !== stem) { const t = {v: [], i: []}, base = out.v.length / 15; tube(t, p.path, p.radii, p.rings, p.sides + 2, p.o, clumps); for (let i = 0; i < t.v.length; i += 14) { const w = t.v.slice(i, i + 14); out.v.push(...w.slice(0, 6), w[6] * 4, w[7] / .06, 4, ...w.slice(9, 14), 0); } for (const i of t.i) out.i.push(base + i); }
  return out;
}
// ---- a whole tree. far = the light version for distance: same shape, fewer and larger sprays.
function grow(id, far = false, fine = false) {
  const T = TREES[id], r = random(T.seed * 977 + 5), wood = {v: [], i: []}, leaf = {v: [], i: []}, C = T.clumps, stems = [T.trunk, ...(T.more || [])], parts = [];
  const put = (path, radii, rings, sides, o, limb) => fine ? parts.push({path, radii, rings, sides, o, limb}) : tube(wood, path, radii, rings, sides, o, C);
  stems.forEach((s, i) => put(s.path, s.r, far ? 7 : i ? 11 : 16, far ? 6 : i ? 9 : 15, {...T.trunk, ...s, flare: s.bare ? 0 : T.trunk.flare}));
  for (const [i, c] of C.entries()) {
    // each clump hangs from the closest stem, at a height a little below itself
    let best = null; const hub = [c[0] * .9, c[1] - c[4] * .35, c[2] * .9];
    for (const s of stems) for (let u = T.fork[0]; u <= T.fork[1]; u += .03) { const p = along(s.path, u), d = V.sub(hub, p), rise = d[1] / (Math.hypot(d[0], d[2]) + .02), cost = V.len(d) + Math.abs(rise - (T.flat ? .12 : .75)) * .14 + (stems.length > 1 ? Math.hypot(d[0], d[2]) * .5 : 0); if (!best || cost < best.cost) best = {cost, p, r: widthAt(s.r, u)}; }
    const a = best.p, d = V.sub(hub, a), l = V.len(d), bow = T.limb[1] * l * .32, wob = () => (r() - .5) * l * .16;
    const path = [a, V.add(V.add(a, d, .33), [wob(), -bow * .9, wob()]), V.add(V.add(a, d, .68), [wob(), -bow * .7 + wob() * .5, wob()]), hub], w = Math.min(T.limb[0] * (.65 + .6 * c[3] / .2), best.r * .82);
    put(path, [w, w * .72, w * .5, w * .22], far ? 3 : 6, far ? 4 : 7, {}, true);
    if (!far) for (let k = 0; k < (T.boughs ?? 3); k++) { // boughs that fork off inside the clump and show at its lower edge
      const from = along(path, .5 + k * .13), g = r() * TAU, to = [c[0] + Math.cos(g) * c[3] * .72, c[1] - c[4] * (T.flat ? .1 : .25) + r() * c[4] * .5, c[2] + Math.sin(g) * c[5] * .72];
      put([from, V.add(V.mix(from, to, .5), [0, -bow * .3 + .006, 0]), to], [w * .42, w * .28, w * .08], 3, 4, {});
    }
  }
  if (fine) Object.assign(wood, fineWood(parts, C));
  const area = C.map(c => Math.pow((c[3] * c[4]) ** 1.6 + (c[3] * c[5]) ** 1.6 + (c[4] * c[5]) ** 1.6, 1 / 1.6)), sum = area.reduce((a, b) => a + b), want = Math.round(T.cards * (far ? .42 : 1.45)), big = far ? 1.3 : .8;
  C.forEach((c, i) => { const n = Math.round(want * area[i] / sum);
    for (let k = 0; k < n; k++) {
      const y = 1 - (k + .5) / n * 1.86, a = k * 2.39996 + i, q = Math.sqrt(Math.max(0, 1 - y * y)), core = k % 6 === 5, dir = V.unit([Math.cos(a) * q + (r() - .5) * .35, y + (r() - .5) * .35, Math.sin(a) * q + (r() - .5) * .35]);
      const deep = core ? .55 : (.84 + r() * .24) * T.spread, lump = 1 + .1 * Math.sin(a * 3 + i * 2) + .06 * Math.sin(y * 9 + i), p = [c[0] + dir[0] * c[3] * deep * lump, c[1] + dir[1] * c[4] * deep * lump, c[2] + dir[2] * c[5] * deep * lump];
      if (T.stream) p[0] += T.stream * .09 * r() * (1 - y) * .8;
      const n0 = V.unit([dir[0] / c[3], dir[1] / c[4] * (T.flat ? .5 : .85), dir[2] / c[5]]), N = V.unit(V.add(n0, V.unit([p[0], (p[1] - .5) * 1.4, p[2]]), .3));
      const L = lightAt(V.add(p, dir, .012), C, T.flat ? 20 : 12), open = L.reduce((x, v) => x + v) / 5, size = T.size * big * (.78 + r() * .5) * (core ? 1.25 : 1), rnd = r(), cell = r() * 4 | 0, s = leaf.v.length / 17;
      for (let e = 0; e < 4; e++) leaf.v.push(...p, size, ...N, rnd, ...L, core ? open * .5 : open, e & 1, e >> 1, cell); leaf.i.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
    } });
  return {leaf: {v: new Float32Array(leaf.v), i: new Uint16Array(leaf.i)}, wood: {v: new Float32Array(wood.v), i: new Uint16Array(wood.i)}, triangles: (leaf.i.length + wood.i.length) / 3};
}

// ---- leaf sprays, drawn once: red holds light and dark, green and blue the tilt of each half leaf, alpha the outline
const SHAPES = {
  oak: {n: 15, len: .33, path(c) { c.moveTo(0, 0); for (const [x, y] of [[.18, .1], [.26, .24], [.4, .15], [.5, .31], [.64, .19], [.78, .27], [.88, .12], [1, 0]]) c.quadraticCurveTo(x - .07, y * 1.05, x, y); }},
  cedar: {n: 34, len: .4, needle: 1},
  birch: {n: 20, len: .23, path(c) { c.moveTo(0, 0); c.lineTo(.12, .02); c.bezierCurveTo(.2, .48, .75, .5, 1, 0); }},
  linden: {n: 14, len: .34, path(c) { c.moveTo(.1, 0); c.bezierCurveTo(-.08, .2, .08, .5, .38, .42); c.bezierCurveTo(.65, .36, .8, .12, 1, 0); }},
  cherry: {n: 13, len: .3, bloom: 1},
  wind: {n: 30, len: .42, path(c) { c.moveTo(0, 0); c.bezierCurveTo(.25, .13, .6, .11, 1, 0); }, bunch: 1}
};
function sprays(id) {
  const S = 256, cv = document.createElement('canvas'), al = document.createElement('canvas'); cv.width = cv.height = al.width = al.height = S * 2;
  const c = cv.getContext('2d', {willReadFrequently: true}), a = al.getContext('2d', {willReadFrequently: true}), r = random(TREES[id].seed + 90), P = SHAPES[id];
  c.fillStyle = 'rgb(105,128,128)'; c.fillRect(0, 0, S * 2, S * 2);
  for (let q = 0; q < 4; q++) for (let k = 0; k < P.n; k++) {
    const f = k / (P.n - 1), ang = -Math.PI / 2 + (r() - .5) * (P.bunch ? 2.6 : 4.6) * (1.1 - f * .35), len = P.len * S * (.8 + r() * .4), out = (P.needle ? .02 + r() * .2 : .1 + .2 * r()) * S * (P.bunch ? 1.25 : 1);
    const x0 = (q % 2 + .5) * S + Math.cos(ang) * out, y0 = ((q >> 1) + (P.bunch ? .72 : .56)) * S + Math.sin(ang) * out, turn = ang + (r() - .5) * .9, room = .47 * S - Math.max(Math.abs(x0 + Math.cos(turn) * len - (q % 2 + .5) * S), Math.abs(y0 + Math.sin(turn) * len - ((q >> 1) + .5) * S)), L = room < 0 ? len + room : len, fold = .55 + r() * .45, tone = 62 + f * 95 + r() * 34;
    for (const g of [c, a]) { g.save(); g.translate(x0, y0); g.rotate(turn); }
    if (P.bloom) { // five notched petals around a deeper heart
      const R = S * (.095 + r() * .03), squash = .65 + r() * .35;
      for (const g of [c, a]) { g.scale(1, squash); for (let e = 0; e < 5; e++) { const w = e / 5 * TAU; g.fillStyle = g === a ? '#fff' : `rgb(${tone + 25 + (e % 2) * 14},${128 + Math.cos(turn + w) * 45},${128 - Math.sin(turn + w) * 45})`; g.save(); g.rotate(w); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(R * .3, -R * .62, R * .95, -R * .6, R, -R * .12); g.lineTo(R * .88, 0); g.lineTo(R, R * .12); g.bezierCurveTo(R * .95, R * .6, R * .3, R * .62, 0, 0); g.fill(); g.restore(); } }
      c.fillStyle = `rgb(${tone - 45},128,128)`; c.beginPath(); c.arc(0, 0, R * .2, 0, TAU); c.fill(); c.restore(); a.restore(); continue;
    }
    if (P.needle) { for (const g of [c, a]) { g.lineCap = 'round'; g.lineWidth = S * .017; g.strokeStyle = g === a ? '#fff' : `rgb(${tone},${128 + Math.cos(turn + 1.57) * 60},${128 - Math.sin(turn + 1.57) * 60})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .5, (r() - .5) * 9, L, 0); g.stroke(); } }
    else for (const half of [1, -1]) for (const g of [c, a]) { g.save(); g.scale(L, L * half * (half > 0 ? 1 : fold)); g.beginPath(); P.path(g); g.closePath(); const nx = Math.cos(turn + half * 1.57), ny = Math.sin(turn + half * 1.57); g.fillStyle = g === a ? '#fff' : `rgb(${tone + half * 13},${128 + nx * 72},${128 - ny * 72})`; g.fill(); g.restore(); if (g === a) { a.lineWidth = 1.5; a.strokeStyle = '#fff'; a.beginPath(); a.moveTo(0, 0); a.lineTo(L * .95, 0); a.stroke(); } }
    if (!P.needle) { c.lineWidth = 2; c.strokeStyle = `rgba(${tone + 60},128,128,.55)`; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .85, 0); c.stroke(); }
    c.restore(); a.restore();
  }
  const d = c.getImageData(0, 0, S * 2, S * 2), m = a.getImageData(0, 0, S * 2, S * 2).data; for (let i = 3; i < m.length; i += 4) d.data[i] = m[i]; return new Uint8Array(d.data.buffer);
}

// ---- shaders
const light = `
const vec3 D0=vec3(-.5575,.6132,-.5575),D1=vec3(.5575,.6132,-.5575),D2=vec3(-.5575,.6132,.5575),D3=vec3(.5575,.6132,.5575);
float reach(vec3 L,vec4 s,float top){vec4 w=max(vec4(dot(L,D0),dot(L,D1),dot(L,D2),dot(L,D3)),0.);float e=max(L.y,0.);w*=w*w;e*=e*e;return (dot(w,s)+e*top)/(dot(w,vec4(1.))+e+.001);}
vec3 sunL(){return normalize(vec3(sun.x*1.25,.62+sun.y*.55,-.5));}
vec3 backL(){return normalize(vec3(sun.x*asp*.6,max(sun.y,.12)*.6,1.));}
vec3 turnY(vec3 q,float a){float c=cos(a),s=sin(a);return vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c);}
// the slightest movement: the whole tree leans a hair, the outer sprays a hair more
vec3 stir(vec3 g,float y,float size,float s){float a=sin(t*(.32+s*.12)+s*40.)+.5*sin(t*.71+s*17.);g.x+=(a*.0022+.002)*y*y*size;return g;}
`;
const shaders = common => ({
  leaf: [common + light + `in vec4 v;in vec4 nr;in vec4 li;in vec3 mo;in float cell,top;in vec4 at;in vec2 ex;out vec3 dim;uniform float droop,stream;uniform vec4 brush[20],rustle;uniform vec2 brushD[20];uniform float brushN;out vec2 uv;
// Where the pointer has just brushed: x is how far this spray twists, yz how far it gives way. Each spray has its own
// pace and starts a moment later the farther it is from the touch. brush = place in view, age in seconds, strength.
// rustle = how far leaves give way, how fast they jiggle, how fast they settle, how much they twist.
vec3 shiver(vec3 w,float r,float depth){vec3 o=vec3(0.);vec2 a=vec2(w.x-cx,w.y-eye)/w.z;float R=.085*pow(min(1.,6./depth),.45);
  for(int i=0;i<int(brushN);i++){vec2 q=(a-brush[i].xy)/R;float l=dot(q,q);if(l>5.)continue;
    float s=brush[i].z-sqrt(l)*.05-fract(r*53.)*.08;if(s<=0.)continue;
    float e=brush[i].w*exp(-l*.9)*smoothstep(0.,.08,s);
    e*=exp(-s*rustle.z);
    o.x+=e*.2*sin(s*(24.+fract(r*71.)*16.)+r*60.);
    o.yz+=e*(brushD[i]+vec2(fract(r*31.)-.5,fract(r*47.)-.5)*.9)*.5*sin(s*rustle.y*(.82+fract(r*13.)*.36));}
  // Distant crowns are many small sprays all touched at once, so size alone leaves them too lively: calm them further with depth.
  float calm=pow(min(1.,9.5/depth),.65);
  return o/(1.+2.*length(o.yz))*vec3(rustle.w*sqrt(calm),rustle.xx*calm);}
out vec3 N,side,over;out vec3 lt;out vec3 way;out float dd;
void main(){vec3 sh=lit(vec2(at.x,at.y*.45));dim=mix(vec3(1.),mix(vec3(dot(sh,vec3(.34))),sh,.45),.62);
  vec3 q=v.xyz*vec3(ex.y,1.,ex.y),g=stir(turnY(q,at.w)*at.z,v.y,at.z,ex.x);N=turnY(nr.xyz,at.w);float r=nr.w;
  // sprays face the viewer and point outward, so the edge of the crown is made of leaves
  vec2 o=N.xy+vec2(stream,droop)+(vec2(fract(r*17.),fract(r*39.))-.5)*1.1;o/=max(length(o),.001);
  vec3 sv=brushN>.5?shiver(vec3(at.x,land(at.xy)-.03,at.y)+g,r,at.y):vec3(0.);
  float w=sin(t*(.8+r*.7)+r*60.)*.045+sv.x;o=normalize(o+vec2(-o.y,o.x)*w);side=vec3(o.y,-o.x,0.);over=vec3(o,0.);
  vec2 e=(mo.yz*2.-1.);float s=v.w*at.z;g.xy+=sv.yz*s;g+=(side*e.x+over*(e.y+.35))*s;g.z-=dot(N.xy,side.xy*e.x+o*e.y)*-.35*s;
  uv=(vec2(mo.y,1.-mo.z)+vec2(mod(cell,2.),floor(cell*.5)))*.5;
  vec3 L=turnY(sunL(),-at.w),B=turnY(backL(),-at.w);lt=vec3(reach(L,li,top),reach(B,li,top),mo.x);
  vec3 w3=vec3(at.x,land(at.xy)-.03,at.y)+g;way=w3-vec3(cx,eye,0.);dd=w3.z;gl_Position=clip(w3);}`,
  common + light + `uniform sampler2D atlas;uniform vec3 c0,c1,c2,sunC;in vec2 uv;in vec3 N,side,over;in vec3 lt;in vec3 way;in vec3 dim;in float dd;out vec4 f;
void main(){
  vec4 T=texture(atlas,uv);vec2 z=fwidth(uv)*512.;float lod=max(0.,log2(max(z.x,z.y)));
  float a=T.a*(1.+lod*.28);a=(a-.5)/max(fwidth(a),.08)+.5;if(a<.25)discard;
  float flat_=1./(1.+lod*.35);vec3 n=normalize(N+(side*(T.g-.5)+over*(T.b-.5))*1.5*flat_),L=sunL();
  float d=clamp(dot(n,L)*.62+.38,0.,1.),x=d*lt.x*.92+lt.z*(.5+.5*n.y)*.26+(T.r-.45)*.55*(.4+.6*flat_)*(.3+lt.x);
  vec3 c=mix(c0,c1,smoothstep(.02,.52,x));c=mix(c,c2,smoothstep(.46,1.12,x));
  float g=pow(max(dot(normalize(way),backL()),0.),6.)*lt.y*lt.y;c+=c2*sunC*g*.15*(.6+T.r)*(1.-night*.5);
  c=mix(c,c1,(1.-dim.g)*.75);f=vec4(haze(c*dim,dd*.7),clamp(a,0.,1.));}`],
  // a few petals that leave the cherry, turn over slowly and settle in the grass
  petal: [common + `in vec2 q;in float id;uniform vec4 at;out float dd,b;void main(){
  float a=h1(vec2(id,1.3)),e=h1(vec2(id,7.1)),z=h1(vec2(id,3.7)),k=fract(t*(.028+.018*a)+e);
  vec3 g=vec3((a-.5)*1.15+k*.42+sin(t*.6+e*30.)*.03,mix(.72,.03,k*k*.35+k*.65),(z-.5)*.8+cos(t*.5+a*30.)*.03)*at.z;
  float w=t*(.7+a)+e*20.;vec2 s=vec2(q.x*(.35+.65*abs(cos(w))),q.y);s=mat2(cos(w*.6),sin(w*.6),-sin(w*.6),cos(w*.6))*s;
  g.xy+=s*at.z*.0085*smoothstep(0.,.06,k)*smoothstep(1.,.93,k);g+=vec3(at.x,land(at.xy),at.y);b=.75+.25*cos(w);dd=g.z;gl_Position=clip(g);}`,
  common + `uniform vec3 c1,c2;in float dd,b;out vec4 f;void main(){f=vec4(haze(mix(c1,c2,b),dd),1.);}`],
  wood: [common + light + `in vec3 v;in vec3 nr;in vec3 uw;in vec4 li;in float top;in vec4 at;in vec2 ex;out vec3 dim;out vec3 N,O,uw_;out vec2 lt;out float dd;
void main(){vec3 sh=lit(vec2(at.x,at.y*.45));dim=mix(vec3(1.),mix(vec3(dot(sh,vec3(.34))),sh,.45),.62);vec3 g=stir(turnY(v*vec3(ex.y,1.,ex.y),at.w)*at.z,v.y,at.z,ex.x);N=turnY(nr,at.w);O=v;uw_=uw;vec3 L=turnY(sunL(),-at.w);lt=vec2(reach(L,li,top),(li.x+li.y+li.z+li.w+top)*.2);
  vec3 w=vec3(at.x,land(at.xy)-.03,at.y)+g;dd=w.z;gl_Position=clip(w);}`,
  common + light + `uniform vec3 b0,b1,c0,gBark,sunC;uniform vec4 style;in vec3 N,O,uw_;in vec2 lt;in vec3 dim;in float dd;out vec4 f;
float ridge(vec2 p){return 1.-abs(n(p)*2.-1.);}
void main(){
  float a=uw_.x*6.2832,y=uw_.y;vec2 q=vec2(cos(a),sin(a));float k=style.w;
  float warp=n(q*2.+y*9.)*.8,fur=ridge(vec2(uw_.x*k+warp,y*16.))*.7+ridge(vec2(uw_.x*k*2.3+warp*2.,y*37.))*.3;
  // long furrows, flaking plates, or pale skin with dark bands
  float plate=smoothstep(.12,.4,abs(fract(uw_.x*k*.6+floor(y*22.+warp)*.37)-.5)*2.*smoothstep(0.,.25,abs(fract(y*22.+warp)-.5)));
  float band=smoothstep(.62,.72,n(vec2(uw_.x*5.,y*95.)))*smoothstep(.35,.6,n(vec2(uw_.x*3.+7.,y*21.)));float scar=smoothstep(.74,.82,n(vec2(uw_.x*4.+3.,y*26.)))+smoothstep(.09,.0,O.y+n(vec2(uw_.x*9.,y*30.))*.05);
  float tone_=.62*style.x*fur+style.y*mix(.12,.62,plate)*(.7+.5*n(vec2(uw_.x*20.,y*50.)))+style.z*(.95-band*.75-scar*.8+.12*n(q*3.+y*30.))+(1.-min(style.x+style.y+style.z,1.))*.4;
  tone_=mix(.5,tone_,smoothstep(.004,.014,uw_.z)*.8+.2);
  vec3 nn=normalize(N+vec3(dFdx(tone_),dFdy(tone_),0.)*-1.2),L=sunL();float d=clamp(dot(nn,L)*.7+.3,0.,1.)*mix(.34,1.,lt.x),am=.34+.4*lt.y;
  vec3 lc=mix(mix(vec3(1.),sunC*vec3(1.,.8,.55),gBark.y),vec3(.46,.72,.76),gBark.z),ac=mix(mix(vec3(.66,.8,.78),vec3(.9,.6,.45),gBark.y),vec3(.2,.42,.48),gBark.z);
  vec3 c=mix(b0,b1,clamp(tone_,0.,1.))*(lc*d*.95+ac*am);
  c=mix(c,gB*(.35+.5*d),smoothstep(.1,-.01,O.y)*.55*(1.-style.z*.5)); // grass colour climbs a little way up the roots
  f=vec4(haze(c*dim,dd*.7),1.);}`],
  // the bark of a tree right in front of you: long, thin grooves that run up the trunk.
  bark: [common + light + `in vec3 v;in vec3 nr;in vec3 uw;in vec4 li;in float top,seam;in vec4 at;in vec2 ex;out vec3 dim,N,O,W,uw_;out vec2 lt;out float dd,sm,size;
void main(){vec3 sh=lit(vec2(at.x,at.y*.45));dim=mix(vec3(1.),mix(vec3(dot(sh,vec3(.34))),sh,.45),.62);vec3 g=stir(turnY(v*vec3(ex.y,1.,ex.y),at.w)*at.z,v.y,at.z,ex.x);N=turnY(nr,at.w);O=v;uw_=uw;sm=seam;vec3 L=turnY(sunL(),-at.w);lt=vec2(reach(L,li,top),(li.x+li.y+li.z+li.w+top)*.2);
  vec3 w=vec3(at.x,land(at.xy)-.03,at.y)+g;W=w/at.z;size=at.z;dd=w.z;gl_Position=clip(w);}`,
  common + light + `uniform vec3 b0,b1,gBark,sunC;in vec3 N,O,W,uw_;in vec2 lt;in vec3 dim;in float dd,sm,size;out vec4 f;
// noise that meets itself after K steps round the trunk
float nk(vec2 p,float K){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,K),b=mod(i.x+1.,K);return mix(mix(h1(vec2(a,i.y)),h1(vec2(b,i.y)),f.x),mix(h1(vec2(a,i.y+1.)),h1(vec2(b,i.y+1.)),f.x),f.y);}
// Marks that run up the trunk and never close on themselves. Each column holds one line that wanders a little, thins out
// and stops, then starts again higher up. p = (columns round, height), wide = its width, gone = how much of it is missing.
float lines(vec2 p,float K,float wide,float gone,float s){float m=0.;for(int i=-1;i<=1;i++){float c=mod(floor(p.x)+float(i),K),h=h1(vec2(c+.5,s));
  float x=floor(p.x)+float(i)+.5+(n(vec2(c*7.3+s,p.y*.55+h*9.))-.5)*.75,on=smoothstep(gone-.14,gone+.2,n(vec2(c*3.7+s*5.,p.y*.42+h*31.)));
  float d=(p.x-x)/(wide*(.35+.65*on)*(.7+.6*h));m=max(m,on*(1.-smoothstep(.35,1.25,abs(d))));}return m;}
// x: height, y: 1 on the face and 0 in a groove, z: lighter or darker, w: fine grain
vec4 bark(vec2 p,float K){float hair=nk(vec2(p.x*4.,p.y*.7),K*4.)*.6+nk(vec2(p.x*9.,p.y*1.6+7.),K*9.)*.4,big=nk(vec2(p.x*.25,p.y*.35+3.),K*.25)-.5;
  float a=lines(p*vec2(1.,.8),K,.13,.47,3.),b=lines(p*vec2(1.,1.3)+vec2(.5,4.),K,.09,.55,11.),g=max(a,b*.6)*(K<20.?.6:1.);return vec4(-g*.42+(hair-.5)*.18,1.-g*.34,big*.25,hair);}
void main(){
  float K=floor(uw_.z+.5);vec2 p=uw_.xy;vec4 B=bark(p,K);float face=B.y,grain=B.w,calm=1.-.7*sm;vec2 fine=fwidth(uw_.xy);calm*=1.-.85*smoothstep(.12,.45,max(fine.x,fine.y)); calm*=1.-.9*smoothstep(.07,.2,fine.x); // rest where grooves would be thinner than a pixel
 
  // tilt the surface by the slope of that height, measured along the surface itself
  vec3 n0=normalize(N),dx=dFdx(W),dy=dFdy(W),r1=cross(dy,n0),r2=cross(n0,dx);float D=dot(dx,r1),hs=.0042*calm;
  vec3 g=((bark(p+dFdx(p),K).x-B.x)*r1+(bark(p+dFdy(p),K).x-B.x)*r2)*hs/(abs(D)+1e-12)*sign(D);g*=min(1.,1./(length(g)+1e-6))*smoothstep(.04,.35,dot(n0,normalize(vec3(cx,eye,0.)/size-W)));
  vec3 nn=normalize(n0-g),L=sunL();
  float cave=mix(1.,face,calm),d=clamp(dot(nn,L)*.7+.3,0.,1.)*mix(.34,1.,lt.x),am=(.4+.42*lt.y)*(.75+.25*nn.y);
  float tone_=.5+(B.z*.8+(grain-.5)*.22)*calm+(n(O.xy*9.+O.z*7.)-.5)*.2;
  vec3 lc=mix(mix(vec3(1.),sunC*vec3(1.,.8,.55),gBark.y),vec3(.46,.72,.76),gBark.z),ac=mix(mix(vec3(.66,.8,.78),vec3(.9,.6,.45),gBark.y),vec3(.2,.42,.48),gBark.z);
  vec3 k=mix(b0,b1,clamp(tone_,0.,1.));k*=mix(vec3(1.),mix(vec3(1.12,.97,.80),vec3(.98,1.,.93),nk(vec2(p.x*.5+3.,p.y*.7),K*.5)),.25);
  vec3 o=k*(lc*d*1.05+ac*am)*cave*1.42;
  o=mix(o,gB*(.35+.5*d),smoothstep(.1,-.01,O.y)*.5);
  f=vec4(haze(o*dim,dd*.7),1.);}`]
});
// soft shade on the grass, read by the field's tone(): a top view, 120 wide and 80 deep
const ground = `uniform sampler2D shadeTex;uniform float shadeOn;float treeShade(vec2 p){vec2 o=vec2(sun.x*1.25,-.5)/(.62+sun.y*.55)*1.3;return shadeOn*textureLod(shadeTex,vec2((p.x+o.x)/120.+.5,(p.y+o.y)/80.),0.).r;}`;

class Grove {
  constructor(g, prog, seed = 7) { Object.assign(this, {g, prog, seed, kinds: {}, sets: [], yaw: 0}); this.shade = g.createTexture(); }
  mesh(id) {
    if (this.kinds[id]) return this.kinds[id]; const {g} = this, load = m => ({v: this.fill(g.ARRAY_BUFFER, m.v), i: this.fill(g.ELEMENT_ARRAY_BUFFER, m.i), n: m.i.length}), k = this.kinds[id] = {atlas: g.createTexture()};
    for (const far of [0, 1]) { const m = grow(id, !!far); k[far] = {leaf: load(m.leaf), wood: load(m.wood), triangles: m.triangles}; }
    g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, k.atlas); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 512, 512, 0, g.RGBA, g.UNSIGNED_BYTE, sprays(id)); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAX_LOD, 5); g.activeTexture(g.TEXTURE0); return k;
  }
  // the same tree with finer wood; its leaves are the very same ones
  close(id) { const k = this.mesh(id); if (k.close) return k.close; const {g} = this, {wood} = grow(id, false, true), v = new Float32Array(wood.v), i = new Uint16Array(wood.i);
    return k.close = {leaf: k[0].leaf, wood: {v: this.fill(g.ARRAY_BUFFER, v), i: this.fill(g.ELEMENT_ARRAY_BUFFER, i), n: i.length}, triangles: (k[0].leaf.n + i.length) / 3}; }
  fill(at, data) { const {g} = this, b = g.createBuffer(); g.bindVertexArray(null); g.bindBuffer(at, b); g.bufferData(at, data, g.STATIC_DRAW); return b; }
  plant(trees) {
    let n = 0; const {g} = this, r = random(this.seed), groups = {}; for (const s of this.sets) { g.deleteVertexArray(s.vao); if (s.first) g.deleteBuffer(s.inst); } this.sets = []; this.triangles = 0;
    for (const [x, d, h, id, yaw] of trees) { const T = TREES[id], far = h / d < .19 ? 1 : id === 'oak' && d < 12 && innerWidth >= 700 ? 'close' : 0, spin = r(), one = [x, d, h, yaw ?? (T.turn ? (spin - .5) * T.turn : spin * TAU), r(), .94 + r() * .14]; (groups[id + far] ||= {id, far, list: []}).list.push(Object.assign(one, {from: n++})); }
    for (const {id, far, list} of Object.values(groups)) {
      list.sort((a, b) => a[1] - b[1]); const m = far === 'close' ? this.close(id) : this.mesh(id)[far], inst = this.fill(g.ARRAY_BUFFER, new Float32Array(list.flat())); this.triangles += m.triangles * list.length;
      for (const kind of [far === 'close' ? 'bark' : 'wood', 'leaf']) {
        const vao = g.createVertexArray(), p = this.prog[kind].p, W = kind !== 'leaf', part = W ? 'wood' : 'leaf'; g.bindVertexArray(vao);
        const set = (buf, attrs, stride, div) => { g.bindBuffer(g.ARRAY_BUFFER, buf); for (const [name, size, off] of attrs) { const l = g.getAttribLocation(p, name); if (l < 0) continue; g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, stride * 4, off * 4); g.vertexAttribDivisor(l, div); } };
        kind === 'bark' ? set(m.wood.v, [['v', 3, 0], ['nr', 3, 3], ['uw', 3, 6], ['li', 4, 9], ['top', 1, 13], ['seam', 1, 14]], 15, 0) : W ? set(m.wood.v, [['v', 3, 0], ['nr', 3, 3], ['uw', 3, 6], ['li', 4, 9], ['top', 1, 13]], 14, 0) : set(m.leaf.v, [['v', 4, 0], ['nr', 4, 4], ['li', 4, 8], ['top', 1, 12], ['mo', 3, 13], ['cell', 1, 16]], 17, 0);
        set(inst, [['at', 4, 0], ['ex', 2, 4]], 6, 1); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, m[part].i); g.bindVertexArray(null);
        this.sets.push({kind, id, vao, n: m[part].n, count: list.length, inst, first: W, from: list.map(t => t.from)});
      }
    }
    this.loose = trees.filter(s => TREES[s[3]].petals);
    if (this.loose.length && !this.drift) { this.drift = g.createVertexArray(); g.bindVertexArray(this.drift); const p = this.prog.petal.p;
      for (const [name, data, size, div] of [['q', [-1, 0, 0, -.7, 0, .7, 1, 0], 2, 0], ['id', [...Array(80).keys()], 1, 1]]) { const b = g.createBuffer(), l = g.getAttribLocation(p, name); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(l, div); } g.bindVertexArray(null); }
    this.paint(trees);
  }
  // the same trees, moved sideways: as plant(), but without building anything
  slide(trees) {
    const {g} = this; g.bindVertexArray(null);
    for (const s of this.sets) if (s.first) { g.bindBuffer(g.ARRAY_BUFFER, s.inst); s.from.forEach((n, i) => g.bufferSubData(g.ARRAY_BUFFER, i * 24, new Float32Array([trees[n][0]]))); }
    this.loose = trees.filter(s => TREES[s[3]].petals); this.paint(trees);
  }
  paint(trees) {
    const cv = document.createElement('canvas'), W = cv.width = 512, H = cv.height = 512, c = cv.getContext('2d'), {g} = this; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    for (const [x, d, h, id] of trees) { const rx = h * TREES[id].wide * .56, ry = rx * .85, X = (x / 120 + .5) * W, Y = d / 80 * H; c.save(); c.translate(X, Y); c.scale(rx / 120 * W, ry / 80 * H); const k = c.createRadialGradient(0, 0, .1, 0, 0, 1); k.addColorStop(0, 'rgba(255,255,255,.95)'); k.addColorStop(.55, 'rgba(255,255,255,.7)'); k.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = k; c.fillRect(-1, -1, 2, 2); c.restore(); }
    g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.shade); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.activeTexture(g.TEXTURE0);
  }
  // turn every tree to one angle, without planting again
  turn(yaw) { const {g} = this; for (const s of this.sets) if (s.first) { g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, s.inst); for (let i = 0; i < s.count; i++) g.bufferSubData(g.ARRAY_BUFFER, i * 24 + 12, new Float32Array([yaw])); } }
  shadow(u, on = 1) { if (!u.shadeTex) return; const {g} = this; g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.shade); g.activeTexture(g.TEXTURE0); g.uniform1i(u.shadeTex, 2); g.uniform1f(u.shadeOn, on); }
  draw(use, when) {
    const {g} = this, blend = rows => rows[0].map((_, i) => rows.reduce((s, c, k) => s + c[i] * when[k], 0));
    for (const s of this.sets) {
      const T = TREES[s.id], u = use(s.kind, s.vao); T.rgb ||= T.leaf.map(t => t.map(hex)); T.skin ||= T.bark.map(hex);
      if (s.kind !== 'leaf') { if (s.kind !== 'bark') g.uniform4fv(u.style, T.style); g.uniform3fv(u.b0, T.skin[0]); g.uniform3fv(u.b1, T.skin[1]); g.uniform3fv(u.gBark, when); }
      else { g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.kinds[s.id].atlas); g.activeTexture(g.TEXTURE0); g.uniform1i(u.atlas, 3); [0, 1, 2].forEach(i => g.uniform3fv(u['c' + i], blend(T.rgb.map(t => t[i])))); g.uniform1f(u.droop, T.droop); g.uniform1f(u.stream, T.stream || 0); }
      g.drawElementsInstanced(g.TRIANGLES, s.n, g.UNSIGNED_SHORT, 0, s.count); g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    }
    for (const [x, d, h, id] of this.loose) { const T = TREES[id], u = use('petal', this.drift); g.uniform4f(u.at, x, d, h, 0); g.uniform3fv(u.c1, blend(T.rgb.map(t => t[1]))); g.uniform3fv(u.c2, blend(T.rgb.map(t => t[2]))); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, T.petals); }
  }
}
globalThis.GROVE = {TREES, IDS, grow, shaders, ground}; globalThis.Grove = Grove;
}
