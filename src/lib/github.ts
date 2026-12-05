/**
 * GitHub Releases, fetched once per build so the download link, version, notes
 * and checksum come from the tagged release rather than being hardcoded.
 *
 * The site never presents a pre-release as the current download: `stable` is
 * the newest release that is neither flagged as a pre-release on GitHub nor
 * tagged with a SemVer pre-release suffix (v1.0.0-beta, v2.0.0-rc.1). When
 * there is no stable release yet, pages say so and link to GitHub instead.
 * A failed or rate-limited fetch is reported as `error`, not as "no releases".
 */
import { readFile } from 'node:fs/promises';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { LINKS } from './site';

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
  /** Flagged on GitHub, or tagged with a SemVer pre-release suffix. */
  prerelease: boolean;
  /** Rendered, sanitized HTML of the release body. */
  bodyHtml: string;
  htmlUrl: string;
  /** The best download asset, or null if the release has no usable asset. */
  download: ReleaseAsset | null;
  /** URL of a SHA256SUMS.txt asset, when the release has one. */
  checksumsUrl: string | null;
}

export type ReleasesStatus =
  /** At least one stable release exists. */
  | 'stable'
  /** Only pre-releases have been published. */
  | 'prerelease-only'
  /** The API answered with no published releases. */
  | 'none'
  /** The fetch failed (network, rate limit, bad payload). */
  | 'error';

export interface ReleasesData {
  status: ReleasesStatus;
  /** Newest stable release, or null. */
  stable: Release | null;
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

/** The app exe first, then any installer or archive. Never a checksum or signature file. */
function pickAsset(assets: GhAsset[]): ReleaseAsset | null {
  const find = (re: RegExp) => assets.find((a) => re.test(a.name));
  const chosen =
    assets.find((a) => a.name.toLowerCase() === APP_EXE.toLowerCase()) ||
    find(/\.exe$/i) ||
    find(/\.msi$/i) ||
    find(/\.(zip|7z|rar)$/i);
  if (!chosen) return null;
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

/** SemVer pre-release suffix on a tag: v1.0.0-beta, 2.0.0-rc.1. */
const PRERELEASE_TAG = /^v?\d+(\.\d+)*-[0-9a-z.-]+$/i;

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
  const assets = r.assets ?? [];
  return {
    tag: r.tag_name,
    name: (r.name && r.name.trim()) || r.tag_name,
    id: r.tag_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    dateISO: iso,
    dateLabel: fmtFull(iso),
    dateMonthYear: fmtMonthYear(iso),
    prerelease: r.prerelease || PRERELEASE_TAG.test(r.tag_name),
    bodyHtml: renderMarkdown(r.body ?? ''),
    htmlUrl: r.html_url,
    download: pickAsset(assets),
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

async function fetchReleases(): Promise<ReleasesData> {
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
    if (!Array.isArray(json)) throw new Error('Unexpected releases payload');

    const releases = (json as GhRelease[])
      .filter((r) => !r.draft)
      .sort(
        (a, b) =>
          new Date(b.published_at || b.created_at).getTime() -
          new Date(a.published_at || a.created_at).getTime(),
      )
      .map(normalize);

    const stable = releases.find((r) => !r.prerelease) ?? null;
    const status: ReleasesStatus = stable
      ? 'stable'
      : releases.length
        ? 'prerelease-only'
        : 'none';
    return { status, stable, releases };
  } catch (err) {
    console.warn(`[github] releases fetch failed: ${(err as Error).message}`);
    return { status: 'error', stable: null, releases: [] };
  }
}

let cached: Promise<ReleasesData> | undefined;

/** Releases for this build. Every page shares one request. */
export function getReleases(): Promise<ReleasesData> {
  cached ??= fetchReleases();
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
