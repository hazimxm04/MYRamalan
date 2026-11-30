import { useMemo, useState } from "react";
import { filterSeats, formatPct, sortSeats } from "./lib";
import type { SideFilter, SortDir, SortKey } from "./lib";
import type { Seat } from "./types";

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "id", label: "Seat" },
  { key: "name", label: "Name" },
  { key: "side", label: "Forecast" },
  { key: "probability", label: "Harapan chance", className: "num" },
  { key: "fallback", label: "Fallback seat" },
];

export default function SeatTable({ seats }: { seats: Seat[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("id");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [query, setQuery] = useState("");
  const [side, setSide] = useState<SideFilter>("all");

  const rows = useMemo(
    () => sortSeats(filterSeats(seats, query, side), sortKey, sortDir),
    [seats, query, side, sortKey, sortDir],
  );

  function onSort(key: SortKey) {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir(key === "probability" ? "desc" : "asc"); }
  }

  return (
    <section aria-labelledby="table-title">
      <div className="table-head">
        <h2 id="table-title">Seats</h2>
        <div className="controls">
          <label className="field">
            <span>Search</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Seat number or name" />
          </label>
          <label className="field">
            <span>Show</span>
            <select value={side} onChange={(e) => setSide(e.target.value as SideFilter)}>
              <option value="all">All seats</option>
              <option value="harapan">Harapan forecast</option>
              <option value="bnpn">BN / PN forecast</option>
            </select>
          </label>
        </div>
      </div>

      <p className="muted small" aria-live="polite">Showing {rows.length} of {seats.length} seats.</p>

      <div className="table-wrap" tabIndex={0} role="region" aria-label="Seat forecasts, scrollable">
        <table>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key} className={c.className} scope="col"
                  aria-sort={c.key === sortKey ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                >
                  <button type="button" onClick={() => onSort(c.key)}>
                    {c.label}
                    <span aria-hidden="true" className="arrow">{c.key === sortKey ? (sortDir === "asc" ? " ▲" : " ▼") : ""}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <th scope="row" className="seat-id">{s.id}</th>
                <td>{s.name}</td>
                <td><span className={`pill ${s.harapan ? "harapan" : "bnpn"}`}>{s.harapan ? "Harapan" : "BN / PN"}</span></td>
                <td className="num">
                  <span className="prob">
                    <span className="bar" aria-hidden="true"><span style={{ width: `${s.probability * 100}%` }} /></span>
                    {formatPct(s.probability)}
                  </span>
                </td>
                <td>{s.fallback ? <span className="flag" title="The model had not seen seats like this one">Yes</span> : <span className="muted">No</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={COLUMNS.length} className="empty">No seats match your search.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
