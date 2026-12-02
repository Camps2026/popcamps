// Makes the placeholder camp photos the tests use (plain colors and simple shapes; no real photos, no people).
// Run: node tests-site/make-photos.mjs (makes only the files that are missing). Each photo comes in the three sizes the site uses:
// -thumb (160 px square, the middle of the photo, for cards), -card (800 wide, the camp page row), -full (1600 wide, the viewer).
import fs from 'node:fs';
import path from 'node:path';
import { startSite } from './harness.mjs';
const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(HERE, 'photos');
const PHOTOS = [
  ['camp-36/sun', '#7FB3D5', '#F4D03F', 'sun', 16 / 9], ['camp-36/hill', '#A9DFBF', '#1E8449', 'hill', 16 / 9],
  ['camp-36/tall', '#F5CBA7', '#AF601A', 'tower', 3 / 4], ['camp-36/pending', '#D7BDE2', '#6C3483', 'sun', 16 / 9],
  ['camp-36/rejected', '#F5B7B1', '#922B21', 'hill', 16 / 9], ['camp-8/lake', '#AED6F1', '#2471A3', 'wave', 4 / 3],
];
const site = await startSite(), p = await site.newPage({});
await p.go(`${p.origin}/blank`);
for (const [name, bg, fg, shape, ratio] of PHOTOS) for (const [size, w] of [['thumb', 160], ['card', 800], ['full', 1600]]) {
  const file = path.join(OUT, `${name}-${size}.webp`); if (fs.existsSync(file)) continue;
  // -thumb: the photo drawn so its shorter side is 160 px, then the middle 160 x 160 kept ("center" crop)
  const sq = size === 'thumb', W = sq ? Math.round(160 * Math.max(ratio, 1)) : w, H = sq ? Math.round(160 / Math.min(ratio, 1)) : Math.round(w / ratio);
  const url = await p.ev((bg, fg, shape, w, h, sq) => {
    const c = document.createElement('canvas'); c.width = sq ? 160 : w; c.height = sq ? 160 : h; const g = c.getContext('2d');
    if (sq) g.translate(-(w - 160) / 2, -(h - 160) / 2);
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.beginPath();
    if (shape === 'sun') g.arc(w * 0.7, h * 0.4, h * 0.22, 0, 7);
    if (shape === 'hill') g.ellipse(w * 0.45, h * 1.05, w * 0.6, h * 0.55, 0, 0, 7);
    if (shape === 'tower') { g.rect(w * 0.38, h * 0.2, w * 0.24, h * 0.8); }
    if (shape === 'wave') { g.moveTo(0, h * 0.6); for (let x = 0; x <= w; x += 10) g.lineTo(x, h * 0.6 + Math.sin(x / w * 12) * h * 0.06); g.lineTo(w, h); g.lineTo(0, h); }
    g.fill(); return c.toDataURL('image/webp', 0.6);
  }, bg, fg, shape, W, H, sq);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}
await p.finish(); await site.close();
