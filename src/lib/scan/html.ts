// A small dependency-free HTML reader for the scanner.
//
// It pulls out the things a companion assistant needs: the page title, description,
// headings, main readable text, same-site links to crawl next, and a summary of forms.
// It is deliberately forgiving rather than a full HTML5 parser.

export type ExtractedLink = {
  url: string;
  text: string;
};

export type ExtractedForm = {
  action: string | null;
  method: string;
  fields: { name: string; type: string; required: boolean }[];
};

export type ExtractedPage = {
  url: string;
  title: string;
  description: string;
  siteName: string;
  headings: string[];
  text: string;
  links: ExtractedLink[];
  forms: ExtractedForm[];
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  pound: "£",
  yen: "¥",
  middot: "·",
  bull: "•",
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#(\d+);/g, (_, digits: string) => {
      const code = Number.parseInt(digits, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (match, name: string) => {
      const value = NAMED_ENTITIES[name.toLowerCase()];
      return value ?? match;
    });
}

function removeNoise(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|canvas)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
}

/** Turn an HTML fragment into readable plain text. */
export function stripTags(html: string): string {
  const withoutNoise = removeNoise(html);
  const spaced = withoutNoise.replace(
    /<\/?(?:p|div|br|li|ul|ol|h[1-6]|section|article|header|footer|nav|main|aside|tr|td|th|table|form|label|option|blockquote|pre|hr|figure|figcaption)\b[^>]*>/gi,
    "\n",
  );
  const withoutTags = spaced.replace(/<[^>]*>/g, " ");
  return decodeEntities(withoutTags)
    .replace(/\u00a0/g, " ")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/** Parse attributes from an opening tag like `<a href="/x" class="y">`. */
function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    if (!(key in attrs)) {
      attrs[key] = decodeEntities(value);
    }
  }
  return attrs;
}

function firstMatch(html: string, regex: RegExp): RegExpExecArray | null {
  return regex.exec(html);
}

function metaMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const regex = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const attrs = parseAttributes(match[0]);
    const key = (attrs.name || attrs.property || attrs.itemprop || "").toLowerCase();
    const content = attrs.content;
    if (key && content && !map.has(key)) {
      map.set(key, collapse(content));
    }
  }
  return map;
}

function siteNameFrom(title: string, host: string): string {
  const cleaned = collapse(title);
  if (cleaned) {
    const first = cleaned.split(/\s+[|–—·•:]\s+|\s+-\s+/)[0]?.trim() ?? cleaned;
    if (first.length >= 2) {
      return clip(first, 60);
    }
    return clip(cleaned, 60);
  }
  return host.replace(/^www\./i, "");
}

const SKIP_PATH =
  /(?:^|\/)(?:login|log-in|signin|sign-in|signup|sign-up|register|account|profile|cart|checkout|logout|signout|sign-out|admin|wp-admin|wp-login|password|reset|session|oauth|auth)(?:\/|$)/i;
const SKIP_EXTENSION =
  /\.(?:pdf|jpe?g|png|gif|webp|svg|ico|zip|rar|7z|gz|tar|mp4|webm|mov|mp3|wav|ogg|css|js|mjs|json|xml|rss|atom|woff2?|ttf|eot|docx?|xlsx?|pptx?)$/i;

function sameSite(a: URL, b: URL): boolean {
  const normalize = (host: string) => host.toLowerCase().replace(/^www\./, "");
  return normalize(a.hostname) === normalize(b.hostname);
}

function cleanHeading(raw: string): string {
  return collapse(stripTags(raw).replace(/\s+/g, " "))
    .replace(/^[#•·\-–—]+\s*/, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .trim();
}

export function extractHtml(html: string, pageUrl: URL): ExtractedPage {
  const cleanHtml = removeNoise(html);
  const metas = metaMap(html);

  const titleMatch = firstMatch(html, /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const title = clip(collapse(stripTags(titleMatch ? titleMatch[1] : "")), 200);
  const description = clip(
    collapse(
      metas.get("description") ||
        metas.get("og:description") ||
        metas.get("twitter:description") ||
        "",
    ),
    320,
  );
  const siteName = clip(
    collapse(metas.get("og:site_name") || metas.get("application-name") || "") ||
      siteNameFrom(title, pageUrl.hostname),
    70,
  );

  const headings: string[] = [];
  const headingRegex = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi;
  let headingMatch: RegExpExecArray | null;
  while ((headingMatch = headingRegex.exec(cleanHtml)) !== null) {
    const text = clip(cleanHeading(headingMatch[2]), 140);
    if (text.length >= 2 && !headings.some((h) => h.toLowerCase() === text.toLowerCase())) {
      headings.push(text);
    }
    if (headings.length >= 16) {
      break;
    }
  }

  // Prefer the main content container; fall back to the whole body when it is thin.
  const mainMatch =
    firstMatch(cleanHtml, /<main\b[^>]*>([\s\S]*?)<\/main\s*>/i) ||
    firstMatch(cleanHtml, /<article\b[^>]*>([\s\S]*?)<\/article\s*>/i);
  const bodyMatch = firstMatch(cleanHtml, /<body\b[^>]*>([\s\S]*?)<\/body\s*>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : cleanHtml;
  let text = collapseLines(stripTags(mainMatch ? mainMatch[1] : bodyHtml));
  if (text.length < 120 && bodyMatch) {
    text = collapseLines(stripTags(bodyHtml));
  }
  if (!text) {
    text = collapse(description || title);
  }
  // Keep pages light enough for tool results (64 KB cap) and the snapshot file.
  text = clip(text, 12_000);

  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  const anchorRegex = /<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi;
  let anchorMatch: RegExpExecArray | null;
  while ((anchorMatch = anchorRegex.exec(cleanHtml)) !== null) {
    const openTag = anchorMatch[0].slice(0, anchorMatch[0].indexOf(">") + 1);
    const attrs = parseAttributes(openTag);
    const href = attrs.href?.trim();
    if (!href || /^(?:#|mailto:|tel:|sms:|javascript:|data:)/i.test(href)) {
      continue;
    }
    let resolved: URL;
    try {
      resolved = new URL(href, pageUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      continue;
    }
    if (!sameSite(resolved, pageUrl)) {
      continue;
    }
    const text = clip(collapse(stripTags(anchorMatch[1])), 80);
    if (!text || SKIP_PATH.test(resolved.pathname) || SKIP_EXTENSION.test(resolved.pathname)) {
      continue;
    }
    if (resolved.pathname === "/" && text.toLowerCase() === "home") {
      continue;
    }
    resolved.hash = "";
    const key = resolved.toString().replace(/\/$/, "");
    const pageKey = pageUrl.toString().replace(/\/$/, "");
    if (key === pageKey || seen.has(key)) {
      continue;
    }
    seen.add(key);
    links.push({ url: resolved.toString(), text });
    if (links.length >= 60) {
      break;
    }
  }

  const forms: ExtractedForm[] = [];
  const formRegex = /<form\b[^>]*>[\s\S]*?<\/form\s*>/gi;
  let formMatch: RegExpExecArray | null;
  while ((formMatch = formRegex.exec(cleanHtml)) !== null) {
    if (forms.length >= 8) {
      break;
    }
    const block = formMatch[0];
    const openEnd = block.indexOf(">");
    const attrs = parseAttributes(openEnd >= 0 ? block.slice(0, openEnd + 1) : block);
    let action: string | null = null;
    if (attrs.action) {
      try {
        action = new URL(attrs.action, pageUrl).toString();
      } catch {
        action = attrs.action;
      }
    }
    const method = (attrs.method || "get").toLowerCase() === "post" ? "post" : "get";
    const fields: { name: string; type: string; required: boolean }[] = [];
    const fieldRegex = /<(input|select|textarea)\b[^>]*>/gi;
    let fieldMatch: RegExpExecArray | null;
    while ((fieldMatch = fieldRegex.exec(block)) !== null) {
      if (fields.length >= 25) {
        break;
      }
      const tagName = fieldMatch[1].toLowerCase();
      const fieldAttrs = parseAttributes(fieldMatch[0]);
      const name = fieldAttrs.name?.trim();
      if (!name) {
        continue;
      }
      const type =
        tagName === "input"
          ? (fieldAttrs.type || "text").toLowerCase()
          : tagName;
      if (["hidden", "submit", "button", "reset", "image"].includes(type)) {
        continue;
      }
      if (!fields.some((field) => field.name === name)) {
        fields.push({ name: clip(name, 60), type, required: "required" in fieldAttrs });
      }
    }
    forms.push({ action, method, fields });
  }

  return {
    url: pageUrl.toString(),
    title,
    description,
    siteName,
    headings,
    text,
    links,
    forms,
  };
}

function collapseLines(text: string): string {
  return text
    .split(/\n+/)
    .map((line) => collapse(line))
    .filter(Boolean)
    .join("\n");
}

/** Pick a handful of likely navigation pages from the home page's links. */
export function pickCrawlLinks(links: ExtractedLink[], homeUrl: URL, max: number): string[] {
  const homeKey = homeUrl.toString().replace(/\/$/, "");
  const scored: { url: string; score: number }[] = [];
  for (const link of links) {
    let url: URL;
    try {
      url = new URL(link.url);
    } catch {
      continue;
    }
    const key = url.toString().replace(/\/$/, "");
    if (key === homeKey) {
      continue;
    }
    let score = 0;
    const path = url.pathname.toLowerCase();
    if (/(about|services|products|pricing|menu|docs?|faq|help|contact|policies|policy|terms|shipping|returns|company|team)/.test(path)) {
      score += 5;
    }
    if (/(privacy|legal|cookie|terms)/.test(path)) {
      score -= 2;
    }
    if (url.pathname.split("/").filter(Boolean).length <= 2) {
      score += 2;
    }
    if (link.text.length >= 3 && link.text.length <= 40) {
      score += 1;
    }
    scored.push({ url: url.toString(), score });
  }
  scored.sort((a, b) => b.score - a.score);
  const picked: string[] = [];
  for (const item of scored) {
    if (!picked.includes(item.url)) {
      picked.push(item.url);
    }
    if (picked.length >= max) {
      break;
    }
  }
  return picked;
}
