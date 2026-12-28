/** Hình bốn khẩu súng (theo thứ tự GUNS trong khach/src/san.js), dao, bom và hộp máu. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOMB, FLY, fly, PACKS, toss, aim } from '../../../khach/src/san.js';
import { pool } from '../nha/kit';

const WHITE = 0xe4e9f7;
const DARK = 0x1a2350;
const GREEN = 0x5ff0a8;
/** Màu vạch sáng để phân biệt súng từ xa. */
const GLOW = [0x4fe0ff, 0xffc14f, 0xff7a3d, 0xc58bff];
/** Đầu nòng cách vai bao xa. */
export const TIP = [0.95, 0.82, 0.92, 1.28];

const mat = (color: number, roughness = 0.4) =>
  new THREE.MeshStandardMaterial({ color, roughness });
const light = (color: number, k = 1.4) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

/** Dựng một món cầm tay: số thứ tự súng, hoặc -1 là dao. */
export function model(kind: number) {
  const g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  const box = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 2, 0.025);
  /** Ống nằm dọc theo hướng bắn. */
  const pipe = (r: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
    (put(new THREE.CylinderGeometry(r, r, d, 12), m, x, y, z).rotation.x = Math.PI / 2);
  const dark = mat(DARK);
  if (kind < 0) {
    put(box(0.05, 0.06, 0.18), dark, 0, 0, 0.52);
    put(box(0.13, 0.04, 0.04), mat(WHITE), 0, 0, 0.62);
    const blade = put(new THREE.ConeGeometry(0.055, 0.46, 4), light(GLOW[0]!, 1.1), 0, 0, 0.86);
    blade.rotation.x = Math.PI / 2;
    blade.scale.x = 0.35;
    return g;
  }
  const shell = mat(WHITE);
  const glow = light(GLOW[kind]!);
  put(box(0.07, 0.18, 0.09), dark, 0, -0.05, 0.42);
  if (kind === 0) {
    put(box(0.11, 0.15, 0.46), shell, 0, 0.07, 0.52);
    pipe(0.04, 0.2, dark, 0, 0.08, 0.82);
    put(box(0.118, 0.03, 0.3), glow, 0, 0.09, 0.52);
  } else if (kind === 1) {
    put(box(0.12, 0.17, 0.32), shell, 0, 0.07, 0.5);
    put(box(0.06, 0.26, 0.08), dark, 0, -0.1, 0.58);
    pipe(0.03, 0.16, dark, 0, 0.08, 0.73);
    put(box(0.128, 0.03, 0.2), glow, 0, 0.1, 0.5);
  } else if (kind === 2) {
    put(box(0.17, 0.17, 0.34), shell, 0, 0.06, 0.48);
    for (const x of [-0.05, 0.05]) pipe(0.046, 0.3, dark, x, 0.09, 0.77);
    put(box(0.18, 0.09, 0.14), dark, 0, 0, 0.7);
    put(box(0.178, 0.03, 0.22), glow, 0, 0.09, 0.48);
  } else {
    put(box(0.1, 0.13, 0.56), shell, 0, 0.06, 0.5);
    pipe(0.027, 0.5, dark, 0, 0.07, 1.02);
    pipe(0.05, 0.24, dark, 0, 0.19, 0.5);
    pipe(0.043, 0.01, glow, 0, 0.19, 0.375);
    put(box(0.108, 0.025, 0.34), glow, 0, 0.07, 0.52);
  }
  return g;
}
/** Trả bộ nhớ card đồ họa của một món không dùng nữa. */
export const scrap = (g: THREE.Object3D) =>
  g.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });

/** Bom đang bay: tự tính đường bay giống hệt máy chủ, nên chỉ cần biết ném từ đâu và lúc nào. */
export function buildBombs(scene: THREE.Scene) {
  const ball = new THREE.IcosahedronGeometry(BOMB.r, 2);
  const belt = new THREE.TorusGeometry(BOMB.r, 0.028, 8, 20);
  const dark = mat(DARK);
  const [calm, hot] = [light(0xff7a3d), light(0xffffff, 2)];
  const all = new Map<
    number,
    { m: THREE.Group; ring: THREE.Mesh; b: ReturnType<typeof toss>; at: number; n: number }
  >();
  const remove = (n: number) => {
    const o = all.get(n);
    if (o) scene.remove(o.m);
    all.delete(n);
  };
  return {
    add(n: number, p: number[], d: [number, number], at: number) {
      const m = new THREE.Group();
      const ring = new THREE.Mesh(belt, calm);
      m.add(new THREE.Mesh(ball, dark), ring);
      m.visible = false;
      scene.add(m);
      all.set(n, { m, ring, b: toss(p, aim(...d)), at, n: 0 });
    },
    remove,
    clear: () => [...all.keys()].forEach(remove),
    tick(now: number) {
      for (const o of all.values()) {
        const age = Math.min(BOMB.fuse, now - o.at) / 1000;
        for (; o.n < Math.round(age / FLY); o.n++) fly(o.b);
        o.m.visible = true;
        o.m.position.set(o.b.p[0]!, o.b.p[1]!, o.b.p[2]!);
        const roll = Math.hypot(o.b.v[0]!, o.b.v[2]!);
        o.m.rotation.x += roll * 0.03;
        // nháy nhanh dần tới lúc nổ
        o.ring.material = Math.sin(age * age * 16) > 0.3 ? hot : calm;
      }
    },
  };
}

/** Đường ngắm bom: chuỗi chấm theo đường bay, và vòng tròn trên sàn đúng bằng tầm nổ. */
export function buildGuide(scene: THREE.Scene) {
  /** Cách mấy bước bay thì đặt một chấm. */
  const GAP = 4;
  const steps = Math.round(BOMB.fuse / 1000 / FLY);
  const flat = (color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false });
  const dots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    flat(0xffd08a, 0.95),
    Math.floor(steps / GAP),
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(BOMB.wide - 0.1, BOMB.wide, 64).rotateX(-Math.PI / 2),
    flat(0xff7a3d, 0.9),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(BOMB.wide, 64).rotateX(-Math.PI / 2),
    flat(0xff7a3d, 0.16),
  );
  const heart = new THREE.Mesh(new THREE.SphereGeometry(BOMB.r, 16, 12), flat(0xff7a3d, 1));
  const group = new THREE.Group();
  group.add(dots, ring, disc, heart);
  group.visible = false;
  dots.frustumCulled = false;
  scene.add(group);
  const spot = new THREE.Matrix4();
  return {
    hide: () => (group.visible = false),
    /** Vẽ đường bay nếu ném ngay lúc này; trả về chỗ bom sẽ nổ. */
    show(eye: number[], d: [number, number]) {
      const b = toss(eye, aim(...d));
      for (let i = 1; i <= steps; i++) {
        fly(b);
        if (i % GAP) continue;
        // mấy chấm đầu nằm sát mặt nhân vật thì thu nhỏ cho khỏi vướng
        const k = Math.min(1, i / 16);
        spot.makeScale(k, k, k).setPosition(b.p[0]!, b.p[1]!, b.p[2]!);
        dots.setMatrixAt(i / GAP - 1, spot);
      }
      dots.instanceMatrix.needsUpdate = true;
      heart.position.set(b.p[0]!, b.p[1]!, b.p[2]!);
      ring.position.set(b.p[0]!, 0.05, b.p[2]!);
      disc.position.set(b.p[0]!, 0.04, b.p[2]!);
      group.visible = true;
      return b.p;
    },
  };
}

/** Hộp hồi máu ở các chỗ cố định. */
export function buildPacks(scene: THREE.Scene, still: boolean) {
  const shell = new RoundedBoxGeometry(0.52, 0.42, 0.52, 3, 0.07);
  const bar = new THREE.BoxGeometry(0.3, 0.1, 0.54);
  const post = new THREE.BoxGeometry(0.1, 0.3, 0.54);
  const white = mat(0xc9d2ea);
  const green = light(0x12b866, 1);
  const spots = PACKS.map(([x, z]) => {
    const m = new THREE.Group();
    m.add(new THREE.Mesh(shell, white));
    for (const ry of [0, Math.PI / 2])
      for (const geo of [bar, post]) {
        const o = new THREE.Mesh(geo, green);
        o.rotation.y = ry;
        m.add(o);
      }
    m.position.set(x!, 0.7, z!);
    const ring = pool(GREEN, 1.3, x!, z!, 0.5);
    ring.position.y += 0.01;
    scene.add(m, ring);
    return { m, ring };
  });
  let back = PACKS.map(() => 0);
  return {
    set: (list: number[]) => (back = [...list]),
    take: (i: number, at: number) => (back[i] = at),
    /** `now` là giờ máy chủ; chưa vào trận thì coi như hộp nào cũng có. */
    tick(now: number) {
      spots.forEach(({ m, ring }, i) => {
        m.visible = ring.visible = now >= back[i]!;
        if (still) return;
        m.rotation.y = now / 900;
        m.position.y = 0.7 + Math.sin(now / 450 + i) * 0.07;
      });
    },
  };
}
