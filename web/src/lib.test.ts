import { describe, expect, it } from "vitest";
import { filterSeats, formatPct, parseForecast, parseIndex, sortSeats, summarise } from "./lib";
import type { Seat } from "./types";

const seat = (id: string, name: string, probability: number, harapan: boolean, fallback = false, sameAsLast = false): Seat =>
  ({ id, name, probability, harapan, fallback, model: "m", sameAsLast });

const seats = [
  seat("N.10", "Zeta", 0.9, true, true, true),
  seat("N.02", "Alpha", 0.2, false),
  seat("N.01", "Beta", 0.55, true, false, false),
];

describe("summarise", () => {
  it("counts sides, fallback seats and the same-as-last baseline", () => {
    expect(summarise(seats)).toEqual({ total: 3, harapan: 2, bnpn: 1, fallback: 1, sameAsLastHarapan: 1 });
  });
  it("handles an empty list", () => {
    expect(summarise([])).toEqual({ total: 0, harapan: 0, bnpn: 0, fallback: 0, sameAsLastHarapan: 0 });
  });
});

describe("sortSeats", () => {
  it("sorts seat numbers as numbers, so N.02 comes before N.10", () => {
    expect(sortSeats(seats, "id", "asc").map((s) => s.id)).toEqual(["N.01", "N.02", "N.10"]);
  });
  it("sorts by probability, descending", () => {
    expect(sortSeats(seats, "probability", "desc").map((s) => s.id)).toEqual(["N.10", "N.01", "N.02"]);
  });
  it("does not change the original array", () => {
    const copy = [...seats];
    sortSeats(seats, "name", "asc");
    expect(seats).toEqual(copy);
  });
});

describe("filterSeats", () => {
  it("filters by side", () => {
    expect(filterSeats(seats, "", "bnpn").map((s) => s.id)).toEqual(["N.02"]);
    expect(filterSeats(seats, "", "harapan")).toHaveLength(2);
  });
  it("searches id and name, ignoring case", () => {
    expect(filterSeats(seats, "alp", "all").map((s) => s.id)).toEqual(["N.02"]);
    expect(filterSeats(seats, "n.10", "all").map((s) => s.id)).toEqual(["N.10"]);
  });
  it("returns nothing when nothing matches", () => expect(filterSeats(seats, "zzz", "all")).toEqual([]));
});

describe("parsing", () => {
  const good = { state: "selangor", label: "Selangor", frozenAtUtc: "2026-10-30T02:45:35Z", electionAfter: 2023, cutoff: 0.5,
    target: "t", csvSha256: "abc", seats: [{ id: "N.01", name: "A", probability: 0.4, harapan: false, fallback: false, model: "m", sameAsLast: false }] };
  it("accepts a good forecast", () => expect(parseForecast(good).seats).toHaveLength(1));
  it("rejects a forecast without seats", () => expect(() => parseForecast({ ...good, seats: undefined })).toThrow());
  it("rejects a seat with a bad probability", () => {
    expect(() => parseForecast({ ...good, seats: [{ ...good.seats[0], probability: 2 }] })).toThrow(/probability/);
  });
  it("rejects an empty state list", () => expect(() => parseIndex({ states: [] })).toThrow());
});

describe("formatPct", () => it("rounds to a whole percent", () => expect(formatPct(0.1333)).toBe("13%")));
