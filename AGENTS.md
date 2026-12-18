# Portfolio

Read [Architecture](ARCHITECTURE.md) before changing the build, data flow or canvas.
Read [Design](DESIGN.md) and [Product](PRODUCT.md) before editing the interface.

## Rules

1. Keep roles, dates and figures in the typed résumé in `src/data/resume.ts`. Quote the
   owner's LinkedIn experience. Never invent metrics or hard-code them in a component.
   Derive the introduction, work logs and JSON-LD from the same data.
2. Use Jersey 10 for headings and labels and VT323 for body text. Reserve the illustrated
   blackletter for the owner’s name. Keep employers, roles and dates legible in HTML.
3. Keep the names and artwork original. No campaign characters, maps or game assets.
4. Keep a single visible, decorative canvas behind the page. Draw into offscreen buffers
   when a sprite needs compositing. Follow the system motion preference.
5. The scene never carries a fact. Keep the content and destinations in the HTML generated
   by `scripts/render.mjs`. The canvas is `aria-hidden`.
6. Keep Spotify and X credentials on the server. Never include local environment files or
   tokens in the built page, the design archive or a commit.

## Version pins that look wrong and are not

- `typescript@^6`: v7 is the Go port with no compiler API, and it silently disables
  type-aware linting through `typescript-eslint`.
- `eslint@9`: `eslint-plugin-react@7.37.5` calls `context.getFilename()`, removed in
  ESLint 10, and linting crashes on load.

Bumping either needs a green `pnpm lint`.

## Verifying

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. All four must pass.
Run `python3 tests/hero_browser.py` against the build with Playwright and Chrome.
Check the introduction, contact links, Experience, Lately and footer at 1440px and
390px. Check with reduced motion on. Use the local HTTP server to test real provider
responses. Opening the HTML directly exercises the offline page.
