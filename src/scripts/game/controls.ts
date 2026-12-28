/** Điều khiển: chuột và bàn phím trên máy tính; cần ảo bên trái, ngắm và bắn bên phải trên điện thoại. */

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
const LOOK_UP = 1.2;
const SLOT = 'nha-nhay';

export function buildControls(
  canvas: HTMLElement,
  pad: HTMLElement,
  buttons: Record<'fire' | 'jump' | 'load' | 'knife' | 'bomb' | 'zoom', HTMLElement>,
  /** `play` là đang điều khiển nhân vật; `false` khi khách nhả chuột hoặc bấm Esc. */
  on: {
    play: (yes: boolean) => void;
    load: () => void;
    score: (show: boolean) => void;
    /** Cầm dao (`true`) hoặc cầm súng. */
    hold: (knife: boolean) => void;
    knife: () => void;
    /** Bắt đầu ngắm bom, thả tay để ném, hoặc bỏ không ném nữa. */
    bomb: (step: 'ngam' | 'nem' | 'bo') => void;
  },
) {
  const keys = new Set<string>();
  const stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  const knob = pad.querySelector<HTMLElement>('i')!;
  let sense = 1;
  try {
    sense = Math.min(2.5, Math.max(0.3, Number(localStorage.getItem(SLOT)) || 1));
  } catch {
    // trình duyệt không cho lưu: dùng mức thường
  }
  const c = {
    yaw: 0,
    pitch: 0,
    fire: false,
    hop: false,
    /** Đang muốn phóng to để ngắm; và tay ngắm chậm lại bao nhiêu khi phóng to. */
    zoom: false,
    slow: 1,
    active: false,
    get sense() {
      return sense;
    },
    set sense(v: number) {
      sense = v;
      try {
        localStorage.setItem(SLOT, String(v));
      } catch {
        // không lưu được thì chỉ có tác dụng lần này
      }
    },
    /** Hướng đi so với hướng nhìn: sang phải, tới trước; dài tối đa 1. */
    get move(): [number, number] {
      let x = stick.dx;
      let y = -stick.dy;
      for (const k of keys) {
        x += MOVE[k]?.[0] ?? 0;
        y += MOVE[k]?.[1] ?? 0;
      }
      const d = Math.max(1, Math.hypot(x, y));
      return [x / d, y / d];
    },
    /** Bắt đầu điều khiển; phải gọi từ một cú bấm của khách. */
    start(touch: boolean) {
      if (touch) return begin();
      let tries = locked ? 3 : 0;
      const ask = () => {
        const refused = () => {
          // vừa bấm Esc xong thì trình duyệt từ chối khoảng một giây: đợi rồi xin lại
          if (tries-- > 0) setTimeout(ask, 500);
          // máy không cho giữ chuột thì vẫn ngắm được bằng cách rê chuột
          else begin();
        };
        try {
          // trình duyệt cũ không trả về lời hứa
          const r = canvas.requestPointerLock() as Promise<void> | undefined;
          r?.catch(refused);
        } catch {
          refused();
        }
      };
      ask();
    },
    stop() {
      const was = c.active;
      on.bomb('bo');
      c.active = c.fire = c.hop = c.zoom = false;
      keys.clear();
      drop();
      if (document.pointerLockElement) document.exitPointerLock();
      if (was) on.play(false);
    },
  };
  /** Đã từng giữ được chuột: lần sau bị từ chối thường chỉ là do bấm lại quá nhanh. */
  let locked = false;
  const begin = () => {
    if (c.active) return;
    c.active = true;
    on.play(true);
  };
  const turn = (dx: number, dy: number, base: number) => {
    const k = base * c.slow;
    c.yaw -= dx * k * sense;
    c.yaw = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw));
    c.pitch = Math.min(LOOK_UP, Math.max(-LOOK_UP, c.pitch - dy * k * sense));
  };

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      locked = true;
      begin();
    } else if (locked) c.stop();
  });
  addEventListener('keydown', (e) => {
    if (!c.active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') return c.stop();
    if (e.code === 'Space') c.hop = true;
    else if (e.code === 'KeyR') on.load();
    else if (e.code === 'Digit1') on.hold(false);
    else if (e.code === 'Digit2') on.hold(true);
    else if (e.code === 'KeyF') on.knife();
    else if (e.code === 'KeyG') {
      if (!e.repeat) on.bomb('ngam');
    } else if (e.code === 'Tab') on.score(true);
    else if (MOVE[e.code]) keys.add(e.code);
    else return;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyG') on.bomb('nem');
    if (e.code === 'Space') c.hop = false;
    if (e.code === 'Tab') on.score(false);
  });
  addEventListener('blur', () => c.stop());
  document.addEventListener('visibilitychange', () => document.hidden && c.stop());
  addEventListener('contextmenu', (e) => c.active && e.preventDefault());

  // ---------- chuột ----------
  addEventListener('mousemove', (e) => {
    if (c.active && !fingers) turn(e.movementX, e.movementY, 0.0023);
  });
  addEventListener('mousedown', (e) => {
    if (!c.active || fingers) return;
    if (e.button === 0) c.fire = true;
    if (e.button === 2) c.zoom = true;
  });
  addEventListener('mouseup', (e) => {
    if (fingers) return;
    if (e.button === 0) c.fire = false;
    if (e.button === 2) c.zoom = false;
  });

  // máy có cả màn cảm ứng lẫn chuột: cầm lại chuột thì chuột chạy tiếp
  addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && (fingers = false), true);

  // ---------- cảm ứng ----------
  /** Đã chạm bằng ngón tay: bỏ qua sự kiện chuột mà trình duyệt giả lập theo sau. */
  let fingers = false;
  const drop = () => {
    Object.assign(stick, { id: -1, dx: 0, dy: 0 });
    pad.classList.remove('on');
  };
  const drags = new Map<number, [number, number]>();
  const onLook = (el: HTMLElement, down?: () => void, up?: (lost: boolean) => void) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !c.active) return;
      fingers = true;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      drags.set(e.pointerId, [e.clientX, e.clientY]);
      down?.();
    });
    el.addEventListener('pointermove', (e) => {
      const was = drags.get(e.pointerId);
      if (!was || !c.active) return;
      turn(e.clientX - was[0], e.clientY - was[1], 0.0058);
      drags.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const end = (e: PointerEvent) => {
      if (drags.delete(e.pointerId)) up?.(e.type === 'pointercancel');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  onLook(canvas);
  // giữ nút bắn rồi rê ngón để vừa bắn vừa ngắm
  onLook(
    buttons.fire,
    () => (c.fire = true),
    () => (c.fire = false),
  );
  onLook(
    buttons.jump,
    () => (c.hop = true),
    () => (c.hop = false),
  );
  onLook(buttons.load, () => on.load());
  onLook(buttons.knife, () => on.knife());
  onLook(
    buttons.bomb,
    () => on.bomb('ngam'),
    (lost) => on.bomb(lost ? 'bo' : 'nem'),
  );
  onLook(buttons.zoom, () => (c.zoom = !c.zoom));

  const REACH = 52;
  pad.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !c.active || stick.id >= 0) return;
    fingers = true;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    const r = pad.getBoundingClientRect();
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY });
    pad.style.setProperty('--x', `${e.clientX - r.left}px`);
    pad.style.setProperty('--y', `${e.clientY - r.top}px`);
    knob.style.translate = '0 0';
    pad.classList.add('on');
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    const x = (e.clientX - stick.x) / REACH;
    const y = (e.clientY - stick.y) / REACH;
    const d = Math.hypot(x, y);
    const k = d > 1 ? 1 / d : 1;
    // rung tay nhẹ thì coi như đứng yên
    Object.assign(stick, d < 0.15 ? { dx: 0, dy: 0 } : { dx: x * k, dy: y * k });
    knob.style.translate = `${x * k * REACH}px ${y * k * REACH}px`;
  });
  const lift = (e: PointerEvent) => e.pointerId === stick.id && drop();
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  return c;
}
