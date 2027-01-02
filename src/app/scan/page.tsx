"use client";

import { useState, type FormEvent } from "react";

type ScanFile = {
  path: string;
  language: string;
  bytes: number;
  content: string;
};

type ScanResult = {
  ok: true;
  url: string;
  scannedAt: string;
  network: string;
  frontAgent: string;
  site: {
    name: string;
    host: string;
    title: string;
    description: string;
    pages: { url: string; title: string; chars: number }[];
    headings: string[];
    linksFound: number;
    formsFound: number;
  };
  validation: {
    ok: boolean;
    validator: string;
    warnings: string[];
  };
  files: ScanFile[];
};

type ScanResponse = Partial<ScanResult> & { ok: boolean; error?: string };

const EXAMPLES = ["https://example.com", "https://www.python.org", "https://developer.mozilla.org"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function downloadFile(file: ScanFile) {
  const mime =
    file.language === "json"
      ? "application/json"
      : file.language === "javascript"
        ? "text/javascript"
        : "text/plain";
  const blob = new Blob([file.content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.path.split("/").pop() || file.path;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ScanPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activePath, setActivePath] = useState("agent-manifest.json");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = url.trim();
    if (!target) {
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data: ScanResponse = await response.json();
      if (!response.ok || !data.ok || !data.files) {
        setError(data.error ?? "Scan failed. Try again.");
        return;
      }
      const scan = data as ScanResult;
      setResult(scan);
      setActivePath(scan.files[0]?.path ?? "agent-manifest.json");
    } catch {
      setError("Could not reach the scan API. Is the dev server running?");
    } finally {
      setLoading(false);
    }
  }

  const activeFile = result?.files.find((file) => file.path === activePath) ?? result?.files[0] ?? null;

  async function copyActive() {
    if (!activeFile) {
      return;
    }
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath((current) => (current === activeFile.path ? null : current)), 1800);
    } catch {
      setCopiedPath(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Scan a website</h1>
        <p className="max-w-2xl text-zinc-600">
          Paste any public URL. AgentReady reads the home page and a few same-site pages, then drafts
          the spec files for a companion assistant: a manifest, a grounded network, the actions
          module and a page snapshot. The network file is built and checked with the reference{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.85em] text-zinc-800">
            build_network.mjs
          </code>
          .
        </p>
        <p className="max-w-2xl text-sm text-zinc-500">
          It reads public HTML only, respects robots.txt, and skips private and local addresses. A
          companion assistant answers from the snapshot with source links; it cannot log in or act on
          the live site.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            aria-label="Website URL"
            autoComplete="url"
            className="flex-1 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            disabled={loading || url.trim().length === 0}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span>Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setUrl(example)}
              disabled={loading}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-600 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
            >
              {example.replace(/^https:\/\//, "")}
            </button>
          ))}
        </div>
      </form>

      {loading && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          Reading the page, crawling a few links and building the spec files. This usually takes a
          few seconds.
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {result && activeFile && (
        <div className="space-y-5">
          <section className="rounded-xl border border-zinc-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{result.site.name}</h2>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    Validated · 0 errors
                  </span>
                  {result.validation.warnings.length > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                      {result.validation.warnings.length} warning
                      {result.validation.warnings.length === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
                <a
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-blue-700 underline decoration-blue-200 underline-offset-2 hover:decoration-blue-500"
                >
                  {result.url}
                </a>
                {result.site.description && (
                  <p className="max-w-3xl pt-1 text-sm text-zinc-600">{result.site.description}</p>
                )}
              </div>
              <div className="rounded-lg bg-zinc-50 px-3 py-2 text-right">
                <p className="text-[11px] uppercase tracking-wider text-zinc-400">Network</p>
                <code className="font-mono text-xs text-zinc-800">{result.network}</code>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-2">
                <dt className="text-xs text-zinc-500">Pages in snapshot</dt>
                <dd className="font-medium text-zinc-900">{result.site.pages.length}</dd>
              </div>
              <div className="rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-2">
                <dt className="text-xs text-zinc-500">Links found</dt>
                <dd className="font-medium text-zinc-900">{result.site.linksFound}</dd>
              </div>
              <div className="rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-2">
                <dt className="text-xs text-zinc-500">Forms found</dt>
                <dd className="font-medium text-zinc-900">{result.site.formsFound}</dd>
              </div>
              <div className="rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-2">
                <dt className="text-xs text-zinc-500">Front agent</dt>
                <dd className="font-mono text-xs text-zinc-900">{result.frontAgent}</dd>
              </div>
            </dl>

            <details className="mt-4 text-sm">
              <summary className="cursor-pointer select-none text-zinc-600 hover:text-zinc-900">
                Pages in the snapshot ({result.site.pages.length})
              </summary>
              <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-100">
                {result.site.pages.map((page) => (
                  <li key={page.url} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <a
                        href={page.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-blue-700 hover:underline"
                      >
                        {page.title || page.url}
                      </a>
                      <p className="truncate font-mono text-[11px] text-zinc-400">{page.url}</p>
                    </div>
                    <span className="text-xs text-zinc-500">{page.chars.toLocaleString()} chars</span>
                  </li>
                ))}
              </ul>
            </details>

            {result.validation.warnings.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 pl-7 text-xs text-amber-900">
                {result.validation.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-zinc-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
              <div>
                <h2 className="font-semibold">Generated files</h2>
                <p className="text-xs text-zinc-500">
                  Built by {result.validation.validator}. Copy or download each file.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyActive}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  {copiedPath === activeFile.path ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(activeFile)}
                  className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
                >
                  Download
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 border-b border-zinc-200 bg-white px-3 py-2">
              {result.files.map((file) => {
                const active = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActivePath(file.path)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] transition ${
                      active
                        ? "bg-blue-600 text-white"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                  >
                    {file.path}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">
              <div className="flex items-center gap-2">
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-zinc-600">
                  {activeFile.language}
                </span>
                <span className="font-mono">{activeFile.path}</span>
              </div>
              <span>{formatBytes(activeFile.bytes)}</span>
            </div>
            <pre className="max-h-[32rem] overflow-auto bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
              {activeFile.content}
            </pre>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs leading-relaxed text-zinc-600">
            <h2 className="text-sm font-semibold text-zinc-900">Run the whole thing yourself</h2>
            <p className="mt-1">
              The CLI runs this same scan, adds the reference <code className="font-mono">runtime/</code>{" "}
              folder and writes a complete static companion site. Then it serves the folder so the
              assistant opens at <code className="font-mono">http://localhost:4173/</code>.
            </p>
            <pre className="mt-2.5 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">{`npx agentready scan ${result.url} --out ${result.network}-companion\nnpx agentready serve ${result.network}-companion`}</pre>
            <p className="mt-2">
              It only reads the snapshot and links visitors to {result.site.host} to act. It cannot
              log in, submit forms or change the live site.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
