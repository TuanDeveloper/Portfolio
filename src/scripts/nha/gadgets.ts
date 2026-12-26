/** Kệ đồ công nghệ: mỗi ngăn là một nhóm kỹ năng, ngăn giữa để ba chiếc cúp. */
import * as THREE from 'three';
import { SKILLS, WINS } from '@/data/home';
import { Baker, canvasTexture, sign } from './kit';
import { trueColor } from './paint';

const GOLD = 0xe0ad5c;
const FRAME = 0x212c60;
const INK = 0x17151f;
const STEEL = 0xc4c9d6;
const WHITE = 0xf1f1f5;
const ORANGE = 0xff6a3d;
const BLUE = 0x4d8dff;
const MINT = 0x43e0a5;
const ROW = 0.98;
/** Bề rộng kệ. */
export const SHELF_W = 3.5;

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
const card = (
  g: CanvasRenderingContext2D,
  c: string,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(w, h) * 0.18);
  g.fill();
};
/** Màn hình ứng dụng điện thoại. */
const app =
  (top: string, tint: string): Draw =>
  (g, w, h) => {
    g.fillStyle = '#10142c';
    g.fillRect(0, 0, w, h);
    card(g, top, w * 0.08, h * 0.08, w * 0.84, h * 0.3);
    for (let i = 0; i < 4; i++)
      card(
        g,
        i % 3 ? '#26305c' : tint,
        w * (i % 2 ? 0.52 : 0.08),
        h * (i > 1 ? 0.67 : 0.43),
        w * 0.4,
        h * 0.2,
      );
    card(g, '#ffffff', w * 0.34, h * 0.92, w * 0.32, h * 0.02);
  };
/** Trình soạn mã. */
const code: Draw = (g, w, h) => {
  g.fillStyle = '#10142c';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b2247';
  g.fillRect(0, 0, w * 0.2, h);
  const tint = ['#ff7a52', '#6fb7ff', '#43e0a5', '#ffd166', '#c6ccf0'];
  for (let i = 0; i < 9; i++) {
    let x = w * (0.25 + (i % 4 === 0 ? 0 : i % 3 === 0 ? 0.1 : 0.05));
    for (let n = 0; n < 2 + (i % 3); n++) {
      const len = w * (0.07 + ((i * 7 + n * 5) % 6) * 0.022);
      card(g, tint[(i + n * 2) % 5]!, x, h * (0.09 + i * 0.097), len, h * 0.045);
      x += len + w * 0.02;
    }
  }
};
/** Trang web trong trình duyệt. */
const web: Draw = (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#3a4fd8');
  bg.addColorStop(1, '#ff7a52');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#eef0fb';
  g.fillRect(0, 0, w, h * 0.1);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) =>
    card(g, c, w * (0.02 + i * 0.03), h * 0.03, w * 0.02, h * 0.04),
  );
  card(g, '#ffffff', w * 0.08, h * 0.24, w * 0.4, h * 0.1);
  card(g, 'rgba(255,255,255,.65)', w * 0.08, h * 0.38, w * 0.3, h * 0.05);
  for (let i = 0; i < 3; i++)
    card(g, 'rgba(255,255,255,.9)', w * (0.08 + i * 0.29), h * 0.58, w * 0.26, h * 0.3);
};

/** Dựng kệ sát tường sau tại hoành độ `K`. */
export function buildShelf(
  group: THREE.Group,
  K: number,
  wall: number,
  ticks: ((t: number, dt: number) => void)[],
  still: boolean,
) {
  const b = new Baker();
  const half = SHELF_W / 2;
  const Z = wall + 0.5;
  const show = (draw: Draw, w: number, h: number, x: number, y: number, z: number, rx = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      trueColor(canvasTexture(Math.round(w * 640), Math.round(h * 640), draw)),
    );
    m.position.set(K + x, y, Z + z);
    m.rotation.x = rx;
    group.add(m);
  };
  const cyl = (r0: number, r1: number, h: number, n = 24) =>
    new THREE.CylinderGeometry(r0, r1, h, n);
  const FACE = { rx: Math.PI / 2 };

  // ---------- khung kệ ----------
  b.box(SHELF_W, 6, 0.1, 0x18204a, K, 3.02, wall + 0.08);
  for (const s of [-1, 1]) b.box(0.12, 6.05, 0.85, FRAME, K + s * (half + 0.03), 3.02, wall + 0.45);
  for (let i = 0; i <= 6; i++) b.box(SHELF_W, 0.2, 0.86, FRAME, K, 0.12 + i * ROW, wall + 0.45);
  for (const s of [-1, 1])
    b.box(0.04, 5.9, 0.03, 0x4fe0ff, K + s * (half + 0.03), 3.02, wall + 0.89, {}, 1.2);
  const floorOf = (i: number) => 0.22 + i * ROW;
  const label = (text: string, i: number) => {
    const m = sign(text, 0.2, '#d8f4ff', 0.95);
    m.position.set(
      K - half + 0.1 + (m.geometry.parameters.width as number) / 2,
      0.12 + i * ROW,
      wall + 0.92,
    );
    group.add(m);
  };
  for (let i = 0; i < 6; i++)
    b.box(SHELF_W - 0.16, 0.025, 0.03, 0x7fe4ff, K, floorOf(i) + ROW - 0.23, wall + 0.2, {}, 1.5);
  // ngăn trên cùng là nhóm kỹ năng đầu tiên
  [5, 4, 2, 1, 0].forEach((row, i) => SKILLS[i] && label(SKILLS[i][0], row));

  // ---------- ngăn giữa: ba chiếc cúp ----------
  label('Thành tựu', 3);
  WINS.forEach((w, n) => {
    const x = K + (n - 1) * 1.1;
    const y = floorOf(3);
    b.add(cyl(0.13, 0.16, 0.08, 18), INK, x, y + 0.04, Z);
    b.add(cyl(0.03, 0.06, 0.13, 10), GOLD, x, y + 0.14, Z);
    b.add(cyl(0.16, 0.06, 0.22, 20), GOLD, x, y + 0.31, Z);
    for (const s of [-1, 1])
      b.add(new THREE.TorusGeometry(0.075, 0.016, 6, 16), GOLD, x + s * 0.17, y + 0.33, Z);
    const m = sign(w.n, 0.27, '#ffc56b', 1.2);
    m.position.set(x, y + 0.59, wall + 0.7);
    group.add(m);
  });

  // ---------- AI: card đồ họa, robot nhỏ, loa thông minh, micro ----------
  let y = floorOf(5);
  b.at(K - 0.92, y, Z);
  b.soft(1.25, 0.5, 0.2, 0.05, 0x2a2b36, 0, 0.29, 0);
  b.box(1.2, 0.03, 0.21, ORANGE, 0, 0.51, 0.005, {}, 1.1);
  b.box(0.7, 0.05, 0.14, GOLD, -0.1, 0.025, 0);
  const fans: THREE.Object3D[] = [];
  for (const x of [-0.39, 0, 0.39]) {
    b.add(cyl(0.175, 0.175, 0.02, 28), INK, x, 0.28, 0.1, FACE);
    b.add(new THREE.TorusGeometry(0.175, 0.012, 8, 32), BLUE, x, 0.28, 0.112, {}, 1.2);
    const f = new THREE.Group();
    const fb = new Baker();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      fb.box(0.045, 0.11, 0.008, 0x7d8296, Math.sin(a) * 0.095, Math.cos(a) * 0.095, 0, {
        rz: -a + 0.4,
      });
    }
    fb.add(cyl(0.045, 0.045, 0.02, 18), STEEL, 0, 0, 0.004, FACE);
    fb.build(f);
    f.position.set(K - 0.92 + x, y + 0.28, Z + 0.118);
    group.add(f);
    fans.push(f);
  }
  if (!still) ticks.push((_, dt) => fans.forEach((f) => (f.rotation.z -= dt * 5)));
  // robot để bàn
  b.at(K + 0.22, y, Z);
  b.soft(0.3, 0.24, 0.24, 0.07, WHITE, 0, 0.14, 0);
  b.soft(0.42, 0.32, 0.3, 0.1, WHITE, 0, 0.42, 0);
  b.soft(0.33, 0.2, 0.05, 0.024, INK, 0, 0.42, 0.14);
  for (const s of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.032, 12, 10), 0x7fd4ff, s * 0.075, 0.43, 0.165, {}, 1.3);
    b.add(new THREE.SphereGeometry(0.055, 12, 10), ORANGE, s * 0.2, 0.15, 0.02);
  }
  b.box(0.014, 0.08, 0.014, STEEL, 0, 0.61, 0);
  b.add(new THREE.SphereGeometry(0.026, 10, 8), ORANGE, 0, 0.66, 0, {}, 1.3);
  // loa thông minh
  b.at(K + 0.82, y, Z);
  b.add(cyl(0.16, 0.18, 0.44, 32), 0x6f7690, 0, 0.23, 0);
  b.add(cyl(0.15, 0.16, 0.02, 32), INK, 0, 0.455, 0);
  b.add(new THREE.TorusGeometry(0.135, 0.014, 8, 32), 0x7fd4ff, 0, 0.468, 0, FACE, 1.4);
  // micro thu giọng
  b.at(K + 1.33, y, Z);
  b.add(cyl(0.14, 0.15, 0.03, 24), INK, 0, 0.015, 0);
  b.add(cyl(0.015, 0.015, 0.22, 10), STEEL, 0, 0.13, 0);
  b.add(new THREE.CapsuleGeometry(0.085, 0.2, 8, 20), STEEL, 0, 0.42, 0);
  b.add(cyl(0.089, 0.089, 0.035, 24), ORANGE, 0, 0.37, 0);

  // ---------- di động, desktop: ba điện thoại, máy tính bảng, laptop ----------
  y = floorOf(4);
  const slab = (x: number, w: number, h: number, c: number, draw: Draw) => {
    b.at(K, y, Z);
    b.soft(w, 0.05, 0.24, 0.02, 0x8a90a6, x, 0.025, 0.02);
    b.soft(w, h, 0.03, 0.014, c, x, h / 2 + 0.05, -0.02, { rx: -0.14 });
    show(draw, w * 0.9, h * 0.94, x, y + h / 2 + 0.0525, -0.0035, -0.14);
  };
  slab(-1.42, 0.27, 0.54, WHITE, app('#ff7a52', '#43e0a5'));
  slab(-1.05, 0.27, 0.54, INK, app('#4d8dff', '#ffd166'));
  slab(-0.68, 0.27, 0.54, ORANGE, app('#43e0a5', '#6b7bff'));
  slab(-0.12, 0.62, 0.48, STEEL, web);
  b.at(K + 0.92, y, Z);
  b.soft(1.12, 0.035, 0.52, 0.015, STEEL, 0, 0.02, 0.06);
  b.box(0.94, 0.006, 0.24, INK, 0, 0.04, 0);
  b.box(0.3, 0.006, 0.13, 0xaab0c0, 0, 0.04, 0.22);
  b.soft(1.12, 0.64, 0.03, 0.013, STEEL, 0, 0.345, -0.24, { rx: -0.16 });
  show(code, 1.05, 0.57, 0.92, y + 0.348, -0.222, -0.16);

  // ---------- giao diện web: màn hình, bàn phím cơ, chuột, bảng vẽ ----------
  y = floorOf(2);
  b.at(K - 0.85, y, Z);
  b.soft(0.4, 0.03, 0.26, 0.012, STEEL, 0, 0.015, -0.08);
  b.box(0.07, 0.2, 0.04, STEEL, 0, 0.12, -0.12);
  b.soft(1.18, 0.6, 0.045, 0.02, INK, 0, 0.42, -0.08);
  show(web, 1.12, 0.54, -0.85, y + 0.42, -0.055);
  // bàn phím dựng nghiêng cho thấy mặt phím
  const keys = [WHITE, 0xaeb6cf, ORANGE, BLUE];
  const T = 0.95;
  b.at(K + 0.52, y, Z);
  b.soft(1.18, 0.05, 0.46, 0.02, 0x2a2f4d, 0, 0.22, 0.04, { rx: T });
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 14; c++) {
      const u = (r - 2) * 0.083;
      const tint = c === 0 && r === 0 ? 2 : c === 13 && r === 2 ? 3 : c < 1 || c > 12 ? 1 : 0;
      b.box(
        0.068,
        0.035,
        0.068,
        keys[tint]!,
        (c - 6.5) * 0.08,
        0.22 - Math.sin(T) * u + Math.cos(T) * 0.036,
        0.04 + Math.cos(T) * u + Math.sin(T) * 0.036,
        { rx: T },
      );
    }
  b.at(K + 1.42, y, Z);
  b.add(new THREE.SphereGeometry(0.13, 22, 14), WHITE, 0, 0.06, 0.08, { s: [0.75, 0.6, 1.25] });
  b.box(0.018, 0.02, 0.06, ORANGE, 0, 0.135, 0.13, {}, 1.1);

  // ---------- máy chủ: cụm máy rack, ổ lưu trữ, bộ phát wifi ----------
  y = floorOf(1);
  b.at(K - 0.9, y, Z);
  for (const s of [-1, 1]) b.box(0.04, 0.7, 0.5, 0x8a90a6, s * 0.62, 0.35, 0);
  const lamps: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const q = 0.1 + i * 0.165;
    b.soft(1.18, 0.14, 0.5, 0.015, i % 2 ? 0x2a2b36 : 0x3d4157, 0, q, 0.01);
    for (let n = 0; n < 4; n++) b.box(0.17, 0.08, 0.012, INK, -0.44 + n * 0.19, q, 0.262);
    for (let n = 0; n < 4; n++) lamps.push([K - 0.9 + 0.33 + n * 0.065, y + q, Z + 0.266]);
  }
  const bulb = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.03, 0.03, 0.012),
    new THREE.MeshBasicMaterial(),
    lamps.length,
  );
  const lit = new THREE.Color();
  const paint = (t: number) => {
    lamps.forEach((_, i) => {
      const on = i % 4 === 0 || Math.sin(t * (2.3 + (i % 5) * 0.9) + i * 2.1) > -0.2;
      lit.set(i % 4 === 0 ? BLUE : MINT).multiplyScalar(on ? 1.3 : 0.18);
      bulb.setColorAt(i, lit);
    });
    bulb.instanceColor!.needsUpdate = true;
  };
  lamps.forEach(([x, q, z], i) => bulb.setMatrixAt(i, new THREE.Matrix4().setPosition(x!, q!, z!)));
  paint(0);
  group.add(bulb);
  if (!still) ticks.push((t) => paint(t));
  b.at(K + 0.3, y, Z);
  b.soft(0.6, 0.6, 0.44, 0.04, WHITE, 0, 0.31, 0);
  for (let i = 0; i < 4; i++) {
    b.box(0.115, 0.44, 0.015, 0x2a2b36, -0.2 + i * 0.133, 0.34, 0.222);
    b.box(0.05, 0.016, 0.012, MINT, -0.2 + i * 0.133, 0.075, 0.224, {}, 1.2);
  }
  b.at(K + 1.15, y, Z);
  b.soft(0.72, 0.13, 0.4, 0.04, INK, 0, 0.08, 0);
  for (const x of [-0.29, -0.1, 0.1, 0.29])
    b.soft(0.05, 0.5, 0.025, 0.012, 0x4a4f66, x, 0.36, -0.15, { rz: -x * 0.35 });
  for (let i = 0; i < 5; i++)
    b.box(0.03, 0.014, 0.012, BLUE, -0.12 + i * 0.06, 0.08, 0.203, {}, 1.3);

  // ---------- công cụ: máy bay không người lái, kính thực tế ảo, tay cầm, máy ảnh ----------
  y = floorOf(0);
  b.at(K - 1.05, y, Z);
  b.soft(0.36, 0.15, 0.3, 0.06, WHITE, 0, 0.26, 0);
  b.add(new THREE.SphereGeometry(0.06, 16, 12), INK, 0, 0.2, 0.17);
  b.add(new THREE.SphereGeometry(0.026, 12, 10), BLUE, 0, 0.2, 0.22, {}, 1.2);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      b.box(0.34, 0.035, 0.05, STEEL, s * 0.27, 0.3, q * 0.12, { ry: -s * q * 0.4 });
      b.add(cyl(0.035, 0.035, 0.08, 14), INK, s * 0.42, 0.33, q * 0.18);
      b.add(cyl(0.19, 0.19, 0.008, 28), 0x9fb0dd, s * 0.42, 0.385, q * 0.18);
      b.box(0.025, 0.2, 0.025, STEEL, s * 0.14, 0.1, q * 0.1, { rz: s * 0.2 });
    }
  // kính thực tế ảo
  b.at(K - 0.02, y, Z);
  b.soft(0.6, 0.32, 0.26, 0.11, WHITE, 0, 0.24, 0.06);
  b.soft(0.52, 0.24, 0.05, 0.024, INK, 0, 0.24, 0.18);
  for (const s of [-1, 1])
    b.add(new THREE.SphereGeometry(0.03, 12, 10), 0x7fd4ff, s * 0.17, 0.24, 0.2, {}, 1.1);
  b.add(new THREE.TorusGeometry(0.27, 0.03, 8, 28, Math.PI), 0x4a4f66, 0, 0.3, -0.06);
  // tay cầm chơi game trên giá
  b.at(K + 0.72, y, Z);
  b.soft(0.3, 0.12, 0.22, 0.03, INK, 0, 0.06, 0);
  b.soft(0.5, 0.2, 0.1, 0.05, ORANGE, 0, 0.29, 0.04, { rx: -0.25 });
  for (const s of [-1, 1]) {
    b.add(new THREE.CapsuleGeometry(0.065, 0.13, 6, 14), ORANGE, s * 0.21, 0.2, 0.06, {
      rz: s * 0.35,
    });
    b.add(cyl(0.04, 0.04, 0.05, 16), INK, s * 0.09, 0.25, 0.1, { rx: Math.PI / 2 - 0.25 });
    b.add(new THREE.SphereGeometry(0.022, 10, 8), WHITE, s * 0.17, 0.34, 0.085);
  }
  // máy ảnh
  b.at(K + 1.33, y, Z);
  b.soft(0.5, 0.34, 0.2, 0.04, 0x2a2b36, 0, 0.18, 0);
  b.soft(0.18, 0.1, 0.16, 0.03, 0x2a2b36, 0, 0.38, 0);
  b.box(0.505, 0.07, 0.205, STEEL, 0, 0.31, 0);
  b.add(cyl(0.13, 0.14, 0.18, 28), INK, 0, 0.17, 0.17, FACE);
  b.add(new THREE.TorusGeometry(0.115, 0.012, 8, 30), ORANGE, 0, 0.17, 0.262);
  b.add(cyl(0.095, 0.095, 0.01, 26), 0x4a63b8, 0, 0.17, 0.262, FACE);
  b.at(0, 0, 0);
  b.build(group);
}
