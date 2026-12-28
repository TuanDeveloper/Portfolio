/** Vòng lặp chính của "Nhà của Tuấn": mặt tiền, phòng làm việc và các góc thông tin. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Avatar, Robot } from './actors';
import { buildFront, FOG } from './front';
import { tidy, tidyWish } from '../../../khach/src/ten.js';
import { dropKey, load, openBook, randomPick, save, takeKey, toLook } from './guest';
import type { Place } from './guest';
import { answer } from './guide';
import { drawWet, loadFont } from './kit';
import { buildOffice, HOME_X, LINKS, SPOT } from './office';
import { live, PANELS } from './panels';
import { collide, findPath } from './path';
import type { Pt } from './path';
import { buildPeers } from './peers';
import { DESK, SPOTS } from './seats';
import type { Spot } from './seats';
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

  const saved = load();
  const me = new Avatar(toLook(saved.look), !low);
  /** Đèn soi mặt nhân vật lúc khách đang chọn trang phục. */
  const lamp = new THREE.PointLight(0xffe6cc, 0, 12, 1.5);
  lamp.position.set(1.6, 2.9, 9);
  front.group.add(lamp);
  const bip = new Robot();
  bip.root.add(new THREE.PointLight(0x7cc1fe, 4, 6, 1.8));
  me.root.visible = bip.root.visible = false;
  scene.add(me.root, bip.root);
  const peers = buildPeers(scene, !low);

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
  /** Khách đang tạo nhân vật ở sân trước. */
  let making = false;
  /** Nhân vật đang đi từ sân vào cửa; gọi hàm này khi tới nơi. */
  let coming: (() => void) | null = null;
  /** Nhân vật xoay một vòng khi đổi trang phục, 1 giảm về 0. */
  let spin = 0;
  /**
   * Đang ngồi: `t` giây từ lúc bắt đầu, `on` là máy tính đang mở, `rest` là chỉ ngồi chơi (phím E).
   */
  let seat: {
    spot: Spot;
    t: number;
    x: number;
    z: number;
    walk: number;
    on: boolean;
    rest: boolean;
  } | null = null;
  /** Đang bước khỏi sô pha: `t` từ 0 đến 1. */
  let out: { x: number; z: number; to: [number, number]; t: number } | null = null;
  /** Cửa sang phòng game: chỗ đứng trước cửa, và khoảng cách để cửa mở hoặc bước vào được. */
  const DOOR = {
    x: HOME_X + SPOT.door.x + Math.sin(SPOT.door.ry) * 1.45,
    z: SPOT.door.z + Math.cos(SPOT.door.ry) * 1.45,
    near: 1.5,
  };
  /** Khách đang đứng trước cửa, hoặc đang đi tới đó. */
  let gate = false;
  let bound = false;
  /** Đang bước qua cửa: `t` từ 0 đến 1. */
  let pass: { x: number; z: number; t: number } | null = null;
  /** Ghế bàn máy đã kéo vào bao nhiêu. */
  let chair = 0;
  /** Vận tốc theo phương đứng khi nhảy. */
  let rush = 0;
  const jump = () => {
    if (!inside || busy || panel.open || pos.y > 0) return;
    stand();
    if (at) {
      at = null;
      paint();
    }
    rush = 6;
  };
  const keys = new Set<string>();
  const seen = new Set<string>();
  const pos = me.root.position;
  const tallScreen = () => camera.aspect < 0.8;
  /** Điện thoại xoay ngang: chiều cao rất ít, thanh nút chiếm nhiều. */
  const shortScreen = () => host.clientHeight <= 480 && !tallScreen();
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
    else if (r.go === 'door') goDoor(true);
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
    // bảng khách đã có nút riêng ngay trên bảng
    prompt.classList.toggle('quiet', at?.id === 'guests');
    if (at) prompt.textContent = at.open;
    for (const b of nav) {
      if (b.dataset.go === (gate ? 'door' : at?.id)) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      b.classList.toggle('seen', seen.has(b.dataset.go!));
    }
  };
  addEventListener('resize', paint);
  const stand = () => {
    if (!seat) return;
    if (seat.spot.out) out = { x: pos.x, z: pos.z, to: seat.spot.out, t: 0 };
    seat = null;
    me.carry(true);
  };
  const walkTo = (p: Pt) => {
    stand();
    bound = false;
    path = findPath(office!, { x: pos.x, z: pos.z }, p);
  };
  const atDoor = () =>
    inside && !at && !seat && !pos.y && Math.hypot(pos.x - DOOR.x, pos.z - DOOR.z) < DOOR.near;
  /** Tới trước cửa phòng game; đang đứng sẵn ở đó thì bước vào luôn. */
  const goDoor = (quiet = false) => {
    if (busy || !inside || panel.open) return;
    if (atDoor()) return void through();
    at = null;
    part = 0;
    walkTo(DOOR);
    bound = true;
    if (still) snap = true;
    if (quiet) return;
    say(
      `Đây là cửa sang phòng game bắn súng. ${touch ? 'Bấm Vào phòng game' : 'Bấm E'} để vào chơi cùng mọi người.`,
    );
  };
  /** Bước qua cửa rồi sang trang /game. */
  const through = async () => {
    busy = true;
    path = [];
    save(saved);
    paint();
    if (!still) {
      pass = { x: pos.x, z: pos.z, t: 0 };
      await wait(650);
    }
    host.classList.add('fade');
    await wait(380);
    // bấm Back ở phòng game thì về đúng trước cửa này
    history.replaceState(null, '', '#cua');
    location.href = '/game';
  };
  // trình duyệt giữ nguyên trang lúc rời đi: mở lại thì dựng lại từ đầu
  addEventListener(
    'pageshow',
    (e) => e.persisted && host.classList.contains('fade') && location.reload(),
  );
  function overview() {
    if (busy) return;
    // đang ở cửa thì phải bước ra giữa phòng mới thấy toàn cảnh
    const away = gate || atDoor();
    at = null;
    part = 0;
    yaw = 0;
    path = [];
    bound = false;
    stand();
    if (away) walkTo({ x: HOME_X, z: 0.6 });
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
  const SEAT = DESK;
  const goSit = (spot: Spot, rest: boolean) => {
    const walk = Math.min(1.3, Math.max(0.5, Math.hypot(pos.x - spot.x, pos.z - spot.z) / 7));
    out = null;
    seat = { spot, t: still ? walk + 1 : 0, x: pos.x, z: pos.z, walk, on: true, rest };
  };
  /** Chỗ trống gần nhất đủ gần để ngồi. */
  const free = () => {
    if (!inside || busy || seat || at || pos.y > 0) return;
    const far = (s: Spot) => Math.hypot(pos.x - s.near[0], pos.z - s.near[1]);
    return SPOTS.filter((s) => far(s) < s.near[2] && !peers.taken(s.id)).sort(
      (a, b) => far(a) - far(b),
    )[0];
  };
  /** Phím E: ngồi xuống chỗ gần nhất, hoặc đứng dậy. */
  const rest = () => {
    if (!inside || busy || panel.open) return;
    if (seat) return overview();
    if (atDoor()) return void through();
    const s = free();
    if (!s) return;
    path = [];
    goSit(s, true);
  };
  /** Ngồi xuống rồi máy quay lướt vào màn hình, xong mới mở máy. */
  function sit() {
    path = [];
    if (still) return openPanel(station('desk'));
    if (seat?.spot === DESK) seat = { ...seat, t: seat.walk + 0.85, on: true, rest: false };
    else goSit(DESK, false);
    busy = true;
    office!.desk.wake();
  }
  nav.forEach(
    (b) =>
      (b.onclick = () =>
        b.dataset.go === 'door' ? goDoor() : visit(b.dataset.go as Station['id'])),
  );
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
  /** Đổi cảnh sau màn tối; `place` đặt nhân vật vào chỗ mới lúc màn đang che. */
  const swap = async (to: 'play' | 'ready' | 'make', place = () => {}) => {
    const into = to === 'play';
    host.classList.add('fade');
    await wait(380);
    inside = into;
    making = to === 'make';
    coming = null;
    front.open(0);
    rush = 0;
    place();
    front.group.visible = !into;
    if (into && !office) {
      office = buildOffice(low, still);
      office.setReflect(reflect);
      if (booked) office.guests.set(live.book, live.mine);
      scene.add(office.group);
    }
    if (office) office.group.visible = into;
    bip.root.visible = into;
    me.root.visible = into || making;
    scene.fog = into ? null : nightFog;
    scene.background = into ? dark : null;
    hemi.intensity = into ? 1.15 : 1.5;
    at = null;
    path = [];
    yaw = 0;
    zoom = 1;
    snap = true;
    host.dataset.state = to;
    await renderer.compileAsync(scene, camera).catch(() => {});
    host.classList.remove('fade');
    // lúc dựng phòng khung hình khựng một nhịp, không tính là máy chậm
    floorAt = 0;
    busy = false;
    paint();
  };
  /** Vào phòng: từ cửa chính, hoặc từ phòng game quay về (`back`). */
  const enter = async (back = false) => {
    busy = true;
    stand();
    await swap('play', () => {
      if (back) pos.set(DOOR.x, 0, DOOR.z);
      else pos.set(HOME_X, 0, 2.7);
      me.root.rotation.y = back ? SPOT.door.ry : Math.PI;
      bip.root.position.set(pos.x + 1.5, 1.9, back ? pos.z : 0.6);
    });
    if (!back) walkTo({ x: HOME_X, z: 0.6 });
    const how = touch
      ? 'Chạm xuống sàn để đi, tới gần ghế thì bấm Ngồi xuống'
      : 'Bấm xuống sàn hoặc dùng phím mũi tên để đi, phím cách để nhảy, tới gần ghế bấm E để ngồi';
    say(
      `${live.named ? `Chào ${saved.name}!` : 'Chào bạn, tôi là Bíp!'} ${how}. Bạn cần làm web, làm app hay tư vấn công nghệ thì bấm Dịch vụ, hoặc Liên hệ để trao đổi ngay.`,
    );
    // để bàn phím điều khiển nhân vật ngay, bấm Tab vẫn tới các nút
    host.focus({ preventScroll: true });
    clearTimeout(hint);
    hint = window.setTimeout(() => {
      const mine = live.book?.list.find((p) => p.id === live.mine);
      if (inside && !panel.open && !mine?.wish && !mine?.sign && !seen.has('guests'))
        say('Trước khi về, bạn để lại lời chúc hoặc chữ ký ở bảng Khách bên trái nhé.');
    }, 30_000);
  };
  let hint = 0;
  const leave = async () => {
    if (busy || !(inside || making)) return;
    busy = true;
    stand();
    await swap('ready');
    el('start').focus({ preventScroll: true });
  };
  el('leave').onclick = leave;

  // ---------- khách tạo nhân vật rồi đi vào nhà ----------
  const form = el<HTMLFormElement>('make');
  const nameBox = el<HTMLInputElement>('make-name');
  const error = el('make-error');
  /** Khung nhập nằm dưới màn hình dọc thay vì bên phải. */
  const sheet = () => host.clientWidth <= host.clientHeight;
  /** Lối đi trước nhà: cao dần từ sân lên thềm cửa. */
  const GATE = { z: 5.4, door: -6.5 };
  const yard = (z: number) => 0.11 + 0.17 * THREE.MathUtils.smoothstep(-z, 2.2, 3.7);
  const dress = (twirl = true) => {
    me.dress(toLook(saved.look));
    if (twirl && !still) spin = 1;
    for (const set of form.querySelectorAll<HTMLElement>('[data-part]'))
      [...set.querySelectorAll('button')].forEach((b, i) =>
        b.setAttribute('aria-pressed', String(saved.look[Number(set.dataset.part)] === i)),
      );
  };
  for (const set of form.querySelectorAll<HTMLElement>('[data-part]'))
    [...set.querySelectorAll('button')].forEach(
      (b, i) =>
        (b.onclick = () => {
          saved.look[Number(set.dataset.part)] = i;
          dress();
        }),
    );
  el('make-dice').onclick = () => {
    saved.look = randomPick();
    dress();
  };
  const fault = (text: string) => {
    error.textContent = text;
    nameBox.toggleAttribute('aria-invalid', !!text);
    if (text) nameBox.focus();
  };
  // iPhone đôi khi để trang lệch lên sau khi bàn phím đóng
  if (touch) addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 60));
  nameBox.oninput = () => {
    if (error.textContent) fault('');
    me.name(nameBox.value.trim().slice(0, 20));
  };
  const make = async () => {
    if (busy || making) return;
    busy = true;
    const place = () => {
      pos.set(0, yard(GATE.z), GATE.z);
      me.root.rotation.y = 0;
      me.carry(true);
      me.sit(0, 0);
      me.name(saved.name);
      me.showName(true);
      nameBox.value = saved.name;
      fault('');
      dress(false);
    };
    if (inside || host.dataset.state === 'loading') {
      stand();
      await swap('make', place);
    } else {
      // từ màn mở đầu: máy quay lướt thẳng xuống sân
      place();
      making = me.root.visible = true;
      host.dataset.state = 'make';
      busy = false;
    }
    if (!touch) nameBox.focus({ preventScroll: true });
  };
  el('start').onclick = () => make();
  live.again = () => {
    panel.close();
    void make();
  };
  const come = async () => {
    save(saved);
    (document.activeElement as HTMLElement | null)?.blur();
    busy = true;
    making = false;
    host.dataset.state = 'come';
    if (!still) await new Promise<void>((ok) => (coming = ok));
    await enter();
  };
  let sending = false;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (sending || !making) return;
    const name = tidy(nameBox.value);
    if (!name)
      return fault(
        nameBox.value.trim()
          ? 'Tên này chưa dùng được. Bạn nhập từ 2 đến 20 ký tự, không có số điện thoại hay đường dẫn.'
          : 'Bạn chưa nhập tên.',
      );
    sending = true;
    el<HTMLButtonElement>('make-go').disabled = true;
    const r = await book.join({ ...saved, name });
    sending = false;
    el<HTMLButtonElement>('make-go').disabled = false;
    if (!making) return;
    if (r === 'ten') return fault('Tên này chưa dùng được, bạn chọn tên khác nhé.');
    if (r === 'nhanh') return fault('Bạn đổi tên nhiều lần quá. Vài phút nữa hãy thử lại.');
    saved.name = live.name = name;
    me.name(name);
    live.named = true;
    void come();
  };
  el('make-skip').onclick = () => {
    if (!making || sending) return;
    if (!live.named) me.name('');
    void come();
  };

  // ---------- sổ khách ----------
  live.leave = async (raw, wish, sign) => {
    const slow = 'Bạn gửi nhiều lần quá. Vài phút nữa hãy thử lại.';
    const lost = 'Chưa gửi được vì mất kết nối. Bạn thử lại sau ít phút nhé.';
    if (tidyWish(wish) === null)
      return 'Lời chúc chưa gửi được. Bạn viết tối đa 80 ký tự, không có số điện thoại, đường dẫn hay lời không hay.';
    if (!live.named) {
      const name = tidy(raw);
      if (!name) return 'Bạn nhập tên từ 2 đến 20 ký tự nhé.';
      const r = await book.join({ ...saved, name });
      if (r !== 'ok')
        return r === 'ten'
          ? 'Tên này chưa dùng được, bạn chọn tên khác nhé.'
          : r === 'nhanh'
            ? slow
            : lost;
      saved.name = live.name = name;
      save(saved);
      me.name(name);
      live.named = true;
    }
    const r = await book.wish(wish, sign);
    if (r === 'ok') {
      say(`Cảm ơn ${saved.name}! Lời của bạn đã lên bảng.`);
      bip.cheer();
      return '';
    }
    return r === 'chuc'
      ? 'Lời chúc này chưa dùng được, bạn viết lại nhé.'
      : r === 'nhanh'
        ? slow
        : lost;
  };
  let booked = false;
  let around: Set<number> | null = null;
  takeKey();
  const onHost = (yes: boolean) => {
    live.host = yes;
    live.draw?.();
  };
  live.remove = (id, all) => book.remove(id, all);
  live.exit = () => {
    dropKey();
    onHost(false);
  };
  const book = openBook(
    (b, mine) => {
      booked = true;
      live.book = b;
      live.mine = mine;
      live.draw?.();
      office?.guests.set(b, mine);
      if (!b) return;
      const here = b.list.filter((p) => p.on);
      const fresh = here.find((p) => around && !around.has(p.id) && p.id !== mine);
      around = new Set(here.map((p) => p.id));
      if (fresh && inside) {
        say(`${fresh.name} vừa vào nhà.`);
        bip.cheer();
      }
    },
    onHost,
    peers,
  );
  // báo chỗ đứng của mình: chỉ báo đều khi có người khác trong phòng, đứng một mình thì báo lúc dừng
  let told = '';
  let toldAt = 0;
  let crowd = 0;
  const tellPlace = () => {
    const now = performance.now();
    if (!inside) {
      if (told) book.here(saved.look, null);
      told = '';
      return;
    }
    if (peers.size > crowd) told = told && 'x';
    crowd = peers.size;
    if (now - toldAt < (crowd ? 100 : 1000)) return;
    const n = (v: number) => Math.round(v * 100) / 100;
    const r = me.root.rotation.y;
    const p: Place = [
      n(pos.x - HOME_X),
      n(pos.y),
      n(pos.z),
      n(Math.atan2(Math.sin(r), Math.cos(r))),
      seat ? seat.spot.id : 0,
    ];
    const line = p.join() + saved.look.join();
    if (line === told || (!crowd && told && speed > 0.1)) return;
    told = line;
    toldAt = now;
    book.here(saved.look, p);
  };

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
    } else if (e.code === 'Space') {
      // đang chọn một nút bằng phím Tab thì phím cách vẫn bấm nút đó
      if (document.activeElement?.closest('button, a')) return;
      e.preventDefault();
      if (!e.repeat) jump();
    } else if (e.code === 'KeyE') {
      e.preventDefault();
      if (!e.repeat) rest();
    } else if (e.key === 'Escape') overview();
    else if (e.key === '7') goDoor();
    else if (/^[1-6]$/.test(e.key)) visit(STATIONS[Number(e.key) - 1]!.id);
  });
  el('jump').onclick = jump;
  const sitBtn = el<HTMLButtonElement>('sit');
  sitBtn.onclick = rest;
  /** Mời ngồi khi đứng gần ghế, mời đứng dậy khi đang ngồi. */
  const invite = () => {
    const text =
      !inside || busy || at
        ? ''
        : seat
          ? 'Đứng dậy'
          : atDoor()
            ? 'Vào phòng game'
            : free()
              ? 'Ngồi xuống'
              : '';
    if (sitBtn.hidden !== !text) sitBtn.hidden = !text;
    const label = sitBtn.lastElementChild!;
    if (text && label.textContent !== text) label.textContent = text;
  };
  // bấm nút bằng chuột thì trả bàn phím về cho nhân vật
  host.addEventListener('click', (e) => {
    const b = document.activeElement;
    if (e.detail && b instanceof HTMLButtonElement && !b.closest('dialog, form')) b.blur();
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
    return { station: h.station as Station['id'] | 'door', item: h.item };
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
    if (hit?.station === 'door') return goDoor();
    if (hit) {
      const link = at?.id === 'contact' ? LINKS[hit.item ?? -1] : undefined;
      if (link) {
        if (link.href.startsWith('http')) open(link.href, '_blank', 'noopener');
        else location.href = link.href;
      } else if (at?.id !== hit.station) {
        visit(hit.station);
        // bấm thẳng vào nút trên bảng khách: tới nơi thì mở luôn khung ký tên
        if (hit.station === 'guests' && hit.item === 0)
          setTimeout(() => at?.id === 'guests' && !busy && !panel.open && openPanel(at), 1100);
      } else if (at.id === 'services') openPanel(at, hit.item);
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
  let rise = 0;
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
      bound = false;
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
    if (out) {
      out.t = Math.min(1, out.t + dt * 3.6);
      pos.x = out.x + (out.to[0] - out.x) * out.t;
      pos.z = out.z + (out.to[1] - out.z) * out.t;
      if (out.t === 1) out = null;
    } else if (pass) {
      pass.t = Math.min(1, pass.t + dt * 1.3);
      pos.x = pass.x + (HOME_X + SPOT.door.x - pass.x) * pass.t;
      pos.z = pass.z + (SPOT.door.z - pass.z) * pass.t;
    } else if (!seat) collide(room, pos, 0.42);
    const real = Math.hypot(pos.x - bx, pos.z - bz) / Math.max(dt, 1e-4);
    if (path.length && real < 0.4) {
      if ((stuck += dt) > 0.8) path = [];
    } else stuck = 0;
    speed += (Math.min(real, v.length()) - speed) * Math.min(1, dt * 12);
    if (v.lengthSq() > 0.1)
      me.root.rotation.y = turn(me.root.rotation.y, Math.atan2(v.x, v.z), Math.min(1, dt * 11));
    else if (at && !path.length)
      me.root.rotation.y = turn(me.root.rotation.y, at.face, Math.min(1, dt * 7));
    if (pass)
      me.root.rotation.y = turn(me.root.rotation.y, SPOT.door.ry + Math.PI, Math.min(1, dt * 11));
    me.walk(pass ? 3 : speed, dt);
    if (rush || pos.y > 0) {
      rush -= dt * 16;
      pos.y = Math.max(0, pos.y + rush * dt);
      if (!pos.y) rush = 0;
    }
    me.jump(THREE.MathUtils.smoothstep(pos.y, 0, 0.5));

    if (seat) {
      const s = seat;
      const to = s.spot;
      if (s.on) s.t += dt;
      const ease = (a: number, b: number) => THREE.MathUtils.smoothstep(s.t, a, b);
      const go = ease(0, s.walk);
      pos.set(s.x + (to.x - s.x) * go, 0, s.z + (to.z - s.z) * go);
      if (to === DESK) room.desk.pull((chair = ease(s.walk * 0.4, s.walk + 0.6)));
      if (s.t < s.walk) {
        me.walk(5, dt);
        const face = Math.atan2(to.x - s.x, to.z - s.z);
        me.root.rotation.y = turn(me.root.rotation.y, face, Math.min(1, dt * 12));
      } else {
        me.root.rotation.y = turn(me.root.rotation.y, to.face, Math.min(1, dt * 11));
        me.carry(false);
        me.sit(ease(s.walk, s.walk + 0.6), to.y);
      }
      if (busy && s.on && s.t >= s.walk + 1.7) {
        busy = false;
        openPanel(station('desk'));
      }
    }

    // không ngồi bàn máy: ghế về chỗ cũ, hoặc theo người đang ngồi
    if (seat?.spot !== DESK) {
      const k = THREE.MathUtils.damp(chair, peers.taken(DESK.id) ? 1 : 0, 6, dt);
      if (Math.abs(k - chair) > 1e-4) room.desk.pull((chair = k));
    }

    // cửa phòng game mở khi khách tới gần; ra xa hơn một chút mới tính là rời đi
    if (bound && !path.length) bound = false;
    const by = Math.hypot(pos.x - DOOR.x, pos.z - DOOR.z);
    const here = !!pass || (!at && !seat && (bound || by < (gate ? 2.4 : DOOR.near)));
    if (here !== gate) {
      gate = here;
      paint();
    }
    room.door.open(!!pass || by < 2.4);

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
        const big = h.station === 'contact' ? 1.14 : 1.05;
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
      lamp.intensity += ((making ? 26 : 0) - lamp.intensity) * Math.min(1, dt * 4);
      if (making) {
        // nhân vật đứng giữa lối đi, sau lưng là ngôi nhà
        // màn hình dọc: lùi ra cho cả người lẫn bảng tên nằm trên khung nhập
        const room = 1 - (form.offsetHeight + 70) / host.clientHeight;
        const d = sheet() ? 2.8 / Math.max(0.2, room) / (2 * HALF) : 4.9;
        want.set(0, 1.75, GATE.z + d);
        wantLook.set(0, 1.3, GATE.z);
        pull = 3;
        spin = Math.max(0, spin - dt * 1.7);
        me.root.rotation.y = Math.sin(time * 0.7) * 0.22 + spin * spin * Math.PI * 2;
        me.walk(0, dt);
      } else if (coming) {
        pos.z -= dt * 4.6;
        pos.y = yard(pos.z);
        me.root.rotation.y = turn(me.root.rotation.y, Math.PI, Math.min(1, dt * 9));
        me.walk(4.6, dt);
        front.open(THREE.MathUtils.smoothstep(-pos.z, 0.6, 4.4));
        want.set(0, 2.5, pos.z + 5.6);
        wantLook.set(0, 1.9, pos.z - 3);
        pull = 4;
        if (pos.z < GATE.door) {
          coming();
          coming = null;
        }
      }
    } else {
      walk(dt);
      if (seat && !seat.rest) {
        if (seat.on && seat.t >= seat.walk + 0.85) {
          wantLook.set(SEAT.x, 2.06, -6.12);
          want.set(SEAT.x, 2.06, -4.95);
          pull = 6;
        } else {
          wantLook.set(SEAT.x, 1.6, -5.2);
          want.set(SEAT.x - 2.2, 3.1, tallScreen() ? 1.4 : 0.1);
          pull = 5;
        }
      } else if (seat && seat.spot !== DESK && tallScreen()) {
        // ngồi sô pha trên màn hình dọc: nhìn thẳng vào ghế để thấy đủ hai người
        wantLook.set(HOME_X + 10, 1.7, -1.6);
        want.set(HOME_X + 2.2, 3.1, 0.4);
      } else if (at) {
        const s = tallScreen() ? (at.parts[part] ?? at.shot) : at.shot;
        // lùi đủ xa để thấy trọn khung, chừa chỗ cho thanh nút phía dưới
        const d =
          Math.max(s.wide / (2 * HALF * camera.aspect), s.tall / (2 * HALF)) *
          (shortScreen() ? 1.3 : 1.03);
        wantLook.set(...s.at);
        want
          .set(...s.from)
          .normalize()
          .multiplyScalar(d)
          .add(wantLook);
        const drop = d * HALF * (tallScreen() ? 0.16 : shortScreen() ? 0 : 0.07);
        want.y -= drop;
        wantLook.y -= drop;
      } else if (gate) {
        // nhìn chéo vào cửa, khách đứng quay lưng ở phía trước
        const d = Math.max(4.6 / (2 * HALF * camera.aspect), 5 / (2 * HALF));
        const a = SPOT.door.ry - 0.42;
        wantLook.set(HOME_X + SPOT.door.x + 0.8, 1.75, SPOT.door.z);
        want.set(wantLook.x + Math.sin(a) * d, 2.5, wantLook.z + Math.cos(a) * d);
      } else {
        yaw = Math.min(0.32, Math.max(-0.32, yaw));
        // màn hình dọc: đứng gần hơn để căn phòng lấp đầy, không hở khoảng tối trên trần
        const d = Math.min(18, Math.max(15, 10.2 / (HALF * camera.aspect))) * zoom;
        const x = HOME_X + (pos.x - HOME_X) * (tallScreen() ? 0.8 : 0.25 + (1 - zoom));
        wantLook.set(x, 2.95, -4);
        want.set(x + Math.sin(yaw) * d, 5.5, -4 + Math.cos(yaw) * d);
      }
    }
    // xem sát tường thì khách nhìn bằng mắt mình, không để nhân vật che nội dung
    if (inside) {
      me.showName(!at && (!seat || seat.rest));
      office!.guests.point(at?.id !== 'guests');
    }
    if (inside) me.root.visible = !at || at.id === 'desk' || eye.distanceTo(want) > 3.5;
    // người khác cũng tránh ra khi khách đang đọc sát một góc
    peers.group.visible = inside && me.root.visible;
    if (inside) peers.tick(dt, !at);
    tellPlace();
    invite();
    const k = snap ? 1 : 1 - Math.exp(-dt * pull);
    // đứng gần thì bớt quầng sáng cho chữ và hình trong, rõ
    bloom.strength += ((inside ? (at ? 0.05 : 0.24) : 0.36) - bloom.strength) * k;
    snap = false;
    eye.lerp(want, k);
    look.lerp(wantLook, k);
    // màn mở đầu: dời ngôi nhà sang phải để không nằm sau chữ
    let side = 0;
    // chừa chỗ cho khung tạo nhân vật: bên phải, hoặc phía dưới trên màn hình dọc
    if (making && !sheet()) side = form.offsetWidth / 2;
    else if (host.dataset.state === 'ready' && innerWidth > 900) side = -innerWidth * 0.15;
    const kv = k === 1 ? 1 : Math.min(1, dt * 3);
    shift += (side - shift) * kv;
    // điện thoại: nâng cảnh lên khỏi thanh nút phía dưới
    let lift = 0;
    if (host.dataset.state === 'ready') lift = tallScreen() ? 0.13 : 0;
    else if (inside && !at && (!seat || seat.rest))
      lift = tallScreen() ? 0.06 : shortScreen() ? 0.1 : 0;
    const up = making && sheet() ? form.offsetHeight / 2 - 35 : lift * host.clientHeight;
    rise += (up - rise) * kv;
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
    camera.setViewOffset(w, h, shift, rise, w, h);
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
  // trang chủ dẫn tới /nha#phong (tạo nhân vật rồi vào) hoặc /nha#services, #contact... (thẳng một góc);
  // phòng game dẫn về /nha#cua (đứng trước cửa)
  const goal = location.hash.slice(1);
  const back = goal === 'cua';
  const direct = back || STATIONS.some((s) => s.id === goal);
  await renderer.compileAsync(scene, camera).catch(() => {});
  step(0.016);
  draw(true);
  if (!direct && goal !== 'phong') {
    host.dataset.state = 'ready';
    el('start').focus({ preventScroll: true });
  }
  renderer.setAnimationLoop(frame);
  if (direct) {
    if (saved.name) {
      live.named = true;
      live.name = saved.name;
      me.name(saved.name);
      void book.join(saved);
    }
    await enter(back);
    // ảnh tĩnh của trang chủ tan dần, để lộ căn phòng thật
    document.documentElement.classList.remove('direct');
    if (!back) setTimeout(() => visit(goal as Station['id']), still ? 0 : 700);
  } else if (goal === 'phong') {
    await make();
    document.documentElement.classList.remove('guest');
  }

  if (import.meta.env.DEV)
    Object.assign(window, {
      __nha: {
        visit,
        overview,
        goDoor,
        /** Vào thẳng phòng, bỏ qua bước tạo nhân vật. */
        enter,
        /** Đặt nội dung bảng khách khi ghi ảnh. */
        guests: (b: Parameters<NonNullable<typeof office>['guests']['set']>[0]) =>
          office!.guests.set(b),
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
            gate,
            part,
            path: path.length,
            x: pos.x - HOME_X,
            z: pos.z,
            ratio,
            peers: peers.size,
            seat: seat?.spot.id ?? 0,
          };
        },
      },
    });
}
