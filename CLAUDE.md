# CLAUDE.md — Code, the interview guide

Instructions for any assistant (or person) editing this repository.

## Standing rules from the owner

1. **The last page is always the references page.** `sources.md` ("Sources & Further Reading") must stay the
   **final entry** in `_config.yml` → `navigation`, and must list every repository, open-source tool, book, paper,
   standard, vendor document, company page, candidate report and article used to write the site. `sources.md` is
   generated: add the source to the chapter's `## References` table (or to `tools/sources_extra.yml` if no chapter
   cites it), run `python3 tools/build_sources.py`, and commit both in the same commit. `tools/check_site.py` fails
   if `sources` is not the last navigation entry or if `sources.md` is stale.
2. **The appearance selector is a paint-palette icon, icon only** — no text label beside it, and never "Aa".
   It lives in `_layouts/default.html` (`#prefsOpen`).
3. **Visuals explain the concept.** Every pattern chapter has at least one trace (`<div class="trace" data-trace="…">`)
   or plate (`<figure class="plate" data-plate="…">`), and labs where a number is worth playing with.
4. **Company information is dated and sourced.** Say whether a claim is official (company page) or candidate-reported,
   cite it, and never present reported questions as leaked or verified. Company tags in `_data/problems.yml` need a
   public report behind them; Apple, NVIDIA, OpenAI and Anthropic tags only with a cited report.
5. **Link instead of repeating.** When a topic is covered in depth by a companion guide, add it to the chapter's
   `related:` front matter (ids from `_data/related.yml`) rather than duplicating the material.

6. **The Big Picture comes first, a ten-year-old comes last.** `big_picture.html` opens the guide. Every chapter and toolbox page
   ends with a summary for a ten-year-old with something to try (`_data/ten.yml`, printed by `_includes/ten.html`).

## Chapter template

Front matter `title`, `description`, `related`. Then `# Title`, `> **The one-sentence version:** …`, a
**Reach for it when the problem says:** list (`<ul class="cues">`), the sections, then `## Problem Ladder`
(`{% include ladder.html pats="id …" %}`) for coding chapters, `## Key Takeaways`, `## Check Yourself`
(`<details class="check" markdown="1">`), `## References`, and a final `**Next:** [… →](….md)` line.
Callouts: `<div class="callout note|pitfall|tip|listen|ai|deeper|caveat" markdown="1">`. No inline `style=`.

## Build and check

```bash
export LC_ALL=C.UTF-8
bundle exec jekyll build --baseurl /code
python3 tools/run_snippets.py [0-9]*.md toolbox/*.md   # runs every ```python block followed by an empty ```text block and fills in its output
python3 tools/run_snippets.py --check [0-9]*.md         # fails if a printed output is stale
python3 tools/build_sources.py                         # regenerate sources.md
node tools/test_labs.js                                # lab arithmetic agrees with the chapters
node tools/test_bigpic.js                              # the drawing, and every number in its text (bigpic.facts.js)
python3 tools/check_reader.py _site /code              # the owner's rules on the built site, and every internal link
python3 tools/check_site.py                            # structure, ids, links, anchors, sources-last rule
```

A code block whose first line is `# no-run` is never executed (use it for PyTorch or CUDA code). Each block runs in a
fresh interpreter, so it must define everything it uses.

## Layout of the repository

- `README.md` (home), chapters `00_…md` to `47_…md`, the Toolbox in `toolbox/`, instruments `atlas.md`, `problems.md`,
  `plans.md`, `labs.md`, `cheatsheet.md`, and `sources.md` last.
- `_data/patterns.yml` — the Pattern Atlas (cues, move, cost, chapter, trace); `_data/problems.yml` — the Problem Bank
  and every chapter ladder; `_data/labs.yml` — the Lab Bench; `_data/related.yml` — companion-guide links.
- `assets/js/iv-core.js` — pure functions and the step-through traces (tested by `tools/test_labs.js`);
  `iv-figs.js` — the trace and plate renderer; `iv-plates.js` — plates and animated stories; `iv-labs.js` — labs;
  `iv-ui.js` — chrome, search, progress and trackers; `assets/css/trace.css` — the design system.
- The Big Picture is one question about eight prices. Text in `_data/bigpic.yml`, drawing in `assets/js/bigpic.js` (it counts
  the pairs, windows and bags itself), camera in `tour.js` and `tour.css` (shared with sibling guides; the `--t-*` colours at
  the end of `tour.css` are this guide's).
- `redirects/` — stubs that send the old `01_numpy.html` … `11_tensorrt.html` URLs to `toolbox/`.

## Footer bar and search tags

- `assets/js/footbar.js` adds Star, Bookmark, Share, Cite and the visitor count after the feedback link. The file is the same
  in every guide: change it everywhere at once.
- `_includes/seo.html` writes the canonical address, preview card and citation tags. The preview picture is
  `assets/social.png` (1200 × 630, a screenshot of the home page): retake it after a redesign.

## Languages

- The chapters are written in English only. `assets/js/i18n.js` shows them in Chinese, block by block, from the generated dictionaries in
  `i18n/zh/`. It is the same file in every guide: change it everywhere at once. Never edit a dictionary by hand.
- After an edit the changed paragraph shows in English until the dictionaries are made again. How:
  `scripts/guides-i18n/README.md` in `divine-benevolence.github.io`.
- `translate="no"` on an element keeps it, and all inside it, in English.
