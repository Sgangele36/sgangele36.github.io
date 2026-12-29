// One field, three times of day. Real 3D grass in WebGL2 where every blade is simulated on its own.
const TIMES = {
  morning: {sky: ['#8fd0dc', '#eef6e2'], haze: '#d3e8cf', grass: ['#4f9a3a', '#86bf45', '#d8ee86'], ridge: ['#bfdcc6', '#a9d0a0'], tree: '#4f8f3f', cloud: '#ffffff', disc: '#fffbe8', sunC: '#fff2c4', title: ['#0e4a55', '#1d6a62'], mote: '#ffffff',
    sun: [.6, .62], n: {size: .07, glow: .22, clouds: .75, stars: 0, hazeK: .017, shade: .28, night: 0, mote: .7}},
  evening: {sky: ['#f6a85c', '#ffe9b0'], haze: '#ffdf9e', grass: ['#a4631f', '#cf9130', '#ffe08c'], ridge: ['#f2bb74', '#e5a65c'], tree: '#a65f26', cloud: '#ffe3b5', disc: '#fff8e0', sunC: '#fff0d0', title: ['#7a2a12', '#a8431a'], mote: '#fff3c4',
    sun: [.35, .17], n: {size: .17, glow: .18, clouds: .45, stars: 0, hazeK: .02, shade: .22, night: .12, mote: .8}},
  night: {sky: ['#0c2c3d', '#2f7476'], haze: '#2f7272', grass: ['#1c5445', '#2d7257', '#8fcb98'], ridge: ['#286468', '#22595c'], tree: '#1b4f49', cloud: '#6fb0b0', disc: '#fdf5dc', sunC: '#7fc4bd', title: ['#fdf5dc', '#bfe0c4'], mote: '#ffd873',
    sun: [.7, .62], n: {size: .055, glow: .28, clouds: .14, stars: .9, hazeK: .022, shade: .38, night: 1, mote: 1}}
};

// How the grass answers the pointer. The blades under it bend on the same frame, then one ring rolls outward.
//   size: touch radius. force: how far touched blades go. power, far, pace: strength, reach and speed of the
//   ring, in touch radii. every: how far the pointer travels before the next ring. back: how firmly blades
//   return. fade, vary: how long they rock (lower is calmer). tip: how closely the tip follows, and how soon it stops.
const GRASS = {size: .42, force: .0552, power: .024, far: 4.2, pace: 8, every: .8, shrink: .55, soften: .2, back: .021, fade: .865, vary: .035, tip: [.16, .08, .74]};

const COMPANIES = [
  {id: 'wealthfront', name: 'Wealthfront', badge: true, note: 'Senior iOS Engineer', years: '2022 - Now', brand: '#4b3fd6', url: 'https://apps.apple.com/us/app/wealthfront-save-and-invest/id816020992'},
  {id: 'pbs', name: 'PBS', badge: true, note: 'iOS developer', years: '2019 - 2022', brand: '#2a2fb0', url: 'https://apps.apple.com/us/app/pbs-watch-tv-documentaries/id398349296'},
  {id: 'gridy', name: 'Gridy', badge: true, note: 'An app for artists using the grid drawing method', brand: '#147a3d', url: 'https://apps.apple.com/us/app/gridy/id1504019093'}];

function field(o) {
  o = {blades: 46000, tall: .48, eye: 1.7, land: [1, 2.2, 0, 3.4, 6.5, .1], hill: [0, 40, 1, 0], hill2: [0, 40, 1, 0], dark: 0, gap: 20, gapS: 50, minSky: .46, horizon: 0, ridges: [[.03, .09, .9, .35], [-.01, .07, 1.3, .3]],
    flowers: [[0, '#ffffff', 420, .54, .045, 1], [0, '#ffd84a', 260, .5, .036, 3], [0, '#f58ab0', 200, .54, .04, 5]], trees: [], grow: 1.35, apart: 1, title: null, spots: [[-.5, 5.4], [.12, 6.2], [.62, 5]], spotsS: [[-.6, 6.6], [.02, 5.2], [.6, 6.8]], big: 1.25, more: 0, lush: 0, low: 1, sun: {}, seed: 11, ...o};
  const F = 1.7, NEAR = 1.3, REACH = 105, FAR = 240, small = (w = stage.clientWidth, h = stage.clientHeight) => w < 700 || w / h < .8;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // --- time of day: every colour is a number that can glide to the next palette
  const flat = k => { const T = TIMES[k], s = small() ? o.sunS || [.6, k === 'evening' ? .16 : .2] : o.sun[k] || T.sun; return {when: ['morning', 'evening', 'night'].map(x => +(x === k)), sky0: rgb(T.sky[0]), sky1: rgb(T.sky[1]), hazeC: rgb(T.haze), gA: rgb(T.grass[0]), gB: rgb(T.grass[1]), gTip: rgb(T.grass[2]), ridge0: rgb(T.ridge[0]), ridge1: rgb(T.ridge[1]), treeC: rgb(T.tree), cloudC: rgb(T.cloud), disc: rgb(T.disc), sunC: rgb(T.sunC), ink: rgb(T.title[0]), ink2: rgb(T.title[1]), moteC: rgb(T.mote), sun: s, ...Object.fromEntries(Object.entries(T.n).map(([a, b]) => [a, [b]]))}; };
  let time, look, from, to, blend = 1;
  const setTime = (k, now) => { if (k === time) return; time = k; dress(k); to = flat(k); from = look || to; blend = now || !look || still.matches ? 1 : 0; look = blend ? to : from; };
  // --- land: the same shape in script and in the shader
  const edge = x => o.land[4] + Math.sin(x * .32 + o.land[1]) * .9 + x * o.land[5];
  //   roll, seed, tilt, drop, where the drop begins, how that brow slants, how long the drop is, how much the near ground dips first
  o.land = [...o.land, 13, 0].slice(0, 8); const hillL = o.hill, pickHill = () => { o.hill = small() && o.hillS || hillL; }; pickHill();
  const mound = ([hx, hd, hw, hh], x, d) => hh * Math.exp(-((x - hx) ** 2 + (d - hd) ** 2 * 1.4) / (hw * hw));
  const land = (x, d) => { const [a, s, sl, dr, , , run, dip] = o.land, e = edge(x); return (Math.sin(x * .06 + s) * .5 + Math.sin(d * .085 + s * 1.7 + x * .02) * .6 + Math.sin(x * .021 - d * .03 + s)) * a * smooth(9, 40, d) + sl * x * smooth(2, 30, d) - dr * smooth(e, e + run, d) - dip * smooth(0, e, d) + mound(o.hill, x, d) + mound(o.hill2, x, d); };
  const common = `#version 300 es
precision highp float;
uniform float t,asp,tail,hy,cx,eye,lush,hazeK,shade,dark,night;uniform float P[8];uniform vec4 hill,hill2;uniform vec2 sun;
uniform vec3 gA,gB,gTip,hazeC;uniform vec3 zoom;uniform vec4 slab;uniform float slabTurn;
// 1 at the rock's edge, less inside it
float slabAt(vec2 p){if(slab.z<=0.)return 9.;vec2 q=p-slab.xy;float c=cos(slabTurn),s=sin(slabTurn);return length(vec2(q.x*c+q.y*s,-q.x*s+q.y*c)/slab.zw);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float edge(float x){return P[4]+sin(x*.32+P[1])*.9+x*P[5];}
float mound(vec4 h,vec2 p){vec2 q=p-h.xy;return h.w*exp(-(q.x*q.x+q.y*q.y*1.4)/(h.z*h.z));}
float land(vec2 p){float x=p.x,d=p.y,e=edge(x);return (sin(x*.06+P[1])*.5+sin(d*.085+P[1]*1.7+x*.02)*.6+sin(x*.021-d*.03+P[1]))*P[0]*smoothstep(9.,40.,d)+P[2]*x*smoothstep(2.,30.,d)-P[3]*smoothstep(e,e+P[6],d)-P[7]*smoothstep(0.,e,d)+mound(hill,p)+mound(hill2,p);}
// tail: the visible page's share of the picture. The rest is more meadow below it.
vec4 clip(vec3 w){float d=w.z,y=((w.y-eye)*${F}+hy*d-zoom.y*d)*zoom.z;return vec4(((w.x-cx)*${F}/asp-zoom.x*d)*zoom.z,tail==1.?y:(y-d)*tail+d,d*${((FAR + 60.5) / (FAR + 59.5)).toFixed(6)}-${((FAR + 60) / (FAR + 59.5)).toFixed(6)},d);}
float swell(vec2 p){return smoothstep(.3,.9,n(p*vec2(.07,.1)+vec2(-t*.14,t*.05)));}
// resting lean plus the faintest breeze, with a rhythm of its own for each blade
vec2 rest(vec2 p,float s){float a=s*43.98;
  return vec2(cos(a),sin(a)*.6)*(.14+.34*fract(s*91.))+vec2(.04,.1)
    +vec2(sin(t*(.55+fract(s*17.)*.9)+s*80.),cos(t*(.5+fract(s*29.)*.8)+s*63.)*.6)*.017+vec2(.02,.005)*swell(p)*(.4+fract(s*7.)*1.2);}
vec3 lit(vec2 p){return mix(vec3(1.),mix(vec3(.2,.36,.36),vec3(.42,.5,.52),night),dark*(1.-smoothstep(edge(p.x)-1.,edge(p.x)+4.,p.y)));}
${GROVE.ground}
float underTree(vec2 p){return shadeOn*textureLod(shadeTex,vec2(p.x/120.+.5,p.y/80.),0.).r;}
vec3 tone(vec2 p){float by=mix(.5,1.,smoothstep(.85,1.4,slabAt(p)));float c=smoothstep(.45,.75,n(p*.032+vec2(-t*.02,3.)));return by*mix(gA,gB,n(p*.17)*.75+.12)*(1.-c*shade)*lit(p)*mix(vec3(1.),mix(vec3(.42,.6,.58),vec3(.55,.62,.68),night),treeShade(p));}
vec3 haze(vec3 c,float d){return mix(c,hazeC,1.-exp(-max(d-5.,0.)*hazeK));}
`;
  const stand = () => blooms.flatMap(f => [f.x, f.d]);
  // Gridy's stem and leaves are nearly black, which is lost on shaded grass. Lift them to a clear green.
  const freshen = m => m.parts.forEach((p, i) => { if (p <= 0) [.075, .225, .12].forEach((v, k) => { m.verts[i * 10 + 6 + k] = m.verts[i * 10 + 6 + k] * 1.35 + v; }); });
  const S = {
    sky: [`#version 300 es
in vec2 q;void main(){gl_Position=vec4(q,.9999,1.);}`, common + `uniform vec2 r;uniform float low;uniform vec3 sky0,sky1,cloudC,disc,sunC,ridge0,ridge1;uniform float size,glow,clouds,stars;out vec4 f;
void main(){
  vec2 s=((gl_FragCoord.xy-vec2(0.,low))/r*2.-1.)/zoom.z+zoom.xy;float v=s.y-hy,u=s.x*asp+cx*.02;
  vec3 c=mix(sky1,sky0,smoothstep(0.,1.15,v));
  float l=length(vec2((s.x-sun.x)*asp,v-sun.y));
  float cl=n(vec2(u*1.6-t*.02,v*7.))*.6+n(vec2(u*4.-t*.035,v*17.))*.28+n(vec2(u*9.-t*.05,v*34.))*.12;
  c=mix(c,cloudC,smoothstep(.52,.78,cl)*smoothstep(.02,.35,v)*clouds);
  c=min(c+sunC*exp(-l*2.6)*glow,1.);c=mix(c,disc,smoothstep(.004,-.004,l-size));
  vec2 g=s*vec2(asp,1.)*34.;float k=h1(floor(g));c+=step(.94,k)*smoothstep(.09,.0,length(fract(g)-.5))*(.55+.35*sin(t*1.2+k*300.))*stars;
  ${o.ridges.map(([y, a, fq, ro], i) => { const z = (i * 7.3 + 1.7).toFixed(2); return `{float x=(u+cx*${(.012 * i).toFixed(3)})*${fq.toFixed(2)}+${z};float m=${y.toFixed(3)}+${a.toFixed(3)}*(n(vec2(x,${z}))-.35+${ro.toFixed(2)}*(.5*n(vec2(x*2.7,${z}))+.25*n(vec2(x*7.1,${z}))-.35));
   c=mix(c,mix(mix(ridge0,ridge1,${(i / Math.max(1, o.ridges.length - 1)).toFixed(2)}),hazeC,smoothstep(0.,${(a * 1.1 + .05).toFixed(3)},m-v)*.75),smoothstep(-.002,.002,m-v));}`; }).join('\n')}
  f=vec4(c+(h1(gl_FragCoord.xy)-.5)*.012,1.);}`],
    ground: [common + `in vec2 q;out vec2 p;void main(){p=vec2(q.x*q.y,q.y);gl_Position=clip(vec3(p.x,land(p),p.y));}`,
      common + `in vec2 p;out vec4 f;void main(){vec3 c=tone(p);float far=smoothstep(4.,45.,p.y);c=mix(c*.5,mix(c*(1.-.14*lush),gTip*lit(p),(.3+swell(p)*.08)*(1.-.6*lush)),far);f=vec4(haze(c,p.y),1.);}`],
    blade: [common + `in vec2 q;in vec4 a;in vec2 z;in vec4 st;uniform float copy,more,low;uniform vec2 stand[3];out vec3 c;out float side;
void main(){vec2 p=a.xy;float h=a.z*(1.-smoothstep(70.,104.,a.y)),w=q.y,s=a.w;side=q.x*(1.-w);h*=mix(1.,low,smoothstep(8.,24.,a.y))*(1.-.55*step(.001,1.-low)*underTree(a.xy)*smoothstep(8.,16.,a.y));
  // far away each blade is drawn again a few times nearby, so the distance stays full without more to simulate
  if(copy>.5){s=fract(a.w*(7.+copy*13.7)+copy*.37);p+=(vec2(fract(s*113.),fract(s*271.))-.5)*a.y*.036;h*=(.78+.44*fract(s*37.))*smoothstep(8.,16.,a.y)*step(fract(s*59.),more-copy+1.);}
  // the grass is shorter around each company flower and on the viewer's side of it, so stems and leaves show
  for(int i=0;i<3;i++){vec2 e=normalize(vec2(cx,0.)-stand[i]),o=p-stand[i];float along=dot(o,e),off=abs(o.x*e.y-o.y*e.x);h*=1.-.46*smoothstep(.56,.24,off)*smoothstep(-.5,-.15,along)*smoothstep(1.7,.7,along);}
  float q0=slabAt(p),front=clamp((slab.y-p.y)/max(slab.w,.01)*1.2+.3,0.,1.);h*=smoothstep(.93,1.,q0)*mix(mix(.62,.17,front),1.,smoothstep(1.05,mix(2.1,2.7,front),q0));
  vec2 b=rest(p,s)+st.xy,tip=clamp(st.zw-st.xy,-.9,.9);float l=length(b);b/=max(1.,l/1.25);
  vec2 all=b+tip*.6;vec3 g=vec3(p.x,land(p),p.y);
  g.xz+=(b*w*w*.8+tip*w*w*w*.55)*h;g.y+=h*w*(1.-.32*min(dot(all,all),1.6)*w);g.x+=q.x*z.x*(1.-w*w*.94);
  vec3 k=tone(p);float hot=swell(p)*.07+clamp(length(st.xy)-.1,0.,1.)*mix(.24,.62,smoothstep(10.,32.,p.y));
  c=haze(mix(k*mix(.42,.86-.2*lush,smoothstep(8.,40.,p.y)),mix(k,gTip*lit(p),.32+hot+.4*fract(s*57.)),pow(w,.8)),p.y);if(z.y>.5)c=haze(k*.75,p.y);
  gl_Position=clip(g);}`, `#version 300 es
precision mediump float;in vec3 c;in float side;out vec4 f;void main(){f=vec4(c*(1.+.09*sign(side)),1.);}`],
    bloom: [common + `in vec2 q;in vec4 a;in vec4 col;in float size;in vec4 st;uniform vec3 treeC;out vec2 u;out vec4 k;out float dd,rnd;
void main(){vec2 p=a.xy;u=q;k=col;dd=p.y;rnd=a.w;vec3 g=vec3(p.x,land(p),p.y);
  if(col.w>2.5){k.rgb=treeC*(.86+.3*fract(a.w*13.));float wide=col.w<3.5?.62:col.w<4.5?.24:col.w<5.5?.36:.95;
    g.y+=size*(.5+q.y*.5)-.05;g.x+=q.x*size*wide+sin(t*.5+a.w*30.)*.006*size*(q.y+1.);}
  else{vec2 b=rest(p,a.w)+st.zw;float l=dot(b,b);b/=max(1.,sqrt(l)/1.25);g.xz+=b*a.z*.8;g.y+=a.z*(1.-.32*min(l,1.6));
    float s=size*(1.+p.y*.035);g.xy+=q*s*vec2(1.,.82);k.rgb*=lit(p)*mix(vec3(1.),vec3(.55,.75,.8),night);}
  gl_Position=slabAt(p)<(p.y<slab.y?3.6:1.4)?vec4(2.,2.,2.,1.):clip(g);}`, common + `in vec2 u;in vec4 k;in float dd,rnd;out vec4 f;
float blob(vec2 p,vec2 o,vec2 r){return (length((p-o)/r)-1.)*min(r.x,r.y);}
void main(){float a=0.,l=length(u);vec3 c=k.rgb;
  if(k.w<.5){float w=atan(u.y,u.x);a=smoothstep(.04,-.04,l-(.5+.45*abs(cos(w*2.5))));c*=.8+.25*l;c=mix(vec3(1.,.74,.2)*(1.-night*.45),c,smoothstep(.2,.3,l));}
  else if(k.w<2.5){a=smoothstep(1.,.75,l+.16*sin(atan(u.y,u.x)*13.));c*=.86+.2*u.y;}
  else{float d=9.,s=rnd*40.,side=sun.x>0.?.55:-.55;float trunk=max(abs(u.x+sin(u.y*2.+s)*.03)-(k.w<3.5?.055:k.w<4.5?.1:k.w<5.5?.08:.035)*(1.3-u.y*.5),max(u.y-.15,-1.-u.y));vec2 nrm=vec2(0.);
    if(k.w<3.5)for(int i=0;i<8;i++){float j=float(i);vec2 o=vec2(sin(j*2.4+s)*.45,.24+cos(j*1.9+s)*.36);float e=blob(u,o,vec2(.4+.08*sin(j*5.+s)));if(e<d){d=e;nrm=(u-o)/.4;}}
    else if(k.w<4.5)for(int i=0;i<6;i++){float j=float(i);vec2 o=vec2(sin(j*2.+s)*.14,-.42+j*.24);vec2 r=vec2(.74-abs(j-1.8)*.12,.32);float e=blob(u,o,r);if(e<d){d=e;nrm=(u-o)/r;}}
    else if(k.w<5.5){for(int i=0;i<5;i++){float j=float(i),y0=-.62+j*.31,y=(u.y-y0)/.56;float e=max(abs(u.x+sin(j*3.+s)*.05)-(.92-j*.165)*(1.-y)*.95,-(u.y-y0+.05*sin(u.x*9.+s)))*.6;if(y<1.&&e<d){d=e;nrm=vec2(u.x*1.2,.6-y);}}}
    else for(int i=0;i<7;i++){float j=float(i);vec2 o=vec2(-.62+j*.2,.42+sin(j*1.7+s)*.2);vec2 r=vec2(.34,.24+.06*sin(j*3.+s));float e=blob(u,o,r);if(e<d){d=e;nrm=(u-o)/r;}}
    d+=(n(u*8.+s)-.5)*.12+(n(u*19.+s)-.5)*.06;a=smoothstep(.02,-.02,min(d,trunk));
    float li=dot(nrm,normalize(vec2(side,.8)))*.5+.5+(n(u*11.+s)-.5)*.35;
    c=d<.0?c*mix(.62,1.38,smoothstep(.15,.95,li)):c*.5;}
  if(a<.1)discard;f=vec4(haze(c,dd),a);}`],
    title: [common + `in vec2 q;uniform vec4 box;out vec2 u;void main(){u=q*.5+.5;gl_Position=clip(vec3(q.x*box.x,land(vec2(0.,box.z))+box.w+u.y*box.y,box.z));}`,
      `#version 300 es
precision mediump float;in vec2 u;uniform sampler2D tex;uniform vec3 ink,ink2;out vec4 f;void main(){float a=texture(tex,u).a;if(a<.06)discard;f=vec4(mix(ink2,ink,smoothstep(.15,.8,u.y)),a);}`],
    plant: [common + `in vec3 v;in vec3 nr;in vec4 col;in float part;uniform vec4 at;uniform vec3 neck,pivot;uniform float reach;uniform vec2 lean,nod,flex,inner;uniform vec4 leaf;uniform vec3 bow;out vec3 N,V;out vec4 k;out vec2 p;${Sway.GLSL}
vec3 turn(vec3 q){float c=cos(at.w),s=sin(at.w);return vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c);}
void main(){p=at.xy;vec3 g=turn(v);N=turn(nr);sway(g,N,part,turn(neck),turn(pivot),reach,lean,nod,flex,inner,leaf,bow);
  g=g*at.z+vec3(p.x,land(p)-.02,p.y);V=vec3(cx,eye,0.)-g;k=col;gl_Position=clip(g);}`, common + `in vec3 N,V;in vec4 k;in vec2 p;uniform vec3 sunC,sky0;out vec4 f;
void main(){vec3 nn=normalize(N),vv=normalize(V);if(dot(nn,vv)<0.)nn=-nn;
  vec3 L=normalize(vec3(sun.x*1.2,.75+sun.y*.5,-.35));float d=dot(nn,L)*.5+.5,back=pow(max(dot(-vv,normalize(vec3(sun.x,.25,.9))),0.),3.)*.35,rim=pow(1.-max(dot(nn,vv),0.),3.);
  vec3 lightC=mix(mix(vec3(1.),sunC,.45),vec3(.62,.86,.9),night),amb=mix(vec3(.5),sky0,.35)*mix(1.,.95,night);
  vec3 c=k.rgb*(lightC*d*d*.95+amb*.55)+lightC*(rim*.13+back*.1)+lightC*pow(max(dot(reflect(-L,nn),vv),0.),24.)*.14;
  c=mix(c,k.rgb*1.15+.03,k.a*night*.55);f=vec4(haze(c,p.y),1.);}`],
    mote: [common + `in vec4 a;out float k;uniform float px;void main(){k=a.w;gl_Position=clip(a.xyz);gl_PointSize=clamp(px/a.z,2.,46.);}`,
      `#version 300 es
precision mediump float;in float k;uniform vec3 moteC;out vec4 f;void main(){float l=length(gl_PointCoord-.5)*2.;f=vec4(moteC,(smoothstep(.28,.12,l)+pow(max(1.-l,0.),2.)*.55)*k);}`]
  };
  // a loose leaf: a small two-sided shape that turns over as it falls (petals are rounder)
  S.fall = [common + `in vec2 q;in vec4 a,b,tint;out vec2 u;out vec3 k;out float dd,petal;void main(){
  float w=cos(b.y);vec2 s=q*vec2(1.,.5+.5*abs(w));s=mat2(cos(b.x),sin(b.x),-sin(b.x),cos(b.x))*s*a.w;
  u=q;petal=b.z;k=tint.rgb*(.98+.12*w);dd=a.z;gl_Position=clip(a.xyz+vec3(s,0.));}`, common + `in vec2 u;in vec3 k;in float dd,petal;out vec4 f;void main(){
  float e=1.-u.x*u.x;if(abs(u.y)>mix(e*.8,sqrt(max(e,0.))*.78,petal))discard;f=vec4(haze(k*(1.-.16*step(abs(u.y),.07)*(1.-petal)),dd*.35),1.);}`];
  Object.assign(S, GROVE.shaders(common)); if (o.rock) S.thing = Things.shaders(common);
  const view3 = {zoom: [0, 0, 1], turn: 0, goal: 0, ...o.view}; let things = null, slab = null;
  let g, grove, prog, vao = {}, count = {}, wedge, W, H, tail = 1, hz, hy, asp, cx = 0, motes = [], moteBuf, stateBuf, tex, trees = [], leaves = [], leafBuf, far = 0;
  let N = 0, bx, bd, seed, state, vel;
  let spot = null, last = null; const rings = [];
  const build = (vs, fs) => {
    const p = g.createProgram();
    for (const [ty, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
    g.linkProgram(p); const u = {}; for (let i = 0, m = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < m; i++) { const q = g.getActiveUniform(p, i).name; u[q.replace('[0]', '')] = g.getUniformLocation(p, q); }
    return {p, u};
  };
  const buffers = (name, kind, attrs, index) => {
    if (vao[name]) { vao[name].own.forEach(b => g.deleteBuffer(b)); g.deleteVertexArray(vao[name]); }
    const own = []; vao[name] = Object.assign(g.createVertexArray(), {own}); g.bindVertexArray(vao[name]);
    for (const [at, data, size, div, stride = 0, off = 0] of attrs) {
      let b = data; if (!(data instanceof WebGLBuffer)) { b = g.createBuffer(); own.push(b); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); }
      g.bindBuffer(g.ARRAY_BUFFER, b); const l = g.getAttribLocation(prog[kind].p, at); if (l < 0) continue;
      g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, stride, off); g.vertexAttribDivisor(l, div);
    }
    if (index) { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, index, g.STATIC_DRAW); }
    g.bindVertexArray(null);
  };
  const moving = n => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, n * 16, g.DYNAMIC_DRAW); return b; };
  function plant() {
    prog = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, build(...v)]));
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    buffers('sky', 'sky', [['q', quad, 2, 0]]); buffers('title', 'title', [['q', quad, 2, 0]]);
    const gx = 90, gd = 200, v = [], ix = [];
    for (let j = 0; j <= gd; j++) for (let i = 0; i <= gx; i++) v.push((i / gx - .5) * 4.4, .7 * Math.pow(FAR / .7, j / gd));
    for (let j = 0; j < gd; j++) for (let i = 0; i < gx; i++) { const k = j * (gx + 1) + i; ix.push(k, k + 1, k + gx + 1, k + 1, k + gx + 2, k + gx + 1); }
    buffers('ground', 'ground', [['q', new Float32Array(v), 2, 0]], new Uint16Array(ix)); count.ground = ix.length;
    turf();
    grove = new Grove(g, prog, o.seed); sow();
    leafBuf = [moving(LEAVES), moving(LEAVES), moving(LEAVES)]; buffers('fall', 'fall', [['q', quad, 2, 0], ['a', leafBuf[0], 4, 1], ['b', leafBuf[1], 4, 1], ['tint', leafBuf[2], 4, 1]]);
    for (const f of blooms) { const m = CHOSEN[f.id](); if (f.id === 'gridy') freshen(m); buffers('p_' + f.id, 'plant', [['v', m.verts, 3, 0, 40, 0], ['nr', m.verts, 3, 0, 40, 12], ['col', m.verts, 4, 0, 40, 24], ['part', m.parts, 1, 0]]); f.mesh = m; f.sway = new Sway(m.name, f.i * 2.1 + .7); f.count = m.verts.length / 10; f.tall = m.height; }
  }
  // the grass and small flowers, spread to fill the width of the view
  function turf() {
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const r = rng(o.seed), a = [], z = [], fa = [], fc = [], fs = [];
    const spotAt = pow => { const d = NEAR * Math.pow(REACH / NEAR, Math.pow(r(), pow)); return [(r() * 2 - 1) * (d * wedge + .8), d]; };
    // small flowers come first, so flower i and stem i share the same simulated blade
    for (const [kind, col, n, h, s, patch] of o.flowers) for (let i = 0; i < n; i++) {
      const [x, d] = spotAt(.75); if (patch) { const m = Math.sin(x * .35 + patch) + Math.sin(d * .5 + x * .13 + patch * 2); if (m < .55) continue; } if (d < 2.4) continue;
      const hh = h * (.75 + r() * .5), q = r(); fa.push(x, d, hh, q); fc.push(...rgb(col), kind); fs.push(s * (.75 + r() * .5)); a.push(x, d, hh, q); z.push(.008 * (1 + d * .06), 1);
    }
    const M = Math.round(small() ? o.blades * .55 : o.blades);
    const from = a.length / 4, spots = Array.from({length: M}, () => spotAt(.8)).sort((p, q) => p[1] - q[1]); far = from + spots.findIndex(p => p[1] > 8);
    for (const [x, d] of spots) { a.push(x, d, o.tall * (.5 + r() * .85) * (1 + d * .004), r()); z.push(.0112 * (1 + d * .09) * (.65 + r() * .7), 0); }
    N = a.length / 4; bx = new Float32Array(N); bd = new Float32Array(N); seed = new Float32Array(N); state = new Float32Array(N * 4); vel = new Float32Array(N * 4);
    first = from; force = new Float64Array(N * 2); awake = new Uint8Array(N); traits = new Float64Array(N * 7); stirred = true;
    for (let i = 0; i < N; i++) {
      bx[i] = a[i * 4]; bd[i] = a[i * 4 + 1]; seed[i] = a[i * 4 + 3];
      const s = seed[i], s2 = (s * 57.31) % 1, s3 = (s * 131.7) % 1, turn = (s2 - .5) * 1.1, B = GRASS;
      traits.set([s2, .6 + s3 * .8, Math.cos(turn), Math.sin(turn), B.back * (.65 + s2 * .7), B.fade + s3 * B.vary, B.tip[0] + s3 * B.tip[1]], i * 7);
    }
    if (stateBuf) g.deleteBuffer(stateBuf); stateBuf = moving(N);
    blades = new Float32Array(a); smalls = new Float32Array(fa); laid = wedge;
    const strip = [0, .28, .54, .78].flatMap(y => [-1, y, 1, y]).concat(0, 1);
    buffers('blade', 'blade', [['q', new Float32Array(strip), 2, 0], ['a', blades, 4, 1], ['z', new Float32Array(z), 2, 1], ['st', stateBuf, 4, 1]]); count.blade = N;
    buffers('far', 'blade', [['q', new Float32Array([-1, 0, 1, 0, -1, .5, 1, .5, 0, 1]), 2, 0], ['a', blades.subarray(far * 4), 4, 1], ['z', new Float32Array(z.slice(far * 2)), 2, 1], ['st', stateBuf, 4, 1, 16, far * 16]]);
    buffers('bloom', 'bloom', [['q', quad, 2, 0], ['a', smalls, 4, 1], ['col', new Float32Array(fc), 4, 1], ['size', new Float32Array(fs), 1, 1], ['st', stateBuf, 4, 1]]); count.bloom = fs.length;
    if (!moteBuf) motes = Array.from({length: 90}, () => { const d = 2.5 + r() * 16; return {d, x: (r() * 2 - 1) * d * wedge, y: .3 + r() * 1.8, p: r() * 9, vx: 0, vy: 0, vd: 0}; });
    moteBuf ||= moving(90); buffers('mote', 'mote', [['a', moteBuf, 4, 0]]);
  }
  // Oaks and lindens in turn, larger than their listed height, with one cherry where it stands clearest.
  // The window got wider or narrower: slide the same grass, small flowers and trees along with it. Nothing is planted anew,
  // so nothing jumps. Trees on the hill stay with the hill.
  function stretch(need) {
    if (need !== wedge) {
      const k = (d, x) => x * (d * need + .8) / (d * laid + .8), slide = (from, name) => { const to = from.slice(); for (let i = 0; i < to.length; i += 4) to[i] = k(to[i + 1], to[i]); g.bindBuffer(g.ARRAY_BUFFER, vao[name].own[1]); g.bufferSubData(g.ARRAY_BUFFER, 0, to); return to; };
      const now = slide(blades, 'blade'); slide(smalls, 'bloom'); g.bindBuffer(g.ARRAY_BUFFER, vao.far.own[1]); g.bufferSubData(g.ARRAY_BUFFER, 0, now.subarray(far * 4));
      for (let i = 0; i < N; i++) bx[i] = now[i * 4]; for (const m of motes) m.x *= need / wedge; wedge = need;
    }
    const span = o.grove?.span?.(small(), asp); if (!span || span === spanned) return;
    spanned = span; const at = wood.map(t => t[5] ? t : [t[0] * span / sown, ...t.slice(1)]); grove.slide(at); for (const t of trees) t.x = at[t.i][0];
  }
  let blades, smalls, laid, wood, sown, spanned;
  function sow() { wood = forest(); sown = spanned = o.grove?.span?.(small(), asp); grove.plant(wood); trees = wood.map(([x, d, h, id], i) => ({x, d, h, id, i, wide: GROVE.TREES[id].wide, loose: 3, next: 0})).sort((p, q) => p.d - q.d); leaves = []; }
  function forest() {
    const own = o.grove?.({small: small(), asp, F, hill: o.hill, wide: id => GROVE.TREES[id].wide}); if (own) return own;
    const grow = small() ? o.growS || o.grow : o.grow, words = textBox(), pad = parseFloat(getComputedStyle(document.querySelector('section')).paddingBottom) || 0, T = o.trees.map(([x, d, h]) => [x * o.apart, d, h]);
    const room = ([x, d], i) => { const u = x / d; return Math.min(...T.map(([a, b], k) => k === i ? 9 : Math.abs(a / b - u) + (b > d ? .06 : 0))) - Math.max(0, Math.abs(u) - .5 * Math.min(1, asp / 1.6)) * 3 - d * .003 - (d < 20 ? 1 : 0); };
    const rooms = T.map(room), best = Math.max(...rooms), spot = best < .015 || o.cherry ? -1 : rooms.indexOf(best), all = T.map(([x, d, h], i) => [x, d, (i === spot ? Math.max(h, 4.8) : h) * grow, i === spot ? 'cherry' : i % 2 ? 'linden' : 'oak']);
    if (spot < 0) all.push([...(small() ? o.cherryS : o.cherry) || o.cherry || [1.2, 32, 6.5], 'cherry']);
    // a tree behind words in the sky stays below them; words down on the grass leave trees alone
    return all.map(([x, d, h, id]) => { const r = h * GROVE.TREES[id].wide / 2, l = ((x - r) * F / asp / d + 1) / 2 * W, e = ((x + r) * F / asp / d + 1) / 2 * W; return [x, d, e < words.l || l > words.r || o.title || words.t / H > hz ? h : Math.min(h, Math.max(2.4, (hz - (words.b - pad + 14) / H) * 2 * d / F + o.eye - land(x, d))), id]; });
  }
  function letter() {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), px = 240, lines = W < 700 ? o.title.lines : [o.title.lines.join(' ')];
    c.font = `${px}px Hylia, Georgia, serif`; const w = Math.max(...lines.map(l => c.measureText(l).width));
    cv.width = w + 40; cv.height = px * .95 * lines.length + 50; c.font = `${px}px Hylia, Georgia, serif`; c.textAlign = 'center'; c.fillStyle = '#fff';
    lines.forEach((l, i) => c.fillText(l, cv.width / 2, px * (.8 + i * .92)));
    tex ||= g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const d = o.title.d, half = asp * d / F * (W < 700 ? .84 : o.title.span || .72), tall = half * 2 * cv.height / cv.width;
    tex.box = [half, tall, d, W < 700 ? o.title.liftS ?? .3 : o.title.lift];
  }
  // Follow the pointer's sight line until it meets the ground
  function touch(px, py) {
    const nx = (px / W * 2 - 1) / view3.zoom[2] + view3.zoom[0], dy = ((1 - py / H * 2) / view3.zoom[2] + view3.zoom[1] - hy) / F; if (dy > .05) return null;
    for (let d = 1; d < 90; d *= 1.03) { const x = cx + nx * asp / F * d; if (o.eye + dy * d <= land(x, d) + o.tall * .5) return {x, d}; }
    return null;
  }
  // --- the blades. Four numbers each: bend of the body (x, away) and of the tip, which trails it.
  // Measured against the whole path since the last frame, so a fast sweep misses nothing
  let first = 0, force, awake, traits, stirred = true;
  // the first blade at least this deep
  const row = d => { let a = first, b = N; while (a < b) { const m = (a + b) >> 1; if (bd[m] < d) a = m + 1; else b = m; } return a; };
  function blow(t) {
    const B = GRASS, S = spot, {far, pace, power} = B, [, , td] = B.tip; let rx = 1, rd = 1, sx = 0, sd = 0, len = 0, go = 0, ux = 0, ud = 0, soft = 1;
    if (S) {
      // far away the touch covers less of the view and pushes more softly, as it would in life
      const deep = S.d < 6 ? S.d : 6 * Math.pow(S.d / 6, B.shrink); soft = Math.pow(Math.min(1, 6 / S.d), B.soften);
      rx = (deep * .15 + .12) * B.size; rd = (deep * .24 + .2) * B.size;
      if (last) { sx = (last.x - S.x) / rx; sd = (last.d - S.d) / rd; len = sx * sx + sd * sd; }
      const l = Math.sqrt(len); go = Math.min(3, l * 1.6); if (l > .001) { ux = -sx / l; ud = -sd / l; }
      const p = rings[rings.length - 1];
      if (go > .1 && (!p || Math.hypot((S.x - p.x) / rx, (S.d - p.d) / rd) > B.every)) { rings.push({x: S.x, d: S.d, rx, rd, t, s: (.4 + Math.min(1, go) * .6) * soft}); if (rings.length > 10) rings.shift(); }
    }
    last = S && {x: S.x, d: S.d};
    while (rings.length && (t - rings[0].t) * pace > far + 1) rings.shift();
    // Blades after the small flowers are sorted by depth, so each touch or ripple only visits the rows it can reach.
    const fc = force, tr = traits; let busy = false;
    const within = (lo, hi, visit) => { if (first) visit(0, first); const a = row(lo - .01), b = row(hi + .01); if (b > a) visit(a, b); };
    if (S && go > .004) within(Math.min(S.d, S.d + sd * rd) - 1.7 * rd, Math.max(S.d, S.d + sd * rd) + 1.7 * rd, (a, b) => {
      const k = go * B.force * soft;
      for (let i = a; i < b; i++) {
        const dx = (bx[i] - S.x) / rx, dd = (bd[i] - S.d) / rd, along = len ? clamp((dx * sx + dd * sd) / len, 0, 1) : 0, px = dx - sx * along, pd = dd - sd * along, q = px * px + pd * pd;
        if (q >= 2.6) continue;
        const T = i * 7, near = Math.exp(-q * 1.7) * k * tr[T + 1], ca = tr[T + 2], sa = tr[T + 3], l = Math.sqrt(q) + .25, gx = ux * .9 + px / l * .5, gd = ud * .8 + pd / l * .4;
        fc[i * 2] = (gx * ca - gd * sa) * near; fc[i * 2 + 1] = (gx * sa + gd * ca) * near; awake[i] = 1;
      }
    });
    for (const p of rings) {
      const front = (t - p.t) * pace, inner = Math.max(0, front - 1.001), outer = Math.min(far, front + 1.351), lo = inner * inner, hi = outer * outer, k = power * p.s;
      if (outer > inner) within(p.d - outer * p.rd, p.d + outer * p.rd, (a, b) => {
        for (let i = a; i < b; i++) {
          const x = (bx[i] - p.x) / p.rx, d = (bd[i] - p.d) / p.rd, q = x * x + d * d; if (q > hi || q < lo) continue;
          const l = Math.sqrt(q), z = (l - front - tr[i * 7] * .35) / .5; if (z > 2 || z < -2) continue;
          const m = k * tr[i * 7 + 1] * (1 - l / far) / (1 + z * z) / (l + .2); fc[i * 2] += x * m; fc[i * 2 + 1] += d * m; awake[i] = 1;
        }
      });
    }
    for (let i = 0; i < N; i++) {
      if (!awake[i]) continue;
      const j = i * 4, T = i * 7, fx = fc[i * 2], fd = fc[i * 2 + 1]; fc[i * 2] = fc[i * 2 + 1] = 0;
      if (!fx && !fd && Math.abs(state[j]) + Math.abs(state[j + 1]) + Math.abs(state[j + 2]) + Math.abs(state[j + 3]) + Math.abs(vel[j]) + Math.abs(vel[j + 2]) < .0015) { awake[i] = 0; continue; }
      const K = tr[T + 4], D = tr[T + 5], tip = tr[T + 6]; busy = true;
      vel[j] = (vel[j] + fx - state[j] * K) * D; vel[j + 1] = (vel[j + 1] + fd - state[j + 1] * K) * D;
      state[j] = clamp(state[j] + vel[j], -1.2, 1.2); state[j + 1] = clamp(state[j + 1] + vel[j + 1], -1.05, 1.05);
      vel[j + 2] = (vel[j + 2] + (state[j] - state[j + 2]) * tip) * td; vel[j + 3] = (vel[j + 3] + (state[j + 1] - state[j + 3]) * tip) * td;
      state[j + 2] += vel[j + 2]; state[j + 3] += vel[j + 3];
    }
    if (busy) stirred = true;
  }
  // --- loose leaves. Brushing a tree frees a few in its own colour. Each tree holds three at most and
  // needs a few seconds to grow each one back, so repeated passes never turn into a shower.
  const LEAVES = 48, REGROW = 1 / 200, chance = Math.random; let trail = null, clock = 0;
  function brushed(x0, y0, x1, y1) {
    for (const T of trees) {                                  // nearest first
      const m = T.h * F / T.d * H / 2, [px, py] = screen(T.x, land(T.x, T.d) + T.h * .64, T.d), rx = T.wide / 2 * m, ry = .36 * m, ax = (x0 - px) / rx, ay = (y0 - py) / ry, bx = (x1 - px) / rx - ax, by = (y1 - py) / ry - ay;
      const k = clamp(-(ax * bx + ay * by) / (bx * bx + by * by || 1), 0, 1), u = ax + bx * k, v = ay + by * k; if (u * u + v * v > 1.1) continue;
      const near = touch(px + u * rx, py + v * ry); if (near && near.d < T.d - T.h) continue;   // that part is behind the hill
      return {T, u, v};
    }
  }
  function loosen(hit, t) {
    if (!hit || hit.T.loose < 1 || t < hit.T.next || leaves.length >= LEAVES) return;
    const {T, u, v} = hit, L = GROVE.TREES[T.id].leaf, petal = T.id === 'cherry', tone = .6 + chance() * .4, rgbs = L.map(c => c.map(rgb));
    T.loose--; T.next = t + .16 + chance() * .3;
    leaves.push({x: T.x + clamp(u * .8 + (chance() - .5) * .7, -.85, .85) * T.wide / 2 * T.h, y: land(T.x, T.d) + T.h * (.64 - clamp(v * .6 + (chance() - .3) * .5, -.7, .8) * .34), d: T.d - T.wide * T.h * .3,
      size: Math.min(Math.max(T.h * .021, T.d * .0029), T.d * .0105) * (.8 + chance() * .45), petal: petal ? 1 : 0, p: chance() * 9, vx: clamp(mouse.vx / 60, -1, 1) * .02, fall: (.0085 + chance() * .004) * Math.sqrt(T.h / 6), life: 1, born: 0,
      tint: k => [0, 1, 2].map(i => rgbs.reduce((s, c, n) => s + lerp(c[1][i], c[2][i], tone) * k[n], 0) * (T.d < 14 ? .66 : 1))});
  }
  // --- rustling leaves. The pointer leaves a short trail of touches in the crowns; each one fades as the leaves settle.
  let touches = [], from0 = null; const nudge = () => o.rustle?.call ? o.rustle() : o.rustle;
  const sight = (px, py) => [((px / W * 2 - 1) / view3.zoom[2] + view3.zoom[0]) * asp / F, ((1 - py / H * 2) / view3.zoom[2] + view3.zoom[1] - hy) / F];
  function ruffle(px, py, dx, dy, s, t) { if (touches.length > 19) { if ((t - touches[0].t) * nudge()[2] < 1.4) return; touches.shift(); } touches.push({at: sight(px, py), dir: [dx, dy], s, t}); }
  function graze(t) {
    if (!nudge()) return; touches = touches.filter(b => (t - b.t) * nudge()[2] < 3.6); if (!mouse.on) { from0 = null; return; }
    if (!from0) { from0 = [mouse.x, mouse.y]; return; }
    const step = .06 * F * H / 2, dx = mouse.x - from0[0], dy = mouse.y - from0[1], l = Math.hypot(dx, dy); if (l < step) return;
    const n = Math.min(4, Math.floor(l / step)), s = .5 + .5 * Math.min(1, l / step / 3);
    for (let i = 1; i <= n; i++) { const x = from0[0] + dx * i / n, y = from0[1] + dy * i / n; if (brushed(x, y, x, y)) ruffle(x, y, dx / l, -dy / l, s, t); }
    from0 = [mouse.x, mouse.y];
  }
  function shed(t) {
    graze(t);
    for (const T of trees) T.loose = Math.min(3, T.loose + REGROW);
    if (mouse.on) { const [x, y] = trail || [mouse.x, mouse.y]; loosen(brushed(x, y, mouse.x, mouse.y), t); trail = [mouse.x, mouse.y]; } else trail = null;
    for (const l of leaves) {
      l.born = Math.min(1, l.born + .06); const floor = land(l.x, l.d) + .06, sway = Math.sin(t * 1.5 + l.p * 5);
      if (l.y > floor) { l.vx = l.vx * .985 + (sway * .0011 + .00016); l.x += l.vx; l.y -= l.fall * (.65 + .5 * Math.abs(Math.cos(t * 1.5 + l.p * 5))); } else l.life -= 1 / 100;
    }
    leaves = leaves.filter(l => l.life > 0);
  }
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !g || still.matches || e.target.closest('.bloom,.card,a,.thing,.rock-zone,.rock-card')) return; const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = brushed(x, y, x, y); if (hit && nudge()) ruffle(x, y, 0, -.4, 1, clock); for (const wait of [0, 260, 620]) setTimeout(() => { if (hit) hit.T.next = 0; loosen(hit, clock); }, wait); }, {passive: true});
  // --- company flowers: a mesh in the field, a button over it, and one shared card
  const view = document.querySelector('.view') || document.querySelector('main');
  const card = document.createElement('div'); card.className = 'card'; card.setAttribute('role', 'status'); card.innerHTML = '<h2></h2><p></p><a target="_blank" rel="noopener"></a>';
  // The badge file is Apple's, unaltered. Set `badge: false` on a company to show a plain text link instead.
  const badge = new Image(119.66, 40); badge.src = 'app-store-badge.svg'; badge.alt = 'Download on the App Store';
  let open = null, closing, waiting;
  const blooms = COMPANIES.map((f, i) => {
    const el = document.createElement('button'); el.className = 'bloom'; el.type = 'button'; el.setAttribute('aria-label', `${f.name}: ${f.note}`); view.append(el);
    const q = {...f, el, i};
    // a mouse has to rest on the flower for half a second; a tap, a click or the keyboard opens the card at once
    el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; if (open === q) clearTimeout(closing); else waiting = setTimeout(show, 500, q); });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(waiting); later(); } });
    el.addEventListener('focus', () => show(q)); el.addEventListener('blur', later); el.addEventListener('click', () => show(q));
    return q;
  });
  view.append(card);
  function show(q) { card.box = null; clearTimeout(closing); clearTimeout(waiting); open = q; card.children[0].textContent = q.name; card.children[1].textContent = q.note; if (q.years) { const y = document.createElement('small'); y.textContent = q.years; card.children[1].append(' ', y); } card.children[2].href = q.url; const own = q.badge; card.children[2].replaceChildren(own ? badge : 'See it on the App Store'); card.children[2].classList.toggle('badge', own); card.style.setProperty('--brand', q.brand);
    if (q.el.nextSibling !== card) { q.el.after(card); card.offsetWidth; } // so Tab goes from a flower straight to its link
    card.classList.add('open'); again(); } // with reduced motion nothing else redraws, and drawing is what places the card
  function hide() { open = null; card.classList.remove('open'); }
  function later() { clearTimeout(closing); closing = setTimeout(() => { if (!card.contains(document.activeElement)) hide(); }, 420); }
  card.addEventListener('pointerenter', () => clearTimeout(closing)); card.addEventListener('pointerleave', later); card.addEventListener('focusout', later);
  addEventListener('keydown', e => e.key === 'Escape' && hide());
  addEventListener('pointerdown', e => { if (open && !card.contains(e.target) && !e.target.closest('.bloom')) hide(); });
  let drift = 0, warm = false; let hand = null; const haste = [0, 0];
  const headAt = (f, s) => { const [nx, ny] = f.mesh.neck, l = f.sway.lean; return screen(f.x + (nx + l[0] * ny) * s, land(f.x, f.d) + (ny + (ny < .8 ? .2 : 0)) * s, f.d + l[1] * ny * s); };
  const screen = (x, y, d) => [(((x - cx) * F / asp / d - view3.zoom[0]) * view3.zoom[2] + 1) / 2 * W, (1 - ((y - o.eye) * F / d + hy - view3.zoom[1]) * view3.zoom[2]) / 2 * H];
  // Where a flower stands on screen: its foot, its head, and how many pixels one flower unit covers
  const pose = f => { const s = (small() ? .78 : 1) * o.big / f.tall; return {foot: screen(f.x, land(f.x, f.d), f.d), head: headAt(f, s), unit: s * F / f.d * H / 2}; };
  // On a phone, a tap on the stem nudges it. Swipes already reach it the same way a mouse does.
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !g || still.matches || e.target.closest('.card,a,.thing,.rock-zone,.rock-card')) return; const r = stage.getBoundingClientRect(); for (const f of blooms) { const {foot, head, unit} = pose(f); f.sway.tap(e.clientX - r.left, e.clientY - r.top, foot, head, unit); } }, {passive: true});

  const put = (el, k, v) => { const was = el.was ||= {}; if (was[k] !== v) el.style[k] = was[k] = v; };
  // The page's hash can force a time and a feel, such as #night-3. Otherwise the clock decides.
  function wish() { const [k] = location.hash.slice(1).split('-'); setTime(TIMES[k] ? k : timeNow()); }
  wish(); addEventListener('hashchange', () => { wish(); if (still.matches) again(); }); setInterval(wish, 60000);
  let again = () => {};
  let shape, narrow;
  // the rock keeps clear of the words, and glides rather than hops when they need more room
  const settle = k => { const {at, goal} = slab; for (const i of [0, 1]) at[i] = Math.abs(goal[i] - at[i]) < 1e-4 ? goal[i] : lerp(at[i], goal[i], k); slab.d = at[1]; slab.x = at[0] * asp * slab.d / F; };
  const acts = {
    webgl: 2, dpr: 1.5,
    spare: () => grove.close('oak'), // the wide layout's great oak, built while the scene is still too faint to see, so turning a phone never waits for it
    leap: (w, h) => prog && small(w, h) !== narrow && Math.abs(Math.log(w / h / shape)) < .35,
    init(w, h, gl, more) {
      tail = h / (h + more);
      if (!gl) return; card.box = null; g = gl; W = w; H = h; asp = W / H; look = to = flat(time); blend = 1;
      const pad = parseFloat(getComputedStyle(document.querySelector('section')).paddingBottom) || 0;
      hz = (small() ? o.horizonS ?? o.horizon : o.horizon) || Math.max(textBox().b - pad + (W < 700 ? o.gapS : o.gap), H * o.minSky) / H; hy = 1 - 2 * hz;
      const need = clamp(asp, .6, 2.6) / F * 1.12; if (!prog) { wedge = need; plant(); }
      // a phone turned, or the window crossed between the narrow and the wide layout: plant for it now, in this same frame
      else if (small() !== narrow || Math.abs(Math.log(asp / shape)) > .35) { pickHill(); wedge = need; turf(); sow(); slab = null; }
      else stretch(need);
      shape = asp; narrow = small();
      if (o.title) letter();
      (small() ? o.spotsS : o.spots).forEach(([u, d], i) => { blooms[i].x = u * asp * d / F; blooms[i].d = d; });
      if (o.rock) { const was = slab, [u, d, size] = small() ? o.rock.spotS : o.rock.spot; slab = {x: u * asp * d / F, d, size, turn: 0}; const T = textBox(), pad2 = parseFloat(getComputedStyle(document.querySelector('section')).paddingTop) || 0; const half = k => size * .72 * F / asp / k / 2 * W, left = v => (v + 1) / 2 * W; let v = u; if (!small()) while (v < .82 && left(v) - half(d) < T.r - 14) v += .02; if (left(v) - half(d) < T.r - 14) { v = small() ? u : .63; for (slab.d = d; slab.d < 5.8 && (1 - (-o.eye * F / slab.d + hy)) / 2 * H + 6 > T.t + pad2;) slab.d += .1; } slab.goal = [v, slab.d]; slab.at = was && !still.matches ? was.at : [...slab.goal]; settle(0); if (!things) { things = new Things(g, prog, view); things.set(o.rock.pick); things.changed = () => still.matches && again(); } o.rock.ready?.({things, view: view3, redraw: () => again()}); }
      again = () => still.matches && acts.draw(0, 0, 0, 2);
    },
    step(t) {
      if (!g) return;
      if (blend < 1) { blend = Math.min(1, blend + 1 / 130); const e = smooth(0, 1, blend); look = Object.fromEntries(Object.keys(to).map(k => [k, to[k].map((v, i) => lerp(from[k][i], v, e))])); }
      const goal = open || things?.open || things?.picked || view3.near ? cx : mouse.on ? clamp(mouse.x / W - .5, -.5, .5) * .7 : 0; drift = (goal - cx) * .02; cx += drift;
      spot = mouse.on ? touch(mouse.x, mouse.y) : null;
      blow(t); clock = t; shed(t); if (slab) settle(.12);
      // Company flowers aren't grass: planted at the foot, with a heavy head that arrives late (see sway.js).
      // A touch on the head shoves the head; a touch on the stem bows it there, and the head follows (Sway.touch).
      const hx = mouse.on && hand ? (mouse.x - hand[0]) * 60 : 0, hv = mouse.on && hand ? (mouse.y - hand[1]) * 60 : 0; const was = hand || [mouse.x, mouse.y]; hand = mouse.on ? [mouse.x, mouse.y] : null;
      haste[0] += (hx - haste[0]) * .2; haste[1] += (hv - haste[1]) * .2;
      for (const f of blooms) {
        const {foot, head, unit} = pose(f), hit = mouse.on ? Sway.touch(hand, was, haste, foot, head, unit) : {push: [0, 0], brush: 0, bow: null, at: null};
        for (const n of [0, 1]) f.sway.step(1 / 120, t + n / 120, hit.push, 1, FEEL.natural, hit.brush, hit.bow, hit.at);
      }
      const night = look.night[0];
      for (const m of motes) {
        const follow = night > .5 && mouse.on && spot, sx = follow ? spot.x + Math.cos(m.p * 5 + t * .6) * spot.d * .13 : m.x, sy = follow ? land(spot.x, spot.d) + .5 + (m.p % 1.6) : m.y, sd = follow ? spot.d + Math.sin(m.p * 7 + t * .5) * 1.1 : m.d, reach = follow && m.p < 6 ? .0009 : 0;
        m.vx = (m.vx + Math.sin(t * .7 + m.p * 3) * .0005 + (sx - m.x) * reach + .0002 * (1 - night)) * .97; m.vy = (m.vy + Math.cos(t * .9 + m.p * 5) * .0004 + (sy - m.y) * reach) * .97; m.vd = (m.vd + (sd - m.d) * reach) * .97;
        m.x += m.vx; m.y = clamp(m.y + m.vy, land(m.x, m.d) + .15, 3); m.d = clamp(m.d + m.vd, 2, 40);
        const e = m.d * asp / F * 1.15; if (m.x > e) m.x = -e; if (m.x < -e) m.x = e;
      }
    },
    draw(_, __, ___, t, part = 0) {
      if (!g) return; const cx0 = cx; cx += drift * part; // on a fast display, carry the camera on between steps
      if (slab) { slab.turn = view3.turn; const Z = view3.near || 0, e = Z * Z * (3 - 2 * Z), most = small() ? 3.3 : 3.6, y = land(slab.x, slab.d) + .22 * slab.size, at = [(slab.x - cx) * F / asp / slab.d, (y - o.eye) * F / slab.d + hy], z = 1 + (most - 1) * e, k = (1 - 1 / z) / (1 - 1 / most); view3.zoom = [at[0] * k, at[1] * k, z]; }
      const set = {t, tail, slabTurn: slab ? slab.turn : 0, asp, hy, cx, eye: o.eye, dark: o.dark, lush: o.lush, low: o.low}, use = (k, v = k) => { const {p, u} = prog[k]; g.useProgram(p); g.bindVertexArray(typeof v === 'string' ? vao[v] : v); grove.shadow(u);
        for (const n in set) if (u[n]) g.uniform1f(u[n], set[n]);
        for (const n in look) if (u[n]) g[`uniform${look[n].length}fv`](u[n], look[n]);
        if (u.zoom) g.uniform3fv(u.zoom, view3.zoom); if (u.slab) g.uniform4fv(u.slab, slab ? [slab.x, slab.d, Things.radius[0] * slab.size, Things.radius[1] * slab.size] : [0, 0, 0, 0]);
        if (u.brushN) { const r = nudge(); g.uniform1f(u.brushN, r ? touches.length : 0); if (r && touches.length) { g.uniform4fv(u.rustle, r); g.uniform4fv(u.brush, touches.flatMap(b => [...b.at, t - b.t, b.s])); g.uniform2fv(u.brushD, touches.flatMap(b => b.dir)); } }
        if (u.P) g.uniform1fv(u.P, o.land); if (u.hill) g.uniform4fv(u.hill, o.hill); if (u.hill2) g.uniform4fv(u.hill2, o.hill2); if (u.r) { const low = g.canvas.height * (1 - tail); g.uniform2f(u.r, g.canvas.width, g.canvas.height - low); g.uniform1f(u.low, low); } return u; };
      if (stirred) { g.bindBuffer(g.ARRAY_BUFFER, stateBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, state); stirred = false; } // still grass needs no upload
      g.clear(g.DEPTH_BUFFER_BIT); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); use('sky'); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.enable(g.DEPTH_TEST); use('ground'); g.drawElements(g.TRIANGLES, count.ground, g.UNSIGNED_SHORT, 0);
      const v = use('blade'); g.uniform2fv(v.stand, stand()); g.uniform1f(v.copy, 0); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 9, count.blade);
      if (o.more > 0) { const v = use('blade', 'far'); g.uniform2fv(v.stand, stand()); g.uniform1f(v.more, o.more); for (let c = 1; c < o.more + 1; c++) { g.uniform1f(v.copy, c); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 5, count.blade - far); } }
      for (const f of blooms) { const u = use('plant', 'p_' + f.id), s = (small() ? .78 : 1) * o.big / f.tall; g.uniform4f(u.at, f.x, f.d, s, [.12, 0, -.12][f.i]); g.uniform3fv(u.neck, f.mesh.neck); g.uniform3fv(u.pivot, f.mesh.pivot); g.uniform1f(u.reach, f.mesh.reach); for (const n of ['lean', 'nod', 'flex', 'inner']) g.uniform2fv(u[n], f.sway[n]); g.uniform4fv(u.leaf, f.sway.leaf); g.uniform3fv(u.bow, f.sway.bow); g.drawArrays(g.TRIANGLES, 0, f.count); }
      if (things) { things.draw(use, slab, t); things.track(screen, land, W, H); }
      g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); use('bloom'); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, count.bloom);
      g.disable(g.SAMPLE_ALPHA_TO_COVERAGE); grove.draw(use, look.when);
      if (leaves.length || !warm) { // drawn once, empty, at the start, so the first leaf never waits for its shader
        const put = (b, f) => { g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferSubData(g.ARRAY_BUFFER, 0, new Float32Array(leaves.flatMap(f))); };
        put(leafBuf[0], l => [l.x, l.y, l.d, l.size * l.born * l.life]); put(leafBuf[1], l => [Math.sin(t * 1.5 + l.p * 5) * .7 + l.p, t * 1.9 + l.p * 3, l.petal, 0]); put(leafBuf[2], l => [...l.tint(look.when), 1]);
        use('fall'); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, leaves.length || 1); warm = true;
      }
      g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
      if (o.title) { const u = use('title'); g.bindTexture(g.TEXTURE_2D, tex); g.uniform4fv(u.box, tex.box); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
      const night = look.night[0], few = Math.round(lerp(22, 90, night));
      g.bindBuffer(g.ARRAY_BUFFER, moteBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, new Float32Array(motes.flatMap(m => [m.x, m.y, m.d, lerp(.75, .45 + .55 * Math.sin(t * 1.6 + m.p * 4), night) * look.mote[0]])));
      g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, night > .5 ? g.ONE : g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); const u = use('mote'); g.uniform1f(u.px, lerp(.034, .12, night) * g.canvas.height * tail * view3.zoom[2]); g.drawArrays(g.POINTS, 0, few); g.depthMask(true);
      for (const f of blooms) {
        const s = (small() ? .78 : 1) * o.big / f.tall, [px, py] = headAt(f, s), [, foot] = screen(f.x, land(f.x, f.d), f.d), size = Math.max(48, s * F / f.d * H * f.mesh.reach * 1.1);
        f.top = py - size / 2; put(f.el, 'width', Math.round(size) + 'px'); put(f.el, 'height', Math.round(Math.max(size, foot - py)) + 'px'); put(f.el, 'transform', `translate(${(px - size / 2).toFixed(1)}px,${(py - size / 2).toFixed(1)}px)`);
        // on a phone the card sits above all three flowers, so the next one can still be tapped
        if (f === open) { const [w, h] = card.box ||= [card.offsetWidth, card.offsetHeight], top = small() ? Math.min(...blooms.map(b => b.top ?? 1e4)) : py - size / 2, up = top - h - 8; const place = up > 8 ? `translate(${clamp(px - w / 2, 12, W - w - 12)}px,${up}px)` : `translate(${clamp(px + size / 2 + 10 + w < W ? px + size / 2 + 10 : px - size / 2 - w - 10, 12, W - w - 12)}px,${clamp(py - h / 2, 12, H - h - 12)}px)`; put(card, 'transform', place); }
      }
      cx = cx0;
    }
  };
  scene(acts);
}
// Rows of trees without hand-placing every one: [how many, x from, x to, depth from, depth to, height, kinds]
function wood(seed, ...rows) {
  const r = rng(seed), out = [];
  for (const [n, x0, x1, d0, d1, h, kinds] of rows) for (let i = 0; i < n; i++) out.push([lerp(x0, x1, (i + .15 + r() * .7) / n), lerp(d0, d1, r()), h * (.72 + r() * .55), kinds[r() * kinds.length | 0]]);
  return out;
}
