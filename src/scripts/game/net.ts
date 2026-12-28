/** Đường nối tới phòng game (khach/src/game.js), tự nối lại khi rớt mạng. */
import type { Pick4 } from '../nha/guest';

/** x, độ cao, z, hướng ngang, hướng dọc. */
export type Spot = [number, number, number, number, number];
export interface Face {
  id: number;
  name: string;
  look: Pick4;
  bot: boolean;
}
export interface Score {
  id: number;
  kills: number;
  deaths: number;
}
type Phase = 'dau' | 'nghi';
/** id, chỗ đứng, máu, đang được che. */
export type Row = [number, ...Spot, number, 0 | 1];
export type News =
  | {
      t: 'chao';
      me: number;
      p: Spot;
      phase: Phase;
      ends: number;
      now: number;
      people: Face[];
      score: Score[];
    }
  | ({ t: 'vao' } & Face)
  | { t: 'roi'; id: number }
  | { t: 'song'; id: number; p: Spot }
  | { t: 'n'; at: number; list: Row[] }
  | { t: 've'; p: Spot }
  | { t: 'ban'; id: number; d: [number, number]; far: number; hit: number; ammo: number }
  | { t: 'trung'; id: number; by: number; hp: number }
  | { t: 'ha'; id: number; by: number; back: number }
  | { t: 'diem'; score: Score[] }
  | { t: 'tran'; phase: Phase; ends: number; now: number; score: Score[] }
  | { t: 'nap'; ms: number };
/** Vì sao thôi không nối nữa: đứng yên lâu, hết chỗ, mất mạng. */
export type Lost = 'yen' | 'day' | 'mat';

const TRIES = 5;

export function connect(
  hello: { name: string; look: Pick4 },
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
    ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/game`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'vao', ...hello }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data as string) as News;
      if (m.t === 'n') sync(m.at);
      else if (m.t === 'chao') {
        tries = 0;
        sync(m.now);
      }
      on(m);
    };
    ws.onclose = (e) => {
      if (over) return;
      if (e.code === 4000) return stop('yen');
      if (e.code === 4003) return stop('day');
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
    close() {
      over = true;
      clearTimeout(timer);
      ws.close();
    },
  };
}
export type Line = ReturnType<typeof connect>;
