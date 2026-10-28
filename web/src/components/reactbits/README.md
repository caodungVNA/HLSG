# React Bits components

Copied (unchanged) from [React Bits](https://github.com/DavidHDev/react-bits) by David Haz, TypeScript + CSS variants:

| Component | Source | Used in |
|---|---|---|
| `FadeContent` | `src/ts-default/Animations/FadeContent` (GSAP + ScrollTrigger) | `/mod`: each screen fades in |
| `SpotlightCard` | `src/ts-default/Components/SpotlightCard` | `/mod`: live stat tiles |
| `ShinyText` | `src/ts-default/TextAnimations/ShinyText` | install card title, maintenance page title, waiting-review count |
| `SplitText` | `TextAnimations/SplitText` (GSAP SplitText) | leaderboard title |
| `GradientText` | `TextAnimations/GradientText` | leaderboard points |
| `ClickSpark` | `Animations/ClickSpark` | the map's Report button (loaded after the map, so it never delays it) |
| `GooeyNav` | `Components/GooeyNav` | travel-mode picker in directions, leaderboard tabs (loaded on demand) |

License: MIT + Commons Clause (see [LICENSE.md](LICENSE.md)) – free to use inside TrackerRT; the components themselves may
not be sold or redistributed on their own.

The group website (/nhom) no longer uses React Bits: since its hand-drawn redesign it is plain CSS + one
IntersectionObserver (Aurora, ChromaGrid, StarBorder, Magnet, ScrollFloat, ScrollReveal and AnimatedContent were removed).
