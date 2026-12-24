# Julio Avolio | Star atlas

[Open the standalone page](design/previews/star-atlas.html) or open **Star atlas** in [the Pen project](design/portfolio.pen). Both work locally. [Desktop](design/previews/atlas-1440.png) and [phone](design/previews/atlas-390.png) captures show the running page.

The illustrations loop automatically and follow your device’s reduced motion setting. Move the mouse over GitHub, LinkedIn or Email me to tilt the artwork. Click the portrait or speech bubble to cycle through four photos and get a new message. You can also focus it and press Enter or Space. Open a folder in Experience for project details. Hover over the footer illustrations for the terminal, a fresh d20 roll and Rio’s mountains. Hover over a link or focus it with the keyboard to change the frog’s monitor. The swatches at the foot of the page change the wallpaper, and the browser remembers your pick.

The pointer turns into a wand over links and buttons. A mouse press and release play the two halves of a recorded click. Tapping or using the keyboard plays the whole click. The speaker in the top right remembers your mute setting in this browser.

The hammer beside the speaker breaks the page. Hit it three times to find the metal side: a mouth full of teeth that plays trap. Hit a tooth to change its metal and its sound, drag across a row to paint it, or pull the jaw shut to muffle the beat. Scroll down and the teeth come loose, melt, and pour into a pool that sets into a record. The gold tooth is its needle, and the song starts when it lands. Then the record cracks into 32 pieces that line up into the page you broke. Scrolling scratches the record, and everything on the way down can be hit. Keep scrolling and it grows back into the real one, right where it broke. Going back or pressing “Put the site back together” repairs it at any point.

## Development

Use Node 22.18+ and pnpm.

```sh
pnpm install
pnpm dev
```

Open [localhost on port 3000](http://127.0.0.1:3000). Restart `pnpm dev` after edits. The static output in `dist/` also opens directly from disk.

## What I’ve been doing lately

The [live section](http://127.0.0.1:3000/#lately) runs with the Node server. Each message window opens the original post on X, where you can play attached videos. The downloaded HTML includes three dated cards, Julio’s display picture and saved media previews. The radio stays offline and opening the page from disk makes no requests.

* **X** · `pnpm refresh:posts` updates the three posts in [the snapshot](src/data/posts.json) from [Julio’s public profile](https://x.com/jravolio_dev). Rebuild to include them in the standalone page. The live server checks for new posts on demand every 30 minutes. Use the local `firecrawl-local` installation or set `X_BEARER_TOKEN` for the [official user timeline](https://docs.x.com/x-api/users/get-posts). If neither works the page keeps its snapshot.
* **Spotify** · In the [Spotify developer dashboard](https://developer.spotify.com/dashboard) add `http://127.0.0.1:8888/callback` to the app’s Redirect URIs and save it. Set `SPOTIFY_CLIENT_ID` in the ignored `.env.local` file. Run `pnpm connect:spotify` on your Mac, approve access to the current track, then restart the server. The command stores the refresh token locally. No client secret is needed. Repeat this step if Spotify revokes or expires access. Without authorization, `pnpm dev` on macOS can read the Spotify desktop player while it is running.
* **Visitor counter** · The footer counts each browser once across the whole site. Connect a free [Upstash Redis](https://vercel.com/marketplace/upstash) database to the Vercel project, which sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Put the same two values in `.env.local` to see it locally. Production, previews and local runs keep separate numbers. Without them the counter stays hidden.
* **Hosting** · Build with `pnpm build` and run `pnpm start` from the project root. Supply `SPOTIFY_CLIENT_ID` and `SPOTIFY_REFRESH_TOKEN` privately to the host. Configure `HOST` and `PORT` if needed. The default binding is `127.0.0.1:3000`. Keep `.env.local` outside the web root and deployment archive.

## GitHub deployment

Vercel builds changes from [the portfolio repository](https://github.com/jravolio/portfolio). Pull requests get previews and merging to `master` publishes [devjravolio.com](https://devjravolio.com). [The deployment config](vercel.json) serves `dist/` alongside the three functions in `api/`. The standalone HTML works without them.

Set the two Spotify variables as sensitive production variables in the Vercel project. Without `X_BEARER_TOKEN`, Vercel keeps the embedded posts until you run `pnpm refresh:posts` locally and commit the snapshot and its media.

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

With Playwright for Python and Chrome installed, run `python3 tests/hero_browser.py` against the build. It checks the animated regions, motion preferences, keyboard order, touch controls, responsive layout and the metal side.

See [Architecture](ARCHITECTURE.md) for the artwork, data and build, and [the design notes](design/README.md) for the Pen handoff and original directions.
