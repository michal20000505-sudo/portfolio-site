// Choreografia: rok SSCAR na jednym stanowisku. Wszystko jest funkcją czasu t, więc render jest powtarzalny.
import * as THREE from 'three';
import { clamp, lerp, seg, rad, TAU, hash, noise1, pulse, eOutExpo, eInExpo, eOutCubic, eInCubic, eInOutCubic, eInOutSine, eInOutQuint, eOutQuint, eOutBack, text, setFont, measure, loadImage, canvas2d, INK } from '../../reel-sscar/src/core.js';
import { GL, W, H } from './gl.js';
import { DUR, HIT, DROP, FIN, A, C, D, BH, KICKS } from './time.js';

const Q = new URLSearchParams(location.search), END = Q.get('end') || 'urodziny';      // urodziny | nowyrok
const gl = new GL(document.getElementById('c'));
const [fc, fg] = canvas2d(), [ac, ag] = canvas2d(), fTex = gl.canvasTex(fc), aTex = gl.canvasTex(ac);
const IMG = {}, THUMB = []; let LOGO;
const RED = '#e2231a', SOFT = 'rgba(242,237,236,0.72)';

// ------------------------------------------------------------------ zdjęcia
// reflektory [x, y] w ułamkach zdjęcia + kadr auta z prep.py (x0, x1, dół, proporcja h/w)
const CAR = {
  h0: [.319, .744, .674, .6665, [[.350, .385], [.603, .408]]], h1: [.336, .719, .647, .6665, [[.3625, .474], [.555, .484]]], h2: [.328, .756, .651, .6665, [[.375, .465], [.508, .488]]],
  h9: [.261, .7625, .656, .6665, [[.305, .395], [.5625, .447]]], h14: [.297, .695, .656, .6665, [[.328, .5], [.53, .5]]], h16: [.32, .797, .605, .6665, [[.372, .388], [.555, .398]]],
  h17: [.34, .716, .565, .6665, [[.367, .414], [.534, .423]]], h19: [.32, .70, .635, .75, [[.353, .507], [.503, .512]]], h22: [.3625, .722, .593, .75, [[.386, .458], [.5625, .458]]],
  h24: [.255, .80, .65, .75, [[.289, .448], [.547, .5]]], h25: [.32, .723, .629, .75, [[.3625, .469], [.567, .475]]], h30: [.344, .69, .67, .75, [[.367, .479], [.519, .49]]],
  h38: [.29, .68, .652, .75, [[.32, .515], [.456, .531]]], h39: [.269, .692, .629, .75, [[.29, .469], [.4766, .473]]], h44: [.227, .755, .615, .75, [[.258, .406], [.508, .42]]],
};
const lamps = n => { const c = CAR[n]; if (!c) return []; const k = 930 / (c[1] - c[0]), m = (c[0] + c[1]) / 2; return c[4].map(([x, y]) => [700 + (x - m) * k, 1270 + (y - c[2]) * c[3] * k]); };

const month = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const S16 = (C(1) - C(0)) / 4;
// n: zdjęcie, t: wejście na uderzeniu, w: [przed, po] czas laserowego przejścia, dir: 1 z głębi, 0 od widza
const SHOTS = [
  { n: 'h25', t: -1, k: 'hall', z: [1.10, 1.02] },
  { n: 'h0', t: HIT, w: [0, 0], k: 'hall', z: [1.09, 1.0], m: 0.42, title: 'BMW X7 M60i', spec: '2022  ·  V8 4,4 l  ·  523 KM' },
  { n: 'h2', t: A(4), w: [.52, .36], dir: 1, k: 'hall', z: [1.0, 1.07], m: 0.80, title: 'Toyota Supra', spec: '2022  ·  R4 2,0 l  ·  255 KM' },
  { n: 'h9', t: A(8), w: [.52, .36], dir: 0, k: 'hall', z: [1.08, 1.0], m: 1.80, title: 'Aston Martin DBS', spec: '2021  ·  V12 5,2 l  ·  725 KM' },
  { n: 'h12', t: A(12), w: [.52, .36], dir: 1, k: 'hall', z: [1.0, 1.08], m: 2.75, title: 'BMW E30', spec: '1988  ·  R4 1,8 l  ·  110 KM' },
  // śruba: te same ujęcia przed, w trakcie i po
  { n: 'p4', t: BH[0], k: 'det', s: 1.06, f: [768, 1000], r: -.05 }, { n: 'p5', t: BH[1], k: 'det', s: 1.10, f: [768, 1000], r: -.02 }, { n: 'p6', t: BH[2], k: 'det', s: 1.14, f: [768, 1000], r: .02 }, { n: 'p7', t: BH[3], k: 'det', s: 1.18, f: [768, 1000], r: .05 },
  { n: 'h21', t: BH[4], k: 'det', s: 1.0, f: [700, 1110], r: -.05 }, { n: 'h42', t: BH[5], k: 'det', s: 1.0, f: [700, 1110], r: .05 },
  { n: 'p23', t: BH[6], k: 'det', s: 1.84, f: [1010, 540], r: 0 }, { n: 'p43', t: BH[7], k: 'det', s: 1.38, f: [1370, 760], r: -.04 }, { n: 'p13', t: BH[8], k: 'spin', s: 1.02, f: [760, 1110], r: 0 },
  // wejście: jedno auto na uderzenie, to samo miejsce
  { n: 'h14', t: C(0), w: [0, 0], k: 'hall', z: [1.10, 1.0], m: 3.43, title: 'Honda Civic Type R' }, { n: 'h16', t: C(1), k: 'hall', dir: 1, m: 4.23, title: 'Nissan 200SX' }, { n: 'h17', t: C(2), k: 'hall', dir: 0, m: 4.39, title: 'Ariel Atom' },
  { n: 'h19', t: C(3), k: 'hall', dir: 1, m: 5.27, title: 'BMW E36' }, { n: 'h22', t: C(4), k: 'hall', dir: 0, m: 5.57, title: 'Chevrolet Camaro' }, { n: 'h24', t: C(5), k: 'hall', dir: 1, m: 5.95, title: 'Ferrari 296' },
  { n: 'h25', t: C(6), k: 'hall', dir: 0, m: 6.03, title: 'Porsche 911', z: [1.0, 1.05] },
  // C8–C16 tunel; na końcu lądujemy w zdjęciu Jeepa
  { n: 'h28', t: C(12), w: [0, 0], k: 'hall', z: [1.0, 1.0] }, { n: 'h28', t: C(16), w: [0, 0], k: 'hall', z: [1.0, 1.08], m: 6.65, title: 'Jeep' },
  { n: 'h30', t: C(18), k: 'hall', dir: 1, z: [1.08, 1.0], m: 7.87, title: 'Aixam' }, { n: 'p31', t: C(20), k: 'free', dir: 0, s: [1.0, 1.10], f: [[800, 1010], [770, 1060]], m: 8.13, title: 'Land Cruiser' },
  { n: 'h36', t: C(22), k: 'hall', dir: 1, z: [1.0, 1.08], m: 9.19, title: 'Citroën XM' }, { n: 'h38', t: C(24), k: 'hall', dir: 0, m: 9.61, title: 'Chrysler Cirrus' }, { n: 'h39', t: C(25), k: 'hall', dir: 1, m: 10.07, title: 'Dodge Challenger' },
  { n: 'p40', t: C(26), k: 'free', dir: 0, s: [1.0, 1.05], f: [[740, 960], [700, 980]], m: 10.40, title: 'Nissan Patrol' }, { n: 'h44', t: C(27), k: 'hall', dir: 1, m: 10.87, title: 'BMW M5' },
  ...['h0', 'h2', 'h9', 'h1'].map((n, i) => ({ n, t: C(28 + i / 2), w: [0, 0], k: 'hall', z: [1.02 + i * .02, 1.03 + i * .02], strobe: 1 })),
  ...['h14', 'h16', 'h17', 'h19', 'h22', 'h24', 'h39', 'h44'].map((n, i) => ({ n, t: C(30) + i * S16, w: [0, 0], k: 'hall', z: [1.10 + i * .025, 1.11 + i * .025], strobe: 1 })),
  // wyciszenie
  { n: 'h35', t: D(0), w: [0, 0], k: 'hall', z: [1.12, 1.02], calm: 1 }, { n: 'p11', t: D(4), w: [.55, .45], dir: 0, k: 'free', s: [1.50, 1.50], f: [[560, 700], [1330, 700]], calm: 1 },
  { n: 'h45', t: D(8), w: [.6, .5], dir: 1, k: 'hall', z: [1.0, 1.10], calm: 1 },
];
SHOTS.forEach((s, i) => { s.i = i; s.w ??= s.k === 'det' || s.k === 'spin' ? [0, 0] : [.10, .12]; s.dir ??= 1; s.end = i + 1 < SHOTS.length ? SHOTS[i + 1].t : DUR; });

const [mc, mg] = canvas2d(48, 48);
async function load() {
  LOGO = await loadImage('../reel-sscar/assets/img/logo.png');
  const names = [...new Set(SHOTS.map(s => s.n))], tl = new THREE.TextureLoader(), aniso = 8;
  const tex = async src => { const t = await tl.loadAsync(src); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; return t; };
  await Promise.all(names.map(async n => {
    const [col, dep] = await Promise.all([tex(`assets/img/${n}.jpg`), tex(`assets/img/${n}_d.png`)]);
    IMG[n] = { col, dep, w: col.image.width, h: col.image.height, gain: [1, 1, 1], lamps: lamps(n) };
  }));
  for (const n of names) {                                // wyrównanie jasności i bieli między zdjęciami
    const i = IMG[n]; mg.drawImage(i.col.image, i.w * .15, i.h * .2, i.w * .7, i.h * .5, 0, 0, 48, 48);
    const d = mg.getImageData(0, 0, 48, 48).data, a = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let c = 0; c < 3; c++) a[c] += d[k + c] / 255 / (d.length / 4);
    const l = a[0] * .3 + a[1] * .59 + a[2] * .11, night = n === 'h45', e = night ? 1.15 : n === 'h35' ? .82 : clamp(lerp(1, .33 / l, .6), .68, 1.3);
    i.gain = a.map(v => e * (n[0] === 'h' && CAR[n] ? lerp(1, l / v, .45) : 1));
  }
  for (let k = 0; k < 43; k++) THUMB.push(await tex(`assets/img/t${k}.jpg`));
  buildWall();
}

// ------------------------------------------------------------------ ruch ujęć
const camX = t => 30 * Math.sin(t * .62 + .4) + 12 * noise1(t * .8, 3), camY = t => 12 * Math.cos(t * .47);
function slot(s, t) {
  const img = IMG[s.n], q = clamp((t - Math.max(s.t, 0)) / (Math.min(s.end, DUR) - Math.max(s.t, 0)));
  const out = { img, par: [camX(t), camY(t)], dolly: 0, rot: 0, d0: .46, expo: 1 };
  if (s.k === 'hall') {
    const z = s.z || [1.0, 1.03], e = s.calm ? eInOutSine(q) : q;
    Object.assign(out, { focus: [700, 1100], anchor: [540, 960], scale: lerp(z[0], z[1], e), dolly: lerp(-.05, .12, e) * (z[1] >= z[0] ? 1 : -1) });
    out.par[0] = clamp(out.par[0], -46, 46) * (s.calm ? .8 : 1);
  } else if (s.k === 'free') {
    const e = s.calm ? eInOutSine(q) : q; Object.assign(out, { focus: [lerp(s.f[0][0], s.f[1][0], e), lerp(s.f[0][1], s.f[1][1], e)], anchor: [540, 960], scale: lerp(s.s[0], s.s[1], e), dolly: .08 * e, d0: .5 }); out.par = out.par.map(v => v * .7);
  } else {                                                // det, spin: przybicie na akcencie i powolny dryf
    const d = t - s.t, hit = Math.exp(-Math.max(0, d) / .075);
    Object.assign(out, { focus: s.f, anchor: [540, 940], scale: s.s * (1 + .13 * hit + .10 * d), rot: s.r * (1 - .5 * hit) + .05 * d, dolly: .10 + .25 * d, d0: .5 });
    out.par = [22 * Math.sin(s.i * 2.1) * (1 - hit), 14 * Math.cos(s.i * 1.7)];
    if (s.k === 'spin') { const u = eInExpo(seg(t, BH[8], DROP)); out.scale *= 1 + 2.6 * u; out.rot += 5.2 * eInCubic(seg(t, BH[8], DROP)); }
  }
  return out;
}
function toStage(s, o, x, y) { return [o.anchor[0] + (x - o.focus[0]) * o.scale, o.anchor[1] + (y - o.focus[1]) * o.scale]; }

// ------------------------------------------------------------------ 3D: tunel i mozaika
const wall = { scene: new THREE.Scene(), tun: new THREE.Group(), mos: new THREE.Group(), cam: new THREE.PerspectiveCamera(55, W / H, 5, 30000) };
const CZ = (H / 2) / Math.tan(rad(27.5));
const PFS = `precision highp float; varying vec2 vUv; uniform sampler2D map; uniform vec4 uv4; uniform float op,br,edge,grad; uniform vec3 tint; void main(){ vec3 c=texture2D(map,uv4.xy+vUv*uv4.zw).rgb*br;
  float y=(1.0-vUv.y)*1920.0; c*=1.0-grad*0.72*smoothstep(520.0,60.0,y); c*=1.0-grad*0.86*smoothstep(1130.0,1640.0,y);
  vec2 e=min(vUv,1.0-vUv); float b=1.0-smoothstep(0.0,0.012,min(e.x,e.y)); c=mix(c,tint,b*edge); c+=tint*edge*0.10; gl_FragColor=vec4(c*op,op); }`;
const pgeo = new THREE.PlaneGeometry(1, 1);
function plane(tex, group, uv = [0, 0, 1, 1]) {
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: PFS,
    uniforms: { map: { value: tex }, uv4: { value: new THREE.Vector4(...uv) }, op: { value: 1 }, br: { value: 1 }, edge: { value: 0 }, grad: { value: 0 }, tint: { value: new THREE.Vector3(1, .12, .06) } },
    transparent: true, depthTest: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const q = new THREE.Mesh(pgeo, m); q.frustumCulled = false; group.add(q); return q;
}
let heroA, heroB, TUN = [], MOS = [];
const DIG = {
  3: ['.######.', '########', '##....##', '......##', '......##', '..#####.', '..#####.', '......##', '......##', '##....##', '########', '.######.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], 0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], 7: ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
};
function buildWall() {
  wall.scene.add(wall.tun, wall.mos);
  const uvC = [160 / 1400, 1 - (140 + 1920) / 2200, 1080 / 1400, 1920 / 2200];
  heroA = plane(IMG.h25.col, wall.tun, uvC); heroB = plane(IMG.h28.col, wall.tun, uvC); for (const h of [heroA, heroB]) { h.scale.set(W, H, 1); h.material.uniforms.grad.value = 1; }   // to samo przyciemnienie co w scenie
  for (let j = 0, k = 0; j < 9; j++) for (let i = 0; i < 7; i++, k++) {       // galeria: 9 pierścieni po 7 zdjęć, co drugi obrócony
    const q = plane(THUMB[(k * 17 + 5) % THUMB.length], wall.tun), th = (i + (j % 2) * .5) / 7 * TAU + j * .16, cs = Math.cos(th), sn = Math.sin(th);
    q.scale.set(500, 625, 1); q.position.set(cs * 860, sn * 1330, 420 + j * 760 + 90 * (i % 2)); q.rotation.set(sn * .85, -cs * 1.0, 0, 'YXZ'); TUN.push(q);
  }
  // mozaika: komórki cyfry, każda to inne zdjęcie
  const cells = [], put = (g, x0, y0, cw, ch) => DIG[g].forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') cells.push([x0 + i * cw, y0 + j * ch, cw, ch]); }));
  if (END === 'nowyrok') { put(2, 172, 252, 72, 72); put(0, 592, 252, 72, 72); put(2, 172, 826, 72, 72); put(7, 592, 826, 72, 72); } else put(3, 540 - 3.5 * 88, 262, 88, 84);
  cells.forEach(([x, y, cw, ch], k) => {
    const a = cw / ch / .8, uv = a > 1 ? [0, .5 - .5 / a, 1, 1 / a] : [.5 - a / 2, 0, a, 1];
    const q = plane(THUMB[(k * 19 + 3) % THUMB.length], wall.mos, uv);
    q.userData = { x: x - W / 2, y: H / 2 - y, w: cw - 6, h: ch - 6, k, d: hash(k, 1), th: hash(k, 2) * TAU, sp: hash(k, 3) }; MOS.push(q);
  });
}
function wallFrame(t) {
  wall.tun.visible = t >= C(8) && t < C(16); wall.mos.visible = t >= D(12.4);
  if (wall.tun.visible) {
    const c = (t - DROP) / (C(1) - C(0));                 // beaty części C
    // odjazd z przyspieszeniem na każdym uderzeniu, potem powrót
    const step = (x, n) => { const i = Math.floor(x), f = x - i; return (i + lerp(f, eOutCubic(f), .75)) / n; };
    const back = c < 12 ? step(c - 8, 4) : 1 - Math.pow(seg(c, 12, 16), 2.4);
    const z = CZ + 6900 * (c < 12 ? Math.pow(back, 1.25) : back);
    wall.cam.position.set(0, 0, z); wall.cam.rotation.set(0, 0, c < 12 ? -.55 * eInOutSine(seg(c, 8, 12)) : -.55 + .55 * eInOutCubic(seg(c, 12, 16)));
    heroA.visible = c < 12; heroB.visible = c >= 12;
    for (const q of TUN) { const dist = z - q.position.z; q.visible = dist > 120; const u = q.material.uniforms; u.op.value = clamp((dist - 120) / 420) * clamp((q.position.z - 120) / 200) * (c > 15 ? 1 - seg(c, 15.2, 15.9) : 1); u.br.value = lerp(1.75, .03, Math.pow(clamp(dist / 5600), .75)) * (1 + .4 * kick(t, .09)); u.edge.value = .35 * (1 - clamp(dist / 5000)); }
    for (const h of [heroA, heroB]) { h.material.uniforms.edge.value = clamp((z - CZ) / 900) * .9; h.material.uniforms.br.value = lerp(1, 1.25, back); }
  }
  if (wall.mos.visible) {
    wall.cam.position.set(0, 0, CZ); wall.cam.rotation.set(0, 0, 0);
    const out = 1 + .03 * eOutCubic(seg(t, FIN, DUR)), beat = pulse(t, FIN, .35);
    for (const q of MOS) {
      const u = q.userData, t0 = D(12.4) + u.d * 1.0, k = clamp((t - t0) / (FIN - t0)), e = eInOutQuint(k), r = (1 - e);
      const sx = Math.cos(u.th) * lerp(500, 1500, u.sp), sy = Math.sin(u.th) * lerp(700, 1900, u.sp), sw = Math.sin(k * Math.PI) * 240;
      q.position.set((u.x + sx * r + sw * Math.cos(u.th + 1.6)) * out, (u.y) * out + sy * r + sw * Math.sin(u.th + 1.6), 1500 * r * (u.sp - .25) + 60 * beat * (hash(u.k, 7) - .3));
      q.rotation.set(r * 2.6 * (u.sp - .5), r * 4.2 * (u.d - .5), r * 1.8 * (u.sp - .5)); q.scale.set(u.w * lerp(2.4, 1, e) * out, u.h * lerp(2.4, 1, e) * out, 1);
      const m = q.material.uniforms, wave = pulse(t, FIN + .25 + (u.x + 400) / 1600 + (960 - u.y) / 5200, .16);
      m.op.value = clamp(k * 6); m.br.value = lerp(.7, .92, e) * (1 + .55 * beat + .6 * wave); m.edge.value = .55 * beat + .3 * wave;
    }
  }
  return wall.tun.visible || wall.mos.visible ? wall : null;
}

// ------------------------------------------------------------------ puls muzyki
function kick(t, tau) { let v = 0; for (const k of KICKS) if (t >= k && t < k + .6) v = Math.max(v, pulse(t, k, tau)); return v; }

// ------------------------------------------------------------------ tekst
function rise(g, str, x, y, o, p, out = 0, st = .5) {     // litery wjeżdżają spod linii i wyjeżdżają ku górze
  if (p <= 0 || out >= 1) return; setFont(g, o); const sz = o.size, sp = o.spacing || 0, w = g.measureText(str).width - sp;
  let cx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; g.save(); g.beginPath(); g.rect(0, y - sz * 1.12, W, sz * 1.42); g.clip();
  const n = str.length; for (let i = 0; i < n; i++) { const ch = str[i], cw = (setFont(g, o), g.measureText(ch).width), l = st * i / Math.max(1, n - 1), e = eOutExpo(clamp(p * (1 + st) - l)), q = eInExpo(clamp(out * (1 + st) - l));
    if (e > 0 && q < 1) text(g, ch, cx, y + sz * 1.2 * (1 - e) - sz * 1.2 * q, { ...o, align: 'left', spacing: 0 }); cx += cw; } g.restore();
}
const BIG = { family: 'cond', weight: 800, spacing: 3, color: INK, align: 'center' };
function line(g, str, y, size, t0, t1, o = {}) { rise(g, str, 540, y, { ...BIG, size, ...o }, seg(t, t0, t0 + .75), seg(t, t1 - .32, t1)); }
let t = 0;
const fit = (g, str, size, max) => { const w = measure(g, str, { ...BIG, size }); return w > max ? size * max / w : size; };

function drawText(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  // intro
  line(g, 'JEDNO STANOWISKO.', 560, 118, .35, 2.15); line(g, 'CAŁY ROK.', 560, 150, 2.2, HIT + .02);
  // oś roku i miesiąc
  const cur = SHOTS.filter(s => s.t <= t + .02).pop(), tun = t >= C(8) && t < C(16), inA = t >= HIT && t < BH[0] - .05, inC = t >= C(0) && t < C(32);
  const vis = Math.min(1, inA ? seg(t, HIT + .15, HIT + .7) * (1 - seg(t, BH[0] - .3, BH[0] - .05)) : inC ? seg(t, C(0), C(0) + .25) * (1 - seg(t, C(31.5), C(32))) : 0) * (tun ? (1 - seg(t, C(8), C(8.6)) * (1 - seg(t, C(15.5), C(16)))) : 1);
  if (vis > .003) {
    let m = 0, mi = 0; const list = SHOTS.filter(s => s.m != null && s.t <= t); const last = list[list.length - 1], prev = list[list.length - 2];
    if (last) m = lerp(prev ? prev.m : 0, last.m, eOutExpo(seg(t, last.t, last.t + .4)));
    if (t >= C(28)) m = 10.87 + 1.13 * seg(t, C(28), C(32)); mi = Math.min(11, Math.floor(m + .005));
    g.save(); g.globalAlpha = vis; const x0 = 90, x1 = 990, y = 356;
    g.fillStyle = 'rgba(242,237,236,.28)'; g.fillRect(x0, y, x1 - x0, 2); for (let i = 0; i <= 12; i++) g.fillRect(x0 + (x1 - x0) * i / 12 - 1, y - (i % 12 ? 7 : 12), 2, i % 12 ? 7 : 12);
    const mx = x0 + (x1 - x0) * m / 12; g.fillStyle = RED; g.fillRect(x0, y - 1, mx - x0, 4); g.shadowColor = '#ff2d1e'; g.shadowBlur = 24; g.beginPath(); g.arc(mx, y + 1, 9 + 5 * kick(t, .08), 0, TAU); g.fill(); g.shadowBlur = 0;
    text(g, month[mi].toUpperCase(), x0, y - 34, { family: 'cond', weight: 800, size: 62, spacing: 2, color: INK }); text(g, '2026', x1, y - 34, { family: 'cond', weight: 500, size: 62, spacing: 2, color: SOFT, align: 'right' }); g.restore();
  }
  // nazwa auta
  if (cur && cur.title && !(tun) && t < C(28)) {
    const slow = !!cur.spec, t1 = cur.end - (slow ? .1 : 0), s = cur.title.toUpperCase().replace('M60I', 'M60i'), size = fit(g, s, slow ? 128 : 138, 900), fast = cur.end - cur.t < .6;
    const p = seg(t, cur.t + (slow ? .06 : 0), cur.t + (slow ? .8 : fast ? .26 : .45)), o = seg(t, t1 - (slow ? .3 : .10), t1);
    rise(g, s, 90, 1392, { ...BIG, align: 'left', size }, p, o, slow ? .5 : .25);
    if (slow) { const k = eOutExpo(seg(t, cur.t + .3, cur.t + 1)) * (1 - seg(t, t1 - .3, t1 - .1)); g.fillStyle = RED; g.fillRect(90, 1424, 900 * k, 4); text(g, cur.spec, 90 + 26 * (1 - k), 1484, { family: 'cond', weight: 600, size: 46, spacing: 1, color: INK, alpha: k }); }
  }
  // detale
  const w3 = (s, a, b, y = 1390) => line(g, s, y, fit(g, s, 150, 920), a, b);
  w3('KAŻDA ŚRUBA.', BH[0] - .05, BH[4] + .02); w3('KAŻDY SZCZEGÓŁ.', BH[4] - .02, BH[6] + .02); w3('KAŻDY KĄT.', BH[6] - .02, DROP - .12);
  // wyciszenie
  line(g, 'KAŻDE Z TYCH AUT', 1400, 112, D(.5), D(4.2)); line(g, 'KTOŚ NAM POWIERZYŁ.', 1400, 108, D(4.4), D(8)); line(g, 'DZIĘKUJEMY.', 560, 178, D(8.8), D(12.9));
  // finał
  if (t > FIN - .1) {
    const nr = END === 'nowyrok', y0 = 1408;
    const e = eOutExpo(seg(t, FIN, FIN + .5));
    if (nr) { const s = 'SZCZĘŚLIWEGO NOWEGO ROKU'; rise(g, s, 540, 1452, { ...BIG, size: fit(g, s, 120, 900) }, seg(t, FIN, FIN + .9)); }
    else { g.save(); g.globalAlpha = clamp(e * 2); const s = lerp(1.25, 1, e); g.translate(540, y0); g.scale(s, s); text(g, 'LATA', 0, 0, { ...BIG, weight: 900, size: 178, spacing: 22 }); g.restore(); }
    const l = eOutExpo(seg(t, FIN + .55, FIN + 1.2)), lw = 380, lh = lw * LOGO.height / LOGO.width, ly = nr ? 1515 : 1462; g.save(); g.globalAlpha = l; g.drawImage(LOGO, 540 - lw / 2, ly + 24 * (1 - l), lw, lh); g.restore();
    const q = eOutExpo(seg(t, FIN + .85, FIN + 1.5)); text(g, 'Polanowicka 82, Wrocław', 540, ly + lh + 58 + 16 * (1 - q), { family: 'cond', weight: 600, size: 42, spacing: 2, color: SOFT, align: 'center', alpha: q });
  }
}

// ------------------------------------------------------------------ pył i śnieg
const spr = (() => { const [c, g] = canvas2d(64, 64), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })();
const tintS = {}; const sprite = col => tintS[col] || (tintS[col] = (() => { const [c, g] = canvas2d(64, 64); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 64, 64); return c; })());
function drawAdd(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  const dust = Math.max(seg(t, 0, .6) * (1 - seg(t, HIT + 2, HIT + 4)) * .55, t >= D(0) ? seg(t, D(0), D(1)) * (1 - seg(t, D(7), D(8.5))) : 0);
  if (dust > .01) { const s = sprite(t < HIT + 5 ? '#ffd9b8' : '#ffc26b'); for (let i = 0; i < 70; i++) { const z = .35 + hash(i, 1), x = (hash(i, 2) * W + t * 22 * z + 40 * Math.sin(t * .5 + i)) % W, y = (H + hash(i, 3) * H - t * 30 * z) % H, r = 5 + 26 * z * z * hash(i, 4); g.globalAlpha = dust * (.10 + .32 * hash(i, 5)) * (.6 + .4 * Math.sin(t * 2 + i * 1.7)); g.drawImage(s, x - r, y - r, r * 2, r * 2); } }
  const snow = t >= D(7) ? seg(t, D(7.4), D(9)) : 0;
  if (snow > .01) { const s = sprite('#eaf2ff'); for (let i = 0; i < 210; i++) { const z = .25 + hash(i, 11) ** 2 * 1.5, x = ((hash(i, 12) * 1.3 * W + t * 34 * z + 46 * z * Math.sin(t * .9 + i * 2.3)) % (W * 1.2)) - W * .1, y = (hash(i, 13) * H + (t - D(7)) * 215 * z) % (H + 60) - 30, r = 3 + 9 * z; g.globalAlpha = snow * clamp(.28 + .35 * hash(i, 14)) * (t > FIN ? .7 : 1); g.drawImage(s, x - r, y - r, r * 2, r * 2); } }
  g.globalAlpha = 1;
}

// ------------------------------------------------------------------ stan sceny w chwili t
function state() {
  const S = { a: null, b: null, p: 0, dir: 1, line: 1, lit: 1, wave: 0, expo: 1, grad: 1, sat: 1.06, sheen: -9999, flares: [], glow: [540, 800, 0], zoom: 1, rot: 0, aberr: 0, shake: [0, 0], stretch: [0, 0], radial: 0, bloom: .40, flash: 0, fade: 0, vig: 1 };
  let cur = SHOTS[0]; for (const s of SHOTS) if (t >= s.t) cur = s;
  const nx = SHOTS[cur.i + 1]; let a = cur, b = null, p = 0;
  if (nx && t > nx.t - nx.w[0] && nx.w[0] + nx.w[1] > 0) { b = nx; p = (t - nx.t + nx.w[0]) / (nx.w[0] + nx.w[1]); }
  else if (cur.i && cur.w[1] > 0 && t < cur.t + cur.w[1]) { a = SHOTS[cur.i - 1]; b = cur; p = (t - cur.t + cur.w[0]) / (cur.w[0] + cur.w[1]); }
  S.a = slot(a, t); if (b) { S.b = slot(b, t); S.p = clamp(b.calm || b.spec ? eInOutSine(p) : eInOutCubic(p)); S.dir = b.dir; }
  const k = kick(t, .10), kl = kick(t, .22), drop = t >= C(0) && t < C(32), tun = t >= C(8) && t < C(16);
  // reflektory
  const lampOf = (s, o, amp) => IMG[s.n].lamps.forEach(([x, y]) => { const [sx, sy] = toStage(s, o, x, y); if (S.flares.length < 4) S.flares.push([sx, sy, amp, 26 * o.scale]); });
  const vis = b && S.p > .5 ? b : a, vo = b && S.p > .5 ? S.b : S.a;
  if (t < HIT) {                                          // ciemna hala: budzą się reflektory
    const f = .16 + .10 * Math.sin(t * 2.2) + .85 * pulse(t, .24, .5) + .75 * pulse(t, 1.18, .5) + .9 * pulse(t, 2.14, .5) + 1.0 * pulse(t, 3.1, .5) + 1.5 * eInCubic(seg(t, 3.3, HIT)); lampOf(vis, vo, f * .8);
    S.lit = .05 + .10 * seg(t, 0, HIT); S.expo = 1; S.sheen = lerp(-300, 2100, eInOutSine(seg(t, .4, 3.6))); S.bloom = .7;
  } else if (!tun && t < C(32)) lampOf(vis, vo, (t < BH[0] ? .22 + .65 * pulse(t, vis.t, .45) : .25 + .75 * k));
  if (t >= HIT && t < HIT + 1) { S.wave = lerp(.16, 1, eOutCubic(seg(t, HIT, HIT + .55))); S.lit = seg(t, HIT + .4, HIT + .8); if (S.lit >= 1) S.wave = 0; }
  if (t >= HIT && t < BH[0]) { const q = (t - HIT) % (A(4) - A(0)); S.sheen = lerp(-500, 2300, eInOutSine(seg(q, .35, 1.7))); }
  // uderzenia
  S.zoom = 1 + (drop ? .022 : .012) * k; S.expo *= 1 + (drop ? .10 : .06) * kl; S.bloom += .15 * kl;
  if (drop) { S.aberr = 5 * k; S.shake = [3.5 * k * (hash(Math.floor(t * 60), 1) - .5), 3.5 * k * (hash(Math.floor(t * 60), 2) - .5)]; }
  if (t >= BH[0] && t < DROP) { S.aberr = 9 * k; S.grad = .8; }
  if (vis.k === 'spin') { const u = eInExpo(seg(t, BH[8], DROP)); S.radial = 520 * u; S.aberr += 26 * u; S.expo *= 1 + .8 * u; }
  if (vis.strobe) { S.aberr = 7; S.sat = lerp(1, .55, seg(t, C(30), C(32))); S.radial = 140 * seg(t, C(30), C(32)); S.expo *= 1 + .5 * eInCubic(seg(t, C(30), C(32))); }
  if (tun) { S.lit = 0; S.a.expo = .12; S.glow = [540, 960, .16 + .16 * kl]; S.radial = 90 * k + 420 * eInCubic(seg(t, C(14), C(16))) * (1 - seg(t, C(15.85), C(16))); S.aberr = 4 + 8 * k; S.grad = 0; }
  if (vis.calm) { S.bloom = .5; S.sat = 1.08; S.line = .9; }
  if (vis.n === 'h45') { S.flares = []; S.lit = 1; S.grad = .55; S.bloom = .5 + .06 * Math.sin(t * 3); }
  if (t > D(11.6)) { const d = eInOutSine(seg(t, D(11.6), D(15))); S.expo *= lerp(1, .07, d); S.sat = lerp(1.1, .7, d); S.glow = [540, 760, .10 * d + .5 * pulse(t, FIN, .5) + .12 * seg(t, FIN, FIN + 1)]; }
  // błyski
  S.flash = .30 * pulse(t, HIT, .10) + .55 * pulse(t, C(0), .11) + .22 * pulse(t, C(8), .09) + .20 * pulse(t, C(12), .09) + .32 * pulse(t, C(16), .10) + .55 * pulse(t, D(0), .30) + .32 * pulse(t, FIN, .16);
  for (const h of BH.slice(0, 7)) S.flash += .10 * pulse(t, h, .05);
  if (t >= FIN) { S.zoom = 1 + .03 * pulse(t, FIN, .2); S.aberr = 10 * pulse(t, FIN, .2); }
  S.fade = Math.max(1 - seg(t, -.1, .22), eInOutSine(seg(t, DUR - .55, DUR - .05))) * .999;
  return S;
}

function draw2D(tt) { t = clamp(tt, 0, DUR - 1e-4); drawText(fg); drawAdd(ag); fTex.needsUpdate = true; aTex.needsUpdate = true; }   // raz na klatkę
function sub(tt, w) { t = clamp(tt, 0, DUR - 1e-4); const S = state(); gl.sub(S, aTex, fTex, wallFrame(t), w); }
window.renderFrame = (f, fps, n, shutter = .5) => { gl.clear(); draw2D(f / fps); for (let i = 0; i < n; i++) sub((f + (n === 1 ? 0 : ((i + .5) / n - .5) * shutter)) / fps, 1 / n); gl.output(f % 997); };
window.renderAt = tt => { gl.clear(); draw2D(tt); sub(tt, 1); gl.output(1); };

(async () => {
  const PL = 'ĘĄĆŁŃÓŚŹŻęąćłńóśźż'; await Promise.all([500, 600, 700, 800, 900].map(w => document.fonts.load(`${w} 60px "Barlow Condensed"`, PL)));
  await load(); window.renderAt(+(Q.get('t') || 5)); window.ready = true;
  if (Q.has('record')) { document.body.classList.add('rec'); return; }
  const au = document.getElementById('music'), b = document.getElementById('play');
  b.onclick = () => { document.body.classList.add('playing'); au.currentTime = 0; au.play(); let n = 0; const loop = () => { gl.clear(); draw2D(au.currentTime); sub(au.currentTime, 1); gl.output(n++); if (!au.ended) requestAnimationFrame(loop); else document.body.classList.remove('playing'); }; loop(); };
})();
