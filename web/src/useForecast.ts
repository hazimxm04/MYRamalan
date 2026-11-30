import { useCallback, useEffect, useRef, useState } from "react";
import { parseForecast, parseIndex } from "./lib";
import { loadData, type Source, type SourceConfig } from "./source";
import type { Forecast, ForecastIndex } from "./types";

export type Load<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T; source: Source };

const config = (): SourceConfig => ({
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) || undefined,
  baseUrl: import.meta.env.BASE_URL, // "./" in the build, so the same files work on GitHub Pages, Vercel or a local preview
});

function useJson<T>(file: string | null, parse: (json: unknown) => T): { state: Load<T>; retry: () => void } {
  const [state, setState] = useState<Load<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const parseRef = useRef(parse);
  parseRef.current = parse;

  useEffect(() => {
    if (file === null) return;
    const controller = new AbortController();
    setState({ status: "loading" });
    loadData(file, parseRef.current, controller.signal, config())
      .then(({ data, source }) => setState({ status: "ready", data, source }))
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
