import React from "react"
import { useCurrentFrame } from "remotion"
import { C, Chrome, FONT, Heading, Rich, SlideComponent, reveal, rise, useK, usePortrait } from "../kit"

type Side = { title: string; points: string[] }

// Two columns; left items reveal first, then right (_at is left.points then right.points).
export const Compare: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    const portrait = usePortrait()
    const at = s._at ?? []
    const sides: Side[] = [s.left, s.right]
    let n = 0
    return (
        <Chrome s={s} ctx={ctx}>
            <Heading text={s.heading} ctx={ctx} />
            <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", gap: 40 * k }}>
                {sides.map((side, si) => {
                    const first = s._sideAt?.[si] ?? (at[n] ?? 0) - 6 // column appears when its title is spoken
                    const col = (
                        <div key={si} style={{ ...rise(reveal(f, first, 16), k), flex: 1, background: C.panel, border: `${2 * k}px solid ${si === 1 ? ctx.accent : C.line}`, borderRadius: 20 * k, padding: `${40 * k}px ${44 * k}px` }}>
                            <div style={{ fontFamily: FONT.mono, fontSize: 22 * k, letterSpacing: "0.14em", textTransform: "uppercase", color: si === 1 ? ctx.accent : C.muted, marginBottom: 28 * k }}>{side.title}</div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 22 * k }}>
                                {side.points.map((p, i) => {
                                    const a = at[n++] ?? 0
                                    return (
                                        <div key={i} style={{ ...rise(reveal(f, a, 14), k), fontSize: 34 * k, lineHeight: 1.35, fontWeight: 500, display: "flex", gap: 18 * k }}>
                                            <span style={{ color: C.dim }}>—</span>
                                            <span><Rich text={p} accent={ctx.accent} /></span>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )
                    return col
                })}
            </div>
        </Chrome>
    )
}
