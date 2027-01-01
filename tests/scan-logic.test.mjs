// Logic tests for the scanner's URL checks and HTML reader.
// Run: npm test   (Node 24 strips the TypeScript types directly)
import test from "node:test";
import assert from "node:assert/strict";
import {
  ScanError,
  assertPublicUrl,
  isAllowedByRobots,
  normalizeInputUrl,
} from "../src/lib/scan/fetcher.ts";
import { decodeEntities, extractHtml, pickCrawlLinks, stripTags } from "../src/lib/scan/html.ts";

test("normalizeInputUrl adds https, drops the hash, and accepts standard ports", () => {
  assert.equal(normalizeInputUrl("example.com").href, "https://example.com/");
  assert.equal(normalizeInputUrl("  https://example.com/a#part  ").href, "https://example.com/a");
  assert.equal(normalizeInputUrl("http://example.com:8080/x").href, "http://example.com:8080/x");
});

test("normalizeInputUrl rejects bad input with a 400 ScanError", () => {
  const bad = [
    "",
    "   ",
    "ftp://example.com/file",
    "javascript:alert(1)",
    "https://user:pass@example.com/",
    "https://example.com:22/",
    `https://example.com/${"a".repeat(2100)}`,
  ];
  for (const input of bad) {
    assert.throws(() => normalizeInputUrl(input), (error) => {
      assert.ok(error instanceof ScanError);
      assert.equal(error.status, 400);
      return true;
    });
  }
});

test("assertPublicUrl blocks localhost, private, link-local and CGNAT addresses", async () => {
  const blocked = [
    "http://localhost/",
    "http://app.localhost/",
    "http://db.internal/",
    "http://printer.local/",
    "http://127.0.0.1/",
    "http://10.1.2.3/",
    "http://172.16.0.5/",
    "http://172.31.255.254/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://0.0.0.0/",
    "http://[::1]/",
    "http://[fd00::1]/",
    "http://[fe80::1]/",
    "http://[::ffff:127.0.0.1]/",
  ];
  for (const url of blocked) {
    await assert.rejects(() => assertPublicUrl(new URL(url)), ScanError, url);
  }
});

test("assertPublicUrl allows public literal IP addresses", async () => {
  await assert.doesNotReject(() => assertPublicUrl(new URL("https://93.184.216.34/")));
  await assert.doesNotReject(() => assertPublicUrl(new URL("https://172.32.0.1/")));
  await assert.doesNotReject(() => assertPublicUrl(new URL("https://[2606:4700:4700::1111]/")));
});

test("robots Disallow rules match by prefix, wildcard and end anchor", () => {
  const rules = { disallow: ["/private", "/tmp/*.pdf$"] };
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/")), true);
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/about")), true);
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/private")), false);
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/private/x")), false);
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/tmp/a.pdf")), false);
  assert.equal(isAllowedByRobots(rules, new URL("https://example.com/tmp/a.html")), true);
  assert.equal(isAllowedByRobots({ disallow: [] }, new URL("https://example.com/anything")), true);
});

test("decodeEntities handles named entities and numeric code points", () => {
  assert.equal(decodeEntities("Fish &amp; chips"), "Fish & chips");
  assert.equal(decodeEntities("&#65;&#x42; &nbsp; &unknown;"), "AB   &unknown;");
  assert.equal(decodeEntities("It&#8217;s fine"), "It’s fine");
});

test("stripTags removes scripts, styles and tags, keeping readable text", () => {
  const html = "<style>.x{color:red}</style><p>Hello <b>world</b></p><script>alert('no')</script><p>Bye</p>";
  const text = stripTags(html);
  assert.equal(text, "Hello world\nBye");
  assert.ok(!text.includes("alert"));
  assert.ok(!text.includes("color"));
});

test("extractHtml reads title, description, headings, main text, links and forms", () => {
  const html = `<!doctype html>
<html><head>
  <title>Acme Widgets — Home</title>
  <meta name="description" content="Buy &amp; build widgets.">
  <meta property="og:site_name" content="Acme">
  <script>window.noise = "ignore me";</script>
  <style>.hidden { display: none; }</style>
</head><body>
  <nav>
    <a href="/">Home</a>
    <a href="/about">About us</a>
    <a href="/login">Sign in</a>
    <a href="/about#team">About us again</a>
    <a href="/guide.pdf">Guide PDF</a>
    <a href="https://other.example/x">External</a>
    <a href="mailto:hi@example.com">Mail</a>
  </nav>
  <main>
    <h1>Acme Widgets</h1>
    <h2>Pricing &amp; Plans</h2>
    <p>Widgets for every team. Hello&nbsp;world &amp; more.</p>
    <a href="/products/widgets">Widgets</a>
  </main>
  <form action="/search" method="post">
    <input type="hidden" name="csrf" value="x">
    <input name="q" required>
    <select name="cat"><option>One</option></select>
    <textarea name="note"></textarea>
    <input type="submit" value="Go">
  </form>
</body></html>`;

  const page = extractHtml(html, new URL("https://acme.test/"));
  assert.equal(page.title, "Acme Widgets — Home");
  assert.equal(page.description, "Buy & build widgets.");
  assert.equal(page.siteName, "Acme");
  assert.deepEqual(page.headings, ["Acme Widgets", "Pricing & Plans"]);
  assert.match(page.text, /Widgets for every team\. Hello world & more\./);
  assert.ok(!page.text.includes("ignore me"));

  const linkUrls = page.links.map((link) => link.url);
  assert.ok(linkUrls.includes("https://acme.test/about"));
  assert.ok(linkUrls.includes("https://acme.test/products/widgets"));
  assert.equal(linkUrls.filter((url) => url.includes("/about")).length, 1);
  assert.ok(!linkUrls.some((url) => url.includes("/login")));
  assert.ok(!linkUrls.some((url) => url.endsWith(".pdf")));
  assert.ok(!linkUrls.some((url) => url.includes("other.example")));
  assert.ok(!linkUrls.some((url) => url.startsWith("mailto:")));
  assert.ok(!linkUrls.includes("https://acme.test/"));

  assert.equal(page.forms.length, 1);
  assert.equal(page.forms[0].action, "https://acme.test/search");
  assert.equal(page.forms[0].method, "post");
  assert.deepEqual(
    page.forms[0].fields.map((field) => [field.name, field.type, field.required]),
    [
      ["q", "text", true],
      ["cat", "select", false],
      ["note", "textarea", false],
    ],
  );
});

test("pickCrawlLinks skips the home page and prefers likely navigation pages", () => {
  const page = extractHtml(
    `<title>Test</title><main><h1>Test</h1><p>Body text here.</p>
      <a href="/about">About</a>
      <a href="/products/widgets">Widgets</a>
      <a href="/privacy">Privacy</a>
      <a href="/">Home</a>
    </main>`,
    new URL("https://acme.test/"),
  );
  const picked = pickCrawlLinks(page.links, new URL("https://acme.test/"), 2);
  assert.equal(picked.length, 2);
  assert.equal(picked[0], "https://acme.test/about");
  assert.ok(picked.every((url) => !url.endsWith("acme.test/")));
});

test("pickCrawlLinks returns nothing when every link is the home page", () => {
  const links = [{ url: "https://acme.test/", text: "Home" }];
  assert.deepEqual(pickCrawlLinks(links, new URL("https://acme.test/"), 3), []);
});
