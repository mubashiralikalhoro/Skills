import React from "react"
import { useCurrentFrame } from "remotion"
import { C, Chrome, FONT, Heading, Rich, SlideComponent, reveal, rise, useK } from "../kit"

// Bullets revealed at reading pace; the newest one is lit, older ones settle back.
export const Points: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    const at = s._at ?? []
    const items: string[] = s.points
    const size = items.length > 5 ? 36 : 44
    return (
        <Chrome s={s} ctx={ctx}>
            <Heading text={s.heading} ctx={ctx} />
            <div style={{ display: "flex", flexDirection: "column", gap: (items.length > 5 ? 22 : 34) * k }}>
                {items.map((p, i) => {
                    const settled = i < items.length - 1 ? reveal(f, at[i + 1] ?? 1e9, 12) : 0
                    return (
                        <div key={i} style={{ display: "flex", gap: 32 * k, alignItems: "baseline", ...rise(reveal(f, at[i] ?? 0, 16), k), opacity: reveal(f, at[i] ?? 0, 16) * (1 - 0.45 * settled) }}>
                            <span style={{ fontFamily: FONT.mono, minWidth: 56 * k, fontSize: 24 * k, color: ctx.accent, letterSpacing: "0.1em" }}>
                                {s.numbered === false ? "—" : String(i + 1).padStart(2, "0")}
                            </span>
                            <span style={{ fontSize: size * k, lineHeight: 1.3, fontWeight: 500, color: C.text, maxWidth: 1450 * k }}>
                                <Rich text={p} accent={ctx.accent} />
                            </span>
                        </div>
                    )
                })}
            </div>
        </Chrome>
    )
}
