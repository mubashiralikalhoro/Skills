import React from "react"
import { useCurrentFrame } from "remotion"
import { Chrome, SegSpan, SlideComponent, fit, parse, reveal, rise, useK } from "../kit"

// One big idea, revealed word by word.
export const Statement: SlideComponent = ({ s, ctx }) => {
    const f = useCurrentFrame()
    const k = useK()
    // Split into words; a word with no whitespace before it (".", ",") glues to the previous one.
    const segs = parse(s.text)
    const words = segs.flatMap((seg, si) =>
        seg.t.split(/(\s+)/).map((t, j) => ({ ...seg, t, glue: j === 0 && si > 0 && !/\s$/.test(segs[si - 1].t) })).filter((w) => w.t.trim()))
    // Words land across the spoken intro, so the sentence builds as it is said.
    const step = Math.max(2, Math.min(8, Math.floor((s._sayFrames ? s._sayFrames * 0.85 : s._frames * 0.4) / Math.max(1, words.length))))
    return (
        <Chrome s={s} ctx={ctx}>
            <div style={{ fontWeight: 800, fontSize: fit(s.text, 104, 40) * k, lineHeight: 1.12, letterSpacing: "-0.03em", maxWidth: 1600 * k }}>
                {words.map((w, i) => (
                    <span key={i} style={{ display: "inline-block", marginRight: words[i + 1]?.glue ? 0 : "0.26em", ...rise(reveal(f, 4 + i * step, 14), k) }}>
                        <SegSpan seg={w} accent={ctx.accent} />
                    </span>
                ))}
            </div>
        </Chrome>
    )
}
