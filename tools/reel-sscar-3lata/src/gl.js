// Potok WebGL: scena ze zdjęć (paralaksa z mapy głębi; kolumny licznika, brama, przenikanie; płomienie) → 3D (bęben)
// → warstwa addytywna 2D → kamera i aberracja → bloom → tekst → akumulacja subklatek → ziarno.
import * as THREE from 'three';
export const W = 1080, H = 1920;
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEAD = `precision highp float; varying vec2 vUv;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
const STAGE = HEAD + `
uniform sampler2D cA,dA,cB,dB,tDig; uniform highp sampler2DArray tArr; uniform float uNArr;
uniform vec2 zA,zB; uniform vec4 fA,fB,mA,mB; uniform vec2 rA,rB; uniform vec3 gA,gB;
uniform int uMode; uniform float uP,uWin,uExpo,uGrad,uSat,uT; uniform vec4 uRoll,uDirC,uCurve,uVel,uY,uYs,uDg; uniform vec3 uGlow; uniform vec4 FL[3]; uniform vec4 uLeak;
const float W=${W}.0, H=${H}.0;
#define SRC(N,CT,DT) vec3 N(vec2 p, vec2 z, vec4 f, vec4 m, vec2 r, out float d){ \\
  vec2 o = rot(r.x)*(p-f.zw)/m.x; vec2 q=f.xy+o; d=texture2D(DT,vec2(q.x/z.x,1.0-q.y/z.y)).r; \\
  for(int i=0;i<6;i++){ q=f.xy+o*(1.0-m.w*(d-r.y))-m.yz*(d-r.y); d=mix(d,texture2D(DT,vec2(q.x/z.x,1.0-q.y/z.y)).r,0.75);} \\
  return texture2D(CT,vec2(q.x/z.x,1.0-q.y/z.y)).rgb; }
SRC(srcA,cA,dA)
SRC(srcB,cB,dB)
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*0.55+vn(p*2.1+7.3)*0.30+vn(p*4.3+1.7)*0.15; }
vec3 flame(vec2 p, vec4 F, float seed){                                  // F: x, y podstawy, piksele na jednostkę, siła
  vec2 q=(p-F.xy)/F.z; float h=0.98*(0.90+0.16*vn(vec2(uT*3.1,seed*9.0)))*mix(0.55,1.0,clamp(F.w,0.0,1.0)), y=-q.y/h; vec3 c=vec3(0.0);
  float halo=exp(-dot(q+vec2(0.0,0.40),q+vec2(0.0,0.40))*1.25); c+=vec3(1.0,0.42,0.12)*halo*0.20*F.w;
  if(y>-0.12&&y<1.12){
    float a=max(y,0.0), sway=(vn(vec2(seed*5.0,uT*1.5))-0.5)*0.34*a*a+(fbm(vec2(q.x*2.2+seed*3.0,y*2.3-uT*2.7))-0.5)*0.34*pow(a,1.2);
    float w=0.205*pow(clamp(y+0.10,0.0,1.2),0.55)*pow(clamp(1.0-y,0.0,1.0),0.72)*1.75, e=abs(q.x+sway)/max(w,0.003);
    float body=smoothstep(1.0,0.35,e)*smoothstep(-0.10,0.06,y), core=smoothstep(0.85,0.0,e)*smoothstep(0.02,0.25,y)*smoothstep(1.0,0.45,y);
    float hole=exp(-pow(length((q+vec2(0.0,0.10))*vec2(1.0,0.75))/0.105,2.0));
    c+=F.w*body*(mix(vec3(1.0,0.34,0.05),vec3(1.0,0.66,0.22),core)*1.15+core*vec3(0.9,0.72,0.42)*1.25)*(1.0-0.62*hole);
    c+=F.w*vec3(0.10,0.24,1.0)*0.85*smoothstep(1.1,0.3,e)*smoothstep(0.24,-0.02,y)*smoothstep(-0.12,0.0,y); }
  return c; }
vec3 cell(float c, float Y, float x){ vec3 o;                                    // pasek kolumny: zdjęcia, potem cyfry licznika
  int k=int(c); float ys=uYs[k];
  if(Y<ys-3840.0){ float i=floor(Y/H); float l=mod(i*7.0+c*3.0,uNArr); o=texture(tArr,vec3(x/W,1.0-fract(Y/H),l)).rgb*0.95; }
  else { float n=(Y-ys)/640.0+0.5+uDg[k]; o=texture2D(tDig,vec2(x/W,1.0-fract(n/10.0))).rgb; }
  return o; }
void main(){
  vec2 p = vec2(vUv.x,1.0-vUv.y)*vec2(W,H); float d=0.0; vec3 col; float shade=1.0, rim=0.0;
  if(uMode==0){ col=srcA(p,zA,fA,mA,rA,d)*gA; if(uP>0.0){ float e; vec3 b=srcB(p,zB,fB,mB,rB,e)*gB; float s=mix(1.0-mix(d,e,uP),fbm(p/260.0),0.30); col=mix(col,b,smoothstep(-0.16,0.16,uP*1.34-0.17-s)); } }
  else if(uMode==1||uMode==3){                                           // kolumny jak bębny cyfr
    float c=clamp(floor(p.x/270.0),0.0,3.0); int k=int(c); float m=uCurve[k], yn=(p.y-960.0)/960.0, x=p.x-270.0*c-135.0;
    float py=960.0+960.0*yn*(1.0+0.42*m*yn*yn); shade=1.0-m*(0.16*yn*yn+0.70*pow(abs(yn),4.0)); float j=hash21(p+uT*13.0)-0.5; col=vec3(0.0);
    for(int i=0;i<6;i++){ float yy=py+(float(i)+j-2.5)/6.0*uVel[k];
      if(uMode==3){ col+=cell(c,uY[k]+yy-960.0,p.x); }
      else { float s=uDirC[k], Y=yy+s*uRoll[k]*H, dd; bool b=s>0.0? Y>=H : Y<0.0; if(uRoll[k]>=1.0) b=true; if(uRoll[k]<=0.0) b=false;
        vec2 q=vec2(p.x,b? Y-s*H : Y); col+=b? srcB(q,zB,fB,mB,rB,dd)*gB : srcA(q,zA,fA,mA,rA,dd)*gA; float sd=abs(b? (s>0.0? q.y : H-q.y) : (s>0.0? H-q.y : q.y)); rim+=exp(-sd/7.0)*step(0.001,uRoll[k])*step(uRoll[k],0.999)/6.0; } }
    col/=6.0; if(uMode==3) shade*=mix(1.0,mix(1.0,0.10,smoothstep(300.0,350.0,abs(p.y-960.0))),uWin); float ed=135.0-abs(x); shade*=mix(1.0,smoothstep(0.0,9.0,ed)*(0.80+0.20*smoothstep(0.0,60.0,ed)),m); col+=m*vec3(0.05,0.055,0.06)*exp(-pow((yn+0.30)/0.13,2.0)); }
  else {                                                                 // brama segmentowa: lamele idą w górę, między nimi widać następne ujęcie
    float n=7.0, hs=H/n; float e; col=srcB(p,zB,fB,mB,rB,e)*gB; float q0=uP; col*=mix(0.25,1.0,smoothstep(0.1,0.8,q0)); float sh=1.0;
    for(int i=0;i<7;i++){ float r=clamp(uP*1.55-float(i)*0.085,0.0,1.0); r=r*r*(3.0-2.0*r); float y0=float(i)*hs-r*(float(i)+1.15)*hs, sq=1.0-0.35*r, y1=y0+hs*sq; sh=min(sh,1.0-0.55*(1.0-smoothstep(0.0,90.0,p.y-y1))*step(y1,p.y)*step(-20.0,y1));
      if(p.y>=y0&&p.y<y1){ float l=(p.y-y0)/sq; vec2 q=vec2(540.0+(p.x-540.0)*(1.0+0.05*r),float(i)*hs+l); col=srcA(q,zA,fA,mA,rA,d)*gA*(1.0-0.62*r); float ed=min(l,hs-l), on=smoothstep(0.0,0.06,uP); col*=1.0-0.8*on*(1.0-smoothstep(0.0,5.0,ed)); rim+=on*(1.0-smoothstep(0.0,3.0,abs(hs-l-2.0)))*0.9; sh=1.0; break; } }
    col*=sh; }
  float l=dot(col,vec3(0.3,0.59,0.11)); col=mix(vec3(l),col,uSat); col*=uExpo*shade; vec3 cc=min(col,1.0); col=mix(col,cc*cc*(3.0-2.0*cc),0.25*step(col.r,1.0));
  float top=1.0-0.74*uGrad*smoothstep(560.0,80.0,p.y), bot=1.0-0.88*uGrad*smoothstep(1120.0,1600.0,p.y); col*=top*bot;
  col+=vec3(1.0,0.10,0.05)*rim*0.95;
  col+=uLeak.rgb*uLeak.a*(0.55*exp(-pow((p.x-W*(0.10+0.25*sin(uT*0.7)))/420.0,2.0))+0.45*exp(-pow((p.x-W*(0.95+0.15*sin(uT*0.9+2.0)))/360.0,2.0)))*(0.6+0.4*fbm(p/500.0+uT*0.3));
  col+=vec3(0.74,0.0,0.004)*uGlow.z*exp(-pow(length(p-uGlow.xy)/900.0,2.0)*2.0);
  for(int i=0;i<3;i++) if(FL[i].w>0.001) col+=flame(p,FL[i],float(i)+1.0);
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
    this.pS = this.pass(STAGE, { cA: v(null), dA: v(null), cB: v(null), dB: v(null), tDig: v(null), tArr: v(null), uNArr: v(1), zA: v2(), zB: v2(), fA: v4(), fB: v4(), mA: v4(), mB: v4(), rA: v2(), rB: v2(), gA: v3(), gB: v3(),
      uMode: v(0), uP: v(), uWin: v(), uExpo: v(1), uGrad: v(1), uSat: v(1), uT: v(), uRoll: v4(), uDirC: v4(), uCurve: v4(), uVel: v4(), uY: v4(), uYs: v4(), uDg: v4(), uGlow: v3(0), FL: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uLeak: v4() });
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
    u.uMode.value = S.mode; u.uP.value = S.b ? S.p : 0; u.uWin.value = S.win || 0; u.uExpo.value = S.expo; u.uGrad.value = S.grad; u.uSat.value = S.sat; u.uT.value = S.t; u.uLeak.value.set(...S.leak);
    for (const k of ['Roll', 'DirC', 'Curve', 'Vel', 'Y', 'Ys', 'Dg']) u['u' + k].value.set(...S[k]);
    for (let i = 0; i < 3; i++) u.FL.value[i].set(...(S.fl[i] || [0, 0, 1, 0]));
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
