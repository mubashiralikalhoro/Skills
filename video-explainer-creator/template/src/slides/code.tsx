import React from "react"
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion"
import { C, Chrome, FONT, Heading, Rich, SlideComponent, reveal, rise, useK, usePortrait } from "../kit"

// ponytail: per-line regex tokenizer, no grammar — multi-line strings/comments colour as plain text. Swap for prism if it matters.
const KW = new Set(("const let var function return if else for while do switch case break continue new class extends import from export default " +
    "async await try catch finally throw typeof instanceof in of def lambda pass yield with as elif not and or is None True False null undefined " +
    "true false this self public private protected static void int string bool fn pub mut impl struct enum match use type interface package func " +
    "go defer select range map chan var val fun when object override suspend where using namespace").split(" "))
const TOKEN = /(\/\/.*$|#.*$|--.*$|\/\*.*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g

const colorize = (line: string, accent: string, prose: boolean): React.ReactNode[] =>
    line.split(TOKEN).filter((t) => t !== "").map((t, i, all) => {
        let style: React.CSSProperties = { color: "#8b8b94" }
        if (/^(\/\/|#|--|\/\*)/.test(t)) style = { color: C.dim, fontStyle: "italic" }
        else if (/^["'`]/.test(t)) style = { color: accent, opacity: 0.85 }
        else if (/^\d/.test(t)) style = { color: accent }
        else if (!prose && KW.has(t)) style = { color: C.text, fontWeight: 700 }
        else if (/^[A-Za-z_$]/.test(t)) style = { color: (all[i + 1] ?? "").startsWith("(") ? C.text : "#c4c4cc" }
        return <span key={i} style={style}>{t}</span>
    })

// "3-5,9" → {3,4,5,9}
const lineSet = (spec: unknown): Set<number> => {
    const out = new Set<number>()
    for (const part of String(spec ?? "").split(",")) {
        const [a, b] = part.split("-").map((x) => parseInt(x, 10))
        if (!Number.isNaN(a)) for (let n = a; n <= (Number.isNaN(b ?? NaN) ? a : b); n++) out.add(n)
    }
    return out
}

export const Code: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    const portrait = usePortrait()
    const { width, height } = useVideoConfig()
    const prose = /^(md|markdown|text|txt|plain)$/i.test(s.lang ?? "") // no keyword bolding in prose
    const lines = String(s.code).replace(/\t/g, "    ").replace(/\n+$/, "").split("\n")
    const steps: { lines: string; note: string }[] = s.steps ?? []
    const at = s._at ?? []
    const sets = steps.map((st) => lineSet(st.lines))
    let cur = -1
    at.forEach((a, i) => { if (f >= a) cur = i })
    const p = cur >= 0 ? reveal(f, at[cur], 10) : 0
    const lit = (step: number, ln: number) => (step < 0 ? 1 : sets[step].has(ln) ? 1 : 0.26)

    // Narrow code sits beside its step notes; wide code (or portrait) stacks above them. Then fit by line count and longest line.
    const maxLen = Math.max(20, ...lines.map((l) => l.length))
    const sideBySide = steps.length > 0 && !portrait && maxLen <= 70
    const panelW = (width / k - 220) * (sideBySide ? 0.6 : 1) - 60
    const availH = height / k - 330 - (s.heading ? 110 : 0) - (s.note ? 100 : 0) - (steps.length && !sideBySide ? 190 : 0)
    const fs = Math.max(14, Math.min(30, availH / (lines.length * 1.55), (panelW - 90) / ((maxLen + 1) * 0.6)))

    const panel = (
        <div style={{ ...rise(reveal(f, 2, 18), k), flex: sideBySide ? "0 0 60%" : undefined, background: C.panel, border: `${2 * k}px solid ${C.line}`, borderRadius: 18 * k, overflow: "hidden" }}>
            {s.file && (
                <div style={{ fontFamily: FONT.mono, fontSize: 20 * k, color: C.muted, padding: `${18 * k}px ${28 * k}px`, borderBottom: `${2 * k}px solid ${C.line}`, display: "flex", justifyContent: "space-between" }}>
                    <span>{s.file}</span><span style={{ color: C.dim }}>{s.lang ?? ""}</span>
                </div>
            )}
            <div style={{ padding: `${22 * k}px 0`, fontFamily: FONT.mono, fontSize: fs * k, lineHeight: 1.55, whiteSpace: "pre", fontVariantLigatures: "none" }}>
                {lines.map((l, i) => {
                    const ln = (s.startLine ?? 1) + i
                    const o = interpolate(p, [0, 1], [lit(cur - 1, ln), lit(cur, ln)])
                    const on = cur >= 0 && sets[cur].has(ln)
                    return (
                        <div key={i} style={{ display: "flex", opacity: o * reveal(f, 4 + i * 1.2, 10), background: on ? `rgba(255,255,255,${0.06 * p})` : undefined, boxShadow: on ? `inset ${4 * k * p}px 0 0 ${ctx.accent}` : undefined }}>
                            <span style={{ width: 70 * k, textAlign: "right", paddingRight: 24 * k, color: C.dim, flex: "none" }}>{ln}</span>
                            <span>{colorize(l, ctx.accent, prose)}</span>
                        </div>
                    )
                })}
            </div>
        </div>
    )

    return (
        <Chrome s={s} ctx={ctx}>
            <Heading text={s.heading} ctx={ctx} size={56} />
            <div style={{ display: "flex", flexDirection: sideBySide ? "row" : "column", gap: (sideBySide ? 56 : 36) * k, alignItems: sideBySide ? "center" : "stretch" }}>
                {panel}
                {steps.length > 0 && (
                    <div style={{ flex: 1, minHeight: sideBySide ? undefined : (portrait ? 300 : 150) * k }}>
                        {cur >= 0 && (
                            <div key={cur} style={rise(reveal(f, at[cur], 14), k)}>
                                <div style={{ fontFamily: FONT.mono, fontSize: 22 * k, color: ctx.accent, letterSpacing: "0.14em", marginBottom: 22 * k }}>
                                    STEP {cur + 1} / {steps.length} · L{steps[cur].lines}
                                </div>
                                <div style={{ fontSize: 40 * k, lineHeight: 1.35, fontWeight: 500 }}><Rich text={steps[cur].note} accent={ctx.accent} /></div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Chrome>
    )
}
