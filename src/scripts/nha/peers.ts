/** Những khách khác đang ở trong phòng: hiện nhân vật của họ, đi lại mượt giữa các lần báo vị trí. */
import * as THREE from 'three';
import { Avatar } from './actors';
import { toLook } from './guest';
import type { Pick4, Place } from './guest';
import { HOME_X } from './office';
import { SPOTS } from './seats';

/** Vẽ người khác trễ một nhịp để luôn có hai mốc mà nối. */
const LATE = 170;
const MAX = 16;

interface Peer {
  body: Avatar;
  look: string;
  name: string;
  /** Các mốc đã nhận: lúc nhận, vị trí. */
  way: { t: number; p: Place }[];
  sit: number;
  /** Độ ngồi, 0 đến 1, và độ cao của ghế. */
  k: number;
  y: number;
}
const drop = (o: THREE.Object3D) =>
  o.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });

export function buildPeers(scene: THREE.Scene, shadow: boolean) {
  const group = new THREE.Group();
  scene.add(group);
  const all = new Map<string, Peer>();
  const left = (c: string) => {
    const o = all.get(c);
    if (!o) return;
    o.body.name('');
    group.remove(o.body.root);
    drop(o.body.root);
    all.delete(c);
  };
  const moved = (c: string, p: Place) => {
    const o = all.get(c);
    if (!o) return;
    const t = performance.now();
    const last = o.way.at(-1)!;
    // đứng yên một lúc rồi mới đi: đừng kéo dài bước đầu tiên
    if (t - last.t > 250) o.way.push({ t: t - 110, p: last.p });
    o.way.push({ t, p });
    if (o.way.length > 20) o.way.shift();
    o.sit = p[4];
  };
  return {
    group,
    moved,
    left,
    came(c: string, name: string, look: Pick4, p: Place) {
      const o = all.get(c);
      const dress = look.join();
      if (o) {
        if (o.look !== dress) o.body.dress(toLook(look));
        if (o.name !== name) o.body.name(name);
        Object.assign(o, { look: dress, name });
        return moved(c, p);
      }
      if (all.size >= MAX) return;
      const body = new Avatar(toLook(look), shadow && all.size < 5);
      body.name(name);
      group.add(body.root);
      const way = [{ t: performance.now() - LATE, p }];
      all.set(c, { body, look: dress, name, way, sit: p[4], k: 0, y: 0 });
    },
    clear: () => [...all.keys()].forEach(left),
    get size() {
      return all.size;
    },
    /** Ghế này đang có người ngồi. */
    taken: (seat: number) => [...all.values()].some((o) => o.sit === seat),
    tick(dt: number, names: boolean) {
      const now = performance.now() - LATE;
      for (const o of all.values()) {
        while (o.way.length > 1 && o.way[1]!.t <= now) o.way.shift();
        const [a, b] = o.way;
        const k = b ? THREE.MathUtils.clamp((now - a!.t) / (b.t - a!.t), 0, 1) : 0;
        const p = a!.p;
        const q = b?.p ?? p;
        const { position: at, rotation: r } = o.body.root;
        const x = HOME_X + p[0] + (q[0] - p[0]) * k;
        const y = p[1] + (q[1] - p[1]) * k;
        const z = p[2] + (q[2] - p[2]) * k;
        const speed = at.x ? Math.hypot(x - at.x, z - at.z) / Math.max(dt, 1e-3) : 0;
        at.set(x, y, z);
        r.y = p[3] + Math.atan2(Math.sin(q[3] - p[3]), Math.cos(q[3] - p[3])) * k;
        const seat = SPOTS.find((s) => s.id === q[4]);
        o.k = THREE.MathUtils.damp(o.k, seat && speed < 1 ? 1 : 0, 9, dt);
        if (seat) o.y = seat.y;
        o.body.walk(Math.min(7, speed), dt);
        o.body.jump(THREE.MathUtils.smoothstep(y, 0, 0.5));
        o.body.carry(o.k < 0.5);
        if (o.k > 0.02) o.body.sit(o.k, o.y);
        o.body.showName(names);
      }
    },
  };
}
