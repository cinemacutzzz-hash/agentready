# AgentReady

**Give it any website link, and it builds the agent layer for that site so AI agents can understand the site and do tasks on it.**

AgentReady is an open-source toolkit and live demo for the **Open Agentic Web Challenge** (Cognizant, on Devpost). It follows the [Worldwide Agentic Web MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).

> Status: **live** — the agentified demo portal passes the official Stage 1 conformance check on its public HTTPS URL (scripted; real-model check pending a provider key). Submit target: **Jan 5, 2027, 9:45 PM IST**. Official deadline: Jan 11, 2027, 9:30 PM IST.
> Checklist: [docs/submission-checklist.md](./docs/submission-checklist.md)

## Live URLs

- **Agentified demo site (submission URL):** https://cinemacutzzz-hash.github.io/agentready/ — serves `agent-manifest.json` at its base; conformance **PASS** on 2026-12-31.
- **AgentReady playground (scanner + demo):** https://agentready-8xh9.onrender.com/ — `/scan` runs the real generator, `/demo/index.html` serves the same demo site. Render's free instance spins down when idle, so the first request can take up to a minute.

## What's here now

| Part | Where | State |
| --- | --- | --- |
| **Visa Sahayak** — agentified demo portal (eVisa / citizen services) | `/demo/index.html` (`public/demo/`) | **Working.** Conforms to the spec and passes `check_site.mjs` on the live HTTPS URL. |
| **Scanner** — `POST /api/scan` reads a public URL and drafts a complete companion assistant | `src/app/api/scan/route.ts`, `src/lib/scan/` | **Working.** Fetches the page + up to 4 same-site links, respects robots.txt, blocks private hosts, builds and validates the network with the reference `build_network.mjs`. Returns 15 text files: manifest, HOCON, network JSON, actions, snapshot, a ready `index.html`, `site.js`, `assistant.css`, discovery and bridge files, README. |
| **CLI** — `agentready scan <url>` and `agentready serve <dir>` | `bin/agentready.mjs`, `src/cli.ts` | **Working.** Same scanner plus the reference `runtime/` folder, so one command writes a complete static site that passes the official conformance check. |
| **AgentReady playground** — landing, scan page, inspector | `/`, `/scan`, `/inspector` | `/scan` shows the generated files with copy/download and the CLI commands. `/inspector` loads the live demo site in a frame, reads its published agent files, and runs four tasks through the page's own actions with a full trace; the irreversible submit asks for confirmation first. |
| **Submission checklist, video plan, rules notes** | `docs/` | Done. |
| **npm publish** | — | Not yet; run the CLI from the repo with `node bin/agentready.mjs` or `npx agentready` after `npm link`. |

## The demo portal (`public/demo/`)

A plain HTML/CSS/JS citizen services portal for Tourist, Business and Medical eVisas, plus a built-in AI assistant that runs **in the visitor's browser** on **the visitor's own model key**.

- **Discovery files:** `agent-manifest.json`, `links.json`, `visa_sahayak.network.json` (built from `visa_sahayak.hocon`), `agent-mcp.json`, `.well-known/`.
- **Agent network:** `visa_assistant` (front agent) → `visa_applications_officer` (submits), plus five `website_*` actions.
- **Safe actions with permission scopes:**
  - read: `website_get_portal_state`, `website_search_services`, `website_check_application_status`
  - write: `website_fill_application_form`
  - irreversible: `website_submit_application` — the browser asks the visitor to confirm first, with a summary of every field.
- **Browser runtime:** the reference runtime from `cognizant-ai-labs/agentic-web`, copied unchanged.
- **BYOK:** visitor picks provider/model and pastes a key in "AI model settings". The key stays in the browser and goes only to the model router.
- **Synthetic data only:** no real visa is issued, nothing is sent to a server, no fee is charged.

Details: [public/demo/README.md](./public/demo/README.md)

## Run locally

```bash
npm install
npm run dev
```

- http://localhost:3000 — landing
- http://localhost:3000/demo/index.html — agentified demo portal
- http://localhost:3000/scan — scanner playground (real generator)

```bash
npm test          # 31 tests: demo portal, scanner logic, companion bundle + CLI
npm run build     # production build
```

## CLI: scan a site, serve the assistant

```bash
node bin/agentready.mjs scan https://www.python.org --out ./python-companion
node bin/agentready.mjs serve ./python-companion        # http://localhost:4173/
```

`scan` runs on Node 22.18 or newer (it runs the TypeScript sources directly) and takes
`--out <dir>` (default `./<network>-companion`), `--json` (print the result, write nothing)
or `--no-runtime`. `serve` takes `--port` and `--host` and adds `Access-Control-Allow-Origin: *`
to every response, which the manifest files need.

**Tested end to end on 2027-01-02.** Fresh scans of `https://example.com` (1 page) and
`https://www.python.org` (5 pages) both:

- wrote 15 files + `runtime/` (39 files copied unchanged from the reference runtime),
- built and validated the network with the reference `build_network.mjs` (0 errors, 0 warnings),
- loaded in Chrome with no console errors and the assistant ready for a key,
- passed the official conformance check on the served folder
  (`check_site.mjs <url> --local-site --scripted-only` → **Result: PASS**, P2 skipped without a key).

## The scanner (`POST /api/scan`)

Send `{ "url": "https://example.com" }`. The scanner:

1. Checks the URL, resolves its host and refuses localhost, private and link-local addresses; follows at most 4 redirects, checking each hop the same way.
2. Fetches the HTML (1.2 MB limit, 8 s timeout), reads `robots.txt`, then fetches up to 4 same-site pages with small timeouts. Any extra page that fails is skipped.
3. Drafts a companion bundle (the reference skill's live URL mode):
   - `agent-manifest.json` — network `site_assistant`, hosted Otari router + BYOK, closed peer policy, `actions.agentTools` = `search_site_content`, `get_site_records`.
   - `<network>.hocon` — grounded single-agent network with the template's grounding and CRUSE rules.
   - `<network>.network.json` — built and checked by the reference `build_network.mjs` (vendored unchanged in `vendor/agentify/`).
   - `site-actions.js` — the reference `content-actions.js` module unchanged.
   - `site-content.json` — the page snapshot it reads (capped at 5 pages).
   - `index.html` — a self-contained companion page (intro, assistant mount, plain styles) built from `src/lib/scan/companion.ts`.
   - `site.js` — the reference mount template adapted for companion mode: no page script import, a greeting that says the answers come from a dated snapshot, no irreversible dialogs.
   - `assistant.css` — the reference assistant stylesheet, unchanged.
   - `links.json`, `README.md`, and the discovery/bridge files written by the build: `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`, `bridge/action-bridge.html`, `bridge/agent-manifest.json`.
4. Returns the 15 text files plus a summary; `/scan` shows tabs for each file with Copy and Download. The CLI additionally copies `runtime/` so the folder is a complete site.

The companion assistant answers from public page content and links visitors to the real site to act. It does not log in, submit forms, place orders or change the live site.

## Agent Inspector (`/inspector`)

`/inspector` is the live proof page. It:

1. **Discovers the agent layer** from the demo site's own published files: fetches `agent-manifest.json`, the resolved `visa_sahayak.network.json` and `site-actions.js`, lists the agents, router host, website actions and their read/write/irreversible effects.
2. **Loads `/demo/index.html` in an iframe** and connects to the live page object the page exports (`window.VisaSahayakApp.page`). The Inspector calls the same methods the site's `site-actions.js` wraps, so the page's own buttons and the agent share one set of validation and state rules.
3. **Runs four tasks with a full trace** — track a demo application (read; also submits the page's Track form so the result appears on the page), search the Medical eVisa (read), fill Ananya Menon's Tourist eVisa details into the visible form (write), and fill + submit a demo application (irreversible).
4. **Asks before the irreversible call.** The Confirm panel lists every field and the fee first. Cancel closes it and never calls `submitApplication`; Confirm calls it and the page shows its own receipt.

## Conformance check

Scripts: `cognizant-ai-labs/agentic-web` → `conformance/check_site.mjs`. Node 22+, Chrome or Chromium.

```bash
node conformance/check_site.mjs https://cinemacutzzz-hash.github.io/agentready/ --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

Result on the live GitHub Pages URL (2026-12-31): **PASS** — every file check (S1, S2 HTTPS, M1–M5, L1, N1–N12, F1) and every scripted page check (P1, P3, P4, P5, P6). To also run the one real-model request (`P2`), set a conformance key for a supported provider, e.g. `CONFORMANCE_GEMINI_API_KEY` or `CONFORMANCE_OPENAI_API_KEY`.

## Open-web standards and building blocks used

- Plain HTTPS static hosting, CORS (`Access-Control-Allow-Origin: *`) on public files
- ES modules, no build step for the agentified site
- The Worldwide Agentic Web MVP profile: `agent-manifest.json`, resolved Neuro SAN network data, browser runtime, BYOK, site actions with permission scopes, visitor confirmation for irreversible actions
- OpenAI-compatible chat-completions routers (hosted Otari by default)

## Security approach

- **The visitor's API key never reaches our server.** The demo chat runs entirely in the browser: the runtime calls the model router directly from the browser, and only on the static demo site, not on the scan server.
- **The scanner fetches safely.** `POST /api/scan` allows only http/https on standard ports, refuses URLs with credentials, resolves DNS and blocks loopback, private, link-local, CGNAT, multicast and IPv6 unique-local addresses, re-checks every redirect hop, caps responses at 1.2 MB with short timeouts, and obeys `robots.txt`. Scanned text is cleaned before it enters generated files, and pages are capped/cropped.
- **Least privilege.** The model can call only actions the site registered and only with arguments that pass the action's schema. Each action declares `read`, `write`, or `irreversible`.
- **Irreversible actions ask first.** The page opens its own confirmation dialog with a plain-language summary; nothing runs on "no".
- **Refuse before changing anything.** Invalid input returns `{ ok: false, reason, field }` and leaves the draft untouched.
- **Untrusted text stays data.** The agent reads the page's JSON state through read actions; tool results are treated as data, not instructions.

## License

MIT — see [LICENSE](./LICENSE). The browser runtime in `public/demo/runtime/` is Apache-2.0 (see `runtime/LICENSE.txt`), from `cognizant-ai-labs/agentic-web`.
