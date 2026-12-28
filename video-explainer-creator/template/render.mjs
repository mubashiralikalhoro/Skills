// Render a narrated 16:9 explainer video from a folder of slide JSON files.
//   node render.mjs <video-dir> [--stills] [--no-video]
// <video-dir>/video.json   { "title", "accent"?, "voice"?, "speed"? }
// <video-dir>/slides/*.json  one slide per file, rendered in file-name order; every on-screen element is narrated
// Output: <video-dir>/<dir-name>.mp4, and with --stills one PNG per slide in <video-dir>/stills/
// Voice: Kokoro-82M, local (tts.py). Lines are cached in <video-dir>/.audio/ by text hash.
import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { bundle } from "@remotion/bundler"
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer"

const HERE = dirname(fileURLToPath(import.meta.url))
const FPS = 30
const TRANSITION = 12 // keep in sync with src/video.tsx
const [width, height] = [1920, 1080] // always 16:9, YouTube-style
const RATE = 24_000 // Kokoro output, mono int16
const KOKORO_PY = process.env.KOKORO_PY ?? join(homedir(), ".claude/skills/talk-to-me/scripts/.venv/bin/python")

const args = process.argv.slice(2)
const dir = args.find((a) => !a.startsWith("--"))
if (!dir) fail("usage: node render.mjs <video-dir> [--stills] [--no-video]")
const videoDir = resolve(dir)
const CWD = process.cwd() // code slides' "src" paths resolve from the project
process.chdir(HERE) // Remotion keeps Chrome under <cwd>/node_modules/.remotion — one shared copy, not one per project
const t0 = Date.now()

function fail(msg) {
    console.error(`✗ ${msg}`)
    process.exit(1)
}
const readJson = (p) => {
    try { return JSON.parse(readFileSync(p, "utf8")) } catch (e) { fail(`${p}: ${e.message}`) }
}

// ---- load + validate ----
const meta = existsSync(join(videoDir, "video.json")) ? readJson(join(videoDir, "video.json")) : {}
const slidesDir = join(videoDir, "slides")
if (!existsSync(slidesDir)) fail(`no slides/ folder in ${videoDir}`)
const files = readdirSync(slidesDir).filter((f) => f.endsWith(".json")).sort()
if (!files.length) fail(`no slide .json files in ${slidesDir}`)

const REQUIRED = {
    title: ["title"],
    statement: ["text"],
    points: ["points"],
    code: [],
    flow: ["steps"],
    compare: ["left", "right"],
}
const errors = []
const warn = []
const slides = files.map((f) => {
    const s = readJson(join(slidesDir, f))
    const where = `slides/${f}`
    // Code slide from a real file: { "src": "src/auth.ts", "from": 12, "to": 30 } → exact lines, dedented, real line numbers.
    if (s.type === "code" && s.src && s.code == null) {
        const path = resolve(CWD, s.src)
        if (!existsSync(path)) { errors.push(`${where}: src not found: ${path}`); return s }
        const all = readFileSync(path, "utf8").split("\n")
        const from = Math.max(1, Number(s.from) || 1), to = Math.min(all.length, Number(s.to) || all.length)
        const lines = all.slice(from - 1, to).map((l) => l.replace(/\t/g, "    "))
        const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length))
        s.code = lines.map((l) => l.slice(indent)).join("\n")
        s.startLine = from
        s.file ??= relative(CWD, path).startsWith("..") ? basename(path) : relative(CWD, path)
    }
    if (s.type === "code" && (typeof s.code !== "string" || !s.code)) errors.push(`${where}: "code" needs "code" or "src" (+ "from"/"to")`)
    if (!REQUIRED[s.type]) { errors.push(`${where}: unknown type "${s.type}" (use ${Object.keys(REQUIRED).join(", ")})`); return s }
    if (s.say != null && typeof s.say !== "string") errors.push(`${where}: "say" must be a string`)
    for (const key of REQUIRED[s.type]) if (s[key] == null || s[key] === "") errors.push(`${where}: "${s.type}" needs "${key}"`)
    if (s.type === "points" && !(Array.isArray(s.points) && s.points.length && s.points.every((p) => typeof p === "string" || p?.text))) errors.push(`${where}: points must be a non-empty array of "text" or { text, say }`)
    if (s.type === "flow" && !(Array.isArray(s.steps) && s.steps.every((x) => x?.label))) errors.push(`${where}: steps must be [{ label, detail? }]`)
    if (s.type === "compare") for (const side of ["left", "right"]) if (!s[side]?.title || !Array.isArray(s[side]?.points)) errors.push(`${where}: ${side} must be { title, points: [] }`)
    if (s.type === "code" && s.steps && !(Array.isArray(s.steps) && s.steps.every((x) => x?.lines && x?.note))) errors.push(`${where}: code steps must be [{ lines: "3-5", note }]`)
    if (s.type === "code" && typeof s.code === "string") {
        const ls = s.code.split("\n"), wide = Math.max(...ls.map((l) => l.length))
        if (ls.length > 22) warn.push(`${where}: ${ls.length} code lines — over ~20 gets small; split it`)
        if (wide > 100) warn.push(`${where}: longest code line is ${wide} chars — font shrinks to fit; pick a narrower excerpt`)
    }
    if (s.type === "points" && s.points?.length > 6) warn.push(`${where}: ${s.points.length} points — over 6 crowds the slide; split it`)
    if (s.type === "flow" && s.steps?.length > 6) warn.push(`${where}: ${s.steps.length} flow steps — over 6 crowds the slide; split it`)
    return s
})
if (errors.length) fail(`invalid slides:\n  ${errors.join("\n  ")}`)
warn.forEach((w) => console.warn(`! ${w}`))

// ---- narration: every on-screen element gets its own spoken cue, voiced locally by Kokoro ----
// A slide speaks, in order: its intro (`say`), then each item as it appears (points, flow steps, compare
// columns + rows, code steps), then its note. An item without its own `say` speaks its on-screen text.
const voice = meta.voice ?? "am_eric"
const speed = Number(meta.speed) > 0 ? Number(meta.speed) : 1
// On-screen text spoken as is still needs symbols turned into words, or Kokoro garbles them.
const speakable = (t) => String(t ?? "").replace(/[*`]/g, "").replace(/\s*(→|->|=>)\s*/g, " to ").replace(/\s+\+\s+/g, " and ")
    .replace(/\s*&\s*/g, " and ").replace(/(\w)\/(\w)/g, "$1 $2").replace(/[\/|#_<>{}\[\]]/g, " ").replace(/\s+/g, " ").trim()
const keyOf = (text) => createHash("sha1").update(`v2|${voice}|${speed}|${text}`).digest("hex").slice(0, 16)
const item = (p) => (typeof p === "string" ? { text: p, say: p } : { text: p?.text ?? "", say: p?.say ?? p?.text ?? "" })
const introOf = (s) => s.say ?? { title: `${s.title ?? ""}. ${s.subtitle ?? ""}`, statement: s.text }[s.type] ?? s.heading ?? ""

// cues: [{ role, text }] — role "intro" | "item" (index into _at) | "side" (compare column) | "note"
const cuesOf = (s) => {
    const c = [{ role: "intro", text: introOf(s) }]
    if (s.type === "points") s.points.forEach((p) => c.push({ role: "item", text: item(p).say }))
    if (s.type === "flow") s.steps.forEach((x) => c.push({ role: "item", text: x.say ?? [x.label, x.detail].filter(Boolean).join(". ") }))
    if (s.type === "code") (s.steps ?? []).forEach((x) => c.push({ role: "item", text: x.say ?? x.note }))
    if (s.type === "compare") for (const side of [s.left, s.right]) {
        c.push({ role: "side", text: side.say ?? side.title })
        side.points.forEach((p) => c.push({ role: "item", text: item(p).say }))
    }
    if (s.note) c.push({ role: "note", text: s.noteSay ?? s.note })
    return c.map((x) => ({ ...x, text: speakable(x.text) }))
}
const allCues = slides.map(cuesOf)
const audioDir = join(videoDir, ".audio")
const wanted = [...new Set(allCues.flat().map((c) => c.text).filter(Boolean))].map((text) => ({ key: keyOf(text), text }))
if (!existsSync(KOKORO_PY)) fail(`Kokoro python not found at ${KOKORO_PY} — install the talk-to-me skill (scripts/setup.sh) or set KOKORO_PY`)
const tts = spawnSync(KOKORO_PY, [join(HERE, "tts.py")], { input: JSON.stringify({ dir: audioDir, voice, speed, lines: wanted }), encoding: "utf8",
    env: { ...process.env, HF_HUB_OFFLINE: "1", HF_HUB_DISABLE_PROGRESS_BARS: "1", PYTHONWARNINGS: "ignore" }, stdio: ["pipe", "pipe", "inherit"], maxBuffer: 1 << 24 })
if (tts.status !== 0) fail(`tts.py failed (exit ${tts.status})`)
const dur = JSON.parse(tts.stdout.trim().split("\n").pop())
console.log(`narration: ${wanted.length} lines, ${Object.values(dur).reduce((a, b) => a + b, 0).toFixed(1)}s of speech (${voice})`)

// ---- timing: the voice is the clock. Each element appears the moment its cue starts. ----
const sec = (x) => Math.round(x * FPS)
// Silence between slides = TAIL + LEAD (~0.35 s). The voice may start while the 0.4 s crossfade finishes.
const LEAD = 0.2 // before the first cue
const GAP = 0.15 // between cues inside a slide
const TAIL = 0.15 // after the last cue

const timeline = (s, i) => {
    const at = [], sideAt = [], voiced = []
    let clock = LEAD, noteAt = null, sayFrames = 0
    for (const c of allCues[i]) {
        const d = c.text ? dur[keyOf(c.text)] : 0
        if (c.role === "item") at.push(sec(clock))
        if (c.role === "side") sideAt.push(sec(clock))
        if (c.role === "note") noteAt = sec(clock)
        if (c.role === "intro") sayFrames = sec(d)
        if (d) { voiced.push({ key: keyOf(c.text), start: clock }); clock += d + GAP }
    }
    const audioEnd = voiced.length ? clock - GAP + TAIL : 3
    const frames = Math.max(sec(audioEnd), Math.round((Number(s.seconds) || 0) * FPS), 2 * FPS) + TRANSITION
    const out = { ...s, _at: at, _sideAt: sideAt, _noteAt: noteAt ?? sec(clock), _sayFrames: sayFrames, _frames: frames, _voice: voiced }
    if (s.type === "points") out.points = s.points.map((p) => item(p).text)
    if (s.type === "compare") for (const k of ["left", "right"]) out[k] = { ...s[k], points: s[k].points.map((p) => item(p).text) }
    return out
}

const props = {
    title: String(meta.title ?? basename(videoDir)).slice(0, 48),
    accent: /^#[0-9a-f]{6}$/i.test(meta.accent ?? "") ? meta.accent : "#ffc94d",
    width, height, fps: FPS,
    slides: slides.map(timeline),
}
const total = props.slides.reduce((a, s) => a + s._frames, 0) - TRANSITION * (props.slides.length - 1)
console.log(`${props.slides.length} slides, ${(total / FPS).toFixed(1)}s @ ${width}x${height}: ` +
    props.slides.map((s, i) => `${files[i].replace(/\.json$/, "")} ${s.type} ${(s._frames / FPS).toFixed(1)}s`).join(" · "))

// ---- bundle once; reuse until a template source file changes ----
const BUNDLE = join(HERE, ".bundle")
const newest = (d) => readdirSync(d, { withFileTypes: true }).reduce((m, e) => Math.max(m, e.isDirectory() ? newest(join(d, e.name)) : statSync(join(d, e.name)).mtimeMs), 0)
const stamp = join(BUNDLE, "index.html")
let serveUrl = BUNDLE
if (!existsSync(stamp) || statSync(stamp).mtimeMs < newest(join(HERE, "src"))) {
    rmSync(BUNDLE, { recursive: true, force: true })
    serveUrl = await bundle({ entryPoint: join(HERE, "src/index.ts"), outDir: BUNDLE })
    console.log(`bundled in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}

const composition = await selectComposition({ serveUrl, id: "explainer", inputProps: props })

if (args.includes("--stills")) {
    const out = join(videoDir, "stills")
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    let start = 0
    for (const [i, s] of props.slides.entries()) {
        const file = join(out, files[i].replace(/\.json$/, ".png"))
        await renderStill({ composition, serveUrl, inputProps: props, frame: start + s._frames - TRANSITION - 2, output: file, scale: 0.5 })
        start += s._frames - TRANSITION
    }
    console.log(`stills → ${out}`)
}

// One wav for the whole video: each line dropped at its slide's start + its offset.
const writeNarration = (path) => {
    const track = Buffer.alloc(Math.ceil((total / FPS) * RATE) * 2)
    let slideStart = 0
    for (const s of props.slides) {
        for (const v of s._voice) {
            const wav = readFileSync(join(audioDir, `${v.key}.wav`))
            const data = wav.indexOf("data") + 8 // skip to PCM after the "data" chunk header
            const at = Math.round((slideStart + v.start) * RATE) * 2
            wav.copy(track, at, data, Math.min(wav.length, data + track.length - at))
        }
        slideStart += (s._frames - TRANSITION) / FPS
    }
    const h = Buffer.alloc(44)
    h.write("RIFF", 0); h.writeUInt32LE(36 + track.length, 4); h.write("WAVEfmt ", 8)
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24)
    h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(track.length, 40)
    writeFileSync(path, Buffer.concat([h, track]))
}

if (!args.includes("--no-video")) {
    const out = join(videoDir, `${basename(videoDir)}.mp4`)
    const silent = join(videoDir, ".audio", "silent.mp4")
    const narration = join(videoDir, ".audio", "narration.wav")
    writeNarration(narration)
    let last = -1
    await renderMedia({
        composition, serveUrl, inputProps: props, codec: "h264", outputLocation: silent,
        crf: 20, x264Preset: "veryfast", concurrency: "75%", overwrite: true,
        onProgress: ({ progress }) => {
            const pct = Math.floor(progress * 4) * 25
            if (pct !== last) { last = pct; process.stdout.write(`  ${pct}%\n`) }
        },
    })
    const mux = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", narration, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", out + ".tmp.mp4"], { stdio: "inherit" })
    if (mux.status !== 0) fail("ffmpeg mux failed (is ffmpeg on PATH?)")
    renameSync(out + ".tmp.mp4", out)
    console.log(`✓ ${out}`)
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
