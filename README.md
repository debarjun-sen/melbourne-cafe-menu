# The Melbourne Roastery — interactive 3D menu (prototype)

A hardcover restaurant menu that opens by itself, with real page turning. Tapping a dish leaves the book for a stage where its ingredients come together. React 18 + framer-motion, with the book in Three.js (React Three Fiber / drei).

- `npm install` then `npm run dev` for local dev; `npm run build` writes `dist/`.
- `SINGLE=1 npx vite build --outDir dist-single` makes one self-contained HTML file that opens with a double-click. In PowerShell, run `$env:SINGLE=1` first, and `Remove-Item Env:SINGLE` afterwards. Opening the `index.html` in this folder directly only shows "loading the menu…", because it needs the dev server or a build.
- The first page lists the menu categories; choosing one shows its items. Items in gold have an animation and open it when tapped. The categories, their order and the items without an animation are in `src/menu/items.js` (currently **sample items**, to be replaced with the real menu).
- Dishes live in `src/dishes/*.jsx`: id, category, name, price, tagline and a list of layers (name, description), ordered bottom to top. `src/menu/menu.js` joins the dishes to their categories and holds the restaurant name and the price format (whole Indian rupees, e.g. ₹350, with Indian digit grouping). Clicking the logo, in the book or on a dish, takes the visitor back to the closed cover, which opens again after two seconds. The book's pages are drawn from this data.
- The book is in `src/book`, the dish stage in `src/food`, and the ingredient animations in `src/photo`. `src/three/Stage.jsx` is a 3D fallback for dishes without photos; no current dish uses it.
- The last page is remembered on the visitor's device.
- Deep links: `#burger`, `#pizza`, `#parfait`, `#cake`, `#cappuccino` skip the cover and open straight into the ingredient view (useful for per-item QR codes).
- Devices without WebGL get a plain scrolling menu. Add `?flat` to the address to preview it.
- Design tokens are the CSS variables at the top of `src/style.css`.

## Hosting for QR codes (GitHub Pages)
`.github/workflows/pages.yml` builds and deploys on every push to `main`. Turn it on once in **Settings → Pages → Source: GitHub Actions**. The menu is then at `https://debarjun-sen.github.io/melbourne-cafe-menu/`, and `…/#burger` etc. open a single dish.
