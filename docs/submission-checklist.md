# AgentReady — Submission Checklist (Open Agentic Web Challenge)

- **Official deadline:** Mon Jan 11, 2027, 9:30 PM IST (8:00 AM PST / 16:00 UTC)
- **My submit target:** Tue Jan 5, 2027, 9:45 PM IST (block 7:15–9:45 PM IST)
- **Safety net:** Jan 11, 9:00 AM IST final verification; keep site live Jan 11 → at least Jan 18
- **Full requirements:** `C:\Users\TEJA\opencode-vault\Brain\Projects\Open Agentic Web Challenge - Official Requirements.md`

Tick every box before pressing Submit. Re-tick A after ANY site change.

---

## A. Site is a conforming open agentic website (Stage 1 = automated pass/fail)

- [x] Submitted URL is public HTTPS and serves `agent-manifest.json` at its base (if agents live on a sub-page, submit that exact page). Check: open `<URL>/agent-manifest.json` in a browser. **Live URL: `https://cinemacutzzz-hash.github.io/agentready/`** (GitHub Pages, branch `gh-pages`, 2026-12-31). Playground mirror: `https://agentready-8xh9.onrender.com/demo/index.html` (spins down when idle).
- [x] `agent-manifest.json` has `networks` (`name`, `front_man`, `hocon`), a router for running on a model, and peer policy if peers are used. Valid JSON.
- [x] Manifest and every network file are public with `Access-Control-Allow-Origin: *`.
- [x] Resolved network file `<name>.network.json` is reachable, data-only (no `${}` substitutions, no local paths), agents have unique names + instructions, tool references resolve, grounded capability present with `website_*` tools.
- [x] Site has actions listed in the manifest under `actions.agentTools` (name, purpose, JSON Schema, effect read/write/irreversible).
- [x] Reference browser runtime runs the network IN THE BROWSER (not on our server).
- [ ] Chat interface on the submitted URL works end to end and completes the real task. *(scripted path passes; one real-model run pending a provider key — see P2 below)*
- [x] BYOK panel: visitor can enter their own key; key goes ONLY to the provider/router, never to our server. Any OpenAI-compatible provider accepted.
- [x] No-key path still runs the network instructions (scripted/fallback/demo) and still lets a visitor enter a key to run on an LLM.
- [x] Irreversible action asks the visitor to confirm first; "no" runs nothing. Read actions run without confirm.
- [x] No API keys anywhere in published files, page source or scripts (F1 check).
- [ ] `node conformance/check_site.mjs https://<submitted-url>/` → **PASS** (file checks + Chrome page checks, with a provider key set for the real-model request). **2026-12-31: PASS with `--scripted-only` equivalent (no key set) — S1, S2, M1–M5, L1, N1–N12, F1, P1, P3, P4, P5, P6 all PASS; P2 skipped (no key). Re-run with a real key before submit.**
- [ ] Re-run conformance AFTER the final deploy and AFTER any change (no "test" changes left behind).
- [x] Agent Inspector (`/inspector`) tested end to end on 2027-01-01: discovers the demo site's published files, runs 4 tasks through the page's own action methods, confirms the irreversible submit first (Cancel calls nothing; Confirm files a demo application and the page shows its receipt). `npm test` 20/20 (10 demo portal + 10 scanner logic).
- [x] Generator end-to-end on real sites (2027-01-02): `node bin/agentready.mjs scan <url> --out <dir>` writes a complete companion assistant site (15 files + `runtime/`), `serve` hosts it, and the official conformance check on the served folder gives **Result: PASS** (`--local-site --scripted-only`; P2 skipped without a key) for fresh scans of `example.com` and `www.python.org`. Packaged install works (`npm pack` → `npm install ./agentready-0.1.0.tgz` → `npx agentready scan`). `npm test` **31/31**.

## B. Product and write-up

- [ ] Demo site complete: real task end to end on the submitted URL (eVisa apply with confirm + result).
- [ ] Persona switch labelled if two roles are shown; synthetic data labelled as demo.
- [ ] All repo work pushed; public GitHub repo with MIT LICENSE at root; README final (problem, how it works, spec files, run locally, what's next).
- [ ] Text description (for Devpost): problem, what it does, how it uses the open agentic web spec, security approach, community tool (AgentReady generator + playground).
- [ ] Security approach written down: key never leaves browser, fail closed, action scopes, confirm before irreversible.

## C. Video

- [ ] Final video **under 2:00** (target 1:50–1:58).
- [ ] Real footage of the live site working in a browser.
- [ ] My own voice explaining the project (no AI voice).
- [ ] English captions burned in.
- [ ] No copyrighted music, no third-party trademarks/logos.
- [ ] Uploaded to YouTube as **Public**; link copied.
- [ ] Video prompt: `docs/demo-video-prompt.md` (fill `[HOSTED_URL]` and `[TASK]`).

## D. Devpost form

- [ ] Open https://cognizant-agenticweb.devpost.com/ → "My projects" → submit to Open Agentic Web Challenge.
- [ ] Project name + short tagline.
- [ ] Live site URL (the one serving `agent-manifest.json`).
- [ ] YouTube video URL.
- [ ] Text description pasted.
- [ ] Screenshots uploaded.
- [ ] Built with: Next.js, TypeScript, Node, reference agent runtime, LLM router.
- [ ] GitHub repo URL.
- [ ] Otari: if used, Otari account email + 1–2 sentences on a problem faced + how it could improve.
- [ ] Save draft → preview → **Submit** → confirm "Submitted" is shown and confirmation email arrives.

## E. After submit (do not skip)

- [ ] Site stays live and unchanged from Jan 11 through at least Jan 18.
- [ ] `curl -s https://<submitted-url>/agent-manifest.json` returns 200.
- [ ] Conformance PASS re-run one last time on Jan 11.
- [ ] Winners announced around Jan 19, 9:30 PM IST.
