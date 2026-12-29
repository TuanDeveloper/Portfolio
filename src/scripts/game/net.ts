/** Đường nối tới phòng game (khach/src/game.js), tự nối lại khi rớt mạng. */
import type { Pick4 } from '../nha/guest';

/** x, độ cao, z, hướng ngang, hướng dọc. */
export type Spot = [number, number, number, number, number];
export interface Face {
  id: number;
  name: string;
  look: Pick4;
  bot: boolean;
  /** Số thứ tự trong GUNS. */
  gun: number;
  /** Đội (chỉ dùng khi đấu đội) và màu súng (số thứ tự trong SKINS). */
  team: number;
  skin: number;
}
export interface Score {
  id: number;
  kills: number;
  deaths: number;
}
type Phase = 'dau' | 'nghi';
type V3 = [number, number, number];
/** Một tia: hướng và quãng đường đi được. */
export interface Ray {
  d: [number, number];
  far: number;
  hit: number;
}
type How = 'sung' | 'dao' | 'bom';
/** Vật phẩm mạnh ở giữa sân: số thứ tự trong POWERS và lúc xuất hiện (giờ máy chủ). */
export interface Gift {
  kind: number;
  at: number;
}
/** Chống robot: đợt, mạng chung, lúc đợt kế tiếp ra (0 là đang đánh), số robot còn lại. */
export interface Dot {
  n: number;
  lives: number;
  at: number;
  left: number;
}
/** Phần chung của tin vào trận và tin đổi trận. */
interface Clock {
  phase: Phase;
  ends: number;
  now: number;
  score: Score[];
  /** Lúc từng hộp máu có lại, 0 là đang có. */
  packs: number[];
  gift: Gift;
  /** Số thứ tự trong MAPS: bản đồ này và bản đồ trận sau; chế độ là số thứ tự trong MODES. */
  map: number;
  soon: number;
  mode: number;
  /** Đấu đội: số mạng của hai đội. */
  sides: [number, number];
  dot: Dot;
}
/** Thiết lập của phòng tự tạo; map -1 là đổi mỗi trận. */
export interface Room {
  name: string;
  open: boolean;
  map: number;
  seats: number;
  mins: number;
  bots: boolean;
  mode: number;
}
export interface Member {
  n: number;
  id: number;
  name: string;
  look: Pick4;
  ready: boolean;
}
export interface RoomNews {
  t: 'phong';
  code: string;
  cfg: Room;
  host: number;
  me: number;
  playing: boolean;
  list: Member[];
}
/** Vừa được cộng kinh nghiệm: được bao nhiêu, tổng, nhiệm vụ vừa xong, có lên cấp không. */
export interface Prize {
  got: number;
  xp: number;
  done: string[];
  up: boolean;
}
/** id, chỗ đứng, máu, dấu hiệu (1 đang được che, 2 gấp đôi sát thương, 4 có khiên, 8 chạy nhanh; cộng lại). */
export type Row = [number, ...Spot, number, number];
export type News =
  | ({ t: 'chao'; me: number; p: Spot; people: Face[] } & Clock)
  | ({ t: 'vao' } & Face)
  | { t: 'roi'; id: number }
  | { t: 'song'; id: number; p: Spot; gun: number }
  | { t: 'n'; at: number; list: Row[] }
  | { t: 've'; p: Spot }
  | ({ t: 'ban'; id: number; ammo: number; more?: Ray[] } & Ray)
  | { t: 'chem'; id: number; hit: number }
  | { t: 'bom'; n: number; id: number; p: V3; d: [number, number]; at: number; left: number }
  | { t: 'no'; n: number; p: V3 }
  | { t: 'mau'; i: number; id: number; hp: number; back: number }
  | { t: 'qua'; id: number; kind: number; until: number; gift: Gift }
  | {
      t: 'trung';
      id: number;
      by: number;
      hp: number;
      how: How;
      head?: 1;
      /** Khiên vừa đỡ bao nhiêu và còn lại bao nhiêu. */
      soak?: number;
      armor?: number;
    }
  | { t: 'ha'; id: number; by: number; back: number; how: How }
  | { t: 'diem'; score: Score[]; sides: [number, number] }
  | ({ t: 'tran'; win?: number[] } & Clock)
  | { t: 'nap'; id: number; ms: number }
  | ({ t: 'dot' } & Dot)
  /** Đua lên súng: lên bậc mới, bậc 4 là dao. */
  | { t: 'len'; id: number; gun: number; step: number }
  | { t: 'doi'; id: number; team: number }
  | { t: 'son'; id: number; skin: number }
  | RoomNews
  | ({ t: 'thuong' } & Prize)
  | { t: 'loi'; why: string };
/** Vì sao thôi không nối nữa. */
export type Lost = 'yen' | 'day' | 'mat' | 'khong' | 'moi' | 'cho' | 'do';
const WHY: Record<number, Lost> = {
  4000: 'yen',
  4003: 'day',
  4004: 'khong',
  4005: 'moi',
  4006: 'cho',
  4007: 'do',
};

const TRIES = 5;

export function connect(
  /** Đọc lại mỗi lần nối, nên đổi súng xong mà rớt mạng thì vẫn vào lại với súng mới. */
  hello: { name: string; look: Pick4; gun: number; key: string; skin: number },
  /** Mã phòng, hoặc trống để vào phòng chung còn chỗ. */
  code: string,
  on: (m: News) => void,
  /** `null` là vừa rớt, đang tự nối lại. */
  lost: (why: Lost | null) => void,
) {
  let ws: WebSocket;
  let tries = 0;
  let over = false;
  let timer = 0;
  /** Giờ máy chủ trừ đồng hồ của trang, lấy theo tin tới nhanh nhất. */
  let skew: number | null = null;
  const sync = (at: number) => {
    const s = at - performance.now();
    // tin tới nhanh hơn thì theo ngay, chậm hơn thì chỉ nhích dần để không giật theo mạng
    skew = skew === null || s > skew || skew - s > 1000 ? s : skew + (s - skew) * 0.01;
  };
  const stop = (why: Lost) => {
    over = true;
    lost(why);
  };
  const open = () => {
    skew = null;
    ws = new WebSocket(
      `${location.origin.replace(/^http/, 'ws')}/api/game${code && `?phong=${code}`}`,
    );
    ws.onopen = () => ws.send(JSON.stringify({ t: 'vao', ...hello }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data as string) as News;
      if (m.t === 'n') sync(m.at);
      else if (m.t === 'chao') {
        tries = 0;
        sync(m.now);
      } else if (m.t === 'phong') tries = 0;
      on(m);
    };
    ws.onclose = (e) => {
      if (over) return;
      if (WHY[e.code]) return stop(WHY[e.code]!);
      if (++tries > TRIES) return stop('mat');
      lost(null);
      timer = window.setTimeout(open, 500 * 2 ** (tries - 1));
    };
  };
  open();
  const send = (m: object) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));
  return {
    now: () => performance.now() + (skew ?? 0),
    move: (p: Spot) => send({ t: 'di', p }),
    fire: (yaw: number, pitch: number, at: number) => send({ t: 'ban', d: [yaw, pitch], at }),
    load: () => send({ t: 'nap' }),
    stab: (yaw: number, pitch: number, at: number) => send({ t: 'chem', d: [yaw, pitch], at }),
    toss: (yaw: number, pitch: number) => send({ t: 'bom', d: [yaw, pitch] }),
    pick: (gun: number) => send({ t: 'sung', gun }),
    dye: (skin: number) => send({ t: 'mau', skin }),
    /** Lệnh trong phòng tự tạo: sẵn sàng, bắt đầu, về phòng chờ, sửa phòng, mời ra. */
    room: (m: { t: 'san' | 'dau' | 'cho' | 'sua' | 'moi'; [k: string]: unknown }) => send(m),
    close() {
      over = true;
      clearTimeout(timer);
      ws.close();
    },
  };
}
export type Line = ReturnType<typeof connect>;
