"use client";

import { useState, type FormEvent } from "react";

type ScanResponse = {
  ok: boolean;
  stub?: boolean;
  url?: string;
  note?: string;
  manifest?: unknown;
  error?: string;
};

export default function ScanPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data: ScanResponse = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Scan failed. Try again.");
        return;
      }
      setResult(data);
    } catch {
      setError("Could not reach the scan API. Is the dev server running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Scan a website</h1>
        <p className="max-w-2xl text-zinc-600">
          Paste any public URL. AgentReady will read the site and generate its
          agent layer: a manifest, llms.txt, clean markdown and an action schema.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          aria-label="Website URL"
          className="flex-1 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="submit"
          disabled={loading || url.trim().length === 0}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Scanning..." : "Scan"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-medium">Result</h2>
            {result.stub && (
              <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-medium text-amber-800">
                Stub response · real scanner lands Dec 30
              </span>
            )}
          </div>
          {result.note && <p className="text-sm text-zinc-600">{result.note}</p>}
          <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-800">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
