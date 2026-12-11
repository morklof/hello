# Hello — design

**Direction:** quiet, warm, typographic. One big serif greeting on warm paper,
nothing else competing for attention. Fast: system fonts only, no images, no UI kit.

## Tokens (`src/styles/tokens.css`)
- Paper background `--color-bg`, cards `--color-surface`, ink `--color-ink`,
  secondary text `--color-ink-soft`, hairlines `--color-line`.
- One accent, `--color-accent` (warm vermilion): the «!» of the greeting, the
  brand dot, the primary button. Use it sparingly — one accent per screen.
- Display type `--font-display` (system serif) for headings; `--font-body`
  (system sans) for everything else. Hero size `--text-hero` is fluid.
- Pill buttons (`--radius-pill`), soft cards (`--radius`, `--shadow`).

## Components
- `.top` header: brand «hello.» left, sign-in / user + sign-out right.
- `.hello` — the home greeting, centered.
- `.auth-card` — sign-in: «Maestro-ээр нэвтрэх» first (primary), then the e-mail form.
- `.btn`, `.btn-primary`, `.btn-link`.

## Don't
- No raw hex/px outside `tokens.css`; a new value is a new token written here.
- No extra colours, gradients, illustrations or UI libraries.
