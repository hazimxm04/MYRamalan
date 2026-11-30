import { describe, expect, it, vi } from "vitest";
import { apiPath, loadData } from "./source";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const parse = (j: unknown) => {
  if (typeof j !== "object" || j === null || !("n" in j)) throw new Error("no n");
  return (j as { n: number }).n;
};
const signal = () => new AbortController().signal;

describe("apiPath", () => {
  it("maps the data file names to API routes", () => {
    expect(apiPath("index.json")).toBe("forecasts");
    expect(apiPath("melaka.json")).toBe("forecasts/melaka");
  });
});

describe("loadData", () => {
  it("uses the static file when no API is set", async () => {
    const fetchFn = vi.fn().mockResolvedValue(ok({ n: 1 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", fetchFn });
    expect(r).toEqual({ data: 1, source: "static" });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0][0]).toBe("./data/melaka.json");
  });

  it("uses the API first when one is set", async () => {
    const fetchFn = vi.fn().mockResolvedValue(ok({ n: 2 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test/", fetchFn });
    expect(r).toEqual({ data: 2, source: "api" });
    expect(fetchFn.mock.calls[0][0]).toBe("https://api.test/forecasts/melaka");
  });

  it("falls back to the static file when the API is unreachable", async () => {
    const fetchFn = vi.fn().mockRejectedValueOnce(new TypeError("network")).mockResolvedValueOnce(ok({ n: 3 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test", fetchFn });
    expect(r).toEqual({ data: 3, source: "static" });
  });

  it("falls back when the API answers with an error status", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response("nope", { status: 503 }))
      .mockResolvedValueOnce(ok({ n: 4 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test", fetchFn });
    expect(r.source).toBe("static");
  });

  it("falls back when the API data fails the checks", async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(ok({ wrong: true })).mockResolvedValueOnce(ok({ n: 5 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test", fetchFn });
    expect(r).toEqual({ data: 5, source: "static" });
  });

  it("falls back when the API is too slow", async () => {
    const slow = (_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("t", "AbortError"))));
    const fetchFn = vi.fn().mockImplementationOnce(slow).mockResolvedValueOnce(ok({ n: 6 }));
    const r = await loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test", apiTimeoutMs: 20, fetchFn });
    expect(r).toEqual({ data: 6, source: "static" });
  });

  it("reports an error when both sources fail", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError("network"));
    await expect(loadData("melaka.json", parse, signal(), { baseUrl: "./", apiUrl: "https://api.test", fetchFn }))
      .rejects.toThrow(/Could not reach the data files/);
  });

  it("names the file when the static data is damaged", async () => {
    const fetchFn = vi.fn().mockResolvedValue(ok({ wrong: true }));
    await expect(loadData("melaka.json", parse, signal(), { baseUrl: "./", fetchFn })).rejects.toThrow(/melaka.json looks damaged/);
  });

  it("does not fall back when the user cancelled", async () => {
    const c = new AbortController();
    const fetchFn = vi.fn().mockImplementation(async () => { c.abort(); throw new DOMException("x", "AbortError"); });
    await expect(loadData("melaka.json", parse, c.signal, { baseUrl: "./", apiUrl: "https://api.test", fetchFn })).rejects.toBeDefined();
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
