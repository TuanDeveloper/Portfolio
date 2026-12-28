/**
 * Dựng hình các bản đồ theo khach/src/san.js: sửa vật cản ở đó, hình ở đây tự đổi theo.
 * Bản đồ nào cũng giữ một dấu hiệu chung: vật cản vỏ nhạt viền cam là vật thấp, nhảy lên và bắn qua được.
 */
import * as THREE from 'three';
import { LOW, MAPS } from '../../../khach/src/san.js';
import { Baker, canvasTexture, pool, rng, sign } from '../nha/kit';
import { nightView } from '../nha/paint';
import { beam, CYAN, deck, hexWall, INK, ORANGE, STEEL } from '../nha/scifi';

export type San = (typeof MAPS)[number];
type Block = San['blocks'][number];

interface Mood {
  fog: number;
  /** Màu nhân lên thành phố phía xa, dịu bớt để không lấn đối thủ. */
  city: number;
  /** Ánh trời, ánh hắt từ sàn, và đèn chính. */
  light: [number, number, number];
  /** Tường cao bao nhiêu (m). */
  wall: number;
  /** Viền sáng của hai cặp tường và màu tên trên tường. */
  trim: [number, number];
  /** Vỏ vật cản thấp: sáng vừa phải, trắng hẳn thì loá mắt khi đứng sát. */
  pale: number;
  floor: (w: number, d: number) => THREE.Material;
  side: (w: number, h: number, seed: number) => THREE.Object3D;
  tall: (b: Baker, k: Block, i: number) => void;
  extra?: (b: Baker, map: San) => void;
}

const matte = (map: THREE.Texture, roughness = 0.8) =>
  new THREE.MeshStandardMaterial({ map, roughness, metalness: 0.08 });
const rgb = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Sàn bê tông chia ô; `paint` vẽ thêm vạch, đơn vị là mét, gốc ở giữa sân. */
const concrete =
  (light: [number, number, number], cell: number, paint: (g: CanvasRenderingContext2D) => void) =>
  (w: number, d: number) => {
    const k = 44;
    return matte(
      canvasTexture(w * k, d * k, (g, W, H) => {
        const r = rng(11);
        const [hue, sat, lum] = light;
        for (let y = 0; y < H; y += cell * k)
          for (let x = 0; x < W; x += cell * k) {
            g.fillStyle = `hsl(${hue} ${sat}% ${lum + r() * 4}%)`;
            g.fillRect(x, y, cell * k - 2, cell * k - 2);
          }
        for (let i = 0; i < 260; i++) {
          g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
          g.beginPath();
          g.ellipse(r() * W, r() * H, r() * 40, r() * 18, r() * 3, 0, 7);
          g.fill();
        }
        g.translate(W / 2, H / 2);
        g.scale(k, k);
        paint(g);
      }),
    );
  };

/** Tường tôn gợn sóng của nhà kho. */
const tin = (w: number, h: number) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    matte(
      canvasTexture(w * 40, h * 40, (g, W, H) => {
        for (let x = 0; x < W; x += 16) {
          const s = g.createLinearGradient(x, 0, x + 16, 0);
          s.addColorStop(0, '#4a3b45');
          s.addColorStop(0.5, '#6d5860');
          s.addColorStop(1, '#3a2f3a');
          g.fillStyle = s;
          g.fillRect(x, 0, 16, H);
        }
        g.fillStyle = 'rgba(20,14,26,.55)';
        for (let x = 0; x < W; x += 240) g.fillRect(x, 0, 14, H);
        g.fillRect(0, H * 0.45, W, 10);
      }),
      0.6,
    ),
  );

/** Tòa nhà nhìn từ sân thượng: lan can thấp, phía trên chỉ có màn chắn trong suốt. */
const rail = (w: number, h: number) => {
  const g = new THREE.Group();
  const low = new THREE.Mesh(
    new THREE.PlaneGeometry(w, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x5a5284, roughness: 0.7 }),
  );
  low.position.y = 0.6 - h / 2;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(w, h - 1.2), beam(0x8f7bff, 0.05));
  veil.position.y = 0.6;
  g.add(low, veil);
  return g;
};

/** Khối thép viền sáng của sân đêm. */
const steel = (b: Baker, { x, z, hw, hd, h }: Block) => {
  const [w, d] = [hw * 2, hd * 2];
  b.soft(w, h, d, 0.07, STEEL, x, h / 2, z);
  b.box(w + 0.02, 0.12, d + 0.02, INK, x, 0.1, z);
  for (const y of [h - 0.18, 0.3]) b.box(w + 0.03, 0.05, d + 0.03, CYAN, x, y, z, {}, 1.1);
  for (const s of [-1, 1]) {
    b.box(w * 0.72, h - 1, 0.03, 0x24306a, x, h / 2, z + s * (hd + 0.005));
    b.box(0.03, h - 1, d * 0.72, 0x24306a, x + s * (hw + 0.005), h / 2, z);
  }
};
/** Thùng công-ten-nơ sơn màu, gân dọc bốn mặt. */
const BOXES = [0xb5532e, 0x2c7f86, 0xa88632, 0x7b3a55];
const container = (b: Baker, { x, z, hw, hd, h }: Block, i: number) => {
  const color = BOXES[i % BOXES.length]!;
  const dark = new THREE.Color(color).multiplyScalar(0.62).getHex();
  b.box(hw * 2 - 0.1, h - 0.1, hd * 2 - 0.1, color, x, h / 2, z);
  for (const y of [0.09, h - 0.09]) b.box(hw * 2, 0.18, hd * 2, dark, x, y, z);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      b.box(0.16, h, 0.16, dark, x + s * (hw - 0.08), h / 2, z + t * (hd - 0.08));
    for (let q = 0.35 - hw; q < hw - 0.2; q += 0.32)
      b.box(0.13, h - 0.36, 0.05, dark, x + q, h / 2, z + s * (hd - 0.035));
    for (let q = 0.35 - hd; q < hd - 0.2; q += 0.32)
      b.box(0.05, h - 0.36, 0.13, dark, x + s * (hw - 0.035), h / 2, z + q);
  }
};
/** Cục thông gió, buồng thang trên mái: khe lá sách và nắp đậy. */
const vent = (b: Baker, { x, z, hw, hd, h }: Block) => {
  b.soft(hw * 2, h, hd * 2, 0.06, 0x6a6496, x, h / 2, z);
  b.box(hw * 2 + 0.02, 0.14, hd * 2 + 0.02, 0x2b2650, x, 0.07, z);
  b.box(hw * 2 + 0.03, 0.05, hd * 2 + 0.03, 0xb79bff, x, h - 0.16, z, {}, 1.1);
  for (const s of [-1, 1])
    for (let y = 0.55; y < h - 0.45; y += 0.22) {
      b.box(hw * 1.5, 0.09, 0.03, 0x37315f, x, y, z + s * (hd + 0.005));
      b.box(0.03, 0.09, hd * 1.5, 0x37315f, x + s * (hw + 0.005), y, z);
    }
};

/** Theo thứ tự MAPS. */
const MOODS: Mood[] = [
  {
    fog: 0x1a2150,
    city: 0xb0b0b0,
    light: [0xe2e8ff, 0x5a5480, 0xfff1e4],
    wall: 4.6,
    trim: [CYAN, ORANGE],
    pale: 0x8f9cc8,
    floor: deck,
    side: hexWall,
    tall: steel,
  },
  {
    fog: 0x3a2836,
    city: 0x8a7a88,
    light: [0xffead2, 0x6a4c4a, 0xffdcae],
    wall: 5.2,
    trim: [0xffb14a, 0xffb14a],
    pale: 0xb09a86,
    floor: concrete([18, 14, 24], 3, (g) => {
      g.strokeStyle = '#d29a35';
      g.lineWidth = 0.12;
      g.strokeRect(-8.6, -1.9, 17.2, 3.8);
      g.strokeRect(-14.2, -11.2, 28.4, 22.4);
      // ô sọc cảnh báo hai đầu lối giữa
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++) {
          g.beginPath();
          g.moveTo(s * 8.6, -1.9 + i * 0.42);
          g.lineTo(s * 9.2, -1.7 + i * 0.42);
          g.stroke();
        }
    }),
    side: tin,
    tall: container,
    extra(b, { size }) {
      // dàn mái và đèn treo
      for (let x = -size.x + 3; x < size.x; x += 6) {
        b.box(0.22, 0.3, size.z * 2, 0x2a2030, x, 7.6, 0);
        for (const z of [-size.z / 2, size.z / 2]) {
          b.box(0.05, 0.9, 0.05, 0x2a2030, x, 7, z);
          b.box(1.5, 0.1, 0.4, 0xffd9a0, x, 6.5, z, {}, 1.5);
        }
      }
    },
  },
  {
    fog: 0x5a3f70,
    city: 0xd8c8d8,
    light: [0xffe3ee, 0x6a5a94, 0xffc9a8],
    wall: 4,
    trim: [0xff8fb0, 0xb79bff],
    pale: 0xa79fca,
    floor: concrete([252, 18, 31], 2, (g) => {
      // bãi đáp trực thăng ở giữa mái
      g.strokeStyle = '#e8dff5';
      g.lineWidth = 0.16;
      g.beginPath();
      g.arc(0, 0, 5.6, 0, 7);
      g.stroke();
      g.strokeStyle = rgb(ORANGE);
      g.beginPath();
      g.arc(0, 0, 5.2, 0, 7);
      g.stroke();
      g.strokeStyle = '#8d82b8';
      for (const s of [-1, 1]) g.strokeRect(s * 16.5 - 4, -13.6, 8, 27.2);
    }),
    side: rail,
    tall: vent,
    extra(b, { size }) {
      // cột ăng-ten ngoài lan can để nhận ra bốn góc
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          b.box(0.14, 7, 0.14, 0x3a3460, x * (size.x + 0.7), 3.5, z * (size.z + 0.7));
          b.box(0.26, 0.26, 0.26, 0xff4d5e, x * (size.x + 0.7), 7.1, z * (size.z + 0.7), {}, 1.6);
        }
    },
  },
];

/** Vẽ một lần, bản đồ nào cũng dùng. */
let city: THREE.Texture | undefined;

export function buildArena(no: number, shadow: boolean) {
  const map = MAPS[no]!;
  const mood = MOODS[no]!;
  const group = new THREE.Group();
  const b = new Baker();
  const { size } = map;
  const w = size.x * 2;
  const d = size.z * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mood.floor(w, d));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = shadow;
  group.add(floor);

  // bốn bức tường, sau tường là thành phố đêm
  city ??= nightView();
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 1;
    const long = side ? d : w;
    const far = side ? size.x : size.z;
    const ry = (i * Math.PI) / 2;
    const at = (o: THREE.Object3D, y: number, out: number) => {
      o.rotation.y = ry + Math.PI;
      o.position.set(Math.sin(ry) * (far + out), y, Math.cos(ry) * (far + out));
      group.add(o);
      return o;
    };
    at(mood.side(long, mood.wall, 3 + i), mood.wall / 2, 0);
    at(
      new THREE.Mesh(
        new THREE.PlaneGeometry(108, 38),
        new THREE.MeshBasicMaterial({ map: city, color: mood.city, fog: false }),
      ),
      17,
      28,
    );
    const trim = mood.trim[side ? 1 : 0];
    const soft = new THREE.Color(trim).lerp(new THREE.Color(0xffffff), 0.45);
    at(sign('Nhà của Tuấn', 1.1, `#${soft.getHexString()}`, 0.95), 3, -0.06);
    b.at(Math.sin(ry) * far, 0, Math.cos(ry) * far, ry + Math.PI);
    b.box(long, 0.3, 0.1, INK, 0, 0.15, 0.05);
    b.box(long, 0.05, 0.04, trim, 0, 0.33, 0.1, {}, 1.1);
    if (mood.side !== rail) b.box(long + 0.4, 0.3, 0.5, STEEL, 0, mood.wall + 0.1, 0);
    else b.box(long + 0.2, 0.1, 0.2, 0x7d74ac, 0, 1.22, 0);
    b.box(long, 0.06, 0.05, trim, 0, mood.side === rail ? 1.12 : mood.wall, 0.27, {}, 1.2);
    b.at(0, 0, 0);
  }

  map.blocks.forEach((k, i) => {
    if (k.h > LOW) return mood.tall(b, k, i);
    const { x, z, h } = k;
    const [bw, bd] = [k.hw * 2, k.hd * 2];
    b.soft(bw, h, bd, 0.07, mood.pale, x, h / 2, z);
    b.box(bw + 0.02, 0.12, bd + 0.02, INK, x, 0.1, z);
    b.box(bw + 0.03, 0.05, bd + 0.03, ORANGE, x, h - 0.18, z, {}, 1.1);
  });
  mood.extra?.(b, map);
  b.build(group);
  const [c0, c1] = mood.trim;
  for (const [x, z, c] of [
    [-size.x * 0.72, 0, c0],
    [size.x * 0.72, 0, c1],
    [0, -size.z * 0.75, c0],
    [0, size.z * 0.75, c1],
  ] as const)
    group.add(pool(c, 4, x, z, 0.35));

  const [above, below, lamp] = mood.light;
  group.add(new THREE.HemisphereLight(above, below, 2.9));
  const moon = new THREE.DirectionalLight(lamp, 2.3);
  moon.position.set(-12, 26, 9);
  moon.castShadow = shadow;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, far: 75 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.04;
  group.add(moon);
  return {
    no,
    map,
    group,
    /** Đổi màu trời (trùng với đỉnh ảnh thành phố) và sương của cảnh cho hợp. */
    dress(scene: THREE.Scene) {
      scene.background = new THREE.Color(0x0b1238).multiply(new THREE.Color(mood.city));
      scene.fog = new THREE.Fog(mood.fog, 26, 75);
    },
    /** Trả bộ nhớ card đồ họa; ảnh thành phố giữ lại cho bản đồ sau. */
    free() {
      moon.shadow.map?.dispose();
      group.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        m.geometry.dispose();
        const one = m.material as THREE.MeshStandardMaterial;
        if (one.map && one.map !== city) one.map.dispose();
        one.emissiveMap?.dispose();
        one.dispose();
      });
    },
  };
}
export type Arena = ReturnType<typeof buildArena>;
