// Turns a frozen forecast (forecast.csv + manifest.json) into the JSON the web app reads.
// Pure functions, no file access, so they can be tested.

const LABELS = { selangor: "Selangor", melaka: "Melaka", perak: "Perak" };

export function stateLabel(id) {
  return LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, " ");
}

/** Parses CSV text (quotes, CRLF and a BOM are handled) into an array of {column: value} objects. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); if (row.some((c) => c !== "")) rows.push(row); }
  if (rows.length === 0) return [];
  const [header, ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((h, i) => [h.trim(), cells[i] ?? ""])));
}

function flag(value, column, seat) {
  const v = String(value).trim().toLowerCase();
  if (v === "1" || v === "true") return true;
  if (v === "0" || v === "false") return false;
  throw new Error(`${seat}: unexpected value "${value}" in column ${column}`);
}

/** One CSV row -> one seat. Throws if a value is missing or out of range. */
export function toSeat(r) {
  const id = (r.seat_no ?? "").trim();
  if (!id) throw new Error("A row has no seat_no");
  const probability = Number(r.probability);
  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new Error(`${id}: probability "${r.probability}" is not between 0 and 1`);
  }
  const fullName = (r.seat_name ?? "").trim();
  const name = fullName.startsWith(id) ? fullName.slice(id.length).trim() : fullName;
  return {
    id,
    name,
    probability: Math.round(probability * 10000) / 10000,
    // predicted_opposition = 1 means Harapan; 0 means BN and PN. The CSV's own "prediction"
    // text ("BN" / "non-BN") is not used because it hides that BN and PN are counted together.
    harapan: flag(r.predicted_opposition, "predicted_opposition", id),
    fallback: flag(r.is_ood, "is_ood", id),
    model: (r.model_used ?? "").trim(),
    sameAsLast: flag(r.baseline_same_as_last, "baseline_same_as_last", id),
  };
}

export function toForecast(stateId, csvText, manifest) {
  const seats = parseCsv(csvText).map(toSeat);
  const ids = new Set(seats.map((s) => s.id));
  if (ids.size !== seats.length) throw new Error(`${stateId}: duplicate seat numbers`);
  if (manifest.n_seats !== undefined && manifest.n_seats !== seats.length) {
    throw new Error(`${stateId}: manifest says ${manifest.n_seats} seats but the CSV has ${seats.length}`);
  }
  return {
    state: stateId,
    label: stateLabel(stateId),
    frozenAtUtc: manifest.frozen_at_utc,
    electionAfter: manifest.forecasting_election_after,
    cutoff: manifest.cutoff,
    target: manifest.target,
    csvSha256: manifest.forecast_csv_sha256,
    seats,
  };
}

export function toIndex(forecasts) {
  return {
    states: forecasts
      .map((f) => ({ id: f.state, label: f.label, seats: f.seats.length, frozenAtUtc: f.frozenAtUtc }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  };
}
