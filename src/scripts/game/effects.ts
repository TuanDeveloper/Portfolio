/** Tia laser, tia lửa và âm thanh của phòng game. Âm thanh tạo bằng Web Audio nên không phải tải file nào. */
import * as THREE from 'three';
import { BOMB, MOVE } from '../../../khach/src/san.js';
import { haloMap } from '../nha/kit';
import { beam as glass } from '../nha/scifi';
import type { San } from './arena';
import { GLOW } from './weapons';

export function buildEffects(scene: THREE.Scene) {
  // ---------- tia laser ----------
  const beam = new THREE.CylinderGeometry(0.022, 0.022, 1, 6).rotateX(Math.PI / 2);
  const rays = Array.from({ length: 40 }, () => {
    const m = new THREE.Mesh(
      beam,
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return { m, life: 0 };
  });
  let nextRay = 0;

  // ---------- đốm sáng: tóe ở chỗ trúng, đầu nòng, lúc bị hạ ----------
  const dots = Array.from({ length: 140 }, () => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloMap(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    m.visible = false;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0, long: 1, size: 1 };
  });
  let nextDot = 0;
  const dot = (at: THREE.Vector3, color: number, size: number, long: number, push = 0) => {
    const d = dots[nextDot++ % dots.length]!;
    d.m.position.copy(at);
    d.m.material.color.set(color);
    d.m.visible = true;
    d.v.randomDirection().multiplyScalar(push);
    Object.assign(d, { life: long, long, size });
  };
  // ---------- bom nổ: quả cầu sáng phình ra đúng bằng tầm nổ ----------
  const globe = new THREE.SphereGeometry(1, 28, 18);
  const booms = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(globe, glass(0xff8a4d, 0));
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  let nextBoom = 0;
  // ---------- vệt dao: cung sáng trước mặt người chém ----------
  const arc = new THREE.RingGeometry(0.75, 1.5, 24, 1, -0.95, 1.9).rotateX(-Math.PI / 2);
  arc.rotateY(-Math.PI / 2);
  const cuts = Array.from({ length: 8 }, () => {
    const m = new THREE.Mesh(arc, glass(0x9ff0ff, 0));
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  let nextCut = 0;
  // ---------- máu: giọt bay theo hướng đạn, chạm sàn thì bẹt ra thành vệt rồi tan ----------
  const DROPS = 260;
  const STAIN = 5;
  const blood = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial(),
    DROPS,
  );
  const reds = [0xa80612, 0x7d040d, 0xc80c1a].map((c) => new THREE.Color(c));
  const drops = Array.from({ length: DROPS }, (_, i) => {
    blood.setColorAt(i, reds[i % reds.length]!);
    return { p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, life: 0, down: false };
  });
  blood.frustumCulled = false;
  scene.add(blood);
  const spot = new THREE.Matrix4();
  let nextDrop = 0;
  // ---------- băng đạn cũ: rơi xuống, nảy một cái rồi nằm lại một lúc ----------
  const shape = new THREE.BoxGeometry(0.07, 0.2, 0.11);
  const mags = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: 0x1a2350 }));
    m.visible = false;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0 };
  });
  let nextMag = 0;
  return {
    /** Dọn máu và băng đạn cũ khi sang bản đồ khác. */
    clean() {
      for (const d of drops) d.life = 0;
      for (const g of mags) g.life = 0;
    },
    drop(at: THREE.Vector3, gun: number) {
      const g = mags[nextMag++ % mags.length]!;
      g.m.position.copy(at);
      g.m.rotation.set(0, Math.random() * 6, 0.3);
      g.m.material.emissive.set(GLOW[gun]!).multiplyScalar(0.35);
      g.v.set(Math.random() - 0.5, 0.4, Math.random() - 0.5);
      g.m.visible = true;
      g.life = 4;
    },
    /**
     * Máu bắn ra ở `at`; `way` là hướng đạn trên mặt sàn, `hurt` là số máu mất: đau hơn thì phun nhiều hơn.
     * `big` phóng to giọt: người trúng ở xa thì to hơn cho dễ thấy, chính mình thì nhỏ cho khỏi che mắt.
     */
    bleed(at: THREE.Vector3, way: THREE.Vector3, hurt: number, big: number) {
      const count = Math.round(10 + Math.min(80, hurt) * 0.35);
      for (let i = 0; i < count; i++) {
        const d = drops[nextDrop++ % DROPS]!;
        d.p.copy(at);
        // phần lớn văng ra sau lưng, một ít bắn ngược về phía người bắn cho dễ thấy
        d.v.randomDirection().multiplyScalar(2);
        d.v.addScaledVector(way, (i % 3 ? 1 : -0.7) * (1 + Math.random() * 2.6));
        d.v.y += 1.2 + Math.random() * 1.8;
        d.size = (0.025 + Math.random() ** 2 * 0.06) * big;
        d.life = STAIN;
        d.down = false;
      }
      dot(at, 0xff1a28, 1.3 * big, 0.22);
    },
    /** Người đứng ở `at`, nhìn theo hướng `yaw`. */
    slash(at: THREE.Vector3, yaw: number) {
      const s = cuts[nextCut++ % cuts.length]!;
      s.m.position.set(at.x, at.y + 1.2, at.z);
      s.m.rotation.y = yaw;
      s.m.visible = true;
      s.life = 1;
    },
    boom(at: THREE.Vector3) {
      const b = booms[nextBoom++ % booms.length]!;
      b.m.position.copy(at);
      b.m.visible = true;
      b.life = 1;
      dot(at, 0xffd2a0, 7, 0.3);
      for (let i = 0; i < 22; i++) dot(at, i % 2 ? 0xff7a3d : 0xffd08a, 0.5, 0.8, 8);
    },
    ray(from: THREE.Vector3, to: THREE.Vector3, color: number) {
      const r = rays[nextRay++ % rays.length]!;
      r.m.position.copy(from).lerp(to, 0.5);
      r.m.lookAt(to);
      r.m.scale.set(1, 1, Math.max(0.01, from.distanceTo(to)));
      r.m.material.color.set(color).multiplyScalar(1.6);
      r.m.visible = true;
      r.life = 0.11;
      dot(from, color, 0.7, 0.07);
      dot(to, color, 0.8, 0.16);
      for (let i = 0; i < 3; i++) dot(to, color, 0.2, 0.3, 3);
    },
    /** Lửa đầu nòng, súng mạnh thì to hơn. */
    flash(at: THREE.Vector3, gun: number) {
      dot(at, 0xffe2b0, [0.9, 0.7, 1.9, 1.7][gun]!, 0.06);
      for (let i = 0; i < (gun > 1 ? 7 : 2); i++) dot(at, 0xffb060, 0.16, 0.22, 3.5);
    },
    burst(at: THREE.Vector3, color: number) {
      dot(at, color, 3.2, 0.3);
      for (let i = 0; i < 16; i++) dot(at, i % 3 ? color : 0xffffff, 0.4, 0.7, 4.5);
    },
    tick(dt: number, map: San) {
      for (const g of mags) {
        if (!g.m.visible) continue;
        g.life -= dt;
        g.m.visible = g.life > 0;
        g.m.scale.setScalar(Math.min(1, Math.max(0.01, g.life * 2)));
        const { position: p, rotation: r } = g.m;
        const low = map.under(p.x, p.z, 0, p.y) + 0.05;
        if (p.y <= low && Math.abs(g.v.y) < 0.6) continue;
        g.v.y -= MOVE.fall * dt;
        p.addScaledVector(g.v, dt);
        r.z = Math.min(Math.PI / 2, r.z + dt * 5);
        if (p.y > low) continue;
        p.y = low;
        g.v.multiplyScalar(0.35).setY(Math.abs(g.v.y));
        r.z = Math.PI / 2;
      }
      drops.forEach((d, i) => {
        d.life -= dt;
        if (!d.down && d.life > 0) {
          d.v.y -= dt * 11;
          const low = map.under(d.p.x, d.p.z, 0, d.p.y) + 0.02;
          d.p.addScaledVector(d.v, dt);
          if (d.p.y < low) {
            d.down = true;
            d.p.y = low;
          }
        }
        const s = d.life > 0 ? d.size * Math.min(1, d.life) : 0;
        spot.makeScale(d.down ? s * 2.4 : s, d.down ? s * 0.1 : s, d.down ? s * 2.4 : s);
        blood.setMatrixAt(i, spot.setPosition(d.p));
      });
      blood.instanceMatrix.needsUpdate = true;
      for (const s of cuts) {
        if (!s.m.visible) continue;
        s.life -= dt * 4.5;
        s.m.visible = s.life > 0;
        s.m.material.opacity = Math.max(0, s.life) * 0.6;
      }
      for (const b of booms) {
        if (!b.m.visible) continue;
        b.life -= dt * 2.6;
        b.m.visible = b.life > 0;
        b.m.material.opacity = Math.max(0, b.life) * 0.24;
        b.m.scale.setScalar(BOMB.wide * (1 - Math.max(0, b.life) ** 3));
      }
      for (const r of rays) {
        if (!r.m.visible) continue;
        r.life -= dt;
        r.m.visible = r.life > 0;
        r.m.material.opacity = Math.max(0, r.life / 0.11);
      }
      for (const d of dots) {
        if (!d.m.visible) continue;
        d.life -= dt;
        d.m.visible = d.life > 0;
        const k = Math.max(0, d.life / d.long);
        d.m.material.opacity = k;
        d.m.scale.setScalar(d.size * (0.4 + 0.6 * k));
        if (d.v.lengthSq()) d.v.y -= dt * 6;
        d.m.position.addScaledVector(d.v, dt);
      }
    },
  };
}

const SLOT = 'nha-am';
/** Theo thứ tự GUNS: độ đanh, độ dài và độ to của tiếng nổ, tiếng laser trượt từ đâu xuống đâu, cú dội trầm. */
const SHOTS = [
  [4200, 0.12, 0.2, 880, 170, 170],
  [5200, 0.07, 0.13, 1250, 420, 210],
  [3000, 0.3, 0.38, 420, 80, 120],
  [6200, 0.38, 0.34, 1700, 90, 140],
] as const;
export function buildSound() {
  let ctx: AudioContext | undefined;
  /** Nén tiếng lại để nhiều tiếng cùng lúc không bị rè. */
  let bus: DynamicsCompressorNode | undefined;
  let on = true;
  try {
    on = localStorage.getItem(SLOT) !== 'tat';
  } catch {
    // trình duyệt không cho lưu: mặc định có tiếng
  }
  /** Một tiếng trượt từ tần số a xuống b trong `s` giây. */
  const tone = (a: number, b: number, s: number, loud: number, type: OscillatorType, wait = 0) => {
    if (!ctx || !on || ctx.state !== 'running') return;
    const t = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + s);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + s);
    o.connect(g).connect(bus!);
    o.start(t);
    o.stop(t + s);
  };
  /** Tiếng rè tắt dần, trầm dần: dùng cho bom và súng hoa cải. */
  let hiss: AudioBuffer | undefined;
  const noise = (from: number, to: number, s: number, loud: number, wait = 0) => {
    if (!ctx || !on || ctx.state !== 'running') return;
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + wait;
    const n = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    n.buffer = hiss;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + s);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + s);
    n.connect(f).connect(g).connect(bus!);
    n.start(t);
    n.stop(t + s);
  };
  return {
    /** Trình duyệt chỉ cho phát tiếng sau khi khách bấm vào trang. */
    wake() {
      try {
        if (!ctx) {
          ctx = new AudioContext();
          bus = ctx.createDynamicsCompressor();
          bus.connect(ctx.destination);
        }
        void ctx.resume().catch(() => {});
      } catch {
        // máy không có loa hoặc trình duyệt chặn: chơi không tiếng
      }
    },
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      try {
        localStorage.setItem(SLOT, on ? 'bat' : 'tat');
      } catch {
        // không lưu được thì chỉ có tác dụng lần này
      }
    },
    /** `near` từ 0 đến 1: súng người khác nghe nhỏ dần theo khoảng cách. */
    shot(gun: number, near = 1) {
      if (near <= 0.01) return;
      // mỗi phát ba lớp: tiếng nổ, tiếng laser và cú dội trầm
      const [bang, long, loud, high, low, deep] = SHOTS[gun]!;
      noise(bang, 240, long, loud * near);
      tone(high, low, long * 0.9, 0.07 * near, 'sawtooth');
      tone(deep, 38, long * 1.1, loud * 1.1 * near, 'sine');
    },
    slash: (near = 1) => near > 0.01 && noise(6500, 900, 0.13, 0.16 * near),
    toss: () => tone(300, 620, 0.12, 0.07, 'triangle'),
    boom(near = 1) {
      if (near <= 0.01) return;
      noise(1800, 60, 0.7, 0.5 * near);
      tone(130, 32, 0.6, 0.35 * near, 'sine');
    },
    /** Lấy được vật phẩm mạnh; và báo vừa có một cái ở giữa sân. */
    power() {
      [330, 494, 659, 988].forEach((f, i) => tone(f, f * 1.01, 0.2, 0.13, 'triangle', i * 0.06));
      noise(500, 5000, 0.35, 0.08);
    },
    appear: () => [784, 1175].forEach((f, i) => tone(f, f, 0.22, 0.08, 'sine', i * 0.12)),
    /** Khiên đỡ đòn. */
    clang: () => tone(980, 620, 0.12, 0.13, 'triangle'),
    /** Bệ nhảy hất lên. */
    spring(near = 1) {
      if (near <= 0.01) return;
      tone(170, 760, 0.28, 0.16 * near, 'triangle');
      noise(700, 3200, 0.22, 0.1 * near);
    },
    heal: () => [440, 554, 740].forEach((f, i) => tone(f, f, 0.13, 0.1, 'sine', i * 0.07)),
    /** Trúng đầu: thêm tiếng đanh. */
    head() {
      tone(2300, 1900, 0.12, 0.16, 'triangle');
      tone(3400, 2900, 0.16, 0.07, 'sine', 0.03);
    },
    /** Hạ được đối thủ; hạ liền `n` mạng thì tiếng leo cao dần. */
    kill(n: number) {
      const up = 1.122 ** (2 * Math.min(5, n - 1));
      noise(900, 70, 0.3, 0.3);
      [392, 587, 784].forEach((f, i) => tone(f * up, f * up, 0.16, 0.13, 'triangle', i * 0.06));
    },
    tick: (last: boolean) => tone(last ? 1320 : 880, last ? 1320 : 880, 0.09, 0.09, 'square'),
    heart() {
      tone(72, 40, 0.14, 0.4, 'sine');
      tone(62, 36, 0.16, 0.3, 'sine', 0.2);
    },
    hit: () => {
      tone(1300, 900, 0.07, 0.12, 'triangle');
      noise(1100, 140, 0.13, 0.26);
      tone(170, 60, 0.1, 0.16, 'sine');
    },
    hurt: () => tone(210, 70, 0.2, 0.2, 'square'),
    /** Nạp đạn trong `ms`: rút băng, lắp băng, kéo khóa nòng; mỗi súng một giọng. Khớp với động tác ở actors.ts. */
    load(gun: number, ms: number, near = 1) {
      if (near <= 0.01) return;
      const at = (k: number) => (k * ms) / 1000;
      const k = [1, 1.3, 0.72, 0.85][gun]!;
      const click = (when: number, hz: number, loud: number) => {
        noise(hz * 5, hz * 1.5, 0.05, loud * 1.6 * near, when);
        tone(hz, hz * 0.55, 0.05, loud * near, 'square', when);
      };
      click(at(0.2), 420 * k, 0.05);
      noise(1400, 500, 0.12, 0.07 * near, at(0.24));
      // hoa cải nhét từng viên
      if (gun === 2) for (const q of [0.34, 0.43, 0.52]) click(at(q), 300, 0.04);
      click(at(0.63), 260 * k, 0.09);
      click(at(0.76), 620 * k, 0.05);
      click(at(0.85), 480 * k, 0.08);
      // súng ngắm có thêm tiếng khóa nòng ngân
      if (gun === 3) tone(1500, 1100, 0.18, 0.03 * near, 'sine', at(0.85));
    },
    down: () => tone(420, 55, 0.6, 0.2, 'sawtooth'),
    win: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.16, 0.12, 'triangle', i * 0.09)),
  };
}
