/** Vòng lặp chính của phòng game. Máy chủ (khach/src/tran.js) quyết định trúng, máu và điểm; ở đây chỉ vẽ và điều khiển. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { aim, BODY, GUN, MOVE, push, rayBody, rayField } from '../../../khach/src/san.js';
import { load as guest } from '../nha/guest';
import { loadFont } from '../nha/kit';
import { buildArena, DUSK } from './arena';
import { buildControls } from './controls';
import { buildEffects, buildSound } from './effects';
import { connect } from './net';
import type { Line, Lost, News, Score, Spot } from './net';
import { buildCrowd } from './players';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const host = el('game');

/** Vẽ người khác lùi lại chừng này để luôn có hai mốc mà đi mượt ở giữa (ms). */
const LAG = 100;
/** Nhịp báo chỗ đứng cho máy chủ (giây), và thời gian chạm đất tối thiểu giữa hai lần nhảy. */
const TELL = 1 / 15;
const REST = 0.12;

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
  scene.background = new THREE.Color(0x0b1238).multiply(new THREE.Color(DUSK));
  scene.fog = new THREE.Fog(0x1a2150, 26, 75);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 120);
  scene.add(buildArena(!low));
  const fx = buildEffects(scene);
  const sound = buildSound();
  const crowd = buildCrowd(scene, !low);

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }),
  );
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.5, 0.97);
  composer.addPass(new RenderPass(scene, camera));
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
  };
  addEventListener('resize', resize);
  resize();

  // ---------- trạng thái ----------
  const me = guest();
  let line: Line | null = null;
  let id = 0;
  /** Đã vào được trận và đang nối. */
  let joined = false;
  let ends = 0;
  let resting = false;
  let score: Score[] = [];
  const pos = new THREE.Vector3();
  let rise = 0;
  /** Thời gian đã đứng trên đất, và thời gian từ lần báo chỗ đứng gần nhất. */
  let ground = 0;
  let quiet = 0;
  let told = '';
  let hp = 100;
  /** Giờ máy chủ lúc được hồi sinh; 0 là đang sống. */
  let back = 0;
  let killer = '';
  let ammo = GUN.clip;
  /** Giờ của trang lúc nạp xong, và lúc được bắn viên kế. */
  let loaded = 0;
  let next = 0;
  /** Đã xin máy chủ nạp đạn lúc nào, để không xin dồn dập. */
  let asked = 0;
  let speed = 0;
  let tab = false;

  // ---------- chữ trên màn hình ----------
  const put = (e: HTMLElement, text: string) => {
    if (e.textContent !== text) e.textContent = text;
  };
  const nameOf = (n: number) => (n === id ? 'Bạn' : (crowd.all.get(n)?.name ?? 'Ai đó'));
  const say = el('say');
  let sayEnd = 0;
  /** Dòng chữ lớn giữa màn hình, tự tắt sau `s` giây. */
  const shout = (text: string, s = 2) => {
    put(say, text);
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
  const paintScore = () => {
    const i = score.findIndex((s) => s.id === id);
    put(
      el('rank'),
      resting
        ? 'Sắp vào trận mới'
        : i < 0
          ? ''
          : `Hạng ${i + 1}/${score.length} · Hạ ${score[i]!.kills}`,
    );
    el('rows').replaceChildren(
      ...score.map((s) => {
        const tr = document.createElement('tr');
        tr.classList.toggle('mine', s.id === id);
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
    el('board').hidden = !(tab || resting);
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
    put(el('shots'), loaded ? '' : String(ammo));
    put(el('clip'), loaded ? 'Đang nạp' : `/ ${GUN.clip}`);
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
  const flashHurt = blink(el('hurt'), 'on', 90);

  // ---------- màn chờ ----------
  const go = el<HTMLButtonElement>('go');
  const menu = (title: string, text: string, button: string) => {
    host.dataset.state = 'menu';
    put(el('menu-title'), title);
    put(el('menu-text'), text);
    put(go, button);
    go.disabled = false;
  };
  const LOST: Record<Lost, [string, string]> = {
    yen: ['Bạn đã rời trận', 'Bạn đứng yên hơn một phút nên chỗ được nhường cho người khác.'],
    day: ['Phòng đang đầy', 'Tất cả các phòng đều đủ người. Bạn đợi một lát rồi vào lại nhé.'],
    mat: ['Mất kết nối', 'Chưa nối được tới phòng game. Bạn kiểm tra mạng rồi thử lại.'],
  };
  const lost = (why: Lost | null) => {
    joined = false;
    c.fire = false;
    if (!why) return shout('Mất mạng, đang nối lại', 60);
    line = null;
    crowd.clear();
    c.stop();
    menu(...LOST[why], 'Vào lại');
  };

  // ---------- điều khiển ----------
  const load = () => {
    if (!joined || back || loaded || ammo === GUN.clip) return;
    const now = performance.now();
    if (now - asked < 300) return;
    asked = now;
    line?.load();
  };
  const c = buildControls(
    canvas,
    el('pad'),
    { fire: el('fire'), jump: el('hop'), load: el('load') },
    {
      play(yes) {
        if (yes) {
          host.dataset.state = 'play';
          host.focus();
          line ??= connect({ name: me.name, look: me.look }, hear, lost);
          if (!joined) shout('Đang vào trận', 60);
          return;
        }
        tab = false;
        paintBoard();
        if (line)
          menu(
            'Đang tạm dừng',
            'Trận đấu vẫn tiếp tục và nhân vật vẫn đứng trong sân.',
            'Chơi tiếp',
          );
      },
      load,
      score(show) {
        tab = show;
        paintBoard();
      },
    },
  );
  go.onclick = () => {
    sound.wake();
    c.start(touch);
  };
  el('pause').onclick = () => c.stop();
  el('clock').onclick = () => {
    tab = !tab;
    paintBoard();
  };
  const sense = el<HTMLInputElement>('sense');
  sense.value = String(c.sense);
  sense.oninput = () => (c.sense = Number(sense.value));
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
  const reborn = (p: Spot) => {
    stand(p, true);
    hp = 100;
    back = 0;
    ammo = GUN.clip;
    loaded = next = asked = 0;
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
    o.body.muzzle(from);
    to.set(at.x + d[0]! * far, at.y + BODY.eye + d[1]! * far, at.z + d[2]! * far);
    fx.ray(from, to, o.color);
  };
  function hear(m: News) {
    switch (m.t) {
      case 'chao':
        crowd.clear();
        id = m.me;
        joined = true;
        ends = m.ends;
        resting = m.phase === 'nghi';
        for (const f of m.people) crowd.add(f, f.id === id);
        // ba lô che mất súng khi nhìn từ sau lưng
        crowd.all.get(id)!.body.carry(false);
        score = m.score;
        reborn(m.p);
        paintScore();
        paintBoard();
        shout('Bắn hạ nhiều nhất trong 3 phút là thắng', 3);
        break;
      case 'vao':
        crowd.add(m, false);
        if (!m.bot) feed(`${m.name} vào phòng`, false);
        score.push({ id: m.id, kills: 0, deaths: 0 });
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
        crowd.respawn(m.id, m.p, line!.now());
        if (m.id !== id) break;
        reborn(m.p);
        put(say, '');
        break;
      case 'n': {
        crowd.news(m.at, m.list);
        const mine = m.list.find((r) => r[0] === id);
        if (mine && mine[6] !== hp) {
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
        drawShot(m.id, aim(...m.d), m.far);
        sound.shot(Math.max(0, 1 - o.body.root.position.distanceTo(pos) / 26) * 0.6);
        break;
      }
      case 'trung':
        if (m.by === id) {
          flashHit();
          sound.hit();
        }
        if (m.id === id) {
          hp = m.hp;
          paintLife();
          sound.hurt();
          const by = crowd.all.get(m.by)?.body.root.position;
          if (by) {
            const side = c.yaw - Math.atan2(by.x - pos.x, by.z - pos.z);
            el('hurt').style.setProperty('--from', `${side.toFixed(2)}rad`);
          }
          flashHurt();
        }
        break;
      case 'ha': {
        const o = crowd.all.get(m.id);
        if (o) {
          o.hp = 0;
          fx.burst(to.copy(m.id === id ? pos : o.body.root.position).setY(1.1), o.color);
        }
        feed(
          `${nameOf(m.by)} hạ ${m.id === id ? 'bạn' : nameOf(m.id)}`,
          m.by === id || m.id === id,
        );
        if (m.by === id) shout(`Bạn hạ ${nameOf(m.id)}`, 1.5);
        if (m.id !== id) break;
        back = m.back;
        hp = 0;
        killer = nameOf(m.by);
        paintLife();
        sound.down();
        break;
      }
      case 'diem':
        score = m.score;
        paintScore();
        paintBoard();
        break;
      case 'tran':
        ends = m.ends;
        resting = m.phase === 'nghi';
        score = m.score;
        paintScore();
        paintBoard();
        if (resting) sound.win();
        else shout('Trận mới bắt đầu');
        break;
      case 'nap':
        loaded = performance.now() + m.ms;
        paintAmmo();
        sound.load();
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
    const x0 = pos.x;
    const z0 = pos.z;
    for (let left = dt; left > 1e-4;) {
      const s = Math.min(left, 1 / 60);
      left -= s;
      pos.x += (z * sin - x * cos) * MOVE.speed * s;
      pos.z += (z * cos + x * sin) * MOVE.speed * s;
      push(pos);
      ground += s;
      if (pos.y > 0 || rise > 0 || (c.hop && ground > REST)) {
        if (pos.y <= 0 && rise <= 0) rise = MOVE.jump;
        rise -= MOVE.fall * s;
        pos.y += rise * s;
        ground = 0;
        if (pos.y <= 0) {
          pos.y = rise = 0;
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
  /** Máy quay sau vai phải; trả về khoảng cách tới nhân vật. */
  const film = () => {
    const d = aim(c.yaw, c.pitch) as [number, number, number];
    const right = [-Math.cos(c.yaw), 0, Math.sin(c.yaw)] as [number, number, number];
    const head: [number, number, number] = [pos.x, pos.y + 1.85, pos.z];
    const side = Math.max(
      0,
      Math.min(camera.aspect < 1 ? 0.5 : 0.85, rayField(head, right, 1.1) - 0.2),
    );
    shoulder.set(head[0] + right[0] * side, head[1], head[2] + right[2] * side);
    const s = shoulder.toArray();
    const behind: [number, number, number] = [-d[0], -d[1], -d[2]];
    const far = Math.max(0, Math.min(3.5, rayField(s, behind, 4) - 0.25));
    camera.position.set(s[0] - d[0] * far, s[1] - d[1] * far, s[2] - d[2] * far);
    mark.set(s[0] + d[0], s[1] + d[1], s[2] + d[2]);
    camera.lookAt(mark);
    // chỗ tâm ngắm đang chỉ vào
    let t = rayField(s, d);
    for (const o of crowd.all.values()) {
      if (o.id === id || o.hp <= 0 || !o.way.length) continue;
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
  const shoot = (now: number) => {
    if (ammo < 1) return load();
    const s = sight();
    next = Math.max(now, next) + GUN.gap;
    ammo--;
    paintAmmo();
    tell();
    line!.fire(s.yaw, s.pitch, Math.round(line!.now() - LAG));
    const eye: [number, number, number] = [pos.x, pos.y + BODY.eye, pos.z];
    const d = aim(s.yaw, s.pitch);
    let far = rayField(eye, d);
    for (const o of crowd.all.values())
      if (o.id !== id && o.hp > 0 && o.way.length)
        far = rayBody(eye, d, o.body.root.position.toArray(), far) ?? far;
    drawShot(id, d, far);
    sound.shot();
    if (!ammo) load();
  };

  const step = (dt: number, now: number) => {
    fx.tick(dt);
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
    if (loaded && now >= loaded) {
      loaded = 0;
      ammo = GUN.clip;
      paintAmmo();
    }
    if (!back) walk(dt);
    else {
      speed = 0;
      put(say, `${killer} hạ bạn. Trở lại sau ${Math.max(1, Math.ceil((back - time) / 1000))}`);
    }
    crowd.tick(time - LAG, dt, id);
    mine.hp = hp;
    crowd.pose(mine, [pos.x, pos.y, pos.z, c.yaw, c.pitch], speed, dt);
    // vòng che nhìn từ bên trong thì chắn hết màn hình
    mine.shield.visible = false;
    // máy quay bị ép sát tường thì ẩn nhân vật cho khỏi che
    if (film() < 0.9) mine.body.root.visible = false;
    el('cross').hidden = !!back;
    if (!back) {
      const s = sight();
      const d = aim(s.yaw, s.pitch);
      const clear = rayField([pos.x, pos.y + BODY.eye, pos.z], d) > s.far - 0.4;
      el('cross').classList.toggle('stuck', !clear);
      if (c.active && !resting && !loaded) {
        if (c.fire && now >= next) shoot(now);
        else if (ammo < 1) load();
      }
    }
    const left = Math.max(0, Math.ceil((ends - time) / 1000));
    put(el('time'), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    el('time').classList.toggle('soon', left <= 10);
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
  renderer.setAnimationLoop(frame);
  menu(
    'Phòng game',
    `Bắn súng laser, ai cũng là đối thủ, mỗi trận 3 phút. ${
      me.name
        ? `Bạn vào trận với tên ${me.name}.`
        : 'Bạn chưa ghi tên nên mọi người sẽ thấy tên Khách.'
    }`,
    'Vào trận',
  );
  addEventListener('pagehide', () => line?.close());
  addEventListener('pageshow', (e) => e.persisted && location.reload());

  if (import.meta.env.DEV)
    Object.assign(window, {
      __game: {
        c,
        crowd,
        pos,
        get state() {
          return {
            id,
            joined,
            hp,
            ammo,
            back,
            resting,
            score,
            loaded,
            speed,
            fps: host.dataset.fps,
          };
        },
      },
    });
}
