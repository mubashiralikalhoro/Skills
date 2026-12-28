import React from "react"
import { Composition } from "remotion"
import { Explainer, VideoProps, totalFrames } from "./video"

const DEMO: VideoProps = {
    title: "demo", accent: "#ffc94d", width: 1920, height: 1080, fps: 30,
    slides: [{ type: "title", title: "Hello *explainer*", subtitle: "Demo props", _frames: 90 }],
}

export const Root: React.FC = () => (
    <Composition
        id="explainer"
        component={Explainer as unknown as React.FC<Record<string, unknown>>}
        defaultProps={DEMO as unknown as Record<string, unknown>}
        durationInFrames={totalFrames(DEMO)}
        fps={30}
        width={1920}
        height={1080}
        calculateMetadata={async ({ props }) => {
            const p = props as unknown as VideoProps
            return { durationInFrames: totalFrames(p), fps: p.fps, width: p.width, height: p.height }
        }}
    />
)
