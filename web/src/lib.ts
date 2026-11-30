import type { Forecast, ForecastIndex, Seat } from "./types";

export type SortKey = "id" | "name" | "side" | "probability" | "fallback";
export type SortDir = "asc" | "desc";
export type SideFilter = "all" | "harapan" | "bnpn";

export interface Summary { total: number; harapan: number; bnpn: number; fallback: number; sameAsLastHarapan: number }

export function summarise(seats: Seat[]): Summary {
  const harapan = seats.filter((s) => s.harapan).length;
  return {
    total: seats.length,
    harapan,
    bnpn: seats.length - harapan,
    fallback: seats.filter((s) => s.fallback).length,
    sameAsLastHarapan: seats.filter((s) => s.sameAsLast).length,
  };
}

export function filterSeats(seats: Seat[], query: string, side: SideFilter): Seat[] {
  const q = query.trim().toLowerCase();
  return seats.filter((s) => {
    if (side === "harapan" && !s.harapan) return false;
    if (side === "bnpn" && s.harapan) return false;
    return q === "" || s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
  });
}

// "N.02" must sort before "N.10", so compare the number inside the id, not the text.
const seatNumber = (id: string) => Number(id.replace(/\D+/g, "")) || 0;

export function sortSeats(seats: Seat[], key: SortKey, dir: SortDir): Seat[] {
  const sign = dir === "asc" ? 1 : -1;
  const cmp = (a: Seat, b: Seat): number => {
    switch (key) {
      case "id": return seatNumber(a.id) - seatNumber(b.id);
      case "name": return a.name.localeCompare(b.name);
      case "side": return Number(a.harapan) - Number(b.harapan);
      case "probability": return a.probability - b.probability;
      case "fallback": return Number(a.fallback) - Number(b.fallback);
    }
  };
  // seat number is the tie-breaker so equal values keep a stable, readable order
  return [...seats].sort((a, b) => sign * cmp(a, b) || seatNumber(a.id) - seatNumber(b.id));
}

export const formatPct = (p: number): string => `${Math.round(p * 100)}%`;

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// ---- reading and checking the JSON files ----

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function parseSeat(v: unknown, i: number): Seat {
  if (!isObj(v)) throw new Error(`seat ${i} is not an object`);
  const { id, name, probability, harapan, fallback, model, sameAsLast } = v;
  if (typeof id !== "string" || typeof name !== "string") throw new Error(`seat ${i} has no id or name`);
  if (typeof probability !== "number" || probability < 0 || probability > 1) throw new Error(`${id}: bad probability`);
  if (typeof harapan !== "boolean" || typeof fallback !== "boolean" || typeof sameAsLast !== "boolean") {
    throw new Error(`${id}: bad flag`);
  }
  return { id, name, probability, harapan, fallback, model: typeof model === "string" ? model : "", sameAsLast };
}

export function parseForecast(json: unknown): Forecast {
  if (!isObj(json) || !Array.isArray(json.seats)) throw new Error("the forecast file has no seat list");
  const { state, label, frozenAtUtc, electionAfter, cutoff, target, csvSha256 } = json;
  if (typeof state !== "string" || typeof label !== "string" || typeof frozenAtUtc !== "string") {
    throw new Error("the forecast file is missing its header");
  }
  return {
    state, label, frozenAtUtc,
    electionAfter: typeof electionAfter === "number" ? electionAfter : 0,
    cutoff: typeof cutoff === "number" ? cutoff : 0.5,
    target: typeof target === "string" ? target : "",
    csvSha256: typeof csvSha256 === "string" ? csvSha256 : "",
    seats: json.seats.map(parseSeat),
  };
}

export function parseIndex(json: unknown): ForecastIndex {
  if (!isObj(json) || !Array.isArray(json.states) || json.states.length === 0) throw new Error("the state list is empty");
  return {
    states: json.states.map((s, i) => {
      if (!isObj(s) || typeof s.id !== "string" || typeof s.label !== "string") throw new Error(`state ${i} is malformed`);
      return { id: s.id, label: s.label, seats: Number(s.seats) || 0, frozenAtUtc: String(s.frozenAtUtc ?? "") };
    }),
  };
}
