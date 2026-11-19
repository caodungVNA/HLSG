---
name: HLSG – Hết Lạc Sài Gòn
description: Traffic map for Ho Chi Minh City during metro construction; map UI "Hướng A · full-screen map" (white cards over the map, cool greys, one coral), marketing pages "Bento" (pastel card mosaic).
colors:
  accent: "#c73a22"
  accent-deep: "#a92f1a"
  accent-soft: "#fde4df"
  accent-dark: "#ff6a4d"
  accent-deep-dark: "#ff8466"
  accent-soft-dark: "rgba(255, 106, 77, 0.16)"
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
  bg: "#f2f2f7"
  surface: "#ffffff"
  surface-2: "#efeff2"
  surface-3: "#e5e5ea"
  text: "#1c1c1e"
  text-2: "#3a3a3c"
  muted: "#6e6e73"
  line: "#e5e5ea"
  line-strong: "#d1d1d6"
  bg-dark: "#111113"
  surface-dark: "#1c1c1e"
  surface-2-dark: "#2c2c2e"
  surface-3-dark: "#3a3a3c"
  text-dark: "#f5f5f7"
  text-2-dark: "#d1d1d6"
  muted-dark: "#a1a1a6"
  line-dark: "#2c2c2e"
  line-strong-dark: "#48484a"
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
    fontFamily: "Inter, Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "21px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Inter, Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "19px"
    fontWeight: 750
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Inter, Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14.5px"
    fontWeight: 650
  label:
    fontFamily: "Inter, Inter Tight, Be Vietnam Pro, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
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
  control: "14px"
  field: "14px"
  fab: "14px"
  card: "24px"
  panel: "26px"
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

**Creative North Star: "Hướng A · Bản đồ tràn màn hình"** (since 2026-11-18; before that "Paper Atlas", warm paper)

The map fills the window and the interface is white cards floating over it: no hairline borders on floating cards, a softer and deeper shadow (`0 8px 30px rgba(0,0,0,.12)`), cool neutral greys in the Apple Maps family (`#f2f2f7` background, `#ffffff` cards, `#efeff2` fields, `#1c1c1e` ink, `#6e6e73` secondary text), round map buttons, a pill-shaped Report button and one coral accent, `#c73a22` (a deeper shade of the logo's coral so white text on it passes contrast; `#ff6a4d` on dark). Font: Inter. On the map: a "Đi nhanh" row of four round buttons under the search field (Home, School, Airport, Report; `web/src/components/QuickPlaces.tsx`; Home and School are set in an "Địa chỉ đi nhanh" sheet opened from an empty tile, the coral "Sửa" link beside the title, or a right-click / long-press: an address field with suggestions, "where the map is" / "my location", a display name, save and delete; the app's is `app/lib/widgets/quick_place_editor.dart`), the alert list titled "Gần bạn" with hairline-separated rows and a chevron, route cards whose minutes are the headline (28px, coral when chosen, coral 2px outline), and a coral pill "Báo cáo trên đường" on a desktop (round on phones); on phones the closed sheet shows the search field and the "Đi nhanh" row. Handling the map (drag, wheel, pinch, double-click, the zoom buttons, a tap) tucks the panel away: on a desktop to the search row (the "Hiện bảng bên" link brings it back), on phones the sheet drops to the search row until it is touched; never while navigating. The Android app does the same (`_mapActive` in `live_map_screen.dart`). Leaderboard and profile: one white card holding hairline-separated rows, top 3 in coral, your row on coral wash. /mod: the active side link on coral wash in coral (no longer ink), borderless 22px cards. Copy, features and the logo did not change. The Android app (`app/lib/ui/theme.dart`) uses the same tokens. The /info marketing page keeps its own world (below). Screenshots of the result: [docs/screenshots/](docs/screenshots/).

The text below describes the earlier "Paper Atlas" world; its structure still holds, only the colours, radii, shadows and font above replace it.

Every HLSG surface is a sheet of a city atlas: warm paper (`#f2f0ec`), near-black ink (`#0d0c0b`) and one coral route, the colour of the logo. The map at incident404.com is an operating tool that people check on a phone right before or while riding a motorbike through metro works, so on the map the system serves that glance: solid paper cards with hairline borders and soft warm shadows float over the tiles, and the only saturated colour on any control is coral. Traffic green, amber and red belong to the map data, not to the chrome. Motion is short (0.12–0.2s) and moves only transform and opacity.

The map is the content; every control floats over it as a solid card. Density is moderate and touch-first: controls are 42–52px tall, and a user-facing Text size setting scales every control layer with CSS `zoom` through `--ui-scale` (1 / 1.15 / 1.3, and 0.15 smaller on phones) while the map itself stays unscaled. Light and dark are full peers, switched by `data-theme` on `<html>`; dark mode is "night paper" (`#0f0e0d`) with paper-coloured ink.

The marketing page **`/info`** (product page and group website in one; `/gioi-thieu`, `/nhom` and `/about` redirect there) uses a sister world called **"Saigon in chapters"** (after the MotionSites "Stratum" hero). Its one authored moment is the opening, **"Giờ Bến Thành"** (once per browser session): on night navy the Bến Thành clock tower of the logo rises from the street piece by piece, both hands of its clock sweep round to the time in Saigon, and then the clock face opens like an iris onto Saigon at night while the tower flies past the camera. Then a one-screen opening inside a hairline frame with cut corners, on night navy `#04070d`. Four 3D views of Saigon at night, pre-rendered by `web/scripts/render-info-scenes.mjs` for landscape and portrait screens, are the chapters – Bến Thành, the HLSG route, metro line 2, the city – picked from a rail on the left (a row under the top bar on phones) and advancing on their own every 8 s while on screen; a hairline under the active chapter fills as its time runs out. A chapter change wipes the new view in from the rail's side behind a hairline of coral light, lifts the headline's words out of their slots and raises the new ones one after another, and decodes the labels (random letters resolving left to right in 400 ms); leaving the opening, the view sinks slower than the page. On each view: the real HLSG route with lights running along it, two trains on metro line 1 and its pulsing stations, work lights along line 2, place labels kept out of the words' area; the view drifts slowly and leans away from the pointer on a desktop. A dock along the bottom edge of the frame: a pulsing "forecast, not a camera" status, "scroll for more", Group 8. Calls are cut-corner blocks: coral "Mở bản đồ", glass "Tải trên Android". Then Saigon's street names in two huge rows drifting with the scroll; the numbers on a split-flap departure board, as in a metro station, beside the map in the silhouette of the Bến Thành mark with a coral glow (baked by `web/scripts/make-info-mark.mjs`) ringed by the fourteen stations of metro line 1; the real app on a phone that settles flat as it arrives and stays in place while its screens slide on, the steps being stations on a line; then the editorial light section in cloud grey (`#e2dedd`): the metro lines on little tracks drawn by status as on the map, the group, the prototype video, activity photos and sessions, the contract, and the dark closing card under the market's clock, which keeps Saigon time, with the slogan "Bỏ qua sự phức tạp – Đơn giản hoá." The page also exports as one self-contained HTML file (`npm run export:info`). Rejected directions that must not return: liquid glass on the map UI, road-sign styling, neon, the hand-drawn notebook, the scroll-drawn map story, the pastel Bento mosaic, the scroll-scrubbed train flight and the drawn night-city line (replaced by 2026-10-30).

**Key Characteristics:**
- One accent (coral) on warm paper surfaces; status colours appear only on chips and on the map.
- Solid cards with 1px hairline borders and soft, low-opacity shadows; no gradients or glows on controls.
- Generous, Apple-like radii: 14px controls, fields and FAB stacks, round single FABs, a pill Report button, 22px popovers and sheets, 24px cards, 26px floating panels.
- Inter, one variable file for every weight from 400 to 900, with full Vietnamese diacritics; Inter Tight and Be Vietnam Pro are the fallbacks.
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
- **Traffic:** the map's traffic layer is TomTom's own tiles; `flow-free`, `flow-slow`, `flow-jam` (`FLOW_COLORS` in `MapView.tsx`) colour the planned routes and the legend. Route previews use the slow amber as an 8px halo at 0.3 opacity under a 3px dashed line.
- **Metro lines** (one source: `server/src/metro-projects.ts`, used by the progress panel, the web and Android maps and /info): line 1 magenta `#c026d3`, line 2 violet `#6d28d9`, Bến Thành – Cần Giờ dark teal `#0f766e`, line 6 brown `#854d0e`, Thủ Thiêm – Long Thành stone `#57534e` – chosen clear of the traffic green / amber / red, HLSG coral, the route blues and the report pin colours (a server test checks it). Drawn by status: running = solid with a white casing; being built = dashes over a pale band of the same colour; planned or preparing = dots. Metro stations use line 1's magenta. The metro layer is on by default and its two swatches join the traffic legend.
- **Traffic camera icons:** a white camera on a slate `#334155` disc with a white ring, neither a traffic nor a metro colour. Hidden below zoom 12; 17 px at zoom 12–13 with one camera per cell of the screen (40 px, 32 px at zoom 13) so they never pile up over the metro; 26 px and every camera from zoom 14. No per-camera element: one badge image stamped on one canvas on the web, one `drawAtlas` call on Android; a tap goes to the nearest icon on screen within a finger's reach (24 px, 16 px while small). The popup / sheet names the junction and shows the city's own page in a 16:9 window cut to the picture (its name line and control bar outside the window, dark with "Loading…" until it has loaded so it never flashes white), says the picture comes from the city, and offers "Open separately".

### Marketing surface: Saigon 3D (`/info`)
- **Scene:** map night `#080a0d`, water `#0c1c2a`, roads `#171d25` / `#27303c`, buildings `#131820` to `#2c3a4e` by height; type cream `#f4f1ea`; a dark wash on the text side and at the bottom. HLSG route coral `#ff6a52` with a glow, alternatives `#9fb3c8`, metro 1 `#c026d3`, metro 2 and its works `#8b5cf6` (line 2's violet lightened for the night map, dashed as on the maps). The numbers sit on `#050607`; the phone showcase on cool grey `#eceef0` (dark `#0d0f12`).
- **Light section:** cloud grey `#e2dedd` (dark mode `#0f1011`), ink `#141516`, the last line of each section title in grey `#8f8b8a`, 1px rules at 16% ink between rows.
- **Coral:** the HLSG mark, the coral closing button, the leading rank, the "under construction" status; member accent colours only tint a member row on hover.
- **Brand assets** (`web/public/brand/`): the logo is the clock tower and gates of Bến Thành Market (the heart of Saigon and the central station of metro line 1) in flat coral geometry with paper clock, gate and windows on an ink street line (`web/scripts/hlsg-mark.mjs`); on dark grounds the street line turns cream. It sits on Brand Paper (`brand-paper`).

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
Inter 700, uppercase with 0.03–0.04em tracking, for the headlines (30–62px) and section titles; Inter 400 for body text; Chakra Petch 600/700, uppercase with 0.12–0.22em tracking, for every label, the rail, the dock, the calls and the step numbers. Both have Vietnamese glyphs and are served from the site (`@fontsource`, no request to Google Fonts). Uppercase Vietnamese carries marks above the capitals (Ế, Ở, Ữ), so display lines never go under line-height 1.1 (titles 1.14–1.18) and a mark never touches the line above.

### Named Rules
**The Full Diacritics Rule.** Every font must render Vietnamese stacked marks natively. A font without Vietnamese glyphs is not used, however good it looks.

## Layout

The map fills the viewport. All UI floats above it in a few fixed layers: top bar, side panel, FAB stack, legend, float cards, sheets and toasts. Each layer respects the `--safe-t` / `--safe-b` safe-area insets.

- **Breakpoint:** 900px. From 900px up, a floating side panel about 400px wide sits at the left, with the top bar and controls over the map. At 899px and below, the panel becomes a bottom sheet (22px top corners, top border only, upward shadow `0 -8px 30px rgba(0,0,0,0.08)`) with a 38×5px grip. The layers popover becomes a fixed sheet 12px from each side, at most `min(62dvh, 560px)` tall. Secondary breakpoints are 1180px and 380px.
- **Scaling:** control layers use `zoom: var(--ui-scale)` (1 / 1.15 / 1.3), and `calc(var(--ui-scale) - 0.15)` on phones. The desktop layers popover divides its max height by `--ui-scale`.
- **Rhythm:** gaps of 4, 6, 8, 10, 12 and 16px; card padding 16px; 12px edge gutters on phones.
- **Moderation (`/mod`):** a 248px sidebar plus content grid; the group-site editor caps at 880px.
- **`/info`:** a fixed top bar (cream over the scene, frosted cloud grey over the light section). The track: the sticky scene plus an absolute layer with the headline at 117.5vh and the features at 187.5vh (mirrored 78u from the train's axis), 220vh (88u) and 258vh (centred); the track length is measured from the last feature plus 0.75 screen. The light section: a 1120px column, two-column section heads (title / 300px note), lists of rows. Portrait screens get one centred column over the train. Member pages and the contract replace the home content as hash routes.
- **Group (`#nhom`):** a row per member (300px name and role | the member's part of the report | "See profile"), then video, photos, sessions and the contract row.

**Android app:** the map fills the screen between two docked bars: a 56px top bar behind the status bar and a 64px tab bar, both full width with a hairline. The panel (explore, directions, contribute), report cards and sheets dock to the bar or the bottom edge at full width. Anything touching an edge of the screen is square on that side and rounded only where it faces the map, so it looks right on phones with rounded and with square screen corners. Only the legend, the map buttons and cards over the map float, 12px from the edges. While navigating, the top bar and tab bar give way to two docked bands. From 900px the panel floats at the left. Corners come from `Radii` in `app/lib/ui/theme.dart`, the `rounded` scale above.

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

### Saigon 3D components (`/info`)
- **3D map opening:** no map at run time. Each view is a picture at its own pixel size, centred and scaled by the GPU to cover the stage; the scroll writes only `transform` and `opacity` (eased, a rAF loop that sleeps when the scroll stops), and the view in front gets `.is-on` by a class switch, not a React render. The train is a CSS motion path (`offset-path`), the works pulse with transform/opacity, the route and labels fade in. Hidden layers stay at opacity 0.001 (never 0) and pictures are decoded on load, so nothing is rasterised or decoded in the frame it appears. Portrait or landscape set by the screen's shape; reduced motion shows the first view only.
- **Opening, "Giờ Bến Thành"** (`Intro.tsx`, `BenThanh.tsx`): the logo's own geometry as live SVG, each part its own shape. The street draws out, the wings and tower grow up from it (scaleY from their base), the cornices spread, the lantern and spire top it, the gate and windows open, the face appears and the hands sweep to the time in Saigon (`Asia/Ho_Chi_Minh`); "HẾT LẠC SÀI GÒN" and "SÀI GÒN · 21:47" decode under it. Then the face becomes a window: a hole painted exactly where it was, and the navy veil scales (one transform) until the hole covers the screen, while the tower scales past the camera and the 3D view zooms in from 1.22. It waits for the first view to be decoded (at most 3 s), plays once per session, any key, click, tap or wheel opens it at once, never with reduced motion or on a member page. Everything below the first screen is built 160 ms after the face opens, while the visible motion runs on the compositor.
- **Chapter change:** the incoming view wipes in with a rectangular `clip-path: inset()` (no repaint of the picture) over the old one, which slides back 5%; a 96 px wake ending in a 1.5 px line of pale coral leads the wipe; 1 s, `cubic-bezier(0.77, 0, 0.18, 1)`. The headline is one mask per word, line height 1.24: the old words lift out (0.34 s, 24 ms apart), the new ones rise in (0.85 s, 60 ms apart). Each view is a memoised component, so a change only switches classes. No eyebrow above the headline.
- **Masks and Vietnamese marks:** anything that clips text with `overflow: hidden` must leave room for the marks: capitals reach 1.12em above the baseline (Ắ, Ế, Ớ) and 0.25em below (Ộ), while a line of height 1.2 only covers about 0.96em and 0.24em. Give the clip that padding and take it back with a negative margin so the layout stays, and make the reveal travel far enough (135%) that no mark shows through before the word rises.
- **Street names** (`StreetBand.tsx`): Inter 700 uppercase at 40–116 px, the line 1 corridor solid with coral dots, line 2's outlined with magenta dots, rows drifting opposite ways at 64 px/s plus a third of the scroll speed, leaning up to 8° with it; one transform per row per frame, only while on screen. Vietnamese capitals reach 1.12em above the baseline and 0.25em below, so rows are never clipped (only the band clips the sides) and sit 1.4em apart; the font size is set on `.band` so every `em` follows the letters. The outline is drawn with `paint-order: stroke fill`, its fill in the band's own colour, because a bare stroke shows the overlapping shapes inside Inter's letters; visible width 0.8–1.2 px.
- **Numbers:** the title lines rise out of their own boxes (transform); the figures sit on a split-flap departure board (`Board.tsx`): dark cells (`#111823`) split by a hairline, each flipping through 3–6 random digits (150 ms a flip, Web Animations on its two leaves) before it lands on its own character, 70 ms between cells; the labels line up in one column. The baked mark fades in (opacity only; a 720 px copy where the full size is not needed), ringed by the fourteen stations of metro line 1 on a slowly turning circle (140 s a turn) with a train running round the other way; on a desktop the mark leans up to 7° towards the pointer.
- **Performance rules:** `transform` and `opacity`, plus the wipe's rectangular clip; scroll-linked effects are CSS scroll-driven animations (compositor; Chrome, Edge, Android) with a GSAP ScrollTrigger fallback for desktop browsers without them; no `backdrop-filter` (the top bar is a solid tint), no blur filters drawn at run time; per-word masks and split-flap cells are the only per-element text motion; every loop pauses off screen (`.is-away`). Measured: 59.6 frames a second while scrolling on a phone with a 4× slower CPU, 59.9 on a desktop, no frame over 50 ms.
- **Screen sizes:** ≥1600 px content on a 1440 px column; ≤900 px one column, the numbers under the mark; 601–900 px each step with its screen beside it; ≤600 px the steps become cards swiped sideways (scroll snap); ≤380 px the calls stack full width; landscape phones (height ≤520 px) keep only the headline and calls over the map.
- **Phone showcase:** the phone comes in tilted (24° back, 6° round) and settles flat as the section arrives (scroll-driven); the steps are stations on a line – the one in the middle of the window lights coral and pulses, the line fills down to it, passed stations turn cream – and the phone's new screen slides up over the old one, which sinks back, while a band of light crosses the glass; phones show each step with its own screen, as cards swiped sideways. The phone has a punch-hole camera in its own status bar (time, signal, battery) above the screenshot, so no part of the app is covered.
- **Motion at rest:** the view in front drifts slowly (each in its own direction); lights run along the HLSG route and its alternatives at different speeds; two trains run opposite ways on line 1 and its stations pulse one after another; violet work lights crawl along line 2; a soft band of light sweeps the map every 7.5 s (plain alpha, no blend mode); on a desktop the map leans towards the pointer. The hidden views are paused, and phones show fewer route lights. The Bến Thành mark floats and a coral glow breathes behind it. All transform / opacity only.
- **Calls:** "Mở bản đồ" (coral) and "Tải trên Android" (Google Play, Android robot icon) in the opening and the closing card; the Android icon button sits in the top bar. On a desktop they lean towards the pointer (a few pixels of `translate`), and a tap or click throws a few coral sparks (React Bits ClickSpark). No leaderboard in the /info navigation; the light section shows metro progress only.
- **Metro tracks:** each line of the progress list runs on a little track drawn as on the map: running = a train shuttling on a solid line with a white casing; being built = dashes over a pale band with a work light crawling along; preparing or planned = dots up to a station that waits and pulses.
- **Member card:** on a desktop a portrait card (initials on the member's tint, or their photo) follows the pointer down the member rows, eased and leaning with its sideways speed.
- **Closing:** the market's clock keeps Saigon time above the slogan, whose lines rise in; the night route behind drifts slowly; the footer shows "Giờ Sài Gòn".
- **Standalone file:** `npm run export:info` (web/) folds the page into `exports/hlsg-info.html`: one script, the stylesheet with its fonts, the 3D views, screenshots and icons as `data:` addresses, and the group and metro data of that moment (`window.__HLSG_SNAPSHOT__`); it opens from a disk without any network request.
- **Headline:** the first headline rises out of an 8px blur; the later texts cross-fade with the scroll.
- **Rows:** a member row slides 14px right on hover with a member-tinted wash; arrows nudge 5px.
- **Pills:** uppercase Chakra Petch 700 with tracking; cream on the scene, ink in the light section, coral for the closing call; hover lifts 2px and turns coral.
- **Focus:** 2px coral outline, 3px offset. Reduced motion: the still map and the first text, no typing or counting, everything visible.

## Do's and Don'ts

### Do:
- **Do** use coral (`accent`) for the one primary action per view and for "on" states; use `accent-deep` for its hover.
- **Do** float map UI as solid white (or `surface-dark`) cards with a 1px hairline and the Float or Overlay shadow.
- **Do** keep transitions between 0.12s and 0.2s on `cubic-bezier(0.22, 1, 0.36, 1)`, animating only transform, opacity, background-color and box-shadow; press feedback is scale 0.94–0.97.
- **Do** keep map zoom cheap: while a pinch or zoom animation runs, the vector base map is only stretched with a CSS transform from the frame it last drew (`smoothZoomPatch` in `MapView.tsx`) and redraws once when the zoom ends; on touch screens pins hide during a pinch. The Android app does the same in `trt_map.dart`: traffic lines and the mask around the city hide while two fingers zoom.
- **Do** add any new control layer to the `zoom: var(--ui-scale)` list so the Text size setting reaches it, and leave the map unscaled.
- **Do** define every new colour token for both `:root` and `:root[data-theme='dark']`.
- **Do** switch reduced motion off for every new animation under `prefers-reduced-motion: reduce`.
- **Do** keep all /info styles in `web/src/info/info.css` and `scene.css` (scene.css loads first, so a rule that must beat info.css needs a more specific selector); screenshots of scrolled states use a `vite build --mode shots` build with `/info/?y=<screens>`.

### Don't:
- **Don't** put liquid glass, backdrop blur, glows or gradients on any control (rejected 2026-10-17).
- **Don't** use road-sign styling (yellow/black chevrons, sign plates) or neon on any surface (rejected 2026-10-28).
- **Don't** introduce a second accent hue on map controls, or use traffic green/amber/red as decoration.
- **Don't** reintroduce the old blue primary (`#1a56db`) or the ink/amber primary buttons from the top of `styles.css`; `theme.css` supersedes them.
- **Don't** use a font that lacks Vietnamese glyphs, or fall back to Georgia for Vietnamese headings.
- **Don't** bring back background video, sketchy hand-drawn borders, Patrick Hand, Playfair Display or the scroll-drawn map story (replaced 2026-10-29); motion on the marketing pages is CSS and inline SVG, not downloaded.
