// Tests for the companion bundle builders and the CLI shell.
// Run: npm test   (Node 24 strips the TypeScript types directly)
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildBundleReadme,
  buildCompanionIndex,
  buildCompanionSiteJs,
  buildLinksJson,
  escapeHtml,
} from "../src/lib/scan/companion.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE_SITE_JS = readFileSync(path.join(ROOT, "vendor", "agentify", "templates", "site.js"), "utf8");
const CLI = path.join(ROOT, "bin", "agentready.mjs");

const INFO = {
  siteName: "Acme Widgets",
  host: "acme.test",
  homeUrl: "https://acme.test/",
  snapshotDate: "2027-01-02",
  networkName: "acme_test",
  pageCount: 3,
  sampleQuery: "What does Acme Widgets sell?",
};

test("escapeHtml escapes markup and quotes", () => {
  assert.equal(escapeHtml(`<img src="x" onerror='a'> & more`), "&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt; &amp; more");
});

test("buildCompanionIndex fills the page and escapes site text", () => {
  const html = buildCompanionIndex({
    ...INFO,
    siteName: `Bob's <Widgets> & Co`,
    homeUrl: "https://acme.test/home?a=1&b=2",
  });
  assert.match(html, /<title>Bob&#39;s &lt;Widgets&gt; &amp; Co assistant<\/title>/);
  assert.match(html, /<h1>Ask Bob&#39;s &lt;Widgets&gt; &amp; Co<\/h1>/);
  assert.ok(html.includes('href="https://acme.test/home?a=1&amp;b=2"'));
  assert.ok(html.includes("saved on 2027-01-02"));
  assert.ok(html.includes("3 pages"));
  // The runtime mount points site.js relies on.
  for (const id of ['id="assistant"', 'id="assistant-status"', 'id="agent-app"', 'data-ns-slot="chat"', 'data-ns-slot="settings"']) {
    assert.ok(html.includes(id), `missing ${id}`);
  }
  assert.ok(html.includes('src="site.js"'));
  assert.ok(html.includes('href="assistant.css"'));
  assert.ok(!/TODO/.test(html));
});

test("buildCompanionIndex replaces a non-http home URL with a safe fallback", () => {
  const html = buildCompanionIndex({ ...INFO, homeUrl: "javascript:alert(1)" });
  assert.ok(html.includes('href="https://example.com/"'));
  assert.ok(!html.includes("javascript:"));
});

test("buildCompanionIndex says 1 page for a one-page site", () => {
  const html = buildCompanionIndex({ ...INFO, pageCount: 1 });
  assert.ok(html.includes("(1 page)"));
});

test("buildCompanionSiteJs adapts the reference template for companion mode", () => {
  const code = buildCompanionSiteJs(TEMPLATE_SITE_JS, INFO);
  assert.ok(!/\bTODO\b/.test(code), "no TODO may remain");
  assert.ok(!code.includes('from "./script.js"'), "companion mode has no page script import");
  assert.ok(!code.includes("App.page"), "companion mode does not touch a page object");
  assert.ok(code.includes("static DIALOGS = {};"));
  assert.ok(code.includes("2027-01-02"));
  assert.ok(code.includes("Acme Widgets"));
  // The generated module must parse as JavaScript.
  const dir = mkdtempSync(path.join(os.tmpdir(), "agentready-sitejs-"));
  try {
    const file = path.join(dir, "site.js");
    writeFileSync(file, code);
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("buildCompanionSiteJs refuses a template that changed underneath it", () => {
  assert.throws(() => buildCompanionSiteJs("// empty\n", INFO), /site\.js template changed/);
});

test("buildBundleReadme lists the bundle, the run steps and any warnings", () => {
  const readme = buildBundleReadme(INFO, ["Page /slow timed out"]);
  assert.ok(readme.includes("# Acme Widgets companion assistant"));
  assert.ok(readme.includes("https://acme.test/"));
  assert.ok(readme.includes("acme_test.network.json"));
  assert.ok(readme.includes("npx agentready serve"));
  assert.ok(readme.includes("What does Acme Widgets sell?"));
  assert.ok(readme.includes("## Build warnings"));
  assert.ok(readme.includes("- Page /slow timed out"));
  const clean = buildBundleReadme(INFO, []);
  assert.ok(!clean.includes("## Build warnings"));
});

test("buildLinksJson names the scanned network", () => {
  assert.deepEqual(JSON.parse(buildLinksJson("acme_test")), {
    version: 1,
    networks: { acme_test: {} },
  });
});

test("CLI answers --version and --help", () => {
  const version = spawnSync(process.execPath, [CLI, "--version"], { encoding: "utf8" });
  assert.equal(version.status, 0);
  assert.equal(version.stdout.trim(), "0.1.0");

  const help = spawnSync(process.execPath, [CLI, "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /agentready scan <url>/);
  assert.match(help.stdout, /agentready serve <dir>/);
});

test("CLI exits 2 with a clear message for usage mistakes", () => {
  const missingUrl = spawnSync(process.execPath, [CLI, "scan"], { encoding: "utf8" });
  assert.equal(missingUrl.status, 2);
  assert.match(missingUrl.stderr, /Give a public URL/);

  const unknown = spawnSync(process.execPath, [CLI, "frobnicate"], { encoding: "utf8" });
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /Unknown command/);

  const noDir = spawnSync(process.execPath, [CLI, "serve"], { encoding: "utf8" });
  assert.equal(noDir.status, 2);
  assert.match(noDir.stderr, /Give a folder to serve/);
});

test("CLI scan refuses a bad URL before touching the network", () => {
  const bad = spawnSync(process.execPath, [CLI, "scan", "ftp://example.com/file"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Scan failed/);
});
