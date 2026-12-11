// Generates the sample "handcam POV" reels used by the seed data: public/clips/clip-01..06.webm + .vtt.
// No ffmpeg needed: headless Chrome draws an animated canvas and records it with MediaRecorder (VP8/WebM).
// The clips are synthetic illustrations, not real match footage. Run from client/: node scripts/generate-clips.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(clientDir, 'public/clips');
mkdirSync(outDir, { recursive: true });

const PUPPETEER_BUNDLE =
  process.env.PUPPETEER_BUNDLE ??
  'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { puppeteer } = await import(pathToFileURL(PUPPETEER_BUNDLE).href);

const CLIPS = [
  { hue: 205, player: 'HIMASS', recoil: 14.2 },
  { hue: 150, player: 'TANVUU', recoil: 13.8 },
  { hue: 20, player: 'HIMASS', recoil: 14.6 },
  { hue: 265, player: 'TANVUU', recoil: 15.1 },
  { hue: 340, player: 'HIMASS', recoil: 13.9 },
  { hue: 45, player: 'TANVUU', recoil: 14.4 },
];
const SECONDS = 4;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage();
  await page.goto('about:blank');
  for (const [i, spec] of CLIPS.entries()) {
    const base64 = await page.evaluate(
      async ({ clip, index, seconds }) => {
        const W = 360;
        const H = 640;
        const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
        const ctx = canvas.getContext('2d');
        const stream = canvas.captureStream(30);
        const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 600_000 });
        const chunks = [];
        rec.ondataavailable = (e) => chunks.push(e.data);
        const done = new Promise((r) => (rec.onstop = r));
        rec.start(250);
        const start = performance.now();
        const trace = [];
        await new Promise((resolve) => {
          const frame = (now) => {
            const t = (now - start) / 1000;
            const sky = ctx.createLinearGradient(0, 0, 0, H);
            sky.addColorStop(0, `hsl(${clip.hue} 45% 22%)`);
            sky.addColorStop(1, `hsl(${clip.hue} 35% 8%)`);
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, W, H);
            // Moving terrain to suggest camera motion.
            ctx.fillStyle = `hsl(${clip.hue} 25% 14%)`;
            ctx.beginPath();
            ctx.moveTo(0, H);
            for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.62 + Math.sin(x / 40 + t * 2) * 18);
            ctx.lineTo(W, H);
            ctx.fill();
            // Recoil trace: vertical kick per shot, pulled back down.
            const kick = (Math.sin(t * 18) + 1) * clip.recoil * 0.9;
            trace.push(kick);
            if (trace.length > 120) trace.shift();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.beginPath();
            trace.forEach((v, k) => ctx.lineTo(20 + k * 2.6, 200 - v * 4));
            ctx.stroke();
            // Crosshair.
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 2;
            const cy = H * 0.42 - kick;
            ctx.beginPath();
            ctx.moveTo(W / 2 - 18, cy);
            ctx.lineTo(W / 2 - 6, cy);
            ctx.moveTo(W / 2 + 6, cy);
            ctx.lineTo(W / 2 + 18, cy);
            ctx.moveTo(W / 2, cy - 18);
            ctx.lineTo(W / 2, cy - 6);
            ctx.moveTo(W / 2, cy + 6);
            ctx.lineTo(W / 2, cy + 18);
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 22px Consolas, monospace';
            ctx.fillText(`${clip.player} · SAMPLE CLIP ${index + 1}`, 20, 50);
            ctx.font = '16px Consolas, monospace';
            ctx.fillText(`t=${t.toFixed(2)}s  recoil ${kick.toFixed(1)}°`, 20, 78);
            if (t < seconds) requestAnimationFrame(frame);
            else resolve();
          };
          requestAnimationFrame(frame);
        });
        rec.stop();
        await done;
        const buf = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
        let bin = '';
        for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode(...buf.subarray(k, k + 0x8000));
        return btoa(bin);
      },
      { clip: spec, index: i, seconds: SECONDS },
    );
    const name = `clip-${String(i + 1).padStart(2, '0')}`;
    writeFileSync(path.join(outDir, `${name}.webm`), Buffer.from(base64, 'base64'));
    writeFileSync(
      path.join(outDir, `${name}.vtt`),
      `WEBVTT\n\n00:00:00.000 --> 00:00:0${SECONDS}.000\n[No audio] Synthetic handcam POV sample for ${spec.player === 'HIMASS' ? 'Himass' : 'TanVuu'}: crosshair and vertical recoil trace (~${spec.recoil}°).\n`,
    );
    console.log(`${name}.webm ${Math.round(Buffer.byteLength(base64, 'base64') / 1024)} KB`);
  }
} finally {
  await browser.close();
}
