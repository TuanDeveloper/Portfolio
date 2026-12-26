/** Icon Lucide dạng chuỗi SVG. */
import {
  BrainCircuit,
  LayoutDashboard,
  Lightbulb,
  PanelsTopLeft,
  Smartphone,
  Wrench,
} from 'lucide';

/** Icon của các dịch vụ (SERVICES trong data/home.ts). */
export const GLYPHS: Record<string, unknown> = {
  BrainCircuit,
  LayoutDashboard,
  Lightbulb,
  PanelsTopLeft,
  Smartphone,
  Wrench,
};
type Glyph = readonly (readonly [string, Record<string, string | number | undefined>])[];
export const icon = (g: unknown) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(
    g as Glyph
  )
    .map(
      ([t, a]) =>
        `<${t} ${Object.entries(a)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`;

/** Nét vẽ logo các kênh, cùng bộ với components/ContactIcon.astro. */
const BRANDS: Record<string, string[]> = {
  Zalo: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z', 'M9 8.5h6l-6 7h6'],
  GitHub: [
    'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4',
    'M9 18c-4.51 2-5-2-7-2',
  ],
  LinkedIn: [
    'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z',
    'M2 9h4v12H2z',
    'M2 4a2 2 0 1 0 4 0a2 2 0 0 0-4 0',
  ],
  Facebook: ['M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z'],
  Discord: [
    'M8 12a1 1 0 1 0 2 0a1 1 0 0 0-2 0',
    'M14 12a1 1 0 1 0 2 0a1 1 0 0 0-2 0',
    'M15.5 17c0 1 1.5 3 2 3 1.5 0 2.83-1.67 3.5-3 .67-1.67.5-5.83-1.5-11.5-1.46-1.02-3-1.34-4.5-1.5l-.97 1.92a11.9 11.9 0 0 0-4.06 0L9 4c-1.5.16-3.04.48-4.5 1.5-2 5.67-2.17 9.83-1.5 11.5.67 1.33 2 3 3.5 3 .5 0 2-2 2-3',
    'M7 16.5c3.5 1 6.5 1 10 0',
  ],
  TikTok: ['M9 12a4 4 0 1 0 4 4V3a5.5 5.5 0 0 0 5.5 5.5'],
};
export const brand = (label: string) => BRANDS[label]?.map((d) => ['path', { d }]);
