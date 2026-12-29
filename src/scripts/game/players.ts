/** Nhân vật trong trận: người khác đi mượt giữa các tin của máy chủ, robot có màu riêng, ai bị hạ thì ngã xuống. */
import * as THREE from 'three';
import { BODY } from '../../../khach/src/san.js';
import { Avatar } from '../nha/actors';
import type { Look } from '../nha/actors';
import { toLook } from '../nha/guest';
import { beam, CYAN } from '../nha/scifi';
import type { San } from './arena';
import type { Face, Row, Spot } from './net';
import { model, POWER_GLOW, scrap, TIP } from './weapons';

/** Một nhát chém kéo dài chừng này (giây). */
const CUT = 0.32;

const BOTS: Record<string, number> = {
  'Robot Cam': 0xff7a3d,
  'Robot Xanh': 0x2f9bff,
  'Robot Tím': 0x9a5bff,
  'Robot Vàng': 0xf0b429,
  'Robot Hồng': 0xff5fa2,
  'Robot Lục': 0x2fbf71,
  'Robot Bạc': 0x9fb0d8,
  'Trùm Robot': 0xe0263c,
};
/** Màu áo của hai đội, theo thứ tự TEAMS. */
export const SIDES = [0x2f7bff, 0xff6a2d];
export const robot = (name: string): Look => {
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
  /** Vòng sáng của vật phẩm mạnh đang có, theo thứ tự POWERS, và các dấu hiệu máy chủ báo. */
  rings: THREE.Mesh[];
  marks: number;
  /** Giật lùi vì trúng đòn, 1 giảm về 0. */
  jolt: number;
  /** Súng vừa giật, 1 giảm về 0. */
  kick: number;
  /** Đang cầm dao trong tay (chỉ mình thấy của mình), và thời gian còn lại của nhát chém. */
  blade: boolean;
  cut: number;
  /** Món trong tay: số thứ tự súng, hoặc -1 là dao. */
  kind: number;
  /** Món đang vẽ (gồm cả màu), và băng đạn của nó. */
  shown: string;
  mag?: THREE.Object3D;
  /** Đang nạp đạn tới đâu, 0 đến 1 (-1 là không nạp), và nạp hết bao lâu (giây). */
  load: number;
  span: number;
}

/** Nòng súng hất lên bao nhiêu mỗi phát (radian), theo thứ tự GUNS. */
const KICK = [0.16, 0.08, 0.42, 0.5];
/** Lúc băng cũ rời súng và lúc băng mới bắt đầu vào, theo tiến độ nạp. */
const OUT = 0.2;
const IN = 0.5;

export function buildCrowd(
  scene: THREE.Scene,
  shadow: boolean,
  /** Băng đạn cũ rơi ra ở chỗ này. */
  drop: (at: THREE.Vector3, gun: number) => void,
  map: () => San,
) {
  const spot = new THREE.Vector3();
  const all = new Map<number, One>();
  const bubble = new THREE.SphereGeometry(1, 24, 16);
  const hoop = new THREE.TorusGeometry(0.62, 0.03, 6, 36).rotateX(Math.PI / 2);
  const remove = (id: number) => {
    const o = all.get(id);
    if (!o) return;
    scene.remove(o.body.root);
    all.delete(id);
    o.body.free();
  };
  /** Đổi món trong tay cho khớp với súng đang mang hoặc dao. */
  const equip = (o: One) => {
    const kind = o.blade || o.cut > 0 ? -1 : o.gun;
    const want = `${kind},${o.skin}`;
    if (want === o.shown) return;
    o.shown = want;
    o.kind = kind;
    const was = o.body.hold(model(kind, o.skin));
    if (was) scrap(was);
    o.mag = o.body.item!.getObjectByName('mag');
    if (o.mag) o.mag.userData.y = o.mag.position.y;
  };
  /** Tiến độ nạp đạn và chỗ của băng đạn. */
  const refill = (o: One, dt: number) => {
    const was = o.load;
    if (was >= 0) o.load += dt / o.span;
    if (o.load >= 1 || o.hp <= 0) o.load = -1;
    if (!o.mag) return;
    const k = o.load;
    if (was < OUT && k >= OUT) drop(o.mag.getWorldPosition(spot), o.gun);
    o.mag.visible = k < OUT || k > IN;
    const off = k > IN ? 1 - THREE.MathUtils.smoothstep(k, IN, 0.64) : 0;
    o.mag.position.y = (o.mag.userData.y as number) - off * 0.3;
  };
  /** Dáng người theo chỗ đứng và hướng nhìn. */
  const pose = (o: One, p: Spot, speed: number, dt: number) => {
    const { root } = o.body;
    root.position.set(p[0], p[1], p[2]);
    root.rotation.y = p[3];
    [, , , o.yaw, o.pitch] = p;
    o.body.walk(Math.min(7, speed), dt);
    o.body.jump(THREE.MathUtils.smoothstep(p[1] - map().under(p[0], p[2], BODY.r, p[1]), 0, 0.5));
    o.cut = Math.max(0, o.cut - dt);
    equip(o);
    refill(o, dt);
    if (o.kind < 0) o.body.aim(p[4], 1 - o.cut / CUT);
    else o.body.aim(p[4] + o.kick * KICK[o.gun]!, undefined, Math.max(0, o.load));
    o.kick = Math.max(0, o.kick - dt * 9);
    o.fall = o.hp > 0 ? 0 : Math.min(1, o.fall + dt * 3);
    o.jolt = Math.max(0, o.jolt - dt * 6);
    root.rotation.x = -o.fall * 1.45 - o.jolt * 0.22;
    root.visible = o.fall < 1;
    o.shield.visible = o.safe && o.hp > 0;
    o.rings.forEach((r, i) => (r.visible = o.hp > 0 && !!(o.marks & (2 << i))));
  };
  return {
    all,
    remove,
    clear: () => [...all.keys()].forEach(remove),
    /** `teams`: áo theo màu đội thay cho màu khách chọn. */
    add(f: Face, mine: boolean, teams = false) {
      remove(f.id);
      const look = f.bot ? robot(f.name) : toLook(f.look);
      if (teams) look.top = look.bag = SIDES[f.team]!;
      const body = new Avatar(look, shadow);
      // tên không hiện xuyên tường, nếu không thì nấp cũng bị thấy
      if (!mine) body.name(f.name, false, teams ? `#${SIDES[f.team]!.toString(16)}` : undefined);
      const shield = new THREE.Mesh(bubble, beam(CYAN, 0.16));
      shield.scale.set(0.75, 1.15, 0.75);
      shield.position.y = 1;
      // mỗi loại một độ cao: gấp đôi ngang hông, khiên ngang ngực, chạy nhanh sát chân
      const rings = POWER_GLOW.map((color, i) => {
        const r = new THREE.Mesh(hoop, beam(color, 0.75));
        r.position.y = [0.72, 1.12, 0.12][i]!;
        return r;
      });
      body.root.add(shield, ...rings);
      body.root.rotation.order = 'YXZ';
      scene.add(body.root);
      const o: One = {
        ...f,
        body,
        shield,
        rings,
        marks: 0,
        color: mine && !teams ? 0x4fe0ff : look.top,
        hp: 100,
        safe: false,
        yaw: 0,
        pitch: 0,
        way: [],
        fall: 0,
        jolt: 0,
        kick: 0,
        blade: false,
        cut: 0,
        kind: -2,
        shown: '',
        load: -1,
        span: 1,
      };
      equip(o);
      all.set(f.id, o);
    },
    /** Tin định kỳ của máy chủ. */
    news(at: number, list: Row[]) {
      for (const [id, x, y, z, yaw, pitch, hp, marks] of list) {
        const o = all.get(id);
        if (!o) continue;
        o.hp = hp;
        o.safe = !!(marks & 1);
        o.marks = marks;
        o.way.push({ at, p: [x, y, z, yaw, pitch] });
        if (o.way.length > 40) o.way.shift();
      }
    },
    /** Hồi sinh ở chỗ khác: bỏ các mốc cũ để không trượt ngang sân. */
    respawn(id: number, p: Spot, at: number, gun: number) {
      const o = all.get(id);
      if (o)
        Object.assign(o, { hp: 100, marks: 0, fall: 0, jolt: 0, load: -1, gun, way: [{ at, p }] });
    },
    /** Ra một nhát chém. */
    slash(o: One) {
      o.cut = CUT;
    },
    /** Bắt đầu nạp đạn, xong sau `ms`. */
    reload(o: One, ms: number) {
      Object.assign(o, { load: 0, span: ms / 1000 });
    },
    /** Đầu nòng súng. */
    muzzle: (o: One, to: THREE.Vector3) => o.body.tip(to, TIP[Math.max(0, o.kind)]!),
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
