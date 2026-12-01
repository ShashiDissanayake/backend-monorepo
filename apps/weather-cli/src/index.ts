import { getCityWeather } from "./api.js";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const cities = args.filter((a) => !a.startsWith("--"));

if (cities.length === 0) {
  console.error("Usage: weather <city> [city...] [--json]");
  process.exit(1);
}

const start = performance.now();

// Topic 3: fetch all cities in parallel. If one fails, the others still show
const results = await Promise.allSettled(cities.map(getCityWeather));

const rows = results.map((r, i) =>
  r.status === "fulfilled"
    ? { status: "✅", ...r.value }
    : { status: "❌", city: cities[i], error: r.reason instanceof Error ? r.reason.message : String(r.reason) }
);

if (asJson) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  console.table(rows);
}

console.log(`Done in ${(performance.now() - start).toFixed(0)} ms`);