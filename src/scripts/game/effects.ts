/** Tia laser, tia lửa và âm thanh của phòng game. Âm thanh tạo bằng Web Audio nên không phải tải file nào. */
import * as THREE from 'three';
import { haloMap } from '../nha/kit';

export function buildEffects(scene: THREE.Scene) {
  // ---------- tia laser ----------
  const beam = new THREE.CylinderGeometry(0.022, 0.022, 1, 6).rotateX(Math.PI / 2);
  const rays = Array.from({ length: 24 }, () => {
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
  const dots = Array.from({ length: 90 }, () => {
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
  return {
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
    burst(at: THREE.Vector3, color: number) {
      dot(at, color, 3.2, 0.3);
      for (let i = 0; i < 16; i++) dot(at, i % 3 ? color : 0xffffff, 0.4, 0.7, 4.5);
    },
    tick(dt: number) {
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
export function buildSound() {
  let ctx: AudioContext | undefined;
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
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + s);
  };
  return {
    /** Trình duyệt chỉ cho phát tiếng sau khi khách bấm vào trang. */
    wake() {
      try {
        ctx ??= new AudioContext();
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
    shot: (near = 1) => tone(880, 170, 0.12, 0.09 * near, 'sawtooth'),
    hit: () => tone(1300, 900, 0.07, 0.12, 'triangle'),
    hurt: () => tone(210, 70, 0.2, 0.2, 'square'),
    load: () => {
      tone(320, 420, 0.07, 0.09, 'triangle');
      tone(460, 620, 0.08, 0.09, 'triangle', 0.16);
    },
    down: () => tone(420, 55, 0.6, 0.2, 'sawtooth'),
    win: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.16, 0.12, 'triangle', i * 0.09)),
  };
}
