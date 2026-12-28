/** Phòng riêng của Tuấn kiểu khoa học viễn tưởng: khoang ngủ, bàn máy tính, kệ công nghệ, màn hình dịch vụ cạnh sô pha. Thông tin nằm trong đồ vật. */
import { Mail, Phone } from 'lucide';
import * as THREE from 'three';
import { CONTACTS } from '@/config/site';
import { PHOTOS, SERVICES } from '@/data/home';
import { dashboard, FIXED_COLORS, phone, toDataUri } from '@/data/mocks';
import { JOBS } from '@/data/work';
import { buildDesk } from './desk';
import { buildShelf, SHELF_W } from './gadgets';
import { buildBoard } from './board';
import { brand, GLYPHS, icon } from './icons';
import { Baker, box, canvasTexture, font, mirror, pool, round } from './kit';
import type { Area, Solid } from './kit';
import {
  beam,
  CYAN,
  deck,
  door,
  garden,
  hexWall,
  hud,
  INK,
  ORANGE,
  pad,
  planet,
  pod,
  robocat,
  SHELL,
  STEEL,
} from './scifi';
import { nightView, picture, trueColor } from './paint';

/** Phòng nằm xa mặt tiền để hai nơi không thấy nhau. */
export const HOME_X = 600;
const Z0 = -9;
/** Nửa bề rộng phòng. */
const HW = 11.2;
/** Vị trí đồ vật, dùng chung với các khung hình trong stations.ts. */
export const SPOT = {
  bed: -7.85,
  gallery: { x: -7.8, y: 4.95 },
  guests: { x: -8, y: 1.98, z: -2.3, ry: 0.52 },
  phone: { x: -4.7, y: 1.74, z: -7 },
  shelf: { x: 5.65, y: 3.1 },
  badges: { x: 9.55, y: 4.15 },
  door: { x: -10.2, z: 1.95, ry: 0.95 },
  tv: { x: HW - 0.2, y: 3.35, z: -1.6 },
  board: { x: 7.5, y: 1.62, z: -3.5, ry: -0.36 },
};
export const LINKS = CONTACTS.filter((c) => c.href);

export interface Hot {
  mesh: THREE.Object3D;
  station: string;
  /** Kênh liên hệ hoặc dịch vụ thứ mấy, tính từ 0. */
  item?: number;
}

/** Tấm bảng logo công ty. */
function logoCard(j: (typeof JOBS)[number]) {
  const W = 990;
  const H = 600;
  const t = canvasTexture(W, H, (g) => {
    g.fillStyle = j.back;
    g.fillRect(0, 0, W, H);
  });
  const img = new Image();
  img.onload = () => {
    // logo vuông có nền riêng thì phủ kín tấm bảng, còn lại chừa lề
    const square = img.width === img.height;
    const k = square ? W / img.width : Math.min((W * 0.8) / img.width, (H * 0.68) / img.height);
    const g = (t.image as HTMLCanvasElement).getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(
      img,
      (W - img.width * k) / 2,
      (H - img.height * k) / 2,
      img.width * k,
      img.height * k,
    );
    t.needsUpdate = true;
  };
  img.src = j.logo;
  return t;
}

const TINT: Record<string, string> = {
  Email: '#e5432f',
  Zalo: '#0a68ff',
  GitHub: '#2b3140',
  LinkedIn: '#0a66c2',
  Facebook: '#1877f2',
  Discord: '#5865f2',
  TikTok: '#121218',
};
/** Mặt icon kiểu ứng dụng: nền màu, nét trắng. */
function appIcon(color: string, glyph: unknown) {
  const S = 420;
  const t = canvasTexture(S, S, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, S, S);
  });
  const img = new Image(S, S);
  img.onload = () => {
    const d = S * 0.54;
    (t.image as HTMLCanvasElement).getContext('2d')!.drawImage(img, (S - d) / 2, (S - d) / 2, d, d);
    t.needsUpdate = true;
  };
  const svg = icon(glyph)
    .replace('currentColor', '#ffffff')
    .replace('<svg', '<svg width="420" height="420"');
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  t.anisotropy = 16;
  return t;
}
/** Mặt kính chuyển màu của trụ liên hệ và màn hình dịch vụ. */
const glassMap = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const t = canvasTexture(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#2b3f8f');
    bg.addColorStop(0.55, '#6b4aa8');
    bg.addColorStop(1, '#e0704a');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    draw(g);
  });
  t.anisotropy = 16;
  return t;
};
/** Màu icon theo thứ tự SERVICES. */
const SERVICE_TINT = ['#1f6bff', '#12a066', '#e5432f', '#8b3dff', '#e08600', '#1b2140'];

/** Hình chữ nhật bo góc, toạ độ ảnh trải đều từ 0 đến 1. */
function plate(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
  s.absarc(r - w / 2, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.absarc(r - w / 2, r - h / 2, r, Math.PI, Math.PI * 1.5);
  s.absarc(w / 2 - r, r - h / 2, r, Math.PI * 1.5, Math.PI * 2);
  const flat = new THREE.ShapeGeometry(s, 8);
  const uv = flat.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  return flat;
}

/** Màn hình trên tường, phía trên sô pha: hai sản phẩm đã làm. */
function showcase() {
  const W = 1904;
  const H = 1072;
  const t = canvasTexture(W, H, (g) => {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2f55dd');
    bg.addColorStop(1, '#141c50');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
  });
  const load = (svg: string) =>
    new Promise<HTMLImageElement>((ok) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.src = toDataUri(svg);
    });
  void Promise.all([
    load(dashboard('vi', FIXED_COLORS)),
    load(phone('home', 'vi', FIXED_COLORS)),
  ]).then(([web, app]) => {
    const g = (t.image as HTMLCanvasElement).getContext('2d')!;
    const draw = (img: HTMLImageElement, x: number, y: number, w: number, r: number) => {
      const h = (w * img.height) / img.width;
      g.save();
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fillStyle = '#4fe0ff';
      g.lineWidth = 10;
      g.strokeStyle = '#4fe0ff';
      g.stroke();
      g.clip();
      g.drawImage(img, x, y, w, h);
      g.restore();
    };
    draw(web, 90, 110, 1290, 34);
    draw(app, 1400, 90, 410, 60);
    t.needsUpdate = true;
  });
  t.anisotropy = 16;
  return t;
}

export function buildOffice(low: boolean, still: boolean) {
  const group = new THREE.Group();
  group.position.x = HOME_X;
  const solids: Solid[] = [];
  const ticks: ((t: number, dt: number) => void)[] = [];
  const hot: Hot[] = [];
  const b = new Baker();
  /** Phòng cắt ngay sau thảm tròn, mặt trước để hở cho máy quay nhìn vào. */
  const FRONT = 3.7;
  const DEEP = FRONT - Z0;
  const HIGH = 7.25;
  const MID = Z0 + DEEP / 2;
  const solid = (x: number, z: number, w: number, d: number, zone?: string) =>
    solids.push(box(HOME_X + x, z, w, d, 0, zone));
  const put = (m: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };
  const touch = (
    station: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
    m.visible = false;
    hot.push({ mesh: put(m, x, y, z), station });
  };

  // ---------- sàn, tường, trần ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, DEEP), deck(HW * 2, DEEP));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = MID;
  floor.receiveShadow = true;
  group.add(floor);
  const wet = new THREE.Group();
  wet.position.z = MID;
  group.add(wet);
  if (!low) mirror(wet, HW * 2, DEEP, '.26');
  b.box(HW * 2, 0.3, DEEP, 0x1a2350, 0, HIGH + 0.15, MID);
  b.box(HW * 2 + 0.8, HIGH, 0.4, STEEL, 0, HIGH / 2, Z0 - 0.25);
  put(hexWall(HW * 2, HIGH, 3), 0, HIGH / 2, Z0 - 0.03);
  b.box(HW * 2, 0.26, 0.12, INK, 0, 0.13, Z0);
  b.box(HW * 2, 0.04, 0.03, CYAN, 0, 0.29, Z0 + 0.05, {}, 1.1);
  b.box(HW * 2, 0.22, 0.2, STEEL, 0, HIGH - 0.11, Z0 + 0.04);
  b.box(HW * 2, 0.05, 0.04, CYAN, 0, HIGH - 0.24, Z0 + 0.12, {}, 1.2);
  for (const s of [-1, 1]) {
    b.box(0.4, HIGH, DEEP, STEEL, s * (HW + 0.2), HIGH / 2, MID);
    put(hexWall(DEEP, HIGH, 7 + s), s * (HW - 0.02), HIGH / 2, MID, (-s * Math.PI) / 2);
    b.box(0.12, 0.26, DEEP, INK, s * HW, 0.13, MID);
    b.box(0.03, 0.04, DEEP, CYAN, s * (HW - 0.06), 0.29, MID, {}, 1.1);
    b.box(0.2, 0.22, DEEP, STEEL, s * (HW - 0.04), HIGH - 0.11, MID);
    b.box(0.04, 0.05, DEEP, s < 0 ? ORANGE : CYAN, s * (HW - 0.14), HIGH - 0.24, MID, {}, 1.1);
    b.box(0.44, HIGH, 0.12, STEEL, s * (HW + 0.2), HIGH / 2, FRONT);
    b.box(0.05, HIGH, 0.03, CYAN, s * (HW + 0.02), HIGH / 2, FRONT + 0.07, {}, 1.1);
  }
  // trần: gân thép và vòng đèn lớn
  for (const z of [-6, -2.2]) {
    b.box(HW * 2, 0.2, 0.34, STEEL, 0, HIGH - 0.1, z);
    b.box(HW * 2, 0.02, 0.06, CYAN, 0, HIGH - 0.21, z, {}, 1.1);
  }
  b.add(
    new THREE.TorusGeometry(2.6, 0.09, 10, 72),
    0xe8f6ff,
    0,
    HIGH - 0.35,
    -1.6,
    { rx: Math.PI / 2 },
    1.25,
  );
  b.add(
    new THREE.TorusGeometry(1.8, 0.04, 8, 60),
    ORANGE,
    0,
    HIGH - 0.35,
    -1.6,
    { rx: Math.PI / 2 },
    1.2,
  );
  // bệ sàn và viền sáng ở mép trước
  b.box(HW * 2 + 0.8, 0.5, DEEP + 0.4, STEEL, 0, -0.27, MID);
  b.box(HW * 2 + 0.8, 0.05, 0.05, CYAN, 0, -0.1, FRONT + 0.22, {}, 1.3);
  b.box(HW * 2 + 0.8, 0.34, 0.2, STEEL, 0, HIGH + 0.13, FRONT);
  b.box(HW * 2 + 0.8, 0.05, 0.03, CYAN, 0, HIGH + 0.02, FRONT + 0.11, {}, 1.2);

  // ---------- cửa sổ kính kiểu tàu vũ trụ ----------
  const night = nightView();
  const pane = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: night }),
    );
    m.material.color.setScalar(0.85);
    put(m, x + Math.sin(ry) * 0.04, y, z + Math.cos(ry) * 0.04, ry);
    b.at(x, 0, z, ry);
    for (const s of [-1, 1]) {
      b.box(0.3, h + 0.6, 0.3, STEEL, s * (w / 2 + 0.15), y, 0.1);
      b.box(w + 0.6, 0.3, 0.3, STEEL, 0, y + s * (h / 2 + 0.15), 0.1);
      b.box(0.04, h, 0.03, CYAN, s * (w / 2 - 0.01), y, 0.26, {}, 1.2);
      b.box(w, 0.04, 0.03, CYAN, 0, y + s * (h / 2 - 0.01), 0.26, {}, 1.2);
      // bốn góc vát
      for (const q of [-1, 1])
        b.box(1.15, 0.42, 0.26, STEEL, s * (w / 2 - 0.16), y + q * (h / 2 - 0.16), 0.13, {
          rz: (-s * q * Math.PI) / 4,
        });
      // cột đèn hai bên
      b.soft(0.36, h + 0.9, 0.36, 0.12, SHELL, s * (w / 2 + 0.5), y, 0.16);
      b.box(0.06, h * 0.8, 0.03, ORANGE, s * (w / 2 + 0.5), y, 0.345, {}, 1.15);
    }
    for (let i = 1; i < 3; i++) b.box(0.07, h, 0.08, STEEL, -w / 2 + (i * w) / 3, y, 0.08);
    put(hud(w, h), x + Math.sin(ry) * 0.16, y, z + Math.cos(ry) * 0.16, ry);
    b.at(0, 0, 0);
  };
  pane(0, 4.45, Z0, 0, 6.2, 4);
  pane(-HW, 4, -1.6, Math.PI / 2, 5, 3.8);
  // ---------- giường ----------
  const BX = SPOT.bed;
  b.at(BX, 0, -6.4);
  pod(b);
  b.at(BX + 1, 1.2, -4.95, 0.5);
  robocat(b);
  b.at(0, 0, 0);
  solid(BX, -6.4, 4.4, 4.9, 'bio');

  // khối đầu giường chiếu quả cầu ba chiều
  const NX = BX - 2.78;
  b.soft(0.95, 0.85, 0.95, 0.12, SHELL, NX, 0.6, -8.1);
  b.box(0.7, 0.05, 0.02, ORANGE, NX, 0.62, -7.615, {}, 1.15);
  b.box(0.7, 0.03, 0.7, CYAN, NX, 0.12, -8.1, {}, 1.2);
  b.add(new THREE.CylinderGeometry(0.26, 0.3, 0.06, 28), INK, NX, 1.05, -8.1);
  put(planet(0.28, ticks, still), NX, 1.68, -8.1);
  solid(NX, -8.1, 1, 1);

  // ---------- cụm ảnh trên đầu giường ----------
  const frame = (x: number, y: number, w: number, h: number, c: number) => {
    b.soft(w + 0.2, h + 0.2, 0.1, 0.03, INK, x, y, Z0 + 0.06);
    for (const s of [-1, 1]) {
      b.box(0.025, h + 0.09, 0.02, c, x + s * (w / 2 + 0.045), y, Z0 + 0.12, {}, 1.1);
      b.box(w + 0.09, 0.025, 0.02, c, x, y + s * (h / 2 + 0.045), Z0 + 0.12, {}, 1.1);
    }
  };
  const G = SPOT.gallery;
  const hang = (i: number, x: number, y: number, w: number, h: number, c: number) => {
    frame(x, y, w, h, c);
    const m = picture(w, h, PHOTOS[i]?.src, 'Ảnh của Tuấn');
    hot.push({ mesh: put(m, x, y, Z0 + 0.14), station: 'bio' });
  };
  hang(0, G.x - 1.4, G.y, 2.1, 2.8, ORANGE);
  hang(1, G.x + 0.45, G.y + 0.76, 0.95, 1.27, CYAN);
  hang(2, G.x + 1.68, G.y + 0.76, 0.95, 1.27, CYAN);
  hang(3, G.x + 0.45, G.y - 0.76, 0.95, 1.27, CYAN);
  hang(4, G.x + 1.68, G.y - 0.76, 0.95, 1.27, CYAN);

  // ---------- bảng điện tử ghi khách ghé nhà, đứng trước cửa sổ trái ----------
  const N = SPOT.guests;
  const visitors = new THREE.Group();
  visitors.name = 'guests';
  visitors.position.set(N.x, N.y, N.z);
  visitors.rotation.y = N.ry;
  visitors.scale.setScalar(0.82);
  group.add(visitors);
  const guests = buildBoard(visitors, -N.y / 0.82, still);
  hot.push({ mesh: guests.button, station: 'guests', item: 0 });
  hot.push({ mesh: guests.mesh, station: 'guests' });
  ticks.push(guests.tick);
  group.add(pool(CYAN, 2.3, N.x, N.z, 0.4));
  solids.push(box(HOME_X + N.x, N.z, 2.6, 1.6, N.ry, 'guests'));

  // ---------- trụ liên hệ cạnh giường ----------
  const P = SPOT.phone;
  const tel = new THREE.Group();
  tel.name = 'contact';
  tel.position.set(P.x, P.y, P.z);
  tel.scale.setScalar(1.75);
  group.add(tel);
  const tb = new Baker();
  tb.soft(0.92, 1.72, 0.09, 0.044, 0x14131c, 0, 0, 0);
  for (const k of [-1, 1]) {
    tb.box(0.012, 1.66, 0.02, CYAN, k * 0.452, 0, 0.04, {}, 1.1);
    tb.box(0.88, 0.012, 0.02, CYAN, 0, k * 0.85, 0.04, {}, 1.1);
  }
  b.soft(1.9, 0.14, 1.1, 0.05, SHELL, P.x, 0.12, P.z);
  b.box(1.92, 0.02, 1.12, ORANGE, P.x, 0.04, P.z, {}, 1.2);
  solid(P.x, P.z, 1.9, 1.1, 'contact');
  tb.build(tel);
  const glass = glassMap(560, 1100, (g) => {
    g.font = font(78);
    g.fillText('Liên hệ Tuấn', 280, 138);
    g.fillStyle = '#0c0b12';
    g.beginPath();
    g.roundRect(210, 22, 140, 36, 18);
    g.fill();
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.64), trueColor(glass));
  face.position.z = 0.047;
  tel.add(face);
  hot.push({ mesh: face, station: 'contact' });
  const R = 0.06;
  const D = 0.26;
  const flat = plate(D, D, R);
  LINKS.forEach((c, i) => {
    const map = appIcon(
      TINT[c.label] ?? '#16a765',
      brand(c.label) ?? (c.icon === 'Mail' ? Mail : Phone),
    );
    const m = new THREE.Mesh(flat, trueColor(map));
    m.position.set(i % 2 ? 0.18 : -0.18, 0.4 - Math.floor(i / 2) * 0.325, 0.055);
    tel.add(m);
    hot.push({ mesh: m, station: 'contact', item: i });
  });
  touch('contact', 1.8, 3.2, 0.3, P.x, 1.6, P.z - 0.2);

  // ---------- màn hình dịch vụ, cùng kiểu với trụ liên hệ ----------
  const V = SPOT.board;
  const VW = 3.7;
  const VH = 2.76;
  const stand = new THREE.Group();
  stand.name = 'services';
  stand.position.set(V.x, V.y, V.z);
  stand.rotation.set(-0.04, V.ry, 0, 'YXZ');
  stand.scale.setScalar(0.84);
  group.add(stand);
  const vb = new Baker();
  vb.soft(VW + 0.24, VH + 0.24, 0.16, 0.075, 0x14131c, 0, 0, 0);
  for (const k of [-1, 1]) {
    vb.box(0.025, VH + 0.1, 0.03, CYAN, k * (VW / 2 + 0.05), 0, 0.07, {}, 1.1);
    vb.box(VW + 0.12, 0.025, 0.03, CYAN, 0, k * (VH / 2 + 0.05), 0.07, {}, 1.1);
  }
  vb.build(stand);
  /** Vị trí icon thứ i trên mặt kính. */
  const slot = (i: number) => [((i % 3) - 1) * 1.14, 0.4 - Math.floor(i / 3) * 1.06] as const;
  const PX = 400;
  const board = new THREE.Mesh(
    plate(VW, VH, 0.1),
    trueColor(
      glassMap(VW * PX, VH * PX, (g) => {
        g.font = font(112);
        g.fillText('Tuấn nhận làm', (VW * PX) / 2, 172);
        g.font = font(72);
        SERVICES.forEach((s, i) => {
          const [x, y] = slot(i);
          g.fillText(s.short, (VW / 2 + x) * PX, (VH / 2 - y + 0.52) * PX);
        });
      }),
    ),
  );
  board.position.z = 0.085;
  stand.add(board);
  const app = plate(0.64, 0.64, 0.15);
  SERVICES.forEach((s, i) => {
    const m = new THREE.Mesh(app, trueColor(appIcon(SERVICE_TINT[i]!, GLYPHS[s.icon])));
    m.position.set(...slot(i), 0.1);
    stand.add(m);
    hot.push({ mesh: m, station: 'services', item: i });
  });
  hot.push({ mesh: board, station: 'services' });
  b.at(V.x, 0, V.z, V.ry);
  b.soft(2.5, 0.16, 1.1, 0.06, SHELL, 0, 0.13, 0);
  b.box(2.52, 0.02, 1.12, ORANGE, 0, 0.04, 0, {}, 1.2);
  b.soft(0.9, 0.4, 0.2, 0.08, STEEL, 0, 0.32, -0.04);
  b.at(0, 0, 0);
  solids.push(box(HOME_X + V.x, V.z, 3.1, 1.1, V.ry, 'services'));

  // ---------- bàn máy tính trước cửa sổ ----------
  const desk = buildDesk(group, ticks, low, still);
  solid(0, -5.7, 6.7, 2.1, 'desk');
  solids.push(round(HOME_X + 1.7, -3.7, 0.65));
  touch('desk', 6.8, 2.8, 2.6, 0, 1.45, -5.4);

  // ---------- kệ đồ công nghệ: kỹ năng và cúp ----------
  const K = SPOT.shelf.x;
  buildShelf(group, K, Z0, ticks, still);
  solid(K, Z0 + 0.5, SHELF_W + 0.2, 1.2, 'skills');
  touch('skills', SHELF_W + 0.2, 6.1, 0.9, K, 3, Z0 + 0.45);

  // ---------- logo những nơi đã và đang làm, treo trên móc ----------
  const B = SPOT.badges;
  b.soft(3, 0.3, 0.2, 0.08, SHELL, B.x, B.y + 1.35, Z0 + 0.12);
  b.box(2.7, 0.04, 0.02, CYAN, B.x, B.y + 1.35, Z0 + 0.225, {}, 1.1);
  JOBS.forEach((j, i) => {
    const x = B.x + (i - 1.5) * 0.64;
    const y = B.y + (i % 2 ? -0.62 : 0.24);
    const z = Z0 + 0.24;
    const top = B.y + 1.35;
    const cloth = j.now ? ORANGE : CYAN;
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 14), INK, x, top, Z0 + 0.24, {
      rx: Math.PI / 2,
    });
    // cả dây lẫn bảng xoay quanh móc
    const swing = new THREE.Group();
    swing.name = 'logo' + i;
    swing.position.set(x, top, z);
    group.add(swing);
    const d = new Baker();
    const drop = y - top;
    const len = -drop - 0.42;
    for (const s of [-1, 1]) d.box(0.014, len, 0.012, cloth, s * 0.045, -len / 2, 0, {}, 1.15);
    d.box(0.09, 0.1, 0.03, 0xc9cde0, 0, drop + 0.4, 0);
    d.soft(1.2, 0.76, 0.045, 0.02, j.now ? ORANGE : 0x3f8fd0, 0, drop, 0);
    d.build(swing);
    const map = logoCard(j);
    map.anisotropy = 16;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.667), trueColor(map));
    m.position.set(0, drop, 0.03);
    swing.add(m);
    if (!still)
      ticks.push((t) => (swing.rotation.z = 0.075 * Math.sin(t * (1.45 + i * 0.13) + i * 1.7)));
  });
  // tủ khóa điện tử và va li kim loại
  b.soft(2.7, 1.2, 1, 0.14, SHELL, B.x, 0.8, Z0 + 0.6);
  b.box(2.3, 0.04, 0.8, CYAN, B.x, 0.14, Z0 + 0.6, {}, 1.2);
  for (const s of [-1, 1]) {
    b.soft(1.14, 0.86, 0.04, 0.018, 0x24306a, B.x + s * 0.6, 0.8, Z0 + 1.11);
    b.box(0.05, 0.42, 0.03, s < 0 ? CYAN : ORANGE, B.x + s * 0.16, 0.8, Z0 + 1.14, {}, 1.2);
  }
  b.soft(1, 0.64, 0.36, 0.1, 0x9fb0dd, B.x - 0.6, 1.73, Z0 + 0.6);
  for (const s of [-1, 1]) b.box(0.05, 0.655, 0.37, ORANGE, B.x - 0.6 + s * 0.3, 1.73, Z0 + 0.6);
  b.box(0.24, 0.06, 0.02, CYAN, B.x - 0.6, 1.76, Z0 + 0.785, {}, 1.2);
  b.add(new THREE.TorusGeometry(0.17, 0.03, 8, 20, Math.PI), INK, B.x - 0.6, 2.04, Z0 + 0.6);
  // khối lập phương lơ lửng
  b.add(new THREE.CylinderGeometry(0.22, 0.27, 0.06, 28), INK, B.x + 0.75, 1.43, Z0 + 0.6);
  const cube = new THREE.Group();
  for (const [k, c, o] of [
    [0.42, CYAN, 0.35],
    [0.22, ORANGE, 0.8],
  ] as const)
    cube.add(new THREE.Mesh(new THREE.BoxGeometry(k, k, k), beam(c, o)));
  put(cube, B.x + 0.75, 1.95, Z0 + 0.6);
  cube.rotation.set(0.6, 0.6, 0);
  if (!still) ticks.push((t) => cube.rotation.set(0.6, t * 0.7, t * 0.3));
  solid(B.x, Z0 + 0.6, 2.9, 1.3);

  // ---------- màn hình sản phẩm trên tường phải ----------
  const T = SPOT.tv;
  b.at(T.x, 0, T.z, -Math.PI / 2);
  b.soft(5, 2.86, 0.14, 0.05, 0x0c0b12, 0, T.y, 0.04);
  b.box(4.6, 0.04, 0.04, ORANGE, 0, T.y - 1.5, 0.02, {}, 1.3);
  for (const k of [-1, 1]) {
    b.box(0.04, 2.9, 0.04, CYAN, k * 2.52, T.y, 0.08, {}, 1.2);
    b.box(5.06, 0.04, 0.04, CYAN, 0, T.y + k * 1.45, 0.08, {}, 1.2);
  }
  b.at(0, 0, 0);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.76, 2.68), trueColor(showcase()));
  hot.push({ mesh: put(screen, T.x - 0.13, T.y, T.z, -Math.PI / 2), station: 'desk' });
  // thảm sáng viền, sô pha nổi sát tường
  b.box(4.9, 0.03, 5.5, CYAN, 7.2, 0.02, T.z, {}, 0.95);
  b.box(4.8, 0.035, 5.4, 0x1c2658, 7.2, 0.022, T.z);
  b.at(HW - 1.05, 0, T.z, -Math.PI / 2);
  b.box(3.7, 0.05, 1.2, CYAN, 0, 0.1, 0, {}, 1.2);
  b.soft(4.3, 0.42, 1.7, 0.18, SHELL, 0, 0.46, 0);
  b.soft(4.3, 1.05, 0.4, 0.18, SHELL, 0, 0.92, -0.7, { rx: -0.1 });
  b.box(3.6, 0.04, 0.02, ORANGE, 0, 1.02, -0.93, { rx: -0.1 }, 1.2);
  for (const s of [-1, 1]) {
    b.soft(0.36, 0.62, 1.7, 0.16, SHELL, s * 2.02, 0.7, 0);
    b.box(0.02, 0.04, 1.2, CYAN, s * 2.205, 0.7, 0, {}, 1.2);
    b.soft(1.76, 0.26, 1.2, 0.11, 0x3558d8, s * 0.89, 0.76, 0.12);
    b.soft(1.7, 0.66, 0.24, 0.11, 0x3558d8, s * 0.89, 1.15, -0.44, { rx: -0.14 });
    b.soft(0.66, 0.56, 0.22, 0.1, s < 0 ? ORANGE : SHELL, s * 1.35, 1.14, -0.2, { rx: -0.25 });
  }
  b.at(0, 0, 0);
  solid(HW - 1.05, T.z, 1.8, 4.4);

  // ---------- cửa sang phòng game, xoay chéo về phía máy quay ----------
  const E = SPOT.door;
  const exit = door(ticks, still);
  put(exit.root, E.x, 0, E.z, E.ry);
  hot.push({ mesh: exit.hit, station: 'door' });
  solids.push(box(HOME_X + E.x, E.z, 2.7, 0.7, E.ry));

  // ---------- cây trong ống nuôi, bục dịch chuyển giữa phòng ----------
  garden(group, b, 10.3, 2.4);
  solids.push(round(HOME_X + 10.3, 2.4, 0.7));
  pad(group, b, 0.6, ticks, still);
  b.build(group);

  // ---------- đèn ----------
  for (const [x, y, z, c, k] of [
    [0, 4.9, 0.6, 0xe6eeff, 60],
    [-9, 4.2, -5.6, 0xffc9a0, 24],
    [7.8, 4.6, -4.2, 0xdce8ff, 40],
    [-9, 3.6, 1.4, 0x59d4ff, 26],
  ] as const) {
    const p = new THREE.PointLight(c, k, 22, 1.7);
    p.position.set(x, y, z);
    group.add(p);
  }
  group.add(pool(CYAN, 2.2, E.x + 1, E.z + 0.7, 0.35), pool(0x3a7bff, 2.6, 8.4, T.z, 0.3));

  return {
    group,
    solids,
    bounds: { x0: HOME_X - HW + 0.4, x1: HOME_X + HW - 0.4, z0: Z0, z1: FRONT - 0.3 },
    tick: (t: number, dt: number) => ticks.forEach((f) => f(t, dt)),
    desk,
    guests,
    door: exit,
    hot,
    setReflect: (on: boolean) => void (wet.visible = on),
    wet,
  } satisfies Area & Record<string, unknown>;
}
