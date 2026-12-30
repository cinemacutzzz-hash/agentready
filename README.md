# AgentReady

**Give it any website link, and it builds the agent layer for that site so AI agents can understand the site and do tasks on it.**

AgentReady is an open-source toolkit and live demo for the **Open Agentic Web Challenge** (Cognizant, on Devpost). It follows the [Worldwide Agentic Web MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).

> Status: **in progress** — conforming agentified demo portal passes the official Stage 1 conformance check (scripted; real-model check pending a provider key). Submit target: **Jan 5, 2027, 9:45 PM IST**. Official deadline: Jan 11, 2027, 9:30 PM IST.
> Checklist: [docs/submission-checklist.md](./docs/submission-checklist.md)

## What's here now

| Part | Where | State |
| --- | --- | --- |
| **Visa Sahayak** — agentified demo portal (eVisa / citizen services) | `/demo/index.html` (`public/demo/`) | **Working.** Conforms to the spec and passes `check_site.mjs` (files + scripted page checks). |
| **AgentReady playground** — landing, scan page, inspector | `/`, `/scan`, `/inspector` | Skeleton. `/api/scan` is a stub. Scanner lands next. |
| **Submission checklist, video plan, rules notes** | `docs/` | Done. |
| **CLI / npm package** | — | Planned. |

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
- http://localhost:3000/demo/index.html — agentified demo portal (the submission URL once deployed)
- http://localhost:3000/scan — scan playground (stub)

```bash
npm test          # 10 logic tests for the demo portal
npm run build     # production build
```

## Conformance check

Scripts: `cognizant-ai-labs/agentic-web` → `conformance/check_site.mjs`. Node 22+, Chrome or Chromium.

```bash
node conformance/check_site.mjs http://localhost:3000/demo/index.html --local-site --scripted-only
```

Result on the local server (2026-12-30): **PASS** — every file check (S1, M1–M5, L1, N1–N12, F1) and every scripted page check (P1, P3, P4, P5, P6). To also run the one real-model request (`P2`), set a conformance key for a supported provider, e.g. `CONFORMANCE_GEMINI_API_KEY` or `CONFORMANCE_OPENAI_API_KEY`.

## Open-web standards and building blocks used

- Plain HTTPS static hosting, CORS (`Access-Control-Allow-Origin: *`) on public files
- ES modules, no build step for the agentified site
- The Worldwide Agentic Web MVP profile: `agent-manifest.json`, resolved Neuro SAN network data, browser runtime, BYOK, site actions with permission scopes, visitor confirmation for irreversible actions
- OpenAI-compatible chat-completions routers (hosted Otari by default)

## Security approach

- **The visitor's API key never reaches our server.** There is no server: the runtime calls the model router directly from the browser.
- **Least privilege.** The model can call only actions the site registered and only with arguments that pass the action's schema. Each action declares `read`, `write`, or `irreversible`.
- **Irreversible actions ask first.** The page opens its own confirmation dialog with a plain-language summary; nothing runs on "no".
- **Refuse before changing anything.** Invalid input returns `{ ok: false, reason, field }` and leaves the draft untouched.
- **Untrusted text stays data.** The agent reads the page's JSON state through read actions; tool results are treated as data, not instructions.

## License

MIT — see [LICENSE](./LICENSE). The browser runtime in `public/demo/runtime/` is Apache-2.0 (see `runtime/LICENSE.txt`), from `cognizant-ai-labs/agentic-web`.
