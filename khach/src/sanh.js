/**
 * Sảnh của phòng game: biết phòng nào đang mở, tạo phòng mới và chặn người dò mã.
 * Chỉ nằm trong bộ nhớ: quên hết cũng không sao vì phòng nào còn người thì vài chục giây lại báo một lần.
 */
import { DurableObject } from 'cloudflare:workers';
import { newCode } from './phong.js';

/** Số phòng khách tự tạo mở cùng lúc: chặn trên cho lượng máy chủ phải dùng. */
const MOST = 10;
/** Lâu quá không thấy báo thì coi như phòng đã đóng (ms). */
const STALE = 75e3;
/** Mỗi địa chỉ, trong 10 phút: số lần tạo phòng và số lần nhập sai mã. Để rộng vì cả lớp có thể chung một địa chỉ. */
const MADE = 8;
const WRONG = 30;

export class SanhGame extends DurableObject {
  rooms = new Map();
  recent = new Map();

  fresh() {
    const now = Date.now();
    for (const [code, r] of this.rooms) if (now - r.at > STALE) this.rooms.delete(code);
  }
  times(what) {
    return (this.recent.get(what) ?? []).filter((t) => Date.now() - t < 600e3);
  }
  note(what) {
    if (this.recent.size > 5000) this.recent.clear();
    this.recent.set(what, [...this.times(what), Date.now()]);
  }

  /** Các phòng công khai đang có người, phòng còn chỗ lên trước. */
  list() {
    this.fresh();
    return [...this.rooms.values()]
      .filter((r) => r.open && r.n > 0)
      .sort((a, b) => (a.n >= a.seats) - (b.n >= b.seats) || b.n - a.n)
      .map(({ at: _, ...r }) => r);
  }
  async create(ip, boss, cfg) {
    this.fresh();
    if (this.times('tao ' + ip).length >= MADE) return { why: 'nhanh' };
    if ([...this.rooms.values()].filter((r) => !r.quick).length >= MOST) return { why: 'day' };
    this.note('tao ' + ip);
    let code = newCode();
    while (this.rooms.has(code)) code = newCode();
    // giữ chỗ ngay, để nhiều người tạo cùng lúc cũng không vượt số phòng
    this.rooms.set(code, { code, open: false, n: 0, at: Date.now() });
    await this.env.PHONG_GAME.getByName('rieng-' + code).open(code, cfg, boss);
    return { code };
  }
  report(info) {
    this.rooms.set(info.code, { ...info, at: Date.now() });
  }
  close(code) {
    this.rooms.delete(code);
  }
  /** Địa chỉ này còn được thử mã phòng không; và ghi lại một lần nhập sai. */
  may(ip) {
    return this.times('sai ' + ip).length < WRONG;
  }
  miss(ip) {
    this.note('sai ' + ip);
  }
}
