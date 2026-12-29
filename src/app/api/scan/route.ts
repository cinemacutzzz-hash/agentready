import { NextResponse } from "next/server";

// POST /api/scan
// Body: { "url": "https://example.com" }
// Today this is a stub. On Dec 30 it will fetch the page and generate:
//   - /.well-known/agent.json
//   - llms.txt + clean markdown
//   - action schema with permission scopes
export async function POST(request: Request) {
  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Send a JSON body like { "url": "https://example.com" }.' },
      { status: 400 },
    );
  }

  const raw = typeof body.url === "string" ? body.url.trim() : "";
  if (!raw) {
    return NextResponse.json(
      { ok: false, error: "Missing url." },
      { status: 400 },
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return NextResponse.json(
      { ok: false, error: "That does not look like a valid URL." },
      { status: 400 },
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json(
      { ok: false, error: "Only http and https URLs are supported." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    ok: true,
    stub: true,
    url: parsed.toString(),
    note: "Stub response. The real scanner lands in the Dec 30 block.",
    manifest: {
      name: parsed.hostname,
      homepage: parsed.toString(),
      status: "draft",
      actions: [],
    },
  });
}
