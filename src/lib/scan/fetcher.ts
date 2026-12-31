// Safe fetching for POST /api/scan.
//
// The scanner fetches arbitrary user-supplied URLs on the server, so every hop is
// checked first: only http/https, no credentials, public IPs only (SSRF guard), a
// small response size limit and a short timeout.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const MAX_PAGE_BYTES = 1_200_000;
export const MAX_REDIRECTS = 4;
export const FETCH_TIMEOUT_MS = 8000;
export const USER_AGENT =
  "AgentReadyScanner/0.1 (+https://github.com/cinemacutzzz-hash/agentready)";

const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

export class ScanError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ScanError";
    this.status = status;
  }
}

export type FetchedPage = {
  url: string;
  status: number;
  contentType: string;
  text: string;
};

export type RobotsRules = {
  disallow: string[];
};

/** Turn a visitor's input into a URL we are willing to consider. */
export function normalizeInputUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ScanError("Missing url.");
  }
  if (trimmed.length > 2048) {
    throw new ScanError("That URL is too long.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
  } catch {
    throw new ScanError("That does not look like a valid URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ScanError("Only http and https URLs are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new ScanError("URLs with a username or password are not supported.");
  }
  if (!ALLOWED_PORTS.has(parsed.port)) {
    throw new ScanError("Only standard web ports (80, 443, 8080, 8443) are supported.");
  }
  parsed.hash = "";
  return parsed;
}

function isBlockedIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0 && c === 113)
  );
}

function isBlockedIPv6(address: string): boolean {
  const ip = address.toLowerCase().split("%")[0];
  if (ip === "::" || ip === "::1") {
    return true;
  }
  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice("::ffff:".length);
    if (isIP(tail) === 4) {
      return isBlockedIPv4(tail);
    }
    // ::ffff:7f00:1 form: two hex groups.
    const groups = tail.split(":");
    if (groups.length === 2) {
      const hi = parseInt(groups[0], 16);
      const lo = parseInt(groups[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        const ipv4 = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
        return isBlockedIPv4(ipv4);
      }
    }
    return true;
  }
  if (ip.startsWith("64:ff9b:")) {
    return true;
  }
  const first = ip.split(":")[0];
  if (first.startsWith("fc") || first.startsWith("fd")) {
    return true;
  }
  if (/^fe[89ab]/.test(first)) {
    return true;
  }
  if (first.startsWith("ff")) {
    return true;
  }
  if (ip.startsWith("2001:db8:")) {
    return true;
  }
  return false;
}

function isBlockedAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) {
    return isBlockedIPv4(address);
  }
  if (kind === 6) {
    return isBlockedIPv6(address);
  }
  return true;
}

/** Reject URLs that point at localhost, private networks or other non-public hosts. */
export async function assertPublicUrl(url: URL): Promise<void> {
  const rawHost = url.hostname.toLowerCase();
  const host = rawHost.replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    throw new ScanError("That host is not a public website.");
  }

  const literal = isIP(host);
  if (literal) {
    if (isBlockedAddress(host)) {
      throw new ScanError("That host is not a public website.");
    }
    return;
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new ScanError("Could not find that host.", 422);
  }
  if (!addresses.length) {
    throw new ScanError("Could not find that host.", 422);
  }
  for (const entry of addresses) {
    if (isBlockedAddress(entry.address)) {
      throw new ScanError("That host is not a public website.");
    }
  }
}

function charsetFromContentType(contentType: string): string {
  const match = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType);
  if (!match) {
    return "utf-8";
  }
  const candidate = match[1].trim().toLowerCase();
  try {
    new TextDecoder(candidate);
    return candidate;
  } catch {
    return "utf-8";
  }
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (!value) {
      continue;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ScanError("That page is too large to scan (limit 1.2 MB).", 413);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const encoding = charsetFromContentType(response.headers.get("content-type") ?? "");
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

function isTimeout(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const name = (error as { name?: string }).name;
  return name === "TimeoutError" || name === "AbortError";
}

/** Fetch an HTML page, following redirects only after checking each target too. */
export async function fetchPublicPage(start: URL): Promise<FetchedPage> {
  let current = new URL(start.toString());
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicUrl(current);

    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "en",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (error) {
      if (isTimeout(error)) {
        throw new ScanError("That site took too long to answer.", 504);
      }
      throw new ScanError("Could not reach that site.", 502);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new ScanError("That site redirected without a destination.", 502);
      }
      try {
        current = new URL(location, current);
      } catch {
        throw new ScanError("That site sent an invalid redirect.", 502);
      }
      if (current.protocol !== "http:" && current.protocol !== "https:") {
        throw new ScanError("That site redirected to a non-web address.", 502);
      }
      continue;
    }

    if (!response.ok) {
      throw new ScanError(`That site answered with HTTP ${response.status}.`, 502);
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    const isHtml =
      contentType.includes("text/html") || contentType.includes("application/xhtml+xml");
    if (!isHtml) {
      throw new ScanError("That URL does not return an HTML page.", 415);
    }

    let text: string;
    try {
      text = await readLimitedText(response, MAX_PAGE_BYTES);
    } catch (error) {
      if (error instanceof ScanError) {
        throw error;
      }
      if (isTimeout(error)) {
        throw new ScanError("That site took too long to answer.", 504);
      }
      throw new ScanError("Could not read that page.", 502);
    }

    return { url: current.toString(), status: response.status, contentType, text };
  }
  throw new ScanError("That site redirected too many times.", 502);
}

function parseRobots(text: string): RobotsRules {
  const disallow: string[] = [];
  let agents: string[] = [];
  let rules: string[] = [];
  let applies = false;

  const flush = () => {
    if (applies) {
      for (const rule of rules) {
        if (rule) {
          disallow.push(rule);
        }
      }
    }
    agents = [];
    rules = [];
    applies = false;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      if (rules.length) {
        flush();
      }
      continue;
    }
    const colon = line.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (rules.length) {
        flush();
      }
      agents.push(value.toLowerCase());
      applies = agents.some((agent) => agent === "*" || agent.includes("agentready"));
    } else if (key === "disallow" && agents.length) {
      rules.push(value);
    }
  }
  flush();
  return { disallow };
}

/** Read robots.txt if it exists. A missing or broken file allows all crawling. */
export async function fetchRobots(origin: string): Promise<RobotsRules> {
  try {
    const response = await fetch(`${origin}/robots.txt`, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) {
      return { disallow: [] };
    }
    const text = await readLimitedText(response, 50_000);
    return parseRobots(text);
  } catch {
    return { disallow: [] };
  }
}

function robotsRuleMatches(rule: string, pathname: string): boolean {
  const anchored = rule.endsWith("$");
  const body = anchored ? rule.slice(0, -1) : rule;
  const escaped = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  try {
    const regex = new RegExp(`^${escaped}${anchored ? "$" : ""}`);
    return regex.test(pathname);
  } catch {
    return pathname.startsWith(body);
  }
}

export function isAllowedByRobots(rules: RobotsRules, url: URL): boolean {
  const pathname = `${url.pathname}${url.search}`;
  for (const rule of rules.disallow) {
    if (robotsRuleMatches(rule, pathname)) {
      return false;
    }
  }
  return true;
}
