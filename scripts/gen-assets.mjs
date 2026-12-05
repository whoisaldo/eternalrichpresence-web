/**
 * Generates every icon and the social image from the two logo sources:
 *
 *   brand/logo.svg        full mark: square viewBox, includes its own tile
 *   brand/logo-small.svg  simplified mark for 32 px and below
 *   brand/tray.png        the app's 64 px tray icon, shown in a feature card
 *
 * Outputs (committed, so `astro build` never runs this script):
 *
 *   public/logo.svg              copy of brand/logo.svg (the nav mark)
 *   public/favicon.svg           copy of brand/logo-small.svg (tab icon)
 *   public/favicon.ico           16, 32, 48 from logo-small
 *   public/tray.png              copy of brand/tray.png (the app's tray icon)
 *   public/apple-touch-icon.png  180x180
 *   public/icon-192.png          192x192  web manifest
 *   public/icon-512.png          512x512  web manifest
 *   public/og.png                1200x630 Open Graph / Twitter card
 *
 * To change the logo, replace the two files in brand/ and run
 * `npm run gen:assets`. Static Geist fonts for og.png (OFL, via Fontsource)
 * are fetched into scripts/fonts/ on first run; resvg can't pick a weight from
 * a variable font.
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
    file: 'Geist-600.ttf',
    url: 'https://cdn.jsdelivr.net/fontsource/fonts/geist@5.3.0/latin-600-normal.ttf',
  },
  {
    file: 'Geist-400.ttf',
    url: 'https://cdn.jsdelivr.net/fontsource/fonts/geist@5.3.0/latin-400-normal.ttf',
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

// ----- palette (the site tokens in src/styles/global.css) -------------------
const C = {
  bg: '#0C0C0C',
  cream: '#FFF3DD',
  muted: '#A1A1AA',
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
  <rect width="1200" height="630" fill="${C.bg}"/>
  ${mark(logo, 96, 155, 320)}
  <text x="472" y="298" font-family="Geist" font-weight="600" font-size="60" letter-spacing="-2" fill="${C.cream}">EternalRichPresence</text>
  <text x="474" y="356" font-family="Geist" font-size="29" fill="${C.muted}">What you're listening to, live on Discord.</text>
</svg>`;
}

function render(svg, width, fontFiles = []) {
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Geist' },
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

  copyFileSync(LOGO, join(PUBLIC, 'logo.svg'));
  console.log('wrote public/logo.svg (copy of brand/logo.svg)');
  copyFileSync(LOGO_SMALL, join(PUBLIC, 'favicon.svg'));
  console.log('wrote public/favicon.svg (copy of brand/logo-small.svg)');
  copyFileSync(join(BRAND, 'tray.png'), join(PUBLIC, 'tray.png'));
  console.log('wrote public/tray.png (copy of brand/tray.png)');

  write(
    'favicon.ico',
    ico([16, 32, 48].map((size) => ({ size, png: render(small, size) }))),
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
