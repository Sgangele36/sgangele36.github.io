// Draws the flowers in a small patch of the meadow. One WebGL2 context paints every picture on the page:
// each view is drawn off screen, then copied onto its own 2D canvas.
const garden = (() => {
  const {sin, cos, PI, sqrt, max, min} = Math;
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // The three looks, taken from the open meadow, standing name and fireflies versions
  const LOOKS = {
    morning: {top: lin('#6fbcd2'), low: lin('#e6f6ee'), hill: lin('#a3cda4'), hill2: lin('#7fb77f'), gA: lin('#3f8432'), gB: lin('#79b33f'), gTip: lin('#d3ea80'), sunC: [1.75, 1.6, 1.3], amb: [.62, .74, .86], bounce: [.26, .34, .16], L: [-.55, .72, .5], sunAt: [-.7, .5], sunSize: 0, disc: lin('#fffbe8'), glow: .25, stars: 0, night: 0},
    evening: {top: lin('#ef9550'), low: lin('#ffe3a2'), hill: lin('#eaa964'), hill2: lin('#c98742'), gA: lin('#8d5219'), gB: lin('#c4852a'), gTip: lin('#ffdc82'), sunC: [2.2, 1.35, .72], amb: [.72, .56, .50], bounce: [.42, .25, .10], L: [.80, .42, .20], sunAt: [.62, .24], sunSize: .07, disc: lin('#fff8e0'), glow: .5, stars: 0, night: .25},
    night: {top: lin('#0a2434'), low: lin('#2f7476'), hill: lin('#235c61'), hill2: lin('#1b4c50'), gA: lin('#123f35'), gB: lin('#23604a'), gTip: lin('#7dbd8c'), sunC: [.52, .76, .92], amb: [.15, .25, .36], bounce: [.03, .08, .08], L: [.50, .74, .42], sunAt: [.62, .2], sunSize: .05, disc: lin('#fdf5dc'), glow: .22, stars: 1, night: 1}
  };
  const copy = l => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));
  const look = copy(LOOKS.evening); let goal = 'evening';
  const ease = k => { for (const [n, v] of Object.entries(LOOKS[goal])) if (Array.isArray(v)) v.forEach((x, i) => look[n][i] += (x - look[n][i]) * k); else look[n] += (v - look[n]) * k; };

  const head = `#version 300 es
precision highp float;precision highp sampler2DShadow;
uniform mat4 VP,LP;uniform float t,night;uniform vec3 eye,L,sunC,amb,bounce,gA,gB,gTip,low,hill2;uniform sampler2DShadow sh;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float shade(vec3 w,float b){vec4 q=LP*vec4(w,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;float a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture(sh,vec3(s.xy+(vec2(i,j)-1.5)*.00125,s.z-b));return a/16.;}
vec3 show(vec3 c){c=1.-exp(-c*1.35);return pow(c,vec3(1./2.2));}
`;
  const flowerV = head + Sway.GLSL + `in vec3 p,nn,col,acc;in vec2 uv;in vec4 mt;in float part;uniform mat3 turn;uniform vec3 at,neck,pivot;uniform vec2 lean,nod,flex,inner;uniform vec4 leaf;uniform vec3 bow;uniform float reach;uniform mat4 V;
out vec3 w,N,c,ac;out vec2 q;out vec4 m;
void main(){vec3 o=turn*p;N=turn*nn;sway(o,N,part,turn*neck,turn*pivot,reach,lean,nod,flex,inner,leaf,bow);w=o+at;c=col;ac=acc;q=uv;m=mt;gl_Position=V*vec4(w,1.);}`;
  const P = {
    shadow: [flowerV, `#version 300 es
precision mediump float;out vec4 f;void main(){f=vec4(1.);}`],
    flower: [flowerV, head + `in vec3 w,N,c,ac;in vec2 q;in vec4 m;out vec4 f;
float line(float x,float d){float a=abs(fract(x-.5)-.5),e=fwidth(x);return smoothstep(d+e,d-e*.2,a);}
void main(){
  vec3 V=normalize(eye-w),n=normalize(N);if(dot(n,V)<0.)n=-n;
  vec3 k=pow(c,vec3(2.2)),A=pow(ac,vec3(2.2));float g=m.x,thin=m.y,gloss=m.z;int pat=int(m.w+.5);float x=q.x*2.-1.;
  if(pat==1){float r=sin(x*22.+x*q.y*7.);k*=1.+.13*r*smoothstep(0.,.3,q.y);k*=1.-.22*exp(-x*x*90.)*(1.-q.y);n=normalize(n+vec3(.05*r,0.,0.));}
  else if(pat==2){float e=q.y*9.,s=mod(floor(q.x*6.)+floor(e),2.);vec2 d=abs(fract(vec2(q.x*6.,e))-.5);float gap=smoothstep(.5,.45,max(d.x,d.y));k=mix(k,A*mix(.55,1.15,q.y),s*gap);g=s*gap*.3;}
  else if(pat==3){float z=max(line(q.x*5.,.028),line(q.y*5.,.028)),rim=max(smoothstep(.955,.985,q.x),smoothstep(.955,.985,q.y));z=max(z,rim);k=mix(k*(1.+.5*n2(q*40.)),A,z);g*=z;}
  else if(pat==4){float r=smoothstep(.7,1.,sin(abs(x)*9.-q.y*46.));k*=1.-.16*r;k*=1.+.5*exp(-x*x*220.);}
  else if(pat==5){vec2 d=abs(vec2(fract(q.x+.5)-.5,(q.y-.50)*1.22));float b=length(max(d-vec2(.17,.20),0.))-.10,win=smoothstep(.012,-.012,b),bar=smoothstep(.034,.022,abs(b));
    vec3 lamp=A*mix(1.15,.55,smoothstep(0.,.42,length(d)));k=mix(k*(1.+.16*sin(q.x*56.)),lamp,win);k=mix(k,A*.55,bar*.75);g*=win;gloss=mix(gloss,.3,win);}
  else if(pat==6){float r=smoothstep(.55,.95,sin(q.y*62.))*smoothstep(.93,.8,abs(x))*smoothstep(.2,.32,q.y)*smoothstep(.96,.88,q.y);k=mix(k,A,r*.28);}
  float d=dot(n,L),s=shade(w+n*.006,.0016),wrap=max((d+.28)/1.28,0.);
  vec3 sky=mix(bounce,amb,n.y*.5+.5);
  vec3 o=k*(sunC*wrap*mix(.10,1.,s)+sky*mix(.72,1.,s));
  o+=pow(k,vec3(.72))*k*3.*sunC*max(-d,0.)*thin*mix(.35,1.,s);
  vec3 H=normalize(L+V);o+=sunC*pow(max(dot(n,H),0.),mix(18.,70.,min(gloss,1.)))*gloss*.42*s;
  float F=pow(1.-max(dot(n,V),0.),3.5);o+=(amb*.55+sunC*.12)*F*(.18+gloss*.55);
  o+=k*g*mix(.18,2.3,night);
  o+=k*night*.10*thin;
  f=vec4(show(o),1.);}`],
    grass: [head + `in vec2 q;in vec4 a;out vec3 c;out vec3 w;uniform vec4 trail[10];uniform float breeze;
void main(){float h=a.z,v=q.y,s=a.w,z=s*44.;vec2 r=vec2(cos(z),sin(z))*(.18+.3*fract(s*91.))+vec2(.08,0.);
  r+=vec2(sin(t*(.8+.5*fract(s*13.))+s*40.+a.x*.6),cos(t*.7+s*31.))*.035*breeze+vec2(n2(a.xy*.5+vec2(-t*.25,0.))-.4,0.)*.16*breeze;for(int i=0;i<10;i++){vec2 d=a.xy-trail[i].xy;float l=dot(d,d);r+=(d/(sqrt(l)+.05)*.9+vec2(trail[i].w*1.1,0.))*trail[i].z*(.7+.6*fract(s*37.))*exp(-l*11.);}
  vec3 p=vec3(a.x,0.,a.y);p.xz+=r*h*v*v;p.y+=h*v*(1.-.3*min(dot(r,r),1.6)*v);p.x+=q.x*(.0065+.0025*fract(s*7.))*(1.-v*v*.94)*(1.+max(.5-a.y,0.)*.32);
  float pick=fract(s*57.);vec3 k=mix(gA,gB,n2(a.xy*1.3)*.7+pick*.3);k=mix(k*.30,mix(k,gTip,.18+.42*pick),pow(v,.9));
  float far=1.-exp(-max(-a.y-.3,0.)*.10);c=k*(sunC*.52+amb*.36);c=mix(c,low*.6,far*.7);w=p+vec3(0.,.015,0.);gl_Position=VP*vec4(p,1.);}`,
      head + `in vec3 c,w;out vec4 f;void main(){f=vec4(show(c*mix(.42,1.,shade(w,.003))),1.);}`],
    ground: [head + `in vec2 q;out vec3 w;void main(){w=vec3(q.x*40.,0.,q.y*21.-18.);gl_Position=VP*vec4(w,1.);}`, head + `in vec3 w;out vec4 f;void main(){float d=max(-w.z-.3,0.);vec3 k=mix(gA*.32,mix(gB,gTip,.3),1.-exp(-d*.4))*(sunC*.52+amb*.36);k=mix(k,low*.6,(1.-exp(-d*.10))*.7);f=vec4(show(k*mix(.45,1.,shade(w,.003))),1.);}`],
    sky: [`#version 300 es
in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q,.99999,1.);}`, head + `in vec2 s;out vec4 f;uniform vec3 top,hill,disc;uniform vec2 sunAt,lens;uniform float hz,sunSize,glow,stars,pan;
void main(){vec2 u=vec2(s.x*lens.x,s.y*lens.y-hz);float v=u.y,x=u.x+pan;vec3 c=mix(low,top,smoothstep(0.,.62,v));
  vec2 e=vec2(u.x-sunAt.x*min(lens.x*1.5,1.),v-sunAt.y*.62);float l=length(e);float cl=n2(vec2(x*3.-t*.015,v*13.))*.6+n2(vec2(x*8.-t*.03,v*31.))*.3+n2(vec2(x*19.,v*60.))*.1;
  c=mix(c,mix(low,vec3(1.),.25),smoothstep(.52,.8,cl)*smoothstep(.02,.16,v)*mix(.55,.10,stars));c+=sunC*exp(-l*5.)*glow*.5;c=mix(c,disc*2.6,smoothstep(.003,-.003,l-sunSize*.62)*step(.001,sunSize));
  vec2 g=vec2(x,v)*46.;float k=h1(floor(g));c+=step(.93,k)*smoothstep(.10,0.,length(fract(g)-.5))*(.6+.4*sin(t*1.2+k*300.))*stars*smoothstep(.05,.2,v);
  float a=.022+.05*n2(vec2(x*3.6+3.,1.))+.006*n2(vec2(x*21.,2.)),b=.004+.018*n2(vec2(x*5.+9.,5.))+.016*n2(vec2(x*40.,7.))+.009*n2(vec2(x*110.,7.));
  c=mix(c,mix(hill,low,.45),smoothstep(.0015,-.0015,v-a));c=mix(c,hill2,smoothstep(.0015,-.0015,v-b)*.9);f=vec4(show(c),1.);}`],
    fly: [head + `in vec4 a;out float k;uniform float px;void main(){vec3 p=vec3(a.x+sin(t*.31+a.w*9.)*.22,a.y+sin(t*.43+a.w*17.)*.14,a.z+cos(t*.27+a.w*23.)*.25);k=pow(.5+.5*sin(t*1.5+a.w*40.),1.6);gl_Position=VP*vec4(p,1.);gl_PointSize=clamp(px/gl_Position.w,2.,60.);}`,
      `#version 300 es
precision mediump float;in float k;uniform float night;out vec4 f;void main(){float l=length(gl_PointCoord-.5)*2.;f=vec4(1.,.85,.42,1.)*(smoothstep(.22,.08,l)+pow(max(1.-l,0.),2.5)*.5)*k*smoothstep(.4,1.,night);}`]
  };

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const view = (e, c) => { const z = unit(e.map((x, i) => x - c[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
  const lens = (tan, asp, n, f) => new Float32Array([1 / tan / asp, 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  const flat = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);

  const cv = document.createElement('canvas'), g = cv.getContext('webgl2', {antialias: true, alpha: false}); if (!g) return null;
  cv.width = cv.height = 16;
  const build = ([vs, fs]) => {
    const p = g.createProgram();
    for (const [ty, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
    ['p', 'nn', 'col', 'uv', 'mt', 'acc', 'part'].forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p);
    const u = {}; for (let i = 0, m = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < m; i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return {p, u};
  };
  const prog = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, build(v)]));
  const buffer = (data, kind = g.ARRAY_BUFFER) => { g.bindBuffer(kind, g.createBuffer()); g.bufferData(kind, data, g.STATIC_DRAW); };
  const array = (k, name, n, each = 0) => { const l = g.getAttribLocation(prog[k].p, name); if (l < 0) return; g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(l, each); };
  const vao = go => { const v = g.createVertexArray(); g.bindVertexArray(v); go(); g.bindVertexArray(null); return v; };
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const sky = vao(() => { buffer(quad); array('sky', 'q', 2); }), ground = vao(() => { buffer(quad); array('ground', 'q', 2); });
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const NARROW = 5000, WIDE = 19000, blades = [];
  for (let i = 0; i < WIDE; i++) { const near = i < NARROW, z = (near ? 1.15 : 1.75) - Math.pow(r(), 1.5) * (near ? 11 : 15), half = near ? .7 + (1.15 - z) * .27 : 2.5 + (1.15 - z) * .75, x = (r() * 2 - 1) * half; blades.push(x, z, (.20 + r() * .20) * (z > .45 ? .55 : 1 + max(-z - 1, 0) * .09), r()); }
  const grass = vao(() => { buffer(new Float32Array([-1, 0, 1, 0, -1, .35, 1, .35, -1, .7, 1, .7, 0, 1])); array('grass', 'q', 2); buffer(new Float32Array(blades)); array('grass', 'a', 4, 1); });
  const flies = Array.from({length: 60}, () => [(r() * 2 - 1) * (r() < .5 ? 1 : 3.4), .2 + r() * 1.3, .7 - r() * 3.6, r()]).flat();
  const fly = vao(() => { buffer(new Float32Array(flies)); array('fly', 'a', 4); });
  const SH = 1536, dep = g.createTexture(); g.bindTexture(g.TEXTURE_2D, dep); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, SH, SH);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, dep, 0); g.drawBuffers([g.NONE]); g.bindFramebuffer(g.FRAMEBUFFER, null);

  const cache = []; const mesh = i => cache[i] ||= (() => {
    const m = FLOWERS[i].make(), v = vao(() => { buffer(m.data); [3, 3, 3, 2, 4, 3].reduce((o, n, l) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 72, o); return o + n * 4; }, 0); buffer(m.parts); g.enableVertexAttribArray(6); g.vertexAttribPointer(6, 1, g.FLOAT, false, 0, 0); buffer(m.index, g.ELEMENT_ARRAY_BUFFER); });
    return {v, n: m.index.length, height: m.height};
  })();

  // view: {plants: [{i, x, z, yaw, grow, bend: [x, z]}], pitch, dist, aim: [x, y, z], fov, wide, push, t}
  function draw(ctx, W, H, o) {
    if (cv.width < W || cv.height < H) { cv.width = max(cv.width, W); cv.height = max(cv.height, H); }
    const L = unit(look.L), tan = Math.tan(o.fov / 2), asp = W / H, c = o.aim, eye = [c[0], c[1] + sin(o.pitch) * o.dist, c[2] + cos(o.pitch) * o.dist];
    const VP = mul(lens(tan, asp, .1, 80), view(eye, c)), R = o.wide ? 1.75 : .95, mid = [c[0], o.wide ? .6 : .62, 0], LP = mul(flat(R, 0, 8), view(mid.map((x, i) => x + L[i] * 4), mid));
    const use = k => { const {p, u} = prog[k]; g.useProgram(p); for (const [n, v] of [['VP', VP], ['LP', LP]]) if (u[n]) g.uniformMatrix4fv(u[n], false, v); if (u.eye) g.uniform3fv(u.eye, eye); if (u.L) g.uniform3fv(u.L, L); if (u.t) g.uniform1f(u.t, o.t);
      for (const n of ['sunC', 'amb', 'bounce', 'gA', 'gB', 'gTip', 'low', 'hill', 'hill2', 'top', 'disc']) if (u[n]) g.uniform3fv(u[n], look[n]); for (const n of ['night', 'sunSize', 'glow', 'stars']) if (u[n]) g.uniform1f(u[n], look[n]); if (u.sunAt) g.uniform2fv(u.sunAt, look.sunAt); if (u.sh) g.uniform1i(u.sh, 0); return u; };
    const plants = (k, V) => { const u = use(k); g.uniformMatrix4fv(u.V, false, V); for (const q of o.plants) { const m = mesh(q.i), a = q.yaw, s = sin(a), d = cos(a); g.uniformMatrix3fv(u.turn, false, [d, 0, -s, 0, 1, 0, s, 0, d]); g.uniform3f(u.at, q.x || 0, 0, q.z || 0); { const w = q.sway; g.uniform3fv(u.neck, w.p.neck); g.uniform3fv(u.pivot, w.p.pivot); g.uniform1f(u.reach, w.p.reach); for (const n of ['lean', 'nod', 'flex', 'inner']) g.uniform2fv(u[n], w[n]); g.uniform4fv(u.leaf, w.leaf); g.uniform3fv(u.bow, w.bow); } g.bindVertexArray(m.v); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0); } };
    g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.bindTexture(g.TEXTURE_2D, null);
    g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, SH, SH); g.clear(g.DEPTH_BUFFER_BIT); plants('shadow', LP);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.bindTexture(g.TEXTURE_2D, dep); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST); { const u = use('sky'); g.uniform2f(u.lens, tan * asp, tan); g.uniform1f(u.hz, Math.tan(o.pitch)); g.uniform1f(u.pan, o.pan || 0); g.bindVertexArray(sky); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    g.enable(g.DEPTH_TEST); use('ground'); g.bindVertexArray(ground); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    { const u = use('grass'); g.uniform4fv(u['trail[0]'], o.trail); g.uniform1f(u.breeze, o.breeze); g.bindVertexArray(grass); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 7, o.wide ? WIDE : NARROW); }
    plants('flower', VP);
    if (look.night > .4) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); const u = use('fly'); g.uniform1f(u.px, H * .085); g.bindVertexArray(fly); g.drawArrays(g.POINTS, 0, 60); g.depthMask(true); g.disable(g.BLEND); }
    ctx.drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H);
    // For the pointer: where a point lands on screen (0 to 1), and which ground point is under the pointer
    const z = unit(eye.map((x, i) => x - c[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
    seen = {on: p => { const h = [0, 1, 3].map(r => VP[r] * p[0] + VP[4 + r] * p[1] + VP[8 + r] * p[2] + VP[12 + r]); return [h[0] / h[2] * .5 + .5, .5 - h[1] / h[2] * .5]; },
      ground: (u, v, tall = .15) => { const d = [0, 1, 2].map(i => x[i] * (u * 2 - 1) * tan * asp + y[i] * (1 - v * 2) * tan - z[i]); if (d[1] > -.02) return null; const k = (tall - eye[1]) / d[1]; return [eye[0] + d[0] * k, eye[2] + d[2] * k]; },
      unitsHigh: 2 * tan * o.dist};
  }
  let seen = null;
  return {draw, get seen() { return seen; }, ease, set: k => goal = k, get settled() { return Math.abs(look.night - LOOKS[goal].night) < .004 && Math.abs(look.sunSize - LOOKS[goal].sunSize) < .001 && Math.abs(look.sunC[0] - LOOKS[goal].sunC[0]) < .004; }, tall: i => mesh(i).height};
})();
