import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // For a project page instead of 0xkryvon.github.io, also set `base: '/repo-name'`.
  site: 'https://0xkryvon.github.io',
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 650 } },
});
