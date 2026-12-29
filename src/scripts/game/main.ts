/** Vòng lặp chính của phòng game. Máy chủ (khach/src/tran.js) quyết định trúng, máu và điểm; ở đây chỉ vẽ và điều khiển. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  aim,
  BODY,
  BOMB,
  GUNS,
  KNIFE,
  MAPS,
  MOVE,
  PAD,
  POWER,
  POWERS,
  rayBody,
  scatter,
  SWAP,
} from '../../../khach/src/san.js';
import {
  DOI,
  DUA,
  isCode,
  LADDER,
  levelOf,
  MAY,
  MODES,
  rung,
  TEAMS,
  WAVES,
} from '../../../khach/src/phong.js';
import { load as guest } from '../nha/guest';
import { loadFont } from '../nha/kit';
import { playerKey } from './api';
import { buildArena } from './arena';
import type { Arena, San } from './arena';
import { buildControls } from './controls';
import { buildEffects, buildSound } from './effects';
import { about, buildLobby } from './lobby';
import { connect } from './net';
import type { Dot, Line, Lost, News, Prize, Score, Spot } from './net';
import { buildCrowd, SIDES } from './players';
import type { One } from './players';
import { buildPodium } from './podium';
import { buildStats } from './stats';
import { buildBombs, buildGift, buildGuide, buildPacks, buildPads, portraits } from './weapons';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const host = el('game');

/** Vẽ người khác lùi lại chừng này để luôn có hai mốc mà đi mượt ở giữa (ms). */
const LAG = 100;
/** Nhịp báo chỗ đứng cho máy chủ (giây), và thời gian chạm đất tối thiểu giữa hai lần nhảy. */
const TELL = 1 / 15;
const REST = 0.12;
/** Hạ tiếp trong khoảng này thì tính là liền tay (ms). */
const COMBO = 4500;
const CHEER = ['', '', 'Hạ đôi!', 'Hạ ba!', 'Hạ bốn!', 'Không ai cản nổi!'];
/** Hạ từng này mạng mà chưa chết thì báo cho cả phòng. */
const STREAK = 5;
/** Màn hình giật mỗi phát, theo thứ tự GUNS (radian). */
const KICK = [0.012, 0.007, 0.045, 0.055];
/** Số mạng nhiều nhất trong một trận, giữ trên máy của khách. */
const BEST = 'nha-ky-luc';

boot().catch((e) => {
  console.error(e);
  host.dataset.state = 'failed';
  el('menu-text').textContent = 'Trình duyệt này không mở được cảnh 3D nên chưa chơi được.';
  el('go').hidden = true;
});

async function boot() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const low = touch || innerWidth < 768;
  host.classList.toggle('touch', touch);
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  await loadFont();

  let ratio = Math.min(devicePixelRatio, low ? 1.5 : 1.75);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !low;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 120);
  /** Bản đồ đang chơi, và bản đồ dựng sẵn cho trận sau. */
  let arena = buildArena(0, !low);
  let spare: Arena | null = null;
  let map: San = arena.map;
  arena.dress(scene);
  scene.add(arena.group);
  const fx = buildEffects(scene);
  const sound = buildSound();
  const crowd = buildCrowd(
    scene,
    !low,
    (at, n) => fx.drop(at, n),
    () => map,
  );
  const bombs = buildBombs(scene, () => map);
  const guide = buildGuide(scene);
  const packs = buildPacks(scene, still, map.packs);
  const pads = buildPads(scene, still, map.pads);
  const gift = buildGift(scene, still);
  /** Dựng sẵn bản đồ `no` lúc nghỉ giữa trận để khi vào trận không khựng. */
  const prepare = async (no: number) => {
    if (spare?.no === no || arena.no === no) return;
    spare?.free();
    const next = (spare = buildArena(no, !low));
    await renderer.compileAsync(next.group, camera, scene).catch(() => {});
  };
  const travel = (no: number) => {
    if (arena.no === no) return;
    if (spare?.no !== no) void prepare(no);
    scene.remove(arena.group);
    arena.free();
    arena = spare!;
    spare = null;
    map = arena.map;
    scene.add(arena.group);
    arena.dress(scene);
    packs.place(map.packs);
    pads.place(map.pads);
    fx.clean();
  };

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }),
  );
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 0.97);
  const podium = buildPodium(still);
  const view = new RenderPass(scene, camera);
  composer.addPass(view);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    // màn hình dọc rất hẹp: mở góc nhìn để còn thấy hai bên
    camera.fov = w < h ? 78 : 62;
    camera.updateProjectionMatrix();
    podium.size(w, h);
  };
  // theo dõi chính khung game: xoay máy hay ẩn hiện thanh địa chỉ đều đổi cỡ khung
  new ResizeObserver(resize).observe(host);
  resize();

  // ---------- trạng thái ----------
  const me = guest();
  let line: Line | null = null;
  let id = 0;
  /** Đã vào được trận và đang nối. */
  let joined = false;
  /** Đã từng cầm nhân vật trong lần vào phòng này. */
  let played = false;
  let ends = 0;
  let resting = false;
  /** Chế độ (số thứ tự trong MODES), điểm hai đội, tình hình chống robot và bản đồ trận sau. */
  let mode = 0;
  let sides: [number, number] = [0, 0];
  let dot: Dot = { n: 0, lives: 0, at: 0, left: 0 };
  let soon = 0;
  let score: Score[] = [];
  const pos = new THREE.Vector3();
  let rise = 0;
  /** Vật phẩm mạnh đang có: gấp đôi sát thương và chạy nhanh tới lúc nào (giờ máy chủ), khiên còn bao nhiêu. */
  let twice = 0;
  let fast = 0;
  let armor = 0;
  /** Thời gian đã đứng trên đất, và thời gian từ lần báo chỗ đứng gần nhất. */
  let ground = 0;
  let quiet = 0;
  let told = '';
  let hp = 100;
  /** Giờ máy chủ lúc được hồi sinh; 0 là đang sống. */
  let back = 0;
  let killer = '';
  /** Súng đang cầm; súng đã chọn cho lần hồi sinh sau nằm ở `hello.gun`. */
  let gun = 0;
  const key = playerKey();
  const hello = { name: me.name, look: me.look, gun: 0, key, skin: 0 };
  try {
    const n = Number(localStorage.getItem('nha-sung'));
    if (GUNS[n]) hello.gun = n;
  } catch {
    // trình duyệt không cho lưu: dùng súng trường
  }
  let ammo = GUNS[0]!.clip;
  /** Đang cầm dao, lúc được chém tiếp, số bom còn lại và lúc được ném tiếp. */
  let blade = false;
  let cut = 0;
  let left = BOMB.count;
  let threw = 0;
  /** Đang giữ nút để ngắm bom. */
  let arming = false;
  let landing: number[] = [];
  /** Máy quay lùi ra để ngắm bom, 0 đến 1. */
  let wide = 0;
  /** Mức phóng to của súng ngắm, 0 đến 1; và máy quay đang rung vì bom nổ gần. */
  let near = 0;
  let shake = 0;
  /** Màn hình hất lên vì súng giật (radian); chỉ hình rung chứ hướng bắn không lệch. */
  let kick = 0;
  /** Số mạng hạ liền tay (cách nhau dưới COMBO ms), lần hạ gần nhất, và số mạng mỗi người hạ từ lúc sống lại. */
  let combo = 0;
  let felled = 0;
  const runs = new Map<number, number>();
  let killerId = 0;
  let beat = 0;
  let tock = 0;
  const blast = new THREE.Vector3();
  /** Giờ của trang lúc nạp xong, và lúc được bắn viên kế. */
  let loaded = 0;
  let loading = 1;
  let next = 0;
  /** Đã xin máy chủ nạp đạn lúc nào, để không xin dồn dập. */
  let asked = 0;
  let speed = 0;
  let tab = false;

  // ---------- chữ trên màn hình ----------
  const put = (e: HTMLElement, text: string) => {
    if (e.textContent !== text) e.textContent = text;
  };
  const teamOf = (n: number) => crowd.all.get(n)?.team ?? 0;
  /** Người này có phải đối thủ của mình không. */
  const foe = (o: One) =>
    o.id !== id && (mode === DOI ? o.team !== teamOf(id) : mode === MAY ? o.bot : true);
  /** Đua lên súng: đang ở bậc dao nên chỉ được chém. */
  const onlyKnife = (n = id) =>
    mode === DUA && rung(score.find((s) => s.id === n)?.kills ?? 0) === LADDER.guns.length;
  const nameOf = (n: number) => (n === id ? 'Bạn' : (crowd.all.get(n)?.name ?? 'Ai đó'));
  const say = el('say');
  let sayEnd = 0;
  /** Dòng chữ lớn giữa màn hình, tự tắt sau `s` giây; `pop` thì bật to lên một nhịp. */
  const shout = (text: string, s = 2, pop = false) => {
    put(say, text);
    if (pop && !still) say.animate([{ scale: 1.5 }, { scale: 1 }], 180);
    sayEnd = performance.now() + s * 1000;
  };
  const feed = (text: string, mine: boolean) => {
    const li = document.createElement('li');
    li.textContent = text;
    li.classList.toggle('mine', mine);
    const list = el('feed');
    list.append(li);
    while (list.children.length > 4) list.firstChild!.remove();
    setTimeout(() => li.remove(), 5000);
  };
  /** Dòng chữ cạnh đồng hồ: thứ quan trọng nhất của chế độ đang chơi. */
  const paintRank = () => {
    const i = score.findIndex((s) => s.id === id);
    const boss = [...crowd.all.values()].find((o) => o.name === 'Trùm Robot' && o.way.length);
    put(
      el('rank'),
      resting
        ? `Sắp tới: ${MAPS[soon]!.name}`
        : i < 0
          ? ''
          : mode === DOI
            ? `${TEAMS[0]} ${sides[0]}, ${TEAMS[1]} ${sides[1]}`
            : mode === DUA
              ? `Hạ ${score[i]!.kills}/${LADDER.goal}`
              : mode === MAY
                ? dot.at
                  ? `Đợt ${dot.n + 1} sắp ra`
                  : `Đợt ${dot.n}/${WAVES}, ${boss && boss.hp > 0 ? `trùm còn ${boss.hp} máu` : `còn ${dot.left} robot`}, ${dot.lives} mạng`
                : `Hạng ${i + 1}/${score.length} · Hạ ${score[i]!.kills}`,
    );
  };
  const paintScore = () => {
    paintRank();
    el('rows').replaceChildren(
      ...score.map((s) => {
        const tr = document.createElement('tr');
        tr.classList.toggle('mine', s.id === id);
        if (mode === DOI) tr.style.setProperty('--team', `#${SIDES[teamOf(s.id)]!.toString(16)}`);
        for (const v of [nameOf(s.id), s.kills, s.deaths]) {
          const td = document.createElement('td');
          td.textContent = String(v);
          tr.append(td);
        }
        return tr;
      }),
    );
  };
  const paintBoard = () => {
    el('board').hidden = !(tab || (resting && !podium.on));
    el('board').classList.toggle('teams', mode === DOI);
    const top = score[0];
    put(
      el('board-title'),
      !resting || !top?.kills
        ? 'Bảng điểm'
        : top.id === id
          ? 'Bạn thắng trận này'
          : `${nameOf(top.id)} thắng trận này`,
    );
  };
  const paintLife = () => {
    put(el('hp'), String(hp));
    el('hp-bar').style.scale = `${hp / 100} 1`;
    el('life').classList.toggle('low', hp <= 40);
  };
  const paintAmmo = () => {
    put(el('shots'), loaded || blade ? '' : String(ammo));
    put(el('clip'), blade ? 'Dao' : loaded ? 'Đang nạp' : `/ ${GUNS[gun]!.clip}`);
    put(el('bombs'), String(left));
    el('bomb').classList.toggle('none', !left);
    host.classList.toggle('scoped', gun === 3 && !blade);
  };
  /** Bật một lớp trong chốc lát; bật lại khi còn đang bật thì tính lại từ đầu. */
  const blink = (e: HTMLElement, cls: string, ms: number) => {
    let timer = 0;
    return () => {
      clearTimeout(timer);
      e.classList.add(cls);
      timer = window.setTimeout(() => e.classList.remove(cls), ms);
    };
  };
  const flashHit = blink(el('cross'), 'hit', 110);
  const flashHeal = blink(el('life'), 'heal', 500);
  const flashHurt = blink(el('hurt'), 'on', 90);

  const flashKill = blink(el('cross'), 'kill', 260);
  /** Điện thoại rung theo nhịp này; iPhone không hỗ trợ thì thôi. */
  const buzz = (beats: number | number[]) => {
    if (touch) navigator.vibrate?.(beats);
  };
  /** Số máu vừa lấy được, bay lên từ chỗ trúng. */
  const digits = Array.from({ length: 10 }, () => {
    const e = document.createElement('b');
    el('digits').append(e);
    return { e, at: new THREE.Vector3(), life: 0, side: 0 };
  });
  let nextDigit = 0;
  const count = (n: number, at: THREE.Vector3, head: boolean) => {
    const g = digits[nextDigit++ % digits.length]!;
    g.at.copy(at);
    g.at.y += 0.35;
    g.life = 1;
    g.side = Math.random() * 44 - 22;
    put(g.e, String(n));
    g.e.classList.toggle('head', head);
  };
  const flat = new THREE.Vector3();
  const drift = (dt: number) => {
    for (const g of digits) {
      if (g.life <= 0) continue;
      g.life -= dt * 1.3;
      flat.copy(g.at).project(camera);
      const seen = g.life > 0 && flat.z < 1;
      g.e.style.opacity = seen ? String(Math.min(1, g.life * 2.5)) : '0';
      if (!seen) continue;
      const x = ((flat.x + 1) / 2) * host.clientWidth + g.side;
      const y = ((1 - flat.y) / 2) * host.clientHeight - (1 - g.life) * 46;
      g.e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
  };
  /** Hết trận: so với kỷ lục cũ, trả về dòng chữ để hiện. */
  const paintBest = () => {
    const mine = resting ? (score.find((s) => s.id === id)?.kills ?? 0) : 0;
    let best = 0;
    try {
      best = Number(localStorage.getItem(BEST)) || 0;
      if (mine > best) localStorage.setItem(BEST, String(mine));
    } catch {
      // trình duyệt không cho lưu: chỉ so trong trận này
    }
    const text =
      !resting || !Math.max(mine, best)
        ? ''
        : mine > best
          ? `Kỷ lục mới: ${mine} mạng`
          : `Kỷ lục của bạn: ${best} mạng`;
    put(el('best'), text);
    put(el('end-best'), text);
    el('end-best').classList.toggle('new', mine > best);
  };
  /** Màn kết thúc: bục ba người đứng đầu và số liệu của mình. Không ai hạ được ai thì chỉ có bảng điểm. */
  const paintEnd = (win: number[] = []) => {
    podium.hide();
    const top = score.filter((s) => s.kills && (mode !== DOI || !win.length || win.includes(s.id)));
    const on = resting && top.length > 0;
    if (on) {
      podium.show(
        top.slice(0, 3).flatMap((s) => {
          const o = crowd.all.get(s.id);
          return o ? [{ ...o, label: `${nameOf(s.id)}, ${s.kills} mạng` }] : [];
        }),
        mode === DOI,
      );
    }
    view.scene = podium.on ? podium.scene : scene;
    view.camera = podium.on ? podium.camera : camera;
    el('end').hidden = !podium.on;
    host.classList.toggle('ended', podium.on);
    if (!podium.on) return;
    const place = score.findIndex((s) => s.id === id);
    const mine = score[place];
    const won = win.includes(id);
    const first = nameOf(score[0]!.id);
    const [title, text] =
      mode === DOI
        ? win.length
          ? [
              won ? 'Đội bạn thắng' : 'Đội bạn thua',
              `${TEAMS[0]} ${sides[0]}, ${TEAMS[1]} ${sides[1]}`,
            ]
          : ['Hai đội hòa', `Mỗi đội ${sides[0]} mạng`]
        : mode === MAY
          ? won
            ? ['Cả phòng đã thắng', `Vượt hết ${WAVES} đợt robot`]
            : ['Robot thắng trận này', `Cả phòng dừng ở đợt ${Math.max(1, dot.n)}/${WAVES}`]
          : won
            ? ['Bạn thắng trận này', `Hơn ${score.length - 1} đối thủ`]
            : [
                place === 1
                  ? 'Bạn về nhì'
                  : place === 2
                    ? 'Bạn về ba'
                    : `Bạn đứng hạng ${place + 1}`,
                `${first} thắng trận này`,
              ];
    put(el('end-title'), title!);
    put(el('end-text'), text!);
    put(el('end-me'), mine ? `Hạ ${mine.kills}, bị hạ ${mine.deaths}` : '');
    put(el('end-xp'), '');
    const shown = new Set(top.slice(0, 3).map((s) => s.id));
    el('end-rest').replaceChildren(
      ...score.flatMap((s, i) => {
        if (shown.has(s.id)) return [];
        const li = document.createElement('li');
        li.classList.toggle('mine', s.id === id);
        for (const [tag, v] of [
          ['span', `${i + 1}. ${nameOf(s.id)}`],
          ['b', String(s.kills)],
        ] as const) {
          const e = document.createElement(tag);
          e.textContent = v;
          li.append(e);
        }
        return [li];
      }),
    );
  };
  const paintPrize = (m: Prize) => {
    const text = [
      `Thêm ${m.got} kinh nghiệm`,
      ...(m.up ? [`Lên cấp ${levelOf(m.xp)}`] : []),
      ...m.done.map((q) => `Xong nhiệm vụ: ${q}`),
    ];
    el('end-xp').textContent = text.join('. ') + '.';
    void stats.refresh();
  };

  // ---------- màn chờ ----------
  const go = el<HTMLButtonElement>('go');
  const leave = el<HTMLButtonElement>('leave');
  /** Phòng đang nhắm tới: mã phòng, tên phòng chung, hoặc trống để vào phòng chung còn chỗ. */
  let code = '';
  /** Được mời vào phòng này qua link nhưng chưa bấm vào. */
  let invited = '';
  /** Lời báo thay cho lời chào, ví dụ vì sao vừa bị rời phòng; mất khi khách làm việc khác. */
  let notice: [string, string] | null = null;
  const HELLO = me.name
    ? `Bạn chơi với tên ${me.name}.`
    : 'Bạn đang hiện tên Khách. Muốn hiện tên mình thì ghi tên trong nhà của Tuấn.';
  /** Vẽ lại tiêu đề, lời nhắn và hai nút dưới cùng theo việc đang làm. */
  const paintMenu = () => {
    const { room, view: at } = lobby;
    const waiting = !!line && !!room && !room.playing;
    const editing = at === 'new' && !!room;
    const [title, text, button, back] = lobby.busy
      ? ['Tạo phòng', 'Đang tạo phòng…', 'Đang tạo…', 'Quay lại']
      : at === 'new'
        ? [
            editing ? 'Sửa phòng' : 'Tạo phòng',
            'Chọn xong thì gửi link cho bạn bè.',
            editing ? 'Lưu' : 'Tạo phòng',
            'Quay lại',
          ]
        : waiting
          ? [
              room.cfg.name,
              about(room.cfg),
              lobby.host ? 'Bắt đầu' : lobby.ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng',
              'Rời phòng',
            ]
          : joined
            ? played
              ? [
                  'Đang tạm dừng',
                  'Trận đấu vẫn tiếp tục và nhân vật vẫn đứng trong sân.',
                  'Chơi tiếp',
                  'Rời trận',
                ]
              : [
                  'Trận đã bắt đầu',
                  `${MODES[mode]!.name}: ${MODES[mode]!.text.toLowerCase()}.`,
                  'Vào trận',
                  'Rời trận',
                ]
            : line
              ? ['Đang nối tới phòng', 'Chờ một chút…', 'Đang nối…', 'Thôi']
              : invited
                ? [`Lời mời vào phòng ${invited}`, HELLO, 'Vào phòng', '']
                : notice
                  ? [...notice, code ? 'Vào lại' : 'Chơi nhanh', '']
                  : ['Phòng game', HELLO, 'Chơi nhanh', ''];
    put(el('menu-title'), title!);
    put(el('menu-text'), text!);
    put(go, button!);
    go.disabled = lobby.busy || (!!line && !joined && !waiting);
    put(leave, back!);
    leave.hidden = !back;
    el('home').hidden = !!back;
  };
  const menu = () => {
    host.dataset.state = 'menu';
    paintMenu();
  };
  const LOST: Record<Lost, [string, string]> = {
    yen: ['Bạn đã rời trận', 'Bạn đứng yên hơn một phút nên chỗ được nhường cho người khác.'],
    day: ['Phòng đã đủ người', 'Bạn đợi một lát rồi vào lại, hoặc chọn phòng khác.'],
    mat: ['Mất kết nối', 'Chưa nối được tới phòng game. Bạn kiểm tra mạng rồi thử lại.'],
    khong: ['Không tìm thấy phòng', 'Mã phòng sai hoặc phòng đã đóng. Bạn hỏi lại người mời nhé.'],
    moi: ['Bạn được mời ra', 'Chủ phòng đã mời bạn ra. Bạn vẫn chơi được ở phòng khác.'],
    cho: ['Phòng chờ đã đóng', 'Phòng chờ quá 5 phút mà chưa bắt đầu.'],
    do: ['Nhập sai mã nhiều lần', 'Bạn đợi 10 phút rồi thử lại, trong lúc đó vẫn chơi nhanh được.'],
  };
  /** Dọn sân khi không còn ở trong trận. */
  const quit = () => {
    joined = resting = played = false;
    crowd.clear();
    bombs.clear();
    paintEnd();
    put(say, '');
    c.fire = false;
    c.stop();
  };
  /** Địa chỉ trang mang theo mã phòng, để tải lại trang vẫn về đúng phòng. */
  const tag = (to: string) => history.replaceState(null, '', isCode(to) ? `#${to}` : '/game');
  const lost = (why: Lost | null) => {
    joined = false;
    c.fire = false;
    if (!why) {
      shout('Mất mạng, đang nối lại', 60);
      if (!c.active) paintMenu();
      return;
    }
    line = null;
    quit();
    notice = LOST[why];
    if (why !== 'mat' && why !== 'yen' && why !== 'day') {
      code = '';
      tag('');
    }
    lobby.update(null);
    menu();
  };
  /** Rời hẳn phòng, về màn chọn phòng. */
  const away = () => {
    line?.close();
    line = null;
    code = '';
    notice = null;
    tag('');
    quit();
    lobby.update(null);
    menu();
  };
  const dial = () => {
    hello.skin = stats.skin;
    tag(code);
    line = connect(hello, code, hear, lost);
  };
  /** Vào phòng `to`; phòng đang đánh thì vào điều khiển nhân vật luôn. */
  const enter = (to: string, live: boolean) => {
    if (line) away();
    invited = '';
    notice = null;
    code = to;
    sound.wake();
    if (live) c.start(touch);
    else {
      dial();
      paintMenu();
    }
  };
  const lobby = buildLobby(
    { key, name: me.name },
    { enter, send: (m) => line?.room(m), turn: () => paintMenu() },
  );
  const stats = buildStats(key, (skin) => line?.dye(skin));

  // ---------- điều khiển ----------
  const load = () => {
    if (!joined || back || loaded || ammo === GUNS[gun]!.clip) return;
    const now = performance.now();
    if (now - asked < 300) return;
    asked = now;
    line?.load();
  };
  const c = buildControls(
    canvas,
    el('pad'),
    {
      fire: el('fire'),
      jump: el('hop'),
      load: el('load'),
      knife: el('knife'),
      bomb: el('bomb'),
      zoom: el('zoom'),
    },
    {
      play(yes) {
        if (yes) {
          host.dataset.state = 'play';
          host.focus();
          played = true;
          if (!line) dial();
          if (!joined) shout('Đang vào trận', 60);
          return;
        }
        tab = false;
        paintBoard();
        if (!line) return;
        turn(el(lobby.room ? 'tab-play' : 'tab-pick'));
        menu();
      },
      load,
      score(show) {
        tab = show;
        paintBoard();
      },
      hold(knife) {
        blade = knife || onlyKnife();
        c.zoom = false;
        paintAmmo();
      },
      knife: () => stab(performance.now()),
      bomb(step) {
        if (step === 'nem' && arming) toss(performance.now());
        arming = step === 'ngam';
        // xong thì nhìn tiếp đúng hướng máy quay đang nhìn, không hất lên trời
        if (!arming) {
          c.pitch = gaze();
          wide = 0;
        }
      },
    },
  );
  // ba thẻ của màn chờ: bấm, hoặc dùng phím mũi tên khi đang đứng ở hàng thẻ
  const tabs = [...document.querySelectorAll<HTMLElement>('#tabs [role=tab]')];
  const turn = (to: HTMLElement) =>
    tabs.forEach((t) => {
      const on = t === to;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      el(t.getAttribute('aria-controls')!).classList.toggle('on', on);
      if (on && t.id === 'tab-me') void stats.refresh();
    });
  tabs.forEach((t, i) => {
    t.onclick = () => turn(t);
    t.onkeydown = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const to = tabs[(i + step + tabs.length) % tabs.length]!;
      turn(to);
      to.focus();
    };
  });
  const shown = document.querySelectorAll('#show .one');
  const showGun = () => shown.forEach((o, i) => o.classList.toggle('on', i === hello.gun));
  showGun();
  document.querySelectorAll<HTMLInputElement>('input[name=gun]').forEach((box) => {
    box.checked = Number(box.value) === hello.gun;
    box.onchange = () => {
      hello.gun = Number(box.value);
      showGun();
      line?.pick(hello.gun);
      try {
        localStorage.setItem('nha-sung', box.value);
      } catch {
        // không lưu được thì chỉ có tác dụng lần này
      }
      put(
        el('gun-note'),
        !joined
          ? ''
          : mode === DUA
            ? 'Đua lên súng thì súng tự đổi theo số mạng.'
            : 'Bạn dùng súng này từ lần hồi sinh sau.',
      );
    };
  });
  go.onclick = () => {
    sound.wake();
    const { room } = lobby;
    if (lobby.view === 'new') return void lobby.submit();
    if (invited) return enter(invited, false);
    if (line && room && !room.playing) {
      if (!lobby.host) return line.room({ t: 'san', ok: !lobby.ready });
      line.room({ t: 'dau' });
    } else if (!line && !notice) code = '';
    notice = null;
    c.start(touch);
  };
  leave.onclick = () => {
    if (lobby.view === 'new') return lobby.show(lobby.room ? 'wait' : 'home');
    away();
  };
  el('pause').onclick = () => c.stop();
  el('clock').onclick = () => {
    tab = !tab;
    paintBoard();
  };
  const sense = el<HTMLInputElement>('sense');
  sense.value = String(c.sense);
  const paintSense = () => put(el('sense-n'), c.sense.toFixed(1).replace('.', ','));
  sense.oninput = () => {
    c.sense = Number(sense.value);
    paintSense();
  };
  paintSense();
  const soundBtn = el('sound');
  const paintSound = () => {
    put(soundBtn, `Âm thanh: ${sound.on ? 'bật' : 'tắt'}`);
    soundBtn.setAttribute('aria-pressed', String(sound.on));
  };
  soundBtn.onclick = () => {
    sound.toggle();
    paintSound();
  };
  paintSound();

  // ---------- tin từ máy chủ ----------
  const stand = (p: Spot, turn: boolean) => {
    pos.set(p[0], p[1], p[2]);
    rise = 0;
    if (turn) [, , , c.yaw, c.pitch] = p;
    told = '';
  };
  const reborn = (p: Spot, n: number) => {
    stand(p, true);
    hp = 100;
    back = 0;
    gun = n;
    ammo = GUNS[gun]!.clip;
    loaded = next = asked = cut = threw = 0;
    left = onlyKnife() ? 0 : BOMB.count;
    combo = kick = wide = 0;
    twice = fast = armor = 0;
    blade = onlyKnife();
    c.zoom = arming = false;
    put(el('gun-note'), '');
    paintLife();
    paintAmmo();
  };
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  /** Tia laser của người `n` theo hướng d, dài `far` tính từ mắt. */
  const drawShot = (n: number, d: readonly number[], far: number) => {
    const o = crowd.all.get(n);
    if (!o) return;
    const at = n === id ? pos : o.body.root.position;
    crowd.muzzle(o, from);
    // hoa cải bắn nhiều tia một lúc thì chỉ lóe một lần
    if (o.kick < 1) fx.flash(from, o.gun);
    o.kick = 1;
    to.set(at.x + d[0]! * far, at.y + BODY.eye + d[1]! * far, at.z + d[2]! * far);
    fx.ray(from, to, o.color);
  };
  /** Nghe to nhỏ theo khoảng cách, 0 đến 1. */
  const hearing = (at: THREE.Vector3) => Math.max(0, 1 - at.distanceTo(pos) / 26);
  /** Máu bắn ra từ chỗ trúng, theo hướng từ người ra đòn (hoặc quả bom) tới người trúng. */
  const wound = new THREE.Vector3();
  const way = new THREE.Vector3();
  function wounded(m: Extract<News, { t: 'trung' }>) {
    const q = crowd.all.get(m.id);
    if (!q) return;
    const by = crowd.all.get(m.by);
    const at = m.id === id ? pos : q.body.root.position;
    const src = m.how === 'bom' ? blast : m.by === id ? pos : by?.body.root.position;
    way.set(0, 0, 0);
    if (src) way.subVectors(at, src).setY(0);
    const far = way.length();
    way.normalize();
    // súng: độ cao chỗ trúng suy ra từ góc ngắm; dao và bom thì lấy giữa ngực
    const pitch = m.by === id ? c.pitch : (by?.pitch ?? 0);
    const high = m.how === 'sung' && src ? src.y + BODY.eye + Math.tan(pitch) * far - at.y : 1.15;
    wound.copy(at).addScaledVector(way, -0.25);
    wound.y += THREE.MathUtils.clamp(high, 0.4, 1.7);
    if (m.by === id && m.id !== id)
      count(Math.max(1, q.hp - m.hp + (m.soak ?? 0)), wound, !!m.head);
    const big = m.id === id ? 0.5 : THREE.MathUtils.clamp(0.9 + wound.distanceTo(pos) / 14, 1, 2.2);
    fx.bleed(wound, way, Math.max(10, q.hp - m.hp), big);
    q.hp = m.hp;
    if (!still) q.jolt = 1;
  }

  /** Phần chung của tin vào trận và tin đổi trận. */
  const settle = (m: Extract<News, { t: 'chao' | 'tran' }>) => {
    ends = m.ends;
    resting = m.phase === 'nghi';
    score = m.score;
    ({ mode, sides, dot, soon } = m);
    travel(m.map);
    packs.set(m.packs);
    gift.set(m.gift, map.gift, m.now);
  };
  /** Đua lên súng: ai ở bậc dao thì cầm dao. */
  const knives = () => {
    for (const o of crowd.all.values()) if (o.id !== id) o.blade = onlyKnife(o.id);
  };
  const intro = () =>
    mode === MAY
      ? `${map.name}. Cùng nhau vượt ${WAVES} đợt robot`
      : mode === DOI
        ? `${map.name}. Bạn ở đội ${TEAMS[teamOf(id)]}`
        : mode === DUA
          ? `${map.name}. Hạ ${LADDER.goal} mạng trước là thắng`
          : `${map.name}. Bắn hạ nhiều nhất là thắng`;

  function hear(m: News) {
    switch (m.t) {
      case 'phong': {
        lobby.update(m);
        if (m.playing) break;
        // chủ phòng đưa mọi người về phòng chờ
        if (joined) quit();
        turn(el('tab-play'));
        menu();
        break;
      }
      case 'loi':
        lobby.reject();
        break;
      case 'thuong':
        paintPrize(m);
        break;
      case 'dot': {
        const was = dot;
        dot = m;
        paintRank();
        if (m.n > was.n) shout(m.n === WAVES ? 'Đợt cuối: có trùm' : `Đợt ${m.n}`, 2, true);
        else if (m.at && !was.at) shout('Hết đợt, nghỉ một chút', 2);
        break;
      }
      case 'len': {
        const o = crowd.all.get(m.id);
        if (o) o.gun = m.gun;
        const last = m.step === LADDER.guns.length;
        if (o && m.id !== id) o.blade = last;
        if (m.id !== id) {
          if (last) feed(`${nameOf(m.id)} đã tới bậc dao`, false);
          break;
        }
        gun = m.gun;
        ammo = GUNS[gun]!.clip;
        loaded = 0;
        blade = last;
        c.zoom = false;
        if (last) left = 0;
        paintAmmo();
        // để lời báo vừa hạ ai hiện xong đã
        setTimeout(
          () =>
            shout(
              last ? 'Hai mạng cuối phải dùng dao' : `Đổi sang ${GUNS[gun]!.name.toLowerCase()}`,
              1.6,
            ),
          1000,
        );
        break;
      }
      case 'doi': {
        const o = crowd.all.get(m.id);
        if (!o) break;
        crowd.add({ ...o, team: m.team }, m.id === id, true);
        if (m.id === id) {
          crowd.all.get(id)!.body.carry(false);
          feed(`Bạn chuyển sang đội ${TEAMS[m.team]}`, true);
        }
        break;
      }
      case 'son': {
        const o = crowd.all.get(m.id);
        if (o) o.skin = m.skin;
        break;
      }
      case 'chao':
        crowd.clear();
        bombs.clear();
        runs.clear();
        id = m.me;
        joined = true;
        settle(m);
        paintEnd();
        for (const f of m.people) crowd.add(f, f.id === id, mode === DOI);
        knives();
        // ba lô che mất súng khi nhìn từ sau lưng
        crowd.all.get(id)!.body.carry(false);
        reborn(m.p, m.people.find((f) => f.id === id)!.gun);
        paintScore();
        paintBoard();
        shout(intro(), 3);
        if (c.active) break;
        // chủ phòng vừa bắt đầu trận: vào luôn nếu trình duyệt còn cho giữ chuột, không thì mời bấm
        if (touch || navigator.userActivation?.isActive) c.start(touch);
        else menu();
        sound.appear();
        break;
      case 'vao':
        crowd.add(m, false, mode === DOI);
        if (!m.bot) feed(`${m.name} vào phòng`, false);
        if (mode !== MAY || !m.bot) score.push({ id: m.id, kills: 0, deaths: 0 });
        paintScore();
        break;
      case 'roi': {
        const o = crowd.all.get(m.id);
        if (o && !o.bot) feed(`${o.name} rời phòng`, false);
        crowd.remove(m.id);
        score = score.filter((s) => s.id !== m.id);
        paintScore();
        break;
      }
      case 'song':
        crowd.respawn(m.id, m.p, line!.now(), m.gun);
        knives();
        if (m.id !== id) break;
        reborn(m.p, m.gun);
        put(say, '');
        break;
      case 'n': {
        crowd.news(m.at, m.list);
        const mine = m.list.find((r) => r[0] === id);
        if (mine && mine[6] !== hp) {
          // vừa hạ được đối thủ nên được hồi máu
          if (mine[6] > hp && !back) flashHeal();
          hp = mine[6];
          paintLife();
        }
        break;
      }
      case 've':
        stand(m.p, false);
        break;
      case 'ban': {
        // tia của mình đã vẽ ngay lúc bấm
        if (m.id === id) {
          ammo = Math.min(ammo, m.ammo);
          paintAmmo();
          break;
        }
        const o = crowd.all.get(m.id);
        if (!o) break;
        for (const r of [m, ...(m.more ?? [])]) drawShot(m.id, aim(...r.d), r.far);
        sound.shot(o.gun, hearing(o.body.root.position) * 0.6);
        break;
      }
      case 'chem': {
        const o = crowd.all.get(m.id);
        if (!o || m.id === id) break;
        crowd.slash(o);
        fx.slash(o.body.root.position, o.yaw);
        sound.slash(hearing(o.body.root.position));
        break;
      }
      case 'bom':
        bombs.add(m.n, m.p, m.d, m.at);
        if (m.id !== id) break;
        left = m.left;
        paintAmmo();
        break;
      case 'no':
        bombs.remove(m.n);
        blast.set(...m.p);
        fx.boom(blast);
        sound.boom(hearing(blast));
        if (!still) shake = Math.max(shake, 1 - blast.distanceTo(pos) / 11);
        break;
      case 'mau':
        packs.take(m.i, m.back);
        if (m.id !== id) break;
        hp = m.hp;
        paintLife();
        flashHeal();
        sound.heal();
        break;
      case 'qua':
        gift.set(m.gift, map.gift, line!.now());
        if (m.id !== id) {
          feed(`${nameOf(m.id)} lấy ${POWERS[m.kind]!.toLowerCase()}`, false);
          break;
        }
        if (m.kind === 0) twice = m.until;
        else if (m.kind === 1) armor = POWER.armor;
        else fast = m.until;
        shout(m.kind === 1 ? `Khiên đỡ ${POWER.armor} máu` : POWERS[m.kind]!, 1.6, true);
        sound.power();
        buzz([20, 30, 50]);
        break;
      case 'trung':
        wounded(m);
        if (m.by === id && m.id !== id) {
          flashHit();
          sound.hit();
          if (m.head) sound.head();
          buzz(m.head ? 35 : 15);
        }
        if (m.id === id) {
          hp = m.hp;
          paintLife();
          if (m.armor !== undefined) {
            armor = m.armor;
            sound.clang();
          }
          sound.hurt();
          const by = m.how === 'bom' ? blast : crowd.all.get(m.by)?.body.root.position;
          if (by) {
            const side = c.yaw - Math.atan2(by.x - pos.x, by.z - pos.z);
            el('hurt').style.setProperty('--from', `${side.toFixed(2)}rad`);
          }
          flashHurt();
          buzz(60);
        }
        break;
      case 'ha': {
        const o = crowd.all.get(m.id);
        if (o) {
          o.hp = 0;
          fx.burst(to.copy(m.id === id ? pos : o.body.root.position).setY(1.1), o.color);
        }
        const by = { sung: '', dao: ' bằng dao', bom: ' bằng bom' }[m.how];
        const mine = m.by === id || m.id === id;
        if (m.by === m.id) feed(`${nameOf(m.id)} tự dính bom`, mine);
        else feed(`${nameOf(m.by)} hạ ${m.id === id ? 'bạn' : nameOf(m.id)}${by}`, mine);
        const ran = runs.get(m.id) ?? 0;
        runs.delete(m.id);
        if (m.by !== m.id) {
          const run = (runs.get(m.by) ?? 0) + 1;
          runs.set(m.by, run);
          if (run % STREAK === 0) feed(`${nameOf(m.by)} đã hạ liền ${run} mạng`, m.by === id);
          if (ran >= STREAK) feed(`${nameOf(m.by)} chặn chuỗi ${ran} mạng`, m.by === id);
        }
        if (m.by === id && m.id !== id) {
          const now = performance.now();
          combo = now - felled < COMBO ? combo + 1 : 1;
          felled = now;
          const cheer = CHEER[Math.min(combo, CHEER.length - 1)];
          shout(cheer || `Bạn hạ ${nameOf(m.id)}`, 1.5, true);
          flashKill();
          sound.kill(combo);
          buzz([30, 40, 70]);
        }
        if (m.id !== id) break;
        back = m.back;
        hp = 0;
        killerId = m.by;
        killer = m.by === id ? 'Bạn tự dính bom' : `${nameOf(m.by)} hạ bạn${by}`;
        paintLife();
        sound.down();
        buzz([120, 60, 160]);
        break;
      }
      case 'diem':
        score = m.score;
        sides = m.sides;
        paintScore();
        paintBoard();
        break;
      case 'tran':
        settle(m);
        bombs.clear();
        paintEnd(m.win);
        paintScore();
        paintBoard();
        paintBest();
        runs.clear();
        if (resting) {
          sound.win();
          setTimeout(() => void prepare(m.soon), 1500);
        } else shout(intro(), 3);
        break;
      case 'nap': {
        const o = crowd.all.get(m.id);
        if (!o) break;
        crowd.reload(o, m.ms);
        if (m.id !== id) {
          sound.load(o.gun, m.ms, hearing(o.body.root.position) * 0.6);
          break;
        }
        loading = m.ms;
        loaded = performance.now() + m.ms;
        paintAmmo();
        sound.load(gun, m.ms);
      }
    }
  }

  // ---------- một nhịp ----------
  const tell = () => {
    const p: Spot = [pos.x, pos.y, pos.z, c.yaw, c.pitch].map(
      (v) => Math.round(v * 1000) / 1000,
    ) as Spot;
    quiet = 0;
    const text = p.join();
    if (text === told) return;
    told = text;
    line!.move(p);
  };
  /** Đi, nhảy và va chạm, chia nhỏ để máy chậm vẫn đi đúng tốc độ. */
  const walk = (dt: number) => {
    const [x, z] = c.active ? c.move : [0, 0];
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const top = MOVE.speed * (fast > line!.now() ? POWER.quick : 1);
    const x0 = pos.x;
    const z0 = pos.z;
    for (let left = dt; left > 1e-4;) {
      const s = Math.min(left, 1 / 60);
      left -= s;
      pos.x += (z * sin - x * cos) * top * s;
      pos.z += (z * cos + x * sin) * top * s;
      map.push(pos);
      ground += s;
      // mặt đứng dưới chân: sàn hoặc nóc vật cản
      const floor = map.under(pos.x, pos.z, BODY.r, pos.y);
      const pad = !floor && pos.y <= 0 && rise <= 0 && map.pad(pos.x, pos.z);
      if (pos.y > floor || rise > 0 || pad || (c.hop && ground > REST)) {
        if (pad) {
          rise = PAD.push;
          // báo ngay lúc giẫm bệ, để máy chủ biết vì sao bay cao
          tell();
          pads.fire(pos.x, pos.z);
          sound.spring();
          buzz(25);
        } else if (pos.y <= floor && rise <= 0) rise = MOVE.jump;
        rise -= MOVE.fall * s;
        pos.y += rise * s;
        ground = 0;
        if (pos.y <= floor) {
          pos.y = floor;
          rise = 0;
          // báo ngay lúc chạm đất, để máy chủ không tưởng là đang bay
          tell();
        }
      }
      quiet += s;
      if (quiet >= TELL) tell();
    }
    speed = Math.hypot(pos.x - x0, pos.z - z0) / dt;
  };

  const shoulder = new THREE.Vector3();
  const mark = new THREE.Vector3();
  /** Đang ngắm bom mà ngước lên thì máy quay chỉ ngước theo một phần, để luôn thấy chỗ bom rơi. */
  const gaze = () => (c.pitch > 0 ? c.pitch * (1 - 0.8 * wide) : c.pitch);
  /** Màn cảm ứng nằm ngang thì thấp, nên máy quay lùi xa và lệch nhiều hơn cho nhân vật khỏi che đối thủ. */
  const rig = () =>
    touch && camera.aspect > 1 ? { far: 4.4, side: 1.05 } : { far: 3.5, side: 0.85 };
  /** Máy quay sau vai phải; trả về khoảng cách tới nhân vật. */
  const film = () => {
    const d = aim(c.yaw, gaze()) as [number, number, number];
    const right = [-Math.cos(c.yaw), 0, Math.sin(c.yaw)] as [number, number, number];
    const head: [number, number, number] = [pos.x, pos.y + 1.85 + (BODY.eye - 1.85) * near, pos.z];
    // phóng to thì máy quay nhập vào mắt nhân vật
    const side =
      (1 - near) *
      Math.max(0, Math.min(camera.aspect < 1 ? 0.5 : rig().side, map.ray(head, right, 1.3) - 0.2));
    shoulder.set(head[0] + right[0] * side, head[1], head[2] + right[2] * side);
    const s = shoulder.toArray();
    const behind: [number, number, number] = [-d[0], -d[1], -d[2]];
    const far =
      (1 - near) * Math.max(0, Math.min(rig().far + wide * 1.5, map.ray(s, behind, 6.4) - 0.25));
    camera.position.set(s[0] - d[0] * far, s[1] - d[1] * far, s[2] - d[2] * far);
    mark.set(s[0] + d[0], s[1] + d[1], s[2] + d[2]);
    camera.lookAt(mark);
    if (!still) camera.rotateX(kick);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.16;
      camera.position.y += (Math.random() - 0.5) * shake * 0.16;
    }
    // chỗ tâm ngắm đang chỉ vào
    let t = map.ray(s, d);
    for (const o of crowd.all.values()) {
      if (!foe(o) || o.hp <= 0 || !o.way.length) continue;
      t = rayBody(s, d, o.body.root.position.toArray(), t) ?? t;
    }
    t = Math.max(2, t);
    mark.set(s[0] + d[0] * t, s[1] + d[1] * t, s[2] + d[2] * t);
    return far;
  };
  /** Hướng từ mắt nhân vật tới chỗ tâm ngắm: đạn đi từ đây chứ không đi từ máy quay. */
  const sight = () => {
    const x = mark.x - pos.x;
    const y = mark.y - pos.y - BODY.eye;
    const z = mark.z - pos.z;
    const flat = Math.hypot(x, z);
    return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, flat), far: Math.hypot(x, y, z) };
  };
  /**
   * Ngón tay khó ngắm bằng chuột, nên trên màn cảm ứng: tâm lướt qua đối thủ đang thấy được thì chậm lại,
   * đang bắn thì kéo nhẹ theo chiều ngang. Không tự ngắm lên đầu và không chạm tới người khuất sau tường.
   */
  const assist = (dt: number) => {
    c.slow = 1 / camera.zoom;
    if (!touch || !c.active || back || blade || arming || resting) return;
    const eye = [pos.x, pos.y + BODY.eye, pos.z];
    let near = Infinity;
    let pull = [0, 0];
    for (const o of crowd.all.values()) {
      if (!foe(o) || o.hp <= 0 || !o.way.length) continue;
      const q = o.body.root.position;
      const [x, y, z] = [q.x - shoulder.x, q.y + 1.05 - shoulder.y, q.z - shoulder.z];
      const far = Math.hypot(x, z);
      if (far < 1.5 || far > 30) continue;
      const turn = Math.atan2(x, z) - c.yaw;
      const side = Math.atan2(Math.sin(turn), Math.cos(turn));
      const rise = Math.atan2(y, far) - c.pitch;
      const off = Math.hypot(side, Math.max(0, Math.abs(rise) - 0.8 / far));
      if (off > (0.7 / far + 0.05) * c.slow || off >= near) continue;
      const v = [q.x - eye[0]!, q.y + 1.2 - eye[1]!, q.z - eye[2]!];
      const d = Math.hypot(...v);
      if (
        map.ray(
          eye,
          v.map((k) => k / d),
          d,
        ) <
        d - 0.05
      )
        continue;
      near = off;
      pull = [side, Math.sign(rise) * Math.max(0, Math.abs(rise) - 0.8 / far)];
    }
    if (near === Infinity) return;
    c.slow *= 0.55;
    if (!c.fire) return;
    const k = Math.min(1, dt * 4);
    c.yaw += pull[0]! * k;
    c.pitch += pull[1]! * k;
  };
  const shoot = (now: number) => {
    if (ammo < 1) return load();
    const s = sight();
    const g = GUNS[gun]!;
    next = Math.max(now, next) + g.gap;
    cut = Math.max(cut, now + SWAP);
    const ways = scatter(g, ammo);
    ammo--;
    kick = Math.min(0.09, kick + KICK[gun]!);
    paintAmmo();
    tell();
    line!.fire(s.yaw, s.pitch, Math.round(line!.now() - LAG));
    const eye: [number, number, number] = [pos.x, pos.y + BODY.eye, pos.z];
    for (const [x, y] of ways) {
      const d = aim(s.yaw + x!, s.pitch + y!);
      let far = map.ray(eye, d, g.far);
      for (const o of crowd.all.values())
        if (foe(o) && o.hp > 0 && o.way.length)
          far = rayBody(eye, d, o.body.root.position.toArray(), far) ?? far;
      drawShot(id, d, far);
    }
    sound.shot(gun);
    if (!ammo) load();
  };
  const ready = () => !!line && joined && c.active && !back && !resting;
  const stab = (now: number) => {
    const o = crowd.all.get(id);
    if (!ready() || !o || now < cut) return;
    cut = now + KNIFE.gap;
    next = Math.max(next, now + SWAP);
    crowd.slash(o);
    fx.slash(pos, c.yaw);
    sound.slash();
    tell();
    line!.stab(c.yaw, c.pitch, Math.round(line!.now() - LAG));
  };
  const canToss = (now: number) => ready() && left > 0 && now >= threw + BOMB.gap;
  const toss = (now: number) => {
    if (!canToss(now)) return;
    threw = now;
    sound.toss();
    tell();
    line!.toss(c.yaw, c.pitch);
  };

  const step = (dt: number, now: number) => {
    if (podium.on) podium.tick(dt);
    fx.tick(dt, map);
    shake = Math.max(0, shake - dt * 2.5);
    kick *= Math.exp(-dt * 14);
    packs.tick(line && joined ? line.now() : now);
    pads.tick(now, dt);
    if (say.textContent && !back && now > sayEnd) put(say, '');
    const mine = crowd.all.get(id);
    if (!line || !joined || !mine) {
      // chưa vào trận: máy quay lượn chậm quanh sân
      if (crowd.all.size) return;
      const a = still ? 0.7 : now / 14000;
      camera.position.set(Math.sin(a) * 13, 6.5, Math.cos(a) * 11);
      camera.lookAt(0, 1, 0);
      return;
    }
    const time = line.now();
    const fresh = resting ? -1 : gift.tick(time);
    if (fresh >= 0) {
      feed(`${POWERS[fresh]!} ở giữa sân`, false);
      sound.appear();
    }
    if (loaded && now >= loaded) {
      loaded = 0;
      ammo = GUNS[gun]!.clip;
      paintAmmo();
    }
    const want = c.zoom && gun === 3 && !blade && !back ? 1 : 0;
    if (near !== want) {
      near = want > near ? Math.min(1, near + dt * 8) : Math.max(0, near - dt * 8);
      host.classList.toggle('zoomed', near > 0.6);
      camera.zoom = 1 + near * 2.4;
      camera.updateProjectionMatrix();
    }
    if (!back) walk(dt);
    else {
      speed = 0;
      // đã bị hạ: máy quay quay dần về phía người vừa hạ mình
      const by = killerId === id ? null : crowd.all.get(killerId)?.body.root.position;
      if (by) {
        const turn = Math.atan2(by.x - pos.x, by.z - pos.z) - c.yaw;
        c.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4);
        c.pitch += (-0.1 - c.pitch) * Math.min(1, dt * 4);
      }
      put(
        say,
        mode === MAY && !dot.lives && back - time > 4000
          ? `${killer}. Hết mạng chung, chờ đồng đội`
          : `${killer}. Trở lại sau ${Math.max(1, Math.ceil((back - time) / 1000))}`,
      );
    }
    crowd.tick(time - LAG, dt, id);
    bombs.tick(time);
    mine.hp = hp;
    mine.blade = blade;
    crowd.pose(mine, [pos.x, pos.y, pos.z, c.yaw, c.pitch], speed, dt);
    // vòng che nhìn từ bên trong thì chắn hết màn hình
    mine.shield.visible = false;
    guide.hide();
    wide = arming && canToss(now) ? Math.min(1, wide + dt * 6) : wide;
    assist(dt);
    // máy quay bị ép sát tường thì nhân vật mờ dần, sát quá thì ẩn hẳn cho khỏi che
    const room = film();
    if (room < 0.9) mine.body.root.visible = false;
    mine.body.fade(back ? 1 : THREE.MathUtils.clamp((room - 1.3) / 1.5, 0.16, 1));
    if (arming && canToss(now)) {
      // làm tròn giống máy chủ để chỗ ngắm đúng là chỗ nổ
      const cm = (v: number) => Math.round(v * 100) / 100;
      landing = guide.show(
        [cm(pos.x), cm(pos.y + BODY.eye), cm(pos.z)],
        [cm(c.yaw), cm(c.pitch)],
        map,
      );
    }
    el('cross').hidden = !!back || arming;
    // vòng tiến độ quanh tâm ngắm
    const ring = el('reload');
    ring.hidden = !loaded || !!back || blade;
    if (!ring.hidden) ring.style.setProperty('--k', `${1 - (loaded - now) / loading}turn`);
    if (!back) {
      const s = sight();
      const d = aim(s.yaw, s.pitch);
      const clear = map.ray([pos.x, pos.y + BODY.eye, pos.z], d) > s.far - 0.4;
      el('cross').classList.toggle('stuck', !clear);
      if (blade) {
        if (c.fire) stab(now);
      } else if (c.active && !resting && !loaded) {
        if (c.fire && now >= next) shoot(now);
        else if (ammo < 1) load();
      }
    }
    const secs = Math.max(0, Math.ceil((ends - time) / 1000));
    if (mode === MAY && !resting) paintRank();
    put(el('time'), `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    el('time').classList.toggle('soon', secs <= 10);
    if (secs !== tock) {
      tock = secs;
      if (!resting && c.active && secs > 0 && secs <= 10) sound.tick(secs <= 3);
    }
    const weak = !back && hp <= 30;
    host.classList.toggle('weak', weak);
    if (weak && c.active && now > beat) {
      beat = now + 950;
      sound.heart();
    }
    // vật phẩm mạnh đang có
    const secsLeft = (until: number) => (back ? 0 : Math.max(0, Math.ceil((until - time) / 1000)));
    for (const [name, n, unit] of [
      ['twice', secsLeft(twice), 's'],
      ['armor', back ? 0 : armor, ''],
      ['fast', secsLeft(fast), 's'],
    ] as const) {
      el(name).hidden = !n;
      if (n) put(el(`${name}-n`), `${n}${unit}`);
    }
    drift(dt);
  };

  // ---------- vòng vẽ ----------
  let last = performance.now();
  let frames = 0;
  let floorAt = 0;
  let slow = 0;
  const started = last;
  const frame = (now: number) => {
    const raw = (now - last) / 1000;
    last = now;
    if (document.hidden) {
      floorAt = 0;
      return;
    }
    step(Math.min(Math.max(raw, 0.001), 0.4), performance.now());
    composer.render();
    // máy chậm thì giảm dần độ nét, chậm hai lượt liền mới hạ
    frames++;
    if (now - floorAt < 1500) return;
    const fps = (frames * 1000) / (now - floorAt);
    slow = floorAt && fps < 48 && now - started > 4000 ? slow + 1 : 0;
    if (slow > 1 && ratio > 0.7) {
      slow = 0;
      ratio = Math.max(0.7, ratio - 0.35);
      resize();
    }
    host.dataset.fps = fps.toFixed(0);
    frames = 0;
    floorAt = now;
  };
  await renderer.compileAsync(scene, camera).catch(() => {});
  try {
    portraits(document.querySelectorAll<HTMLCanvasElement>('#show canvas, #guns canvas'));
  } catch {
    // máy không mở thêm được cảnh 3D nhỏ: thẻ súng vẫn còn tên và mô tả
  }
  renderer.setAnimationLoop(frame);
  invited = isCode(location.hash.slice(1)) ? location.hash.slice(1) : '';
  // mở link mời khi trang đang mở sẵn
  addEventListener('hashchange', () => {
    const to = location.hash.slice(1);
    if (isCode(to) && to !== code) enter(to, false);
  });
  menu();
  if (invited) turn(el('tab-pick'));
  void lobby.refresh();
  void stats.refresh();
  addEventListener('pagehide', () => line?.close());
  addEventListener('pageshow', (e) => e.persisted && location.reload());

  if (import.meta.env.DEV)
    Object.assign(window, {
      __game: {
        c,
        hear,
        camera,
        crowd,
        pos,
        get state() {
          return {
            id,
            joined,
            hp,
            gun,
            blade,
            left,
            near,
            arming,
            landing,
            ammo,
            back,
            resting,
            score,
            loaded,
            speed,
            map: arena.no,
            mode,
            dot,
            sides,
            fps: host.dataset.fps,
          };
        },
      },
    });
}
