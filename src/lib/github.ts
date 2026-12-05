/**
 * GitHub Releases, fetched once per build so the download link, version, notes
 * and checksum come from the tagged release rather than being hardcoded.
 *
 * The site never presents a pre-release as the current download: `stable` is
 * the newest release whose tag parses as SemVer with no pre-release part
 * (build metadata is ignored) and that GitHub doesn't flag as a pre-release.
 * A tag that doesn't parse is never stable. The download is only ever an
 * asset named exactly EternalRichPresence.exe on that release; without it the
 * status is `no-download`. A failed, rate-limited or malformed fetch is
 * `error`, never "no releases".
 */
import { readFile } from 'node:fs/promises';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { LINKS } from './site.ts';

export interface ReleaseAsset {
  name: string;
  url: string;
  sizeBytes: number;
  /** Hex SHA-256 from the GitHub asset `digest`, or null if not published. */
  sha256: string | null;
}

export interface Release {
  tag: string;
  name: string;
  /** Anchor id on /releases, derived from the tag. */
  id: string;
  dateISO: string;
  /** e.g. "February 25, 2026" */
  dateLabel: string;
  /** e.g. "February 2026" */
  dateMonthYear: string;
  /** Flagged on GitHub, or its tag isn't a plain SemVer release. */
  prerelease: boolean;
  /** Rendered, sanitized HTML of the release body. */
  bodyHtml: string;
  htmlUrl: string;
  /** The asset named exactly EternalRichPresence.exe, or null. */
  download: ReleaseAsset | null;
  /** For the history page only: an archive of an older build (.zip/.7z/.rar). */
  archive: ReleaseAsset | null;
  /** URL of a SHA256SUMS.txt asset, when the release has one. */
  checksumsUrl: string | null;
}

export type ReleasesStatus =
  /** The newest stable release has EternalRichPresence.exe. */
  | 'stable'
  /** The newest stable release has no EternalRichPresence.exe yet. */
  | 'no-download'
  /** Only pre-releases have been published. */
  | 'prerelease-only'
  /** The API answered with no published releases. */
  | 'none'
  /** The fetch failed (network, rate limit, bad payload). */
  | 'error';

export interface ReleasesData {
  status: ReleasesStatus;
  /** Newest stable release (with or without the exe), or null. */
  stable: Release | null;
  /** The exe to offer: set only when status is 'stable'. */
  download: ReleaseAsset | null;
  /** Every published release, newest first. */
  releases: Release[];
}

interface GhAsset {
  name: string;
  browser_download_url: string;
  size: number;
  digest?: string | null;
}
interface GhRelease {
  tag_name: string;
  name: string | null;
  published_at: string | null;
  created_at: string;
  draft: boolean;
  prerelease: boolean;
  body: string | null;
  html_url: string;
  assets: GhAsset[];
}

marked.setOptions({ gfm: true, breaks: false });

/**
 * Render a release body to HTML. The body is owner-authored and rendered at
 * build time, but the repo is public, so we sanitize defensively before it's
 * injected with set:html — scripts, event handlers, and javascript:/data: URLs
 * are stripped while the formatting a changelog needs (headings, lists, links,
 * code, images) is kept.
 */
function renderMarkdown(body: string): string {
  if (!body) return '';
  const html = marked.parse(body) as string;
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'title'],
      a: ['href', 'name', 'title', 'rel', 'target'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
  });
}

const APP_EXE = 'EternalRichPresence.exe';
const CHECKSUMS_FILE = /^SHA256SUMS(\.txt)?$/i;

function toAsset(chosen: GhAsset | undefined): ReleaseAsset | null {
  if (!chosen || typeof chosen.browser_download_url !== 'string') return null;
  return {
    name: chosen.name,
    url: chosen.browser_download_url,
    sizeBytes: chosen.size,
    sha256:
      typeof chosen.digest === 'string' && chosen.digest.startsWith('sha256:')
        ? chosen.digest.slice('sha256:'.length)
        : null,
  };
}

/** SemVer 2.0.0, with an optional leading "v": major, minor, patch, pre-release, build. */
const SEMVER =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-z-][0-9a-z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-z-][0-9a-z-]*))*))?(?:\+([0-9a-z-]+(?:\.[0-9a-z-]+)*))?$/i;

/** True only for a tag that parses as SemVer and has no pre-release part. */
export function isStableTag(tag: string): boolean {
  const m = SEMVER.exec(tag);
  return m !== null && m[4] === undefined;
}

function fmtMonthYear(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}
function fmtFull(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

function normalize(r: GhRelease): Release {
  const iso = r.published_at || r.created_at;
  const assets = Array.isArray(r.assets) ? r.assets.filter((a) => a && typeof a.name === 'string') : [];
  return {
    tag: r.tag_name,
    name: (r.name && r.name.trim()) || r.tag_name,
    id: r.tag_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    dateISO: iso,
    dateLabel: fmtFull(iso),
    dateMonthYear: fmtMonthYear(iso),
    prerelease: r.prerelease === true || !isStableTag(r.tag_name),
    bodyHtml: renderMarkdown(r.body ?? ''),
    htmlUrl: r.html_url,
    download: toAsset(assets.find((a) => a.name === APP_EXE)),
    archive: toAsset(assets.find((a) => /\.(zip|7z|rar)$/i.test(a.name))),
    checksumsUrl:
      assets.find((a) => CHECKSUMS_FILE.test(a.name))?.browser_download_url ?? null,
  };
}

/** GET a GitHub API URL as JSON, with the optional token and a 10 s timeout. */
async function getJson(url: string): Promise<unknown> {
  const headers: Record<string, string> = {
    'User-Agent': 'eternalrichpresence-web (build)',
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  // Optional token lifts the unauthenticated rate limit (60 requests an hour
  // per IP, shared with everything else on a CI runner).
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** A usable release entry: an object with a tag, a page and a date. */
function isRelease(r: unknown): r is GhRelease {
  if (!r || typeof r !== 'object') return false;
  const o = r as Partial<GhRelease>;
  return (
    typeof o.tag_name === 'string' &&
    typeof o.html_url === 'string' &&
    !Number.isNaN(new Date(o.published_at || o.created_at || '').getTime())
  );
}

/** Turn a GitHub releases API response into the site's release data. */
export function releasesFromJson(json: unknown): ReleasesData {
  if (!Array.isArray(json)) throw new Error('Unexpected releases payload');
  const releases = json
    .filter(isRelease)
    .filter((r) => !r.draft)
    .sort(
      (a, b) =>
        new Date(b.published_at || b.created_at).getTime() -
        new Date(a.published_at || a.created_at).getTime(),
    )
    .map(normalize);
  if (json.length > 0 && releases.length === 0 && json.some((r) => !isRelease(r))) {
    throw new Error('Releases payload has no usable entries');
  }
  const stable = releases.find((r) => !r.prerelease) ?? null;
  const download = stable?.download ?? null;
  const status: ReleasesStatus = stable
    ? download
      ? 'stable'
      : 'no-download'
    : releases.length
      ? 'prerelease-only'
      : 'none';
  return { status, stable, download, releases };
}

/** Fetch (or read the fixture) and build the release data. Never throws. */
export async function loadReleases(): Promise<ReleasesData> {
  try {
    // RELEASES_FIXTURE=path/to/releases.json renders a saved API response
    // instead, to preview how the pages handle a given set of releases.
    const fixture = process.env.RELEASES_FIXTURE;
    let json: unknown;
    if (fixture) {
      json = JSON.parse(await readFile(fixture, 'utf8'));
    } else {
      json = await getJson(LINKS.releasesApi);
    }
    return releasesFromJson(json);
  } catch (err) {
    console.warn(`[github] releases fetch failed: ${(err as Error).message}`);
    return { status: 'error', stable: null, download: null, releases: [] };
  }
}

let cached: Promise<ReleasesData> | undefined;

/** Releases for this build. Every page shares one request. */
export function getReleases(): Promise<ReleasesData> {
  cached ??= loadReleases();
  return cached;
}

let starsCached: Promise<number | null> | undefined;

/**
 * The repository's star count for this build, or null when GitHub can't be
 * reached, rate-limits the request or reports none. Every page shares one
 * request, and a failure never fails the build.
 */
export function getRepoStars(): Promise<number | null> {
  starsCached ??= getJson(LINKS.repoApi)
    .then((json) => {
      const n = (json as { stargazers_count?: unknown }).stargazers_count;
      return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null;
    })
    .catch((err: Error) => {
      console.warn(`[github] star count fetch failed: ${err.message}`);
      return null;
    });
  return starsCached;
}

/** Compact star count: 20, 999, 1k, 1.2k, 12.3k. */
export function formatStars(n: number): string {
  if (n < 1000) return String(n);
  const k = Math.round(n / 100) / 10;
  return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

/** Spoken star count for accessible names: "1 star", "1,234 stars". */
export function starsPhrase(n: number): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'star' : 'stars'}`;
}

/** Human-readable file size, e.g. "32.6 MB". */
export function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Short SHA-256 display, e.g. "263009cf… 8ede". */
export function shortSha(sha: string | null): string | null {
  if (!sha || sha.length < 12) return sha;
  return `${sha.slice(0, 8)}… ${sha.slice(-4)}`;
}
