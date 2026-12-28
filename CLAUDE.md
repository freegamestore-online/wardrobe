# Wardrobe

A free game on FreeGameStore: go shopping, dress up from your wardrobe, go out and take photos.

- Live: `wardrobe.freegamestore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Deploy: a push to `main` deploys by itself

For platform conventions, read https://freegamestore.online/skills.md before writing or changing anything.

## Where things are (web/src)
- `game/data.ts`: every kind of goods, shop, price and level. Tune the game here.
- `game/sim.ts`: the rules, with no drawing. `game/sim.test.ts` checks them.
- `game/words.ts`: all the words, Chinese first and English second.
- `game/art.ts`: goods and people, drawn with paths.
- `game/scene.ts`: the street, shop rooms and home.
- `game/places.ts`: the places to go out to, and the photos.
- `game/ui.ts`: buttons, cards, text and taps on the canvas.
- `game/stage.ts`: each screen and what its buttons do.
- `App.tsx`: the top bar, rules, language, saving and the canvas.
- `public/icon.svg` is the only icon to edit. The build makes the PNG icons from it.

## Keep
- The game is about buying, never selling. Money is pocket money, every day.
- Hearts from a place count once a day, so nobody has to repeat an outing.
- Selfies are drawings of the character. Never ask for the device's camera.
- Coins are pretend. No real money anywhere.
- Saves live under `wardrobe:v1`. `load` in `sim.ts` must keep reading old saves.
- Every button is at least 44px, and nothing goes under the clock or the notch.

## Styling
- Tailwind 4 on tokens (ADR-001): `bg-panel`, `bg-paper`, `text-ink`, `text-muted`, `border-line`, `text-accent`, `text-danger`.
- `index.css` holds tokens, `@source`, `@theme inline` and base rules only. No feature classes.
- No inline `style={{}}` unless the value is computed at runtime; comment it `dynamic`.
- Never inject CSS from JS. Canvas drawing is exempt.
- `--bg` stays only for the brand-tokens check. Don't use `--surface`, `--border`, `--glass`, `--dock`, `--error`.
- `pnpm build` runs `scripts/check-styling.mjs` and fails on a regression.
