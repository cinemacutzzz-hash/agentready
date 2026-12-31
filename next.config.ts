import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The scan API runs the vendored reference build_network.mjs and needs the
  // browser runtime modules plus the skill templates beside it at request time.
  outputFileTracingIncludes: {
    "/api/scan": ["./vendor/agentify/**/*", "./public/demo/runtime/**/*"],
  },
  // Public files of the agentified demo site are readable from any origin, as the
  // open agentic web spec requires (manifest, network, links).
  async headers() {
    return [
      {
        source: "/demo/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/agent-manifest.json",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/:network(visa_sahayak).network.json",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/links.json",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
};

export default nextConfig;
