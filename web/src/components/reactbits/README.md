# React Bits components

Copied from [React Bits](https://github.com/DavidHDev/react-bits) by David Haz, TypeScript + CSS variants:

| Component | Source | Used in |
|---|---|---|
| `FadeContent` | `src/ts-default/Animations/FadeContent` (GSAP + ScrollTrigger) | `/mod`: each screen fades in |
| `SpotlightCard` | `src/ts-default/Components/SpotlightCard` | `/mod`: live stat tiles |
| `ShinyText` | `src/ts-default/TextAnimations/ShinyText` | install card title, maintenance page title, waiting-review count |
| `SplitText` | `TextAnimations/SplitText` (GSAP SplitText) | leaderboard title |
| `GradientText` | `TextAnimations/GradientText` | leaderboard points |
| `ClickSpark` | `Animations/ClickSpark` | the map's Report button (loaded after the map, so it never delays it) |
| `GooeyNav` | `Components/GooeyNav` | travel-mode picker in directions, leaderboard tabs (loaded on demand). One change: it measures in CSS pixels, so the pill stays on its item inside the Text size `zoom` |

License: MIT + Commons Clause (see [LICENSE.md](LICENSE.md)) – free to use inside TrackerRT; the components themselves may
not be sold or redistributed on their own.

The /info page (product + group website) does not use React Bits: it is plain CSS + one
IntersectionObserver (Aurora, ChromaGrid, StarBorder, Magnet, ScrollFloat, ScrollReveal and AnimatedContent were removed).
