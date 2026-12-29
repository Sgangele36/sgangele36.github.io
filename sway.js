// How a company flower moves. It isn't a blade of grass: the base is planted, the stem is a spring,
// and the head is a weight on top of it that arrives late and settles slowly.
//   lean   how far the top of the stem has moved, as a share of its length
//   nod    how far the head tips beyond the stem, thrown by the stem's own acceleration
//   flex   the same for the outer petals, and `inner` for whatever hangs inside the head
//   bow    how far the stem is pushed out of line where it's touched: [x, z, where along the stem]. Zero at both
//          ends, so the foot stays planted and the head stays on. The bow then tugs the heavy head after it.
// The first four are [x, z] pairs, in radians or close to it.
const SWAY = {
  // span: how far past the top of the stem the middle of the head sits. hz: swings a second. fade: how quickly a swing dies. give: how far a push moves it.
  Dishbloom: {neck: [0, .95, 0], pivot: [0, .97, 0], reach: .33, hz: .52, fade: .15, give: 1, nodHz: .98, nod: .85, flex: 1.5, inner: 3, innerHz: 2.3},
  'Compound dahlia': {neck: [0, .93, -.02], pivot: [0, .93, 0], reach: .25, hz: .44, fade: .19, give: .74, nodHz: .80, nod: .68, flex: 1.0, inner: 0, innerHz: 2},
  Cagebloom: {neck: [0, .725, 0], pivot: [0, .725, 0], reach: .25, hz: .60, fade: .12, give: .86, nodHz: 1.1, nod: .52, flex: 0, inner: 1.3, innerHz: .95, most: .30, span: 1.28}
};
const FEEL = {light: {hz: 1.28, give: 1.35, fade: .8}, natural: {hz: 1, give: 1, fade: 1}, heavy: {hz: .76, give: .66, fade: 1.25}};

const lim = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// Everything worth adjusting by feel. The sliders in tune.js change these while the page runs.
const TUNE = {
  give: 1.95,    // how far a touch bends the stem
  resist: .10,   // seconds a push takes to work its way into the stem: higher feels more solid
  spring: 1.05,  // how fast the stem comes back
  wobble: 0,     // 0 returns once and stops, 1 rocks back and forth
  follow: 1,     // how much the head leans after the stem is touched
  head: 1,       // how far the head swings when it's brushed itself
  leaves: 1.6      // how much the leaves feather
};
// How spread out in time a bend is. Used so each slider changes one thing and leaves the size of the bend alone.
const spread = () => Math.sqrt(2 * TUNE.resist ** 2 + 2 / (TUNE.spring * Math.PI * 2) ** 2), SPREAD = Math.sqrt(2 * .11 ** 2 + 2 / (1.05 * Math.PI * 2) ** 2); // the pace those sizes were set at

class Sway {
  constructor(name, seed = 0) { Object.assign(this, {p: SWAY[name], seed, lean: [0, 0], nod: [0, 0], flex: [0, 0], inner: [0, 0], swing: [0, 0], leaf: [seed * 3, 0, 0, 0], v: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], stir: 0, bow: [0, 0, .5], arch: [0, 0], archV: [0, 0], firm: 0, load: [0, 0, 0, 0, 0, 0, 0, 0], hold: null}); Sway.all.push(this); }
  // What the pointer does to a flower, for step(). Everything is in screen pixels; `was` is where the pointer was one
  // frame ago, `speed` is [x, y] pixels a second, `unit` is how many pixels one flower unit covers.
  static touch(now, was, speed, foot, head, unit, soft = .014) {
    const b = [head[0] - foot[0], head[1] - foot[1]], bb = b[0] * b[0] + b[1] * b[1], v = speed.map(x => x / unit * 1.19);
    const at = (x, y) => { const up = lim(((x - foot[0]) * b[0] + (y - foot[1]) * b[1]) / bb, 0, 1), far = Math.hypot(x - foot[0] - b[0] * up, y - foot[1] - b[1] * up) / unit; return [up, far]; };
    const [up, far] = at(...now), blend = ease(.62, .95, up), near = Math.exp(-far * far / (.02 + .03 * blend)) * up * up;
    const push = [lim(v[0], -4.5, 4.5) * near * 1.15, lim(v[1], -4.5, 4.5) * near * .6], brush = Math.exp(-far * far / .02) * (1 - up) * Math.min(1, Math.hypot(...speed) / unit);
    // A quick pointer can jump right over a thin stem between frames, so look along the path it took
    let hit = 0, where = 0; for (let i = 1; i <= 8; i++) { const [u, d] = at(was[0] + (now[0] - was[0]) * i / 8, was[1] + (now[1] - was[1]) * i / 8), k = Math.exp(-d * d / soft) * ease(.04, .5, u) * (1 - ease(.68, .95, u)); hit += k / 8; where += k * u / 8; }
    return {push, brush, bow: [lim(v[0], -16, 16) * hit, lim(v[1], -16, 16) * hit * .35], at: hit > .002 ? where / hit : null};
  }
  // A finger that lands on the stem without moving nudges it away from the side it landed on
  tap(x, y, foot, head, unit) {
    const p = this.p, {at, bow} = Sway.touch([x, y], [x, y], [unit, 0], foot, head, unit, .05); if (at === null) return;
    const mid = foot[0] + (head[0] - foot[0]) * at, side = Math.abs(x - mid) > 1 ? Math.sign(mid - x) : 1; this.bow[2] = lim(at * (p.span || 1), .3, .7); this.load[0] += side * bow[0] * .17 / TUNE.resist; this.firm = 1; this.stir = Math.min(1, this.stir + .4);
  }
  // brush: 0 to 1, how much the pointer is ruffling the leaves right now.
  // push: [x, z], a shove from the pointer. breeze: 0 to 1. hold: [x, z] while someone has the flower by its head.
  step(dt, t, push = [0, 0], breeze = 1, feel = FEEL.natural, brush = 0, bow = null, at = null) {
    const {p, v, seed: s} = this, TAU = Math.PI * 2, w = p.hz * feel.hz * TAU,  W = p.nodHz * feel.hz * TAU, I = p.innerHz * feel.hz * TAU, F = W * 1.7;
    // Slow air, never two flowers in step. A steady part leans it, gusts come and go over many seconds.
    const gust = .5 + .5 * Math.sin(t * .23 + s * 1.7) * Math.sin(t * .11 + s * .6), air = [(.012 + .020 * gust * Math.sin(t * .8 + s * 2.4)) * breeze, .010 * gust * Math.cos(t * .63 + s * 1.9) * breeze];
    // Leaves feather on their own clock: always a little in the breeze, more for a moment after a touch or a swing
    this.stir += (Math.min(1, brush + Math.hypot(v[0], v[1]) * .8) - this.stir) * dt * (brush > this.stir ? 9 : 1.3);
    this.leaf[0] += dt * (1 + this.stir * .7); this.leaf[1] = breeze * (.75 + .35 * gust) + this.stir * 1.5; this.leaf[1] *= TUNE.leaves;
    // A stem is strong. Touched, it bends once and comes straight back: critically damped, so it never swings past
    // upright, and for the next moment it steadies the head too (`firm`). A push on the head itself still swings freely.
    const onStem = at !== null && bow && Math.hypot(...bow) > .05;
    if (onStem) this.firm += (1 - this.firm) * Math.min(1, dt * 40); else this.firm *= Math.exp(-dt * (Math.hypot(...push) > .3 ? 8 : .22));
    const firm = this.firm, steady = (loose, tight) => loose + (tight - loose) * firm;
    // A solid stem doesn't jump at a touch. The push has to build up inside it first, so it starts slowly and gives way.
    const L = this.load, wide = spread() / SPREAD, push2 = 4.6 * TUNE.give * wide * (TUNE.spring / 1.05) ** 2, tug = 30 * TUNE.follow / wide, slack = TUNE.wobble * .85, soak = Math.min(1, dt / TUNE.resist); [bow ? bow[0] : 0, bow ? bow[1] : 0, push[0], push[1]].forEach((x, k) => { L[k] += (x - L[k]) * soak; L[k + 4] += (L[k] - L[k + 4]) * soak; });
    if (at !== null) this.bow[2] += (lim(at * (p.span || 1), .3, .7) - this.bow[2]) * Math.min(1, dt * (Math.hypot(...this.arch) < .01 ? 60 : 10));
    const quick = TUNE.spring * Math.sqrt(feel.hz) * TAU; for (const k of [0, 1]) { this.archV[k] += (L[k + 4] * push2 * p.give * feel.give - this.arch[k] * quick * quick - this.archV[k] * 2 * (1 - slack) * quick) * dt; this.arch[k] += this.archV[k] * dt; }
    { const far = Math.hypot(...this.arch), keep = far > 1e-4 ? .16 * Math.tanh(far / .16) / far : 1; this.bow[0] = this.arch[0] * keep; this.bow[1] = this.arch[1] * keep; }
    for (const k of [0, 1]) {
      const bend = this.lean[k], far = Math.hypot(...this.lean);
      let a;
      if (this.hold) { a = (this.hold[k] - bend) * 90 - v[k] * 17; } // held: follows the hand, but not instantly
      else a = (air[k] * p.give * feel.give - bend) * w * w * (1 + 9 * far * far) - v[k] * 2 * steady(p.fade * feel.fade, 1.12 - slack) * w + (push[k] * TUNE.head + (L[k + 6] * TUNE.give - push[k] * TUNE.head) * firm) * p.give * feel.give + this.bow[k] * tug; // the stem stiffens as it bends
      v[k] += a * dt; this.lean[k] += v[k] * dt;
      const spring = (at, n, freq, fade, drive) => { const acc = -at[k] * freq * freq - v[n + k] * 2 * fade * freq - drive; v[n + k] += acc * dt; at[k] += v[n + k] * dt; return acc; };
      const b = spring(this.nod, 2, W, steady(.20, .9 - slack * .8), a * 1.5 * p.nod);
      spring(this.flex, 4, F, steady(.26, .9), (a + b * .4) * p.flex);
      const drag = {0: this.leaf[2], 1: this.leaf[3]}; spring(drag, 8, 1.5 * TAU, .22, a * .9); this.leaf[2 + k] = drag[k];
      spring(this.swing, 6, I, steady(.11, .6), (a * 1.1 + b * .5) * p.inner);
    }
    // The hanging piece swings freely but eases off before it could reach the cage around it
    const most = p.most || .6, far = Math.hypot(...this.swing), keep = far > 1e-4 ? most * Math.tanh(far / most) / far : 1; this.inner = this.swing.map(x => x * keep);
  }
}

Sway.all = []; // every flower on the page, for the tuning panel

// The same motion for the vertex shader. part: 0 stem and leaves, 1 head, 2 the piece inside the head.
Sway.GLSL = `
vec3 tip(vec3 v,vec2 a){float l=length(a);if(l<1e-5)return v;vec3 k=vec3(a.y,0.,-a.x)/l;return v*cos(l)+cross(k,v)*sin(l)+k*dot(k,v)*(1.-cos(l));}
// o: vertex already turned to face its way, N: its normal. neck and pivot are turned the same way.
void sway(inout vec3 o,inout vec3 N,float part,vec3 neck,vec3 pivot,float reach,vec2 lean,vec2 nod,vec2 flex,vec2 inner,vec4 leaf,vec3 bow){
  float L=neck.y,drop=.6*dot(lean,lean)*L;
  if(part<-.5){ // a leaf: a slow wave runs from its base to its tip, with a finer shiver riding on it
    float k=floor(-part),v=fract(-part)/.9,d=length(o.xz),w=v*v*d;vec2 r=o.xz/max(d,.001),side=vec2(-r.y,r.x);
    float t=leaf.x,a=t*1.75+k*2.3-v*2.6,b=t*4.6+k*4.1-v*6.5;
    float up=(sin(a)*.085+sin(b)*.020*v)*leaf.y,across=(cos(a*.83+1.)*.050+sin(b*1.1+2.)*.014*v)*leaf.y;
    N=normalize(N-vec3(r.x,0.,r.y)*up*2.2-vec3(side.x,0.,side.y)*across*1.4);
    o.y+=up*w;o.xz+=side*across*w+leaf.zw*w;o.y-=(up*up+across*across)*w*.5;
  }
  if(part<.5){float s=clamp(o.y/L,0.,1.);
    // the bow: a smooth hump that peaks where the stem was touched, flat at the foot and at the head
    float c=bow.z,e=max(2.,2.*c/(1.-c)),f=max(2.,2.*(1.-c)/c),z=clamp(s,.001,.999),hump=pow(z/c,e)*pow((1.-z)/(1.-c),f);
    o.xz+=(lean*s*s*(3.-s)*.5+bow.xy*hump)*L;o.y-=drop*s*s*s;N=tip(N,lean*(3.*s-1.5*s*s)+bow.xy*hump*(e/z-f/(1.-z)));return;}
  vec2 a=lean*1.5+nod;vec3 q=o-neck;
  float in_=clamp(part-1.,0.,1.);q=tip(o-pivot,inner*in_)+pivot-neck;N=tip(N,inner*in_);
  float r=min(length(q)/reach,1.3);a+=flex*r*r*(1.-in_);
  N=tip(N,a);o=neck+vec3(lean.x*L,-drop,lean.y*L)+tip(q,a);
}`;
if (typeof module !== 'undefined') module.exports = {Sway, SWAY, FEEL, TUNE};
