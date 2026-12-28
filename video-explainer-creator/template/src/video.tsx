import React from "react"
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion"
import { TransitionSeries, linearTiming } from "@remotion/transitions"
import { fade } from "@remotion/transitions/fade"
import { C, Slide, useK } from "./kit"
import { SLIDES } from "./slides"

export const TRANSITION = 12
export type VideoProps = { title: string; accent: string; width: number; height: number; fps: number; slides: Slide[] }

export const totalFrames = (p: VideoProps): number =>
    Math.max(1, p.slides.reduce((a, s) => a + s._frames, 0) - TRANSITION * Math.max(0, p.slides.length - 1))

export const Explainer: React.FC<VideoProps> = (p) => {
    const f = useCurrentFrame()
    const { durationInFrames } = useVideoConfig()
    const k = useK()
    return (
        <AbsoluteFill style={{ background: C.bg }}>
            {/* static ground: dot grid + vignette, outside the transitions so fades never flash */}
            <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1.3px, transparent 1.6px)", backgroundSize: `${44 * k}px ${44 * k}px` }} />
            <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(0,0,0,0.6) 100%)" }} />
            <TransitionSeries>
                {p.slides.flatMap((s, i) => {
                    const Comp = SLIDES[s.type]
                    const ctx = { accent: p.accent, title: p.title, index: i, total: p.slides.length }
                    const out: React.ReactNode[] = [
                        <TransitionSeries.Sequence key={`s${i}`} durationInFrames={s._frames}><Comp s={s} ctx={ctx} /></TransitionSeries.Sequence>,
                    ]
                    if (i < p.slides.length - 1) out.push(<TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={linearTiming({ durationInFrames: TRANSITION })} />)
                    return out
                })}
            </TransitionSeries>
            <div style={{ position: "absolute", left: 0, bottom: 0, height: 5 * k, width: `${(f / Math.max(1, durationInFrames - 1)) * 100}%`, background: p.accent }} />
        </AbsoluteFill>
    )
}
