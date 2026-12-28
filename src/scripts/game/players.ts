/** Nhân vật trong trận: người khác đi mượt giữa các tin của máy chủ, robot có màu riêng, ai bị hạ thì ngã xuống. */
import * as THREE from 'three';
import { Avatar } from '../nha/actors';
import type { Look } from '../nha/actors';
import { toLook } from '../nha/guest';
import { beam, CYAN } from '../nha/scifi';
import type { Face, Row, Spot } from './net';

const BOTS: Record<string, number> = {
  'Robot Cam': 0xff7a3d,
  'Robot Xanh': 0x2f9bff,
  'Robot Tím': 0x9a5bff,
};
const robot = (name: string): Look => {
  const c = BOTS[name] ?? 0xff7a3d;
  return { style: 3, top: c, hair: 0x1a2350, skin: 0xc4cde8, pants: 0x34427c, bag: c };
};

export interface One extends Face {
  body: Avatar;
  color: number;
  hp: number;
  safe: boolean;
  yaw: number;
  pitch: number;
  /** Các mốc đã nhận, cũ trước mới sau. */
  way: { at: number; p: Spot }[];
  /** Độ ngã khi bị hạ, 0 đến 1. */
  fall: number;
  shield: THREE.Mesh;
}

export function buildCrowd(scene: THREE.Scene, shadow: boolean) {
  const all = new Map<number, One>();
  const bubble = new THREE.SphereGeometry(1, 24, 16);
  const remove = (id: number) => {
    const o = all.get(id);
    if (!o) return;
    scene.remove(o.body.root);
    all.delete(id);
    o.body.free();
  };
  /** Dáng người theo chỗ đứng và hướng nhìn. */
  const pose = (o: One, p: Spot, speed: number, dt: number) => {
    const { root } = o.body;
    root.position.set(p[0], p[1], p[2]);
    root.rotation.y = p[3];
    [, , , o.yaw, o.pitch] = p;
    o.body.walk(Math.min(7, speed), dt);
    o.body.jump(THREE.MathUtils.smoothstep(p[1], 0, 0.5));
    o.body.aim(p[4]);
    o.fall = o.hp > 0 ? 0 : Math.min(1, o.fall + dt * 3);
    root.rotation.x = -o.fall * 1.45;
    root.visible = o.fall < 1;
    o.shield.visible = o.safe && o.hp > 0;
  };
  return {
    all,
    remove,
    clear: () => [...all.keys()].forEach(remove),
    add(f: Face, mine: boolean) {
      remove(f.id);
      const look = f.bot ? robot(f.name) : toLook(f.look);
      const body = new Avatar(look, shadow);
      body.aim(0);
      // tên không hiện xuyên tường, nếu không thì nấp cũng bị thấy
      if (!mine) body.name(f.name, false);
      const shield = new THREE.Mesh(bubble, beam(CYAN, 0.16));
      shield.scale.set(0.75, 1.15, 0.75);
      shield.position.y = 1;
      body.root.add(shield);
      body.root.rotation.order = 'YXZ';
      scene.add(body.root);
      const o: One = {
        ...f,
        body,
        shield,
        color: mine ? 0x4fe0ff : look.top,
        hp: 100,
        safe: false,
        yaw: 0,
        pitch: 0,
        way: [],
        fall: 0,
      };
      all.set(f.id, o);
    },
    /** Tin định kỳ của máy chủ. */
    news(at: number, list: Row[]) {
      for (const [id, x, y, z, yaw, pitch, hp, safe] of list) {
        const o = all.get(id);
        if (!o) continue;
        o.hp = hp;
        o.safe = !!safe;
        o.way.push({ at, p: [x, y, z, yaw, pitch] });
        if (o.way.length > 40) o.way.shift();
      }
    },
    /** Hồi sinh ở chỗ khác: bỏ các mốc cũ để không trượt ngang sân. */
    respawn(id: number, p: Spot, at: number) {
      const o = all.get(id);
      if (o) Object.assign(o, { hp: 100, fall: 0, way: [{ at, p }] });
    },
    pose,
    /** Vẽ người khác ở thời điểm `now` (giờ máy chủ, đã lùi một nhịp). */
    tick(now: number, dt: number, me: number) {
      for (const o of all.values()) {
        if (o.id === me || !o.way.length) continue;
        while (o.way.length > 1 && o.way[1]!.at <= now) o.way.shift();
        const [a, b] = o.way;
        const k = b ? THREE.MathUtils.clamp((now - a!.at) / (b.at - a!.at), 0, 1) : 0;
        const p = a!.p;
        const q = b?.p ?? p;
        const mix = (i: number) => p[i]! + (q[i]! - p[i]!) * k;
        const turn = q[3] - p[3];
        const yaw = p[3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
        const speed = b ? (Math.hypot(q[0] - p[0], q[2] - p[2]) / (b.at - a!.at)) * 1000 : 0;
        pose(o, [mix(0), mix(1), mix(2), yaw, mix(4)], speed, dt);
      }
    },
  };
}
export type Crowd = ReturnType<typeof buildCrowd>;
