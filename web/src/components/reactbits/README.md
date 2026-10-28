# React Bits components

Copied (unchanged) from [React Bits](https://github.com/DavidHDev/react-bits) by David Haz, TypeScript + CSS variants:

| Component | Source | Used in |
|---|---|---|
| `FadeContent` | `src/ts-default/Animations/FadeContent` (GSAP + ScrollTrigger) | `/mod`: each screen fades in |
| `SpotlightCard` | `src/ts-default/Components/SpotlightCard` | `/mod`: live stat tiles; group website fact cards |
| `ShinyText` | `src/ts-default/TextAnimations/ShinyText` | install card title, maintenance page title, waiting-review count |
| `Aurora` | `Backgrounds/Aurora` (WebGL) | group website: hero and member page backgrounds |
| `SplitText` | `TextAnimations/SplitText` (GSAP SplitText) | group website titles, leaderboard title |
| `GradientText` | `TextAnimations/GradientText` | group website product name, leaderboard points |
| `ScrollFloat`, `ScrollReveal` | `TextAnimations/*` (GSAP ScrollTrigger) | group website section titles and intro text |
| `ChromaGrid` | `Components/ChromaGrid` | group website member cards |
| `AnimatedContent` | `Animations/AnimatedContent` (GSAP ScrollTrigger) | group website blocks and timeline |
| `StarBorder`, `Magnet` | `Animations/*` | group website buttons |
| `ClickSpark` | `Animations/ClickSpark` | the map's Report button (loaded after the map, so it never delays it) |
| `GooeyNav` | `Components/GooeyNav` | travel-mode picker in directions, leaderboard tabs (loaded on demand) |

License: MIT + Commons Clause (see [LICENSE.md](LICENSE.md)) – free to use inside TrackerRT; the components themselves may
not be sold or redistributed on their own.
