---
name: HLSG – Hết Lạc Sài Gòn
description: Traffic map for Ho Chi Minh City during metro construction; calm neutral surfaces with one coral accent.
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
  ink: "#1c1c1e"
  bg: "#f5f5f7"
  surface: "#ffffff"
  surface-2: "#f2f2f5"
  surface-3: "#e8e8ed"
  text: "#1c1c1e"
  text-2: "#3a3a3c"
  muted: "#6e6e73"
  line: "#e5e5ea"
  line-strong: "#d1d1d6"
  bg-dark: "#0b0b0d"
  surface-dark: "#1c1c1e"
  surface-2-dark: "#2c2c2e"
  surface-3-dark: "#3a3a3c"
  text-dark: "#f5f5f7"
  text-2-dark: "#d1d1d6"
  muted-dark: "#98989d"
  line-dark: "#2f2f33"
  line-strong-dark: "#48484a"
  team-paper: "#faf6ef"
  team-paper-2: "#f3ece0"
  team-card: "#fffdf8"
  team-ink: "#1f1d1a"
  team-ink-2: "#4a463f"
  team-muted: "#7a746a"
  team-line: "#d9cfbf"
  team-coral: "#f0533c"
  team-coral-soft: "#fde4dc"
  team-note: "#fff3dc"
  team-paper-dark: "#17150f"
  team-card-dark: "#201d15"
  team-ink-dark: "#f3ecde"
  team-coral-dark: "#ff7a63"
  landing-black: "#000000"
  landing-white: "#ffffff"
  landing-glass: "rgba(255, 255, 255, 0.01)"
  brand-paper: "#faf4ec"
typography:
  title:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "21px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "19px"
    fontWeight: 750
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14.5px"
    fontWeight: 650
  label:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.06em"
  team-display:
    fontFamily: "Patrick Hand, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(72px, 13vw, 140px)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0.005em"
  team-headline:
    fontFamily: "Patrick Hand, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(36px, 5.4vw, 54px)"
    fontWeight: 400
    lineHeight: 1.05
  team-body:
    fontFamily: "Be Vietnam Pro, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.65
  landing-display:
    fontFamily: "Playfair Display, Noto Serif, Times New Roman, Times, serif"
    fontSize: "clamp(46px, 7.4vw, 88px)"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-2.5px"
  landing-body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "clamp(14px, 1.4vw, 16px)"
    fontWeight: 300
    lineHeight: 1.45
rounded:
  row: "10px"
  control: "12px"
  field: "14px"
  fab: "16px"
  card: "18px"
  panel: "22px"
  pill: "99px"
  landing-card: "20px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  team-section: "56px"
  landing-section: "96px"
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
  team-button:
    backgroundColor: "{colors.team-card}"
    textColor: "{colors.team-ink}"
    padding: "10px 20px"
  team-button-ink:
    backgroundColor: "{colors.team-ink}"
    textColor: "{colors.team-paper}"
  team-button-ink-hover:
    backgroundColor: "{colors.team-coral}"
  landing-cta-solid:
    backgroundColor: "{colors.landing-white}"
    textColor: "{colors.landing-black}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  landing-glass-card:
    backgroundColor: "{colors.landing-glass}"
    textColor: "{colors.landing-white}"
    rounded: "{rounded.landing-card}"
    padding: "24px"
---

# Design System: HLSG – Hết Lạc Sài Gòn

## Overview

**Creative North Star: "The Calm Map, One Coral Pin"**

The primary product, the map at incident404.com, is an operating tool that people check on a phone right before or while riding a motorbike through metro works. The system serves that glance. Surfaces are neutral, close to white in light mode and close to black in dark mode. Hairline borders separate them, shadows are very soft, and the only saturated colour on any control is the coral of the logo. Traffic green, amber and red belong to the map data, not to the chrome. Motion is short (0.12–0.2s) and moves only transform and opacity. The source states this intent directly at the top of `web/src/theme.css`: "Calm neutral surfaces, ONE warm coral accent taken from the logo, hairline borders, very soft shadows, no glows and no gradients on controls."

The map is the content; every control floats over it as a solid card. Density is moderate and touch-first: controls are 42–52px tall, and a user-facing Text size setting scales every control layer with CSS `zoom` through `--ui-scale` (1 / 1.15 / 1.3, and 0.15 smaller on phones) while the map itself stays unscaled. Light and dark are full peers, switched by `data-theme` on `<html>`.

Two other web surfaces deliberately use a different visual world and keep their own tokens, prefixed `team-` and `landing-` in the frontmatter. **The group website `/nhom`** ("Group Notebook") is hand-drawn and minimal: warm paper with a dot grid, coral ink, Patrick Hand titles, sketchy uneven-corner pen borders, and doodles that draw themselves once. **The product landing `/gioi-thieu`** ("Night Trailer") is dark and cinematic: pure black, white text, background videos under a dark veil, liquid-glass panels, Playfair Display italic headlines and Barlow body, with blur-in motion. The coral accent and the hand-drawn S-route logo are the only things the three share. Rejected directions that must not return: liquid glass on the map UI, road-sign styling, neon.

**Key Characteristics:**
- One accent (coral) on neutral surfaces; status colours appear only on chips and on the map.
- Solid cards with 1px hairline borders and soft, low-opacity shadows; no gradients or glows on controls.
- Generous, Apple-like radii: 12px controls, 14px fields, 16px FABs, 18px cards, 22px panels and sheets.
- Be Vietnam Pro in every weight from 400 to 900, so Vietnamese diacritics always render in one face.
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

### Sub-surface palettes
- **Group Notebook (`/nhom`):** Warm Paper (`team-paper`) with a 22px dot grid at 7% ink, Cream Card (`team-card`), Pen Ink (`team-ink`), Sepia Line (`team-line`), the same Logo Coral (`team-coral`) for squiggle underlines, tape and the ink-button hover, and Sticky Note (`team-note`). Dark mode ("sổ tay ban đêm", night notebook) uses dark paper `team-paper-dark`, cream ink `team-ink-dark` and chalky coral `team-coral-dark`.
- **Night Trailer (`/gioi-thieu`):** pure black (`landing-black`), white text at 60–92% opacity steps, and glass at 1% white (`landing-glass`). Its only solid colour is the white CTA pill. It does not use coral on controls.
- **Brand assets** (`web/public/brand/`): the coral logo mark sits on Brand Paper (`brand-paper`).

### Named Rules
**The One Coral Rule.** Coral is the only saturated colour on map chrome. A second hue on a control (other than status chips and focus blue) is a bug.

**The Data Owns Colour Rule.** Green, amber and red mean traffic or report status. Never use them for decoration or brand.

## Typography

**Display Font:** Be Vietnam Pro (with system-ui, -apple-system, Segoe UI, Roboto)
**Body Font:** Be Vietnam Pro, weights 400/600/700/800/900 loaded with `display=swap`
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

### Sub-surface type
- **Group Notebook:** Patrick Hand at weight 400 for every title, button, nav link and handwritten note. Hero 72–140px, section titles 36–54px, both at line-height 1.05; buttons 21px; member names 24px. Body is Be Vietnam Pro 16px/1.65, lead text 17–19px/1.75 capped at 68ch.
- **Night Trailer:** Playfair Display *italic* 400 for headlines (hero 46–88px, section 48–96px, line-height 0.95, -2.5px tracking). It replaced Instrument Serif because Instrument Serif has no Vietnamese glyphs. Fallbacks are Noto Serif and Times, never Georgia, which breaks stacked marks. Body is Barlow 300 at 14–16px/1.45; nav and CTAs use Barlow 500–600.

### Named Rules
**The Full Diacritics Rule.** Every font must render Vietnamese stacked marks natively. A font without Vietnamese glyphs is not used, however good it looks.

## Layout

The map fills the viewport. All UI floats above it in a few fixed layers: top bar, side panel, FAB stack, legend, float cards, sheets and toasts. Each layer respects the `--safe-t` / `--safe-b` safe-area insets.

- **Breakpoint:** 900px. From 900px up, a floating side panel about 400px wide sits at the left, with the top bar and controls over the map. At 899px and below, the panel becomes a bottom sheet (22px top corners, top border only, upward shadow `0 -8px 30px rgba(0,0,0,0.08)`) with a 38×5px grip. The layers popover becomes a fixed sheet 12px from each side, at most `min(62dvh, 560px)` tall. Secondary breakpoints are 1180px and 380px.
- **Scaling:** control layers use `zoom: var(--ui-scale)` (1 / 1.15 / 1.3), and `calc(var(--ui-scale) - 0.15)` on phones. The desktop layers popover divides its max height by `--ui-scale`.
- **Rhythm:** gaps of 4, 6, 8, 10, 12 and 16px; card padding 16px; 12px edge gutters on phones.
- **Moderation (`/mod`):** a 248px sidebar plus content grid; the group-site editor caps at 880px.
- **Group Notebook:** content column `min(1080px, 100% - 32px)`, sections 56px apart, sticky blurred nav with a dashed bottom rule; mobile changes at 760px.
- **Night Trailer:** full-viewport video hero (`100svh`, min 680px), fixed nav 16px from the top with 32px side padding, sections with 96px top padding; changes at 900px and 767px.

## Elevation & Depth

Hybrid but quiet. Structure comes from tonal layering (mist background, white cards, grey fields) plus 1px hairlines. Shadows are soft and ambient, and they are what lifts a card off the map. Dark mode keeps the same structure with much heavier shadow opacity, because light shadows vanish on black.

### Shadow Vocabulary
- **Hairline lift** (`box-shadow: 0 1px 2px rgba(0,0,0,0.05)`; dark `0 1px 2px rgba(0,0,0,0.4)`): the traffic legend pill, the active tab in the older tab style.
- **Float** (`box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 6px 20px rgba(0,0,0,0.07)`; dark `0 1px 2px rgba(0,0,0,0.35), 0 8px 24px rgba(0,0,0,0.45)`): FAB stack, zoom control, rank FAB, top bar.
- **Overlay** (`box-shadow: 0 2px 6px rgba(0,0,0,0.04), 0 16px 40px rgba(0,0,0,0.1)`; dark `0 2px 8px rgba(0,0,0,0.4), 0 20px 50px rgba(0,0,0,0.55)`): panel, menus, popovers, context menu, sheets, detail cards, install hint, toasts.
- **Coral lift** (`box-shadow: 0 6px 18px rgba(240,83,60,0.28)`): the Report FAB only. It is the single tinted shadow in the app.
- **Focus halo** (`box-shadow: 0 0 0 4px` coral wash): search field focus.

Sub-surfaces: the Group Notebook uses offset "paper" shadows with no blur (`4px 5px 0` coral-soft on member-card hover, `6px 8px 0 -2px rgba(31,29,26,0.08)` on the contract sheet) and a soft photo shadow `0 1px 2px rgba(31,29,26,0.12), 0 10px 24px -12px rgba(31,29,26,0.25)`. The Night Trailer uses backdrop blur instead of shadow: `blur(4px)` for light glass and `blur(50px)` for strong glass. Each has an inset `0 1px 1px` white top highlight and a 1.4px masked gradient rim.

### Named Rules
**The No-Glow Rule.** No glows, gradients or backdrop blur on map controls. Depth on the map is a solid card, a hairline and a soft shadow.

## Shapes

The map UI is softly rounded and consistent. Rows are 10px (menu items 10px, nav links 11px), buttons 12px, fields and icon buttons 14px, FABs and leaderboard rows 16px, cards and popovers 18px, panels and sheets 22px, and legends, chips and counters are full pills (99px). A small 38px icon tile in a list uses 12px. Borders are 1px hairlines, with 1.5px on the editor's fieldsets. Nothing is sharp-cornered and nothing is clipped into custom silhouettes.

The Group Notebook deliberately breaks symmetry. Sketch cards use elliptical uneven corners (`14px 22px 16px 24px / 22px 14px 24px 16px`), rotated through three variants with `:nth-child`. Borders are a 1.75px pen line at 80–85% ink, and avatars are slightly lopsided circles (`48% 52% 50% 50% / 52% 48% 52% 48%`). The Night Trailer uses pills (999px) for nav, badges and CTAs, and 20px for glass cards.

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

### Group Notebook components
- **Hand button:** Patrick Hand 21px on cream card, pen border, uneven corners. Hover tilts it -1.2° and lifts it 2px (0.18s). The ink variant fills with ink and turns coral on hover.
- **Sketch card:** cream card, pen border, one of three uneven corner sets. It fades up 16px over 0.6s when revealed.
- **Squiggle underline:** a coral 3.2px hand-drawn stroke under title words, wiped in by a clip-path over 0.9s. Doodles and the logo road draw in with `stroke-dashoffset` over 1.1s.
- **Focus:** 2px *dashed* coral outline with a 3px offset.

### Night Trailer components
- **Liquid glass panel:** 1% white with luminosity blend, 4px or 50px backdrop blur, an inset top highlight and a masked gradient rim. 20px corners for cards, 999px for the nav pill.
- **Solid CTA:** white pill with black 600 text; hover is 85% white.
- **Blur-in headline:** words rise 50px from `blur(10px)` over 0.7s ease-out. Blocks rise 20px from blur over 0.8s.
- **Video hero:** muted, autoplaying, lazy-loaded video under a radial black veil (15% to 55%), plus a stronger vertical veil (up to 80%) behind the capability cards.
- **Focus:** 2px outline at 80% white.

## Do's and Don'ts

### Do:
- **Do** use coral (`accent`) for the one primary action per view and for "on" states; use `accent-deep` for its hover.
- **Do** float map UI as solid white (or `surface-dark`) cards with a 1px hairline and the Float or Overlay shadow.
- **Do** keep transitions between 0.12s and 0.2s on `cubic-bezier(0.22, 1, 0.36, 1)`, animating only transform, opacity, background-color and box-shadow; press feedback is scale 0.94–0.97.
- **Do** add any new control layer to the `zoom: var(--ui-scale)` list so the Text size setting reaches it, and leave the map unscaled.
- **Do** define every new colour token for both `:root` and `:root[data-theme='dark']`.
- **Do** switch reduced motion off for every new animation under `prefers-reduced-motion: reduce`.
- **Do** keep each sub-surface inside its own token set: `team.css` variables for `/nhom`, `landing.css` classes for `/gioi-thieu`.

### Don't:
- **Don't** put liquid glass, backdrop blur, glows or gradients on the map UI (rejected 2026-10-17); glass belongs only to `/gioi-thieu`.
- **Don't** use road-sign styling (yellow/black chevrons, sign plates) or neon on any surface (rejected 2026-10-28).
- **Don't** introduce a second accent hue on map controls, or use traffic green/amber/red as decoration.
- **Don't** reintroduce the old blue primary (`#1a56db`) or the ink/amber primary buttons from the top of `styles.css`; `theme.css` supersedes them.
- **Don't** use a font that lacks Vietnamese glyphs, or fall back to Georgia for Vietnamese headings.
- **Don't** bring Patrick Hand, sketchy borders, Playfair Display or background video into the map app.
