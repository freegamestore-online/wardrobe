# Wardrobe

A free game on FreeGameStore: go shopping, dress up from your wardrobe, go out and take photos.

- Live: `wardrobe.freegamestore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Deploy: a push to `main` deploys by itself

For platform conventions, read https://freegamestore.online/skills.md before writing or changing anything.

## Where things are (web)
- `src/rules/data.ts`: every kind of goods, shop, place, price and level. Tune the game here.
- `src/rules/people.ts`: looks (body, face, hair, dyes), ready-made faces, friends and strangers.
- `src/rules/sim.ts`: the rules, with no drawing. `sim.test.ts` checks them.
- `src/rules/words.ts`: all the words, Chinese first and English second.
- `src/three/`: the 3D side. `shape` bends the body, `bones` and `stance` pose it, `cloth` ties a mesh to the body, `garment` and `recipes` cut the clothes, `gear` draws bags, hats and jewellery, `person` puts one together, `surround` is the place, `stage` is the room with its cameras, `view` is what the screens use.
- `src/ui/`: the screens. `Play` has them all, `Mirror` has the look sliders, `Window` holds the 3D picture, `store` keeps photos and thumbnails.
- `kit/`: three.js with a lockfile of its own, and the script that makes `public/kit/1/` from free sources (see CREDITS.md). When its output changes, move to `kit/2/` everywhere, because players' devices keep the old files.
- `public/icon.svg` is the only icon to edit. The build makes the PNG icons from it.

## Keep
- The game is about buying, never selling. Money is pocket money, every day.
- Everyone in the game is a grown-up, and always wears at least plain underclothes. The kit leaves out all child shapes.
- Hearts from a place count once a day, so nobody has to repeat an outing.
- Selfies are pictures of the character. Never ask for the device's camera.
- Coins are pretend. No real money anywhere.
- Saves live under `wardrobe:v2`, and `load` still reads the older `wardrobe:v1`.
- Only free (CC0) sources, each named in CREDITS.md.
- Three.js stays in the lazy chunk, so the first page is light. No JS file over 300 KB gzipped.
- Every button is at least 44px, and nothing goes under the clock or the notch.

## Styling
- Tailwind 4 on tokens (ADR-001): `bg-panel`, `bg-paper`, `text-ink`, `text-muted`, `border-line`, `text-accent`, `text-danger`.
- `index.css` holds tokens, `@source`, `@theme inline` and base rules only. No feature classes.
- No inline `style={{}}` unless the value is computed at runtime; comment it `dynamic`.
- Never inject CSS from JS. Canvas drawing is exempt.
- `--bg` stays only for the brand-tokens check. Don't use `--surface`, `--border`, `--glass`, `--dock`, `--error`.
- `pnpm build` runs `scripts/check-styling.mjs` and fails on a regression.
