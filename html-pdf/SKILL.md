---
name: html-pdf
description: Use when the user wants a PDF made - a report, invoice, resume/CV, letter, proposal, brochure, certificate, one-pager, ebook, handout or any printable document - or says "html-pdf". Builds the document first as an editable paged HTML file (one fixed-size section per page, previewed in the browser), iterates on it with the user, and converts it to PDF with headless Chrome only after the user approves. Not for reading, merging, splitting or filling existing PDFs (that is the pdf skill).
---

# HTML → PDF

Never generate the PDF directly. The working copy is an HTML file laid out as real pages: easy for
Claude to edit, and what the browser shows is what the PDF will be. The PDF is a one-command print
at the end, made only after the user approves.

Paths:
- `SKILL` = this skill's directory. `SKILL/assets/template.html` is the starting page shell,
  `SKILL/scripts/to-pdf.sh` is the converter.
- Output goes in the user's project (or the folder they name): `<slug>.html`, later `<slug>.pdf`
  next to it. Images go in a sibling folder and are linked with relative paths.

## Rules

1. **No PDF before approval.** Approval is the user saying so (yes, approve, looks good, make the
   PDF). Silence or "ok, change X" is not approval: change X, show it again.
   *Hints:* still make the PDF if the user asks for it directly ("just give me the PDF").
2. **One `<section class="page">` = one PDF page, fixed size.** Start from `template.html`. Never
   let content flow freely across pages; decide what goes on each page and move content between
   sections yourself.
   *Hints:* other size → change both `@page size` and `--page-w/--page-h` (Letter `8.5in 11in`,
   landscape A4 `297mm 210mm`, slide 16:9 `13.333in 7.5in`).
3. **Nothing overflows.** The template outlines any page whose content does not fit in red with a
   "CONTENT OVERFLOWS" label. A flagged page is a bug: fix it before showing the user (split the
   page, tighten the text, shrink the image), never by just shrinking the font a lot.
4. **Self-contained and print-safe.** Plain HTML + one `<style>` block, no build step, no framework,
   no JS that builds content. Fonts and images must load from a file path or URL that headless
   Chrome can reach. Units in `mm`/`pt`/`in`, not `vw`/`vh`.
   *Hints:* `break-inside: avoid` on table rows and cards; keep the template's
   `print-color-adjust: exact` so backgrounds print.
5. **Edit in place, keep it editable.** Change only what the user asked, with small edits to the
   HTML, not a rewrite. Keep clear class names and one CSS variable per brand colour so later
   changes stay one-line edits.
6. **Match the project; generic only without one.** Inside a project, the document's look comes from
   the design baseline (below): every colour, font, logo, spacing and shape choice traces back to it.
   Outside a project, use the template's simple generic look: clear hierarchy, generous margins, one
   accent colour.
   *Hints:* a look the user asks for wins over both. For anything beyond a plain document, if a
   design skill such as `the-designer` is installed, invoke it; inside a project, hand it the
   baseline as fixed brand constraints, so it decides layout and hierarchy, not a new identity.

## Design baseline (inside a project)

A separate step, finished before any page is written.

**Inside a project** = the working folder, or the folder the document is for, belongs to a codebase
or site that has a visual identity: styles, theme, UI components, logo or brand guide. In a monorepo,
study the app the document is about. A loose folder (home, Downloads, Documents), or a project where
you looked and found no visual identity, counts as outside: keep the template defaults and tell the
user in one line that you did.

1. **Study** what the project really renders. Follow the main screen or page from its entry file to
   its layout, header, cards, buttons and tables, and look at the logo files. Declared tokens and
   comments are only leads: count a value as part of the design when components use it.
   *Hints:* theme/token files, Tailwind config, global CSS, component library theme, `public/` and
   `assets/`, font imports, brand docs, existing PDFs or email templates. If the app is already
   running, a screenshot helps.
2. **Write the baseline** into the `DESIGN BASELINE` comment at the top of `<slug>.html`, filling every
   line with the value and the file it came from. Write "not found" where the project has none, then
   pick something that fits the rest.
3. **Apply it** to the template's `:root` variables and base styles, converted for paper: px spacing
   to `mm`, type sizes to `pt`, keeping the project's proportions (tight or airy, small or large
   heading contrast). Reuse its recognisable treatments, such as a header band, card border or table style.
   *Hints:* choose the logo version that reads on the background behind it, and never redraw or
   recolour it. Load fonts from the project's own files with `@font-face`, else from their web URL. For
   a dark UI, use its light theme or a light page with the same brand colours, unless the user wants dark.

## Workflow

1. **Gather** the content and the page size (default A4 portrait). Ask only for content you cannot
   find or infer.
2. **Baseline.** Copy `template.html` to `<slug>.html`. Inside a project, do the design baseline step
   now. Outside one, leave the template's look and set the baseline comment to `Source: generic`.
3. **Build** the pages in `<slug>.html`, one by one, using the baseline's variables.
4. **Check** it: open it in a browser (Playwright / browser tool if available) and screenshot each
   page, or at least confirm the expected number of pages render and none carries the `overflow`
   class. Inside a project, also compare it
   with the baseline: logo visible, fonts loaded, colours in their project roles. Fix what you see.
5. **Show** it: `open <slug>.html` (macOS; `xdg-open` on Linux) and give the path. Say how many
   pages and, in one or two lines, which design it follows (project colours, fonts and logo, or
   generic). Ask for changes or approval.
6. **Iterate** on the user's changes (rules 1, 3, 5) and show it again.
7. **On approval**, convert:
   ```bash
   bash <SKILL>/scripts/to-pdf.sh <slug>.html          # writes <slug>.pdf next to it
   bash <SKILL>/scripts/to-pdf.sh <slug>.html out.pdf  # or name it
   ```
   It finds Chrome, Chromium or Edge (or uses `$CHROME`). Check the page count matches the number
   of `.page` sections, then give the user the PDF path. Keep the HTML: later edits start from it.
