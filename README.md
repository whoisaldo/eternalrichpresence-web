# EternalRichPresence — website

Marketing site for [EternalRichPresence](https://github.com/sidebandstudio/Eternal-Rich-Presence),
the Discord Rich Presence bridge for Apple Music + Spotify.

Built with [Astro](https://astro.build) as a fully static site (SSG) — no server
runtime, deploys anywhere (target: Vercel).

## Pages

- `/` — landing (hero presence card, a one-line download status, features, setup, contributing)
- `/download` — the download card for the current stable release, requirements and checksum check
- `/releases` — changelog, read from GitHub Releases at build time
- `/setup` — setup guide, privacy settings, troubleshooting, and a "why is
  Windows flagging it / verify the SHA-256" explainer
- `/404` — not-found page

## Build-time data (no client-side fetches → no CORS)

These data sources are fetched in Astro frontmatter at **build time**:

- **Apple Music chart** — the hero card's song and the cover-art card's song
  are the top two of the
  [Apple "Most Played" RSS feed](https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/songs.json).
  Nothing changes while the page is open. Falls back to a hardcoded set if the
  fetch fails. See `src/lib/apple.ts`.
- **GitHub Releases** — version, notes, download asset, and the SHA-256 checksum
  are read from the [Releases API](https://api.github.com/repos/sidebandstudio/Eternal-Rich-Presence/releases),
  once per build. Only a stable release is offered as the download: a release
  flagged as a pre-release on GitHub, or whose tag isn't plain SemVer (such as
  `v1.0.0-beta` or `v2.1.0-rc.1+build.42`), never is, and the download is only
  an asset named exactly `EternalRichPresence.exe` with a link to this
  repository's release. The pages have five states: a stable release, a stable
  release without the exe, pre-releases only, no releases, and "couldn't check
  the newest version" (network error, rate limit, or any malformed record or
  link). See `src/lib/github.ts`; `npm test` checks them against saved
  responses in `tests/fixtures/`.
- **GitHub star count** — `stargazers_count` from the
  [repository API](https://api.github.com/repos/sidebandstudio/Eternal-Rich-Presence),
  once per build, shown after the nav's GitHub link and on the GitHub buttons.
  When the request fails, the links render without a count.

The site only changes when it is rebuilt, so a new GitHub release appears after
the next Vercel deploy.

To preview a release state without the network, save an API response and build
with it:

```bash
RELEASES_FIXTURE=path/to/releases.json npm run build
```

> Release notes are rendered **verbatim** from GitHub — edit them on the release
> to change what the site shows.

## Develop

```bash
npm install
npm run dev        # local dev server
npm run build      # static build → dist/
npm run preview    # serve the build locally
```

Needs Node 22.23.4 or later (Astro 7). An optional `GITHUB_TOKEN` env var raises
the GitHub API rate limit during the build (60 unauthenticated requests an hour
per IP); without it the build still succeeds and shows the "couldn't load"
state if GitHub refuses.

## Logo and assets

The logo has two sources:

- `brand/logo.svg` — full mark, square `viewBox`, including its own tile
- `brand/logo-small.svg` — simplified mark for 32 px and below

`npm run gen:assets` derives everything else with
[`@resvg/resvg-js`](https://github.com/yisibl/resvg-js):

- `public/logo.svg` — a copy of `brand/logo.svg` (the nav mark)
- `public/favicon.svg` — a copy of `brand/logo-small.svg` (the tab icon)
- `public/favicon.ico` — 16, 32 and 48 px from the small mark
- `public/apple-touch-icon.png` (180), `public/icon-192.png`, `public/icon-512.png`
- `public/og.png` (1200×630) — the Open Graph / Twitter card

To change the logo, replace the two SVGs and run `npm run gen:assets`. The
generated files are committed, so a normal build never runs the script. The
first run downloads two static OFL fonts from Fontsource into `scripts/fonts/`
(gitignored).

## Project layout

```
src/
  layouts/Base.astro        # <html> shell + <BaseHead>
  components/
    BaseHead.astro          # SEO, Open Graph, structured data, fonts, icons
    Nav, Hero, PresenceCard, Releases, Features, Setup, Contributing, Footer
    Icon.astro              # inline SVG icon set
  lib/
    site.ts                 # canonical metadata + every external link
    apple.ts, github.ts     # build-time data
  styles/global.css         # design-reference CSS, ported verbatim (+ page CSS)
  pages/                     # index, download, releases, setup, 404
brand/                       # logo sources (see above)
scripts/gen-assets.mjs       # icons + og.png from brand/
```

## Deploy

Static — output is `dist/`. For Vercel, the framework preset is **Astro** with
no extra config. Set the production domain as `site` in `astro.config.mjs` so
canonical URLs, the sitemap, and OG image URLs resolve absolutely.
