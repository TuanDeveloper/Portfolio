/** Dựng hình đấu trường theo bản đồ trong khach/src/san.js: sửa vật cản ở đó, hình ở đây tự đổi theo. */
import * as THREE from 'three';
import { BLOCKS, FIELD } from '../../../khach/src/san.js';
import { Baker, pool, sign } from '../nha/kit';
import { nightView } from '../nha/paint';
import { CYAN, deck, hexWall, INK, ORANGE, STEEL } from '../nha/scifi';

const HIGH = 4.6;
/** Vỏ vật cản thấp: sáng vừa phải, trắng hẳn thì loá mắt khi đứng sát. */
const PALE = 0x8f9cc8;
/** Làm dịu thành phố phía xa để không lấn đối thủ. */
export const DUSK = 0xb0b0b0;

export function buildArena(shadow: boolean) {
  const group = new THREE.Group();
  const b = new Baker();
  const w = FIELD.x * 2;
  const d = FIELD.z * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), deck(w, d));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = shadow;
  group.add(floor);

  // bốn bức tường, sau tường là thành phố đêm
  const city = nightView();
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 1;
    const long = side ? d : w;
    const far = side ? FIELD.x : FIELD.z;
    const ry = (i * Math.PI) / 2;
    const at = (o: THREE.Object3D, y: number, out: number) => {
      o.rotation.y = ry + Math.PI;
      o.position.set(Math.sin(ry) * (far + out), y, Math.cos(ry) * (far + out));
      group.add(o);
      return o;
    };
    at(hexWall(long, HIGH, 3 + i), HIGH / 2, 0);
    at(
      new THREE.Mesh(
        new THREE.PlaneGeometry(92, 38),
        new THREE.MeshBasicMaterial({ map: city, color: DUSK, fog: false }),
      ),
      17,
      28,
    );
    const name = sign('Nhà của Tuấn', 1.1, side ? '#ffb08a' : '#a8f0ff', 0.95);
    at(name, 3, -0.06);
    b.at(Math.sin(ry) * far, 0, Math.cos(ry) * far, ry + Math.PI);
    b.box(long, 0.3, 0.1, INK, 0, 0.15, 0.05);
    b.box(long, 0.05, 0.04, CYAN, 0, 0.33, 0.1, {}, 1.1);
    b.box(long + 0.4, 0.3, 0.5, STEEL, 0, HIGH + 0.1, 0);
    b.box(long, 0.06, 0.05, side ? ORANGE : CYAN, 0, HIGH, 0.27, {}, 1.2);
    b.at(0, 0, 0);
  }

  // vật cản: cao thì vỏ thép viền xanh, thấp thì vỏ nhạt viền cam để biết là bắn qua được
  for (const k of BLOCKS) {
    const [x, z, bw, bd, h] = [k.x, k.z, k.hw * 2, k.hd * 2, k.h];
    const low = h < 1.4;
    const c = low ? ORANGE : CYAN;
    b.soft(bw, h, bd, 0.07, low ? PALE : STEEL, x, h / 2, z);
    b.box(bw + 0.02, 0.12, bd + 0.02, INK, x, 0.1, z);
    b.box(bw + 0.03, 0.05, bd + 0.03, c, x, h - 0.18, z, {}, 1.1);
    if (low) continue;
    b.box(bw + 0.03, 0.05, bd + 0.03, c, x, 0.3, z, {}, 1.1);
    for (const s of [-1, 1]) {
      b.box(bw * 0.72, h - 1, 0.03, 0x24306a, x, h / 2, z + s * (k.hd + 0.005));
      b.box(0.03, h - 1, bd * 0.72, 0x24306a, x + s * (k.hw + 0.005), h / 2, z);
    }
  }
  b.build(group);
  for (const [x, z, c] of [
    [-13, 0, CYAN],
    [13, 0, ORANGE],
    [0, -10.5, CYAN],
    [0, 10.5, ORANGE],
  ] as const)
    group.add(pool(c, 4, x, z, 0.35));

  group.add(new THREE.HemisphereLight(0xe2e8ff, 0x5a5480, 2.9));
  const moon = new THREE.DirectionalLight(0xfff1e4, 2.3);
  moon.position.set(-12, 26, 9);
  moon.castShadow = shadow;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, far: 70 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.04;
  group.add(moon);
  return group;
}
