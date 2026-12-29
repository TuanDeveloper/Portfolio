/** Thẻ "Thành tích": cấp độ, màu súng mở theo cấp, nhiệm vụ ngày và bảng xếp hạng tuần. */
import { levelOf, SKINS, xpFor } from '../../../khach/src/phong.js';
import { record } from './api';

const el = (id: string) => document.getElementById(id)!;
const vi = new Intl.NumberFormat('vi-VN');
const SLOT = 'nha-mau-sung';

export function buildStats(key: string, dye: (skin: number) => void) {
  let level = 1;
  let skin = 0;
  try {
    skin = Number(localStorage.getItem(SLOT)) || 0;
    if (!SKINS[skin]) skin = 0;
  } catch {
    // trình duyệt không cho lưu: dùng màu trắng
  }
  const boxes = [...document.querySelectorAll<HTMLInputElement>('input[name=skin]')];
  const paint = (xp: number) => {
    level = levelOf(xp);
    const [from, to] = [xpFor(level), xpFor(level + 1)];
    el('level').textContent = `Cấp ${level}`;
    el('xp').textContent = `Còn ${vi.format(to - xp)} điểm nữa lên cấp ${level + 1}`;
    el('xp-bar').style.setProperty('--part', String((xp - from) / (to - from)));
    boxes.forEach((b, i) => {
      b.disabled = SKINS[i]!.level > level;
      b.checked = i === skin;
    });
  };
  boxes.forEach((b, i) => {
    b.onchange = () => {
      skin = i;
      try {
        localStorage.setItem(SLOT, String(i));
      } catch {
        // không lưu được thì chỉ có tác dụng lần này
      }
      dye(i);
    };
  });
  const refresh = async () => {
    const r = await record(key);
    el('me-note').textContent = r ? '' : 'Chưa tải được thành tích. Bạn mở lại thẻ này sau nhé.';
    if (!r) return;
    paint(r.me.xp);
    for (const k of ['kills', 'games', 'wins', 'best'] as const)
      el(`me-${k}`).textContent = vi.format(r.me[k]);
    el('quests').replaceChildren(
      ...r.quests.map((q) => {
        const li = document.createElement('li');
        const text = document.createElement('span');
        text.textContent = q.text;
        const n = document.createElement('b');
        n.textContent = q.n >= q.goal ? 'Xong' : `${q.n}/${q.goal}`;
        const bar = document.createElement('i');
        bar.style.setProperty('--part', String(q.n / q.goal));
        li.classList.toggle('done', q.n >= q.goal);
        li.append(text, n, bar);
        return li;
      }),
    );
    el('top-note').textContent = r.top.length
      ? ''
      : 'Tuần này chưa có ai. Chơi một trận ở phòng công khai là bạn đứng đầu.';
    el('week').replaceChildren(
      ...r.top.map((p) => {
        const li = document.createElement('li');
        li.classList.toggle('mine', !!p.me);
        const name = document.createElement('span');
        name.textContent = p.me ? `${p.name} (bạn)` : p.name;
        const lv = document.createElement('small');
        lv.textContent = `Cấp ${p.level}`;
        const xp = document.createElement('b');
        xp.textContent = vi.format(p.xp);
        li.append(name, lv, xp);
        return li;
      }),
    );
  };
  paint(0);
  return {
    refresh,
    get skin() {
      return skin;
    },
  };
}
