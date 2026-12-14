import test from "node:test";
import assert from "node:assert/strict";
import {
  COUNTRIES,
  findCountry,
  searchCountries,
  regions,
  gatewaysForCountry,
  countriesWithGateways,
  resolveGateway,
} from "../src/index.js";

test("catalog covers every ISO country with unique alpha-2 codes", () => {
  assert.ok(COUNTRIES.length >= 240, `expected 240+ countries, got ${COUNTRIES.length}`);
  assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, COUNTRIES.length);
  for (const country of COUNTRIES) {
    assert.match(country.code, /^[A-Z]{2}$/);
    assert.match(country.code3, /^[A-Z]{3}$/);
    assert.ok(country.name.length > 0);
    assert.ok(country.flag.length > 0);
  }
});

test("findCountry accepts alpha-2 and alpha-3, case insensitively", () => {
  assert.equal(findCountry("de")?.name, "Germany");
  assert.equal(findCountry("DEU")?.code, "DE");
  assert.equal(findCountry("  jp ")?.code, "JP");
  assert.equal(findCountry("ZZ"), undefined);
});

test("searchCountries matches names, capitals, codes and regions", () => {
  assert.ok(searchCountries("germany").some((c) => c.code === "DE"));
  assert.ok(searchCountries("berlin").some((c) => c.code === "DE"));
  assert.ok(searchCountries("jp").some((c) => c.code === "JP"));
  const europe = searchCountries("", { region: "Europe" });
  assert.ok(europe.length > 30);
  assert.ok(europe.every((c) => c.region === "Europe"));
  assert.equal(searchCountries("", { limit: 5 }).length, 5);
  assert.deepEqual(searchCountries("definitely-not-a-country"), []);
});

test("regions are unique and alphabetical", () => {
  const list = regions();
  assert.deepEqual(list, [...new Set(list)]);
  assert.deepEqual(list, [...list].sort((a, b) => a.localeCompare(b, "en")));
  assert.ok(list.includes("Europe"));
});

test("gateways resolve per country and demo mode never dials", () => {
  assert.equal(gatewaysForCountry("us").length, 1);
  assert.ok(countriesWithGateways().has("US"));
  assert.equal(resolveGateway("US")?.status, "configured");
  assert.equal(resolveGateway("AD")?.status, "demo");
  assert.equal(resolveGateway("AD")?.host, "demo.invalid");
  assert.equal(resolveGateway("AD", { mode: "live" }), null);
  assert.equal(resolveGateway("ZZ"), null);
});
