import { SlideComponent } from "../kit"
import { Code } from "./code"
import { Compare } from "./compare"
import { Flow } from "./flow"
import { Points } from "./points"
import { Statement } from "./statement"
import { Title } from "./title"

// Adding a slide type = component here + REQUIRED/timing entry in render.mjs + a row in SKILL.md.
export const SLIDES: Record<string, SlideComponent> = { title: Title, statement: Statement, points: Points, code: Code, flow: Flow, compare: Compare }
