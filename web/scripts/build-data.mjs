// Reads every frozen forecast under ../forecasts and writes web/public/data/*.json.
//   npm run data         write the files
//   npm run data:check   fail if the committed files differ from what the forecasts would produce
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { toForecast, toIndex } from "./convert.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const forecastsDir = resolve(here, "../../forecasts");
const outDir = resolve(here, "../public/data");
const check = process.argv.includes("--check");

const dirs = (p) => readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort();

const forecasts = [];
for (const state of dirs(forecastsDir)) {
  const dates = dirs(join(forecastsDir, state));
  if (dates.length === 0) continue;
  const latest = dates[dates.length - 1]; // folders are ISO dates, so the last one is the newest
  const folder = join(forecastsDir, state, latest);
  const csv = readFileSync(join(folder, "forecast.csv"), "utf8");
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
  forecasts.push(toForecast(state, csv, manifest));
}
if (forecasts.length === 0) throw new Error(`No forecasts found under ${forecastsDir}`);

const files = new Map(forecasts.map((f) => [`${f.state}.json`, f]));
files.set("index.json", toIndex(forecasts));

mkdirSync(outDir, { recursive: true });
let stale = 0;
for (const [name, data] of files) {
  const text = JSON.stringify(data, null, 2) + "\n";
  const path = join(outDir, name);
  if (check) {
    if (!existsSync(path) || readFileSync(path, "utf8") !== text) { console.error(`out of date: public/data/${name}`); stale++; }
  } else {
    writeFileSync(path, text);
    console.log(`wrote public/data/${name}`);
  }
}
if (check) {
  if (stale) { console.error("Run `npm run data` and commit the result."); process.exit(1); }
  console.log("public/data matches the frozen forecasts.");
}
