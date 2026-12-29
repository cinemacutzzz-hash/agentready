# AgentReady

**Give it any website link, and it builds the agent layer for that site so AI agents can understand the site and do tasks on it.**

AgentReady is an open-source toolkit and live playground for the open agentic web. It is built for the Open Agentic Web Challenge (Cognizant, Devpost).

> Status: kickoff skeleton (Dec 29, 2026). The scanner, library, demo site and Inspector agent land over the next build blocks. Submit target: Jan 5, 2027.
>
> Submission checklist (tick before submitting): [docs/submission-checklist.md](./docs/submission-checklist.md)

## The problem

AI agents can read a web page, but most websites give them nothing structured to work with. There is no standard way to say: here is what this site offers, here is what an agent is allowed to do, and here is how to call it safely. Agents guess. Websites stay locked away behind human-only pages.

## What AgentReady does

1. **Scan** any website URL and generate its agent layer:
   - `/.well-known/agent.json` — what the site offers, allowed actions, how to call them
   - `llms.txt` plus clean markdown pages
   - a machine-readable action schema
2. **Safe actions library** — a small TypeScript library that exposes actions (search, get info, submit a form) with explicit permission scopes.
3. **Demo site** — a citizen services / eVisa style portal wired to its generated agent layer.
4. **Agent Inspector** — a chat where an AI agent discovers the demo site, reads its manifest, and completes a real task end to end.
5. **CLI / export** — so another developer can run AgentReady on their own site.

## Routes (current skeleton)

| Route | What it is |
| --- | --- |
| `/` | Landing page |
| `/scan` | Scan page: paste a URL, call `POST /api/scan` |
| `/demo` | Demo citizen services site |
| `/inspector` | Agent Inspector chat |
| `POST /api/scan` | Stub today; real URL fetch + generator lands next |

## Quickstart

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Stack

TypeScript, Next.js (App Router), Node, an LLM API for the Inspector agent, hosted on Vercel or Cloudflare.

## License

MIT. See [LICENSE](./LICENSE).
