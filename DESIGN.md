---
name: HLSG – Hết Lạc Sài Gòn
description: Traffic map for Ho Chi Minh City during metro construction; "Paper Atlas" – warm paper, near-black ink, one coral accent.
colors:
  accent: "#f0533c"
  accent-deep: "#d8432d"
  accent-soft: "#fdece8"
  accent-dark: "#ff6a52"
  accent-deep-dark: "#ff806b"
  accent-soft-dark: "rgba(255, 106, 82, 0.14)"
  focus-blue: "#3478f6"
  rank-gold: "#e0a100"
  rank-gold-line: "#f2c94c"
  ok-green: "#15803d"
  danger-red: "#dc2626"
  warn-amber: "#d97706"
  flow-free: "#16a34a"
  flow-slow: "#f59e0b"
  flow-jam: "#dc2626"
  ink: "#0d0c0b"
  bg: "#f2f0ec"
  surface: "#fbfaf7"
  surface-2: "#f0eee9"
  surface-3: "#e6e3dc"
  text: "#0d0c0b"
  text-2: "#36332f"
  muted: "#6c675f"
  line: "#e7e3db"
  line-strong: "#d3cdc2"
  bg-dark: "#0f0e0d"
  surface-dark: "#1a1917"
  surface-2-dark: "#252321"
  surface-3-dark: "#312e2b"
  text-dark: "#f2f0ec"
  text-2-dark: "#d6d2ca"
  muted-dark: "#9d978d"
  line-dark: "#2d2a27"
  line-strong-dark: "#45413c"
  atlas-paper: "#f2f0ec"
  atlas-card: "#fbfaf7"
  atlas-ink: "#0d0c0b"
  atlas-coral-ink: "#c4381f"
  atlas-land: "#ebe8e1"
  atlas-road: "#ffffff"
  atlas-water: "#c8d4d2"
  atlas-paper-dark: "#0f0e0d"
  atlas-ink-dark: "#f2f0ec"
  atlas-land-dark: "#161513"
  brand-paper: "#faf4ec"
typography:
  title:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "21px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "19px"
    fontWeight: 750
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14.5px"
    fontWeight: 650
  label:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.06em"
  atlas-display:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(36px, 5.4vw, 86px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  atlas-body:
    fontFamily: "Inter Tight, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  row: "10px"
  control: "12px"
  field: "14px"
  fab: "16px"
  card: "18px"
  panel: "22px"
  pill: "99px"
  atlas-frame: "20px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  atlas-section: "clamp(84px, 10vw, 140px)"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.accent-deep}"
  button-ghost:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "42px"
  button-ghost-hover:
    backgroundColor: "{colors.surface-3}"
  button-icon:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.field}"
    size: "48px"
  fab-report:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.card}"
  fab:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.fab}"
  search-field:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.field}"
    height: "50px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  chip:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.pill}"
    padding: "0 9px"
    height: "24px"
  count-badge:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-deep}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
  tab-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    height: "42px"
    padding: "0 16px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "16px"
  menu-item-hover:
    backgroundColor: "{colors.surface-2}"
    rounded: "{rounded.row}"
  atlas-pill:
    backgroundColor: "{colors.atlas-ink}"
    textColor: "{colors.atlas-paper}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  atlas-pill-hover:
    backgroundColor: "{colors.accent}"
---

# Design System: HLSG – Hết Lạc Sài Gòn

## Overview

**Creative North Star: "Paper Atlas"**

Every HLSG surface is a sheet of a city atlas: warm paper (`#f2f0ec`), near-black ink (`#0d0c0b`) and one coral route, the colour of the logo. The map at incident404.com is an operating tool that people check on a phone right before or while riding a motorbike through metro works, so on the map the system serves that glance: solid paper cards with hairline borders and soft warm shadows float over the tiles, and the only saturated colour on any control is coral. Traffic green, amber and red belong to the map data, not to the chrome. Motion is short (0.12–0.2s) and moves only transform and opacity.

The map is the content; every control floats over it as a solid card. Density is moderate and touch-first: controls are 42–52px tall, and a user-facing Text size setting scales every control layer with CSS `zoom` through `--ui-scale` (1 / 1.15 / 1.3, and 0.15 smaller on phones) while the map itself stays unscaled. Light and dark are full peers, switched by `data-theme` on `<html>`; dark mode is "night paper" (`#0f0e0d`) with paper-coloured ink.

The two marketing surfaces share the same paper, ink, coral and typeface, and spend more on motion and scale. **The product landing `/gioi-thieu`** opens on a scroll-scrubbed story drawn as an inline-SVG city map (no video): the route draws itself, a metro barrier appears, the route bends around it, roads take forecast colours, then riders split over two routes, while four short panels cross-fade over it. **The group website `/nhom`** opens on a member spotlight: one person at a time, chosen from a row of avatars, with the backdrop tint, a huge initials monogram (or the uploaded portrait) and the words cross-fading. Rejected directions that must not return: liquid glass on the map UI, road-sign styling, neon; the earlier hand-drawn notebook (`/nhom`) and dark cinematic video trailer (`/gioi-thieu`) were replaced on 2026-10-29.

**Key Characteristics:**
- One accent (coral) on warm paper surfaces; status colours appear only on chips and on the map.
- Solid cards with 1px hairline borders and soft, low-opacity shadows; no gradients or glows on controls.
- Generous, Apple-like radii: 12px controls, 14px fields, 16px FABs, 18px cards, 22px panels and sheets.
- Inter Tight, one variable file for every weight from 400 to 900, with full Vietnamese diacritics; Be Vietnam Pro is the fallback.
- Text-size setting scales the controls with `zoom`, never the map.
- Short, subtle motion; everything honours `prefers-reduced-motion`.

## Colors

The palette is neutral grey surfaces with a single warm coral, re-tuned brighter for dark mode.

### Primary
- **Logo Coral** (`accent`): the only action colour. Primary buttons, the Report FAB, active tabs, active FAB icons, the search field's focus border, leaderboard points and the rotating place name under the brand. In dark mode it becomes **Lit Coral** (`accent-dark`), which is brighter so it holds contrast on near-black.
- **Pressed Coral** (`accent-deep` / `accent-deep-dark`): hover state of every coral fill, and text colour on coral-soft badges.
- **Coral Wash** (`accent-soft` / `accent-soft-dark`): count badges next to section titles and the 4px focus halo around the search field.

### Secondary
- **Focus Blue** (`focus-blue`): keyboard `:focus-visible` outlines (2px, 2px offset), focus rings on generic inputs, links and the "verified" chip. This comes from the older layer in `styles.css` that `theme.css` does not override.

### Tertiary
- **Rank Gold** (`rank-gold`, `rank-gold-line`): leaderboard only. The rank FAB icon, the #1 rank number and the #1 row border.

### Neutral
- **Mist** (`bg` / `bg-dark`): the app background behind the map and the moderation pages.
- **Card White** (`surface` / `surface-dark`): every floating card, panel, sheet, popover and FAB.
- **Field Grey** (`surface-2` / `surface-2-dark`): resting search field, ghost buttons, icon buttons, hover rows, the tab track.
- **Pressed Grey** (`surface-3` / `surface-3-dark`): hover on ghost and icon buttons, neutral chips.
- **Ink** (`text`, `text-2`, `muted` and their `-dark` pairs): primary text, secondary text and FAB icons, then captions, section titles and menu icons.
- **Hairline** (`line`, `line-strong` and dark pairs): 1px card borders, FAB stack dividers, input strokes and the sheet grip.

### Status and data colours
- **Chips:** `ok-green`, `warn-amber`, `danger-red` and focus blue, each shown as a 14–18% `color-mix` tint with full-strength text.
- **Traffic flow on the map:** `flow-free`, `flow-slow`, `flow-jam` (`FLOW_COLORS` in `MapView.tsx`). Route previews use the slow amber as an 8px halo at 0.3 opacity under a 3px dashed line.

### Marketing surfaces (`/gioi-thieu`, `/nhom`)
- **Paper and ink:** paper `atlas-paper` with a faint SVG grain, cards `atlas-card`, ink `atlas-ink` at 100% / 68% / 38% opacity steps for text, secondary text and faint marks, hairlines at 14% ink. Dark mode swaps paper and ink (`atlas-paper-dark`, `atlas-ink-dark`).
- **The pill:** the primary call to action is an ink pill with paper text; on hover it turns coral. Coral text uses `atlas-coral-ink` (`#c4381f`) on paper so it passes AA.
- **The drawn city (`/gioi-thieu`):** land `atlas-land`, white roads with a warm casing, a rotated street grid, water `atlas-water`, sage parks, metro line 1 as a dashed ink line with station rings. The route is coral, the alternative route is ink, forecast colours are the map's own flow green / amber / red.
- **Member tint (`/nhom`):** each member keeps an accent colour from the content; it is used only as a 9–14% tint of the paper behind them and for their initials, never on controls.
- **Brand assets** (`web/public/brand/`): the coral logo mark sits on Brand Paper (`brand-paper`).

### Named Rules
**The One Coral Rule.** Coral is the only saturated colour on map chrome. A second hue on a control (other than status chips and focus blue) is a bug.

**The Data Owns Colour Rule.** Green, amber and red mean traffic or report status. Never use them for decoration or brand.

## Typography

**Display Font:** Inter Tight (with Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto)
**Body Font:** Inter Tight, variable weight 400–900, loaded without blocking the first paint (`display=swap`)
**Label/Mono Font:** ui-monospace, JetBrains Mono, Consolas (code only)

**Character:** A single humanist sans in many weights. Hierarchy comes from weight (550–800) and a few pixel sizes, not from a second family. Fractional weights (550, 650, 750) are deliberate.

### Hierarchy
- **Title** (800, 21px, -0.01em): the "HLSG" brand name in the top bar.
- **Headline** (750, 19px): sheet headers. Leaderboard hero heading is 28px.
- **Title-small** (700, 17px): report/place detail titles.
- **Body** (400, 16px, 1.5): panel text; base set in the "Design v2" block of `styles.css`. Search input 16px at weight 500.
- **Button** (650, 14.5px): all `.btn`; small 13px, large 16px.
- **Label** (700, 13px, 0.06em, uppercase): section titles in the side panel, in muted grey.
- **Caption** (500, 12.5px): rotating tagline under the brand. Chips 12px at 650.

### Marketing type
Inter Tight at weight 400 for every headline, tracked to -0.035em (never tighter than -0.04em), line-height 1.04 so stacked Vietnamese marks never touch the line above. Landing hero 40–86px, section titles 32–68px, closing line 38–92px; `/nhom` spotlight title 36–82px. Body 15.5–18.5px at 1.55–1.7, secondary text at 68% ink, measure capped at 44–60ch. Labels, links and buttons at 500.

### Named Rules
**The Full Diacritics Rule.** Every font must render Vietnamese stacked marks natively. A font without Vietnamese glyphs is not used, however good it looks.

## Layout

The map fills the viewport. All UI floats above it in a few fixed layers: top bar, side panel, FAB stack, legend, float cards, sheets and toasts. Each layer respects the `--safe-t` / `--safe-b` safe-area insets.

- **Breakpoint:** 900px. From 900px up, a floating side panel about 400px wide sits at the left, with the top bar and controls over the map. At 899px and below, the panel becomes a bottom sheet (22px top corners, top border only, upward shadow `0 -8px 30px rgba(0,0,0,0.08)`) with a 38×5px grip. The layers popover becomes a fixed sheet 12px from each side, at most `min(62dvh, 560px)` tall. Secondary breakpoints are 1180px and 380px.
- **Scaling:** control layers use `zoom: var(--ui-scale)` (1 / 1.15 / 1.3), and `calc(var(--ui-scale) - 0.15)` on phones. The desktop layers popover divides its max height by `--ui-scale`.
- **Rhythm:** gaps of 4, 6, 8, 10, 12 and 16px; card padding 16px; 12px edge gutters on phones.
- **Moderation (`/mod`):** a 248px sidebar plus content grid; the group-site editor caps at 880px.
- **`/gioi-thieu`:** fixed chrome with a paper fade, then a 470vh story section (430vh on phones) whose stage is sticky at 100svh. On desktop the panel text sits in the left 38% and the camera frames the map in the right 56%; below 900px the text sits at the top and the map fills the lower half. Then a verified-alerts block (screenshot left, three numbered steps right, three facts underneath), a centred closing call to action and the footer.
- **`/nhom`:** a full-viewport member spotlight (title top-left, the member's part of the report top-right, avatar row and a meta line at the bottom), then blocks of at most 1240px with 84–140px between them: product, prototype video, photos and activities only once the group has added them, and a one-line link to the group contract.

## Elevation & Depth

Hybrid but quiet. Structure comes from tonal layering (mist background, white cards, grey fields) plus 1px hairlines. Shadows are soft and ambient, and they are what lifts a card off the map. Dark mode keeps the same structure with much heavier shadow opacity, because light shadows vanish on black.

### Shadow Vocabulary
- **Hairline lift** (`box-shadow: 0 1px 2px rgba(0,0,0,0.05)`; dark `0 1px 2px rgba(0,0,0,0.4)`): the traffic legend pill, the active tab in the older tab style.
- **Float** (`box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 6px 20px rgba(0,0,0,0.07)`; dark `0 1px 2px rgba(0,0,0,0.35), 0 8px 24px rgba(0,0,0,0.45)`): FAB stack, zoom control, rank FAB, top bar.
- **Overlay** (`box-shadow: 0 2px 6px rgba(0,0,0,0.04), 0 16px 40px rgba(0,0,0,0.1)`; dark `0 2px 8px rgba(0,0,0,0.4), 0 20px 50px rgba(0,0,0,0.55)`): panel, menus, popovers, context menu, sheets, detail cards, install hint, toasts.
- **Coral lift** (`box-shadow: 0 6px 18px rgba(240,83,60,0.28)`): the Report FAB only. It is the single tinted shadow in the app.
- **Focus halo** (`box-shadow: 0 0 0 4px` coral wash): search field focus.

Marketing surfaces: the screenshot frame uses a soft long shadow (`0 2px 6px` plus `0 30px 60px -30px` at 35% ink); everything else is flat paper separated by hairlines. No glass, no blur on controls.

### Named Rules
**The No-Glow Rule.** No glows, gradients or backdrop blur on map controls. Depth on the map is a solid card, a hairline and a soft shadow.

## Shapes

The map UI is softly rounded and consistent. Rows are 10px (menu items 10px, nav links 11px), buttons 12px, fields and icon buttons 14px, FABs and leaderboard rows 16px, cards and popovers 18px, panels and sheets 22px, and legends, chips and counters are full pills (99px). A small 38px icon tile in a list uses 12px. Borders are 1px hairlines, with 1.5px on the editor's fieldsets. Nothing is sharp-cornered and nothing is clipped into custom silhouettes.

The marketing surfaces use pills (999px) for calls to action, icon buttons and member chips, 18–20px for the screenshot and the video frame, 24px for the member portrait tile and full circles for avatars.

## Components

### Buttons
Tactile and plain: a flat fill, a small press-scale, no shadow.
- **Shape:** gently rounded (12px; small 10px, large 14px, icon 14px).
- **Primary:** coral fill, white text, no border, 42px high with 16px horizontal padding; 650 weight.
- **Hover / Focus:** hover darkens to pressed coral. Press scales to 0.97 over 0.15s `cubic-bezier(0.22, 1, 0.36, 1)`. Keyboard focus shows a 2px focus-blue outline.
- **Ghost:** field-grey fill, no border; hover goes to pressed grey.
- **OK / Danger:** solid green or red with white text, for moderation decisions only.
- **Disabled:** 50% opacity, not-allowed cursor.

### Map FABs
- **FAB stack:** white card with a hairline border, 16px corners, Float shadow, and 1px dividers between buttons. Icons are text-2 and turn coral when the layer is on. Hover uses field grey; press scales to 0.94.
- **Report FAB (signature):** the one loud object on screen. Coral fill, white icon, 18px corners and the Coral lift shadow; press scales to 0.96.
- **Rank FAB:** 52px white tile, 16px corners, gold trophy icon.

### Chips
- **Style:** 24px pills, 12px/650 text, neutral pressed-grey fill. Status variants use a 14–18% tint of the status colour with full-strength text.
- **Count badge:** coral wash pill with pressed-coral 700 text, next to section titles.
- **Filter chip-button (legacy):** 34px outlined pill. Its on state is ink in light mode and amber in dark mode, still from `styles.css`.

### Cards / Containers
- **Corner Style:** 18px for cards, popovers and detail cards; 22px for the panel and sheets.
- **Background:** card white on mist.
- **Shadow Strategy:** Overlay for anything floating over the map; none for cards inside a panel (see Elevation & Depth).
- **Border:** 1px hairline.
- **Internal Padding:** 16px with 10px internal gaps.
- **Entrance:** menus, popovers and context menus use `soft-pop` (0.18s; from opacity 0, scale 0.98, translateY 4px). Sheets and toasts rise in over 0.2s.

### Inputs / Fields
- **Search field (signature):** 50px tall, 14px corners, field-grey fill, transparent border, no shadow. On focus it turns white with a coral border and a 4px coral-wash halo (0.2s).
- **Generic input / textarea / select:** white fill, 1px line-strong stroke, 12px corners, 10px 12px padding. Focus gives a focus-blue border and a 4px 16% blue halo.
- **Labels:** 13px/650 in text-2, 6px above the field.

### Navigation
- **Top bar:** a 60px white strip, 12px from the screen edges, with 18px corners, a hairline border and the Float shadow. It holds the logo, the 21px/800 "HLSG" name and the rotating coral place name, which slides up 60% and fades in over 0.4s.
- **Tabs:** a field-grey track with 4px padding. Tabs are 42px with 9px corners and 15.5px text; active tabs are coral with white text and inactive tabs are muted.
- **Menus:** 10px-radius items at weight 550 with muted icons; hover uses field grey.
- **Moderation sidebar:** 248px white column; links in muted text with 11px corners.

### Toasts
Ink pill-card (14px corners, 12px 16px padding, 14px/550 white text) with the Overlay shadow. Success and warning add a 4px left stripe (mint or amber); errors use a red fill.

### Paper Atlas components (`/gioi-thieu`, `/nhom`)
- **Chrome:** fixed, transparent over a paper fade; logo mark plus name at 17px/600, quiet links at 68% ink, 38px round icon buttons (language, theme) with a hairline, and the ink pill. A 2px coral reading-progress hairline on `/gioi-thieu`.
- **Ink pill:** 40px (50px large), 999px, ink fill, paper text at 500; hover lifts 2px and turns coral, press scales to 0.97.
- **Text link:** 500 weight with a 1.5px hairline underline 5px below; the underline turns coral on hover and a trailing arrow moves 3px.
- **Story stage:** an inline SVG redrawn by one requestAnimationFrame loop that sleeps whenever nothing moves (off screen, settled, tab hidden). Progress eases toward the scroll position (factor 0.12); the camera interpolates framed rectangles; route strokes, markers and labels keep their on-screen size at any zoom. Reduced motion shows the finished map and the panels in reading order.
- **Member spotlight:** layers cross-fade over 0.7s; the monogram or portrait settles from 5–8% offset over 1.4s; name and part re-enter with a 0.5s rise and 4px blur. Arrow keys move along the avatar row; the active avatar has a 3.5px ink ring and a dot above.
- **Reveal:** blocks rise 18px and fade in once over 0.8s; the landing screenshot opens with a clip-path wipe; steps arrive with a short stagger and a 6px blur.
- **Focus:** 2px coral outline, 3px offset.

## Do's and Don'ts

### Do:
- **Do** use coral (`accent`) for the one primary action per view and for "on" states; use `accent-deep` for its hover.
- **Do** float map UI as solid white (or `surface-dark`) cards with a 1px hairline and the Float or Overlay shadow.
- **Do** keep transitions between 0.12s and 0.2s on `cubic-bezier(0.22, 1, 0.36, 1)`, animating only transform, opacity, background-color and box-shadow; press feedback is scale 0.94–0.97.
- **Do** add any new control layer to the `zoom: var(--ui-scale)` list so the Text size setting reaches it, and leave the map unscaled.
- **Do** define every new colour token for both `:root` and `:root[data-theme='dark']`.
- **Do** switch reduced motion off for every new animation under `prefers-reduced-motion: reduce`.
- **Do** keep the marketing tokens in `landing.css` and `team.css` identical (same names and values) so `/gioi-thieu` and `/nhom` stay one world.

### Don't:
- **Don't** put liquid glass, backdrop blur, glows or gradients on any control (rejected 2026-10-17).
- **Don't** use road-sign styling (yellow/black chevrons, sign plates) or neon on any surface (rejected 2026-10-28).
- **Don't** introduce a second accent hue on map controls, or use traffic green/amber/red as decoration.
- **Don't** reintroduce the old blue primary (`#1a56db`) or the ink/amber primary buttons from the top of `styles.css`; `theme.css` supersedes them.
- **Don't** use a font that lacks Vietnamese glyphs, or fall back to Georgia for Vietnamese headings.
- **Don't** bring back background video, sketchy hand-drawn borders, Patrick Hand or Playfair Display (replaced 2026-10-29); motion on the marketing pages is drawn, not downloaded.
