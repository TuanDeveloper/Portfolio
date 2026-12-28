/** Kiểm tra tên khách trước khi cho lên bảng: ngắn, là tên người, không quảng cáo, không tục. */
const BAD =
  /(^|\s)(lồn|cặc|buồi|địt|đụ|đéo|đĩ|điếm|cứt|dâm|vcl|vkl|vãi|đm|dm|dmm|đmm|đkm|dkm|clgt|cmm|loz|lozz|fuck\S*|shit|bitch|dick|pussy|porn|sex|nigg\S*|hitler)(?=\s|$)/iu;

/** Trả về tên đã làm gọn, hoặc null nếu không dùng được. */
export function tidy(raw) {
  if (typeof raw !== 'string' || raw.length > 60) return null;
  const s = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{M}\p{N} .'’-]{2,20}$/u.test(s)) return null;
  if (!/\p{L}/u.test(s) || /\p{M}{3}/u.test(s)) return null;
  // số điện thoại, địa chỉ trang web
  if (s.replace(/\D/g, '').length > 5 || /\.\p{L}{2,}/u.test(s) || /^www/i.test(s)) return null;
  if (BAD.test(s) || BAD.test(s.replace(/[.'’-]/g, ''))) return null;
  return s;
}

/** Lời chúc: tối đa 80 ký tự, không số điện thoại, đường dẫn, lời tục. Trống thì trả về ''. */
export function tidyWish(raw) {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  const s = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (s.length > 80 || /[\p{Cc}<>]/u.test(s) || /\p{M}{3}/u.test(s)) return null;
  if (
    /\d(?:[ .-]?\d){5}/.test(s) ||
    /https?:|www\.|\p{L}\.(com|net|vn|org|io|me|xyz|info|shop)/iu.test(s)
  )
    return null;
  const words = s.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');
  return BAD.test(words) ? null : s;
}
/** Chữ ký: các nét cách nhau dấu chấm, mỗi điểm bốn ký tự (x rồi y, hệ 36). */
export const isSign = (s) =>
  s === '' ||
  (typeof s === 'string' && s.length <= 900 && /^([0-9a-z]{4})+(\.([0-9a-z]{4})+)*$/.test(s));

/** Kiểu tóc, màu áo, màu tóc, màu da: khớp với LOOKS trong src/scripts/nha/guest.ts. */
const LOOK = [4, 6, 5, 4];
export const isLook = (l) =>
  Array.isArray(l) &&
  l.length === LOOK.length &&
  l.every((v, i) => Number.isInteger(v) && v >= 0 && v < LOOK[i]);
