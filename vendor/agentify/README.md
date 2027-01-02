# Vendored reference files

These files are copied unchanged from the reference repository
[`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web)
(Apache-2.0, commit `7d00d2b`):

| Path here | Source path in the reference repo |
| --- | --- |
| `scripts/build_network.mjs` | `skills/agentify-website/scripts/build_network.mjs` |
| `templates/agent-manifest.json` | `skills/agentify-website/templates/agent-manifest.json` |
| `templates/content-actions.js` | `skills/agentify-website/templates/content-actions.js` |
| `templates/links.json` | `skills/agentify-website/templates/links.json` |
| `templates/network.hocon` | `skills/agentify-website/templates/network.hocon` |
| `templates/bridge/action-bridge.html` | `skills/agentify-website/templates/bridge/action-bridge.html` |
| `templates/site.js` | `skills/agentify-website/templates/site.js` |
| `templates/assistant.css` | `skills/agentify-website/templates/assistant.css` |
| `templates/assistant-section.html` | `skills/agentify-website/templates/assistant-section.html` |
| `templates/standalone-index.html` | `skills/agentify-website/templates/standalone-index.html` |

`templates/site.js` and `templates/standalone-index.html` are the reference templates and
are not used verbatim: the scanner adapts `site.js` for companion mode (no page script,
read-only actions) and builds its own `index.html` from the same mount points. The
adaptation lives in `src/lib/scan/companion.ts`, and it fails loudly if the template's
expected placeholders are missing.

The browser runtime used by the demo site and copied into CLI bundles lives in
`public/demo/runtime/` (also unchanged from `skills/agentify-website/runtime/`).
