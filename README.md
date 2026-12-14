# The Melbourne Roastery — interactive 3D menu (prototype)

React 18 + framer-motion (UI) + React Three Fiber / drei (3D). The burger uses real cut-out photos (generated in Figma, backgrounds removed) in `src/assets/burger`, animated by `src/photo/PhotoStage.jsx`. Pizza, mocha and cake are still procedural 3D. `SINGLE=1 npx vite build --outDir dist-single` makes one self-contained HTML file.

- `npm install` then `npm run dev` (or `npx vite`) for local dev; `npx vite build` writes `dist/index.html`.
- Dishes live in `src/dishes/*.jsx`: each exports name, price, tagline and a list of layers (name, description, assembled y, height, 3D component).
- Scene, camera framing, explode/assemble springs: `src/three/Stage.jsx`.
- Deep links: `#burger`, `#pizza`, `#mocha`, `#cake` open straight into the ingredient view (useful for per-item QR codes).
- Design tokens follow `/design-system/cafe-3d-menu/MASTER.md`.

## Hosting for QR codes (GitHub Pages)
`.github/workflows/pages.yml` builds and deploys on every push to `main`. Turn it on once in **Settings → Pages → Source: GitHub Actions**. The menu is then at `https://debarjun-sen.github.io/melbourne-cafe-menu/`, and `…/#burger` etc. open a single dish.
