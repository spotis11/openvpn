/**
 * Fetches every country/territory with an ISO 3166-1 alpha-2 code and
 * normalizes it into data/countries.json.
 *
 * Source: https://github.com/datasets/country-codes (public domain)
 * The REST Countries API moved to a keyed v5 endpoint, so the catalog is
 * built from the ISO 3166 dataset instead.
 *
 * Run: node scripts/fetch-countries.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "data", "countries.json");
const SOURCE = "https://raw.githubusercontent.com/datasets/country-codes/master/data/country-codes.csv";

/** RFC 4180 parser: quoted fields, escaped quotes, embedded commas/newlines. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (ch !== "\r") field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const flagFor = (code) =>
  code.toUpperCase().replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));

const response = await fetch(SOURCE, {
  headers: { "user-agent": "openvpn-catalog-builder/0.1 (+https://github.com/spotis11/openvpn)" },
});
if (!response.ok) throw new Error(`country-codes responded ${response.status}`);

const [header, ...rows] = parseCsv(await response.text());
const col = Object.fromEntries(header.map((name, i) => [name, i]));

const seen = new Set();
const countries = rows
  .map((r) => {
    const code = (r[col["ISO3166-1-Alpha-2"]] ?? "").trim().toUpperCase();
    const code3 = (r[col["ISO3166-1-Alpha-3"]] ?? "").trim().toUpperCase();
    const name = (r[col["CLDR display name"]] || r[col["UNTERM English Short"]] || "").trim();
    const region = (r[col["Region Name"]] ?? "").trim();
    const subregion = (r[col["Sub-region Name"]] ?? "").trim();
    const capital = (r[col["Capital"]] ?? "").trim();
    return { code, code3, name, flag: flagFor(code), region, subregion, capital };
  })
  .filter((c) => /^[A-Z]{2}$/.test(c.code) && /^[A-Z]{3}$/.test(c.code3) && c.name && !seen.has(c.code) && seen.add(c.code))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(countries, null, 2) + "\n");
console.log(`countries: wrote ${countries.length} entries to data/countries.json`);
