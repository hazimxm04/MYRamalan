import { useCallback, useEffect, useRef, useState } from "react";
import { parseForecast, parseIndex } from "./lib";
import type { Forecast, ForecastIndex } from "./types";

export type Load<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

// BASE_URL is "./" in the build, so the same files work on GitHub Pages, Vercel or a local preview.
async function getJson(file: string, signal: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error("Could not reach the data files. Check your connection and try again.");
  }
  if (!res.ok) throw new Error(`Could not load ${file} (HTTP ${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${file} is not valid JSON.`);
  }
}

function useJson<T>(file: string | null, parse: (json: unknown) => T): { state: Load<T>; retry: () => void } {
  const [state, setState] = useState<Load<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const parseRef = useRef(parse);
  parseRef.current = parse;

  useEffect(() => {
    if (file === null) return;
    const controller = new AbortController();
    setState({ status: "loading" });
    getJson(file, controller.signal)
      .then((json) => {
        try {
          setState({ status: "ready", data: parseRef.current(json) });
        } catch (err) {
          const why = err instanceof Error ? err.message : "unknown problem";
          throw new Error(`${file} looks damaged (${why}).`);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // the user switched state; ignore the old request
        const message = err instanceof Error ? err.message : "Something went wrong.";
        setState({ status: "error", message });
      });
    return () => controller.abort();
  }, [file, attempt]);

  return { state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

export const useIndex = () => useJson<ForecastIndex>("index.json", parseIndex);
export const useForecast = (stateId: string | null) =>
  useJson<Forecast>(stateId ? `${stateId}.json` : null, parseForecast);
