# MYRamalan web app

A small static site that shows the **frozen forecasts** (Selangor, Melaka, Perak) from `forecasts/`: a state selector, a seat table
(sortable, searchable) and a chart of forecast seats by side next to the "same result as last time" rule.
It is a second front end for the same project. The Python code, the models and the Streamlit app are not touched.

Live site: https://hazimxm04.github.io/MYRamalan/

## Run it

Needs Node 20 or newer.

```bash
cd web
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run data` | Rebuild `public/data/*.json` from `../forecasts/` |
| `npm run data:check` | Fail if the committed JSON no longer matches the forecasts (used in CI) |
| `npm test` | Unit tests (CSV conversion, sorting, filtering, parsing) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Type check, then build to `dist/` |

## Where the data comes from

```
forecasts/<state>/<date>/forecast.csv + manifest.json
        |  npm run data   (scripts/convert.mjs: checks every value, fails on bad data)
        v
web/public/data/<state>.json + index.json   (committed, read by the browser)
```

- The newest dated folder for each state is used, so a new frozen forecast shows up after `npm run data`.
- A seat is labelled **Harapan** when `predicted_opposition` is 1 and **BN / PN** when it is 0, because the model counts BN and PN
  together. The CSV's own `prediction` text ("BN" / "non-BN") is not used.
- The CSV's `confidence` column is not shown. Every seat reads LOW (see `docs/` on confidence), so it carries no information.
- "Fallback seat" is the `is_ood` flag: the model had not seen seats like it, so its number is mostly the seat's own history.

## Optional: read from the API

By default the app reads the committed files in `public/data/`. If `VITE_API_URL` is set when the site is built, it asks the
FastAPI backend first (`GET /forecasts` and `GET /forecasts/{state}`) and **falls back to the static files** if the API is
down, takes longer than 6 seconds (a free host asleep), or sends data that fails the checks. The footer of each forecast
says which source was used.

```bash
# terminal 1, from the repository root
uvicorn backend.app.main:app --port 8000
# terminal 2
cd web && cp .env.example .env.local && npm run dev
```

On GitHub Pages: add a repository **variable** called `API_URL` (Settings > Secrets and variables > Actions > Variables).
`tests/test_forecasts_api.py` checks that the API and `public/data/*.json` give identical numbers, so the two sources cannot
drift apart. The API only reads the frozen forecasts; it never changes them.

## Deploy (GitHub Pages)

`.github/workflows/web.yml` tests and builds on every pull request that touches `web/` or `forecasts/`, and deploys when the
change reaches `main`. One-time setup: in the repository go to **Settings > Pages > Build and deployment > Source** and choose
**GitHub Actions**. The site is built with a relative base path, so the same files also work on Vercel or any static host.

## Structure

```
web/
  scripts/        convert.mjs (pure functions + tests), build-data.mjs (reads forecasts/)
  public/data/    generated JSON
  src/
    App.tsx           page, state selector, loading and error states
    SeatTable.tsx     sortable, searchable table
    SeatsChart.tsx    SVG bar chart (no chart library)
    useForecast.ts    React hook: loading, error and retry states
    source.ts         API first, static files as the fallback (unit tested)
    lib.ts            summary, sort, filter, parsing (unit tested)
```

## Known limits

- Shows only the three frozen forecasts. Johor and Negeri Sembilan (already scored against real results) are not included yet.
- No seat map yet. `data/processed/map_data.geojson` exists and is the natural next step.
- The analyst agent is not in this app: it needs a server to keep the Groq key secret.
- As it is still under development Phase 1, we will expand features in this web soon.
