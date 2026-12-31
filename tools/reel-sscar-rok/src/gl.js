// Potok WebGL: scena ze zdjęć (paralaksa z mapy głębi, laserowe przejście, światła) → 3D (tunel, mozaika)
// → warstwa addytywna 2D → kamera i aberracja → bloom → tekst → akumulacja subklatek → ziarno.
import * as THREE from 'three';
export const W = 1080, H = 1920;
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEAD = `precision highp float; varying vec2 vUv;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
const STAGE = HEAD + `
uniform sampler2D cA,dA,cB,dB;
uniform vec2 zA,zB; uniform vec4 fA,fB,mA,mB; uniform vec2 rA,rB; uniform vec3 gA,gB;
uniform float uP,uDir,uLine,uLit,uWave,uExpo,uGrad,uSat,uSheen; uniform vec4 F[4]; uniform vec3 uGlow;
#define SRC(N,DT) vec2 N(vec2 p, vec2 z, vec4 f, vec4 m, vec2 r, out float d){ \\
  vec2 o = rot(r.x)*(p-f.zw)/m.x; vec2 q=f.xy+o; d=texture2D(DT,vec2(q.x/z.x,1.0-q.y/z.y)).r; \\
  for(int i=0;i<7;i++){ q=f.xy+o*(1.0-m.w*(d-r.y))-m.yz*(d-r.y); d=mix(d,texture2D(DT,vec2(q.x/z.x,1.0-q.y/z.y)).r,0.75);} \\
  return vec2(q.x/z.x,1.0-q.y/z.y); }
SRC(srcA,dA)
SRC(srcB,dB)
void main(){
  vec2 p = vec2(vUv.x,1.0-vUv.y)*vec2(${W}.0,${H}.0);
  float da,db=0.0; vec3 col, a=vec3(0.0), b=vec3(0.0); float d;
  vec2 ua=srcA(p,zA,fA,mA,rA,da); a=texture2D(cA,ua).rgb*gA; d=da; col=a;
  float line=0.0;
  if(uP>0.0){
    vec2 ub=srcB(p,zB,fB,mB,rB,db); b=texture2D(cB,ub).rgb*gB;
    float s=mix(da,db,smoothstep(0.0,1.0,uP)); s=uDir>0.5? s : 1.0-s;           // 1: laser jedzie z głębi ku widzowi
    s=s*0.86+0.14*(uDir>0.5? p.y/${H}.0 : 1.0-p.y/${H}.0);
    float f=uP*1.12-0.06, k=smoothstep(-0.006,0.006,f-s);
    col=mix(a,b,k); d=mix(da,db,k);
    float w=max(fwidth(s),0.0004), e=abs(s-f);
    line=(1.0-smoothstep(1.0,3.6,e/w))+0.55*exp(-e*34.0)*step(0.0,f-s+0.02)+0.22*exp(-e*12.0);
    line*=smoothstep(0.0,0.08,uP)*smoothstep(1.0,0.9,uP);
  }
  float l=dot(col,vec3(0.3,0.59,0.11));
  col=mix(vec3(l),col,uSat);
  vec3 dark=col*pow(l,1.5)*vec3(0.50,0.58,0.78)*0.85;
  float lit=clamp(uLit+smoothstep(0.0,0.25,uWave*1.3-(1.0-d)),0.0,1.0);
  vec3 bright=col*uExpo; bright=mix(bright,bright*bright*(3.0-2.0*bright),0.32);   // lekki kontrast
  col=mix(dark,bright,lit);
  float edge=uWave>0.0&&uWave<1.0? exp(-abs(uWave*1.3-0.12-(1.0-d))*16.0):0.0; col+=edge*vec3(1.0,0.85,0.7)*0.35*(0.3+l);
  // smuga światła sunąca po podłodze i karoserii
  float sb=exp(-pow((p.x+p.y*0.35-uSheen)/120.0,2.0)); col+=col*sb*0.8*(1.0-smoothstep(0.35,0.85,l));
  float top=1.0-0.72*uGrad*smoothstep(520.0,60.0,p.y), bot=1.0-0.86*uGrad*smoothstep(1130.0,1640.0,p.y);
  col*=top*bot;
  col+=vec3(1.0,0.10,0.05)*line*uLine;
  for(int i=0;i<4;i++){ if(F[i].z<=0.001) continue; vec2 v=p-F[i].xy; float r=F[i].w;
    float g=exp(-dot(v,v)/(r*r)); float h=exp(-length(v)/(r*2.6))*0.34;
    float s=exp(-abs(v.y)/2.6)*exp(-abs(v.x)/(r*7.0))*0.75+exp(-abs(v.y)/9.0)*exp(-abs(v.x)/(r*3.5))*0.22;
    col+=F[i].z*((g+h)*vec3(1.0,0.95,0.88)+s*vec3(0.72,0.86,1.0)); }
  col+=vec3(0.74,0.0,0.004)*uGlow.z*exp(-pow(length(p-uGlow.xy)/900.0,2.0)*2.0);
  gl_FragColor=vec4(col,1.0);
}`;
const FX = HEAD + `
uniform sampler2D tStage,tWall,tAdd; uniform float uWall,uZoom,uRot,uAberr; uniform vec2 uShake,uStretch; uniform float uRadial;
vec3 S(vec2 u){ vec3 c=texture2D(tStage,u).rgb; vec4 w=texture2D(tWall,u); c=c*(1.0-w.a*uWall)+w.rgb*uWall; vec4 a=texture2D(tAdd,u); return c+a.rgb*a.a; }
void main(){
  vec2 R=vec2(${W}.0,${H}.0), c=R*0.5, px=rot(-uRot)*(vUv*R-c)/uZoom+c-uShake, uv=px/R; vec2 rad=(uv-0.5)*vec2(1.0,R.y/R.x);
  vec2 o=rad*uAberr/R; vec3 col;
  if(length(uStretch)+uRadial>0.5){ col=vec3(0.0); float j=hash21(vUv*R)-0.5;
    for(int i=0;i<20;i++){ float k=(float(i)+j)/19.0-0.5; vec2 u=uv+(uStretch*k+rad*uRadial*k)/R; col+=vec3(S(u+o).r,S(u).g,S(u-o).b); } col/=20.0;
  } else col=uAberr>0.05? vec3(S(uv+o).r,S(uv).g,S(uv-o).b):S(uv);
  gl_FragColor=vec4(col,1.0); }`;
const PRE = HEAD + `uniform sampler2D tSrc,tText; uniform float uTh,uTx; void main(){ vec3 c=texture2D(tSrc,vUv).rgb; vec4 t=texture2D(tText,vUv); c=c*(1.0-t.a)+t.rgb*t.a*uTx;
  float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c,3.0)*smoothstep(uTh,uTh+0.35,l),1.0); }`;
const DOWN = HEAD + `uniform sampler2D tSrc; uniform vec2 uH; void main(){ vec3 s=texture2D(tSrc,vUv).rgb*4.0; s+=texture2D(tSrc,vUv-uH).rgb+texture2D(tSrc,vUv+uH).rgb
  +texture2D(tSrc,vUv+vec2(uH.x,-uH.y)).rgb+texture2D(tSrc,vUv-vec2(uH.x,-uH.y)).rgb; gl_FragColor=vec4(s/8.0,1.0); }`;
const UP = HEAD + `uniform sampler2D tSrc,tAdd; uniform vec2 uH; void main(){ vec2 h=uH; vec3 s=texture2D(tSrc,vUv+vec2(-h.x*2.0,0.0)).rgb+texture2D(tSrc,vUv+vec2(h.x*2.0,0.0)).rgb
  +texture2D(tSrc,vUv+vec2(0.0,h.y*2.0)).rgb+texture2D(tSrc,vUv+vec2(0.0,-h.y*2.0)).rgb
  +2.0*(texture2D(tSrc,vUv+vec2(-h.x,h.y)).rgb+texture2D(tSrc,vUv+h).rgb+texture2D(tSrc,vUv+vec2(h.x,-h.y)).rgb+texture2D(tSrc,vUv-h).rgb);
  gl_FragColor=vec4(s/12.0+texture2D(tAdd,vUv).rgb,1.0); }`;
const FINAL = HEAD + `uniform sampler2D tFx,tBloom,tText; uniform float uBloom,uFlash,uFade,uVig,uW; uniform vec3 uFC; void main(){
  vec3 c=texture2D(tFx,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom*vec3(1.0,0.93,0.9);
  vec2 q=(vUv-0.5)*vec2(1.0,1.2); c*=1.0-smoothstep(0.34,0.95,length(q))*0.62*uVig;
  c=c/(1.0+max(c-0.70,0.0)*0.55);                       // miękkie światła
  c=c*(1.0+uFlash*2.2)+uFC*uFlash*0.16; c=min(c,1.0); vec4 t=texture2D(tText,vUv); c=c*(1.0-t.a)+t.rgb*t.a; c*=1.0-uFade; gl_FragColor=vec4(clamp(c,0.0,1.0)*uW,1.0); }`;
const OUT = HEAD + `uniform sampler2D tSrc; uniform float uSeed; void main(){ vec3 c=texture2D(tSrc,vUv).rgb; vec2 p=floor(vUv*vec2(${W}.0,${H}.0));
  float n=hash21(p+uSeed*91.7)+hash21(p*1.3+uSeed*17.3)-1.0; float l=dot(c,vec3(0.333)); c+=n*0.030*(0.35+0.65*(1.0-abs(l-0.45)*2.0)); gl_FragColor=vec4(clamp(c,0.0,1.0),1.0); }`;

export class GL {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(W, H, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.geo = new THREE.PlaneGeometry(2, 2);
    const HF = { type: THREE.HalfFloatType, depthBuffer: false }, rt = (w, h, o) => new THREE.WebGLRenderTarget(w, h, o);
    this.stage = rt(W, H, HF); this.wall = rt(W, H, { type: THREE.HalfFloatType, samples: 8 }); this.fx = rt(W, H, HF); this.pre = rt(W / 2, H / 2, HF);
    this.acc = rt(W, H, { type: THREE.FloatType, depthBuffer: false }); this.dn = []; this.up = [];
    for (let i = 0, w = W / 2, h = H / 2; i < 6; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); this.dn.push(rt(w, h, HF)); this.up.push(rt(w, h, HF)); }
    const v = (n = 0) => ({ value: n }), v2 = () => ({ value: new THREE.Vector2() }), v3 = (a = 1) => ({ value: new THREE.Vector3(a, a, a) }), v4 = () => ({ value: new THREE.Vector4() });
    this.pS = this.pass(STAGE, { cA: v(null), dA: v(null), cB: v(null), dB: v(null), zA: v2(), zB: v2(), fA: v4(), fB: v4(), mA: v4(), mB: v4(), rA: v2(), rB: v2(), gA: v3(), gB: v3(),
      uP: v(), uDir: v(1), uLine: v(1), uLit: v(1), uWave: v(), uExpo: v(1), uGrad: v(1), uSat: v(1), uSheen: v(-9999), F: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uGlow: v3(0) });
    this.pF = this.pass(FX, { tStage: v(this.stage.texture), tWall: v(this.wall.texture), tAdd: v(null), uWall: v(0), uZoom: v(1), uRot: v(), uAberr: v(), uShake: v2(), uStretch: v2(), uRadial: v() });
    this.pP = this.pass(PRE, { tSrc: v(this.fx.texture), tText: v(null), uTh: v(0.80), uTx: v(0.5) });
    this.pD = this.pass(DOWN, { tSrc: v(null), uH: v2() }); this.pU = this.pass(UP, { tSrc: v(null), tAdd: v(null), uH: v2() });
    this.pE = this.pass(FINAL, { tFx: v(this.fx.texture), tBloom: v(null), tText: v(null), uBloom: v(0.5), uFlash: v(), uFade: v(), uVig: v(1), uW: v(1), uFC: v3() }, true);
    this.pO = this.pass(OUT, { tSrc: v(this.acc.texture), uSeed: v() });
  }
  canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
  pass(fs, u, add) {
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    if (add) Object.assign(m, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    const q = new THREE.Mesh(this.geo, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q);
    return { u, run: t => { this.r.setRenderTarget(t); this.r.render(s, this.cam); } };
  }
  slot(k, s) {                                            // s: { img, focus, anchor, scale, par, dolly, rot, d0, gain }
    const u = this.pS.u, i = s.img; u['c' + k].value = i.col; u['d' + k].value = i.dep; u['z' + k].value.set(i.w, i.h);
    u['f' + k].value.set(s.focus[0], s.focus[1], s.anchor[0], s.anchor[1]); u['m' + k].value.set(s.scale, s.par[0], s.par[1], s.dolly); u['r' + k].value.set(s.rot, s.d0);
    const e = s.expo ?? 1; u['g' + k].value.set(i.gain[0] * e, i.gain[1] * e, i.gain[2] * e);
  }
  sub(S, addTex, textTex, wall, w) {
    const r = this.r, u = this.pS.u;
    this.slot('A', S.a); if (S.b) this.slot('B', S.b);
    u.uP.value = S.b ? S.p : 0; u.uDir.value = S.dir; u.uLine.value = S.line; u.uLit.value = S.lit; u.uWave.value = S.wave; u.uExpo.value = S.expo; u.uGrad.value = S.grad; u.uSat.value = S.sat; u.uSheen.value = S.sheen;
    for (let i = 0; i < 4; i++) { const f = S.flares[i]; if (f) u.F.value[i].set(...f); else u.F.value[i].set(0, 0, 0, 1); }
    u.uGlow.value.set(...S.glow); this.pS.run(this.stage);
    if (wall) { r.setRenderTarget(this.wall); r.setClearColor(0, 0); r.clear(); r.render(wall.scene, wall.cam); }
    const f = this.pF.u; f.uWall.value = wall ? 1 : 0; f.tAdd.value = addTex; f.uZoom.value = S.zoom; f.uRot.value = S.rot; f.uAberr.value = S.aberr; f.uShake.value.set(S.shake[0], -S.shake[1]); f.uStretch.value.set(S.stretch[0], -S.stretch[1]); f.uRadial.value = S.radial;
    this.pF.run(this.fx);
    this.pP.u.tText.value = textTex; this.pP.run(this.pre); let src = this.pre;
    for (const d of this.dn) { this.pD.u.tSrc.value = src.texture; this.pD.u.uH.value.set(0.5 / src.width, 0.5 / src.height); this.pD.run(d); src = d; }
    let lo = this.dn[5];
    for (let i = 4; i >= 0; i--) { this.pU.u.tSrc.value = lo.texture; this.pU.u.tAdd.value = this.dn[i].texture; this.pU.u.uH.value.set(0.5 / lo.width, 0.5 / lo.height); this.pU.run(this.up[i]); lo = this.up[i]; }
    const e = this.pE.u; e.tBloom.value = lo.texture; e.tText.value = textTex; e.uBloom.value = S.bloom; e.uFlash.value = S.flash; e.uFade.value = S.fade; e.uVig.value = S.vig; e.uW.value = w; this.pE.run(this.acc);
  }
  clear() { this.r.setRenderTarget(this.acc); this.r.setClearColor(0, 1); this.r.clear(); }
  output(seed) { this.pO.u.uSeed.value = seed; this.pO.run(null); }
}
