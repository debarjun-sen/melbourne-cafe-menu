# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Interactive café menu for phones, opened from QR codes. React 18 + framer-motion, with a 3D hardcover book in React Three Fiber/drei. Plain JavaScript, built with Vite.

## Commands

- `npm install`, then `npm run dev`
- `npm run build` writes `dist/`; `npm run preview` serves it
- Single self-contained HTML file: `SINGLE=1 npx vite build --outDir dist-single` (PowerShell: `$env:SINGLE=1; npx vite build --outDir dist-single; Remove-Item Env:SINGLE`)

There are no tests and no linter.

Every push to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`, Node 20, `npm ci`). Vite's `base` is `./` so the build works under the Pages subpath; import assets from `src/assets` rather than using root-absolute URLs.

## Architecture

`src/App.jsx` only switches between two independent experiences: the menu book (`src/book`) and the dish stage (`src/food`), which fades in on top of it. The book stays mounted but stops rendering once fully covered. Tapping a dish starts it in `assemble`; a URL hash matching a dish `id` starts it in `explode` and skips the cover. These hashes are used in QR codes, so renaming an `id` breaks printed codes.

### Book

- `BookExperience.jsx` holds the state and HTML controls. Position is `spread * 2 + side`: wide screens move by spread, narrow ones by single page. Spread 0 is endpaper + first page; spread n is `DISHES[n - 1]`. Only the dish id of the last page is stored, never animation state.
- The first page lists `CATEGORIES`, or the items of the category in the `cat` state. `useCategoryPage` in `BookScene.jsx` redraws its canvas when `cat` changes. Gold is reserved there for items that have an animation.
- `bookModel.js` is the geometry and motion, with no React. `stepMotion` can be retargeted at any moment and keeps pages a minimum distance apart; together with `bendLeaf` (page angle always within 0..π and increasing with progress) this is what prevents pages crossing. Changing the bend or the gaps can break that.
- `BookScene.jsx` renders with `frameloop="demand"` and manual shadow updates: anything that animates must call `invalidate()`, and set `gl.shadowMap.needsUpdate` if it moves geometry.
- `Candles.jsx` animates the flames (a noise shader per candle) and drives the two warm point lights from the same flicker; it calls `invalidate()` every frame, so the book scene renders continuously while visible.
- The logo (book header, dish header, flat menu) calls `restart` in `App.jsx`: it closes any dish and bumps `home`, which makes `BookExperience` close the book in place. The 2-second hold only starts once `BookScene` reports the cover fully shut (`onClosed`), and `stepMotion` keeps the closing cover behind the first leaf.
- `pageArt.js` draws pages onto canvases used as textures, and returns tappable regions in canvas pixels. Moving printed content means moving its region.
- `FlatMenu.jsx` is the fallback when WebGL is missing, fails or loses its context. Preview with `?flat`.

### Dish stage

`FoodExperience.jsx` moves through `view`: `explode` (labelled ingredients) → `assemble` → `reveal`. It picks the renderer in this order:

1. `SCENES[dish.id]`: a bespoke scene (`ParfaitStage`, `CakeStage`, `CappuccinoStage`, `PizzaStage`)
2. `dish.photo`: the generic `PhotoStage`, a stack of cut-out photos with a gravity simulation (burger)
3. otherwise `three/Stage.jsx`: procedural 3D, lazy-loaded

All current dishes use 1 or 2, so the 3D stage is never rendered. The `C` components and `R`/`elev`/`gap`/`shift`/`y`/`h` fields in burger, pizza and cake only feed that fallback; changing them has no visible effect. The stages still support a `hero` view with an intro build, which nothing uses now.

### Stage contract

Every stage receives `dish, view, selected, hovered, onHover, onSelect, onStep, onDone, reduced` (the 3D stage also gets `rot` for drag rotation). During `assemble` it must:

- call `onStep(layerIndex)` as each layer lands; this drives the "Adding…" text, progress bar and running price
- call `onDone()` at the end, including when `reduced` is true, or the view never reaches `reveal`

Photo stages animate framer-motion `motionValue`s imperatively. A layout effect keyed on view and layout calls `stop()` to cancel all running animations and timers before starting new ones; register any new timer or animation through the existing helpers so it gets cancelled.

### Dish data

`src/dishes/*.jsx` each default-export a dish; new ones must be added to `dishes` in `src/menu/menu.js`. A dish joins the category in `src/menu/items.js` whose `name` equals its `cat`; that file also sets the category order (and so the book's page order) and holds the items without an animation. `layers` is ordered bottom to top, and its **indices** are the shared key between `FoodExperience` and the stages, so reordering layers means updating everything below:

- **PhotoStage dishes**: a `PHOTO` map keyed by layer id is merged into `dish.photo.layers`. `w` is width relative to the base layer, `ar` is image height/width, `ya` is the assembled bottom offset in base widths. Pizza keeps such a map (`ya` through its `ph()` helper) only for its photo on the menu page.
- **Scene dishes**: the `COLUMN` array in the stage file defines the `explode` view, rendered by the shared `photo/Column.jsx`. Its `labels: [[layerIndex, at]]` refer to dish layers, and one photo can carry several labels.
- **Finished photo** on the menu page: composed from `dish.photo`, or from `dish.finished` for scene dishes. A dish with neither gets an emblem instead.
- **Parfait**: filmed. `ParfaitStage.jsx` plays seven clips (`CLIPS[i]` adds `layers[i + 1]`, layer 0 is the jar) with the speed and pauses set at the top of the file; the clips' top edge must stay at the top of the screen while building, as the ingredients come in there. `start.webp`/`finish.webp` are the film's first and last pictures, `set.webp` is the empty set that continues around the film (picture, then extra floor, then wall; `SET_H`), `finished.webp` is the jar cut out for the menu page. Replace them together with the clips. `look: 'blush'` puts the class `.blush` on `.food` (light set, dark text) and turns off the slow push-in. `base` plus the sum of each layer's `add` must equal `price`, since the price counts up during assembly.

- **Cappuccino**: `frame(t)` in `CappuccinoStage.jsx` gives the whole scene for a moment of the build, from one clock (not framer-motion). `coffeeShader.js` paints the coffee, streams and steam in WebGL over the photo of the empty cup; without WebGL the finished photo fades in instead. `cup.webp`, `finished.webp` and `surfaces.webp` are cut from photos aligned to the pixel, and positions in both files are pixels of that 1264 px photo, so replace them only as a set. The loop keeps running in `reveal` for the steam.

- **Pizza**: `pizzaScene.js` holds every topping as its own piece (`CUT` boxes in `pieces.webp`, `PLACE` positions on the pizza, `SIZE` scale) and gives each a pose for the hanging, falling and resting states; `PizzaStage.jsx` paints them on one 2D canvas and blends poses when the view changes. `PIECES` layers are the dish's layer indices, and `CLOUD` needs one height per layer. Replacing `pieces.webp` means updating `CUT`.

If an image is replaced with one of different proportions, update its hard-coded `ar`/`sar`.

Vertical positions in the stages are hard-coded fractions of viewport height per view, chosen to clear the title and bottom panel in `FoodExperience` (`buildBand` and `revealBand` in `Column.jsx`; the cake, parfait and cappuccino have their own build bands). Dishes are built centred on the screen and rise to the reveal band as the details appear, all with the `LIFT` transition: `PhotoStage` moves its layers, the scene stages use `useGlide`. The reveal band ends just above the details: `FoodExperience` measures an invisible copy of them (`.sizer`) and passes `textTop` to the stage. Check phone-sized and wide viewports after changing either side; stages switch layout at 700px.

The `explode` column uses `partsBand`/`partsX`, and `maxDish` caps the finished dish (larger on tablets). Screens under 520px high (phones on their side) put the title, the hint and the ingredient card (`.sheet`) beside the column; on upright phones the column slides up (`slide` in `FoodExperience`) when the card would cover the chosen ingredient.

Design tokens are the CSS variables at the top of `src/style.css`.
