/** Hình nền của máy tính, dùng chung cho màn hình 3D và màn hình thật. */
const SETS = [
  {
    name: 'Hoàng hôn',
    sky: ['#2b1a6b', '#b8417f', '#ff9a5a'],
    hill: ['#ff7a59', '#d2447f', '#7a2f9c', '#3a2184', '#1b1452'],
    sun: '#ffe3ae',
  },
  {
    name: 'Biển đêm',
    sky: ['#071a3f', '#125a9c', '#56c2d8'],
    hill: ['#3fb3cf', '#1f82bb', '#155a9b', '#0f3a78', '#0a2151'],
    sun: '#eafcff',
  },
  {
    name: 'Cực quang',
    sky: ['#0c1238', '#3a3aa8', '#6fe0b8'],
    hill: ['#4fd1a9', '#2f9d9d', '#3a62b8', '#3a358f', '#1a1a55'],
    sun: '#f0fff6',
  },
];
export const WALLS = SETS.map((s) => s.name);

const HILLS = [
  'M0 520C260 380 470 610 760 500S1290 330 1600 470V1000H0Z',
  'M0 640C300 760 520 480 860 600S1360 700 1600 560V1000H0Z',
  'M0 690C240 580 560 800 880 700S1380 610 1600 720V1000H0Z',
  'M0 850C320 700 600 900 940 800S1420 780 1600 850V1000H0Z',
  'M0 920C360 850 700 980 1040 900S1440 890 1600 940V1000H0Z',
];

export function wallpaper(n: number) {
  const { sky, hill, sun } = SETS[n % SETS.length]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs>
    <linearGradient id="s" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${i * 0.32}" stop-color="${c}"/>`).join('')}</linearGradient>
    <radialGradient id="g"><stop stop-color="${sun}" stop-opacity=".85"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient>
    ${hill.map((c, i) => `<linearGradient id="h${i}" x2="1" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${hill[i + 1] ?? '#0d0b2e'}"/></linearGradient>`).join('')}</defs>
    <rect width="1600" height="1000" fill="url(#s)"/><circle cx="1090" cy="390" r="330" fill="url(#g)"/><circle cx="1090" cy="390" r="74" fill="${sun}"/>
    ${HILLS.map((d, i) => `<path d="${d}" fill="url(#h${i})"/>`).join('')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
