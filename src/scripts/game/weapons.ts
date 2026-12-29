/** Hình bốn khẩu súng (theo thứ tự GUNS trong khach/src/san.js), dao, bom và hộp máu. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { aim, BOMB, FLY, PAD, toss } from '../../../khach/src/san.js';
import { pool } from '../nha/kit';
import type { San } from './arena';
import type { Gift } from './net';

const WHITE = 0xe4e9f7;
const DARK = 0x1a2350;
const GREEN = 0x5ff0a8;
const VIOLET = 0xb06bff;
/** Màu vạch sáng để phân biệt súng từ xa. */
export const GLOW = [0x4fe0ff, 0xffc14f, 0xff7a3d, 0xc58bff];
/** Màu của từng vật phẩm mạnh, theo thứ tự POWERS trong khach/src/san.js. */
export const POWER_GLOW = [0xff4f8b, 0x5a9dff, 0xffe14f];
/** Đầu nòng cách vai bao xa. */
export const TIP = [0.95, 0.82, 0.92, 1.28];

const mat = (color: number, roughness = 0.4) =>
  new THREE.MeshStandardMaterial({ color, roughness });
const light = (color: number, k = 1.4) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

/** Dựng một món cầm tay: số thứ tự súng, hoặc -1 là dao. Băng đạn là khối tên `mag`, rời ra được khi nạp. */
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
  /** Băng đạn: vỏ tối, đáy sáng cùng màu súng. */
  const mag = (w: number, h: number, d: number, y: number, z: number) => {
    const m = new THREE.Group();
    m.name = 'mag';
    m.position.set(0, y, z);
    const foot = new THREE.Mesh(box(w * 1.15, 0.035, d * 1.15), glow);
    foot.position.y = -h / 2;
    m.add(new THREE.Mesh(box(w, h, d), dark), foot);
    g.add(m);
  };
  if (kind === 0) {
    put(box(0.11, 0.15, 0.46), shell, 0, 0.07, 0.52);
    mag(0.06, 0.18, 0.1, -0.07, 0.6);
    pipe(0.04, 0.2, dark, 0, 0.08, 0.82);
    put(box(0.118, 0.03, 0.3), glow, 0, 0.09, 0.52);
  } else if (kind === 1) {
    put(box(0.12, 0.17, 0.32), shell, 0, 0.07, 0.5);
    mag(0.06, 0.28, 0.08, -0.12, 0.58);
    pipe(0.03, 0.16, dark, 0, 0.08, 0.73);
    put(box(0.128, 0.03, 0.2), glow, 0, 0.1, 0.5);
  } else if (kind === 2) {
    put(box(0.17, 0.17, 0.34), shell, 0, 0.06, 0.48);
    for (const x of [-0.05, 0.05]) pipe(0.046, 0.3, dark, x, 0.09, 0.77);
    put(box(0.18, 0.09, 0.14), dark, 0, 0, 0.78);
    mag(0.13, 0.12, 0.15, -0.06, 0.58);
    put(box(0.178, 0.03, 0.22), glow, 0, 0.09, 0.48);
  } else {
    put(box(0.1, 0.13, 0.56), shell, 0, 0.06, 0.5);
    mag(0.055, 0.15, 0.13, -0.06, 0.6);
    pipe(0.027, 0.5, dark, 0, 0.07, 1.02);
    pipe(0.05, 0.24, dark, 0, 0.19, 0.5);
    pipe(0.043, 0.01, glow, 0, 0.19, 0.375);
    put(box(0.108, 0.025, 0.34), glow, 0, 0.07, 0.52);
  }
  return g;
}
/** Chụp hình nghiêng của từng khẩu súng vào các khung vẽ ở màn chọn (mỗi lượt đủ bốn khẩu theo thứ tự GUNS), nên hình luôn khớp với súng trong trận. */
export function portraits(list: Iterable<HTMLCanvasElement>) {
  const shots = [...list];
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x93a0e0, 4.2));
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-3, 4, -1);
  scene.add(key);
  shots.forEach((c, i) => {
    const g = model(i % GLOW.length);
    scene.add(g);
    // nền thẻ cũng tối, nên phần thân tối được làm sáng hơn trong trận
    g.traverse((o) => {
      const m = o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial);
      if (m && m.color.getHex() === DARK) m.color.set(0x5367b8);
    });
    const box = new THREE.Box3().setFromObject(g);
    // súng ngắn thì phóng to, nhưng vẫn thấy khẩu nào dài hơn
    const size = box.getSize(new THREE.Vector3());
    const ratio = c.width / c.height;
    const wide = Math.max(size.z * 1.12, (size.y + 0.05) * 1.12 * ratio);
    const high = wide / ratio;
    const eye = new THREE.OrthographicCamera(-wide / 2, wide / 2, high / 2, -high / 2, 0.1, 9);
    const mid = box.getCenter(new THREE.Vector3());
    eye.position.set(-3, mid.y + 0.6, mid.z - 0.6);
    eye.lookAt(mid);
    renderer.setSize(c.width, c.height, false);
    renderer.render(scene, eye);
    c.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
    scene.remove(g);
    scrap(g);
  });
  renderer.dispose();
  renderer.forceContextLoss();
}
/** Trả bộ nhớ card đồ họa của một món không dùng nữa. */
export const scrap = (g: THREE.Object3D) =>
  g.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });

/** Bom đang bay: tự tính đường bay giống hệt máy chủ, nên chỉ cần biết ném từ đâu và lúc nào. */
export function buildBombs(scene: THREE.Scene, map: () => San) {
  const ball = new THREE.IcosahedronGeometry(BOMB.r, 2);
  const belt = new THREE.TorusGeometry(BOMB.r, 0.028, 8, 20);
  const dark = mat(DARK);
  const [calm, hot] = [light(0xff7a3d), light(0xffffff, 2)];
  const all = new Map<
    number,
    {
      m: THREE.Group;
      ring: THREE.Mesh;
      b: ReturnType<typeof toss>;
      at: number;
      n: number;
      end: number;
    }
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
      all.set(n, { m, ring, b: toss(p, aim(...d)), at, n: 0, end: map().lob(p, aim(...d)).n });
    },
    remove,
    clear: () => [...all.keys()].forEach(remove),
    tick(now: number) {
      for (const o of all.values()) {
        const age = Math.min(o.end * FLY, (now - o.at) / 1000);
        for (; o.n < Math.round(age / FLY); o.n++) map().fly(o.b);
        o.m.visible = true;
        o.m.position.set(o.b.p[0]!, o.b.p[1]!, o.b.p[2]!);
        const roll = Math.hypot(o.b.v[0]!, o.b.v[2]!);
        o.m.rotation.x += roll * 0.03;
        // nháy nhanh dần tới lúc nổ
        o.ring.material = Math.sin(60 / (o.end * FLY - age + 0.35)) > 0.3 ? hot : calm;
      }
    },
  };
}

/** Đường ngắm bom: chuỗi chấm theo đường bay, và vòng tròn trên sàn đúng bằng tầm nổ. */
export function buildGuide(scene: THREE.Scene) {
  /** Cách mấy bước bay thì đặt một chấm. */
  const GAP = 4;
  const steps = Math.round(BOMB.most / 1000 / FLY);
  const flat = (color: number, opacity: number) =>
    // hiện xuyên tường: ném bổng sang bên kia vẫn thấy chỗ rơi
    new THREE.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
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
    show(eye: number[], d: [number, number], map: San) {
      const b = toss(eye, aim(...d));
      const { n } = map.lob(eye, aim(...d));
      dots.count = Math.floor(n / GAP);
      for (let i = 1; i <= n; i++) {
        map.fly(b);
        if (i % GAP) continue;
        // mấy chấm đầu nằm sát mặt nhân vật thì thu nhỏ cho khỏi vướng
        const k = Math.min(1, i / 16);
        spot.makeScale(k, k, k).setPosition(b.p[0]!, b.p[1]!, b.p[2]!);
        dots.setMatrixAt(i / GAP - 1, spot);
      }
      dots.instanceMatrix.needsUpdate = true;
      heart.position.set(b.p[0]!, b.p[1]!, b.p[2]!);
      ring.position.set(b.p[0]!, b.p[1]! - BOMB.r + 0.05, b.p[2]!);
      disc.position.set(b.p[0]!, b.p[1]! - BOMB.r + 0.04, b.p[2]!);
      group.visible = true;
      return b.p;
    },
  };
}

/** Bệ nhảy: mặt bệ tím, vòng sáng bay lên; mỗi bản đồ có số bệ bằng nhau, đổi bản đồ thì dời chỗ. */
export function buildPads(scene: THREE.Scene, still: boolean, list: number[][]) {
  const base = new THREE.CylinderGeometry(PAD.r, PAD.r + 0.08, 0.08, 32);
  const hoop = new THREE.TorusGeometry(PAD.r - 0.06, 0.035, 8, 40).rotateX(Math.PI / 2);
  // mũi tên chỉ lên, nằm trên mặt bệ và luôn quay vào giữa sân
  const arrow = new THREE.Shape();
  arrow.moveTo(0, 0.42);
  for (const [x, y] of [
    [0.4, 0],
    [0.4, -0.24],
    [0, 0.16],
    [-0.4, -0.24],
    [-0.4, 0],
  ])
    arrow.lineTo(x!, y!);
  const sign = new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2);
  const dark = mat(DARK);
  const glow = light(VIOLET, 1.5);
  const wave = () =>
    new THREE.MeshBasicMaterial({
      color: VIOLET,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  const spots = list.map(() => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(sign, glow);
    top.position.y = 0.09;
    const edge = new THREE.Mesh(hoop, glow);
    edge.position.y = 0.08;
    const halo = pool(VIOLET, 1.7, 0, 0, 0.55);
    halo.position.y = 0.06;
    const waves = [0, 1].map(() => new THREE.Mesh(hoop, wave()));
    const slab = new THREE.Mesh(base, dark);
    slab.position.y = 0.04;
    g.add(slab, top, edge, halo, ...waves);
    scene.add(g);
    return { g, waves, hit: 0 };
  });
  const place = (at: number[][]) =>
    at.forEach(([x, z], i) => {
      const { g } = spots[i]!;
      g.position.set(x!, 0, z!);
      g.rotation.y = Math.atan2(-x!, -z!) + Math.PI;
    });
  place(list);
  return {
    place,
    /** Có người vừa giẫm ở (x, z): vòng sáng vọt lên một nhịp. */
    fire(x: number, z: number) {
      for (const s of spots)
        if (Math.hypot(s.g.position.x - x, s.g.position.z - z) < PAD.r + 0.6) s.hit = 1;
    },
    tick(now: number, dt: number) {
      for (const s of spots) {
        s.hit = Math.max(0, s.hit - dt * 2.5);
        s.waves.forEach((w, i) => {
          const k = still ? 0.3 + i * 0.3 : (now / 1400 + i / 2) % 1;
          w.position.y = 0.1 + k * (0.9 + s.hit * 1.8);
          w.material.opacity = (1 - k) * (0.55 + s.hit * 0.45);
        });
      }
    },
  };
}

/** Hình của từng vật phẩm mạnh: tia sét, cái khiên, hai mũi tên. */
const SIGNS = [
  [
    [
      [0.1, 0.45],
      [-0.28, -0.06],
      [-0.02, -0.06],
      [-0.1, -0.45],
      [0.28, 0.08],
      [0.02, 0.08],
    ],
  ],
  [
    [
      [0, 0.42],
      [0.34, 0.28],
      [0.32, -0.08],
      [0, -0.44],
      [-0.32, -0.08],
      [-0.34, 0.28],
    ],
  ],
  [-0.16, 0.2].map((x) => [
    [x - 0.2, 0.34],
    [x + 0.02, 0.34],
    [x + 0.24, 0],
    [x + 0.02, -0.34],
    [x - 0.2, -0.34],
    [x + 0.02, 0],
  ]),
];
/** Vật phẩm mạnh giữa sân, có cột sáng để ở đâu cũng thấy. */
export function buildGift(scene: THREE.Scene, still: boolean) {
  const g = new THREE.Group();
  const signs = SIGNS.map((parts, i) => {
    const shapes = parts.map((p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
    const geo = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.12,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }).translate(0, 0, -0.06);
    const m = new THREE.Mesh(geo, light(POWER_GLOW[i]!, 1.2));
    m.scale.setScalar(1.4);
    g.add(m);
    return m;
  });
  const ray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.2, 9, 20, 1, true).translate(0, 6.3, 0),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const halo = pool(0xffffff, 1.5, 0, 0, 0.6);
  g.add(ray, halo);
  g.visible = false;
  scene.add(g);
  let next: Gift | null = null;
  return {
    /** Đặt cái kế tiếp ở `spot`; tới giờ thì tự hiện. */
    set(gift: Gift, spot: number[], now: number) {
      next = gift;
      g.position.set(spot[0]!, spot[1]!, spot[2]!);
      const color = POWER_GLOW[gift.kind]!;
      ray.material.color.set(color);
      (halo.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(0.6);
      signs.forEach((m, i) => (m.visible = i === gift.kind));
      g.visible = now >= gift.at;
    },
    /** `now` là giờ máy chủ. Trả về loại vừa xuất hiện, hoặc -1. */
    tick(now: number) {
      if (!next) return -1;
      const was = g.visible;
      g.visible = now >= next.at;
      const m = signs[next.kind]!;
      m.position.y = 1 + (still ? 0 : Math.sin(now / 420) * 0.09);
      m.rotation.y = still ? 0.5 : now / 700;
      return g.visible && !was ? next.kind : -1;
    },
  };
}

/** Hộp hồi máu; mỗi bản đồ có số hộp bằng nhau, đổi bản đồ thì dời chỗ. */
export function buildPacks(scene: THREE.Scene, still: boolean, list: number[][]) {
  const shell = new RoundedBoxGeometry(0.52, 0.42, 0.52, 3, 0.07);
  const bar = new THREE.BoxGeometry(0.3, 0.1, 0.54);
  const post = new THREE.BoxGeometry(0.1, 0.3, 0.54);
  const white = mat(0xc9d2ea);
  const green = light(0x12b866, 1);
  const spots = list.map(() => {
    const m = new THREE.Group();
    m.add(new THREE.Mesh(shell, white));
    for (const ry of [0, Math.PI / 2])
      for (const geo of [bar, post]) {
        const o = new THREE.Mesh(geo, green);
        o.rotation.y = ry;
        m.add(o);
      }
    const ring = pool(GREEN, 1.3, 0, 0, 0.5);
    ring.position.y += 0.01;
    scene.add(m, ring);
    return { m, ring };
  });
  let back = list.map(() => 0);
  const place = (at: number[][]) =>
    at.forEach(([x, z], i) => {
      const { m, ring } = spots[i]!;
      m.position.set(x!, 0.7, z!);
      ring.position.set(x!, ring.position.y, z!);
    });
  place(list);
  return {
    place,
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
