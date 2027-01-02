// AgentReady command line: scan a public website into a runnable companion assistant
// site, and serve the result locally.
//
//   agentready scan <url> [--out <dir>] [--json] [--no-runtime]
//   agentready serve <dir> [--port 4173] [--host 127.0.0.1]

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { cp, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ScanError } from "./lib/scan/fetcher.ts";
import { scanSite } from "./lib/scan/generate.ts";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RUNTIME_SOURCE = path.join(PACKAGE_ROOT, "public", "demo", "runtime");
const DEFAULT_PORT = 4173;
const DEFAULT_HOST = "127.0.0.1";

const HELP = `AgentReady — give any public website an agent layer.

Usage:
  agentready scan <url> [--out <dir>] [--json] [--no-runtime]
  agentready serve <dir> [--port ${DEFAULT_PORT}] [--host ${DEFAULT_HOST}]
  agentready --version | --help

scan
  Reads the home page and up to 4 same-site pages (respects robots.txt, blocks private
  and local addresses), then writes a companion assistant site:
    agent-manifest.json, <network>.hocon, <network>.network.json,
    site-actions.js, site-content.json, index.html, site.js, assistant.css,
    links.json, README.md, discovery files, and the reference runtime/.
  The network is built and checked with the reference build_network.mjs.
  --out <dir>     Folder to write (default: ./<network>-companion).
  --json          Print the full scan result as JSON and write no files.
  --no-runtime    Skip copying the browser runtime (runtime/).

serve
  Serves a scanned folder on this computer with CORS headers for the manifest files.

Examples:
  npx agentready scan https://www.python.org --out ./python-companion
  npx agentready serve ./python-companion
`;

function packageVersion(): string {
  try {
    const raw = readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8");
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

class UsageError extends Error {}

function optionValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) {
    return undefined;
  }
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new UsageError(`${name} needs a value.`);
  }
  return value;
}

function positional(args: string[], withValue: string[] = []): string[] {
  const out: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (withValue.includes(arg)) {
      index += 1;
      continue;
    }
    if (arg.startsWith("--")) {
      continue;
    }
    out.push(arg);
  }
  return out;
}

async function runScan(args: string[]): Promise<number> {
  const url = positional(args, ["--out"])[0];
  if (!url) {
    throw new UsageError("Give a public URL, for example: agentready scan https://example.com");
  }
  const asJson = args.includes("--json");
  const wantRuntime = !args.includes("--no-runtime") && !asJson;
  const outOption = optionValue(args, "--out");

  if (!asJson) {
    process.stdout.write(`Scanning ${url} ...\n`);
  }

  const result = await scanSite(url, { baseDir: PACKAGE_ROOT });

  if (asJson) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return 0;
  }

  const outDir = path.resolve(outOption ?? `${result.network}-companion`);
  let written = 0;
  for (const file of result.files) {
    const target = path.join(outDir, ...file.path.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content, "utf8");
    written += 1;
  }

  let runtimeCopied = false;
  if (wantRuntime) {
    if (!existsSync(RUNTIME_SOURCE)) {
      process.stdout.write("Note: runtime/ was not found in this package, so it was not copied.\n");
    } else {
      await cp(RUNTIME_SOURCE, path.join(outDir, "runtime"), { recursive: true, force: true });
      runtimeCopied = true;
    }
  }

  const warnings = result.validation.warnings;
  const pages = result.site.pages.length;
  const lines = [
    "",
    `Scanned ${result.site.name}`,
    `  URL        ${result.url}`,
    `  Snapshot   ${pages} ${pages === 1 ? "page" : "pages"} on ${result.scannedAt.slice(0, 10)}`,
    `  Network    ${result.network} (front agent ${result.frontAgent})`,
    `  Validated  reference build_network.mjs · 0 errors · ${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}`,
    "",
    `Wrote ${written} files${runtimeCopied ? " + runtime/" : ""} to ${outDir}`,
    "",
    "Next:",
    `  npx agentready serve "${outDir}"`,
    `  Open http://localhost:${DEFAULT_PORT}/ and add your model key in AI model settings.`,
    "",
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
};

function send(response: ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8"): void {
  response.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function handleRequest(root: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const method = request.method ?? "GET";
  if (method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "*",
    });
    response.end();
    return;
  }
  if (method !== "GET" && method !== "HEAD") {
    send(response, 405, "Method not allowed. Use GET.\n");
    return;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  } catch {
    send(response, 400, "Bad request.\n");
    return;
  }

  let target = path.resolve(root, `.${pathname}`);
  if (target !== root && !target.startsWith(root + path.sep)) {
    send(response, 403, "Forbidden.\n");
    return;
  }

  try {
    let info = await stat(target);
    if (info.isDirectory()) {
      target = path.join(target, "index.html");
      info = await stat(target);
    }
    if (!info.isFile()) {
      send(response, 404, "Not found.\n");
      return;
    }
    const body = await readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, {
      "Content-Type": type,
      "Content-Length": body.byteLength,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
    if (method === "HEAD") {
      response.end();
    } else {
      response.end(body);
    }
    process.stdout.write(`  ${method} ${pathname} 200\n`);
  } catch {
    send(response, 404, "Not found.\n");
    process.stdout.write(`  ${method} ${pathname} 404\n`);
  }
}

async function runServe(args: string[]): Promise<number> {
  const input = positional(args, ["--port", "--host"]);
  const dir = input[0];
  if (!dir) {
    throw new UsageError("Give a folder to serve, for example: agentready serve ./example-companion");
  }
  const root = path.resolve(dir);
  if (!existsSync(path.join(root, "index.html"))) {
    throw new UsageError(`${root} has no index.html. Scan a site first, or point at a scanned folder.`);
  }
  const portOption = optionValue(args, "--port");
  const port = portOption ? Number(portOption) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new UsageError("--port must be a whole number from 1 to 65535.");
  }
  const host = optionValue(args, "--host") ?? DEFAULT_HOST;

  const server = createServer((request, response) => {
    handleRequest(root, request, response).catch((error) => {
      console.error("Request failed:", error);
      if (!response.headersSent) {
        send(response, 500, "Server error.\n");
      } else {
        response.end();
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") {
        reject(new UsageError(`Port ${port} is already in use. Pick another with --port <n>.`));
      } else {
        reject(error);
      }
    });
    server.listen(port, host, () => resolve());
  });

  const shownHost = host === "127.0.0.1" || host === "0.0.0.0" ? "localhost" : host;
  process.stdout.write(
    `Serving ${root}\n  http://${shownHost}:${port}/\n\nPress Ctrl+C to stop.\n`,
  );

  await new Promise<void>((resolve) => {
    const stop = () => {
      server.close(() => resolve());
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  return 0;
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h" || command === "help") {
    process.stdout.write(HELP);
    return 0;
  }
  if (command === "--version" || command === "-v") {
    process.stdout.write(`${packageVersion()}\n`);
    return 0;
  }
  if (command === "scan") {
    return runScan(rest);
  }
  if (command === "serve") {
    return runServe(rest);
  }
  throw new UsageError(`Unknown command "${command}". Run agentready --help.`);
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    if (error instanceof UsageError) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 2;
      return;
    }
    if (error instanceof ScanError) {
      process.stderr.write(`Scan failed: ${error.message}\n`);
      process.exitCode = 1;
      return;
    }
    process.stderr.write(`Failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
