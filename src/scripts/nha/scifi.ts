/** Đồ khoa học viễn tưởng trong phòng: mặt sàn, tường lục giác, hình chiếu ba chiều, khoang ngủ, lõi năng lượng. */
import * as THREE from 'three';
import { canvasTexture, rng } from './kit';
import type { Baker } from './kit';

export const CYAN = 0x4fe0ff;
export const ORANGE = 0xff7a3d;
/** Vỏ trắng của đồ đạc. */
export const SHELL = 0xeef2fb;
export const STEEL = 0x34427c;
export const INK = 0x10142b;
type Tick = (t: number, dt: number) => void;
type Color = [number, number, number];

/** Sàn kim loại tối, có mạch sáng chạy trong khe. */
export function deck(w: number, d: number) {
  const k = 56;
  const cell = 1.6 * k;
  const map = canvasTexture(w * k, d * k, (g, W, H) => {
    const r = rng(5);
    for (let y = 0; y < H; y += cell)
      for (let x = 0; x < W; x += cell) {
        g.fillStyle = `hsl(229 46% ${15 + r() * 5}%)`;
        g.fillRect(x, y, cell, cell);
        g.strokeStyle = 'rgba(150,175,255,.16)';
        g.lineWidth = 1.5;
        g.strokeRect(x + 4, y + 4, cell - 8, cell - 8);
      }
    g.strokeStyle = '#070a1a';
    g.lineWidth = 4;
    for (let y = 0; y <= H; y += cell) g.strokeRect(-9, y, W + 18, cell);
    for (let x = 0; x <= W; x += cell) g.strokeRect(x, -9, cell, H + 18);
  });
  const glow = canvasTexture(w * k, d * k, (g, W, H) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const r = rng(21);
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let x = Math.round((r() * W) / cell) * cell;
      let y = Math.round((r() * H) / cell) * cell;
      const c = i % 4 ? '#2fc4ee' : '#ff7a3d';
      g.strokeStyle = g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x, y);
      for (let n = 0; n < 3; n++) {
        if ((n + i) % 2) x += (r() > 0.5 ? 1 : -1) * cell;
        else y += (r() > 0.5 ? 1 : -1) * cell;
        g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
  });
  return new THREE.MeshStandardMaterial({
    map,
    emissiveMap: glow,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.4,
    metalness: 0.25,
  });
}

/** Tường ốp tấm lục giác, vài tấm viền sáng. */
export function hexWall(w: number, h: number, seed: number) {
  const k = 72;
  const S = 0.62 * k;
  const step = S * Math.sqrt(3);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(w * k, h * k, (g, W, H) => {
        const r = rng(seed);
        g.fillStyle = '#0c1129';
        g.fillRect(0, 0, W, H);
        for (let row = 0; row * S * 1.5 < H + S; row++)
          for (let x = row % 2 ? step / 2 : 0; x < W + step; x += step) {
            const y = row * S * 1.5;
            g.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
              g.lineTo(x + Math.cos(a) * S * 0.95, y + Math.sin(a) * S * 0.95);
            }
            g.closePath();
            g.fillStyle = `hsl(${226 + r() * 10} 36% ${17 + r() * 7}%)`;
            g.fill();
            const q = r();
            g.lineWidth = q > 0.93 ? 4 : 1.5;
            g.strokeStyle = q > 0.98 ? '#ff8a50' : q > 0.93 ? '#5fe3ff' : 'rgba(160,185,255,.22)';
            g.stroke();
          }
      }),
      roughness: 0.55,
      metalness: 0.2,
    }),
  );
  m.receiveShadow = true;
  return m;
}

/** Vật liệu ánh sáng chiếu, nhìn xuyên được. */
export const beam = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });
const wire = (geo: THREE.BufferGeometry, color: number, opacity: number) =>
  new THREE.LineSegments(
    new THREE.WireframeGeometry(geo),
    new THREE.LineBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

/** Hành tinh ba chiều lơ lửng trên bàn chiếu, bán kính `r`. */
export function planet(r: number, ticks: Tick[], still: boolean) {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  ball.add(
    wire(new THREE.IcosahedronGeometry(r, 3), CYAN, 0.6),
    new THREE.Mesh(new THREE.SphereGeometry(r * 0.96, 28, 20), beam(0x2468ff, 0.3)),
  );
  const ring = new THREE.Group();
  ring.rotation.set(1.25, 0.25, 0);
  ring.add(
    new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 1.6, 64), beam(ORANGE, 0.55)),
    new THREE.Mesh(new THREE.RingGeometry(r * 1.68, r * 1.71, 64), beam(CYAN, 0.8)),
  );
  const moon = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 14, 10), beam(0xffffff, 0.95));
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.5, r * 0.4, r * 1.5, 40, 1, true),
    beam(CYAN, 0.08),
  );
  cone.position.y = -r * 1.1;
  g.add(ball, ring, moon, cone);
  const place = (t: number) => {
    ball.rotation.y = t * 0.35;
    moon.position.set(
      Math.cos(t * 0.8) * r * 1.9,
      Math.sin(t * 0.8) * r * 0.5,
      Math.sin(t * 0.8) * r * 1.9,
    );
  };
  place(0.6);
  if (!still) ticks.push(place);
  return g;
}

/** Bục dịch chuyển giữa phòng, chỗ khách đứng khi mới vào. */
export function pad(group: THREE.Group, b: Baker, z: number, ticks: Tick[], still: boolean) {
  b.add(new THREE.CylinderGeometry(2, 2.08, 0.05, 64), 0x26316a, 0, 0.03, z);
  b.add(new THREE.CylinderGeometry(1.45, 1.45, 0.056, 64), INK, 0, 0.032, z);
  b.add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 6), 0x2c3a7c, 0, 0.034, z);
  const flat = (geo: THREE.BufferGeometry, color: number, o: number) => {
    const m = new THREE.Mesh(geo, beam(color, o));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.075, z);
    group.add(m);
    return m;
  };
  flat(new THREE.RingGeometry(1.92, 1.98, 80), CYAN, 1);
  flat(new THREE.RingGeometry(0.8, 0.85, 6), ORANGE, 0.95);
  const spin = [0, 1, 2].map((i) =>
    flat(
      new THREE.RingGeometry(1.5, 1.64, 40, 1, (i * Math.PI * 2) / 3, 1.3),
      i ? CYAN : ORANGE,
      0.75,
    ),
  );
  const inner = [0, 1, 2, 3].map((i) =>
    flat(new THREE.RingGeometry(1.08, 1.13, 30, 1, (i * Math.PI) / 2, 0.9), CYAN, 0.7),
  );
  if (!still)
    ticks.push((_, dt) => {
      for (const m of spin) m.rotation.z += dt * 0.35;
      for (const m of inner) m.rotation.z -= dt * 0.6;
    });
}

/** Khoang ngủ: vỏ trắng cong ôm đầu giường, đệm nổi trên quầng sáng. Gốc là tâm giường. */
export function pod(b: Baker) {
  const arc = new THREE.Shape();
  arc.absarc(0, 0, 1.6, Math.PI, Math.PI * 0.42, true);
  arc.absarc(0, 0, 1.42, Math.PI * 0.42, Math.PI, false);
  const hood = new THREE.ExtrudeGeometry(arc, {
    depth: 4.5,
    curveSegments: 28,
    bevelEnabled: false,
  });
  b.add(hood, SHELL, 2.25, 1.05, -0.8, { ry: -Math.PI / 2 });
  // sườn khoang và đèn chạy theo mép cong
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI * 0.56;
      b.box(
        0.05,
        0.19,
        0.05,
        CYAN,
        s * 2.27,
        1.05 + Math.sin(a) * 1.61,
        -0.8 + Math.cos(a) * 1.61,
        { rx: -(a - Math.PI) },
        1.05,
      );
    }
    b.soft(0.34, 0.66, 4.9, 0.14, SHELL, s * 2.1, 0.66, 0.05);
    b.box(0.03, 0.05, 4.3, s < 0 ? ORANGE : CYAN, s * 2.275, 0.68, 0.05, {}, 1.15);
  }
  b.box(4.1, 1.5, 0.08, 0x2b3a7c, 0, 1.75, -2.2);
  for (const y of [1.55, 2, 2.4]) b.box(3.6, 0.025, 0.03, CYAN, 0, y, -2.14, {}, 1);
  b.soft(4.4, 0.6, 0.36, 0.14, SHELL, 0, 0.62, 2.4);
  b.box(1.6, 0.05, 0.03, CYAN, 0, 0.66, 2.585, {}, 1.2);
  b.soft(3.5, 0.3, 4.3, 0.1, INK, 0, 0.18, 0);
  b.box(3.8, 0.04, 4.5, CYAN, 0, 0.07, 0, {}, 1.2);
  b.soft(3.9, 0.5, 4.5, 0.18, 0xf7f9ff, 0, 0.78, 0);
  b.soft(3.86, 0.34, 2.9, 0.15, 0x3558d8, 0, 0.95, 0.75);
  b.soft(3.88, 0.2, 0.55, 0.09, SHELL, 0, 1.08, -0.72);
  b.soft(3.9, 0.2, 0.9, 0.09, ORANGE, 0, 1.1, 1.55);
  for (const s of [-1, 1]) {
    b.soft(1.5, 0.36, 0.85, 0.17, 0xffffff, s * 0.9, 1.18, -1.5, { rx: 0.3 });
    b.soft(0.95, 0.32, 0.6, 0.15, s < 0 ? ORANGE : 0x3558d8, s * 0.72, 1.3, -1.08, { rx: 0.5 });
  }
}

/** Mèo máy cuộn mình ngủ. */
export function robocat(b: Baker) {
  b.add(new THREE.SphereGeometry(0.4, 22, 16), SHELL, 0, 0.17, 0, { s: [1.25, 0.62, 0.95] });
  b.add(
    new THREE.TorusGeometry(0.34, 0.022, 8, 36),
    CYAN,
    0,
    0.22,
    0,
    { rx: Math.PI / 2, s: [1.3, 0.98, 1] },
    1.1,
  );
  b.add(new THREE.SphereGeometry(0.24, 20, 14), SHELL, 0.46, 0.24, 0.16, { s: [1, 0.85, 1] });
  b.soft(0.3, 0.16, 0.08, 0.038, INK, 0.49, 0.23, 0.37, { ry: 0.12 });
  for (const s of [-1, 1]) {
    b.box(0.07, 0.016, 0.02, CYAN, 0.49 + s * 0.075, 0.23, 0.415, { ry: 0.12 }, 1.2);
    b.add(new THREE.ConeGeometry(0.08, 0.16, 4), ORANGE, 0.46 + s * 0.13, 0.48, 0.14);
  }
  b.add(new THREE.TorusGeometry(0.42, 0.05, 8, 22, 3), 0x8fa0d8, 0, 0.08, 0.06, {
    rx: Math.PI / 2,
  });
}

const glassTube = (r: number, h: number) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 36, 1, true), beam(0x8fd8ff, 0.13));
  return m;
};

/** Lõi năng lượng trong ống kính, thay cho đèn đứng. */
export function core(
  group: THREE.Group,
  b: Baker,
  x: number,
  z: number,
  ticks: Tick[],
  still: boolean,
) {
  for (const [y, h] of [
    [0.25, 0.5],
    [3.65, 0.4],
  ] as const) {
    b.add(
      new THREE.CylinderGeometry(y < 1 ? 0.52 : 0.6, y < 1 ? 0.64 : 0.5, h, 32),
      SHELL,
      x,
      y,
      z,
    );
    b.add(
      new THREE.TorusGeometry(0.54, 0.025, 8, 40),
      CYAN,
      x,
      y + (y < 1 ? 0.24 : -0.2),
      z,
      { rx: Math.PI / 2 },
      1.2,
    );
  }
  b.add(new THREE.CylinderGeometry(0.565, 0.6, 0.08, 32), ORANGE, x, 0.3, z);
  const tube = glassTube(0.46, 3);
  tube.position.set(x, 1.98, z);
  const heart = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 3, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.15, 1.3) }),
  );
  heart.position.copy(tube.position);
  group.add(tube, heart);
  const rings = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.022, 8, 40),
      beam(i % 2 ? ORANGE : CYAN, 0.95),
    );
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 0.8 + i * 0.78, z);
    group.add(m);
    return m;
  });
  if (!still)
    ticks.push((t) => {
      rings.forEach((m, i) => (m.position.y = 0.65 + ((t * 0.45 + i * 0.68) % 2.7)));
      heart.scale.x = heart.scale.z = 1 + Math.sin(t * 5) * 0.18;
    });
}

/** Cây trong ống nuôi có đèn. */
export function garden(group: THREE.Group, b: Baker, x: number, z: number) {
  b.add(new THREE.CylinderGeometry(0.6, 0.7, 0.45, 32), SHELL, x, 0.23, z);
  b.add(
    new THREE.TorusGeometry(0.61, 0.025, 8, 40),
    0x5dffb0,
    x,
    0.46,
    z,
    { rx: Math.PI / 2 },
    1.1,
  );
  b.add(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 28), 0x2a2238, x, 0.47, z);
  b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 32), SHELL, x, 2.85, z);
  b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 28), 0xd8ffe8, x, 2.76, z, {}, 1.2);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    b.add(
      new THREE.SphereGeometry(0.3, 9, 7),
      i % 2 ? 0x2fa878 : 0x58cf92,
      x + Math.sin(a) * 0.2,
      0.8 + i * 0.13,
      z + Math.cos(a) * 0.2,
      { ry: a, rx: 0.8, s: [0.42, 0.12, 1.15] },
    );
  }
  const tube = glassTube(0.57, 2.3);
  tube.position.set(x, 1.62, z);
  group.add(tube);
}

/** Lớp số liệu chiếu trên kính cửa sổ. */
export const hud = (w: number, h: number) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: canvasTexture(w * 160, h * 160, (g, W, H) => {
        const c = ([r, v, u]: Color, a: number) => `rgba(${r},${v},${u},${a})`;
        const blue: Color = [95, 227, 255];
        const warm: Color = [255, 138, 80];
        const cx = W * 0.79;
        const cy = H * 0.3;
        g.lineWidth = 3;
        [0.17, 0.13, 0.08].forEach((r, i) => {
          g.strokeStyle = c(i === 1 ? warm : blue, 0.85);
          g.beginPath();
          g.arc(cx, cy, H * r, i, i + 4.4);
          g.stroke();
        });
        g.strokeStyle = c(blue, 0.4);
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * H * 0.19, cy + Math.sin(a) * H * 0.19);
          g.lineTo(cx + Math.cos(a) * H * 0.205, cy + Math.sin(a) * H * 0.205);
          g.stroke();
        }
        g.strokeStyle = c(blue, 0.9);
        g.beginPath();
        for (let i = 0; i <= 40; i++)
          g.lineTo(
            W * (0.08 + i * 0.0065),
            H * (0.27 - Math.sin(i * 0.55) * 0.045 - Math.sin(i * 0.21) * 0.05),
          );
        g.stroke();
        for (let i = 0; i < 14; i++) {
          const v = 0.03 + Math.abs(Math.sin(i * 1.3)) * 0.07;
          g.fillStyle = c(i % 5 ? blue : warm, 0.65);
          g.fillRect(W * (0.08 + i * 0.019), H * (0.46 - v), W * 0.011, H * v);
        }
      }),
    }),
  );
