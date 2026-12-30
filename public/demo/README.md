# Visa Sahayak — agentified demo portal

A demo citizen-services portal for Tourist, Business and Medical eVisas. It is also a
**conforming open agentic website** (Worldwide Agentic Web MVP Profile 0.3): visitors can
use the page's own forms and buttons, or ask the built-in assistant, which runs in the
visitor's browser on the visitor's own model key.

Everything here is **synthetic demo data**. No real visa is issued, no data leaves the
browser, and no fee is ever charged.

## What's in this folder

| File | What it is |
| --- | --- |
| `index.html`, `styles.css`, `script.js` | The demo portal (plain HTML, CSS and ES modules, no build step) |
| `site.js`, `chat-follow.js` | Mount the assistant in the page (adapted from the reference agentify-website templates) |
| `site-actions.js` | The site's operations as agent tools, with permission scopes |
| `visa_sahayak.hocon` | Source of truth for the agent network (2 agents) |
| `visa_sahayak.network.json` | Built from the HOCON by `build_network.mjs`; do not edit by hand |
| `agent-manifest.json` | Public manifest: networks, router, peer policy, actions |
| `links.json` | Network links (single site, no peers) |
| `agent-mcp.json`, `.well-known/`, `bridge/` | Generated discovery and bridge files |
| `runtime/` | The reference browser runtime, copied unchanged |

## The agent network

- **`visa_assistant`** (front agent): explains eVisas, fees, processing times, documents
  and policies; tracks applications; fills the form; delegates submissions.
- **`visa_applications_officer`**: files one demo application after the visitor confirms.

## Site actions and permission scopes

| Tool | Effect | What it does |
| --- | --- | --- |
| `website_get_portal_state` | read | Services, policies, current form draft and version, today's date, latest submitted demo application |
| `website_search_services` | read | Keyword search across services and policies |
| `website_check_application_status` | read | Track by reference + surname (both must match) |
| `website_fill_application_form` | write | Fill valid fields into the visible form; refuses bad input without changing anything |
| `website_submit_application` | **irreversible** | Files the demo application; the browser asks the visitor to confirm first, with a full summary |

The same methods on `App.page` back the page's own buttons and forms, the agent tools and
the confirmation dialog, so every path follows one set of rules.

## Run locally

From the repo root:

```bash
npm run dev        # or: npm run build && npm run start -- -p 3000
```

Open http://localhost:3000/demo/index.html

To use the assistant, open **AI model settings** in the assistant panel, pick a provider
and paste your own API key (any OpenAI-compatible provider works; the default router is
hosted Otari). The key stays in the browser.

## Rebuild the network after editing `visa_sahayak.hocon`

```bash
node <reference>/skills/agentify-website/scripts/build_network.mjs visa_sahayak.hocon --manifest agent-manifest.json
```

## Conformance check (Stage 1 of the challenge)

```bash
node <reference>/conformance/check_site.mjs http://localhost:3000/demo/index.html --local-site --scripted-only
```

Result on 2026-12-30: **PASS** (all file checks, and all scripted page checks P1/P3/P4/P5/P6).
`P2 page.model` needs a real provider key to run the one real model request:

```bash
CONFORMANCE_GEMINI_API_KEY=... node <reference>/conformance/check_site.mjs https://<deployed-url>/demo/index.html
```

## Tests

```bash
npm test   # tests/demo-logic.test.mjs — 10 tests on App (validation, draft, submit, track)
```

## Credits

The browser runtime is from `cognizant-ai-labs/agentic-web` (Apache 2.0, see
`runtime/LICENSE.txt`). `site.js` and `chat-follow.js` are adapted from that repo's
reference examples. `script.js`, `site-actions.js`, the network and the page are original
for AgentReady.
