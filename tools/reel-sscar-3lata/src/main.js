// Choreografia: trzy lata SSCAR na liczniku dni. Wszystko jest funkcją czasu t, więc render jest powtarzalny.
import * as THREE from 'three';
import { clamp, lerp, seg, rad, TAU, hash, noise1, pulse, eOutExpo, eInExpo, eOutCubic, eInCubic, eInOutCubic, eInOutSine, eInOutQuint, eOutBack, text, setFont, measure, loadImage, canvas2d, INK } from '../../reel-sscar/src/core.js';
import { GL, W, H } from './gl.js';
import { DUR, B, Y24, Y25, Y26, SPIN, STOP, THX, ACC, SPARKS, KICKS } from './time.js';
import { DRUM, TALL, CALM, SPINNERS, CLIPS } from './shots.js';

const Q = new URLSearchParams(location.search), gl = new GL(document.getElementById('c'));
const [fc, fg] = canvas2d(), [ac, ag] = canvas2d(), fTex = gl.canvasTex(fc), aTex = gl.canvasTex(ac);
const IMG = {}, LAND = {}, CLIP = {}, POS = {}; let LOGO, t = 0, win = 1 / 120;
const RED = '#e2231a', SOFT = 'rgba(242,237,236,0.74)';
const MON = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const date = d => { const x = new Date(Date.UTC(2024, 0, 2 + d)); return [`${x.getUTCDate()} ${MON[x.getUTCMonth()]}`.toUpperCase(), String(x.getUTCFullYear())]; };

// ------------------------------------------------------------------ zasoby
const tl = new THREE.TextureLoader();
const tex = async src => { const x = await tl.loadAsync(src); x.colorSpace = THREE.NoColorSpace; x.anisotropy = 8; return x; };
const flat = (() => { const x = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); x.needsUpdate = true; return x; })();
const plate = { tex: new THREE.Texture(), key: '' }; plate.tex.colorSpace = THREE.NoColorSpace; plate.tex.minFilter = THREE.LinearFilter; plate.tex.generateMipmaps = false;
plate.img = { col: plate.tex, dep: flat, w: W, h: H, gain: [1, 1, 1] };
async function plates(tt) {                               // klatki świec z Blendera: wstęp i finał
  const k = tt < Y24 + .1 ? 'mac' : tt >= 41.5 ? 'fin' : null; if (!k) return;
  const P = POS[k], i = clamp(Math.round((tt - P.t0) * P.fps), 0, P.pos.length - 1), key = `${k}/f_${String(i).padStart(4, '0')}`; if (plate.key === key) return;
  const r = await fetch(`assets/${key}.jpg`); if (!r.ok) { console.log('brak klatki', key); return; }
  plate.tex.image = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY' }); plate.tex.flipY = false; plate.tex.needsUpdate = true; plate.key = key; plate.pos = P.pos[i];
}
async function load() {
  LOGO = await loadImage('../reel-sscar/assets/img/logo.png');
  for (const k of ['mac', 'fin']) POS[k] = await (await fetch(`assets/${k}_pos.json`)).json();
  const names = [...new Set([...TALL, ...CALM].map(s => s.n).filter(n => n && !CLIPS[n]))], [, mg] = canvas2d(48, 48);
  await Promise.all(names.map(async n => {
    const [col, dep] = await Promise.all([tex(`assets/img/${n}.jpg`), tex(`assets/img/${n}_d.png`)]), i = { col, dep, w: col.image.width, h: col.image.height, gain: [1, 1, 1] }; IMG[n] = i;
  }));
  for (const n of names) {                                // wyrównanie jasności między latami
    const i = IMG[n], s = [...TALL, ...CALM].find(x => x.n === n); mg.drawImage(i.col.image, i.w * .15, i.h * .2, i.w * .7, i.h * .5, 0, 0, 48, 48);
    const d = mg.getImageData(0, 0, 48, 48).data; let l = 0; for (let k = 0; k < d.length; k += 4) l += (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255 / (d.length / 4);
    i.gain = Array(3).fill((s.g || 1) * clamp(lerp(1, .33 / l, .6), .62, 1.35));
  }
  await Promise.all(Object.entries(CLIPS).map(async ([n, c]) => { CLIP[n] = { ...c, f: await Promise.all(Array.from({ length: c.count }, (_, k) => tex(`assets/img/${n}_${String(k + 1).padStart(3, '0')}.jpg`))) }; }));
  await Promise.all([...new Set(DRUM.map(s => s.n))].map(async n => { LAND[n] = await tex(`assets/img/${n}.jpg`); }));
  const w = 540, h = 960, data = new Uint8Array(w * h * 4 * SPINNERS.length), [, g] = canvas2d(w, h);
  for (let k = 0; k < SPINNERS.length; k++) { const im = await loadImage(`assets/img/${SPINNERS[k]}.jpg`), a = Math.max(w / im.width, h / im.height), sw = w / a, sh = h / a; g.save(); g.translate(0, h); g.scale(1, -1); g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, w, h); g.restore(); data.set(g.getImageData(0, 0, w, h).data, k * w * h * 4); }
  const arr = new THREE.DataArrayTexture(data, w, h, SPINNERS.length); arr.minFilter = THREE.LinearMipmapLinearFilter; arr.magFilter = THREE.LinearFilter; arr.generateMipmaps = true; arr.wrapS = arr.wrapT = THREE.ClampToEdgeWrapping; arr.needsUpdate = true;
  gl.pS.u.tArr.value = arr; gl.pS.u.uNArr.value = SPINNERS.length; gl.pS.u.tDig.value = digitTex(); buildDrum();
}
function digitTex() {                                     // bębny wielkiego licznika: cyfry 0–9, ostatni bęben czerwony
  const [c, g] = canvas2d(1080, 6400);
  for (let k = 0; k < 4; k++) { g.fillStyle = k === 3 ? '#a50d08' : '#161312'; g.fillRect(270 * k, 0, 270, 6400);
    for (let d = 0; d < 10; d++) { const y = 640 * d; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(270 * k, y, 270, 2); text(g, String(d), 270 * k + 135, y + 320 + 196, { family: 'cond', weight: 900, size: 530, align: 'center', color: '#f6f1ee' }); } }
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.NoColorSpace; x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; return x;
}

// ------------------------------------------------------------------ 2024: bęben ze zdjęciami
const CZ = (H / 2) / Math.tan(rad(27.5)), PN = 10, PH = 880, PW = 1320, PITCH = 912, R = PITCH * PN / TAU;
const wall = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(55, W / H, 5, 30000) }, drum = new THREE.Group(), PAN = [];
const PFS = `precision highp float; varying vec2 vUv; varying vec3 vN; varying vec3 vP; uniform sampler2D map; uniform float br,act,sheen,off; void main(){
  vec2 u=vec2((vUv.x-0.5)*0.94+0.5+off,vUv.y); vec3 c=texture2D(map,u).rgb*br; float f=clamp(vN.z,0.0,1.0); c*=mix(0.06,1.0,pow(f,5.0));
  float e=min(vUv.y,1.0-vUv.y); c*=smoothstep(0.0,0.010,e); c+=vec3(1.0,0.13,0.07)*(1.0-smoothstep(0.0,0.0045,abs(e-0.006)))*(0.35+1.1*act)*f;
  float s=exp(-pow((vP.y-sheen)/90.0,2.0)); c+=c*s*0.5+vec3(0.9,0.95,1.0)*s*0.03; gl_FragColor=vec4(c,1.0); }`;
function buildDrum() {
  drum.position.z = -R; wall.scene.add(drum);
  for (let k = 0; k < PN; k++) {
    const g = new THREE.PlaneGeometry(PW, PH, 1, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getY(i) / R; p.setXYZ(i, p.getX(i), Math.sin(a) * R, Math.cos(a) * R); } g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({ fragmentShader: PFS, vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv=uv; vN=normalize((modelMatrix*vec4(normal,0.0)).xyz); vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      uniforms: { map: { value: null }, br: { value: 1 }, act: { value: 0 }, sheen: { value: 0 }, off: { value: 0 } } });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; const h = new THREE.Group(); h.add(q); drum.add(h); PAN.push({ h, m });
  }
}
// zapadka: start tuż przed uderzeniem, lądowanie na uderzeniu, małe dobicie
const snap = (tt, tb, d = 0) => { const u = seg(tt, tb - .15 + d, tb + .07 + d); return u < 1 ? eInOutCubic(u) : 1 + .030 * Math.exp(-(tt - tb - .07 - d) / .05) * Math.sin((tt - tb - .07 - d) * 42); };
function drumPos(tt) { let v = 0; for (let i = 1; i < DRUM.length; i++) v += snap(tt, DRUM[i].t); return v + 3.2 * eInCubic(seg(tt, Y25 - .34, Y25)); }
function wallFrame() {
  if (t < Y24 || t >= Y25) return null;
  const v = drumPos(t), c = Math.round(v), q = eOutExpo(seg(t, Y24, Y24 + .9)), cur = curDrum();
  for (let j = 0; j < PN; j++) { const i = c - PN / 2 + j, s = DRUM[clamp(i, 0, DRUM.length - 1) % DRUM.length] || DRUM[0], P = PAN[((i % PN) + PN) % PN], s2 = i < 0 ? DRUM[(DRUM.length + i) % DRUM.length] : i >= DRUM.length ? DRUM[i % DRUM.length] : s;
    P.h.rotation.x = (i - v) * TAU / PN; const u = P.m.uniforms; u.map.value = LAND[s2.n]; u.off.value = (s2.o || 0); u.br.value = (s2.g || 1) * (1 + .28 * kick(t, .16)); u.act.value = clamp(1 - Math.abs(i - v)) * kick(t, .2); u.sheen.value = lerp(900, -900, eInOutSine(seg(t, cur.t + .05, cur.t + .75))); }
  drum.rotation.set(0, 0, 0);
  const z = CZ * lerp(.42, .965, q) - 26 * (t - Y24); wall.cam.position.set(18 * Math.sin(t * .9), 10 * Math.cos(t * .7), z); wall.cam.rotation.set(0, 0, rad(lerp(-7, 0, q) + .9 * Math.sin(t * .55)));
  return wall;
}
const curDrum = () => { let c = DRUM[0]; for (const s of DRUM) if (t >= s.t - .04) c = s; return c; };

// ------------------------------------------------------------------ 2025 i 2026: ujęcia pionowe
TALL.forEach((s, i) => { s.i = i; s.end = i + 1 < TALL.length ? TALL[i + 1].t : SPIN; }); CALM.forEach((s, i) => { s.i = i; s.end = i + 1 < CALM.length ? CALM[i + 1].t : 42; });
function slot(s, tt) {
  const q = clamp((tt - s.t) / (s.end - s.t)), c = CLIP[s.n], img = c ? { col: c.f[clamp(Math.floor((tt - s.t + .15) * c.fps), 0, c.f.length - 1)], dep: flat, w: c.w, h: c.h, gain: [c.g || 1, c.g || 1, c.g || 1] } : IMG[s.n];
  const e = s.calm ? eInOutSine(q) : q, z = s.z || [1.0, 1.06], f = s.f || [[img.w / 2, img.h / 2], [img.w / 2, img.h / 2]], base = s.hall ? 1 : Math.max(W / img.w, H / img.h);
  return { img, focus: s.hall ? [700, 1100] : [lerp(f[0][0], f[1][0], e) * (f[0][0] <= 1 ? img.w : 1), lerp(f[0][1], f[1][1], e) * (f[0][1] <= 1 ? img.h : 1)], anchor: [540, 960], scale: base * lerp(z[0], z[1], e),
    par: [(s.calm ? 24 : 34) * Math.sin(tt * .8 + s.i * 1.3), 12 * Math.cos(tt * .6 + s.i)], dolly: lerp(-.05, .11, e) * (z[1] >= z[0] ? 1 : -1), rot: 0, d0: .46, expo: 1 };
}
const roll = (tt, tb, c) => eInOutCubic(seg(tt, tb - .17 + .034 * c, tb + .07 + .034 * c));

// ------------------------------------------------------------------ wielki licznik
const LOCK = [0, 1, 2, 3].map(c => B(57 + c)), VS = 15400, YS = 1920 * 40;
function spinY(tt, c) { const u = LOCK[c] - tt; if (u <= 0) return YS + 46 * Math.exp(u / .07) * Math.sin(-u * 40); const d = .34; return YS - (u < d ? VS * u * u / (2 * d) : VS * (u - d / 2)); }

// ------------------------------------------------------------------ puls i tekst
function kick(tt, tau) { let v = 0; for (const k of KICKS) if (tt >= k && tt < k + .6) v = Math.max(v, pulse(tt, k, tau)); return v; }
const spark = tt => { let v = 0; for (const [q, a] of SPARKS) if (tt >= q && tt < q + .4) v += a * Math.exp(-(tt - q) / .045); return v * (.65 + .35 * hash(Math.floor(tt * 60), 3)); };
function rise(g, str, x, y, o, p, out = 0, st = .5) {     // litery wjeżdżają spod linii i wyjeżdżają ku górze
  if (p <= 0 || out >= 1) return; setFont(g, o); const sz = o.size, sp = o.spacing || 0, w = g.measureText(str).width - sp;
  let cx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; g.save(); g.beginPath(); g.rect(0, y - sz * 1.12, W, sz * 1.42); g.clip();
  const n = str.length; for (let i = 0; i < n; i++) { const ch = str[i], cw = (setFont(g, o), g.measureText(ch).width), l = st * i / Math.max(1, n - 1), e = eOutExpo(clamp(p * (1 + st) - l)), q = eInExpo(clamp(out * (1 + st) - l));
    if (e > 0 && q < 1) text(g, ch, cx, y + sz * 1.2 * (1 - e) - sz * 1.2 * q, { ...o, align: 'left', spacing: 0 }); cx += cw; } g.restore();
}
const BIG = { family: 'cond', weight: 800, spacing: 3, color: INK, align: 'center' };
function line(g, str, y, size, t0, t1, o = {}) { rise(g, str, 540, y, { ...BIG, size, ...o }, seg(t, t0, t0 + .7), seg(t, t1 - .3, t1)); }
const fit = (g, str, size, max) => { const w = measure(g, str, { ...BIG, size }); return w > max ? size * max / w : size; };

// dzień licznika: między ujęciami bębny przewijają się do daty następnego posta
const DAYS = [...DRUM, ...TALL].map(s => [s.t, s.d]).concat(CALM.map(s => [s.t, s.d]));
function dayAt(tt) { let v = 0; for (const [q, d] of DAYS) { if (tt < q - .15) break; v = lerp(v, d, eInOutCubic(seg(tt, q - .15, q + .09))); } return v; }
function odometer(g, x, y, v, a) {
  const cw = 78, ch = 108, gap = 6; g.save(); g.globalAlpha = a;
  for (let k = 0; k < 4; k++) {
    const p = 10 ** (3 - k), pos = k === 3 ? v : Math.floor(v / p) + clamp((v % p) - (p - 1)), x0 = x + k * (cw + gap), red = k === 3; g.save(); g.beginPath(); g.roundRect(x0, y, cw, ch, 9); g.clip();
    g.fillStyle = red ? '#b5120c' : '#131110'; g.fillRect(x0, y, cw, ch); const n = Math.floor(pos), f = pos - n;
    for (const j of [0, 1]) text(g, String(((n + j) % 10 + 10) % 10), x0 + cw / 2, y + ch * .5 + 35 + (j - f) * ch * .96, { family: 'cond', weight: 800, size: 98, align: 'center', color: '#fbf7f5' });
    const gr = g.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(.28, 'rgba(0,0,0,0)'); gr.addColorStop(.42, 'rgba(255,255,255,.10)'); gr.addColorStop(.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = gr; g.fillRect(x0, y, cw, ch); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x0, y, cw, ch, 9); g.stroke();
  } g.restore();
}
function yearSlam(g, yr, t0) {                            // cyfry roku wjeżdżają jak bębny licznika
  if (t < t0 - .2 || t > t0 + 1.1) return; const s = String(yr), size = 560, cw = 246; g.save(); g.beginPath(); g.rect(0, 690, W, 560); g.clip(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50;
  for (let i = 0; i < 4; i++) { const a = eOutExpo(seg(t, t0 - .10 + .03 * i, t0 + .22 + .03 * i)), b = eInCubic(seg(t, t0 + .50 + .035 * i, t0 + .74 + .035 * i)); text(g, s[i], 540 + (i - 1.5) * cw, 1160 + 600 * (1 - a) - 620 * b, { family: 'cond', weight: 900, size, align: 'center', color: i === 3 ? '#ff3a2c' : INK }); }
  g.restore();
}

function drawText(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  line(g, '2 STYCZNIA 2024', 420, 138, .45, 2.95); line(g, 'PIERWSZA ISKRA.', 420, 138, 3.12, 5.55);
  const main = t >= Y24 && t < SPIN, calm = t >= THX[0] && t < 42;
  if (t >= Y24 && t < Y25) { const a = seg(t, Y24 + .1, Y24 + .6), u = g.createLinearGradient(0, 0, 0, 520), d = g.createLinearGradient(0, 1130, 0, 1560); u.addColorStop(0, `rgba(6,4,4,${.66 * a})`); u.addColorStop(.72, `rgba(6,4,4,${.58 * a})`); u.addColorStop(1, 'rgba(6,4,4,0)'); g.fillStyle = u; g.fillRect(0, 0, W, 520);
    d.addColorStop(0, 'rgba(6,4,4,0)'); d.addColorStop(.55, `rgba(6,4,4,${.66 * a})`); d.addColorStop(1, `rgba(6,4,4,${.74 * a})`); g.fillStyle = d; g.fillRect(0, 1130, W, H - 1130); }
  // licznik dni, data i oś trzech lat
  const ui = main ? seg(t, Y24 + .1, Y24 + .5) * (1 - seg(t, SPIN - .2, SPIN)) : calm ? seg(t, THX[1] + .1, THX[1] + .7) * (1 - seg(t, 41.05, 41.35)) : 0;
  if (ui > .003) {
    const d = dayAt(t), cur = calm ? [...CALM].filter(s => t >= s.t - .05).pop() : (t < Y25 ? curDrum() : [...TALL].filter(s => t >= s.t - .05).pop()), [dm, yy] = date((cur || DRUM[0]).d), y0 = 236;
    g.save(); g.globalAlpha = ui; text(g, 'DZIEŃ', 90, y0 + 74, { family: 'cond', weight: 800, size: 62, spacing: 2 }); odometer(g, 246, y0, d, ui); g.globalAlpha = ui;
    text(g, dm, 990, y0 + 48, { family: 'cond', weight: 800, size: fit(g, dm, 56, 330), spacing: 1, align: 'right' }); text(g, yy, 990, y0 + 102, { family: 'cond', weight: 500, size: 52, spacing: 2, align: 'right', color: SOFT });
    const y = y0 + 138, mx = 90 + 900 * d / 1096; g.fillStyle = 'rgba(242,237,236,.28)'; g.fillRect(90, y, 900, 2); for (const k of [0, 366, 731, 1096]) g.fillRect(90 + 900 * k / 1096 - 1, y - 9, 2, 11);
    g.fillStyle = RED; g.fillRect(90, y - 1, mx - 90, 4); g.shadowColor = '#ff2d1e'; g.shadowBlur = 22; g.beginPath(); g.arc(mx, y + 1, 8 + 5 * kick(t, .08), 0, TAU); g.fill(); g.restore();
  }
  // nazwa ujęcia
  if (main) { const L = t < Y25 ? DRUM : TALL, i = L.findLastIndex(s => t >= s.t - .03), c = L[i]; if (c && c.title) {
    const end = i + 1 < L.length ? L[i + 1].t : (L === DRUM ? Y25 : SPIN), fast = end - c.t < .6, d0 = c.slam ? .16 : 0, s = c.title.toUpperCase(), y = 1420, size = fit(g, s, 134, 900), o = seg(t, end - .12, end - .02);
    rise(g, s, 90, y, { ...BIG, align: 'left', size }, seg(t, c.t + d0 - .02, c.t + d0 + (fast ? .28 : .5)), o, .25);
    if (c.spec) { const k = eOutExpo(seg(t, c.t + d0 + .08, c.t + d0 + .5)) * (1 - o); g.fillStyle = RED; g.fillRect(90, y + 28, 900 * k, 4); text(g, c.spec, 90 + 24 * (1 - k), y + 84, { family: 'cond', weight: 600, size: 48, spacing: 1, alpha: k }); } } }
  yearSlam(g, 2024, Y24 + .06); yearSlam(g, 2025, Y25); yearSlam(g, 2026, Y26);
  // wielki licznik
  const z = seg(t, 31.55, 31.95); rise(g, 'DNI RAZEM Z WAMI', 540, 1500, { ...BIG, size: 132 }, seg(t, STOP + .18, STOP + .8), z);
  // podziękowania
  for (const s of CALM) s.say.forEach((l, k) => { const sz = Math.min(...s.say.map(x => fit(g, x, 122, 900))); line(g, l, 1420 + 128 * k - 64 * (s.say.length - 1), sz, s.t + .12 + .14 * k, Math.min(s.end - .02, 41.08) + .03 * k); });
  // finał
  ACC.forEach((a, i) => { const e = i < 2 ? ACC[i + 1] - .2 : ACC[2] + .9; if (t >= a - .05 && t < e + .1) rise(g, String(2024 + i), 540, 1560, { ...BIG, weight: 900, size: 260, spacing: 8 }, seg(t, a - .03, a + .5), seg(t, e - .3, e), .3); });
  const F = ACC[2] + .75; if (t > F) {
    const e = eOutExpo(seg(t, F, F + .8)); g.save(); g.globalAlpha = clamp(e * 1.6); g.translate(540, 430); const s = lerp(1.35, 1, e); g.scale(s, s); text(g, '3 LATA', 0, 0, { ...BIG, weight: 900, size: 330, spacing: 10 }); g.restore();
    const s2 = 'DZIĘKUJEMY, ŻE JESTEŚCIE'; rise(g, s2, 540, 548, { ...BIG, size: fit(g, s2, 92, 840), spacing: 2 }, seg(t, F + .45, F + 1.3));
    const l = eOutExpo(seg(t, F + .95, F + 1.6)), lw = 330, lh = lw * LOGO.height / LOGO.width; g.globalAlpha = l; g.drawImage(LOGO, 540 - lw / 2, 1728 + 20 * (1 - l), lw, lh); g.globalAlpha = 1; text(g, 'Polanowicka 82, Wrocław', 540, 1728 + lh + 50, { family: 'cond', weight: 600, size: 40, spacing: 1, color: SOFT, align: 'center', alpha: l });
  }
}

// ------------------------------------------------------------------ warstwa świateł: łuk iskry, żar, pył
const spr = (() => { const [c, g] = canvas2d(64, 64), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })();
const tintS = {}; const sprite = col => tintS[col] || (tintS[col] = (() => { const [c, g] = canvas2d(64, 64); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 64, 64); return c; })());
function arc(g, a, b, v, seed) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), fr = Math.floor(t * 60); g.save(); g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  for (let n = 0; n < 1 + Math.min(3, Math.round(v * 1.6)); n++) { const pts = []; const o0 = (hash(fr, n, seed) - .5) * L * .30, o1 = (hash(fr, n, seed + 1) - .5) * L * .30;
    for (let i = 0; i <= 14; i++) { const k = i / 14, j = Math.sin(k * Math.PI) * L * .17; pts.push([lerp(a[0] + o0, b[0] + o1, k) + j * (hash(fr * 31 + i, n, seed + 2) - .5) * 2, lerp(a[1], b[1], k) + (hash(fr * 17 + i, n, seed + 3) - .5) * L * .05]); }
    for (const [w, c] of [[L * .16, `rgba(70,110,255,${.16 * v})`], [L * .05, `rgba(140,180,255,${.5 * v})`], [L * .016, `rgba(255,255,255,${Math.min(1, v)})`]]) { g.strokeStyle = c; g.lineWidth = Math.max(1.5, w); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); } }
  const s = sprite('#9fbcff'), r = L * (1.5 + 1.3 * v); g.globalAlpha = Math.min(.8, .34 * v); g.drawImage(s, (a[0] + b[0]) / 2 - r, (a[1] + b[1]) / 2 - r, 2 * r, 2 * r); g.restore();
}
function drawAdd(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); const P = plate.pos;
  if (t < Y24 && P) { const v = spark(t); if (v > .03) arc(g, P[0], P[1], v, 5); }
  if (t >= 41.5 && P) ACC.forEach((a, i) => { const v = t >= a ? 1.5 * Math.exp(-(t - a) / .09) : .5 * (hash(Math.floor(t * 30), i, 8) > .72 && t > a - .35 ? 1 : 0); if (v > .05) arc(g, P[i * 3], P[i * 3 + 1], v, 11 + i); });
  const dust = t < Y24 ? .22 : t >= THX[0] - .3 && t < 42 ? seg(t, THX[0] - .3, THX[0] + 1) * (1 - seg(t, 41.4, 42)) : 0;
  if (dust > .01) { const s = sprite(t < Y24 ? '#a9bdf0' : '#ffc88a'); for (let i = 0; i < 64; i++) { const z = .35 + hash(i, 1), x = (hash(i, 2) * W + t * 20 * z + 40 * Math.sin(t * .5 + i)) % W, y = (H + hash(i, 3) * H - ((t * 28 * z) % H)) % H, r = 5 + 26 * z * z * hash(i, 4); g.globalAlpha = dust * (.10 + .32 * hash(i, 5)) * (.6 + .4 * Math.sin(t * 2 + i * 1.7)); g.drawImage(s, x - r, y - r, r * 2, r * 2); } }
  if (t >= ACC[0] && P) { const s = sprite('#ff9a3c'); ACC.forEach((a, i) => { if (t < a) return; const b = P[i * 3 + 1], sc = Math.abs(P[i * 3][1] - P[i * 3 + 2][1]) / 1.12;      // żar unoszący się z płomieni
      for (let k = 0; k < 46; k++) { const burst = k < 26, life = burst ? .9 + hash(k, i, 1) : 1.6 + 1.4 * hash(k, i, 1), t0 = burst ? a + .05 * hash(k, i, 2) : a + hash(k, i, 2) * 3.0 + Math.floor(Math.max(0, t - a - hash(k, i, 2) * 3) / 3) * 3, u = (t - t0) / life; if (u < 0 || u > 1) continue;
        const an = burst ? (hash(k, i, 3) - .5) * 2.6 : (hash(k, i, 3) - .5) * .5, v = burst ? (.5 + 1.3 * hash(k, i, 4)) : 1.1, e = burst ? eOutCubic(u) : u, x = b[0] + Math.sin(an) * v * sc * e + 14 * Math.sin(u * 9 + k), y = b[1] - (Math.cos(an) * v * e - (burst ? .5 * u * u : 0)) * sc - sc * .15, r = (burst ? 5 : 4) * (1 - u * .6) * (.6 + hash(k, i, 5)) * Math.max(.7, sc / 420);
        g.globalAlpha = (1 - u) * .9; g.drawImage(s, x - r, y - r, 2 * r, 2 * r); } }); }
  g.globalAlpha = 1;
}

// ------------------------------------------------------------------ stan sceny w chwili t
const Z4 = [0, 0, 0, 0];
function state() {
  const S = { t, mode: 0, a: null, b: null, p: 0, Roll: Z4, DirC: [1, 1, 1, 1], Curve: Z4, Vel: Z4, Y: Z4, Ys: Z4, Dg: [1, 0, 9, 6], fl: [], leak: [0, 0, 0, 0], expo: 1, grad: 1, sat: 1.06, glow: [540, 800, 0], zoom: 1, rot: 0, aberr: 0, shake: [0, 0], stretch: [0, 0], radial: 0, bloom: .40, flash: 0, fade: 0, vig: 1 };
  const k = kick(t, .10), kl = kick(t, .22), P = { img: plate.img, focus: [540, 960], anchor: [540, 960], scale: 1, par: [0, 0], dolly: 0, rot: 0, d0: 0, expo: 1 };
  if (t < Y24) {                                          // iskra
    S.a = P; S.grad = 0; S.sat = 1; S.bloom = .75; const v = spark(t); S.flash = .05 * v; S.aberr = 5 * v; S.radial = 620 * eInCubic(seg(t, 5.55, Y24)); S.expo = 1 + 2.5 * eInCubic(seg(t, 5.75, Y24)); S.flash += .9 * eInCubic(seg(t, 5.8, Y24)); S.zoom = 1 + .25 * eInCubic(seg(t, 5.6, Y24));
  } else if (t < Y25) {                                   // 2024: bęben
    S.a = { ...P, expo: 0 }; S.grad = 0; S.glow = [540, 960, .10 + .12 * kl]; const dv = (drumPos(t + .008) - drumPos(t - .008)) / .016; S.stretch = [0, Math.min(150, Math.abs(dv) * 9)]; S.aberr = 2 + 5 * k; S.zoom = 1 + .016 * k; S.leak = [1, .38, .12, .10];
  } else if (t < SPIN) {                                  // 2025 i 2026
    let i = TALL.findLastIndex(s => t >= s.t); i = Math.max(0, i); let a = TALL[i], b = null; const nx = TALL[i + 1];
    if (nx && t > nx.t - .2) b = nx; else if (i && t < a.t + .3) { b = a; a = TALL[i - 1]; }
    S.a = slot(a, t);
    if (b && b.tr === 'cut') { if (t >= b.t) S.a = slot(b, t); b = null; }
    if (b) { S.b = slot(b, t); S.p = .5;
      if (b.tr === 'gate') { S.mode = 2; S.p = eInOutCubic(seg(t, b.t - .19, b.t + .20)); if (S.p >= 1) { S.a = S.b; S.b = null; S.mode = 0; } }
      else { S.mode = 1; const o = b.i % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3], dt = .004; S.Roll = o.map(c => roll(t, b.t, c)); S.Curve = S.Roll.map(r => Math.pow(Math.sin(Math.PI * clamp(r)), .6)); S.Vel = o.map(c => (roll(t + dt, b.t, c) - roll(t - dt, b.t, c)) / (2 * dt) * H * win); S.DirC = b.alt ? [1, -1, 1, -1] : [1, 1, 1, 1];
        if (S.Roll.every(r => r >= 1)) { S.a = S.b; S.b = null; S.mode = 0; } } }
    S.zoom = 1 + .022 * k; S.aberr = 5 * k; S.expo = 1 + .10 * kl; S.bloom = .42 + .14 * kl; S.shake = [3.5 * k * (hash(Math.floor(t * 60), 1) - .5), 3.5 * k * (hash(Math.floor(t * 60), 2) - .5)];
    if (t < Y26) S.leak = [1, .45, .16, .05 + .05 * kl]; else S.leak = [.5, .7, 1, .04 * kl];
  } else if (t < THX[0] - .28) {                          // wielki licznik: 1096
    S.a = { ...P, expo: 0 }; S.mode = 3; const dt = .004; S.Y = [0, 1, 2, 3].map(c => spinY(t, c)); S.Ys = [YS, YS, YS, YS]; S.Vel = [0, 1, 2, 3].map(c => (spinY(t + dt, c) - spinY(t - dt, c)) / (2 * dt) * win); S.Curve = [1, 1, 1, 1].map(() => seg(t, SPIN, SPIN + .15));
    S.grad = 0; let h = 0; for (const l of LOCK) h = Math.max(h, pulse(t, l, .09)); S.zoom = .985 + .02 * h; S.aberr = 9 * h; S.shake = [0, 12 * h * Math.sin(t * 90)]; S.flash = .10 * h + .25 * pulse(t, STOP, .15); S.leak = [1, .3, .15, .06]; S.expo = .86 + .2 * h; S.sat = 1.0; S.bloom = .20; S.win = eInOutSine(seg(t, LOCK[1], STOP + .35));
    S.fade = eInOutSine(seg(t, 31.5, THX[0] - .28));
  } else if (t < 41.5) {                                  // podziękowania
    let i = Math.max(0, CALM.findLastIndex(s => t >= s.t - .28)), c = CALM[i]; S.a = slot(c, t); const u = seg(t, c.t - .28, c.t + .55); if (i && u < 1) { S.a = slot(CALM[i - 1], t); S.b = slot(c, t); S.p = eInOutSine(u); }
    S.bloom = .52; S.sat = 1.08; S.leak = [1, .50, .18, .13]; S.expo = .94; S.fade = i === 0 ? 1 - eInOutSine(seg(t, THX[0] - .28, THX[0] + .35)) : 0; S.fade = Math.max(S.fade, eInOutSine(seg(t, 41.1, 41.48)));
  } else {                                                // trzy świece
    S.a = P; S.grad = 0; S.sat = 1.04; S.bloom = .62; S.glow = [540, 500, .05 + .10 * seg(t, ACC[2], ACC[2] + 1)]; const p = plate.pos;
    if (p) ACC.forEach((a, i) => { if (t < a) return; const sc = Math.abs(p[i * 3][1] - p[i * 3 + 2][1]) / 1.12, on = (1 - Math.exp(-(t - a) / .12)) * (1 + .5 * Math.exp(-(t - a) / .15)); S.fl.push([p[i * 3][0], p[i * 3][1] - sc * .03, sc, on]); });
    for (const a of ACC) { S.flash += .22 * pulse(t, a, .12); S.aberr += 7 * pulse(t, a, .14); } S.radial = 260 * pulse(t, ACC[2] + .02, .16); S.zoom = 1 + .02 * ACC.reduce((v, a) => v + pulse(t, a, .18), 0);
    S.fade = Math.max(1 - eInOutSine(seg(t, 41.5, 41.9)), eInOutSine(seg(t, DUR - .6, DUR - .04)));
  }
  S.flash += .55 * pulse(t, Y24, .13) + .42 * pulse(t, Y25, .11) + .42 * pulse(t, Y26, .11) + .22 * pulse(t, SPIN, .09);
  if (t < .3) S.fade = Math.max(S.fade, 1 - seg(t, 0, .12)); S.fade *= .999; return S;
}

function draw2D(tt) { t = clamp(tt, 0, DUR - 1e-4); drawText(fg); drawAdd(ag); fTex.needsUpdate = true; aTex.needsUpdate = true; }
function sub(tt, w) { t = clamp(tt, 0, DUR - 1e-4); gl.sub(state(), aTex, fTex, wallFrame(), w); }
window.renderFrame = async (f, fps, n, shutter = .5) => { await plates(f / fps); win = shutter / fps / n; gl.clear(); draw2D(f / fps); for (let i = 0; i < n; i++) sub((f + (n === 1 ? 0 : ((i + .5) / n - .5) * shutter)) / fps, 1 / n); gl.output(f % 997); };
window.renderAt = tt => window.renderFrame(Math.round(tt * 60), 60, 6);

(async () => {
  const PL = 'ĘĄĆŁŃÓŚŹŻęąćłńóśźż'; await Promise.all([500, 600, 700, 800, 900].map(w => document.fonts.load(`${w} 60px "Barlow Condensed"`, PL)));
  await load(); await window.renderAt(+(Q.get('t') || 8)); window.ready = true;
  if (Q.has('record')) { document.body.classList.add('rec'); return; }
  const au = document.getElementById('music'), b = document.getElementById('play');
  b.onclick = () => { document.body.classList.add('playing'); au.currentTime = 0; au.play(); let n = 0; const loop = async () => { await plates(au.currentTime); win = 1 / 120; gl.clear(); draw2D(au.currentTime); sub(au.currentTime, 1); gl.output(n++); if (!au.ended) requestAnimationFrame(loop); else document.body.classList.remove('playing'); }; loop(); };
})();
