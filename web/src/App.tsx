import { useEffect, useMemo, useState } from "react";
import SeatsChart from "./SeatsChart";
import SeatTable from "./SeatTable";
import { formatDate, summarise } from "./lib";
import { useForecast, useIndex } from "./useForecast";

const REPO = "https://github.com/hazimxm04/MYRamalan";
const readHash = () => window.location.hash.replace(/^#\/?/, "");

function Message({ kind, text, onRetry }: { kind: "loading" | "error"; text: string; onRetry?: () => void }) {
  return (
    <div className={`message ${kind}`} role={kind === "error" ? "alert" : "status"} aria-busy={kind === "loading"}>
      <p>{text}</p>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export default function App() {
  const index = useIndex();
  const [selected, setSelected] = useState<string>(readHash);

  // keep the address bar in step with the selection, so a state can be linked to directly
  useEffect(() => {
    const onHash = () => setSelected(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const states = index.state.status === "ready" ? index.state.data.states : [];
  const activeId = states.find((s) => s.id === selected)?.id ?? states[0]?.id ?? null;
  const forecast = useForecast(activeId);

  const summary = useMemo(
    () => (forecast.state.status === "ready" ? summarise(forecast.state.data.seats) : null),
    [forecast.state],
  );

  function choose(id: string) {
    window.location.hash = `/${id}`;
    setSelected(id);
  }

  return (
    <>
      <a className="skip" href="#main">Skip to the forecast</a>
      <header className="site-header">
        <div className="wrap">
          <p className="eyebrow">MYRamalan</p>
          <h1>Frozen state election forecasts</h1>
          <p className="lede">
            Seat-by-seat forecasts for the Selangor, Melaka and Perak state elections, saved before the votes so they
            cannot be quietly changed afterwards.
          </p>
        </div>
      </header>

      <main id="main" className="wrap">
        <aside className="notice" aria-label="How to read these numbers">
          <strong>Experimental.</strong> In the real 2026 tests (Johor and Negeri Sembilan) the model ranked seats well, but
          its accuracy was not shown to beat simple rules such as “same result as last time”. Read the forecasts as a
          research result, not a prediction to rely on.
        </aside>

        {index.state.status === "loading" && <Message kind="loading" text="Loading the list of states…" />}
        {index.state.status === "error" && <Message kind="error" text={index.state.message} onRetry={index.retry} />}

        {states.length > 0 && (
          <nav className="states" aria-label="Choose a state">
            {states.map((s) => (
              <button
                key={s.id} type="button" className={s.id === activeId ? "active" : ""}
                aria-pressed={s.id === activeId} onClick={() => choose(s.id)}
              >
                {s.label}<span className="count">{s.seats} seats</span>
              </button>
            ))}
          </nav>
        )}

        {activeId && forecast.state.status === "loading" && <Message kind="loading" text="Loading the forecast…" />}
        {activeId && forecast.state.status === "error" && (
          <Message kind="error" text={forecast.state.message} onRetry={forecast.retry} />
        )}

        {forecast.state.status === "ready" && summary && (
          <div className="content">
            <h2 className="state-title">{forecast.state.data.label}</h2>
            <p className="muted">
              Frozen {formatDate(forecast.state.data.frozenAtUtc)}, as a forecast for the first election after{" "}
              {forecast.state.data.electionAfter}. A seat is forecast for Harapan when its win chance is{" "}
              {Math.round(forecast.state.data.cutoff * 100)}% or more; BN and PN are counted together.
            </p>

            <dl className="stats">
              <div><dt>Seats</dt><dd>{summary.total}</dd></div>
              <div><dt>Harapan forecast</dt><dd className="harapan-text">{summary.harapan}</dd></div>
              <div><dt>BN / PN forecast</dt><dd className="bnpn-text">{summary.bnpn}</dd></div>
              <div><dt>Fallback seats</dt><dd>{summary.fallback}</dd></div>
            </dl>

            <section aria-labelledby="chart-heading">
              <h2 id="chart-heading">Forecast seats by side</h2>
              <SeatsChart summary={summary} label={forecast.state.data.label} />
            </section>

            {summary.fallback > 0 && (
              <p className="muted small">
                <strong>Fallback seats ({summary.fallback} of {summary.total}).</strong> For these the model had not seen
                similar seats, so its number is mostly the seat’s own history, not a model judgement.
              </p>
            )}

            <SeatTable key={forecast.state.data.state} seats={forecast.state.data.seats} />

            <p className="muted small provenance">
              Source: <code>forecasts/{forecast.state.data.state}</code> in the repository. Checksum of the forecast file:{" "}
              <code>{forecast.state.data.csvSha256.slice(0, 12)}…</code>
              {" · "}Loaded from {forecast.state.source === "api" ? "the live API" : "the saved data files"}.
            </p>
          </div>
        )}
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <a href={REPO}>Code and methods on GitHub</a>
          <span> · </span>
          <a href="https://myramalan.streamlit.app">Interactive dashboard and analyst agent</a>
        </div>
      </footer>
    </>
  );
}
