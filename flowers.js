// Fifteen original flowers as plain meshes: no library, no textures.
// FLOWERS[i].make() returns {data: Float32Array, index: Uint32Array, height}. `parts` marks each vertex for sway.js: 0 stem, 1 head, 2 inside the head (1 to 2 joins them), and -(leaf number + .9 * way along it) on leaves.
// Eighteen floats per vertex:
// position 3, normal 3, colour 3, uv 2, then glow, translucency, gloss, pattern, accent colour 3.
// The stem base is at 0,0,0, y is up, and one unit matches one unit in the meadow.
const FLOWERS = (() => {
  const {sin, cos, PI, sqrt, pow, exp, abs, min, max} = Math, TAU = PI * 2, GOLD = PI * (3 - sqrt(5));
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const ramp = (...c) => { c = c.map(x => typeof x === 'string' ? hex(x) : x); return v => { v = clamp(v) * (c.length - 1); const i = min(v | 0, c.length - 2); return c[i].map((x, k) => mix(x, c[i + 1][k], v - i)); }; };
  const random = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // Transforms are functions on points; directions use the same function minus its origin
  const chain = (...f) => p => f.reduceRight((q, g) => g(q), p);
  const move = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z];
  const size = (x, y = x, z = x) => p => [p[0] * x, p[1] * y, p[2] * z];
  const turnY = a => p => [p[0] * cos(a) + p[2] * sin(a), p[1], -p[0] * sin(a) + p[2] * cos(a)];
  const turnX = a => p => [p[0], p[1] * cos(a) - p[2] * sin(a), p[1] * sin(a) + p[2] * cos(a)];
  const turnZ = a => p => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a), p[2]];
  // Stand something that grows along y so it grows along d instead
  const aim = d => { const y = unit(d), x = unit(cross(abs(y[1]) > .98 ? [0, 0, 1] : [0, 1, 0], y)), z = cross(x, y); return p => add(add(add([0, 0, 0], x, p[0]), y, p[1]), z, p[2]); };

  class Mesh {
    constructor() { this.v = []; this.i = []; this.part = 0; this.parts = []; this.f = p => p; }
    at(f, go) { const old = this.f; this.f = p => old(f(p)); go(this); this.f = old; return this; }
    // A curved surface from a function of u and v, with normals taken from its real shape
    sheet(nu, nv, at, col, {glow = 0, thin = .5, gloss = .25, pat = 0, accent = [0, 0, 0], wrap = false, uv = (u, v) => [u, v]} = {}) {
      const P = [], N = [], base = this.v.length / 18, w = nu + 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(this.f(at(i / nu, j / nv))); N.push([0, 0, 0]); }
      const face = (a, b, c) => { const n = cross(add(P[b], P[a], -1), add(P[c], P[a], -1)); for (const k of [a, b, c]) N[k] = add(N[k], n); this.i.push(base + a, base + b, base + c); };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * w + i; face(k, k + 1, k + w); face(k + 1, k + w + 1, k + w); }
      if (wrap) for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu; N[a] = N[b] = add(N[a], N[b]); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * w + i, u = i / nu, v = j / nv, g = typeof glow === 'function' ? glow(u, v) : glow;
        this.parts.push(typeof this.part === 'function' ? this.part(v) : this.part); this.v.push(...P[k], ...unit(N[k]), ...col(u, v), ...uv(u, v), g, thin, gloss, pat, ...accent);
      }
      return this;
    }
    // Petal: a midrib that leaves the axis at `open` and keeps turning by `curl`, cupped across its width
    petal({len = .2, wide = .1, open = .6, curl = .6, cup = .3, belly = .55, tip = .75, foot = .12, ruffle = 0, waves = 3, off = 0, nu = 6, nv = 9, col, ...rest}) {
      const mid = [[0, off]], steps = 24; let y = 0, z = off;
      for (let k = 0; k < steps; k++) { const a = open + curl * (k + .5) / steps; y += cos(a) * len / steps; z += sin(a) * len / steps; mid.push([y, z]); }
      const power = Math.log(.5) / Math.log(belly);
      return this.sheet(nu, nv, (u, v) => {
        const x = u * 2 - 1, k = min(v * steps, steps - .001), i = k | 0, m = [mix(mid[i][0], mid[i + 1][0], k - i), mix(mid[i][1], mid[i + 1][1], k - i)];
        const a = open + curl * v, w = wide * max(pow(max(sin(PI * pow(v, power)), 0), tip), foot * (1 - v) * (1 - v)), lift = cup * w * x * x + ruffle * w * sin(x * PI * waves + v * 5) * v * abs(x);
        return [x * w, m[0] + sin(a) * lift, m[1] - cos(a) * lift];
      }, col, {pat: 1, ...rest});
    }
    ring(n, o, twist = 0, each) { for (let k = 0; k < n; k++) this.at(turnY(k / n * TAU + twist), () => this.petal(each ? {...o, ...each(k)} : o)); return this; }
    tube(pts, r, col, {sides = 7, steps = 18, ...rest} = {}) {
      const at = curve(pts), rad = typeof r === 'function' ? r : () => r, F = []; let x = null;
      for (let j = 0; j <= steps; j++) { const v = j / steps, d = unit(add(at(min(v + .01, 1)), at(max(v - .01, 0)), -1)); x = unit(x ? add(x, d, -dot(x, d)) : cross(d, abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1])); F.push([at(v), x, cross(d, x)]); }
      return this.sheet(sides, steps, (u, v) => { const [c, a, b] = F[Math.round(v * steps)], q = rad(v); return add(add(c, a, cos(u * TAU) * q), b, sin(u * TAU) * q); }, (u, v) => col(v), {thin: .1, wrap: true, ...rest});
    }
    // Turn a profile [radius, height] around the axis. `shape` can change the radius as it goes round.
    lathe(nu, nv, prof, col, {shape = () => 1, ...rest} = {}) { return this.sheet(nu, nv, (u, v) => { const [r, y] = prof(v), q = r * shape(u, v), a = u * TAU; return [sin(a) * q, y, cos(a) * q]; }, col, {wrap: true, ...rest}); }
    ball(c, r, col, rest = {}) { return this.at(move(...c), m => m.lathe(rest.n || 10, rest.m || 7, v => [sin(v * PI) * r, -cos(v * PI) * r * (rest.tall || 1)], (u, v) => col(v), {thin: .2, gloss: .5, ...rest})); }
    box(c, s, col, rest = {}) {
      for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]])
        this.sheet(1, 1, (u, v) => [0, 1, 2].map(k => c[k] + (n[k] + a[k] * (u * 2 - 1) + b[k] * (v * 2 - 1)) * s), () => col, {thin: 0, gloss: .4, ...rest});
      return this;
    }
    done() { let height = 0; for (let k = 1; k < this.v.length; k += 18) height = max(height, this.v[k]); return {data: new Float32Array(this.v), index: new Uint32Array(this.i), parts: new Float32Array(this.parts), height}; }
  }
  const curve = p => v => {
    const n = p.length - 1, s = clamp(v) * n, i = min(s | 0, n - 1), t = s - i, a = p[max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[min(i + 2, n)];
    return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
  };

  // Foliage. Each company's plants get their own greens.
  const GREEN = {pbs: ['#1d4a45', '#3f8a68'], wf: ['#35603c', '#86a95a'], gridy: ['#0b1a12', '#1f5a37']};
  const stem = (m, pts, g, r = .015) => m.tube(pts, v => mix(r * 1.25, r * .8, v), ramp(...GREEN[g]), {steps: 26, sides: 8, gloss: .3});
  const leaves = (m, g, list) => { list.forEach(([a, y, len, wide, open, curl], k) => { m.part = v => -(k + 1 + v * .9); m.at(chain(move(0, y, 0), turnY(a)), () => m.petal({len, wide, open, curl, cup: .55, belly: .42, tip: .9, foot: .3, nv: 14, col: (u, v) => ramp(...GREEN[g])(v * .8 + abs(u - .5) * .4), pat: 4, thin: .45, gloss: .45})); }); m.part = 0; };
  const sepals = (m, g, n, o) => m.ring(n, {len: .09, wide: .025, open: 1, curl: -.6, cup: .5, nv: 5, nu: 4, col: (u, v) => ramp(...GREEN[g])(v), pat: 4, ...o});

  const I = {ink: '#12135c', deep: '#1f2496', mid: '#2f40cf', light: '#6d86ff', pale: '#cdd8ff', gold: '#ffc64d'};
  const B = {ink: '#2a148c', deep: '#4524d6', mid: '#6440fa', light: '#9b82ff', pale: '#e0d6ff', gold: '#ffd27a'};
  const G = {black: '#0a0e0c', coal: '#1a221d', deep: '#0f5a30', mid: '#12b83c', light: '#5cf56a'};

  const list = [
    ['pbs', 'Dishbloom', 'Three nested dishes send rings outward, like a broadcast leaving its tower.', .45, m => {
      stem(m, [[0, 0, 0], [.03, .35, -.02], [-.02, .7, -.04], [0, .95, 0]], 'pbs', .017);
      leaves(m, 'pbs', [[.5, .02, .5, .05, .25, .9], [2.9, .02, .42, .045, .3, 1], [4.6, .02, .36, .04, .35, .8]]);
      m.part = 1; m.at(chain(move(0, .95, 0), turnX(.98)), () => {
        sepals(m, 'pbs', 8, {len: .13, wide: .028, open: 1.2, curl: -.3});
        for (const [R, y, lobes, c] of [[.32, 0, 14, [I.ink, I.deep, I.mid, I.light]], [.205, .065, 11, [I.deep, I.mid, I.light, I.pale]], [.11, .125, 8, [I.mid, I.light, I.pale, '#ffffff']]])
          m.lathe(lobes * 8, 16, v => [R * (.06 + .94 * v), y + R * (.5 * v * v + .035 * sin(v * 19))], (u, v) => ramp(...c)(v * .82 + .18 * sin(v * 19)), {shape: (u, v) => 1 + .075 * pow(v, 4) * (abs(sin(u * PI * lobes)) * 2 - 1), thin: .65, gloss: .4, pat: 0});
        m.part = 2; m.tube([[0, 0, 0], [0, .16, 0], [0, .27, 0]], .009, ramp(I.pale, I.gold));
        m.ball([0, .285, 0], .028, ramp('#ff9d2e', '#ffe08a'), {glow: 1.1});
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; m.tube([[0, .1, 0], [sin(a) * .03, .18, cos(a) * .03], [sin(a) * .065, .215, cos(a) * .065]], .0035, ramp(I.pale, I.gold), {sides: 4, steps: 6}); m.ball([sin(a) * .068, .217, cos(a) * .068], .009, ramp(I.gold, '#fff0b8'), {n: 6, m: 4, glow: .7}); }
      });
    }],
    ['pbs', 'Storyleaf', 'Petals open like the pages of a book, with a gold ribbon to keep your place.', .55, m => {
      stem(m, [[0, 0, 0], [-.03, .3, 0], [.02, .55, 0], [0, .76, 0]], 'pbs', .018);
      leaves(m, 'pbs', [[1.4, .02, .46, .06, .3, .9], [4.4, .02, .5, .055, .25, 1]]);
      m.at(move(0, .75, 0), () => {
        m.ball([0, .0, 0], .036, ramp(...GREEN.pbs), {tall: 1.3});
        const n = 13;
        for (let k = 0; k < n; k++) {
          const s = k / (n - 1) * 2 - 1, cover = abs(s) > .95, L = cover ? .43 : .40 - .03 * abs(s), c = cover ? [I.ink, I.deep, I.deep] : ramp(I.pale, I.light, I.mid)(abs(s) * .95);
          // Hinge runs front to back; each page leans away from the middle and curls at its free edge
          m.sheet(10, 14, (u, v) => {
            const z = u * 2 - 1, a = s * 1.12 + s * .75 * v * v, a0 = s * 1.12, len = L * v * (1 - .10 * pow(abs(z), 5)), w = mix(.045, cover ? .20 : .185, pow(v, .55));
            return [sin(mix(a0, a, .5)) * len + s * .012, cos(mix(a0, a, .5)) * len, z * w * (1 - .22 * pow(v, 9)) + .012 * sin(v * 5 + k)];
          }, (u, v) => cover ? ramp(...c)(v) : ramp(I.deep, c, c, '#f4f6ff')(v * .9 + .1 * abs(u * 2 - 1)), {thin: cover ? .3 : .8, gloss: cover ? .5 : .15, pat: cover ? 1 : 6, accent: hex(I.deep)});
        }
        m.sheet(2, 16, (u, v) => { const q = curve([[0, .05, .05], [0, .22, .12], [.02, .3, .25], [.03, .12, .29], [.0, -.06, .26]])(v); return [q[0] + (u - .5) * .026 * (1 - .3 * v), q[1], q[2]]; }, (u, v) => ramp('#e08a1e', I.gold)(v), {glow: .35, gloss: .7, pat: 0});
      });
    }],
    ['pbs', 'Evening lantern', 'A rounded, four-sided bell with warm windows that light up after dark.', .5, m => {
      stem(m, [[0, 0, 0], [-.05, .4, 0], [-.05, .85, 0], [.03, 1.12, 0], [.14, 1.13, 0], [.18, 1.03, 0]], 'pbs', .016);
      leaves(m, 'pbs', [[.3, .02, .52, .05, .2, .9], [2.4, .02, .4, .045, .35, 1], [4.4, .3, .22, .035, .5, .9]]);
      m.at(chain(move(.18, 1.03, 0), turnZ(.1)), () => {
        m.at(turnX(PI), () => sepals(m, 'pbs', 4, {len: .13, wide: .045, open: 1.1, curl: -1.0, nv: 8}));
        const square = u => { const a = u * TAU, n = 4; return pow(pow(abs(sin(a)), n) + pow(abs(cos(a)), n), -1 / n); };
        const prof = v => [.165 * pow(sin(PI * mix(.03, .80, v)), .5), -.02 - .33 * v];
        m.lathe(64, 28, prof, (u, v) => ramp(I.ink, I.mid, I.deep)(v), {shape: square, thin: .5, gloss: .7, pat: 5, accent: hex('#ffc766'), uv: (u, v) => [u * 4, v], glow: 1.3});
        for (let k = 0; k < 4; k++) m.at(chain(move(0, -.34, 0), turnY(k * PI / 2 + PI / 4), turnX(PI)), () => m.petal({len: .13, wide: .075, open: .35, curl: 1.5, cup: .2, off: .125, belly: .35, foot: 1, col: (u, v) => ramp(I.deep, I.light)(v), thin: .7}));
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; m.tube([[0, -.1, 0], [sin(a) * .03, -.3, cos(a) * .03], [sin(a) * .05, -.43 - .02 * (k % 2), cos(a) * .05]], .004, ramp(I.pale, I.gold), {sides: 5, steps: 8}); m.ball([sin(a) * .05, -.435 - .02 * (k % 2), cos(a) * .05], .014, ramp('#ff9d2e', '#ffe9a8'), {glow: 1.1, n: 7, m: 5}); }
      });
    }],
    ['pbs', 'Commons globe', 'Dozens of small stars share one stem. Public television belongs to everybody.', 0, m => {
      stem(m, [[0, 0, 0], [.03, .35, 0], [-.01, .65, 0], [0, .92, 0]], 'pbs', .017);
      leaves(m, 'pbs', [[.9, .02, .55, .035, .2, 1.3], [3, .02, .5, .035, .25, 1.2], [5, .02, .42, .03, .3, 1.2]]);
      const n = 88, r = random(7);
      m.at(move(0, .95, 0), () => {
        m.ball([0, 0, 0], .03, ramp(...GREEN.pbs));
        for (let k = 0; k < n; k++) {
          const y = 1 - 2 * (k + .5) / n, q = sqrt(1 - y * y), a = k * GOLD, d = [cos(a) * q, y, sin(a) * q], R = .205 + r() * .035, tint = r();
          m.tube([[0, 0, 0], d.map(x => x * R)], .0028, ramp(GREEN.pbs[1], I.mid), {sides: 3, steps: 2});
          m.at(chain(move(...d.map(x => x * R)), aim(d), turnY(tint * 9)), () => { m.ring(5, {len: .056, wide: .0175, open: .95, curl: .55, cup: .3, nu: 2, nv: 4, belly: .5, col: (u, v) => ramp(I.pale, tint < .3 ? I.light : I.mid, tint < .6 ? I.mid : I.deep)(v * 1.1), thin: .7}); m.ball([0, .012, 0], .0065, ramp(I.gold, '#fff3c4'), {n: 5, m: 3, glow: .9}); });
        }
      });
    }],
    ['pbs', 'Skytower', 'A tall mast of bells, open at the base and still in bud at the top.', 0, m => {
      stem(m, [[0, 0, 0], [.02, .4, 0], [-.015, .85, 0], [0, 1.32, 0]], 'pbs', .018);
      leaves(m, 'pbs', [[.3, .02, .42, .06, .35, .9], [2.2, .02, .46, .06, .3, 1], [4.2, .02, .4, .055, .4, .9], [1.2, .2, .28, .045, .5, .8], [3.6, .26, .24, .04, .5, .8]]);
      const n = 44;
      for (let k = 0; k < n; k++) {
        const s = k / (n - 1), y = mix(.44, 1.32, pow(s, .9)), a = k * GOLD, grow = mix(1.08, .28, pow(s, 1.25)), bloom = 1 - smooth(.55, .9, s), d = [sin(a), mix(.12, 1.1, s * s), cos(a)], L = .075 * grow, tint = (k % 5) / 5;
        const tipAt = add([0, y, 0], unit(d), L);
        m.tube([[0, y - .02, 0], add([0, y, 0], unit(d), L * .6), tipAt], .004, ramp(GREEN.pbs[1], I.deep), {sides: 4, steps: 4});
        m.at(chain(move(...tipAt), aim(d), size(grow)), () => {
          m.ring(5, {len: .105, wide: .037, open: mix(.05, .35, bloom), curl: mix(-.25, 1.3, bloom), cup: .55, off: .008, belly: .58, nu: 3, nv: 5, col: (u, v) => ramp(I.ink, mix(0, 1, tint) > .5 ? I.mid : I.deep, bloom > .5 ? I.light : I.mid)(v), thin: .7});
          if (bloom > .4) { m.ring(5, {len: .045, wide: .014, open: .1, curl: .5, cup: .3, nu: 1, nv: 2, col: () => hex('#f3f5ff'), thin: .6}, .6); m.ball([0, .045, 0], .008, ramp(I.gold, '#ffffff'), {n: 5, m: 3, glow: .8}); }
        });
      }
    }],

    ['wf', 'Compound dahlia', 'Each petal is a little larger than the one before it, the way savings compound.', .35, m => {
      stem(m, [[0, 0, 0], [-.03, .35, -.01], [.02, .7, -.04], [0, .93, -.02]], 'wf', .019);
      leaves(m, 'wf', [[.8, .02, .42, .075, .4, .9], [2.7, .02, .4, .07, .45, .9], [4.7, .02, .36, .065, .45, 1], [1.6, .42, .2, .05, .7, .7], [4.4, .5, .18, .045, .7, .7]]);
      m.part = 1; m.at(chain(move(0, .94, 0), turnX(.86)), () => {
        sepals(m, 'wf', 9, {len: .13, wide: .035, open: 1.6, curl: .1});
        const n = 126;
        for (let k = 0; k < n; k++) {
          const s = (k + 1) / n;
          m.at(chain(move(0, .085 * (1 - s), 0), turnY(k * GOLD)), () => m.petal({len: mix(.05, .225, pow(s, 1.25)), wide: mix(.013, .046, pow(s, 1.1)), open: mix(.02, 1.45, pow(s, .8)), curl: mix(-.5, .22, s), cup: mix(1.1, .75, s), off: .055 * sqrt(s), belly: .62, tip: .7, foot: .45, nu: 4, nv: 6, col: (u, v) => ramp(ramp(B.mid, B.ink)(s), ramp(B.light, B.deep)(s), ramp(B.pale, B.light)(s * 1.3))(v), thin: .6, gloss: .3}));
        }
      });
    }],
    ['wf', 'Risingbell', 'The stem follows a growth curve, and every bell along it is bigger than the last.', 0, m => {
      const path = [[0, 0, 0], [-.07, .25, 0], [-.23, .5, 0], [-.24, .63, 0], [-.07, .67, 0], [.08, .77, 0], [.17, .98, 0], [.19, 1.30, 0]], at = curve(path);
      m.tube(path, v => mix(.021, .008, v), ramp(...GREEN.wf), {steps: 50, sides: 8, gloss: .3});
      leaves(m, 'wf', [[1.2, .01, .4, .06, .4, .9], [2.9, .01, .36, .055, .45, .9], [5.2, .01, .42, .06, .4, .9]]);
      const n = 7;
      for (let k = 0; k < n; k++) {
        const s = k / (n - 1), p = at(mix(.44, .965, s)), g = .34 * exp(1.05 * s), side = k % 2 ? 1 : -1, drop = add(p, [.02 + .07 * s, -.03 - .03 * s, side * .05 * (.6 + s)]);
        m.tube([p, add(p, [.03 + .06 * s, .018, side * .03]), drop], .005, ramp(GREEN.wf[1], B.deep), {sides: 5, steps: 8});
        m.at(chain(move(...drop), turnZ(.12), turnX(PI - side * .22), size(g)), () => {
          sepals(m, 'wf', 5, {len: .06, wide: .02, open: .9, curl: -.6, nu: 2});
          m.lathe(40, 12, v => [.012 + .098 * pow(v, .5) * (1 + .5 * smooth(.7, 1, v)), .235 * v], (u, v) => ramp(B.ink, B.deep, B.mid, B.pale)(v), {shape: (u, v) => 1 + .13 * pow(v, 5) * sin(u * TAU * 5), thin: .7, gloss: .45, pat: 1, uv: (u, v) => [u * 5 % 1, v]});
          m.tube([[0, .05, 0], [0, .27, 0]], .008, ramp(B.pale, B.gold), {sides: 5, steps: 4}); m.ball([0, .28, 0], .02, ramp('#ffb84d', '#fff0c2'), {glow: 1, n: 7, m: 5});
        });
      }
    }],
    ['wf', 'Spiral calla', 'One petal winding outward from a gold center, wider with every turn.', .2, m => {
      stem(m, [[0, 0, 0], [.04, .3, 0], [0, .55, 0], [0, .72, 0]], 'wf', .021);
      leaves(m, 'wf', [[.9, .02, .55, .08, .2, 1], [3.1, .02, .5, .075, .25, 1.1], [5, .02, .4, .06, .35, 1]]);
      m.at(chain(move(0, .69, 0), turnX(.72)), () => {
        const turns = 2.35;
        m.sheet(110, 18, (u, v) => {
          const a = u * turns * TAU, grow = exp(1.25 * (u - 1)), rim = .47 * mix(.72, 1, u) , flare = pow(v, 1.5) + .55 * pow(v, 7) * u, r = .012 + .255 * grow * (.16 * sqrt(v) + flare * .84), wave = .018 * sin(a * 2.5) * pow(v, 4) * u;
          return [sin(a) * r, rim * (v - .22 * pow(v, 6) * u) + wave, cos(a) * r];
        }, (u, v) => ramp('#7f9b58', B.deep, B.mid, ramp(B.pale, B.light)(u))(pow(v, .75) * .85 + .15 * u), {thin: .75, gloss: .5, pat: 1, uv: (u, v) => [u * 14 % 1, v]});
        m.tube([[0, .05, 0], [0, .25, .0], [0, .44, 0]], v => .018 * sqrt(max(1 - pow(v, 6), .02)), ramp('#e8932c', '#ffe2a0'), {glow: .8, sides: 10});
      });
    }],
    ['wf', 'Nestcup', 'Broad petals close around a golden pearl: a nest egg, looked after.', .2, m => {
      stem(m, [[0, 0, 0], [-.03, .3, 0], [.02, .6, 0], [0, .80, 0]], 'wf', .02);
      leaves(m, 'wf', [[.5, .02, .46, .09, .35, .9], [2.6, .02, .5, .085, .3, 1], [4.6, .02, .4, .08, .4, .9]]);
      m.at(chain(move(0, .79, 0), turnX(.62)), () => {
        sepals(m, 'wf', 6, {len: .13, wide: .04, open: 1.5, curl: -1});
        m.ring(7, {len: .37, wide: .115, open: 1.35, curl: -.85, cup: .65, off: .01, belly: .6, tip: .62, foot: .35, nu: 9, nv: 14, col: (u, v) => ramp(B.ink, B.deep, B.mid, B.light)(v), thin: .65, gloss: .4}, .2);
        m.ring(6, {len: .24, wide: .098, open: 1.3, curl: -1.1, cup: .75, off: .01, belly: .6, tip: .6, foot: .35, nu: 9, nv: 12, col: (u, v) => ramp(B.deep, B.mid, B.light, B.pale)(v), thin: .7, gloss: .4}, .6);
        for (let k = 0; k < 26; k++) { const a = k * GOLD, q = .098 + .012 * (k % 3); m.tube([[sin(a) * .03, .02, cos(a) * .03], [sin(a) * q, .06, cos(a) * q], [sin(a) * q * 1.15, .125 + .01 * (k % 2), cos(a) * q * 1.15]], .003, ramp(B.pale, B.gold), {sides: 4, steps: 5}); m.ball([sin(a) * q * 1.15, .13 + .01 * (k % 2), cos(a) * q * 1.15], .0085, ramp(B.gold, '#ffffff'), {n: 5, m: 3, glow: .5}); }
        m.ball([0, .14, 0], .092, ramp('#b85f10', '#e8982a', '#ffc85c'), {glow: .5, gloss: 1.2, tall: 1.12, n: 28, m: 18});
      });
    }],
    ['wf', 'Highstep', 'Four rings of flowers, each wider than the one below. Steady steps upward.', 0, m => {
      stem(m, [[0, 0, 0], [.02, .4, 0], [-.01, .8, 0], [0, 1.2, 0]], 'wf', .018);
      leaves(m, 'wf', [[.4, .02, .34, .08, .7, .7], [1.7, .02, .36, .08, .65, .7], [3, .02, .32, .075, .7, .7], [4.2, .02, .36, .08, .65, .7], [5.4, .02, .33, .075, .7, .7]]);
      [[.44, 5, .10, .72], [.66, 7, .145, .86], [.90, 9, .195, 1], [1.17, 12, .25, 1.14]].forEach(([y, n, R, g], t) => {
        m.ring(n, {len: .05 * g, wide: .012, open: 1.5, curl: .3, nu: 2, nv: 3, col: (u, v) => ramp(...GREEN.wf)(v), pat: 4}, t);
        for (let k = 0; k < n; k++) {
          const a = (k + t * .37) / n * TAU, up = k % 2 ? .03 : 0, end = [sin(a) * R, y + .035 + up, cos(a) * R];
          m.tube([[0, y, 0], [sin(a) * R * .55, y + .045 + up, cos(a) * R * .55], end], .005, ramp(GREEN.wf[1], B.deep), {sides: 4, steps: 4});
          m.at(chain(move(...end), aim([sin(a), .5, cos(a)]), size(g)), () => {
            m.lathe(8, 3, v => [.008 + .008 * v, .05 * v], (u, v) => ramp(B.ink, B.deep)(v), {thin: .4});
            m.at(move(0, .045, 0), () => { m.ring(5, {len: .075, wide: .031, open: 1.15, curl: .35, cup: .2, off: .008, belly: .62, tip: .6, nu: 4, nv: 4, col: (u, v) => ramp(B.pale, ramp(B.light, B.mid)(t / 3), ramp(B.mid, B.deep)(t / 3))(v * 1.15), thin: .7}); m.ball([0, .006, 0], .012, ramp(B.gold, '#fff0c0'), {n: 6, m: 4, glow: .9}); });
          });
        }
      });
      m.at(move(0, 1.2, 0), () => m.ring(6, {len: .09, wide: .028, open: .1, curl: -.15, cup: .7, col: (u, v) => ramp(GREEN.wf[1], B.mid, B.light)(v)}));
    }],

    ['gridy', 'Cagebloom', 'A black wire grid wrapped around a bright green bud.', .5, m => {
      stem(m, [[0, 0, 0], [.03, .3, 0], [-.02, .55, 0], [0, .725, 0]], 'gridy', .018);
      leaves(m, 'gridy', [[.7, .02, .46, .05, .3, .9], [2.8, .02, .5, .05, .25, 1], [4.8, .02, .4, .045, .35, .9]]);
      m.part = 1; m.ball([0, .725, 0], .024, () => hex(G.black), {gloss: .8});
      m.at(chain(move(0, .725, 0), turnZ(.12), turnX(.16), move(0, .2298, 0)), () => { // the bottom crossing of the cage sits on the stem
        const R = .205, n = 4, soft = p => { const l = sqrt(dot(p, p)), k = max(...p.map(abs)); return p.map(x => x * R * mix(1, 1.22 * k / l, .55)); };
        const face = [(a, b) => [a, b, 1], (a, b) => [a, b, -1], (a, b) => [1, a, b], (a, b) => [-1, a, b], (a, b) => [a, 1, b], (a, b) => [a, -1, b]], knots = new Set();
        for (const f of face) for (let k = 0; k <= n; k++) for (const flip of [0, 1]) {
          const c = k / n * 2 - 1, pts = Array.from({length: 9}, (_, j) => soft(flip ? f(j / 4 - 1, c) : f(c, j / 4 - 1)));
          m.tube(pts, k % n ? .0058 : .0085, () => hex(G.black), {sides: 5, steps: 8, gloss: 1, thin: 0});
          for (let j = 0; j <= n; j++) knots.add(soft(f(c, j / n * 2 - 1)).map(x => x.toFixed(3)).join());
        }
        for (const k of knots) m.ball(k.split(',').map(Number), .0105, ramp(G.mid, G.light), {n: 6, m: 3, glow: .7});
        // The bud's own stalk rises from that joint and bends more the higher it goes
        m.part = v => 1 + v * v * (3 - 2 * v); m.tube([[0, -.23, 0], [0, -.19, 0], [0, -.135, 0]], v => .0135 + .004 * v * v, ramp(...GREEN.gridy, G.deep), {steps: 10, sides: 9});
        m.part = 2; m.at(move(0, -.15, 0), () => {
          m.ring(6, {len: .25, wide: .07, open: .95, curl: -1.15, cup: .7, col: (u, v) => ramp(G.deep, G.mid, G.light)(v), thin: .8, glow: .25});
          m.ring(5, {len: .22, wide: .06, open: .6, curl: -.8, cup: .8, col: (u, v) => ramp(G.mid, G.light, '#e6ffd9')(v), thin: .8, glow: .45}, .5);
          m.ball([0, .008, 0], .021, ramp(G.deep, G.mid));
        });
      });
    }],
    ['gridy', 'Checkerbell', 'A nodding bell whose petals are tiled in black and green squares.', .4, m => {
      stem(m, [[0, 0, 0], [-.05, .4, 0], [-.07, .85, 0], [.0, 1.13, 0], [.12, 1.16, 0], [.17, 1.06, 0]], 'gridy', .016);
      leaves(m, 'gridy', [[1.2, .02, .6, .025, .15, 1.1], [3.4, .02, .55, .025, .2, 1.2], [5.3, .3, .34, .02, .3, 1], [2.2, .45, .3, .018, .4, 1]]);
      m.at(chain(move(.17, 1.07, 0), turnZ(.16), turnX(PI)), () => {
        const o = {len: .40, cup: .8, belly: .47, tip: .5, foot: .65, nu: 12, nv: 22, pat: 2, accent: hex('#1fcf45'), thin: .55, gloss: .55, col: () => hex(G.black)};
        m.ring(3, {...o, wide: .118, open: 1.12, curl: -1.02 , off: .012}); m.ring(3, {...o, wide: .112, open: 1.0, curl: -.92, off: .006}, PI / 3);
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; m.tube([[0, .03, 0], [sin(a) * .03, .2, cos(a) * .03], [sin(a) * .045, .31, cos(a) * .045]], .0045, ramp(G.deep, G.light), {sides: 5, steps: 6}); m.ball([sin(a) * .046, .325, cos(a) * .046], .012, ramp(G.light, '#f0ffe6'), {tall: 1.8, n: 6, m: 5, glow: .8}); }
        m.ball([0, 0, 0], .03, ramp(...GREEN.gridy));
      });
    }],
    ['gridy', 'Four-square', 'Four square petals ruled like a drawing grid, with a dot at every crossing.', .2, m => {
      stem(m, [[0, 0, 0], [.03, .35, -.02], [-.01, .7, -.05], [0, .93, -.03]], 'gridy', .018);
      leaves(m, 'gridy', [[.6, .02, .42, .07, .35, .9], [2.9, .02, .46, .065, .3, 1], [4.7, .02, .38, .06, .4, .9]]);
      m.at(chain(move(0, .94, 0), turnX(1.05), turnY(PI / 4)), () => {
        sepals(m, 'gridy', 4, {len: .17, wide: .03, open: 1.75, curl: -.2, col: (u, v) => ramp(G.deep, G.mid)(v)});
        for (let k = 0; k < 4; k++) m.at(chain(turnY(k * PI / 2), turnZ(.16)), () => {
          const at = (p, q) => { // p and q run along the two outer edges of the square
            const rnd = 1 - .10 * pow(p * q, 5), a = (.012 + .225 * p) * rnd + .02 * p, b = (.012 + .225 * q) * rnd + .02 * q, x = (a - b) * .7071, z = (a + b) * .7071, d = sqrt(x * x + z * z);
            return [x, .012 + (k % 2) * .008 + d * .16 - 1.35 * d * d * d * 2.2 + .05 * x * x / .03 * .6, z];
          };
          m.sheet(16, 16, at, () => hex(G.black), {pat: 3, accent: hex('#25d64a'), thin: .25, gloss: .7, glow: .6});
          for (let i = 1; i < 5; i++) for (let j = 1; j < 5; j++) if ((i + j) % 2 === 0) m.ball(add(at(i / 5, j / 5), [0, .005, 0]), .0075, ramp(G.mid, G.light), {n: 6, m: 4, glow: .8});
        });
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = .075 + (i || j ? 0 : .03); m.tube([[i * .018, .01, j * .018], [i * .028, h, j * .028]], .0045, ramp(G.deep, G.light), {sides: 5, steps: 3}); m.box([i * .028, h + .008, j * .028], .0105, hex(G.light), {glow: .9}); }
      });
    }],
    ['gridy', 'Stepbloom', 'Built from small cubes, like a photo broken into squares and drawn again.', .5, m => {
      const r = random(21), s = .0165, d = s * 2.08;
      for (let k = 0; k < 24; k++) m.box([Math.round(sin(k * .28) * 1.3) * d * .5, k * d + s * .5, 0], s * .82, ramp(...GREEN.gridy)(k / 24));
      for (const [y, dir] of [[4, 1], [8, -1], [12, 1]]) for (let k = 1; k < 6; k++) for (let w = -1; w <= 1; w++) if (abs(w) < 1 || (k > 1 && k < 5)) m.box([dir * k * d, (y + Math.round(k * .6)) * d, w * d], s * .94, ramp(G.deep, G.mid)(k / 9), {gloss: .3});
      m.at(chain(move(0, .90, 0), turnX(.80)), () => {
        const n = 9;
        for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
          const q = sqrt(x * x + z * z), a = Math.atan2(z, x), petal = 4.2 + 5.2 * pow(abs(cos(a * 2)), .9); if (q > petal) continue;
          const y = Math.round(.055 * q * q - (q > 6.5 ? (q - 6.5) * 1.6 : 0)), edge = smooth(petal - 2.6, petal, q); if (edge > .55 && r() < .22) continue;
          const c = q < 2.3 ? hex('#d9ffb8') : ramp(G.light, G.mid, G.deep, G.black, G.black)((q - 2) / (petal - 2.2) + (r() - .5) * .3);
          m.box([x * d, y * d + .01, z * d], s * mix(1, .72, edge), c, {glow: q < 2.3 ? .8 : .35 * (1 - q / petal), gloss: .6});
          if (q < 2.3) m.box([x * d, (y + 1 + (q < 1.2)) * d + .01, z * d], s, ramp('#d9ffb8', G.light)(r()), {glow: .8});
          if (q > 2.5 && q < 5.4 && abs(cos(a * 2)) < .55) m.box([x * d, (y + 1) * d + .01, z * d], s * .9, ramp(G.mid, G.black)(r()), {gloss: .6, glow: .15});
          if (edge > .7 && r() < .4) m.box([x * d * 1.18, (y + 1 + r() * 2) * d, z * d * 1.18], s * .5, hex(r() < .6 ? G.mid : G.black), {glow: .5});
        }
      });
    }],
    ['gridy', 'Brushthistle', 'A woven black bulb holding a brush loaded with green paint.', 0, m => {
      stem(m, [[0, 0, 0], [-.03, .3, 0], [.02, .55, 0], [0, .73, 0]], 'gridy', .02);
      leaves(m, 'gridy', [[.5, .02, .44, .05, .35, .8], [2.6, .02, .48, .05, .3, .9], [4.6, .02, .4, .045, .4, .8], [1.4, .32, .24, .035, .6, .7], [4.2, .4, .2, .03, .6, .7]]);
      m.at(chain(move(0, .72, 0), turnX(.12), turnZ(-.08)), () => {
        const prof = v => [.125 * pow(sin(PI * mix(.06, .80, v)), .75), .25 * v];
        m.lathe(24, 12, prof, () => hex(G.black), {thin: 0, gloss: .4});
        // Woven bands: two families of ribbons that wind in opposite directions, over and under
        for (const dir of [1, -1]) for (let k = 0; k < 11; k++) m.sheet(2, 26, (u, v) => { const [r, y] = prof(v), a = dir * v * 2.3 + (k + (u - .5) * .52) / 11 * TAU, q = r + .005 + .004 * dir * sin(v * 2.3 * 2 * 11 / 2 + k * PI) + .0025 * (1 - abs(u * 2 - 1)); return [sin(a) * q, y, cos(a) * q]; }, (u, v) => dir > 0 ? ramp(G.coal, G.black)(v) : ramp(G.deep, G.mid)(v), {thin: 0, gloss: .9, glow: dir > 0 ? 0 : .18, pat: 0});
        const n = 260, r = random(5);
        for (let k = 0; k < n; k++) {
          const s = sqrt((k + .5) / n), a = k * GOLD, L = mix(.30, .20, s * s) + r() * .025, x = sin(a), z = cos(a), o = .075 * s, sp = .15 * pow(s, 1.5) + r() * .012, y = .235;
          const c = ramp(G.black, G.deep, G.mid, r() < .3 ? '#d9ffb8' : G.light);
          m.tube([[x * o, y, z * o], [x * (o + sp * .35), y + L * .5, z * (o + sp * .35)], [x * (o + sp), y + L, z * (o + sp)]], v => .0048 * (1 - .75 * v * v), v => c(v), {sides: 3, steps: 5, glow: (u, v) => .7 * pow(v, 4), thin: .5});
        }
      });
    }]
  ];
  return list.map(([company, name, idea, yaw, go]) => ({company, name, idea, yaw, make() { const m = new Mesh(); go(m); return m.done(); }}));
})();
if (typeof module !== 'undefined') module.exports = FLOWERS;
