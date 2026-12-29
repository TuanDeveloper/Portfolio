/** Màn kết thúc trận: bục ba người đứng đầu, dựng trong một cảnh riêng để không đụng tới sân đấu. */
import * as THREE from 'three';
import { Avatar } from '../nha/actors';
import { canvasTexture, font, pool } from '../nha/kit';
import { toLook } from '../nha/guest';
import type { Face } from './net';
import { robot, SIDES } from './players';

/** Chỗ đứng và độ cao của hạng nhất, nhì, ba. */
const STEPS = [
  { x: 0, h: 1.15, tone: 0x4a57a8 },
  { x: -1.7, h: 0.75, tone: 0x3c478c },
  { x: 1.7, h: 0.45, tone: 0x323c78 },
];

export function buildPodium(still: boolean) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f24);
  scene.fog = new THREE.Fog(0x0b0f24, 9.5, 19);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const key = new THREE.DirectionalLight(0xfff1df, 2.6);
  key.position.set(-3, 6, 7);
  const rim = new THREE.DirectionalLight(0x5f8bff, 2.2);
  rim.position.set(4, 4, -6);
  scene.add(new THREE.HemisphereLight(0xc6d2ff, 0x2a2f5c, 1.7), key, rim);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1b2350, roughness: 0.6 }),
  );
  scene.add(floor, pool(0x5a78ff, 5, 0, 0.4, 0.5));
  STEPS.forEach(({ x, h, tone }, i) => {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, h, 1.3),
      new THREE.MeshStandardMaterial({ color: tone, roughness: 0.55 }),
    );
    block.position.set(x, h / 2, 0);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.035, 1.32),
      new THREE.MeshBasicMaterial({ color: [0xffc14f, 0xb9c6f2, 0xff8a52][i] }),
    );
    top.position.set(x, h, 0);
    const size = Math.min(h * 0.8, 0.7);
    const no = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        transparent: true,
        map: canvasTexture(128, 128, (g) => {
          g.font = font(112);
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = '#fff';
          g.fillText(String(i + 1), 64, 70);
        }),
      }),
    );
    no.position.set(x, h / 2, 0.66);
    scene.add(block, top, no);
  });
  let stand: Avatar[] = [];
  let time = 0;
  const hide = () => {
    for (const a of stand) {
      scene.remove(a.root);
      a.free();
    }
    stand = [];
  };
  return {
    scene,
    camera,
    get on() {
      return stand.length > 0;
    },
    hide,
    /** Xếp theo thứ hạng; `label` là dòng chữ trên đầu. */
    show(
      list: (Pick<Face, 'name' | 'look' | 'bot' | 'team'> & { label: string })[],
      teams: boolean,
    ) {
      hide();
      time = 0;
      stand = list.slice(0, STEPS.length).map((f, i) => {
        const look = f.bot ? robot(f.name) : toLook(f.look);
        if (teams) look.top = look.bag = SIDES[f.team]!;
        const a = new Avatar(look, false);
        a.root.position.set(STEPS[i]!.x, STEPS[i]!.h + 0.02, 0);
        a.root.rotation.y = -STEPS[i]!.x * 0.12;
        a.name(f.label, true, ['#ffc14f', '#b9c6f2', '#ff8a52'][i]);
        // người hai bên cao thấp khác nhau nên tên không chồng, chỉ cần nhỏ lại khi tên dài
        const tag = a.root.children.at(-1)!;
        const k = Math.min(1, 1.75 / tag.scale.x);
        tag.scale.multiplyScalar(k);
        scene.add(a.root);
        return a;
      });
    },
    /** Đặt bục sang trái (màn hình ngang) hoặc lên trên (màn hình dọc) để chừa chỗ cho bảng số liệu. */
    size(w: number, h: number) {
      const wide = w > h;
      camera.aspect = w / h;
      // màn hình thấp: lùi thêm để tên của người thắng không chạm đồng hồ
      const low = wide && h < 480;
      camera.fov = low ? 38 : wide ? 34 : 62;
      camera.position.set(0, 2.1, 9.2);
      camera.lookAt(0, low ? 2.05 : 1.75, 0);
      if (wide) camera.setViewOffset(w, h, w * 0.17, 0, w, h);
      else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
      camera.updateProjectionMatrix();
    },
    tick(dt: number) {
      time += dt;
      stand.forEach((a, i) => {
        a.walk(0, dt);
        if (i) return;
        a.cheer(still ? 0 : time);
        a.root.position.y =
          STEPS[0]!.h + 0.02 + (still ? 0 : Math.abs(Math.sin(time * 4.5)) * 0.16);
      });
    },
  };
}
