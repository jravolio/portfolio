# Portfolio

Read [Architecture](ARCHITECTURE.md) before changing the build, data flow or canvas.
Read [Design](DESIGN.md) and [Product](PRODUCT.md) before editing the interface.

## Rules

1. Keep roles, dates and figures in the typed résumé in `src/data/resume.ts`. Quote the
   owner's LinkedIn experience. Never invent metrics or hard-code them in a component.
   Derive the introduction, work logs and JSON-LD from the same data.
2. Use Jersey 10 for headings and labels and VT323 for body text. Reserve the illustrated
   blackletter for the owner’s name. Keep employers, roles and dates legible in HTML.
   The metal side is the exception and uses only Archivo Italic.
3. Keep the names and artwork original. No campaign characters, maps or game assets.
4. Keep a single visible, decorative canvas behind the page. Draw into offscreen buffers
   when a sprite needs compositing. Follow the system motion preference. The metal side
   adds a WebGL canvas on the hammer’s first press or a visit to `#chrome`, and lays a
   picture of the page over it at the end. Load its code and its song only then.
5. The scene never carries a fact. Keep the content and destinations in the HTML generated
   by `scripts/render.mjs`. The canvas is `aria-hidden`.
6. Keep Spotify and X credentials on the server. Never include local environment files or
   tokens in the built page, the design archive or a commit.

## Verifying

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. All four must pass.
Run `python3 tests/hero_browser.py` against the build with Playwright and Chrome.
Check the introduction, contact links, Experience, Lately and footer at 1440px and
390px. Break the page with the hammer, hit a few teeth, scroll slowly until the pieces
line up and back up, then scroll to the end and watch the real page take over without a jump.
Check with reduced motion on. Use the local HTTP server to test real provider
responses. Opening the HTML directly exercises the offline page.
