// Draws the "Roof for two" app icon and writes every size the app needs.
// Run: node scripts/make-icons.mjs
//
// The artwork is a few simple shapes (a roof line and two people), drawn on a 1024 grid.
// Each pixel is sampled 4×4 times for smooth edges. Brand colours come from src/theme.

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Jimp = require('jimp-compact');

const NAVY = [0x14, 0x29, 0x4b];
const TERRACOTTA = [0xb8, 0x4a, 0x31];
const CREAM = [0xf6, 0xf1, 0xe9];
const PEACH = [0xf0, 0xb9, 0xa6];
const WHITE = [0xff, 0xff, 0xff];

// Shapes on a 1024×1024 grid. `inside(x, y)` says whether a point is covered.
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const roof = (x, y) =>
  Math.min(distToSegment(x, y, 300, 520, 512, 304), distToSegment(x, y, 512, 304, 724, 520)) <= 38;
const head = (cx) => (x, y) => Math.hypot(x - cx, y - 562) <= 60;
const shoulders = (cx) => (x, y) => y <= 756 && Math.hypot(x - cx, y - 756) <= 100;

function artwork(mono) {
  return [
    { inside: roof, color: mono ? WHITE : TERRACOTTA },
    { inside: shoulders(442), color: mono ? WHITE : CREAM },
    { inside: head(442), color: mono ? WHITE : CREAM },
    { inside: shoulders(582), color: mono ? WHITE : PEACH },
    { inside: head(582), color: mono ? WHITE : PEACH },
  ];
}

/**
 * size: output pixels. scale: how much of the canvas the 1024 artwork fills (1 = as drawn).
 * background: RGB or null for transparent. plain: background only, no artwork.
 */
async function render(file, { size, scale = 1, background = NAVY, mono = false, plain = false }) {
  const img = new Jimp(size, size, 0x00000000);
  const data = img.bitmap.data;
  const shapes = plain ? [] : artwork(mono);
  const N = 4;
  const unit = 1024 / size / scale;
  const offset = 512 - 512 / scale;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const x = offset + (px + (sx + 0.5) / N) * unit;
          const y = offset + (py + (sy + 0.5) / N) * unit;
          let c = background;
          for (const s of shapes) if (s.inside(x, y)) c = s.color;
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a += 1;
          }
        }
      }
      const i = (py * size + px) * 4;
      const n = N * N;
      data[i] = a ? Math.round(r / a) : 0;
      data[i + 1] = a ? Math.round(g / a) : 0;
      data[i + 2] = a ? Math.round(b / a) : 0;
      data[i + 3] = Math.round((a / n) * 255);
    }
  }
  await img.writeAsync(file);
  console.log('wrote', file);
}

const dir = new URL('../assets/images/', import.meta.url).pathname;

// iPhone / store icon: full-bleed navy square (iOS rounds the corners itself).
await render(dir + 'icon.png', { size: 1024, scale: 1.1 });
// iPhone (iOS 26+ layered icon, assets/expo.icon): artwork layer only; the navy fill is set in icon.json.
await render(new URL('../assets/expo.icon/Assets/', import.meta.url).pathname + 'roof-for-two.png', {
  size: 1024,
  scale: 1.1,
  background: null,
});
// Android adaptive icon: art kept inside the centre safe zone, separate background and monochrome layers.
await render(dir + 'android-icon-foreground.png', { size: 512, scale: 0.62, background: null });
await render(dir + 'android-icon-monochrome.png', { size: 512, scale: 0.62, background: null, mono: true });
await render(dir + 'android-icon-background.png', { size: 512, plain: true });
// Opening screen: art only, the navy background comes from the splash settings.
await render(dir + 'splash-icon.png', { size: 1024, scale: 1, background: null });
// Browser tab icon.
await render(dir + 'favicon.png', { size: 48, scale: 1.25 });
