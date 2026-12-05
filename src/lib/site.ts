/**
 * Central site configuration: canonical metadata + every external link.
 * The mockup's href="#" placeholders are stubs — these are the real targets.
 */

export const SITE = {
  name: 'EternalRichPresence',
  /** Short tagline used in <title> suffixes and OG site_name. */
  shortName: 'EternalRichPresence',
  tagline: "What you're listening to, live on Discord.",
  description:
    "EternalRichPresence shows the song you're playing in Apple Music or Spotify on your Discord profile, with cover art, a progress bar and Listen Along. A free, open-source Windows tray app.",
  author: 'whoisaldo',
  /** Production origin — also set as `site` in astro.config.mjs for absolute URLs. */
  origin: 'https://eternalrichpresence.dev',
  ogImage: '/og.png',
} as const;

const REPO = 'https://github.com/sidebandstudio/Eternal-Rich-Presence';

export const LINKS = {
  github: REPO,
  githubReleases: `${REPO}/releases`,
  issues: `${REPO}/issues`,
  contributing: `${REPO}/blob/main/CONTRIBUTING.md`,
  license: `${REPO}/blob/main/LICENSE`,
  trademark: `${REPO}/blob/main/TRADEMARK.md`,
  supportEmail: 'hello@sideband.studio',
  /**
   * Community Discord invite. The old one (discord.gg/meuQXb8vZ3) has expired;
   * set a non-expiring invite here and the Discord links reappear.
   */
  discord: null as string | null,
  spotifyDashboard: 'https://developer.spotify.com/dashboard',
  repoApi: 'https://api.github.com/repos/sidebandstudio/Eternal-Rich-Presence',
  releasesApi:
    'https://api.github.com/repos/sidebandstudio/Eternal-Rich-Presence/releases',
  appleChart:
    'https://rss.marketingtools.apple.com/api/v2/us/music/most-played/25/songs.json',
} as const;

/** Internal routes. */
export const ROUTES = {
  home: '/',
  download: '/download',
  releases: '/releases',
  setup: '/setup',
  /** Anchor for the SmartScreen / SHA-256 verification explainer (on /setup). */
  verify: '/setup#smartscreen',
} as const;
