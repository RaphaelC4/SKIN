# SKIN site — Hallmark audit (2026-12-31)

Method: thin adapted Hallmark skill (`~/workspace/custom-skills/hallmark_design/`),
manual + static checks on `ui/index.html` (46 KB). Upstream `sloplint.mjs`
was read, NOT run: cloned content failed an execution-risk check, so no
upstream code was executed and no --render/puppeteer was installed.
Findings ranked Floor / Reflex / Finish. No fixes applied yet.

## Floor (never waivable)

1. **Eyebrow / tracked-caps labels everywhere.** 20 eyebrow/kicker hits,
   10 `text-transform:uppercase`, letter-spacing up to .12em on labels.
   Hallmark house rule: labels in body face, sentence case, untracked.
   Fix: restyle section labels/badges to sentence case, remove tracking.
2. **`overflow-x:hidden`, no `clip`.** Gate 34 wants `overflow-x:clip`
   on html+body. Fix: swap hidden -> clip on both.
3. **`transition: all` present.** Fix: name transform/opacity explicitly.
4. **Literal colours past tokens.** 128 hex literals; :root tokens exist
   but many rules bypass them. Fix: move literals into tokens.
5. **Word budget.** ~1,165 visible words; Hallmark cap ~450/page,
   ~80/screen. User also wants far fewer words. Fix: cut duplicated
   explanation, let demo/table/passport carry it.
6. **Middle-dot meta strings.** 24 `·` joins (ticker, passport summary,
   status lines). Fix: real separators/layout, or keep only in data rows
   with a recorded waiver.

Passing Floor checks: `:focus-visible` present; `prefers-reduced-motion`
present; no `100vw`; no vh hero; no purple-blue gradient; no invented
metrics (CATFI/sample numbers verified, discrepancies noted); ink
#2E2348 on cream ~13.7:1, on mint ~11.6:1 (AA pass). Accent green
#17724F on cream should be checked wherever used for small text.

## Reflex (fix or waive on record)

1. **One highlighted word in every heading.** All 7 section heads use
   `<span class="hl">` on the last word(s) — classic AI tell (38iii).
   Fix: whole head one way; vary with line breaks/size, keep highlight
   once in hero at most.
2. **Emoji as icons.** 10 emoji hits in UI text. Fix: text labels or
   inline SVG/CSS marks.
3. **Mono as costume.** `--mono` used beyond code/figures (labels/meta).
   Fix: mono only for hashes/numbers; labels in body face.
4. **System display face.** `--font` is system stack, no display face.
   Waivable for phone-light performance, but record the reason; or add
   one display face for heads only.
5. **Card-grid sameness.** Step cards / limits cards / users-agents cards
   repeat equal-tile rhythm. Fix: vary widths/heights per section.
6. **Cream-paper look.** Warm cream + pastel could read as the named
   AI look, but user explicitly pinned nursery-rhyme colours — guard
   holds; record waiver, keep pigment/contrast so it stays soft-not-dull.

## Finish (answer, don't block)

- Ticker marquee: check it pauses off-screen and under reduced motion.
- Passport foil cards: ensure text contrast on gradient washes.
- Nav pill row on small phones: confirm no clipped last item.
- Footer status line repeats hero status; trim.

## Could not check without browser render

Hero fold at 1280x800 and phone widths, horizontal scroll at 320-1920,
rendered contrast on gradients, section gaps/mass, heading wrap,
animation behaviour. User's phone check remains the visual verdict.

## Applied 2026-12-31 (user: "I want it applied in skin site, I love their themes")

Theme dealt from Hallmark catalog: **Sticker** chosen (playful, creator,
die-cut borders, full palette); runners-up Carnival (too loud) and Bloom
(too quiet). Adapted soft: coral/mint/butter fills instead of hot pink/lime,
plum ink, white die-cut borders, hard offset shadows, Bowlby One SC +
Sofia Sans. CSS stamp in ui/index.html records decisions and waivers
(cream paper user-pinned, numbered labels user-organised).

Floor+Reflex fixes applied: eyebrows/tracked caps removed, words cut
(1,193 visible -> 1,024; running prose 537, inside Taste ~650 budget;
hero trimmed, stat tiles removed as repetition), all colours tokenised
(0 hex outside :root), overflow-x:clip, no transition:all, middle dots
0, heading highlights removed (hero once), emoji/symbol icons replaced
with CSS marks and named buttons ("Watch the demo", "Play demo"),
card rhythm varied (offset steps, wider bonded card, limits grid).
Functionality preserved; scripts node --check pass. No browser render
available: phone check remains the visual verdict.
