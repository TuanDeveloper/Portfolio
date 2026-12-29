/** Các lời gọi một lần tới phòng game: danh sách phòng, tạo phòng, thành tích. */
import type { Room } from './net';

/** Mất mạng hoặc máy chủ lỗi thì trả về null. */
async function post<T>(path: string, body: object): Promise<T | null> {
  try {
    const res = await fetch(`/api/game/${path}`, { method: 'POST', body: JSON.stringify(body) });
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
/** Một phòng công khai; `ends` là 0 khi đang chờ. */
export interface Listed {
  code: string;
  name: string;
  mode: number;
  map: number;
  n: number;
  seats: number;
  ends: number;
}
export interface Record {
  me: { xp: number; kills: number; games: number; wins: number; best: number };
  quests: { text: string; goal: number; n: number }[];
  top: { name: string; level: number; xp: number; me?: true }[];
}
export const rooms = async () => (await post<{ list?: Listed[] }>('phong', {}))?.list ?? null;
export const make = (key: string, cfg: Room) =>
  post<{ code?: string; why?: string }>('tao', { key, cfg });
export const record = async (key: string) => {
  const r = await post<Partial<Record>>('toi', { key });
  return r?.me ? (r as Record) : null;
};

/** Mã nhận ra người chơi để cộng kinh nghiệm; nằm trong trình duyệt, khác với mã của sổ khách. */
const SLOT = 'nha-nguoi-choi';
export function playerKey() {
  let key = '';
  try {
    key = localStorage.getItem(SLOT) ?? '';
  } catch {
    // trình duyệt không cho lưu: mỗi lần mở trang là một người mới
  }
  if (/^[\w-]{20,40}$/.test(key)) return key;
  key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
  try {
    localStorage.setItem(SLOT, key);
  } catch {
    // như trên
  }
  return key;
}
