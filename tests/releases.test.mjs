// Release selection against saved GitHub API responses: which release is
// offered, and which state each page shows. Run with `npm test`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { historyFile, isStableTag, loadReleases } from '../src/lib/github.ts';
import { fileKind, setupSteps } from '../src/lib/setup-steps.ts';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url));

async function load(name) {
  process.env.RELEASES_FIXTURE = fixture(name);
  try {
    return await loadReleases();
  } finally {
    delete process.env.RELEASES_FIXTURE;
  }
}

// The failure cases log a warning by design; keep the test output clean.
const warn = console.warn;
before(() => (console.warn = () => {}));
after(() => (console.warn = warn));

test('stable release with the app exe is offered', async () => {
  const d = await load('stable');
  assert.equal(d.status, 'stable');
  assert.equal(d.stable.tag, 'v2.0.0');
  assert.equal(d.download.name, 'EternalRichPresence.exe');
  assert.equal(d.download.sha256, 'ab'.repeat(32));
  assert.equal(d.releases.length, 2);
});

test('stable release without EternalRichPresence.exe offers no download', async () => {
  const d = await load('stable-without-exe');
  assert.equal(d.status, 'no-download');
  assert.equal(d.stable.tag, 'v2.0.0');
  assert.equal(d.download, null);
  assert.equal(d.stable.download, null, 'ReleaseHelper.exe must never be picked');
});

test('a release candidate with build metadata is not stable', async () => {
  const d = await load('rc-build-metadata');
  assert.equal(d.status, 'prerelease-only');
  assert.equal(d.stable, null);
  assert.equal(d.download, null);
  assert.equal(d.releases[0].prerelease, true);
});

test('beta only: nothing to download, and it says not released', async () => {
  const d = await load('beta-only');
  assert.equal(d.status, 'prerelease-only');
  assert.equal(d.download, null);
});

test('no releases at all', async () => {
  const d = await load('empty');
  assert.equal(d.status, 'none');
  assert.equal(d.download, null);
});

test('a malformed response is an error, not "no releases"', async () => {
  assert.equal((await load('malformed')).status, 'error');
  assert.equal((await load('malformed-entries')).status, 'error');
});

test('one malformed record means error, not the next release down', async () => {
  const d = await load('malformed-newer-record');
  assert.equal(d.status, 'error');
  assert.equal(d.download, null);
  assert.equal(d.stable, null);
});

test('an exe asset with an empty URL means error, never a broken button', async () => {
  const d = await load('exe-empty-url');
  assert.equal(d.status, 'error');
  assert.equal(d.download, null);
});

test('/releases never offers a substitute for the current exe', async () => {
  const d = await load('stable-without-exe');
  const [current, older] = d.releases;
  assert.equal(current, d.stable);
  assert.equal(historyFile(current, d), null, 'the 2.0.0 zip must not stand in for the exe');
  assert.equal(historyFile(older, d).name, 'EternalRichPresence.v1.0.0.beta.rar');
  const ok = await load('stable');
  assert.equal(historyFile(ok.stable, ok).name, 'EternalRichPresence.exe');
});

for (const [name, what] of [
  ['url-missing-slashes', 'an https: URL without //'],
  ['url-github-homepage', 'the GitHub homepage as the exe URL'],
  ['url-other-host', 'a download on another host'],
  ['url-other-repo', 'a download from a different repository'],
  ['url-tag-mismatch', "a download whose tag isn't its release's"],
  ['url-default-port', 'an explicit :443'],
  ['url-empty-query', 'an empty ?'],
  ['url-empty-fragment', 'an empty #'],
]) {
  test(`${what} means error, never a link`, async () => {
    const d = await load(name);
    assert.equal(d.status, 'error');
    assert.equal(d.download, null);
    assert.equal(d.releases.length, 0);
  });
}

test('rendered links are the parsed, serialised URLs; drafts are skipped', async () => {
  const d = await load('stable');
  assert.equal(d.status, 'stable', 'a draft with untagged links must not make the response an error');
  assert.equal(d.releases.length, 2);
  const base = 'https://github.com/sidebandstudio/Eternal-Rich-Presence/releases';
  assert.equal(d.download.url, `${base}/download/v2.0.0/EternalRichPresence.exe`);
  assert.equal(d.stable.htmlUrl, `${base}/tag/v2.0.0`);
  assert.equal(d.stable.checksumsUrl, `${base}/download/v2.0.0/SHA256SUMS.txt`);
  const rc = await load('rc-build-metadata');
  assert.equal(rc.releases[0].htmlUrl, `${base}/tag/v2.1.0-rc.1+build.42`);
});

test('two releases with exes: each keeps its own hash', async () => {
  const d = await load('two-exes');
  assert.equal(d.status, 'stable');
  assert.equal(d.stable.tag, 'v2.1.0');
  const [current, older] = d.releases;
  assert.equal(current.download.sha256, 'cd'.repeat(32));
  assert.equal(older.tag, 'v2.0.0');
  assert.equal(older.download.sha256, 'ab'.repeat(32));
  assert.equal(historyFile(older, d).sha256, 'ab'.repeat(32));
});

test('a digest that is not 64 hex digits is never shown', async () => {
  const d = await load('bad-digest');
  assert.equal(d.status, 'stable');
  assert.equal(d.download.sha256, null);
});

test('a 429 from GitHub is an error, not "no releases"', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response('{"message":"API rate limit exceeded"}', { status: 429 });
  try {
    const d = await loadReleases();
    assert.equal(d.status, 'error');
    assert.equal(d.download, null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('tag parsing: any pre-release part is not stable; build metadata is ignored', () => {
  for (const t of ['v2.0.0', '2.0.0', 'v2.0.0+build.7', 'v10.4.12']) assert.ok(isStableTag(t), t);
  for (const t of [
    'v2.1.0-rc.1+build.42',
    'v1.0.0-beta',
    'v2.0.0-0',
    'v2.0',
    'v2',
    'v02.0.0',
    'release-2',
    'v2.0.0+',
    '',
  ])
    assert.ok(!isStableTag(t), t);
});

test('the early test version is described by its own file, with steps only where they exist', async () => {
  const beta = await load('beta-only');
  assert.equal(fileKind(historyFile(beta.releases[0], beta)), 'archive');
  const steps = setupSteps(beta.releases[0], beta);
  assert.ok(steps, 'the beta archive has set-up steps on /releases');
  const text = steps.join(' ');
  assert.match(text, /Application ID/);
  assert.match(text, /General Information/);
  assert.match(text, /YOUR_DISCORD_CLIENT_ID/);
  assert.doesNotMatch(text, /Client ID/, "Discord's portal calls it the Application ID");

  const rc = await load('rc-build-metadata');
  assert.equal(rc.status, 'prerelease-only');
  const [newest, older] = rc.releases;
  assert.equal(fileKind(historyFile(newest, rc)), 'app', 'an rc with an exe is not an archive');
  assert.equal(setupSteps(newest, rc), null, 'no set-up steps to link to for the rc');
  assert.ok(setupSteps(older, rc), 'the beta below it keeps its steps');

  const stable = await load('stable');
  assert.equal(setupSteps(stable.stable, stable), null, 'the current release uses the setup guide');
});

test('the checksum file is named as attached, with or without .txt', async () => {
  const txt = await load('stable');
  assert.equal(txt.stable.checksumsName, 'SHA256SUMS.txt');
  const bare = await load('checksums-no-ext');
  assert.equal(bare.status, 'stable');
  assert.equal(bare.download.sha256, null);
  assert.equal(bare.stable.checksumsName, 'SHA256SUMS');
  assert.equal(
    bare.stable.checksumsUrl,
    'https://github.com/sidebandstudio/Eternal-Rich-Presence/releases/download/v2.0.0/SHA256SUMS',
  );
});

test("today's beta, not flagged pre-release on GitHub, is still only an early test version", async () => {
  const d = await load('beta-unflagged');
  assert.equal(d.status, 'prerelease-only', 'its tag has a pre-release part');
  assert.equal(d.stable, null);
  assert.equal(d.download, null);
  const [beta] = d.releases;
  assert.equal(beta.prerelease, true);
  assert.equal(fileKind(historyFile(beta, d)), 'archive');
  assert.ok(setupSteps(beta, d), '/download and /setup link to its steps');
});

test("the beta's steps promise a result only on a PC without iTunes", async () => {
  const d = await load('beta-only');
  const steps = setupSteps(d.releases[0], d);
  assert.match(steps[0], /does not have iTunes installed/, 'the limit comes before the steps');
  assert.match(steps[0], /Version 2\.0 fixes this/);
  const text = steps.join(' ');
  assert.match(text, /play a song in the Apple Music app/);
  assert.match(text, /Close other media players/, 'it shows whatever Windows calls current');
  assert.match(text, /should show the song/, 'no promise the beta cannot keep');
  assert.doesNotMatch(text, /play it in iTunes/, 'reading iTunes is unreliable in the beta');
  assert.doesNotMatch(text, /Apple Music or iTunes/, 'the beta never checks both');
});
