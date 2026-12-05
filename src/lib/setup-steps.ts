/**
 * What each release's file is, and the plain set-up steps for older builds,
 * so /download, /setup and /releases describe a release the same way and only
 * point at set-up steps that exist.
 */
import { historyFile } from './github.ts';
import type { Release, ReleaseAsset, ReleasesData } from './github.ts';

/**
 * Plain set-up steps for older builds that come as an archive, keyed by the
 * archive's file name. Written from the archive's real contents (listed, not
 * guessed): EternalRichPresence.v1.0.0.beta.rar holds EternalRichPresence.exe
 * and Apple_Music_Icon.png at its top level.
 */
const ARCHIVE_STEPS: Record<string, string[]> = {
  // Checked against the v1.0.0-beta source: on first run it writes config.py
  // with CLIENT_ID = "YOUR_DISCORD_CLIENT_ID", shows a message and quits; it
  // needs the Discord desktop app. It starts iTunes through COM Dispatch, which
  // launches iTunes whenever it is installed, and from then on reads only
  // iTunes; without iTunes it reads the Apple Music app (Windows media info).
  // Reading iTunes is itself unreliable in this version: it creates the iTunes
  // connection on one thread and uses it from another, swallows the failure
  // and never falls back (fixed in 2.0, app commit a3aac3c). So the steps
  // promise a result only on a PC without iTunes. Without iTunes it reads
  // whichever media session Windows calls current, which can be a browser
  // video, so the steps say to close other media first.
  'EternalRichPresence.v1.0.0.beta.rar': [
    'Before you start: this early version works reliably only on a PC that does not have iTunes installed. If iTunes is installed, it can open iTunes and stop looking at the Apple Music app, and a known problem in this version can keep it from reading iTunes too, so your Discord profile may stay empty. Version 2.0 fixes this.',
    'Windows 10 needs an app such as <a href="https://www.7-zip.org/" target="_blank" rel="noopener">7-Zip</a> (free) to open a .rar file. Recent versions of Windows 11 can open it themselves.',
    'Unpack it into a folder of its own. You get two files, <b>EternalRichPresence.exe</b> and <b>Apple_Music_Icon.png</b>. Keep them together.',
    'Run EternalRichPresence.exe. The first time, it shows a message, makes a file called <b>config.py</b> next to itself, and closes. If iTunes is on this PC, it can open iTunes too.',
    'This version needs a Discord application of your own. In the <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Discord Developer Portal</a>, click <b>New Application</b>, give it any name and create it. Discord shows that name on your profile.',
    'On the application&#39;s <b>General Information</b> page, copy the <b>Application ID</b>.',
    'Open config.py in Notepad. In the line <span class="inline-code">CLIENT_ID = &quot;YOUR_DISCORD_CLIENT_ID&quot;</span>, replace YOUR_DISCORD_CLIENT_ID with the Application ID, keeping the quotes around it. Save the file.',
    'Open the Discord app on this PC (not Discord in a web browser). Close other media players and any browser tabs that are playing something, then play a song in the Apple Music app.',
    'Run EternalRichPresence.exe again. Its icon appears by the clock, and within a few seconds your Discord profile should show the song and the artist. This version shows whatever Windows reports as playing, so if it shows something else, such as a video from a browser tab, close that and start the song again in the Apple Music app.',
  ],
};

/**
 * The set-up steps /releases shows for this release, or null. Only an older
 * build offered as an archive we have checked has any.
 */
export function setupSteps(r: Release, data: ReleasesData): string[] | null {
  const file = historyFile(r, data);
  if (file === null || file !== r.archive) return null;
  return ARCHIVE_STEPS[file.name] ?? null;
}

/** An archive to unpack, a single app file, or neither (no file we offer). */
export function fileKind(file: ReleaseAsset | null): 'archive' | 'app' | null {
  if (!file) return null;
  if (/\.(zip|7z|rar)$/i.test(file.name)) return 'archive';
  if (/\.exe$/i.test(file.name)) return 'app';
  return null;
}
