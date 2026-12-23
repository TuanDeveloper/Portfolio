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
      // tiêu đề đầu trang: nét thanh, nghiêng mềm
      provider: fontProviders.google(),
      name: 'Playfair Display',
      cssVariable: '--font-lean',
      weights: [400, 600],
      styles: ['italic'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      // tiêu đề: nét tròn, mềm
      provider: fontProviders.google(),
      name: 'Quicksand',
      cssVariable: '--font-soft',
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Be Vietnam Pro',
      cssVariable: '--font-text',
      weights: [400, 500, 700, 800, 900],
      styles: ['normal'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
  server: { port: 4330 },
  vite: { plugins: [tailwindcss()] },
});
