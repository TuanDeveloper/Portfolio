/** Góc máy tính trong nhà: bàn vỏ trắng viền sáng, màn hình cong, thùng máy kính, ghế nổi. */
import * as THREE from 'three';
import { Baker, canvasTexture, haloMap, pool } from './kit';
import { SCREEN_REST, statsScreen, terminalScreen, workScreen } from './screens';
import { wallpaper } from './wall';

type Tick = (t: number, dt: number) => void;
const EDGE = 0x4fe0ff;
const DARK = 0x1a2350;
const SHELL = 0xeef2fb;

export interface Desk {
  /** Kéo ghế: 0 là chỗ để ghế, 1 là sát bàn cho khách ngồi. */
  pull: (k: number) => void;
  /** Vẽ ba màn hình và quạt máy ở giây thứ `t` của vòng lặp. */
  paint: (t: number) => void;
  /** Bật màn hình nền giống màn hình khách sắp thấy. */
  wake: () => void;
}

/** Dựng quanh gốc (0, Z); mặt bàn cao 1,06 m. */
export function buildDesk(group: THREE.Group, ticks: Tick[], low: boolean, still: boolean): Desk {
  const b = new Baker();
  const Z = -5.7;
  const TOP = 1.08;

  // thảm tối viền sáng
  b.box(8.6, 0.03, 4.9, EDGE, 0, 0.02, -5, {}, 0.7);
  b.box(8.44, 0.035, 4.74, 0x1c2658, 0, 0.022, -5);

  // ---------- bàn ----------
  b.at(0, 0, Z);
  b.soft(6.6, 0.13, 1.9, 0.05, SHELL, 0, 1.01, 0);
  b.box(6.62, 0.03, 1.92, EDGE, 0, 0.94, 0, {}, 0.9);
  for (let i = 0; i < 9; i++) b.box(6.5, 0.004, 0.012, 0xb9c4e4, 0, 1.077, -0.8 + i * 0.2);
  for (const s of [-1, 1]) {
    // hộc tủ hai bên, tay nắm vàng
    b.soft(1.35, 0.9, 1.6, 0.05, DARK, s * 2.45, 0.47, 0);
    for (let i = 0; i < 3; i++) {
      b.box(1.24, 0.25, 0.03, 0x2b3876, s * 2.45, 0.2 + i * 0.28, 0.81);
      b.box(0.46, 0.028, 0.04, EDGE, s * 2.45, 0.2 + i * 0.28, 0.84, {}, 1.1);
    }
    b.box(1.36, 0.03, 1.61, EDGE, s * 2.45, 0.03, 0, {}, 0.8);
  }
  b.box(3.4, 0.62, 0.06, DARK, 0, 0.62, -0.6);
  b.box(6.3, 0.03, 0.03, 0x9a7bff, 0, 0.91, 0.94, {}, 2.4);
  // tấm da trải bàn
  b.soft(2.9, 0.018, 0.86, 0.008, 0x2a2230, 0, TOP + 0.005, 0.42);
  b.box(2.8, 0.004, 0.01, EDGE, 0, TOP + 0.016, 0.82, {}, 0.9);

  // ---------- màn hình cong 49 inch ----------
  const R = 4.2;
  const W = 3.7;
  const H = 1.22;
  const arc = W / R;
  const cy = 2.06;
  const cz = -0.42 + R;
  const work = workScreen();
  const { map } = work;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = -1;
  const curve = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, H, 48, 1, true, Math.PI - arc / 2, arc),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide }),
  );
  curve.material.color.setScalar(1.08);
  curve.position.set(0, cy, Z + cz);
  group.add(curve);
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = -arc / 2 + ((i + 0.5) / N) * arc;
    b.box(
      W / N + 0.016,
      H + 0.09,
      0.06,
      0x0a0910,
      Math.sin(a) * (R + 0.036),
      cy,
      cz - Math.cos(a) * (R + 0.036),
      { ry: -a },
    );
  }
  b.soft(0.9, 0.03, 0.42, 0.012, EDGE, 0, TOP + 0.02, -0.5, {});
  b.box(0.1, 0.5, 0.08, EDGE, 0, TOP + 0.24, -0.56);
  // đèn thanh trên màn hình
  b.soft(1.5, 0.05, 0.09, 0.02, 0x0a0910, 0, cy + H / 2 + 0.1, -0.36);
  b.box(1.42, 0.012, 0.05, 0xfff0d6, 0, cy + H / 2 + 0.07, -0.34, {}, 2.6);

  // ---------- hai màn hình dọc trên tay đỡ vàng ----------
  const side = (s: number, tex: THREE.Texture) => {
    const x = s * 2.42;
    const ry = -s * 0.5;
    const z = -0.02;
    b.at(x, 0, Z + z, ry);
    b.soft(0.86, 1.46, 0.06, 0.025, 0x0a0910, 0, 2.0, 0);
    b.box(0.07, 0.9, 0.07, EDGE, 0, 1.5, -0.12);
    b.soft(0.4, 0.03, 0.3, 0.012, EDGE, 0, TOP + 0.02, -0.1);
    b.at(0, 0, Z);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.79, 1.39),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    m.material.color.setScalar(1.05);
    m.position.set(x + Math.sin(ry) * 0.036, 2.0, Z + z + Math.cos(ry) * 0.036);
    m.rotation.y = ry;
    group.add(m);
  };
  const stats = statsScreen();
  const term = terminalScreen();
  side(-1, stats.map);
  side(1, term.map);

  // quầng sáng hắt sau màn hình
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 3.6),
    new THREE.MeshBasicMaterial({
      map: haloMap(),
      color: new THREE.Color(0x7a5cff).multiplyScalar(0.55),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  back.position.set(0, 2.1, Z - 0.75);
  group.add(back);

  // ---------- bàn phím, chuột ----------
  b.soft(1.12, 0.05, 0.4, 0.018, 0x1b1925, -0.12, TOP + 0.04, 0.42, { rx: 0.05 });
  const keys = [0xff7ab0, 0xb48cff, 0x7cc1fe, 0x6fe6c0];
  for (let row = 0; row < 5; row++)
    for (let k = 0; k < 15; k++) {
      if (row === 4 && k > 3 && k < 10) continue;
      b.box(
        0.058,
        0.02,
        0.056,
        row === 0 && !k ? 0xff6a3d : 0xece9f4,
        -0.6 + k * 0.069,
        TOP + 0.078 - row * 0.0035,
        0.28 + row * 0.069,
      );
      if (k % 3 === 1)
        b.box(
          0.18,
          0.004,
          0.012,
          keys[Math.floor(k / 4) % 4]!,
          -0.6 + k * 0.069,
          TOP + 0.07 - row * 0.0035,
          0.315 + row * 0.069,
          {},
          2,
        );
    }
  b.box(0.4, 0.02, 0.056, 0xece9f4, -0.155, TOP + 0.064, 0.556);
  b.add(new THREE.SphereGeometry(0.09, 20, 14), 0x1b1925, 0.72, TOP + 0.03, 0.44, {
    s: [0.72, 0.55, 1.15],
  });
  b.box(0.012, 0.012, 0.05, 0x7cc1fe, 0.72, TOP + 0.082, 0.39, {}, 2.6);

  // ---------- loa, micro, tai nghe, cà phê ----------
  for (const s of [-1, 1]) {
    b.at(s * 1.62, 0, Z + 0.12, -s * 0.3);
    b.soft(0.34, 0.56, 0.36, 0.05, 0x201d2b, 0, TOP + 0.3, 0);
    for (const [y, r] of [
      [0.2, 0.115],
      [0.43, 0.06],
    ] as const) {
      b.add(new THREE.TorusGeometry(r, 0.012, 8, 32), EDGE, 0, TOP + y, 0.185, {}, 1.1);
      b.add(new THREE.CircleGeometry(r, 28), 0x0a0910, 0, TOP + y, 0.184);
      b.add(new THREE.SphereGeometry(r * 0.42, 14, 10), EDGE, 0, TOP + y, 0.17);
    }
  }
  b.at(0, 0, Z);
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), DARK, -1.36, TOP + 0.55, 0.42, {
    rz: 0.5,
  });
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), DARK, -0.98, TOP + 0.86, 0.5, {
    rz: 1.95,
  });
  b.add(new THREE.CapsuleGeometry(0.062, 0.16, 6, 18), 0x201d2b, -0.72, TOP + 0.68, 0.5);
  b.add(
    new THREE.TorusGeometry(0.064, 0.01, 8, 28),
    EDGE,
    -0.72,
    TOP + 0.66,
    0.5,
    { rx: Math.PI / 2 },
    1.2,
  );
  // giá tai nghe
  b.add(new THREE.CylinderGeometry(0.13, 0.14, 0.03, 24), EDGE, -2.95, TOP + 0.02, 0.56);
  b.box(0.035, 0.46, 0.035, EDGE, -2.95, TOP + 0.24, 0.56);
  b.add(new THREE.TorusGeometry(0.17, 0.028, 10, 32, Math.PI), 0x201d2b, -2.95, TOP + 0.38, 0.56);
  for (const s of [-1, 1])
    b.add(
      new THREE.CylinderGeometry(0.09, 0.09, 0.07, 22),
      0xf1ece4,
      -2.95 + s * 0.17,
      TOP + 0.35,
      0.56,
      { rz: Math.PI / 2 },
    );
  // tách cà phê, sổ da, bút
  b.add(new THREE.CylinderGeometry(0.13, 0.1, 0.014, 26), 0xf6f1ea, 1.22, TOP + 0.02, 0.52);
  b.add(new THREE.CylinderGeometry(0.075, 0.055, 0.1, 24), 0xf6f1ea, 1.22, TOP + 0.075, 0.52);
  b.add(new THREE.CylinderGeometry(0.064, 0.064, 0.005, 24), 0x24306a, 1.22, TOP + 0.124, 0.52);
  b.add(new THREE.TorusGeometry(0.035, 0.01, 8, 18), 0xf6f1ea, 1.305, TOP + 0.078, 0.52);
  b.soft(0.36, 0.035, 0.48, 0.01, 0xff7a3d, -2.35, TOP + 0.025, 0.5, { ry: 0.25 });
  b.box(0.012, 0.012, 0.34, EDGE, -2.32, TOP + 0.052, 0.5, { ry: 0.5 }, 1.2);

  // ---------- thùng máy kính đặt trên bàn ----------
  const px = 2.88;
  const pz = 0.42;
  b.at(px, 0, Z + pz, -0.28);
  const y0 = TOP + 0.02;
  b.soft(0.66, 0.05, 0.86, 0.015, 0x0d0c14, 0, y0 + 0.02, 0);
  b.soft(0.66, 0.05, 0.86, 0.015, 0x0d0c14, 0, y0 + 0.98, 0);
  b.box(0.62, 0.92, 0.03, 0x191724, 0, y0 + 0.5, -0.4);
  b.box(0.02, 0.92, 0.8, 0x191724, 0.31, y0 + 0.5, 0);
  for (const [x, z] of [
    [-0.31, 0.41],
    [0.31, 0.41],
    [-0.31, -0.4],
  ] as const)
    b.box(0.022, 0.94, 0.022, EDGE, x, y0 + 0.5, z, {}, 0.9);
  // bo mạch, card đồ họa, ram, ống tản nhiệt
  b.box(0.52, 0.7, 0.02, 0x242138, 0, y0 + 0.53, -0.36);
  b.soft(0.5, 0.12, 0.3, 0.02, 0xe8e5f0, 0, y0 + 0.35, -0.16);
  b.box(0.42, 0.02, 0.01, 0xb48cff, 0, y0 + 0.37, -0.005, {}, 2.6);
  for (let i = 0; i < 4; i++)
    b.box(0.018, 0.2, 0.05, keys[i]!, 0.1 + i * 0.035, y0 + 0.66, -0.32, {}, 2);
  b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 28), 0x0d0c14, -0.07, y0 + 0.66, -0.31, {
    rx: Math.PI / 2,
  });
  b.add(new THREE.TorusGeometry(0.082, 0.012, 8, 32), 0x7cc1fe, -0.07, y0 + 0.66, -0.275, {}, 2.8);
  for (const s of [-1, 1])
    b.add(
      new THREE.TorusGeometry(0.16, 0.014, 8, 24, Math.PI),
      0xff7ab0,
      -0.07 + s * 0.03,
      y0 + 0.72,
      -0.27 + s * 0.02,
      { ry: 0.3 * s },
      1.7,
    );
  b.at(0, 0, 0);
  // ba quạt quay phía trước
  const fans = [0xff7ab0, 0xb48cff, 0x7cc1fe].map((c, i) => {
    const g = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2) });
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.011, 8, 36), glow));
    const blade = new THREE.MeshBasicMaterial({
      color: new THREE.Color(c).multiplyScalar(0.5),
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.034), blade);
      const a = (k / 7) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0);
      m.rotation.set(0.5, 0, a);
      g.add(m);
    }
    const ry = -0.28;
    const lx = 0.16;
    const lz = 0.36;
    g.position.set(
      px + lx * Math.cos(ry) + lz * Math.sin(ry),
      y0 + 0.2 + i * 0.29,
      Z + pz - lx * Math.sin(ry) + lz * Math.cos(ry),
    );
    g.rotation.y = ry;
    group.add(g);
    return g;
  });
  const spin = (t: number) =>
    fans.forEach((f, i) => (f.rotation.z = (-t * Math.PI * (10 + i * 2)) / 6));
  if (!still) ticks.push(spin);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.92, 0.84),
    new THREE.MeshStandardMaterial({
      color: 0x9fb6ff,
      transparent: true,
      opacity: 0.1,
      roughness: 0.05,
      depthWrite: false,
    }),
  );
  glass.position.set(px, y0 + 0.5, Z + pz);
  glass.rotation.y = -0.28;
  group.add(glass);

  // ---------- ghế da ----------
  b.at(0, 0, 0);
  b.build(group);
  const seat = new THREE.Group();
  group.add(seat);
  const c = new Baker();
  const LEATHER = 0xd5dcf2;
  c.soft(0.98, 0.2, 0.92, 0.09, LEATHER, 0, 0.66, 0);
  c.soft(0.94, 1.02, 0.2, 0.09, LEATHER, 0, 1.28, -0.44, { rx: -0.12 });
  for (let i = 0; i < 4; i++)
    c.soft(0.8, 0.2, 0.08, 0.035, 0xeef2fb, 0, 0.94 + i * 0.23, -0.33 - i * 0.028, { rx: -0.12 });
  c.soft(0.62, 0.3, 0.17, 0.08, 0xeef2fb, 0, 1.95, -0.52, { rx: -0.12 });
  for (const s of [-1, 1]) {
    c.soft(0.13, 0.08, 0.62, 0.035, LEATHER, s * 0.56, 0.98, -0.02);
    c.box(0.04, 0.32, 0.05, EDGE, s * 0.56, 0.8, -0.08);
    c.box(0.02, 0.98, 0.21, EDGE, s * 0.475, 1.28, -0.44, { rx: -0.12 }, 0.8);
  }
  c.add(new THREE.CylinderGeometry(0.05, 0.06, 0.48, 12), EDGE, 0, 0.34, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    c.box(0.07, 0.05, 0.5, EDGE, Math.sin(a) * 0.25, 0.11, Math.cos(a) * 0.25, { ry: a });
    c.add(
      new THREE.SphereGeometry(0.055, 10, 8),
      DARK,
      Math.sin(a) * 0.48,
      0.055,
      Math.cos(a) * 0.48,
    );
  }
  c.build(seat);
  const pull = (k: number) => {
    seat.position.set(1.7 * (1 - k), 0, -3.7 - 0.28 * k);
    seat.rotation.y = 2.5 + (Math.PI - 2.5) * k;
  };
  pull(0);

  group.add(pool(0x8b6bff, 3.6, 0, Z + 1.7, 0.4));
  if (!low) {
    const p = new THREE.PointLight(0xffdcb0, 9, 6, 1.6);
    p.position.set(0, 3.1, Z + 1.1);
    group.add(p);
  }
  let awake = false;
  const paint = (t: number) => {
    if (!awake) work.paint(t);
    stats.paint(t);
    term.paint(t);
    spin(t);
  };
  paint(SCREEN_REST);
  // máy đang làm việc: vẽ lại vài lần mỗi giây, lần lượt từng màn cho nhẹ; máy yếu thì để yên
  if (!still && !low) {
    let n = 0;
    let wait = 0;
    ticks.push((t, dt) => {
      wait += dt;
      if (wait < 0.06) return;
      wait = 0;
      n++;
      if (n % 2 === 0) {
        if (!awake) work.paint(t);
      } else if (n % 4 === 1) stats.paint(t);
      else term.paint(t);
    });
  }
  const wake = () => {
    if (awake) return;
    awake = true;
    const img = new Image();
    img.onload = () => {
      const t = homeScreen(img);
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.x = -1;
      curve.material.map = t;
      curve.material.needsUpdate = true;
    };
    img.src = wallpaper(0);
  };
  return { pull, wake, paint };
}

/** Màn hình nền có thanh menu và dock. */
const homeScreen = (img: HTMLImageElement) =>
  canvasTexture(2048, 675, (g, w, h) => {
    const k = Math.max(w / img.width, h / img.height);
    g.drawImage(img, 0, (h - img.height * k) / 2, img.width * k, img.height * k);
    g.fillStyle = 'rgba(18,12,48,.45)';
    g.fillRect(0, 0, w, 30);
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.beginPath();
    g.roundRect(w / 2 - 290, h - 92, 580, 80, 22);
    g.fill();
    ['#2f8ff0', '#f7bd34', '#c27ae0', '#2a2a36', '#34343f', '#3a9af8', '#7f8392'].forEach(
      (c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(w / 2 - 274 + i * 80, h - 84, 64, 64, 16);
        g.fill();
      },
    );
  });
