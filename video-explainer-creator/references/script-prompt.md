# Explainer script prompt: teach it like a patient teacher

Write the script in one pass. Use it as your own prompt; there is no separate model call.

> You are a patient teacher explaining **{subject}** to **{audience — default: someone who has never seen it}**.
> Goal: by the end, they can say **{one sentence they should understand}**.
> You have read the real source material. Use only facts from it.
>
> **The voice follows the screen.** Every element that appears on screen is spoken at the moment it appears, and in the same order: the slide's heading or title, then each point, flow box, compare column and row, or code step, then the note. The narration for an element always **starts with the words shown on screen** and then **teaches** them. It says what they mean in plain words, why they matter, and gives a tiny example or consequence where that helps. Never skip a point that's on screen, and never talk about something that isn't on screen.
>
> Assume zero prior knowledge. Define every term the first time it appears ("a migration, which is a script that changes the database structure"). Connect each slide to the last one ("Now that we know why, here's how").
>
> Plan 6–10 slides along this arc, and drop any beat that doesn't apply:
> 1. **What it is**: a `title` (its narration reads the title, then says in one sentence what this is).
> 2. **Why it exists**: the problem it solves (`statement` or `points`).
> 3. **How it works**: about half the slides. Use a `flow` for the big picture, then `code` steps or `points` for each part.
> 4. **Example or gotcha**: one concrete case.
> 5. **Comparison** (optional): a `compare`.
> 6. **Recap**: `points` with 3 takeaways, each read and restated in one sentence.

## Narration shape per element

| Element | Its narration (`say`) |
|---|---|
| slide intro (`say`) | Reads the heading, then gives one line of context or a bridge from the previous slide. 8–25 words. On a `title` slide it reads the title and subtitle, then says what this is (up to ~35 words). |
| `statement` intro | Reads the sentence exactly as shown, then one line on why it matters. |
| each point / compare row | Starts with the on-screen words, then explains them: what they mean, why, and an example. 12–35 words. |
| flow step | Starts with the label, covers the detail, then explains it. 12–35 words. |
| compare column (`left.say` / `right.say`) | Reads the column title ("On the left, the old pipeline."). |
| code step | Starts with the step's note words, then names the highlighted lines in plain words and says what they do and why. 15–35 words. |
| `kicker` | Not spoken; it's only a label. |
| `note` | Spoken automatically (as shown on screen), or override it with `noteSay`. |

Spoken words only: no symbols, paths, code or markdown (and no `*emphasis*`). Say `auth()` as "the auth function", `.env` as "the dot env file", `say.py` as "say dot pie", and `401` as "four oh one".

## Output

`OUT/script.md` is an **outline only**: one line per slide. Write the full narration once, straight into the slide JSON:

```markdown
# {title}
Audience: … · Goal: …
- 01-intro · title · "Auth middleware" / "What runs before every request"
- 03-flow · flow · "How a request is checked": Read header → Verify JWT → Attach user → Handler
- 04-code · code · src/auth.ts L12–17 · steps 13-14 "No token? 401", 15-16 "Attach user"
```

Narration in the JSON, for a flow slide:
```json
"say": "How a request is checked. Every call to the API walks through these four steps, in order.",
"steps": [
  { "label": "Read header", "say": "Read header. First, the middleware looks at the authorization header, which is where the client puts its token." },
  { "label": "Verify JWT", "say": "Verify the J W T. It checks that the token's signature is real and hasn't expired, so a fake or old token is rejected." } ]
```
and for a code step:
```json
{ "lines": "13-14", "note": "No token? Stop with a *401*.", "say": "No token, stop with a four oh one. Lines thirteen and fourteen read the authorization header, and if it's empty the request is refused before any of your code runs." }
```
