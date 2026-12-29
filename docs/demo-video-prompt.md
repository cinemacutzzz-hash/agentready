# AgentReady — 3-minute demo video prompt

Paste the block below into your AI video/editing agent, together with the real screen recordings listed at the bottom.

Before recording, replace the 3 bracketed fields: `[HOSTED_URL]`, `[SCAN_COMMAND]`, `[TASK]`.

---

## Prompt

You are producing the official demo video for **AgentReady**, an open-source project entered in the Open Agentic Web Challenge (Cognizant, on Devpost).

### Hard facts (use exactly; never invent)
- Name: AgentReady. One line: "Give it any website link, and it builds the agent layer for that site so AI agents can understand the site and do tasks on it."
- Builder: Jwalanth Sai Teja Mahanti, solo builder, B.Tech CSE (Data Science), Aditya University, Visakhapatnam, India.
- Repo: https://github.com/cinemacutzzz-hash/agentready (public, MIT license at the root)
- Live demo: [HOSTED_URL]
- What a scan generates: `/.well-known/agent.json` (what the site offers, allowed actions, how to call them), `llms.txt` plus clean markdown pages, and a machine-readable action schema. Safe actions (search, get info, submit a form) are exposed through a small TypeScript library with explicit permission scopes.
- Demo site: a citizen services / eVisa style portal wired to its generated agent layer.
- Agent Inspector: a chat where an AI agent discovers the demo site, reads its manifest, and completes a real task end to end.
- Command shown for scanning: `[SCAN_COMMAND]`
- Task shown in the Inspector: `[TASK]`

### Format
- 16:9, 1920x1080, MP4 (H.264 + AAC), 30 fps. Total runtime 2:45 to 3:00 max.
- Tone: calm, confident, technical. No hype, no buzzwords, no filler.
- Look: match the AgentReady app. White background, zinc-900 text, blue accent #2563eb, Geist sans for text, monospace for files, commands and JSON. Slow, visible cursor. Zoom-ins on key lines. Cut dead time.
- Burned-in English captions (high contrast, max 2 lines). Clear natural voiceover. Background music quiet, no vocals, royalty-free or none.
- Use ONLY the real screen recordings and screenshots attached. Do not fabricate UI, terminal output, JSON, or results. If a clip is missing, insert a clearly labeled placeholder instead of inventing one.

### Structure and script

**0:00–0:15 — HOOK**
- Visual: a web page, with text being read by an "agent" highlight.
- VO: "AI agents can read any web page. But most websites give them nothing structured to work with. So agents guess."
- On-screen: "Agents can read the web. They can't trust it."

**0:15–0:35 — THE IDEA**
- Visual: AgentReady landing page; the one-line pitch highlighted.
- VO: "This is AgentReady. Give it any website link, and it builds the agent layer for that site, so agents can understand it and act on it, with permission."
- On-screen: "AgentReady — the agent layer for any website" and "Open source · MIT".

**0:35–1:20 — SCAN A REAL SITE IN ONE COMMAND**
- Visual: terminal runs `[SCAN_COMMAND]` on a real website. Then each generated file opens in turn: `/.well-known/agent.json`, `llms.txt`, a markdown page, the action schema. Zoom on the allowed actions and permission scopes.
- VO: "One command. AgentReady reads the site and drafts three things. An agent manifest at dot well-known slash agent dot json: what the site offers, which actions are allowed, and how to call them. Clean llms dot txt and markdown pages. And a typed action schema with explicit permission scopes."
- On-screen labels as each file appears. Show the real command and the real output.

**1:20–2:05 — INSPECTOR COMPLETES A REAL TASK**
- Visual: Agent Inspector chat and the demo citizen services site side by side. Type `[TASK]`. Show the steps: discovers the demo site, fetches its manifest, reads allowed actions, uses the scoped action, result appears on the demo site and is confirmed in chat.
- VO: "Now watch an agent use it. The demo site is a citizen services portal. I ask the Inspector to apply for a tourist eVisa. It discovers the site's manifest. It reads which actions are allowed. It calls the permitted form action, and the application is filed. No scraping. No guessing. Explicit permission at every step."
- Show the real result only.

**2:05–2:35 — USE IT ON YOUR OWN SITE**
- Visual: GitHub repo page with the MIT LICENSE at the root and the README, then terminal install command and the generated folder tree.
- VO: "AgentReady is open source under the MIT license. Another developer can point it at their own site in one command, or add the library and expose safe actions with permission scopes. The repo has the CLI, the library, the demo site, and the spec."
- On-screen: repo URL and install command.

**2:35–2:55 — CLOSE**
- Visual: landing page again, then end card with repo URL and live demo URL.
- VO: "The open agentic web needs more than clever agents. It needs websites that speak to them. AgentReady is a small, open building block toward that. Scan a site. Read the manifest. Let agents help."
- On-screen end card: "AgentReady · MIT · github.com/cinemacutzzz-hash/agentready · [HOSTED_URL]"

### Rules
- Every claim must match the real product. No blockchain, no made-up numbers, no fake logos or endorsements.
- Audio: warm, natural AI voice, moderate pace. Leave a short beat after each section.
- Captions: large, high contrast, max 2 lines, synced to the voiceover.
- Deliver: final MP4, SRT captions, and the full voiceover script with timestamps.

---

## What to record on video day (real footage)

1. Terminal: running `[SCAN_COMMAND]` on a real website, and the generated files.
2. Browser: `/scan` page and the generated manifest rendered.
3. Browser: demo site + Inspector completing `[TASK]`.
4. Browser: GitHub repo page (LICENSE visible) + install command for another dev.
5. Browser: landing page and hosted demo URL.

Tip: never ask a text-to-video model to draw UI. It garbles text. Record real screen footage; let AI do voiceover, captions, music, motion and editing.
