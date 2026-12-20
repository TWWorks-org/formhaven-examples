import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  output: 'static',
  site: process.env.ASTRO_SITE || 'https://twworks-org.github.io',
  base: process.env.ASTRO_BASE || '/',
  vite: {
    plugins: [tailwindcss()],
  },
});
