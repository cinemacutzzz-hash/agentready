# AgentReady — demo video plan + AI editing prompt

Official rules this follows (read 2026-12-29):
- **Under 2 minutes.** Judges are not required to watch past 2:00.
- Real footage of the project **running in a browser**.
- **The entrant explains the project in their own voice.** Not an AI voice. (FAQ: slides, zoom-ins, screenshots, sped-up waits, a voice-over tool and AI dubbing are editing aids only.)
- Uploaded publicly to **YouTube**; link on the Devpost form.
- No third-party trademarks, no copyrighted music. Use no music or a royalty-free track.
- A concept video or AI-generated footage of the site does not count.

So: **you record your voice and the screen. AI only edits.**

---

## Prompt for the AI editing assistant

Paste this with your raw screen recordings and your recorded voiceover.

```
You are the editing assistant for a 2-minute demo video. You do NOT write or generate the narrator's voice. The voiceover is recorded by the entrant (Jwalanth Sai Teja Mahanti). You cut, caption, zoom and lay out.

PROJECT FACTS (never invent beyond these)
- Name: AgentReady. Open-source (MIT) toolkit + live demo for the Open Agentic Web Challenge (Cognizant, on Devpost).
- One line: give it any website link, and it builds the agent layer for that site so AI agents can understand the site and do tasks on it.
- Repo: https://github.com/cinemacutzzz-hash/agentready
- Live demo: [HOSTED_URL]
- The demo site is a citizen services / eVisa portal that is itself a conforming open agentic website: it serves /agent-manifest.json, a resolved agent network file, a browser runtime, a chat interface with a "use your own key" (BYOK) option, and safe site actions (search, get info, submit a form) with permission scopes. Irreversible actions ask the visitor first.
- AgentReady's generator scans a website and drafts that agent layer, then validates it with the official conformance check and the reference network builder.
- Nothing on screen may be fabricated. Use only the real recordings provided.

FORMAT
- 1920x1080, 30 fps, MP4 (H.264 + AAC). Final runtime 1:50 to 1:58, hard cap 2:00.
- Tone: calm, clear, technical. No hype, no buzzwords.
- Match the app look: white background, zinc-900 text, blue #2563eb accent, Geist sans for text, monospace for files, commands and JSON.
- Burned-in English captions, max 2 lines, high contrast, synced to the entrant's voice.
- Zoom on key lines. Cut dead air. If you speed up a wait, label it "sped up".
- Background music: none, or a quiet royalty-free track with no vocals and no attribution requirement.
- No third-party logos or trademarks on screen (blur browser bookmarks, extension icons, other tabs).

EDIT STRUCTURE (use the entrant's recorded voice; timings are targets)

0:00–0:08  HOOK
- Visual: a plain web page with text being highlighted as if an agent is reading it.
- Entrant VO (their own words are fine, keep the point): "AI agents can read any web page. But most websites give them nothing structured to work with. So agents guess."

0:08–0:28  WHAT WE BUILT
- Visual: [HOSTED_URL] landing page and the demo site.
- Entrant VO: "This is AgentReady. Give it any website link and it builds the agent layer for that site: what the site offers, which actions are allowed, and how an agent can call them safely. And this demo site is the proof: a citizen services portal that agents can actually use."

0:28–1:15  LIVE DEMO — AGENT COMPLETES A REAL TASK
- Visual: the demo site in the browser. The chat panel. Entrant types the task: [TASK]. Show: the agent reads the site's manifest and actions, calls the allowed read action, then asks the visitor to confirm before the irreversible submit. Show the confirmation and the result on the page. Then show the BYOK panel: visitor picks a provider/model and pastes their own key; the key stays in the browser.
- Entrant VO: keep it short and factual over the demo. Point at: the manifest, the action call, the confirm question before anything irreversible, the real result, and the key staying in the browser.
- Do not speed through the confirm prompt. Let it breathe.

1:15–1:38  UNDER THE HOOD + USE IT ON YOUR OWN SITE
- Visual: browser shows /agent-manifest.json and the resolved network file. Then a terminal runs the AgentReady scan on the real site and prints the generated files. Then the official conformance check result (PASS) on screen. Then the GitHub repo README with the MIT license visible.
- Entrant VO: "Under the hood it follows the open agentic web spec: a manifest, a resolved agent network, and a runtime that runs in the visitor's browser. AgentReady's toolkit drafts that layer for any site in one command, validates it with the official conformance check, and the MIT-licensed repo has everything: the generator, the demo site and the spec notes."

1:38–1:55  CLOSE
- Visual: demo site again, then a clean end card.
- Entrant VO: "The open agentic web needs websites that speak to agents, not just agents that scrape websites. AgentReady is a small, open building block toward that. Repo and live demo are below."
- End card: "AgentReady · MIT · github.com/cinemacutzzz-hash/agentready · [HOSTED_URL]"

DELIVERABLES
- Final MP4 (<= 2:00), SRT captions, YouTube title + description draft, thumbnail frame.
```

---

## Recording checklist (you, on video day)

1. Record your voiceover first, in your own voice, from the script above. Phone or laptop mic in a quiet room is fine.
2. Record the screen in one take per section: landing page, demo chat with `[TASK]`, BYOK panel, manifest + network file, scan command in terminal, conformance PASS, GitHub README.
3. Keep the browser at 1920x1080, zoom 100%, bookmarks bar hidden.
4. Upload the final MP4 to YouTube as **Public** (or Unlisted is NOT enough if rules say publicly visible - use Public).
5. Paste the YouTube link into the Devpost submission form.

## Fill before recording

- `[HOSTED_URL]` — final Vercel/Cloudflare URL (must serve `/agent-manifest.json`)
- `[TASK]` — the exact task the Inspector agent completes (e.g. "Apply for a tourist eVisa for 12-18 March and give me the reference number")
