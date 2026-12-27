/**
 * Bảng "Khách ghé nhà": màn chiếu ba chiều lơ lửng trên đế phát sáng, hiện khách, lời chúc và chữ ký.
 * Nút cam nổi phía trước mời khách bấm vào ký tên.
 */
import * as THREE from 'three';
import { ago, drawFace, drawSign, SIGN } from './guest';
import type { Book, Guest } from './guest';
import { Baker, canvasTexture, font } from './kit';
import { trueColor } from './paint';
import { beam, CYAN, INK, ORANGE, SHELL } from './scifi';

const W = 3.6;
const H = 2.9;
const PX = 400;
const ROWS = 4;
/** Bề rộng ô chữ ký trên bảng. */
const INK_W = 320;
/** Độ vát hai góc chéo của màn chiếu. */
const CUT = 0.38;
/** Nút mời ký tên. */
const BW = 2.9;
const BH = 0.5;

/** Hình chữ nhật vát góc trên trái và dưới phải. */
const slab = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: number,
) => {
  g.beginPath();
  g.moveTo(x + c, y);
  g.lineTo(x + w, y);
  g.lineTo(x + w, y + h - c);
  g.lineTo(x + w - c, y + h);
  g.lineTo(x, y + h);
  g.lineTo(x, y + c);
  g.closePath();
};

export function buildBoard(stand: THREE.Group, floor: number, still: boolean) {
  // ---------- khung sáng, móc góc nổi phía trước, vạch số liệu hai bên ----------
  const b = new Baker();
  const line = (x0: number, y0: number, x1: number, y1: number, c: number, t = 0.026, z = 0) =>
    b.box(
      Math.hypot(x1 - x0, y1 - y0) + t,
      t,
      t,
      c,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      z,
      {
        rz: Math.atan2(y1 - y0, x1 - x0),
      },
      1.25,
    );
  const X = W / 2;
  const Y = H / 2;
  line(-X + CUT, Y, X, Y, CYAN);
  line(X, Y, X, -Y + CUT, CYAN);
  line(X, -Y + CUT, X - CUT, -Y, ORANGE, 0.05);
  line(X - CUT, -Y, -X, -Y, CYAN);
  line(-X, -Y, -X, Y - CUT, CYAN);
  line(-X, Y - CUT, -X + CUT, Y, ORANGE, 0.05);
  const O = 0.13;
  for (const [sx, sy] of [
    [1, 1],
    [-1, -1],
  ] as const) {
    line(sx * (X + O), sy * (Y + O), sx * (X - 0.55), sy * (Y + O), ORANGE, 0.045, 0.16);
    line(sx * (X + O), sy * (Y + O), sx * (X + O), sy * (Y - 0.55), ORANGE, 0.045, 0.16);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      b.box(
        0.07 + ((i * 7 + s) % 4) * 0.05,
        0.05,
        0.02,
        i % 4 ? CYAN : ORANGE,
        s * (X + 0.25),
        (s > 0 ? -0.75 : -0.05) + i * 0.12,
        0.05,
        {},
        1.1,
      );

  // ---------- đế chiếu ----------
  const G = floor;
  b.add(new THREE.CylinderGeometry(1.15, 1.3, 0.16, 48), SHELL, 0, G + 0.09, 0);
  b.add(new THREE.CylinderGeometry(0.86, 0.98, 0.1, 48), INK, 0, G + 0.21, 0);
  const hoop = (r: number, t: number, y: number, c: number) =>
    b.add(new THREE.TorusGeometry(r, t, 8, 60), c, 0, G + y, 0, { rx: Math.PI / 2 }, 1.25);
  hoop(1.27, 0.025, 0.05, ORANGE);
  hoop(0.9, 0.028, 0.265, CYAN);
  b.add(new THREE.CylinderGeometry(0.42, 0.5, 0.06, 40), 0xdffaff, 0, G + 0.28, 0, {}, 1.2);
  b.build(stand);
  const spin = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.72, 30, 1, (i * Math.PI * 2) / 3, 1.35),
      beam(i ? CYAN : ORANGE, 0.95),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = G + 0.275;
    stand.add(m);
    return m;
  });
  // luồng sáng loe từ đế lên mép dưới màn chiếu
  const low = G + 0.3;
  const cone = new THREE.BufferGeometry();
  cone.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.45, low, 0, 0.45, low, 0, X - CUT, -Y, 0, -X, -Y, 0], 3),
  );
  cone.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  cone.setIndex([0, 1, 2, 0, 2, 3]);
  const light = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t; varying vec2 u;
      void main(){ float a=mix(.75,.16,u.y)*(.8+.2*sin(u.y*16.-t*5.));
        gl_FragColor=vec4(vec3(.16,.62,.85)*a,1.); }`,
  });
  stand.add(new THREE.Mesh(cone, light));
  // hạt sáng bay lên
  const N = 14;
  const dust = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.035, 0.035, 0.035),
    beam(0x9ff2ff, 0.9),
    N,
  );
  dust.frustumCulled = false;
  const at = new THREE.Matrix4();
  const rise = (t: number) => {
    for (let i = 0; i < N; i++) {
      const k = (t * (0.16 + (i % 5) * 0.03) + i * 0.37) % 1;
      const side = Math.sin(i * 4.7) * (0.4 + k * 1.3);
      dust.setMatrixAt(
        i,
        at.makeTranslation(side, low + k * (-Y - low + 0.25), 0.12 * Math.cos(i)),
      );
    }
    dust.instanceMatrix.needsUpdate = true;
  };
  rise(0);
  stand.add(dust);

  // ---------- màn chiếu ----------
  const map = canvasTexture(W * PX, H * PX, () => {});
  map.anisotropy = 16;
  const g = (map.image as HTMLCanvasElement).getContext('2d')!;
  const film = trueColor(map, true);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), film);
  // vẽ sau các vật trong suốt đứng phía sau
  mesh.renderOrder = 1;
  stand.add(mesh);

  // ---------- nút mời ký tên, nổi phía trước ----------
  const tag = canvasTexture(BW * PX, BH * PX, () => {});
  tag.anisotropy = 16;
  const lit = trueColor(tag, true);
  const button = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), lit);
  button.position.set(0, -Y + 0.4, 0.2);
  button.renderOrder = 2;
  // hai tên này để ẩn nút và mũi tên khi ghi ảnh cho trang chủ
  button.name = 'nut-ky';
  stand.add(button);
  const label = (text: string) => {
    const c = (tag.image as HTMLCanvasElement).getContext('2d')!;
    const bw = BW * PX;
    const bh = BH * PX;
    c.clearRect(0, 0, bw, bh);
    slab(c, 5, 5, bw - 10, bh - 10, 48);
    c.fillStyle = '#ff6a2e';
    c.fill();
    c.strokeStyle = '#ffd9c2';
    c.lineWidth = 7;
    c.stroke();
    c.fillStyle = '#1a0703';
    c.font = font(104);
    c.textAlign = 'center';
    c.fillText(text, bw / 2 + 60, bh / 2 + 36);
    // cây bút
    const px = bw / 2 + 60 - c.measureText(text).width / 2 - 92;
    c.save();
    c.translate(px, bh / 2);
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.roundRect(-15, -62, 30, 24, 6);
    c.rect(-15, -32, 30, 66);
    c.moveTo(-15, 40);
    c.lineTo(15, 40);
    c.lineTo(0, 68);
    c.fill();
    c.restore();
    tag.needsUpdate = true;
  };

  // ---------- mũi tên nhấp nhô phía trên ----------
  const arrow = new THREE.Group();
  const chevron = new THREE.Shape();
  for (const [i, [x, y]] of (
    [
      [-0.3, 0.16],
      [0, -0.1],
      [0.3, 0.16],
      [0.3, 0.02],
      [0, -0.24],
      [-0.3, 0.02],
    ] as const
  ).entries())
    if (i) chevron.lineTo(x, y);
    else chevron.moveTo(x, y);
  const paintArrow = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(chevron), beam(ORANGE, 1));
    m.position.y = i * 0.24;
    arrow.add(m);
    return m;
  });
  arrow.position.set(0, Y + 0.5, 0.1);
  arrow.name = 'mui-ten';
  stand.add(arrow);

  let book: Book | null = null;
  /** Đang chờ nối lần đầu; sau đó `book` rỗng nghĩa là mất kết nối. */
  let first = true;
  /** Khách mới nhất đang trượt vào bảng: giây đã qua. */
  let slide = 9;
  /** Khách vừa để lại lời chúc: chữ ký được viết dần ra. */
  let fresh = { id: -1, t: 9 };
  /** Số của chính khách đang xem. */
  let mine0: number | null = null;
  let clock = 0;
  let pace = 0;

  const w = W * PX;
  const h = H * PX;
  const TOP = 226;
  const ROW = (h - TOP - 300) / ROWS;
  /** Phần không đổi: nền kính, lưới lục giác, ô từng hàng. */
  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  {
    const c = base.getContext('2d')!;
    slab(c, 0, 0, w, h, CUT * PX);
    c.clip();
    const bg = c.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, 'rgba(16,62,168,.95)');
    bg.addColorStop(0.55, 'rgba(8,22,84,.96)');
    bg.addColorStop(1, 'rgba(10,62,128,.93)');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(95,227,255,.13)';
    c.lineWidth = 2;
    const r = 46;
    const step = r * Math.sqrt(3);
    for (let y = 0, n = 0; y < h + r; y += r * 1.5, n++)
      for (let x = n % 2 ? step / 2 : 0; x < w + step; x += step) {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + Math.PI / 6;
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        c.closePath();
        c.stroke();
      }
    // vạch đầu bảng: một đoạn đậm, rồi mảnh dần
    c.fillStyle = '#4fe0ff';
    c.fillRect(48, TOP - 34, 420, 9);
    c.fillRect(48, TOP - 28, w - 96, 3);
    c.fillStyle = '#ff7a3d';
    c.fillRect(w - 158, TOP - 34, 110, 9);
    for (let i = 0; i < ROWS; i++) {
      slab(c, 48, TOP + ROW * i + 8, w - 96, ROW - 16, 30);
      c.fillStyle = 'rgba(6,16,64,.72)';
      c.fill();
      c.strokeStyle = 'rgba(95,227,255,.5)';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#4fe0ff';
      c.fillRect(48, TOP + ROW * i + 60, 8, ROW - 76);
    }
  }
  const fit = (s: string, room: number) => {
    if (g.measureText(s).width <= room) return s;
    let t = [...s];
    while (t.length && g.measureText(t.join('') + '…').width > room) t = t.slice(0, -1);
    return t.join('').trimEnd() + '…';
  };
  const row = (p: Guest, i: number, k: number) => {
    const cy = TOP + ROW * (i + 0.5);
    const mine = p.id === fresh.id;
    const glow = Math.max(1 - k, mine ? 1 - fresh.t / 2.5 : 0);
    if (glow > 0) {
      g.fillStyle = `rgba(255,122,61,${0.5 * glow})`;
      slab(g, 48, cy - ROW / 2 + 8, w - 96, ROW - 16, 30);
      g.fill();
    }
    drawFace(g, p.look, 142, cy, 62);
    g.strokeStyle = p.on ? '#5dffb0' : '#4fe0ff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(142, cy, 68, 0, 7);
    g.stroke();
    const note = p.wish || (p.id === mine0 && !p.sign ? 'Bạn chưa để lại lời chúc' : '');
    const room = w - 236 - (p.sign ? INK_W + 90 : 80);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    const time = ago(p, book!.skew);
    g.font = font(36, 500);
    const side = g.measureText(time).width + 64;
    g.font = font(60);
    const name = fit(p.name, room - side);
    const ny = note ? cy - 12 : cy + 20;
    g.fillText(name, 236, ny);
    const tx = 236 + g.measureText(name).width + 28;
    g.font = font(36, 500);
    g.fillStyle = p.on ? '#5dffb0' : '#a9b8ee';
    if (p.on) {
      g.beginPath();
      g.arc(tx + 10, ny - 13, 10, 0, 7);
      g.fill();
    }
    g.fillText(time, tx + (p.on ? 32 : 0), ny);
    if (note) {
      g.fillStyle = p.wish ? '#ffe2bf' : '#ffa277';
      for (let px = 46; px >= 36; px -= 5) {
        g.font = font(px, 500);
        if (g.measureText(note).width <= room) break;
      }
      g.fillText(fit(note, room), 236, cy + 50);
    }
    if (p.sign) {
      g.strokeStyle = '#a4f6ff';
      g.lineWidth = 6;
      const tall = (INK_W * SIGN.h) / SIGN.w;
      drawSign(
        g,
        p.sign,
        w - INK_W - 84,
        cy - tall / 2,
        INK_W,
        mine ? Math.min(1, fresh.t / 1.6) : 1,
      );
    }
  };
  const paint = () => {
    g.clearRect(0, 0, w, h);
    g.drawImage(base, 0, 0);
    const k = 1 - (1 - Math.min(1, slide / 0.7)) ** 3;
    const list = book?.list.slice(0, ROWS) ?? [];
    list.forEach((p, i) => {
      g.save();
      // hàng đầu hiện sáng dần từ trái sang, các hàng dưới nhường chỗ
      if (slide < 0.7) {
        if (i) g.translate(0, (k - 1) * ROW);
        else {
          g.beginPath();
          g.rect(0, TOP, w * k, ROW);
          g.clip();
        }
      }
      row(p, i, i ? 1 : Math.min(1, slide / 2.4));
      g.restore();
    });
    if (list.length < ROWS) {
      g.textAlign = 'center';
      g.font = font(46, 500);
      g.fillStyle = '#8fdcff';
      g.fillText('Chỗ này đang chờ tên bạn', w / 2, TOP + ROW * (list.length + 0.5) + 16);
    }
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = font(84);
    g.fillText('Khách ghé nhà', 170, 128);
    g.textAlign = 'right';
    g.font = font(44, 500);
    g.fillStyle = '#9fe9ff';
    const text = book
      ? book.total
        ? `${book.here} đang ở đây · ${book.total} khách`
        : ''
      : first
        ? 'Đang kết nối'
        : 'Tạm mất kết nối';
    g.fillText(text, w - 56, 122);
    map.needsUpdate = true;
  };
  /** Khách này đã để lại lời chúc hoặc chữ ký. */
  let left = false;
  label('Bấm để ký tên');
  paint();
  return {
    mesh,
    button,
    /** Mũi tên chỉ xuống bảng: ẩn khi khách đã tới gần. */
    point: (on: boolean) => void (arrow.visible = on && !left),
    set(next: Book | null, mine: number | null = null) {
      first = false;
      mine0 = mine;
      const me = next?.list.find((p) => p.id === mine);
      const has = !!(me?.wish || me?.sign);
      if (has !== left) label(has ? 'Sửa lời chúc' : 'Bấm để ký tên');
      left = has;
      if (next) {
        const top = next.list[0];
        if (book && top && book.list[0]?.id !== top.id) slide = 0;
        const changed =
          book &&
          next.list.find((p) => {
            const was = book!.list.find((q) => q.id === p.id);
            return was && (p.wish || p.sign) && (was.wish !== p.wish || was.sign !== p.sign);
          });
        if (changed) fresh = { id: changed.id, t: 0 };
        book = next;
      }
      paint();
    },
    tick(t: number, dt: number) {
      clock += dt;
      if (!still) {
        film.uniforms.t!.value = t * 0.22;
        light.uniforms.t!.value = t;
        // nút thở sáng và có vệt lướt qua để khách chú ý
        lit.uniforms.t!.value = left ? 0 : t * 0.45;
        lit.uniforms.k!.value = left ? 0.86 : 1 + Math.sin(t * 3.2) * 0.13;
        button.position.z = 0.2 + (left ? 0 : Math.sin(t * 3.2) * 0.03);
        arrow.position.y = Y + 0.5 + Math.abs(Math.sin(t * 2.6)) * 0.2;
        paintArrow.forEach(
          (m, i) => (m.material.opacity = 0.55 + 0.45 * Math.sin(t * 5.2 + i * 1.3)),
        );
        for (const m of spin) m.rotation.z += dt * 0.6;
        rise(t);
      }
      // vẽ lại lúc có gì mới, còn lại mỗi 20 giây để cập nhật giờ
      if (slide < 2.5 || fresh.t < 2.6) {
        slide = still ? 9 : slide + dt;
        fresh.t = still ? 9 : fresh.t + dt;
        if (
          (pace += dt) > (slide < 0.7 || fresh.t < 1.6 ? 1 / 24 : 1 / 8) ||
          (slide >= 2.5 && fresh.t >= 2.6)
        ) {
          pace = 0;
          paint();
        }
      } else if (clock > 20) {
        clock = 0;
        paint();
      }
    },
  };
}
