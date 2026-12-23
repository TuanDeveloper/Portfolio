// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Đặt SITE_URL khi build bản đưa lên mạng (canonical, ảnh chia sẻ).
  site: process.env.SITE_URL || 'http://localhost:4330',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  devToolbar: { enabled: false },
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Be Vietnam Pro',
      cssVariable: '--font-text',
      weights: [300, 400, 500, 700, 800, 900],
      styles: ['normal'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
  server: { port: 4330 },
  vite: { plugins: [tailwindcss()] },
});
