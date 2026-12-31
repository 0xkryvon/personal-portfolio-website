import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://lyes-boudjabout.me',
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 650 } },
});
