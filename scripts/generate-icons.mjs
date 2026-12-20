// Generates the PNG app icons in public/icons (run: npm run icons).
// Stopwatch drawn with signed distances, antialiased by supersampling; no dependency.

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BACKGROUND = [11, 11, 12];
const ACCENT = [255, 122, 26];
const WHITE = [244, 244, 245];
const SAMPLES = 4;

const OUTPUTS = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  // Maskable: the drawing stays inside the central safe zone (80 %).
  { file: 'icon-512-maskable.png', size: 512, scale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
];

// Shapes in a unit square centered on (0, 0), y pointing down. Later shapes are drawn on top.
function shapes(scale) {
  const s = (v) => v * scale;
  const cy = s(0.05);
  return [
    { color: ACCENT, inside: (x, y) => Math.abs(Math.hypot(x, y - cy) - s(0.3)) < s(0.045) }, // ring
    { color: ACCENT, inside: (x, y) => Math.abs(x) < s(0.055) && y > s(-0.36) && y < s(-0.27) }, // stem
    { color: ACCENT, inside: (x, y) => Math.abs(x) < s(0.11) && y > s(-0.42) && y < s(-0.35) }, // button
    { color: WHITE, inside: (x, y) => segmentDistance(x, y - cy, 0, 0, s(0.14), s(-0.14)) < s(0.035) }, // hand
    { color: WHITE, inside: (x, y) => Math.hypot(x, y - cy) < s(0.055) }, // center
  ];
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function render(size, scale) {
  const list = shapes(scale);
  const pixels = Buffer.alloc(size * size * 3);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = (px + (sx + 0.5) / SAMPLES) / size - 0.5;
          const y = (py + (sy + 0.5) / SAMPLES) / size - 0.5;
          let color = BACKGROUND;
          for (const shape of list) if (shape.inside(x, y)) color = shape.color;
          for (let c = 0; c < 3; c++) sum[c] += color[c];
        }
      }
      const offset = (py * size + px) * 3;
      for (let c = 0; c < 3; c++) pixels[offset + c] = Math.round(sum[c] / (SAMPLES * SAMPLES));
    }
  }
  return encodePng(size, pixels);
}

function encodePng(size, rgb) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolor RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const directory = new URL('../public/icons/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const { file, size, scale } of OUTPUTS) {
  writeFileSync(new URL(file, directory), render(size, scale));
  console.log(`public/icons/${file}`);
}
