// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static output (SSG). Deploy target is Vercel; keep it server-runtime-free.
// `site` is the canonical origin used for absolute OG/canonical URLs and the
// sitemap. Update it to the production domain when DNS is wired up.
export default defineConfig({
  site: 'https://eternalrichpresence.dev',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
  integrations: [sitemap()],
  devToolbar: { enabled: false },
  // Astro 7 defaults to JSX whitespace rules, which drop the space at every
  // line break between text and an inline element ("from the<a>releases").
  // `true` is the lossless compression Astro 5 used.
  compressHTML: true,
});
