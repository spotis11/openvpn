/**
 * Generates the openvpn pixel identity.
 * Everything is drawn on a character grid so the brand stays reproducible
 * and reviewable as text.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = join(root, "brand");
mkdirSync(brand, { recursive: true });

const COLORS = {
  paper: "#F7F7F5",
  ink: "#0A0A0A",
  gray: "#8A8A8A",
  line: "#D4D4D0",
};

const PX = 8;

/* ------------------------------------------------------------------ shield */

const W = 20;
const H = 22;

const shieldHalfWidth = (y) => {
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
  const half = shieldHalfWidth(y);
  return x >= W / 2 - half && x < W / 2 + half;
};

// keyhole: round head, straight stem, stepped base
const keyhole = new Set();
for (let y = 6; y <= 13; y++) {
  const xs =
    y === 6 || y === 10 ? [9, 10] :
    y >= 7 && y <= 9 ? [8, 9, 10, 11] :
    y >= 11 && y <= 12 ? [9, 10] :
    [8, 9, 10, 11];
  xs.forEach((x) => keyhole.add(`${x},${y}`));
}

let shield = "";
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (!inShield(x, y)) continue;
    const edge = !inShield(x - 1, y) || !inShield(x + 1, y) ||
      !inShield(x, y - 1) || !inShield(x, y + 1) || shieldHalfWidth(y) <= 2;
    const key = keyhole.has(`${x},${y}`);
    const inner = inShield(x - 2, y) && inShield(x + 2, y) &&
      inShield(x, y - 2) && inShield(x, y + 2);
    const fill = key ? COLORS.ink : edge ? COLORS.ink : inner ? COLORS.gray : COLORS.ink;
    shield += `<rect x="${x * PX}" y="${y * PX}" width="${PX}" height="${PX}" fill="${fill}"/>`;
  }
}

const shieldSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * PX} ${H * PX}" width="${W * PX}" height="${H * PX}" shape-rendering="crispEdges" role="img" aria-label="openvpn shield">
<rect width="100%" height="100%" fill="${COLORS.paper}"/>
${shield}
</svg>
`;

/* ---------------------------------------------------------------- wordmark */

const GLYPHS = {
  o: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  p: ["####.", "#...#", "#...#", "#...#", "####.", "#....", "#...."],
  e: [".###.", "#...#", "#....", "####.", "#....", "#...#", ".###."],
  n: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  v: ["#...#", "#...#", "#...#", "#...#", ".#.#.", ".#.#.", "..#.."],
};

const SCALE = 10;
const GAP = 1;
const word = "openvpn";
let cursor = 0;
let wordmark = "";
for (const letter of word) {
  const rows = GLYPHS[letter];
  const fill = "open".includes(letter) && cursor < 4 * (5 + GAP) ? COLORS.gray : COLORS.ink;
  rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === "#") {
        wordmark += `<rect x="${(cursor + x) * SCALE}" y="${y * SCALE}" width="${SCALE}" height="${SCALE}" fill="${fill}"/>`;
      }
    });
  });
  cursor += 5 + GAP;
}
const wordWidth = (cursor - GAP) * SCALE;

const wordmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wordWidth} ${7 * SCALE}" width="${wordWidth}" height="${7 * SCALE}" shape-rendering="crispEdges" role="img" aria-label="openvpn">
<rect width="100%" height="100%" fill="${COLORS.paper}"/>
${wordmark}
</svg>
`;

/* ----------------------------------------------------------------- lockup */

const lockupSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 220" width="580" height="220" shape-rendering="crispEdges" role="img" aria-label="openvpn">
<rect width="100%" height="100%" fill="${COLORS.paper}"/>
<g transform="translate(24 22) scale(0.9)">
${shield}
</g>
<g transform="translate(170 95) scale(0.9)">
${wordmark}
</g>
</svg>
`;

const tokens = {
  name: "openvpn",
  tagline: "privacy, in grayscale.",
  color: COLORS,
  typography: {
    display: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace",
    body: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace",
    scale: [12, 14, 16, 20, 28, 40],
    transform: "lowercase",
    letterSpacing: "0.02em",
  },
  space: [2, 4, 8, 12, 16, 24, 32, 48, 64],
  radius: { none: 0, pill: 999 },
  border: { width: 1, style: "solid" },
  motion: { fast: "120ms", base: "180ms", slow: "320ms", easing: "cubic-bezier(0.2, 0, 0, 1)" },
};

writeFileSync(join(brand, "shield-keyhole.svg"), shieldSvg);
writeFileSync(join(brand, "openvpn-wordmark.svg"), wordmarkSvg);
writeFileSync(join(brand, "lockup.svg"), lockupSvg);
writeFileSync(join(brand, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
console.log("brand: wrote shield-keyhole.svg, openvpn-wordmark.svg, lockup.svg, tokens.json");
