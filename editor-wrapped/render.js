#!/usr/bin/env node
// Renders scenes.json to an MP4.
//   node render.js                     -> out/editor-wrapped.mp4
//   node render.js --out my.mp4        -> custom output path
//   node render.js --still 8           -> PNG of the frame at 8s (quick preview)
// Clips listed in scenes.json (clips/hook.mp4, clips/card1.mp4, ...) are used when the file
// exists; otherwise a "YOUR FACECAM" placeholder is drawn in its place.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const DIR = __dirname;
const args = process.argv.slice(2);
const arg = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const cfgPath = path.resolve(arg('--config', path.join(DIR, 'scenes.json')));
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const base = path.dirname(cfgPath);
const still = arg('--still');
const out = path.resolve(arg('--out', path.join(DIR, 'out', still ? `still_${still}s.png` : 'editor-wrapped.mp4')));
fs.mkdirSync(path.dirname(out), { recursive: true });

const clipPath = s => (s.clip ? path.resolve(base, s.clip) : null);
const clipFlags = cfg.scenes.map(s => !!(clipPath(s) && fs.existsSync(clipPath(s))));

const FONTS = { 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: cfg.width, height: cfg.height } });
  await page.goto('file://' + path.join(DIR, 'wrapped.html'));
  const fonts = {};
  for (const [w, n] of Object.entries(FONTS)) fonts[w] = fs.readFileSync(path.join(DIR, 'fonts', `InterDisplay-${n}.otf`)).toString('base64');
  await page.evaluate(f => window.loadFonts(f), fonts);
  const total = await page.evaluate(([c, f]) => window.setup(c, f), [cfg, clipFlags]);

  if (still !== undefined) {
    const data = await page.evaluate(t => window.frameData(t), parseFloat(still));
    fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
    await browser.close();
    console.log('wrote', out); return;
  }

  // ---- ffmpeg: clips underneath, rendered graphics (with transparent face boxes) on top ----
  const W = cfg.width, H = cfg.height, fps = cfg.fps, fb = cfg.facebox;
  const ff = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-'];
  const filters = [`color=c=black:s=${W}x${H}:r=${fps}:d=${total.toFixed(3)}[b0]`];
  let start = 0, input = 1, layer = 0;
  cfg.scenes.forEach((s, i) => {
    if (clipFlags[i]) {
      ff.push('-stream_loop', '-1', '-ss', String(s.clipStart || 0), '-i', clipPath(s));
      const full = s.type === 'hook';
      const w = full ? W : fb.size, h = full ? H : fb.size, x = full ? 0 : fb.x, y = full ? 0 : fb.y;
      filters.push(`[${input}:v]trim=duration=${s.duration},setpts=PTS-STARTPTS,fps=${fps},` +
        `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,setpts=PTS+${start.toFixed(3)}/TB[c${i}]`);
      filters.push(`[b${layer}][c${i}]overlay=${x}:${y}:eof_action=pass:enable='between(t,${start.toFixed(3)},${(start + s.duration).toFixed(3)})'[b${layer + 1}]`);
      layer++; input++;
    }
    start += s.duration;
  });
  filters.push(`[b${layer}][0:v]overlay=0:0:format=auto,format=yuv420p[v]`);
  const maps = ['-map', '[v]'];
  if (cfg.audio && fs.existsSync(path.resolve(base, cfg.audio))) {
    ff.push('-i', path.resolve(base, cfg.audio));
    maps.push('-map', `${input}:a`, '-c:a', 'aac', '-b:a', '192k');
  }
  ff.push('-filter_complex', filters.join(';'), ...maps, '-t', total.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(fps), '-movflags', '+faststart', out);

  const proc = spawn('ffmpeg', ff, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => proc.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))));
  const frames = Math.round(total * fps);
  for (let f = 0; f < frames; f++) {
    const data = await page.evaluate(t => window.frameData(t), f / fps);
    if (!proc.stdin.write(Buffer.from(data.split(',')[1], 'base64'))) await new Promise(r => proc.stdin.once('drain', r));
    if (f % (fps * 5) === 0) process.stdout.write(`\rframe ${f}/${frames}`);
  }
  proc.stdin.end();
  await done;
  await browser.close();
  console.log(`\nwrote ${out} (${total.toFixed(2)}s, clips used: ${clipFlags.filter(Boolean).length}/${cfg.scenes.length})`);
})().catch(e => { console.error(e); process.exit(1); });
