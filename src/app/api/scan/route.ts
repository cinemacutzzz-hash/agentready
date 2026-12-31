import { NextResponse } from "next/server";
import { ScanError } from "@/lib/scan/fetcher";
import { scanSite } from "@/lib/scan/generate";

export const maxDuration = 30;

// POST /api/scan
// Body: { "url": "https://example.com" }
//
// Reads the public page and a few same-site pages, then drafts the agent layer:
//   - agent-manifest.json
//   - <network>.hocon and its built <network>.network.json
//   - site-actions.js + site-content.json (a companion assistant snapshot)
// The network JSON is built and checked with the reference build_network.mjs.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Send a JSON body like { "url": "https://example.com" }.' },
      { status: 400 },
    );
  }

  const raw =
    body !== null && typeof body === "object" && typeof (body as { url?: unknown }).url === "string"
      ? (body as { url: string }).url.trim()
      : "";
  if (!raw) {
    return NextResponse.json({ ok: false, error: "Missing url." }, { status: 400 });
  }

  try {
    const result = await scanSite(raw);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ScanError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("Scan failed:", error);
    return NextResponse.json(
      { ok: false, error: "Something went wrong while scanning that site. Try again." },
      { status: 500 },
    );
  }
}
