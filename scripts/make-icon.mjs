/**
 * Renders the pixel shield into desktop/build/icon.png (1024x1024 RGBA).
 * electron-builder converts it to .ico/.icns per platform.
 *
 * Run: node scripts/make-icon.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SIZE = 1024;
const PAPER = [247, 247, 245, 255];
const INK = [10, 10, 10, 255];
const GRAY = [138, 138, 138, 255];

const pixels = Buffer.alloc(SIZE * SIZE * 4);
for (let i = 0; i < SIZE * SIZE; i++) pixels.set(PAPER, i * 4);

const COLS = 20;
const ROWS = 22;
const CELL = 32;
const offsetX = Math.round((SIZE - COLS * CELL) / 2);
const offsetY = Math.round((SIZE - ROWS * CELL) / 2);

function fillCell(x, y, color) {
  const x0 = offsetX + x * CELL;
  const y0 = offsetY + y * CELL;
  for (let yy = y0; yy < y0 + CELL; yy++) {
    for (let xx = x0; xx < x0 + CELL; xx++) {
      const i = (yy * SIZE + xx) * 4;
      pixels[i] = color[0];
      pixels[i + 1] = color[1];
      pixels[i + 2] = color[2];
      pixels[i + 3] = color[3];
    }
  }
}

const halfWidth = (y) => {
  if (y <= 1) return 3;
  if (y === 2) return 5;
  if (y === 3) return 6;
  if (y <= 11) return 7;
  if (y <= 13) return 6;
  if (y <= 15) return 5;
  if (y === 16) return 4;
  if (y <= 18) return 3;
  if (y <= 20) return 2;
  return 1;
};
const inShield = (x, y) => {
  if (y < 0 || y >= ROWS) return false;
  const half = halfWidth(y);
  return x >= COLS / 2 - half && x < COLS / 2 + half;
};
const keyhole = (x, y) => {
  if (y === 6 || y === 10) return x === 9 || x === 10;
  if (y >= 7 && y <= 9) return x >= 8 && x <= 11;
  if (y === 11 || y === 12) return x === 9 || x === 10;
  if (y === 13) return x >= 8 && x <= 11;
  return false;
};

for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    if (!inShield(x, y)) continue;
    const edge = !inShield(x - 1, y) || !inShield(x + 1, y) ||
      !inShield(x, y - 1) || !inShield(x, y + 1) || halfWidth(y) <= 2;
    const inner = inShield(x - 2, y) && inShield(x + 2, y) &&
      inShield(x, y - 2) && inShield(x, y + 2);
    fillCell(x, y, keyhole(x, y) || edge ? INK : inner ? GRAY : INK);
  }
}

/* ------------------------------------------------------------------- PNG */

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = -1;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const stride = SIZE * 4 + 1;
const raw = Buffer.alloc(stride * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * stride] = 0; // filter: none
  pixels.copy(raw, y * stride + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync(join(root, "desktop", "build"), { recursive: true });
writeFileSync(join(root, "desktop", "build", "icon.png"), png);
console.log(`brand: wrote desktop/build/icon.png (${SIZE}x${SIZE}, ${png.length} bytes)`);
