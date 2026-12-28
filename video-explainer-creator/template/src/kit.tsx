import React from "react"
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion"
import { loadFont as archivo } from "@remotion/google-fonts/Archivo"
import { loadFont as instrumentSerif } from "@remotion/google-fonts/InstrumentSerif"
import { loadFont as jetbrains } from "@remotion/google-fonts/JetBrainsMono"

export const FONT = {
    sans: archivo("normal", { weights: ["400", "500", "700", "800"], subsets: ["latin"] }).fontFamily,
    serif: instrumentSerif("italic", { weights: ["400"], subsets: ["latin"] }).fontFamily,
    mono: jetbrains("normal", { weights: ["400", "700"], subsets: ["latin"] }).fontFamily,
}

export const C = { bg: "#0c0c0d", panel: "#141416", line: "#2a2a2f", text: "#f4f4f5", muted: "#a1a1aa", dim: "#5f5f67" }

// Fields computed by render.mjs: _frames = slide length, _at = start frame of each sequenced item.
export type Slide = Record<string, any> & { type: string; _frames: number; _at?: number[] }
export type Ctx = { accent: string; title: string; index: number; total: number }
export type SlideComponent = React.FC<{ s: Slide; ctx: Ctx }>

// Everything is authored for a 1080 short side; scale keeps 16:9 / 9:16 / 1:1 identical.
export const useK = (): number => {
    const { width, height } = useVideoConfig()
    return Math.min(width, height) / 1080
}
export const usePortrait = (): boolean => {
    const { width, height } = useVideoConfig()
    return height > width
}

export const reveal = (frame: number, at: number, dur = 16): number =>
    interpolate(frame, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })

export const rise = (p: number, k: number): React.CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * 28 * k}px)` })

// Long text shrinks so it never overflows: base size at ≤ `fits` chars, smaller beyond.
export const fit = (text: string, base: number, fits = 36): number => base * Math.min(1, Math.sqrt(fits / Math.max(fits, text.length)))

// Inline markup: *emphasis* → serif italic in accent, `code` → mono chip.
type Seg = { t: string; kind: "plain" | "em" | "code" }
export const parse = (text: string): Seg[] =>
    String(text ?? "")
        .split(/(\*[^*]+\*|`[^`]+`)/g)
        .filter(Boolean)
        .map((t) =>
            t.length > 2 && t.startsWith("*") && t.endsWith("*") ? { t: t.slice(1, -1), kind: "em" as const }
            : t.length > 2 && t.startsWith("`") && t.endsWith("`") ? { t: t.slice(1, -1), kind: "code" as const }
            : { t, kind: "plain" as const })

export const SegSpan: React.FC<{ seg: Seg; accent: string }> = ({ seg, accent }) =>
    seg.kind === "em" ? <span style={{ fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 400, color: accent, letterSpacing: 0 }}>{seg.t}</span>
    : seg.kind === "code" ? <span style={{ fontFamily: FONT.mono, fontWeight: 400, fontSize: "0.8em", fontVariantLigatures: "none", letterSpacing: 0, background: "#ffffff12", border: `1px solid ${C.line}`, borderRadius: "0.25em", padding: "0.05em 0.3em" }}>{seg.t}</span>
    : <>{seg.t}</>

export const Rich: React.FC<{ text: string; accent: string }> = ({ text, accent }) => (
    <>{parse(text).map((seg, i) => <SegSpan key={i} seg={seg} accent={accent} />)}</>
)

const pad = (n: number) => String(n).padStart(2, "0")

// Shared chrome: section label + counter on top, slide body, optional explanation note at the bottom.
export const Chrome: React.FC<{ s: Slide; ctx: Ctx; children: React.ReactNode }> = ({ s, ctx, children }) => {
    const f = useCurrentFrame()
    const k = useK()
    const head = reveal(f, 0, 14)
    const note = reveal(f, s._noteAt ?? 18, 18)
    return (
        <div style={{ position: "absolute", inset: 0, padding: `${84 * k}px ${110 * k}px ${96 * k}px`, display: "flex", flexDirection: "column", color: C.text, fontFamily: FONT.sans }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: FONT.mono, fontSize: 20 * k, letterSpacing: "0.14em", textTransform: "uppercase", opacity: head }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 * k, color: C.muted }}>
                    <span style={{ width: 10 * k, height: 10 * k, background: ctx.accent, display: "inline-block" }} />
                    <span>{pad(ctx.index + 1)}{s.kicker ? ` — ${s.kicker}` : ""}</span>
                </div>
                <div style={{ color: C.dim }}>{ctx.title} · {pad(ctx.index + 1)}/{pad(ctx.total)}</div>
            </div>
            <div style={{ flex: 1, position: "relative", display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 0 }}>{children}</div>
            {s.note && (
                <div style={{ ...rise(note, k), borderLeft: `${4 * k}px solid ${ctx.accent}`, paddingLeft: 28 * k, fontSize: 34 * k, lineHeight: 1.4, color: C.muted, maxWidth: 1500 * k }}>
                    <Rich text={s.note} accent={ctx.accent} />
                </div>
            )}
        </div>
    )
}

export const Heading: React.FC<{ text?: string; ctx: Ctx; at?: number; size?: number }> = ({ text, ctx, at = 2, size = 64 }) => {
    const f = useCurrentFrame()
    const k = useK()
    if (!text) return null
    return (
        <div style={{ ...rise(reveal(f, at, 18), k), fontWeight: 800, fontSize: fit(text, size, 40) * k, lineHeight: 1.08, letterSpacing: "-0.025em", marginBottom: 48 * k }}>
            <Rich text={text} accent={ctx.accent} />
        </div>
    )
}
