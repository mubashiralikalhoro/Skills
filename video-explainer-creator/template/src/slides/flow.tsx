import React from "react"
import { useCurrentFrame } from "remotion"
import { C, Chrome, FONT, Heading, Rich, SlideComponent, reveal, rise, useK, usePortrait } from "../kit"

// A → B → C pipeline. Boxes and arrows draw in sequence; the active box carries the accent.
export const Flow: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    const portrait = usePortrait()
    const at = s._at ?? []
    const steps: { label: string; detail?: string }[] = s.steps
    const n = steps.length
    const dense = n > 4
    return (
        <Chrome s={s} ctx={ctx}>
            <Heading text={s.heading} ctx={ctx} />
            <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "stretch", gap: 0 }}>
                {steps.map((st, i) => {
                    const p = reveal(f, at[i] ?? 0, 16)
                    const active = p > 0 && (i === n - 1 || f < (at[i + 1] ?? 1e9))
                    const line = i > 0 ? reveal(f, (at[i] ?? 0) - 8, 12) : 0
                    return (
                        <React.Fragment key={i}>
                            {i > 0 && (
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: `0 0 ${(portrait ? 56 : 64) * k}px`, flexDirection: portrait ? "column" : "row" }}>
                                    <div style={{ background: C.muted, [portrait ? "height" : "width"]: `${line * 70}%`, [portrait ? "width" : "height"]: 2 * k } as React.CSSProperties} />
                                    <div style={{ opacity: line, color: C.muted, fontSize: 26 * k, lineHeight: 1, transform: portrait ? "rotate(90deg)" : undefined }}>▸</div>
                                </div>
                            )}
                            <div style={{ ...rise(p, k), flex: 1, minWidth: 0, background: C.panel, border: `${2 * k}px solid ${active ? ctx.accent : C.line}`, borderRadius: 18 * k, padding: `${(dense ? 26 : 36) * k}px ${(dense ? 24 : 32) * k}px` }}>
                                <div style={{ fontFamily: FONT.mono, fontSize: 20 * k, color: active ? ctx.accent : C.dim, letterSpacing: "0.12em", marginBottom: 16 * k }}>{String(i + 1).padStart(2, "0")}</div>
                                <div style={{ fontWeight: 700, fontSize: (dense ? 30 : 38) * k, lineHeight: 1.15, letterSpacing: "-0.01em" }}><Rich text={st.label} accent={ctx.accent} /></div>
                                {st.detail && <div style={{ marginTop: 14 * k, fontSize: (dense ? 22 : 26) * k, lineHeight: 1.4, color: C.muted }}><Rich text={st.detail} accent={ctx.accent} /></div>}
                            </div>
                        </React.Fragment>
                    )
                })}
            </div>
        </Chrome>
    )
}
