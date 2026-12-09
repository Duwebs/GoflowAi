import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://goflowaiblog.vercel.app',
  integrations: [sitemap()],
  output: 'static',
});
