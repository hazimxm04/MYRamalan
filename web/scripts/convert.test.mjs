import { describe, expect, it } from "vitest";
import { parseCsv, toSeat, toForecast, toIndex } from "./convert.mjs";

const HEADER = "seat_no,seat_name,predicted_opposition,prediction,probability,is_ood,model_used,baseline_same_as_last";
const csv = (...rows) => [HEADER, ...rows].join("\n");

describe("parseCsv", () => {
  it("handles quotes, commas inside quotes, CRLF and a BOM", () => {
    const rows = parseCsv('﻿a,b\r\n1,"x, y"\r\n2,"say ""hi"""\r\n');
    expect(rows).toEqual([{ a: "1", b: "x, y" }, { a: "2", b: 'say "hi"' }]);
  });
  it("returns [] for empty input", () => expect(parseCsv("")).toEqual([]));
});

describe("toSeat", () => {
  const base = { seat_no: "N.01", seat_name: "N.01 Sungai Air Tawar", predicted_opposition: "1", probability: "0.71234",
    is_ood: "True", model_used: "calibrated_rf", baseline_same_as_last: "0" };
  it("maps the columns and strips the seat number from the name", () => {
    expect(toSeat(base)).toEqual({ id: "N.01", name: "Sungai Air Tawar", probability: 0.7123, harapan: true,
      fallback: true, model: "calibrated_rf", sameAsLast: false });
  });
  it("rejects a probability outside 0..1", () => {
    expect(() => toSeat({ ...base, probability: "1.2" })).toThrow(/probability/);
  });
  it("rejects an unexpected flag value", () => {
    expect(() => toSeat({ ...base, is_ood: "maybe" })).toThrow(/is_ood/);
  });
});

describe("toForecast", () => {
  const manifest = { n_seats: 2, frozen_at_utc: "2026-10-30T02:45:35Z", forecasting_election_after: 2023,
    cutoff: 0.5, target: "t", forecast_csv_sha256: "abc" };
  const rows = csv("N.01,N.01 A,1,non-BN,0.9,False,calibrated_rf,1", "N.02,N.02 B,0,BN,0.2,True,x,0");
  it("builds a forecast and an index", () => {
    const f = toForecast("selangor", rows, manifest);
    expect(f.label).toBe("Selangor");
    expect(f.seats).toHaveLength(2);
    expect(toIndex([f]).states[0]).toMatchObject({ id: "selangor", seats: 2 });
  });
  it("fails when the seat count disagrees with the manifest", () => {
    expect(() => toForecast("selangor", rows, { ...manifest, n_seats: 3 })).toThrow(/manifest/);
  });
  it("fails on duplicate seat numbers", () => {
    const dup = csv("N.01,N.01 A,1,x,0.9,False,m,1", "N.01,N.01 A,1,x,0.9,False,m,1");
    expect(() => toForecast("selangor", dup, { ...manifest, n_seats: 2 })).toThrow(/duplicate/);
  });
});
