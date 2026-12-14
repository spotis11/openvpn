import { COUNTRIES } from "./countries.js";
import { EXAMPLE_GATEWAYS } from "./gateways.js";

/** @returns {import("./countries.js").Country[]} */
export function allCountries() {
  return COUNTRIES;
}

/**
 * @param {string} code ISO alpha-2, case insensitive.
 * @returns {import("./countries.js").Country | undefined}
 */
export function findCountry(code) {
  const wanted = String(code ?? "").trim().toUpperCase();
  return COUNTRIES.find((c) => c.code === wanted || c.code3 === wanted);
}

/**
 * Free-text search across name, ISO codes, capital and region.
 * @param {string} query
 * @param {{ region?: string, limit?: number }} [options]
 * @returns {import("./countries.js").Country[]}
 */
export function searchCountries(query, { region, limit } = {}) {
  const q = String(query ?? "").trim().toLowerCase();
  let results = COUNTRIES.filter((c) => {
    if (region && c.region !== region) return false;
    if (!q) return true;
    return [c.name, c.code, c.code3, c.capital, c.region, c.subregion]
      .some((field) => field.toLowerCase().includes(q));
  });
  results = results.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return typeof limit === "number" ? results.slice(0, limit) : results;
}

/** @returns {string[]} unique region names, alphabetical. */
export function regions() {
  return [...new Set(COUNTRIES.map((c) => c.region).filter(Boolean))].sort();
}

/**
 * @param {string} code
 * @param {import("./gateways.js").Gateway[]} [gateways]
 * @returns {import("./gateways.js").Gateway[]}
 */
export function gatewaysForCountry(code, gateways = EXAMPLE_GATEWAYS) {
  const wanted = String(code ?? "").trim().toUpperCase();
  return gateways.filter((g) => g.country.toUpperCase() === wanted);
}

/**
 * @param {import("./gateways.js").Gateway[]} [gateways]
 * @returns {Set<string>} country codes that have at least one gateway.
 */
export function countriesWithGateways(gateways = EXAMPLE_GATEWAYS) {
  return new Set(gateways.map((g) => g.country.toUpperCase()));
}

/**
 * Picks the gateway a connection would use.
 *
 * In "demo" mode every country resolves: when no gateway is configured the
 * returned entry is explicitly marked `status: "demo"` and must never be
 * dialed. In "live" mode only configured gateways resolve.
 *
 * @param {string} countryCode
 * @param {{ gateways?: import("./gateways.js").Gateway[], mode?: "demo" | "live" }} [options]
 * @returns {(import("./gateways.js").Gateway & { status: "configured" | "demo" }) | null}
 */
export function resolveGateway(countryCode, { gateways = EXAMPLE_GATEWAYS, mode = "demo" } = {}) {
  const country = findCountry(countryCode);
  if (!country) return null;
  const gateway = gatewaysForCountry(country.code, gateways)[0];
  if (gateway) return { ...gateway, status: "configured" };
  if (mode === "demo") {
    return {
      country: country.code,
      city: `demo · ${country.name}`,
      host: "demo.invalid",
      port: 0,
      protocol: "wireguard",
      publicKey: "",
      status: "demo",
    };
  }
  return null;
}
