---
name: video-explainer-creator
description: Use when the user wants a quick video that explains something - "explain this code in a video", "make an explainer video of X", "video walkthrough of this function/file/architecture/concept", "turn this explanation into a video", or says "video-explainer-creator". Narrated 16:9 slides on a dark ground, voiced locally by Kokoro and rendered with Remotion to MP4; no API cost, no images or music. Not for narrated ads or promos (that is output-video-skill).
---

# Video Explainer Creator

Turn a concept, code or system into a narrated explainer video that teaches it to a newcomer, fast. The look is fixed and already built (dark ground, white text, one accent, always 1920×1080 16:9 like YouTube). Claude writes only data: a script, then one JSON file per slide with its narration. Kokoro-82M voices the narration locally (offline, free). A prebuilt Remotion template renders the slides with the voice as the clock: every element appears at the moment its own line starts.

Paths:
- `TEMPLATE` = `<this skill's directory>/template`. It holds the Remotion slide components (`src/`) and `render.mjs`.
- `OUT` = `<project cwd>/.video-explainer/<slug>/`, where slug is the topic in kebab-case (`auth-middleware`). It holds `script.md`, `video.json`, `slides/NN-name.json`, the output `<slug>.mp4`, `stills/` and `.audio/` (cached voice lines).
- Voice engine: the talk-to-me skill's venv (`~/.claude/skills/talk-to-me/scripts/.venv/bin/python`, with `mlx_audio` and the cached Kokoro model). Override it with `KOKORO_PY`. Never use a remote or paid TTS.

## Rules

1. **Speed wins over polish.** Go through each step once. Skip review loops, images, music and asking for approval. Ask the user something only when you can't tell what the subject is.
   *Hints:* defaults are English narration, someone who has never seen the subject as the audience, and 6–10 slides. Full teaching wins over a length target: a slide where every element is taught runs about 25–35 s, so 8 slides come to about 4–5 minutes. To make a shorter video, use fewer slides or elements, and never thinner teaching. The format is always 16:9.
2. **Explain from the real thing.** Read the actual code, docs or files before writing the script. A code slide on an existing file uses `src` + `from`/`to`: the renderer copies those exact lines (dedented, with real line numbers), so nothing gets retyped or mis-escaped. Never invent APIs, numbers or behaviour.
3. **The voice follows the screen and teaches each element.** Every on-screen element (the heading or title, each point, flow box, compare column and row, code step, note) is spoken when it appears, in the same order. Each element's narration **starts with its on-screen words, then teaches them** to a beginner: what they mean in plain words, why they matter, and a tiny example where it helps. Define every term the first time it comes up. Never skip a visible point, and never narrate something that isn't on screen. The renderer enforces the order and timing: each element has its own `say` (see **Slide types**), and an element without one speaks its on-screen text as is.
   *Hints:* slide intro 8–25 words (a `title` intro reads the title and subtitle, then says what this is, up to ~35 words); each element 12–35 words. A flow step's `say` covers its label and detail. A code step's `say` starts with its note's words, then names the highlighted lines in plain words and explains them. A compare column's `say` reads its title ("On the left, the old pipeline."). `kicker` is a label and is not spoken. Write `say` as plain words with no `*emphasis*` markup. On screen, headings are 2–6 words and points under ~10; use at most 6 points or 6 flow steps, and code of at most ~20 lines (blank lines count) under ~100 characters wide. Split a list into two slides; merge flow steps instead of splitting a flow.
4. **Write `say` for the ear.** Kokoro reads text literally, so write it the way a person would say it out loud: "the auth function" instead of `auth()`, "dot deploy dot s h" instead of `.deploy.sh`, "J S O N" or "jason" as you'd say it. No symbols, file paths, code or markdown in `say`. Numbers go in words if they're tricky ("version four").
5. **Show structure instead of writing paragraphs.** Each kind of content has a slide type: code → `code` with `steps`, a process or data flow → `flow`, a trade-off or before/after → `compare`, a key insight → `statement`, a list of facts → `points`.
6. **Each video is only data.** Never edit `TEMPLATE/` for one video. A missing visual means mapping it to the nearest slide type. Template changes happen only when the user asks, and they then apply to every video (the bundle rebuilds itself).

## Workflow

1. **Understand.** Read the subject: the files, the function, the doc, or the concept from the conversation. Work out who the video is for and the one thing they should understand at the end.
2. **Plan.** Follow **references/script-prompt.md** and write `OUT/script.md` as an **outline only**: one line per slide with its file name, type and on-screen elements. The narration is written once, straight into the slide JSON in step 3, and the JSON is the only source of truth.
3. **Slides, in parallel.** Write `OUT/video.json` and every `OUT/slides/NN-name.json` in **one message of parallel Write calls**. If there are more than 12 slides, split the rows into chunks of about 5. Dispatch one subagent per chunk, all in one message. Give each the `script.md` path, its row range, the file names to write, and the **Slide types** section below. Below 12 slides, write them yourself, because starting a subagent takes longer than writing the JSON.
4. **Render.**
   ```bash
   node TEMPLATE/render.mjs .video-explainer/<slug> --stills
   ```
   First run on a machine: run `npm install --prefix TEMPLATE` first (~40 s). The first render also downloads Chrome Headless Shell (~90 MB). Kokoro needs the talk-to-me skill set up (`scripts/setup.sh`); if the render says the Kokoro python wasn't found, run that.
   The render voices every new or changed `say` line (about 2× faster than real time; a cached line is free), sets each slide's length from its narration, renders the slides, then muxes the voice track in (loudness-normalised). A 1-minute video takes about 40–60 s the first time and about 20 s on a re-render. Validation errors name the file and the field. Fix the JSON and run the command again.
5. **Check and report.** A re-render replaces the MP4 and stills, so there's nothing to clean up. The render prints every slide's length before rendering, and `!` lines warn about crowded slides. Read at most 3 stills (`stills/<slide-file>.png`), picking the densest `code`/`flow`/`compare` slides, to catch overflow. Fix any problem in the JSON and re-render. Report the MP4 path, its length and the slide list. If the project is a git repo, mention that `.video-explainer/` can go in `.gitignore`, but don't edit that file unless the user asks.

Flags: `--stills` writes one PNG per slide (the fully revealed frame) to `OUT/stills/`. `--stills --no-video` voices the narration, prints the timings and writes the stills without rendering the MP4: a quick check of length and layout. Slide files render in name order, and gaps in the numbering are fine.

## video.json

```json
{ "title": "How auth middleware works", "accent": "#ffc94d", "voice": "am_eric", "speed": 1 }
```
- `title`: shown small at the top right; keep it under 48 characters.
- `accent`: a hex colour, default amber `#ffc94d`. Use `#ffffff` for pure black and white.
- `voice`: a Kokoro voice, default `am_eric`. Others: `am_michael`, `am_adam`, `am_onyx`, `bm_george`, `bm_daniel`, `af_heart`, `af_bella`, `bf_emma`.
- `speed`: the speech rate, default 1 (0.9 is calmer, 1.1 is brisker).

Timing is automatic, so never hand-time slides. A slide speaks its cues back to back: the intro `say`, then each element's `say` as that element appears, then the note. The slide ends 0.15 s after the last cue, so slides follow each other with about 0.35 s of silence. `seconds` on a slide only sets a minimum length. To shorten the video, cut elements or narration.

## Slide types

Every slide has `say`, its intro narration, which reads the heading or title and adds context. If it's left out, the heading or title is read as is; `""` makes the intro silent. Optional on any slide: `kicker` (a small section label at the top left, e.g. "Why", "The fix"; the slide number is added in front of it automatically, so don't put numbers in it), `note` (a short on-screen takeaway at the bottom, spoken last; `noteSay` overrides what is spoken), `seconds` (a minimum length).
Inline markup in any text: `*word*` is an accent serif-italic emphasis (good in titles and statements), and `` `x` `` is a mono code chip. Use one emphasis per slide at most, and keep chips out of the small text in flow `detail`, where they wrap.

| type | fields (`say` on an element = its teaching narration) | what's spoken, in order, and what appears with it |
|---|---|---|
| `title` | `title`, `subtitle?` | `say` while the title and subtitle draw in |
| `statement` | `text` (one sentence of ≤ 20 words) | `say` (start by reading `text`); the words build up across it |
| `points` | `heading?`, `points: [{ text, say }]` (or plain strings), `numbered?` (default true) | `say`, then each point appears as its own `say` starts; the newest is lit and older ones dim |
| `code` | `src` + `from` + `to` (a real file), or inline `code` + `startLine?`; plus `file?`, `lang?`, `heading?`, `steps: [{ lines: "3-5,9", note, say }]` | `say` while the code types in, then each step highlights its lines and shows its note as its own `say` starts |
| `flow` | `heading?`, `steps: [{ label, detail?, say }]` (2–6) | `say`, then each box and arrow draws in as its `say` starts; the active box carries the accent |
| `compare` | `heading?`, `left: { title, say?, points: [{ text, say }] }`, same for `right` | `say`, then the left column (its `say` reads the title) and its rows one by one, then the right. The right column is accented, so put the recommended or new option there. |

Example points slide:
```json
{ "type": "points", "kicker": "Why", "heading": "Three problems it solves",
  "say": "Three problems it solves. Without this middleware, every endpoint would have to deal with these on its own.",
  "points": [
    { "text": "No *anonymous* calls", "say": "No anonymous calls. A request without a valid token never reaches your code, so a stranger can't read anyone's data." },
    { "text": "One place to change", "say": "One place to change. If the token format changes, you fix this one file instead of fifty endpoints." } ] }
```

Example code slide (`slides/04-auth.json`). `src` is relative to the project root, which is where you run render:
```json
{ "type": "code", "kicker": "How it works", "src": "src/middleware/auth.ts", "lang": "ts", "from": 12, "to": 17,
  "say": "Here's the real code. The whole middleware is only six lines.",
  "steps": [
    { "lines": "13-14", "note": "No token? Stop with a *401*.", "say": "No token, stop with a four oh one. These two lines read the authorization header, and if it's empty the request is refused right here, before any of your code runs." },
    { "lines": "15-16", "note": "Attach the user, call `next()`.", "say": "Attach the user and call next. The token is checked, the user it names is saved on the request, and next hands control to the real endpoint." } ] }
```
`lines` uses the real file line numbers. `file` is the header label and defaults to the `src` path; `lang` is a display label only (`ts`, `py`, `bash`, `md`…), because the highlighter is the same for every language. A docs-only subject can still have a code slide: point `src` at a fenced block inside a `.md` file (a template, a config example), with `from`/`to` covering only the lines inside the fences. Set `file` to the name the block represents and `lang: "md"` or `"text"` for prose, which turns keyword bolding off. You can also skip the code slide altogether. Each step's `say` starts with its note's words, then names the highlighted lines and explains them. Use inline `"code": "...\n..."` only for code that isn't in a file (pseudo-code, a usage example).

## Common mistakes
- Paragraphs on screen: the voice carries the teaching, so keep the slide text short.
- Narration that drifts from the screen: talking about point three while point one is showing, or mentioning things that aren't visible. Give each element its own `say`, starting with its on-screen words.
- Reading the screen without teaching: "Verify JWT." alone teaches nothing. Follow the words with what they mean and why.
- Jargon left undefined: the viewer is new, so define each term once, in plain words.
- Symbols or code in `say` (`req.user`, `=>`, `/api/v1`): Kokoro reads them badly. Spell them the way you'd say them.
- A whole file on one code slide: give it one excerpt of ≤ 20 lines per slide and several `steps`.
- Retyping real code into `"code"`: use `src`/`from`/`to`.
- Starting a subagent per slide for a short video: that is slower. Use parallel Writes in one message.
- Editing `TEMPLATE/src` to fix one video's layout: shorten the content or split the slide.
