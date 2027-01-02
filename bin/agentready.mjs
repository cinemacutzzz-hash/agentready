#!/usr/bin/env node
// AgentReady CLI launcher.
//
// A packaged install ships compiled JavaScript in dist/ (built by `npm run build:cli`
// before packing). In this repository, before the first build, it runs the TypeScript
// sources directly: Node 22.18+ strips the types itself.
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`AgentReady needs Node 22.18 or newer (you have ${process.versions.node}).`);
  process.exit(1);
}

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const compiled = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
if (existsSync(compiled)) {
  await import("../dist/cli.js");
} else {
  const sources = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  if (!existsSync(sources)) {
    console.error("AgentReady is not built. Run: npm run build:cli");
    process.exit(1);
  }
  await import("../src/cli.ts");
}
