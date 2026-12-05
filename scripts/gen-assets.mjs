/**
 * Generates every icon and the social image from the two logo sources:
 *
 *   brand/logo.svg        full mark: square viewBox, includes its own tile
 *   brand/logo-small.svg  simplified mark for 32 px and below
 *
 * Outputs (committed, so `astro build` never runs this script):
 *
 *   public/favicon.svg           copy of brand/logo.svg (also the nav mark)
 *   public/favicon.ico           16 + 32 from logo-small, 48 from logo
 *   public/apple-touch-icon.png  180x180
 *   public/icon-192.png          192x192  web manifest
 *   public/icon-512.png          512x512  web manifest
 *   public/og.png                1200x630 Open Graph / Twitter card
 *
 * To change the logo, replace the two files in brand/ and run
 * `npm run gen:assets`. Brand fonts for og.png are fetched from Google Fonts
 * (OFL) into scripts/fonts/ on first run.
 */
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PUBLIC = join(ROOT, 'public');
const FONT_DIR = join(__dirname, 'fonts');
const BRAND = join(ROOT, 'brand');
const LOGO = join(BRAND, 'logo.svg');
const LOGO_SMALL = join(BRAND, 'logo-small.svg');

const FONTS = [
  {
    file: 'SpaceGrotesk.ttf',
    url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/SpaceGrotesk%5Bwght%5D.ttf',
  },
  {
    file: 'Inter.ttf',
    url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf',
  },
];

async function ensureFonts() {
  if (!existsSync(FONT_DIR)) mkdirSync(FONT_DIR, { recursive: true });
  const paths = [];
  for (const f of FONTS) {
    const p = join(FONT_DIR, f.file);
    if (!existsSync(p)) {
      process.stdout.write(`Fetching ${f.file}… `);
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`font ${f.file} HTTP ${res.status}`);
      writeFileSync(p, Buffer.from(await res.arrayBuffer()));
      console.log('ok');
    }
    paths.push(p);
  }
  return paths;
}

// ----- palette (from the design reference) --------------------------------
const C = {
  bg: '#0c0406',
  text: '#f6f3f4',
  muted: '#c0a8ad',
  faint: '#9c8087',
  accent: '#ff6b7d',
  amred: '#fa2d48',
  ampink: '#ff5e6c',
  live: '#4fe0a0',
};

/** Read a logo source and check it is a square SVG. */
function readLogo(path) {
  if (!existsSync(path)) throw new Error(`missing ${path}`);
  const svg = readFileSync(path, 'utf8');
  const vb = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);
  if (!vb) throw new Error(`${path}: no viewBox on the root <svg>`);
  const [, , w, h] = vb[1].trim().split(/[\s,]+/).map(Number);
  if (!(w > 0) || w !== h) throw new Error(`${path}: viewBox must be square, got "${vb[1]}"`);
  if (/data-placeholder="true"/.test(svg)) {
    console.warn(`warning: ${path} is still the placeholder logo`);
  }
  return svg;
}

/** The logo placed at (x, y), size px square, as an embedded SVG image. */
function mark(logoSvg, x, y, size) {
  const uri = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`;
  return `<image href="${uri}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
}

function ogSvg(logo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2c0711"/>
      <stop offset="0.56" stop-color="#16060b"/>
      <stop offset="1" stop-color="${C.bg}"/>
    </linearGradient>
    <radialGradient id="glowRed" gradientUnits="userSpaceOnUse"
      cx="980" cy="90" r="620" fx="980" fy="90" gradientTransform="matrix(1,0,0,0.8,0,18)">
      <stop offset="0" stop-color="${C.amred}" stop-opacity="0.95"/>
      <stop offset="0.6" stop-color="${C.amred}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowPink" gradientUnits="userSpaceOnUse"
      fx="1140" fy="360" cx="1140" cy="360" r="520">
      <stop offset="0" stop-color="${C.ampink}" stop-opacity="0.8"/>
      <stop offset="0.62" stop-color="${C.ampink}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="leftScrim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.bg}" stop-opacity="0.92"/>
      <stop offset="0.5" stop-color="${C.bg}" stop-opacity="0.4"/>
      <stop offset="1" stop-color="${C.bg}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="botScrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.55" stop-color="${C.bg}" stop-opacity="0"/>
      <stop offset="1" stop-color="${C.bg}" stop-opacity="0.9"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#base)"/>
  <rect width="1200" height="630" fill="url(#glowRed)"/>
  <rect width="1200" height="630" fill="url(#glowPink)"/>
  <rect width="1200" height="630" fill="url(#leftScrim)"/>
  <rect width="1200" height="630" fill="url(#botScrim)"/>

  <!-- brand -->
  ${mark(logo, 80, 72, 52)}
  <text x="148" y="107" font-family="Space Grotesk" font-weight="600" font-size="30" fill="${C.text}">EternalRichPresence</text>

  <!-- eyebrow -->
  <text x="82" y="196" font-family="Inter" font-weight="600" font-size="18" letter-spacing="3" fill="${C.faint}">WINDOWS · FREE · OPEN SOURCE</text>

  <!-- tagline (kept clear of the card on the right) -->
  <text x="78" y="270" font-family="Space Grotesk" font-weight="600" font-size="60" letter-spacing="-1.5" fill="${C.text}">What you're</text>
  <text x="78" y="338" font-family="Space Grotesk" font-weight="600" font-size="60" letter-spacing="-1.5" fill="${C.text}">listening to,</text>
  <text x="78" y="406" font-family="Space Grotesk" font-weight="600" font-size="60" letter-spacing="-1.5" fill="${C.accent}">live on Discord.</text>

  <!-- subtitle -->
  <text x="80" y="466" font-family="Inter" font-weight="400" font-size="24" fill="${C.muted}">Apple Music and Spotify on your Discord profile,</text>
  <text x="80" y="500" font-family="Inter" font-weight="400" font-size="24" fill="${C.muted}">with cover art, a progress bar and Listen Along.</text>

  <!-- presence card -->
  <g>
    <rect x="744" y="156" width="384" height="330" rx="28" fill="#1a080d" fill-opacity="0.62" stroke="#ffffff" stroke-opacity="0.18"/>
    <rect x="744" y="156" width="384" height="2" rx="1" fill="#ffffff" fill-opacity="0.22"/>
    <!-- header -->
    <circle cx="776" cy="200" r="5" fill="${C.live}"/>
    <text x="790" y="205" font-family="Inter" font-weight="500" font-size="13" letter-spacing="1.4" fill="${C.muted}">LISTENING TO APPLE MUSIC</text>
    <!-- cover -->
    ${mark(logo, 772, 228, 96)}
    <!-- title / artist -->
    <text x="888" y="266" font-family="Space Grotesk" font-weight="600" font-size="22" fill="${C.text}">Now Playing</text>
    <text x="888" y="296" font-family="Inter" font-weight="400" font-size="16" fill="${C.muted}">Apple Music · Spotify</text>
    <!-- progress -->
    <rect x="772" y="392" width="328" height="5" rx="2.5" fill="#ffffff" fill-opacity="0.16"/>
    <rect x="772" y="392" width="132" height="5" rx="2.5" fill="${C.accent}"/>
    <text x="772" y="420" font-family="Inter" font-size="13" fill="${C.faint}">1:24</text>
    <text x="1100" y="420" font-family="Inter" font-size="13" fill="${C.faint}" text-anchor="end">3:47</text>
  </g>
</svg>`;
}

function render(svg, width, fontFiles = []) {
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles, loadSystemFonts: true, defaultFontFamily: 'Inter' },
    background: 'rgba(0,0,0,0)',
  });
  return r.render().asPng();
}

/** Pack PNG frames into an .ico (PNG-compressed entries, Vista and later). */
function ico(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(frames.length, 4);
  const entries = [];
  let offset = 6 + 16 * frames.length;
  for (const { size, png } of frames) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...frames.map((f) => f.png)]);
}

function write(name, data, note) {
  writeFileSync(join(PUBLIC, name), data);
  console.log(`wrote public/${name}${note ? ` (${note})` : ''}`);
}

async function main() {
  const logo = readLogo(LOGO);
  const small = readLogo(LOGO_SMALL);
  const fontFiles = await ensureFonts();
  if (!existsSync(PUBLIC)) mkdirSync(PUBLIC, { recursive: true });

  copyFileSync(LOGO, join(PUBLIC, 'favicon.svg'));
  console.log('wrote public/favicon.svg (copy of brand/logo.svg)');

  write(
    'favicon.ico',
    ico([
      { size: 16, png: render(small, 16) },
      { size: 32, png: render(small, 32) },
      { size: 48, png: render(logo, 48) },
    ]),
    '16, 32, 48',
  );
  write('apple-touch-icon.png', render(logo, 180), '180x180');
  write('icon-192.png', render(logo, 192), '192x192');
  write('icon-512.png', render(logo, 512), '512x512');
  write('og.png', render(ogSvg(logo), 1200, fontFiles), '1200x630');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
