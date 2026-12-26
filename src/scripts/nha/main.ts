/** Vòng lặp chính của "Nhà của Tuấn": mặt tiền, phòng làm việc và các góc thông tin. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Avatar, Robot } from './actors';
import { buildFront, FOG } from './front';
import { answer } from './guide';
import { drawWet, loadFont } from './kit';
import { buildOffice, HOME_X, LINKS } from './office';
import { PANELS } from './panels';
import { collide, findPath } from './path';
import type { Pt } from './path';
import { STATIONS } from './stations';
import type { Station } from './stations';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const host = el('nha');

boot().catch((e) => {
  console.error(e);
  host.dataset.state = 'failed';
});

async function boot() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const low = touch || innerWidth < 768;
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  await loadFont();

  let ratio = low
    ? Math.min(devicePixelRatio, 1.75)
    : Math.min(Math.max(devicePixelRatio, 1.35), 1.75);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !low;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const nightFog = new THREE.FogExp2(FOG, 0.0085);
  const dark = new THREE.Color(0x0b0f24);
  scene.fog = nightFog;
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 500);
  /** Nửa chiều cao khung hình ở khoảng cách 1 m. */
  const HALF = Math.tan(THREE.MathUtils.degToRad(24));
  const hemi = new THREE.HemisphereLight(0x8fa4ff, 0x2a2347, 1.5);
  const moon = new THREE.DirectionalLight(0xb9c8ff, 1.9);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1536, 1536);
  Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, far: 90 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.04;
  scene.add(hemi, moon, moon.target);

  const front = buildFront(low, still);
  scene.add(front.group);
  /** Phòng chỉ dựng khi khách bấm vào nhà, để trang mở nhanh. */
  let office: ReturnType<typeof buildOffice> | undefined;
  let reflect = true;

  const me = new Avatar(
    { top: 0x2f6bff, pants: 0x1c2342, hair: 0x1b1622, skin: 0xefbd99, bag: 0xff5a2e },
    !low,
  );
  const bip = new Robot();
  bip.root.add(new THREE.PointLight(0x7cc1fe, 4, 6, 1.8));
  me.root.visible = bip.root.visible = false;
  scene.add(me.root, bip.root);

  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: low ? 2 : 4,
  });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.5, 0.97);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let odd = false;
  /** Vẽ một khung; hình phản chiếu dưới sàn chỉ cần vẽ lại cách khung. */
  const draw = (all = false) => {
    odd = !odd;
    const wet = office?.group.visible ? office.wet : front.wet;
    if (wet && (odd || all)) drawWet(wet, renderer, scene, camera);
    composer.render();
  };
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  // ---------- trạng thái ----------
  let inside = false;
  let busy = false;
  let snap = true;
  let yaw = 0;
  let zoom = 1;
  let path: Pt[] = [];
  /** Góc đang xem; null là toàn cảnh. */
  let at: Station | null = null;
  /** Phần đang xem trong góc, chỉ dùng trên màn hình dọc. */
  let part = 0;
  /** Giây kể từ lúc bấm "Vào nhà": máy quay tiến tới cửa. */
  let entering = -1;
  /** Đang ngồi vào bàn: `t` giây từ lúc bắt đầu, `on` là máy đang mở. */
  let seat: { t: number; x: number; z: number; walk: number; on: boolean } | null = null;
  const keys = new Set<string>();
  const seen = new Set<string>();
  const pos = me.root.position;
  const tallScreen = () => camera.aspect < 0.8;
  const station = (id: string) => STATIONS.find((s) => s.id === id)!;

  // ---------- Bíp nói chuyện ----------
  const log = el('bip-log');
  const say = (text: string, mine = false) => {
    if (!mine && el('bip-peek').textContent === text) return;
    const p = document.createElement('p');
    p.textContent = text;
    if (mine) p.className = 'mine';
    log.append(p);
    while (log.children.length > 14) log.firstElementChild!.remove();
    log.scrollTop = log.scrollHeight;
    if (!mine) el('bip-peek').textContent = text;
  };
  const setChat = (open: boolean) => {
    el('bip').classList.toggle('open', open);
    el('bip-toggle').setAttribute('aria-expanded', String(open));
    log.scrollTop = log.scrollHeight;
  };
  const ask = (text: string) => {
    say(text, true);
    const r = answer(text);
    bip.cheer();
    if (r.go) setChat(false);
    if (r.go === 'front') void leave();
    else if (r.go === 'all') overview();
    else if (r.go) visit(r.go);
    say(r.text);
  };
  el('bip-chips').replaceChildren(
    ...['Tuấn nhận làm gì', 'Tôi cần tư vấn', 'Xem dự án', 'Tuấn là ai', 'Toàn cảnh'].map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.onclick = () => ask(t);
      return b;
    }),
  );
  el<HTMLFormElement>('bip-form').onsubmit = (e) => {
    e.preventDefault();
    const input = el<HTMLInputElement>('bip-input');
    const v = input.value.trim();
    input.value = '';
    if (v) ask(v);
  };
  el('bip-toggle').onclick = () => {
    const open = !el('bip').classList.contains('open');
    setChat(open);
    if (open && !touch) el('bip-input').focus();
  };

  // ---------- tới từng góc ----------
  const prompt = el<HTMLButtonElement>('prompt');
  const nav = [...el('nav').querySelectorAll<HTMLButtonElement>('button')];
  const paint = () => {
    const n = at && !busy && tallScreen() ? at.parts.length : 0;
    el('dots').innerHTML =
      n > 1 ? at!.parts.map((_, i) => `<i${i === part ? ' class="on"' : ''}></i>`).join('') : '';
    prompt.hidden = !at || busy;
    if (at) prompt.textContent = at.open;
    for (const b of nav) {
      if (b.dataset.go === at?.id) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      b.classList.toggle('seen', seen.has(b.dataset.go!));
    }
  };
  addEventListener('resize', paint);
  const stand = () => {
    if (!seat) return;
    seat = null;
    office!.desk.pull(0);
    me.carry(true);
  };
  const walkTo = (p: Pt) => {
    stand();
    path = findPath(office!, { x: pos.x, z: pos.z }, p);
  };
  function overview() {
    if (busy) return;
    at = null;
    part = 0;
    yaw = 0;
    path = [];
    stand();
    if (still) snap = true;
    paint();
  }
  function visit(id: Station['id'], first = 0) {
    if (busy || !inside) return;
    const s = station(id);
    at = s;
    part = first;
    if (still) snap = true;
    seen.add(id);
    if (id === 'desk') sit();
    else walkTo(s);
    say(tallScreen() && s.parts.length > 1 ? `${s.say} Vuốt ngang để xem tiếp.` : s.say);
    paint();
  }
  const SEAT = { x: HOME_X, z: -4.1 };
  /** Ngồi xuống rồi máy quay lướt vào màn hình, xong mới mở máy. */
  function sit() {
    path = [];
    if (still) return openPanel(station('desk'));
    const walk = Math.min(1.3, Math.max(0.5, Math.hypot(pos.x - SEAT.x, pos.z - SEAT.z) / 7));
    seat = seat
      ? { ...seat, t: seat.walk + 0.85, on: true }
      : { t: 0, x: pos.x, z: pos.z, walk, on: true };
    busy = true;
    office!.desk.wake();
  }
  nav.forEach((b) => (b.onclick = () => visit(b.dataset.go as Station['id'])));
  /** Vuốt ngang: sang phần kế, hết phần thì sang góc kế. */
  const swipe = (d: number) => {
    if (busy) return;
    if (at && tallScreen() && at.parts[part + d]) {
      part += d;
      paint();
      return;
    }
    const i = at ? STATIONS.indexOf(at) + d : d > 0 ? 0 : -1;
    const s = STATIONS[i];
    if (s) visit(s.id, d < 0 ? s.parts.length - 1 : 0);
    else if (i < 0) overview();
  };

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const swap = async (into: boolean) => {
    host.classList.add('fade');
    await wait(380);
    inside = into;
    front.group.visible = !into;
    if (into && !office) {
      office = buildOffice(low, still);
      office.setReflect(reflect);
      scene.add(office.group);
    }
    if (office) office.group.visible = into;
    me.root.visible = bip.root.visible = into;
    scene.fog = into ? null : nightFog;
    scene.background = into ? dark : null;
    hemi.intensity = into ? 1.15 : 1.5;
    entering = -1;
    at = null;
    path = [];
    yaw = 0;
    zoom = 1;
    snap = true;
    host.dataset.state = into ? 'play' : 'ready';
    await renderer.compileAsync(scene, camera).catch(() => {});
    host.classList.remove('fade');
    // lúc dựng phòng khung hình khựng một nhịp, không tính là máy chậm
    floorAt = 0;
    busy = false;
    paint();
  };
  /** `direct`: khách tới từ trang chủ, vào thẳng phòng không qua mặt tiền. */
  const enter = async (direct = false) => {
    if (busy) return;
    busy = true;
    host.classList.add('enter');
    if (!still && !direct) {
      entering = 0;
      await wait(1150);
    }
    stand();
    pos.set(HOME_X, 0, 0.6);
    me.root.rotation.y = Math.PI;
    bip.root.position.set(HOME_X + 1.5, 1.9, 0.6);
    await swap(true);
    host.classList.remove('enter');
    say(
      'Chào bạn, tôi là Bíp! Bạn cần làm web, làm app hay tư vấn công nghệ? Bấm Dịch vụ để xem, hoặc Liên hệ để trao đổi ngay.',
    );
    nav[0]!.focus({ preventScroll: true });
  };
  el('start').onclick = () => enter();
  const leave = async () => {
    if (busy || !inside) return;
    busy = true;
    stand();
    await swap(false);
    el('start').focus({ preventScroll: true });
  };
  el('leave').onclick = leave;

  // ---------- bảng chi tiết ----------
  const panel = el<HTMLDialogElement>('panel');
  const body = el('panel-body');
  let clean: (() => void) | void;
  function openPanel(s: Station, pick?: number) {
    const p = PANELS[s.id];
    el('panel-title').textContent = p.title;
    body.replaceChildren();
    panel.dataset.kind = s.id;
    panel.showModal();
    panel.scrollTop = 0;
    keys.clear();
    clean = p.run(body, () => {}, pick);
  }
  panel.addEventListener('close', () => {
    clean?.();
    clean = undefined;
    body.replaceChildren();
    if (seat && panel.dataset.kind === 'desk') seat.on = false;
    if (seen.size === STATIONS.length)
      say('Bạn đã xem hết căn phòng. Muốn trao đổi thêm, cứ nhắn cho Tuấn nhé!');
    paint();
  });
  panel.addEventListener('click', (e) => e.target === panel && panel.close());
  el('panel-close').onclick = () => panel.close();
  for (const b of document.querySelectorAll<HTMLElement>('[data-call]'))
    b.onclick = () => !busy && openPanel(station('contact'));
  prompt.onclick = () => at && !busy && (at.id === 'desk' ? visit('desk') : openPanel(at));

  // ---------- phím, chuột, cảm ứng ----------
  const MOVE: Record<string, [number, number]> = {
    KeyW: [0, 1],
    ArrowUp: [0, 1],
    KeyS: [0, -1],
    ArrowDown: [0, -1],
    KeyA: [-1, 0],
    ArrowLeft: [-1, 0],
    KeyD: [1, 0],
    ArrowRight: [1, 0],
  };
  addEventListener('keydown', (e) => {
    if (!inside || busy || panel.open || document.activeElement instanceof HTMLInputElement) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (MOVE[e.code]) {
      e.preventDefault();
      keys.add(e.code);
    } else if (e.key === 'Escape') overview();
    else if (/^[1-5]$/.test(e.key)) visit(STATIONS[Number(e.key) - 1]!.id);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aim = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      camera,
    );
    const hits = ray.intersectObjects(
      office!.hot.map((h) => h.mesh),
      false,
    );
    const first = hits[0];
    if (!first) return null;
    const h = office!.hot.find((x) => x.mesh === first.object)!;
    return { station: h.station as Station['id'], item: h.item };
  };
  /** Kênh liên hệ hoặc dịch vụ đang được trỏ vào, thuộc góc đang xem. */
  let hover = -1;
  let drag: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!inside || drag) return;
    (document.activeElement as HTMLElement | null)?.blur();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (inside && !busy && e.pointerType === 'mouse') {
        const hit = aim(e);
        canvas.style.cursor = hit ? 'pointer' : '';
        hover = hit && hit.station === at?.id ? (hit.item ?? -1) : -1;
        const c = at?.id === 'contact' ? LINKS[hover] : undefined;
        canvas.title = c ? `${c.label}: ${c.value}` : '';
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (e.pointerType === 'mouse' && !at) yaw -= (dx - drag.dx) * 0.003;
    drag.dx = dx;
    drag.dy = e.clientY - drag.y;
  });
  const up = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const { dx, dy } = drag;
    drag = null;
    if (busy || e.type !== 'pointerup') return;
    if (Math.hypot(dx, dy) > 9) {
      if (
        (e.pointerType !== 'mouse' || at) &&
        Math.abs(dx) > 45 &&
        Math.abs(dx) > Math.abs(dy) * 1.3
      )
        swipe(dx < 0 ? 1 : -1);
      return;
    }
    const hit = aim(e);
    if (hit) {
      const link = at?.id === 'contact' ? LINKS[hit.item ?? -1] : undefined;
      if (link) {
        if (link.href.startsWith('http')) open(link.href, '_blank', 'noopener');
        else location.href = link.href;
      } else if (at?.id !== hit.station) visit(hit.station);
      else if (at.id === 'services') openPanel(at, hit.item);
      else prompt.click();
      return;
    }
    const p = ray.ray.intersectPlane(ground, new THREE.Vector3());
    const b = office!.bounds;
    if (!p || p.x < b.x0 || p.x > b.x1 || p.z < b.z0 || p.z > b.z1) return;
    at = null;
    walkTo(p);
    paint();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!inside) return;
      e.preventDefault();
      zoom = Math.min(1.1, Math.max(0.6, zoom + Math.sign(e.deltaY) * 0.06));
    },
    { passive: false },
  );

  // ---------- vòng lặp ----------
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const want = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const v = new THREE.Vector3();
  let last = performance.now();
  let time = 0;
  let speed = 0;
  let stuck = 0;
  let shift = 0;
  const turn = (a: number, b: number, k: number) =>
    a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  const walk = (dt: number) => {
    const room = office!;
    let mx = 0;
    let my = 0;
    for (const k of keys) {
      mx += MOVE[k]![0];
      my += MOVE[k]![1];
    }
    v.set(0, 0, 0);
    if (!panel.open && !busy && (mx || my)) {
      stand();
      path = [];
      if (at) {
        at = null;
        paint();
      }
      v.set(mx, 0, -my).normalize().multiplyScalar(6);
    } else if (path.length) {
      const p = path[0]!;
      v.set(p.x - pos.x, 0, p.z - pos.z);
      const d = v.length();
      if (d < (path.length === 1 ? 0.15 : 0.4)) {
        path.shift();
        v.set(0, 0, 0);
      } else v.multiplyScalar(Math.min(7, d * 8) / d);
    }
    const bx = pos.x;
    const bz = pos.z;
    pos.addScaledVector(v, dt);
    if (!seat) collide(room, pos, 0.42);
    const real = Math.hypot(pos.x - bx, pos.z - bz) / Math.max(dt, 1e-4);
    if (path.length && real < 0.4) {
      if ((stuck += dt) > 0.8) path = [];
    } else stuck = 0;
    speed += (Math.min(real, v.length()) - speed) * Math.min(1, dt * 12);
    if (v.lengthSq() > 0.1)
      me.root.rotation.y = turn(me.root.rotation.y, Math.atan2(v.x, v.z), Math.min(1, dt * 11));
    else if (at && !path.length)
      me.root.rotation.y = turn(me.root.rotation.y, at.face, Math.min(1, dt * 7));
    me.walk(speed, dt);

    if (seat) {
      const s = seat;
      if (s.on) s.t += dt;
      const ease = (a: number, b: number) => THREE.MathUtils.smoothstep(s.t, a, b);
      const go = ease(0, s.walk);
      pos.set(s.x + (SEAT.x - s.x) * go, 0, s.z + (SEAT.z - s.z) * go);
      room.desk.pull(ease(s.walk * 0.4, s.walk + 0.6));
      if (s.t < s.walk) {
        me.walk(5, dt);
        const face = Math.atan2(SEAT.x - s.x, SEAT.z - s.z);
        me.root.rotation.y = turn(me.root.rotation.y, face, Math.min(1, dt * 12));
      } else {
        me.root.rotation.y = turn(me.root.rotation.y, Math.PI, Math.min(1, dt * 11));
        me.carry(false);
        me.sit(ease(s.walk, s.walk + 0.6), 0.2);
      }
      if (busy && s.on && s.t >= s.walk + 1.7) {
        busy = false;
        openPanel(station('desk'));
      }
    }

    // Bíp bay tới chỗ của mình ở từng góc, còn lại bay cạnh vai khách
    if (at) want.set(...at.bip);
    else want.set(pos.x + 1.35, 1.95, pos.z);
    want.y += Math.sin(time * 2.1) * 0.1;
    bip.root.position.lerp(want, 1 - Math.exp(-dt * 3.6));
    const c = camera.position;
    const face = Math.atan2(c.x - bip.root.position.x, c.z - bip.root.position.z);
    bip.root.rotation.y = turn(bip.root.rotation.y, face, Math.min(1, dt * 6));
    bip.tick(time, dt);
    room.tick(time, dt);
    for (const h of room.hot)
      if (h.item !== undefined) {
        const on = h.item === hover && h.station === at?.id;
        const big = h.station === 'services' ? 1.05 : 1.14;
        h.mesh.scale.setScalar(THREE.MathUtils.damp(h.mesh.scale.x, on ? big : 1, 12, dt));
      }
  };

  /** Chỗ đặt máy quay khi chụp ảnh cho trang chủ (chỉ dùng lúc phát triển). */
  type P3 = [number, number, number];
  let pose: [P3, P3, P3?] | null = null;
  const step = (dt: number) => {
    time += dt;
    let pull = 3.4;
    if (!inside) {
      front.tick(time, dt);
      const a = still ? 0.12 : 0.1 + Math.sin(time * 0.12) * 0.26;
      const far = Math.max(25, 13.5 / (HALF * Math.min(camera.aspect, 1.6)));
      want.set(Math.sin(a) * far, 5.2, Math.cos(a) * far - 6);
      wantLook.set(0, 4.6, -7);
      pull = 1.5;
      if (entering >= 0) {
        entering += dt;
        want.set(0, 2.5, -4.6);
        wantLook.set(0, 2.5, -9);
        pull = 2.6;
      }
    } else {
      walk(dt);
      if (seat) {
        if (seat.on && seat.t >= seat.walk + 0.85) {
          wantLook.set(SEAT.x, 2.06, -6.12);
          want.set(SEAT.x, 2.06, -4.95);
          pull = 6;
        } else {
          wantLook.set(SEAT.x, 1.6, -5.2);
          want.set(SEAT.x - 2.2, 3.1, tallScreen() ? 1.4 : 0.1);
          pull = 5;
        }
      } else if (at) {
        const s = tallScreen() ? (at.parts[part] ?? at.shot) : at.shot;
        // lùi đủ xa để thấy trọn khung, chừa chỗ cho thanh nút phía dưới
        const d = Math.max(s.wide / (2 * HALF * camera.aspect), s.tall / (2 * HALF)) * 1.03;
        wantLook.set(...s.at);
        want
          .set(...s.from)
          .normalize()
          .multiplyScalar(d)
          .add(wantLook);
        const drop = d * HALF * (tallScreen() ? 0.16 : 0.07);
        want.y -= drop;
        wantLook.y -= drop;
      } else {
        yaw = Math.min(0.32, Math.max(-0.32, yaw));
        const d = Math.min(21.5, Math.max(15, 10.2 / (HALF * camera.aspect))) * zoom;
        const x = HOME_X + (pos.x - HOME_X) * (tallScreen() ? 0.8 : 0.25 + (1 - zoom));
        wantLook.set(x, 2.95, -4);
        want.set(x + Math.sin(yaw) * d, 5.5, -4 + Math.cos(yaw) * d);
      }
    }
    // xem sát tường thì khách nhìn bằng mắt mình, không để nhân vật che nội dung
    if (inside) me.root.visible = !at || at.id === 'desk' || eye.distanceTo(want) > 3.5;
    const k = snap ? 1 : 1 - Math.exp(-dt * pull);
    // đứng gần thì bớt quầng sáng cho chữ và hình trong, rõ
    bloom.strength += ((inside ? (at ? 0.05 : 0.24) : 0.36) - bloom.strength) * k;
    snap = false;
    eye.lerp(want, k);
    look.lerp(wantLook, k);
    // màn mở đầu: dời ngôi nhà sang phải để không nằm sau chữ
    const side = !inside && entering < 0 && innerWidth > 900 ? -innerWidth * 0.15 : 0;
    shift += (side - shift) * (k === 1 ? 1 : Math.min(1, dt * 3));
    if (pose) {
      eye.set(...pose[0]);
      look.set(...pose[1]);
      me.root.visible = false;
      bip.root.visible = !!pose[2];
      if (pose[2]) {
        bip.root.position.set(...pose[2]);
        bip.root.rotation.y = Math.atan2(eye.x - pose[2][0], eye.z - pose[2][2]);
      }
    }
    const { clientWidth: w, clientHeight: h } = host;
    camera.setViewOffset(w, h, shift, 0, w, h);
    camera.position.copy(eye);
    camera.lookAt(look);
    const mx = inside ? HOME_X : 0;
    moon.target.position.set(mx, 0, -6);
    moon.position.set(mx - 16, 34, 12);
  };

  let frames = 0;
  let floorAt = 0;
  let slow = 0;
  const started = performance.now();
  const frame = (now: number) => {
    const raw = (now - last) / 1000;
    last = now;
    if (document.hidden) {
      floorAt = 0;
      return;
    }
    step(Math.min(raw, 0.05));
    // màn hình máy tính che kín cảnh 3D thì khỏi vẽ, cho máy đỡ nóng
    if (!(panel.open && panel.dataset.kind === 'desk')) draw();
    // máy chậm thì giảm dần độ nét, cuối cùng bỏ lớp phản chiếu
    frames++;
    if (now - floorAt < 1500) return;
    const fps = (frames * 1000) / (now - floorAt);
    // chậm hai lượt liền mới hạ, để một nhịp khựng lúc vào phòng không làm ảnh mờ
    slow = floorAt && fps < 48 && now - started > 4000 ? slow + 1 : 0;
    if (slow > 1) {
      slow = 0;
      if (ratio > 1) {
        ratio = Math.max(1, ratio - 0.35);
        resize();
      } else if (reflect) {
        reflect = false;
        front.setReflect(false);
        office?.setReflect(false);
      } else if (fps < 25 && ratio > 0.7) {
        ratio = 0.7;
        resize();
      }
    }
    host.dataset.fps = fps.toFixed(0);
    frames = 0;
    floorAt = now;
  };
  // trang chủ dẫn tới /nha#phong (toàn cảnh) hoặc /nha#services, #contact... (một góc)
  const goal = location.hash.slice(1);
  const direct = goal === 'phong' || STATIONS.some((s) => s.id === goal);
  await renderer.compileAsync(scene, camera).catch(() => {});
  step(0.016);
  draw(true);
  if (!direct) {
    host.dataset.state = 'ready';
    el('start').focus({ preventScroll: true });
  }
  renderer.setAnimationLoop(frame);
  if (direct) {
    await enter(true);
    // ảnh tĩnh của trang chủ tan dần, để lộ căn phòng thật
    document.documentElement.classList.remove('direct');
    if (goal !== 'phong') setTimeout(() => visit(goal as Station['id']), still ? 0 : 700);
  }

  if (import.meta.env.DEV)
    Object.assign(window, {
      __nha: {
        visit,
        overview,
        scene,
        swipe,
        /** Đặt máy quay theo toạ độ trong phòng rồi chụp; `hide` giấu vật theo tên. */
        pose: (from: P3, to: P3, hide: string[] = [], bot?: P3) => {
          const at = ([x, y, z]: P3): P3 => [HOME_X + x, y, z];
          pose = [at(from), at(to), bot && at(bot)];
          if (hide[0] === '*')
            scene.traverse(
              (o) => (o.layers.mask = o === bip.root || o.type.endsWith('Light') ? 1 : 0),
            );
          if (hide[0] === '*') bip.root.traverse((o) => o.layers.set(0));
          hide.forEach((n) => scene.getObjectByName(n)?.traverse((o) => (o.visible = false)));
        },
        /** Dừng mọi thứ rồi vẽ đúng một khung theo ý, để ghi ảnh cho trang chủ. */
        freeze: () => {
          renderer.setAnimationLoop(null);
          for (let i = 0; i < 4; i++) scene.getObjectByName('logo' + i)!.rotation.z = 0;
        },
        screens: (t: number) => {
          office!.desk.paint(t);
          draw(true);
          return canvas;
        },
        show: (name: string, on: boolean) => (scene.getObjectByName(name)!.visible = on),
        /** Vị trí trên ảnh (0 đến 1) của một điểm trong phòng. */
        spot: (x: number, y: number, z: number) => {
          const v = new THREE.Vector3(HOME_X + x, y, z).project(camera);
          return [(v.x + 1) / 2, (1 - v.y) / 2];
        },
        /** Chụp khung hình đang thấy, để làm ảnh cho trang chủ. */
        shot: () => {
          draw(true);
          return new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
        },
        get state() {
          return {
            inside,
            busy,
            at: at?.id,
            part,
            path: path.length,
            x: pos.x - HOME_X,
            z: pos.z,
            ratio,
          };
        },
      },
    });
}
