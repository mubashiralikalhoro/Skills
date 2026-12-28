import React from "react"
import { useCurrentFrame } from "remotion"
import { C, Chrome, Rich, SlideComponent, fit, reveal, rise, useK } from "../kit"

export const Title: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    return (
        <Chrome s={s} ctx={ctx}>
            <div style={{ width: 180 * k * reveal(f, 2, 30), height: 6 * k, background: ctx.accent, marginBottom: 48 * k }} />
            <div style={{ ...rise(reveal(f, 6, 22), k), fontWeight: 800, fontSize: fit(s.title, 128, 28) * k, lineHeight: 1.0, letterSpacing: "-0.035em", maxWidth: 1600 * k }}>
                <Rich text={s.title} accent={ctx.accent} />
            </div>
            {s.subtitle && (
                <div style={{ ...rise(reveal(f, 18, 22), k), fontSize: 44 * k, lineHeight: 1.35, color: C.muted, marginTop: 40 * k, maxWidth: 1350 * k }}>
                    <Rich text={s.subtitle} accent={ctx.accent} />
                </div>
            )}
        </Chrome>
    )
}
