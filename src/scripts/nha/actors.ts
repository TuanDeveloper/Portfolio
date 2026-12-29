/** Nhân vật của khách, người đi bộ và robot dẫn đường. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture, font } from './kit';

export interface Look {
  top: number;
  pants: number;
  hair: number;
  skin: number;
  bag?: number;
  /** Kiểu tóc theo thứ tự LOOKS.style trong guest.ts. */
  style?: number;
}
export class Avatar {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private legs: THREE.Group[] = [];
  private arms: THREE.Group[] = [];
  private bag = new THREE.Group();
  private phase = 0;
  private pace = 0;
  private skins: Record<'top' | 'pants' | 'hair' | 'skin' | 'bag', THREE.MeshStandardMaterial>;
  /** Phần tóc riêng của từng kiểu. */
  private hairs: THREE.Group[] = [];
  private tag?: THREE.Sprite;
  /** Món đang cầm trong tay. */
  item?: THREE.Group;

  constructor(look: Look, shadow = true) {
    const mat = (c: number, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const top = mat(look.top);
    const skin = mat(look.skin, 0.6);
    const pants = mat(look.pants);
    const hair = mat(look.hair, 0.5);
    const shoe = mat(0xf4f6fa, 0.5);
    const bag = mat(look.bag ?? 0xff5a2e);
    this.skins = { top, pants, hair, skin, bag };
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = shadow;
      return o;
    };
    this.root.add(this.body);
    const torso = put(new THREE.CapsuleGeometry(0.25, 0.3, 6, 16), top, 0, 0.93, 0);
    torso.scale.z = 0.85;
    const head = put(new THREE.SphereGeometry(0.31, 28, 22), skin, 0, 1.55, 0.02);
    head.scale.set(1, 0.98, 0.96);
    const cap = put(
      new THREE.SphereGeometry(0.335, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hair,
      0,
      1.58,
      -0.02,
    );
    cap.rotation.x = -0.38;
    const hood = put(new THREE.TorusGeometry(0.2, 0.075, 10, 22), top, 0, 1.25, -0.03);
    hood.rotation.x = Math.PI / 2 + 0.25;
    this.body.add(torso, head, cap, hood);
    this.hairs = [0, 1, 2, 3].map(() => new THREE.Group());
    this.body.add(...this.hairs);
    const [, long, bun, hat] = this.hairs;
    const mane = put(new THREE.CapsuleGeometry(0.25, 0.3, 6, 18), hair, 0, 1.33, -0.15);
    mane.scale.set(1.12, 1, 0.62);
    long!.add(mane);
    for (const s of [-1, 1]) {
      const lock = put(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), hair, s * 0.285, 1.42, 0.04);
      lock.rotation.z = s * 0.08;
      long!.add(lock);
    }
    bun!.add(put(new THREE.SphereGeometry(0.15, 18, 14), hair, 0, 1.97, -0.14));
    const dome = put(
      new THREE.SphereGeometry(0.352, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      top,
      0,
      1.62,
      -0.01,
    );
    dome.rotation.x = -0.16;
    const brim = put(new THREE.CylinderGeometry(0.26, 0.26, 0.035, 26), top, 0, 1.68, 0.27);
    brim.rotation.x = 0.1;
    hat!.add(dome, brim);
    const eye = new THREE.MeshBasicMaterial({ color: 0x14161f });
    for (const s of [-1, 1]) {
      const e = put(new THREE.SphereGeometry(0.036, 10, 10), eye, s * 0.115, 1.53, 0.305);
      e.scale.y = 1.35;
      e.castShadow = false;
      const leg = new THREE.Group();
      leg.position.set(s * 0.125, 0.62, 0);
      const foot = put(new RoundedBoxGeometry(0.17, 0.12, 0.29, 2, 0.05), shoe, 0, -0.55, 0.05);
      leg.add(put(new THREE.CapsuleGeometry(0.1, 0.34, 4, 10), pants, 0, -0.24, 0), foot);
      const arm = new THREE.Group();
      arm.position.set(s * 0.29, 1.14, 0);
      arm.rotation.z = s * 0.16;
      arm.add(
        put(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), top, 0, -0.2, 0),
        put(new THREE.SphereGeometry(0.08, 10, 10), skin, 0, -0.44, 0),
      );
      this.legs.push(leg);
      this.arms.push(arm);
      this.body.add(e, leg, arm);
    }
    if (look.bag) {
      this.body.add(this.bag);
      this.bag.add(put(new RoundedBoxGeometry(0.4, 0.46, 0.2, 3, 0.07), bag, 0, 0.98, -0.29));
      const strip = put(
        new THREE.BoxGeometry(0.24, 0.045, 0.02),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7cc1fe).multiplyScalar(2.2) }),
        0,
        1.05,
        -0.395,
      );
      strip.castShadow = false;
      this.bag.add(strip);
    }
    this.dress(look);
  }
  /** Đổi màu áo, tóc, da và kiểu tóc. */
  dress(look: Look) {
    for (const k of ['top', 'pants', 'hair', 'skin', 'bag'] as const)
      if (look[k] !== undefined) this.skins[k].color.set(look[k]);
    this.hairs.forEach((h, i) => (h.visible = i === (look.style ?? 0)));
  }
  /** Bảng tên trên đầu; để trống thì bỏ. `through`: nhìn thấy cả khi bị vật khác che. */
  name(text: string, through = true, edge = '#4fe0ff') {
    if (this.tag) {
      this.root.remove(this.tag);
      this.tag.material.map!.dispose();
      this.tag.material.dispose();
      this.tag = undefined;
    }
    if (!text) return;
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = font(76);
    const w = Math.ceil(pen.measureText(text).width) + 76;
    const map = canvasTexture(w, 124, (g) => {
      g.fillStyle = '#0d1440';
      g.strokeStyle = edge;
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(4, 4, w - 8, 116, 56);
      g.fill();
      g.stroke();
      g.font = font(76);
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.fillText(text, w / 2, 87);
    });
    const m = new THREE.SpriteMaterial({ map, depthTest: !through, depthWrite: false });
    m.color.setScalar(0.8);
    this.tag = new THREE.Sprite(m);
    this.tag.scale.set((0.38 * w) / 124, 0.38, 1);
    this.tag.position.y = 2.42;
    this.tag.renderOrder = 5;
    this.root.add(this.tag);
  }
  /** Giơ tay khi đang trên không, `k` từ 0 đến 1; gọi sau walk. */
  jump(k: number) {
    this.arms.forEach((a, i) => {
      a.rotation.z = (i ? 1 : -1) * (0.16 + 1.9 * k);
      a.rotation.x *= 1 - k;
    });
    this.legs.forEach((l, i) => (l.rotation.x += ((i ? -0.35 : 0.5) - l.rotation.x) * k));
  }
  showName(on: boolean) {
    if (this.tag) this.tag.visible = on;
  }
  /** Ngồi xuống: `k` từ 0 (đứng) đến 1 (ngồi hẳn), `y` là độ cao so với lúc đứng. */
  sit(k = 1, y = -0.12) {
    this.legs.forEach((l) => (l.rotation.x = -1.45 * k));
    this.arms.forEach((a) => (a.rotation.x = -0.95 * k));
    this.body.position.y = y * k;
    this.body.rotation.x = 0;
  }
  /** Đưa một món đồ vào tay phải (gốc ở vai, mũi hướng về z dương); trả về món đang cầm. */
  hold(item: THREE.Group) {
    const was = this.item;
    if (was) this.body.remove(was);
    this.item = item;
    item.position.set(-0.23, 1.14, 0);
    this.body.add(item);
    return was;
  }
  /**
   * Giơ món đang cầm về phía trước, ngước theo `pitch`; gọi sau walk và jump.
   * `swing` từ 0 đến 1 là chém ngang từ phải sang trái rồi về, bỏ trống là cầm súng hai tay.
   * `load` từ 0 đến 1 là đang nạp đạn: đưa súng sang phải cho khỏi khuất sau đầu, tay trái xuống hông lấy băng mới rồi lắp vào.
   */
  aim(pitch: number, swing?: number, load?: number) {
    const [right, left] = this.arms;
    const wave = swing === undefined ? 0 : Math.sin(swing * Math.PI) * 1.8 - 0.8;
    const { smoothstep } = THREE.MathUtils;
    const k = load ?? 0;
    const tilt = smoothstep(k, 0, 0.14) * (1 - smoothstep(k, 0.86, 1));
    const reach = smoothstep(k, 0.22, 0.36) * (1 - smoothstep(k, 0.48, 0.62));
    // lắp xong thì kéo khóa nòng: súng giật nhẹ
    const rack = Math.sin(smoothstep(k, 0.74, 0.86) * Math.PI) * 0.16;
    const up = -pitch - tilt * 0.12 - rack;
    this.item?.rotation.set(up, wave - tilt * 0.85, tilt * -0.35, 'YXZ');
    right!.rotation.set(up - Math.PI / 2, wave - tilt * 0.85, 0, 'YXZ');
    if (swing === undefined)
      left!.rotation.set((-1.42 - pitch) * (1 - reach) - 0.25 * reach, 0, -0.72 + 0.6 * reach);
  }
  /** Làm mờ cả người lẫn món đang cầm: 1 là rõ như thường, 0 là không thấy. */
  fade(k: number) {
    this.body.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.Material;
      if (m.transparent !== k < 1) {
        m.transparent = k < 1;
        m.needsUpdate = true;
      }
      m.opacity = k;
    });
  }
  /** Giơ hai tay ăn mừng, `t` là giây; gọi sau walk. */
  cheer(t: number) {
    this.jump(1);
    this.arms.forEach((a, i) => (a.rotation.z += (i ? 1 : -1) * Math.sin(t * 7) * 0.18));
  }
  /** Mũi của món đang cầm, cách vai `far` mét, theo toạ độ của cảnh. */
  tip(to: THREE.Vector3, far: number) {
    this.item?.updateWorldMatrix(true, false);
    return this.item ? this.item.localToWorld(to.set(0, 0.08, far)) : to.copy(this.root.position);
  }
  /** Trả bộ nhớ card đồ họa khi bỏ hẳn nhân vật. */
  free() {
    this.name('');
    this.root.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
  /** Cất ba lô khi ngồi tựa ghế. */
  carry(on: boolean) {
    this.bag.visible = on;
  }
  /** `speed` mét/giây. */
  walk(speed: number, dt: number) {
    this.pace += (Math.min(1, speed / 5) - this.pace) * Math.min(1, dt * 10);
    this.phase += dt * (5 + speed * 1.15);
    const s = Math.sin(this.phase) * 0.85 * this.pace;
    this.legs[0]!.rotation.x = s;
    this.legs[1]!.rotation.x = -s;
    this.arms[0]!.rotation.x = -s * 0.8;
    this.arms[1]!.rotation.x = s * 0.8;
    this.body.position.y =
      Math.abs(Math.cos(this.phase)) * 0.07 * this.pace +
      Math.sin(this.phase * 0.35) * 0.012 * (1 - this.pace);
    this.body.rotation.x = 0.1 * this.pace;
  }
}

export class Robot {
  readonly root = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private ring: THREE.Mesh;
  private happy = 0;

  constructor() {
    const white = new THREE.MeshStandardMaterial({
      color: 0xeaf1ff,
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0x20304f,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a1020, roughness: 0.15 });
    const glow = (c: number, k: number) =>
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 24), white);
    head.scale.set(1.12, 0.94, 1);
    head.castShadow = true;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), dark);
    face.scale.set(1.02, 0.72, 0.6);
    face.position.z = 0.2;
    this.root.add(head, face);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.07, 4, 10), glow(0x7cc1fe, 2.6));
      e.position.set(s * 0.115, 0.01, 0.385);
      this.eyes.push(e);
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 18), white);
      ear.rotation.z = Math.PI / 2;
      ear.position.x = s * 0.42;
      this.root.add(e, ear);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 6), white);
    stem.position.y = 0.42;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), glow(0xff6a3d, 2.4));
    tip.position.y = 0.55;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 8, 36), glow(0x7058fd, 2.6));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = -0.44;
    this.root.add(stem, tip, this.ring);
  }
  cheer() {
    this.happy = 1.2;
  }
  tick(t: number, dt: number) {
    this.happy = Math.max(0, this.happy - dt);
    const blink = t % 3.7 < 0.13 ? 0.12 : 1;
    this.eyes.forEach((e) => (e.scale.y = blink));
    this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
    this.root.rotation.z = Math.sin(t * 1.7) * 0.06;
    this.root.rotation.x = this.happy ? Math.sin(this.happy * 14) * 0.25 : 0;
  }
}
