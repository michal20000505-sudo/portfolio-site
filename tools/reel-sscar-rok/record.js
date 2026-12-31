// node record.js stills 0.5 4.2 ...         → stills/t<czas>.png
// node record.js video <fps> <sub> <out>    → MP4 bez dźwięku; odcinek: FROM=0 TO=14; wersja końcówki: END=urodziny|nowyrok
// Skala podglądu: SCALE=540 (szerokość). Sklejanie odcinków i dźwięk: render.sh
const puppeteer = require('../reel-sscar/node_modules/puppeteer-core');
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const { start } = require('../reel-sscar/serve');
const [mode = 'stills', ...args] = process.argv.slice(2), END = process.env.END || 'urodziny';
(async () => {
  const srv = await start(0, path.resolve(__dirname, '..', '..'));
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 240000,
    args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force-device-scale-factor=1', '--disable-background-timer-throttling'] });
  const done = async c => { await browser.close(); srv.close(); process.exit(c); };
  const page = await browser.newPage(); page.on('console', m => { if (!m.text().includes('favicon')) console.log('[page]', m.text().slice(0, 1500)); }); page.on('pageerror', e => { console.log('[err]', e.message); done(1); });
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${srv.address().port}/tools/reel-sscar-rok/reel.html?record&end=${END}`); await page.waitForFunction('window.ready === true', { timeout: 120000 });
  const clip = { x: 0, y: 0, width: 1080, height: 1920 };
  if (mode === 'stills') { fs.mkdirSync('stills', { recursive: true }); for (const s of args) { await page.evaluate(t => renderAt(t), +s); await page.screenshot({ path: `stills/t${s}.png`, clip }); } return done(0); }
  const FPS = +(args[0] || 60), SUB = +(args[1] || 6), out = args[2] || 'reel.mp4', from = +(process.env.FROM || 0), to = +(process.env.TO || 42), sc = process.env.SCALE;
  const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-vf', (sc ? `scale=${sc}:-2:flags=lanczos,` : '') + 'format=yuv420p',
    '-c:v', 'libx264', '-preset', sc ? 'veryfast' : 'medium', '-crf', sc ? '22' : '13', '-profile:v', 'high', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now(), f0 = Math.round(from * FPS), f1 = Math.round(to * FPS);
  for (let f = f0; f < f1; f++) {
    await page.evaluate((a, b, c) => renderFrame(a, b, c, .5), f, FPS, SUB); const buf = await page.screenshot({ type: 'png', clip, optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((f - f0) % (FPS * 2) === 0) console.log(`${out} ${f - f0}/${f1 - f0} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('gotowe', out, ((Date.now() - t0) / 1000).toFixed(0), 's'); done(0);
})();
