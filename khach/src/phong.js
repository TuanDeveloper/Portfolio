/** Luật tạo phòng, chế độ chơi, cấp độ và nhiệm vụ ngày. Máy chủ và trình duyệt dùng chung file này. */
import { tidy } from './ten.js';

/** Chế độ chơi, theo số thứ tự. */
export const MODES = [
  { name: 'Đấu đơn', text: 'Ai cũng là đối thủ, hạ nhiều nhất thì thắng' },
  { name: 'Đấu đội', text: 'Hai đội Xanh và Cam, đội hạ nhiều hơn thì thắng' },
  { name: 'Đua lên súng', text: 'Hạ hai mạng thì đổi súng, hai mạng cuối phải dùng dao' },
  { name: 'Chống robot', text: 'Cả phòng cùng vượt năm đợt robot, chung số mạng' },
];
export const [DON, DOI, DUA, MAY] = [0, 1, 2, 3];
export const TEAMS = ['Xanh', 'Cam'];
/** Đua lên súng: thứ tự súng, số mạng cho mỗi bậc; bậc cuối cùng là dao. */
export const LADDER = { guns: [1, 0, 2, 3], each: 2, goal: 10 };
/** Đang ở bậc nào: 0 đến 3 là súng, 4 là dao. */
export const rung = (kills) => Math.min(LADDER.guns.length, Math.floor(kills / LADDER.each));
/** Chống robot: số đợt. */
export const WAVES = 5;

export const SEATS = [2, 4, 6, 8];
export const MINS = [3, 5, 10];
/** Thiết lập của phòng chơi nhanh; map -1 là đổi mỗi trận. */
export const QUICK = {
  name: 'Phòng chung',
  open: true,
  map: -1,
  seats: 8,
  mins: 3,
  bots: true,
  mode: DON,
};

/** Kiểm tra thiết lập phòng do khách gửi; sai thì trả về null. */
export function tidyRoom(raw, maps) {
  if (typeof raw !== 'object' || !raw) return null;
  const { open, map, seats, mins, bots, mode } = raw;
  const name = tidy(raw.name);
  const ok =
    name &&
    typeof open === 'boolean' &&
    typeof bots === 'boolean' &&
    Number.isInteger(map) &&
    map >= -1 &&
    map < maps &&
    SEATS.includes(seats) &&
    MINS.includes(mins) &&
    Number.isInteger(mode) &&
    !!MODES[mode];
  return ok ? { name, open, map, seats, mins, bots, mode } : null;
}

/** Mã phòng: bỏ các ký tự dễ đọc nhầm (0 O 1 I L). */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => {
  let s = '';
  // bỏ các số thừa ở cuối để ký tự nào cũng ra đều như nhau
  while (s.length < 6)
    for (const n of crypto.getRandomValues(new Uint8Array(12)))
      if (n < 248 && s.length < 6) s += LETTERS[n % 31];
  return s;
};
export const isCode = (s) => /^[A-HJKMNP-Z2-9]{6}$/.test(s);
export const isKey = (s) => typeof s === 'string' && /^[\w-]{20,40}$/.test(s);

// ---------- cấp độ ----------
/** Cấp n cần tổng cộng 50n(n - 1) điểm kinh nghiệm. */
export const levelOf = (xp) => Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
export const xpFor = (level) => 50 * level * (level - 1);
/** Màu vỏ súng mở theo cấp. */
export const SKINS = [
  { name: 'Trắng', level: 1, color: 0xe4e9f7 },
  { name: 'Xanh biển', level: 3, color: 0x3f7bff },
  { name: 'Đỏ cam', level: 5, color: 0xf0532d },
  { name: 'Vàng', level: 8, color: 0xf0b429 },
  { name: 'Hồng', level: 12, color: 0xff5fa2 },
];
/** Kinh nghiệm: hạ người, hạ robot, chơi trọn trận, thắng, xong một nhiệm vụ; và mức trần của một trận. */
export const XP = { kill: 10, bot: 4, full: 20, win: 50, quest: 100, most: 400 };
export const xpOf = (r) =>
  Math.min(
    XP.most,
    r.kills * XP.kill +
      r.bots * XP.bot +
      (r.full && r.kills + r.bots > 0 ? XP.full : 0) +
      (r.win ? XP.win : 0),
  );

// ---------- nhiệm vụ ngày ----------
/** Mỗi việc: mục đếm, mục tiêu, lời. */
const POOL = [
  ['all', 15, 'Hạ 15 đối thủ'],
  ['heads', 4, 'Hạ 4 đối thủ bằng phát trúng đầu'],
  ['games', 3, 'Chơi trọn 3 trận'],
  ['knife', 3, 'Hạ 3 đối thủ bằng dao'],
  ['gifts', 3, 'Nhặt 3 vật phẩm giữa sân'],
  ['wins', 1, 'Thắng 1 trận'],
  ['bomb', 3, 'Hạ 3 đối thủ bằng bom'],
  ['heals', 4, 'Nhặt 4 hộp máu'],
  ['all', 25, 'Hạ 25 đối thủ'],
];
/** Ngày và tuần theo giờ Việt Nam, tuần bắt đầu từ thứ Hai. */
export const dayOf = (now) => Math.floor((now + 7 * 3600e3) / 86400e3);
export const weekOf = (now) => Math.floor((dayOf(now) + 3) / 7);
/** Ba nhiệm vụ của một ngày, ai cũng giống nhau. */
export const questsOf = (day) =>
  [0, 1, 2].map((i) => {
    const [what, goal, text] = POOL[((day % 3) * 3 + i) % POOL.length];
    return { what, goal, text };
  });
