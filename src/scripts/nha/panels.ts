/** Bảng chi tiết mở ra từ từng góc phòng. */
import { ABOUT, LIFE, PHOTOS, SKILLS, STORY, WINS } from '@/data/home';
import { ago, drawFace, drawSign, packSign, SIGN } from './guest';
import type { Book } from './guest';
import { mac } from './mac';
import { contact, esc, services } from './showroom';
import type { Activity } from './showroom';
import type { Station } from './stations';

const facts = (list: [string, string][]) =>
  `<dl class="facts">${list.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;

const bio: Activity = (el) => {
  const [me, ...rest] = PHOTOS;
  el.innerHTML = `<div class="bio">${me ? `<img class="shot" src="${esc(me.src)}" alt="${esc(me.alt)}" />` : ''}<div><h3>Tuấn Trần</h3>
    <p class="kind">AI Developer, giảng viên lập trình</p>${ABOUT.map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>
    ${LIFE.length ? facts(LIFE) : ''}
    <h3 class="shelf">Đời thường</h3>
    <div class="trio">${rest.map((p) => `<img class="shot" src="${esc(p.src)}" alt="${esc(p.alt)}" />`).join('')}</div>
    ${facts(STORY.map((s) => [s.title, s.text]))}`;
};

const skills: Activity = (el) => {
  el.innerHTML = `<h3 class="shelf">Thành tựu</h3>
    <ul class="wins">${WINS.map((w) => `<li><b>${w.n}</b><div><strong>${esc(w.label)}</strong><p>${esc(w.note)}</p></div></li>`).join('')}</ul>
    <h3 class="shelf">Công nghệ</h3>
    ${SKILLS.map(([g, l]) => `<div class="skill"><h4>${esc(g)}</h4><ul class="tags">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}`;
};

/** Nối bảng khách với main.ts: sổ mới nhất, khách này là ai và cách lưu. */
export const live: {
  book: Book | null;
  mine: number | null;
  name: string;
  draw?: () => void;
  again?: () => void;
  /** Ghi tên (khi chưa có) rồi lưu lời chúc; trả về câu báo lỗi, trống là xong. */
  leave?: (name: string, wish: string, sign: string) => Promise<string>;
  named: boolean;
  /** Người xem là chủ nhà: có nút xóa. */
  host?: boolean;
  remove?: (id: number, all: boolean) => void;
  exit?: () => void;
} = { book: null, mine: null, name: '', named: false };

const guests: Activity = (el) => {
  const old = live.book?.list.find((p) => p.id === live.mine);
  el.innerHTML = `<form class="wish">
      ${live.named ? `<p class="lead">Bạn đang ghi với tên <b></b>. <button type="button" class="rename">Đổi tên hoặc nhân vật</button></p>` : '<label for="wish-name">Tên của bạn</label><input id="wish-name" type="text" maxlength="20" autocomplete="off" placeholder="Ví dụ: Minh Anh" />'}
      <label for="wish-text">Lời chúc</label>
      <textarea id="wish-text" rows="2" maxlength="80" placeholder="Ví dụ: Chúc Tuấn nhiều sức khỏe và thành công!"></textarea>
      <div class="pad-top"><span id="pad-label">Chữ ký</span><button type="button" class="wipe">Ký lại</button></div>
      <canvas class="pad" width="1000" height="400" role="img" aria-labelledby="pad-label"></canvas>
      <p class="soft">Ký bằng chuột hoặc ngón tay. Bạn có thể chỉ viết, chỉ ký, hoặc cả hai. Ai vào nhà cũng thấy.</p>
      <p class="fault" role="alert"></p>
      <button type="submit" class="act">Gửi lên bảng</button>
    </form>
    <h3 class="shelf">Khách đã ghé</h3><p class="host" hidden>Bạn đang ở chế độ chủ nhà. <button type="button">Thoát</button></p><p class="soft count" aria-live="polite"></p><ul class="guests"></ul>`;
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  if (live.named) {
    q('.lead b').textContent = live.name;
    q('.rename').onclick = () => live.again?.();
  }
  const text = q<HTMLTextAreaElement>('textarea');
  text.value = old?.wish ?? '';

  // khung ký tên
  const pad = q<HTMLCanvasElement>('.pad');
  const g = pad.getContext('2d')!;
  let strokes: [number, number][][] = [];
  let kept = old?.sign ?? '';
  const paint = () => {
    g.clearRect(0, 0, SIGN.w, SIGN.h);
    g.strokeStyle = '#7ff0ff';
    g.lineWidth = 9;
    const s = strokes.length ? packSign(strokes) : kept;
    if (s) drawSign(g, s, 0, 0, SIGN.w);
    q('.wipe').hidden = !s;
  };
  const spot = (e: PointerEvent): [number, number] => {
    const r = pad.getBoundingClientRect();
    const at = (v: number, max: number) => Math.min(max, Math.max(0, v * max));
    return [at((e.clientX - r.left) / r.width, SIGN.w), at((e.clientY - r.top) / r.height, SIGN.h)];
  };
  let pen = -1;
  pad.onpointerdown = (e) => {
    if (pen >= 0 || e.button) return;
    e.preventDefault();
    pen = e.pointerId;
    pad.setPointerCapture(pen);
    kept = '';
    strokes.push([spot(e)]);
    paint();
  };
  pad.onpointermove = (e) => {
    if (e.pointerId !== pen) return;
    const s = strokes.at(-1)!;
    for (const x of e.getCoalescedEvents?.() ?? []) s.push(spot(x));
    s.push(spot(e));
    paint();
  };
  pad.onpointerup = pad.onpointercancel = (e) => {
    if (e.pointerId === pen) pen = -1;
  };
  q('.wipe').onclick = () => {
    strokes = [];
    kept = '';
    paint();
  };
  paint();

  const fault = (s: string) => (q('.fault').textContent = s);
  q('form').oninput = () => fault('');
  q<HTMLFormElement>('form').onsubmit = async (e) => {
    e.preventDefault();
    const go = q<HTMLButtonElement>('.act');
    const sign = strokes.length ? packSign(strokes) : kept;
    if (!text.value.trim() && !sign) return fault('Bạn viết lời chúc hoặc ký tên trước nhé.');
    fault('');
    go.disabled = true;
    const wrong = await live.leave!(
      el.querySelector<HTMLInputElement>('#wish-name')?.value ?? '',
      text.value,
      sign,
    );
    go.disabled = false;
    if (wrong) fault(wrong);
    else el.closest('dialog')!.close();
  };

  // chủ nhà: bấm lần đầu để hỏi lại, bấm lần nữa mới xóa
  let sure = '';
  let calm = 0;
  const eraser = (id: number, all: boolean, text: string, name: string) => {
    const b = document.createElement('button');
    const me = `${id} ${all}`;
    b.type = 'button';
    b.dataset.k = me;
    b.textContent = sure === me ? 'Bấm lần nữa để xóa' : text;
    b.classList.toggle('sure', sure === me);
    b.setAttribute('aria-label', `${b.textContent}: ${name}`);
    b.onclick = () => {
      clearTimeout(calm);
      if (sure === me) {
        sure = '';
        return live.remove?.(id, all);
      }
      sure = me;
      live.draw?.();
      el.querySelector<HTMLElement>(`[data-k="${me}"]`)?.focus();
      calm = window.setTimeout(() => {
        sure = '';
        live.draw?.();
      }, 4000);
    };
    return b;
  };
  q('.host button').onclick = () => live.exit?.();

  live.draw = () => {
    const b = live.book;
    q('.host').hidden = !live.host;
    q('.count').textContent = !b
      ? 'Bảng khách đang tạm mất kết nối. Bạn vẫn xem phòng bình thường.'
      : b.total
        ? `${b.here} khách đang ở trong nhà, ${b.total} khách đã ghé.`
        : 'Chưa có khách nào ghi tên. Mời bạn là người đầu tiên.';
    q('.guests').replaceChildren(
      ...(b?.list ?? []).map((p) => {
        const li = document.createElement('li');
        const face = document.createElement('canvas');
        face.width = face.height = 96;
        drawFace(face.getContext('2d')!, p.look, 48, 48, 48);
        const who = document.createElement('div');
        const name = document.createElement('b');
        name.textContent = p.name;
        const when = document.createElement('span');
        when.textContent = ago(p, b!.skew);
        if (p.on) when.className = 'on';
        who.append(name, when);
        if (p.wish) {
          const wish = document.createElement('p');
          wish.textContent = p.wish;
          who.append(wish);
        }
        li.append(face, who);
        if (p.sign) {
          const ink = document.createElement('canvas');
          ink.className = 'ink';
          ink.width = 300;
          ink.height = 120;
          const c = ink.getContext('2d')!;
          c.strokeStyle = '#7ff0ff';
          c.lineWidth = 5;
          drawSign(c, p.sign, 0, 0, 300);
          li.append(ink);
        }
        if (live.host) {
          const tools = document.createElement('div');
          tools.className = 'tools';
          if (p.wish || p.sign) tools.append(eraser(p.id, false, 'Xóa lời chúc', p.name));
          tools.append(eraser(p.id, true, 'Xóa khách', p.name));
          li.append(tools);
        }
        return li;
      }),
    );
  };
  live.draw();
  return () => {
    clearTimeout(calm);
    live.draw = undefined;
  };
};

export const PANELS: Record<Station['id'], { title: string; run: Activity }> = {
  bio: { title: 'Tiểu sử', run: bio },
  services: { title: 'Tuấn nhận làm', run: services },
  desk: { title: 'Máy tính của Tuấn', run: mac },
  contact: { title: 'Liên hệ', run: contact },
  skills: { title: 'Công nghệ và thành tựu', run: skills },
  guests: { title: 'Khách ghé nhà', run: guests },
};
