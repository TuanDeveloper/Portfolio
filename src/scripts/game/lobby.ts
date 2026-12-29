/** Thẻ "Chơi" của màn chờ: danh sách phòng, tạo phòng, phòng chờ. Chỉ lo phần hiện ra; việc nối phòng nằm ở main.ts. */
import { isCode, MODES } from '../../../khach/src/phong.js';
import { MAPS } from '../../../khach/src/san.js';
import { drawFace } from '../nha/guest';
import { make, rooms } from './api';
import type { Room, RoomNews } from './net';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Nhịp hỏi lại danh sách phòng (ms). */
const POLL = 8000;
export type View = 'home' | 'new' | 'wait';

const node = (tag: string, text = '', cls = '') => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
export const mapName = (n: number) => MAPS[n]?.name ?? 'Đổi map mỗi trận';
/** Một câu tóm tắt thiết lập phòng. */
export const about = (c: Room) =>
  `${MODES[c.mode]!.name}. ${mapName(c.map)}. ${c.mins} phút mỗi trận, tối đa ${c.seats} người. ${c.open ? 'Phòng công khai.' : 'Phòng riêng tư.'}`;

export function buildLobby(
  me: { key: string; name: string },
  on: {
    /** Vào một phòng; `live` là phòng đang đánh nên vào là chơi ngay. */
    enter: (code: string, live: boolean) => void;
    send: (m: { t: 'san' | 'dau' | 'cho' | 'sua' | 'moi'; [k: string]: unknown }) => void;
    /** Đổi màn: main.ts vẽ lại tiêu đề và hai nút dưới cùng. */
    turn: () => void;
  },
) {
  let view: View = 'home';
  let room: RoomNews | null = null;
  /** Đang sửa phòng có sẵn chứ không tạo phòng mới. */
  let editing = false;
  let busy = false;

  const show = (v: View) => {
    view = v;
    for (const k of ['home', 'new', 'wait']) el(`v-${k}`).classList.toggle('on', k === v);
    on.turn();
    if (v === 'home') void refresh();
  };

  // ---------- danh sách phòng ----------
  let asking = false;
  const refresh = async () => {
    if (asking) return;
    asking = true;
    const list = await rooms();
    asking = false;
    const note = el('rooms-note');
    if (!list) {
      note.textContent = 'Chưa tải được danh sách phòng. Bạn vẫn bấm Chơi nhanh được.';
      return;
    }
    note.textContent = list.length
      ? ''
      : 'Chưa có ai đang chơi. Bấm Chơi nhanh để mở màn, hoặc tạo phòng rồi mời bạn bè.';
    // giữ con trỏ bàn phím ở đúng nút khi danh sách được vẽ lại
    const held = (document.activeElement as HTMLElement | null)?.dataset?.code;
    el('rooms').replaceChildren(
      ...list.map((r) => {
        const li = node('li');
        const who = node('div');
        const left = Math.max(0, Math.round((r.ends - Date.now()) / 1000));
        const when = r.ends
          ? `đang chơi, còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
          : 'đang chờ người';
        who.append(node('b', r.name), node('small', `${MODES[r.mode]?.name ?? ''}, ${when}`));
        li.append(who, node('span', mapName(r.map), 'map'), node('span', `${r.n}/${r.seats}`, 'n'));
        if (r.n >= r.seats) li.append(node('small', 'Đủ người'));
        else {
          const b = node('button', 'Vào', 'alt') as HTMLButtonElement;
          b.type = 'button';
          b.dataset.code = r.code;
          b.setAttribute('aria-label', `Vào ${r.name}`);
          b.onclick = () => on.enter(r.code, r.ends > 0);
          li.append(b);
        }
        return li;
      }),
    );
    if (held) document.querySelector<HTMLElement>(`#rooms [data-code="${held}"]`)?.focus();
  };
  setInterval(() => {
    const seen = !document.hidden && el('game').dataset.state === 'menu';
    if (seen && view === 'home' && el('pane-play').classList.contains('on')) void refresh();
  }, POLL);

  const code = el<HTMLInputElement>('code');
  code.oninput = () => {
    code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    el('code-note').textContent = '';
  };
  el('by-code').onsubmit = (e) => {
    e.preventDefault();
    if (isCode(code.value)) return on.enter(code.value, false);
    el('code-note').textContent = 'Mã phòng gồm 6 chữ và số, không có số 0, số 1 và chữ O, I, L.';
    code.focus();
  };

  // ---------- tạo và sửa phòng ----------
  const form = el<HTMLFormElement>('v-new');
  const name = el<HTMLInputElement>('room-name');
  const fill = (c: Room) => {
    name.value = c.name;
    for (const [k, v] of Object.entries({
      open: +c.open,
      mode: c.mode,
      map: c.map,
      seats: c.seats,
      mins: c.mins,
      bots: +c.bots,
    }))
      form.querySelector<HTMLInputElement>(`input[name=r-${k}][value="${v}"]`)!.checked = true;
    explain();
  };
  const pick = (k: string) => Number(new FormData(form).get(`r-${k}`));
  /** Lời giải thích đổi theo lựa chọn; chống robot thì luôn có robot. */
  const explain = () => {
    el('mode-note').textContent = MODES[pick('mode')]!.text;
    el('open-note').textContent = pick('open')
      ? 'Hiện trong danh sách, ai cũng vào được.'
      : 'Không hiện trong danh sách, chỉ vào bằng mã hoặc link.';
    el<HTMLFieldSetElement>('bots-set').disabled = pick('mode') === 3;
  };
  form.onchange = explain;
  const say = (text: string) => {
    el('name-note').textContent = text;
    if (text) name.focus();
  };
  name.oninput = () => say('');
  el('new-room').onclick = () => {
    editing = false;
    say('');
    const mine = `Phòng của ${me.name}`;
    fill({
      name: me.name && mine.length <= 20 ? mine : 'Phòng bạn bè',
      open: false,
      map: -1,
      seats: 8,
      mins: 3,
      bots: true,
      mode: 0,
    });
    show('new');
  };
  const BAD: { [k: string]: string } = {
    ten: 'Tên phòng dài 2 đến 20 ký tự, chỉ gồm chữ, số và dấu cách, không có từ tục.',
    nhanh: 'Bạn vừa tạo nhiều phòng quá. Đợi vài phút rồi thử lại nhé.',
    day: 'Đang có quá nhiều phòng mở. Bạn chơi nhanh hoặc đợi một lát nhé.',
  };
  const submit = async () => {
    const cfg: Room = {
      name: name.value.trim(),
      open: !!pick('open'),
      map: pick('map'),
      seats: pick('seats'),
      mins: pick('mins'),
      bots: !!pick('bots'),
      mode: pick('mode'),
    };
    if (cfg.name.length < 2) return say(BAD.ten!);
    if (editing) {
      on.send({ t: 'sua', cfg });
      return show('wait');
    }
    if (busy) return;
    busy = true;
    on.turn();
    const r = await make(me.key, cfg);
    busy = false;
    on.turn();
    if (r?.code) return on.enter(r.code, false);
    say(BAD[r?.why ?? ''] ?? 'Chưa tạo được phòng. Bạn kiểm tra mạng rồi thử lại.');
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    void submit();
  };

  // ---------- phòng chờ ----------
  const link = () => `${location.origin}/game#${room!.code}`;
  el('copy').onclick = async () => {
    const note = el('copy-note');
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) {
        await navigator.share({ title: room!.cfg.name, url: link() });
        return;
      }
      await navigator.clipboard.writeText(link());
      note.textContent = 'Đã chép link mời.';
    } catch (e) {
      // khách tự đóng bảng chia sẻ thì thôi
      if ((e as Error).name !== 'AbortError') note.textContent = link();
    }
  };
  el('edit').onclick = () => {
    editing = true;
    say('');
    fill(room!.cfg);
    show('new');
  };
  el('recall').onclick = () => on.send({ t: 'cho' });
  const paintRoom = () => {
    const r = room!;
    const host = r.host === r.me;
    el('room-code').textContent = r.code;
    el('edit').hidden = !host || r.playing;
    el('recall').hidden = !host || !r.playing;
    el('members').replaceChildren(
      ...r.list.map((p) => {
        const li = node('li');
        const face = node('canvas') as HTMLCanvasElement;
        face.width = face.height = 80;
        face.setAttribute('aria-hidden', 'true');
        drawFace(face.getContext('2d')!, p.look, 40, 40, 40);
        const who = node('div');
        const state = p.n === r.host ? 'Chủ phòng' : p.ready ? 'Sẵn sàng' : 'Chưa sẵn sàng';
        who.append(
          node('b', p.n === r.me ? `${p.name} (bạn)` : p.name),
          node('small', r.playing && p.n !== r.host ? 'Đang chơi' : state, p.ready ? 'ready' : ''),
        );
        li.append(face, who);
        if (host && p.n !== r.me) {
          const b = node('button', 'Mời ra', 'alt') as HTMLButtonElement;
          b.type = 'button';
          b.setAttribute('aria-label', `Mời ${p.name} ra`);
          b.onclick = () => on.send({ t: 'moi', n: p.n });
          li.append(b);
        }
        return li;
      }),
    );
    const free = r.cfg.seats - r.list.length;
    el('free').textContent = free > 0 ? `Còn ${free} chỗ trống` : 'Phòng đã đủ người';
  };

  return {
    get view() {
      return view;
    },
    get room() {
      return room;
    },
    get editing() {
      return editing;
    },
    get busy() {
      return busy;
    },
    /** Mình là chủ phòng, và mình đã sẵn sàng chưa. */
    get host() {
      return !!room && room.host === room.me;
    },
    get ready() {
      return !!room?.list.find((p) => p.n === room!.me)?.ready;
    },
    show,
    submit,
    refresh,
    /** Tin mới về phòng tự tạo; `null` là đã rời phòng. */
    update(r: RoomNews | null) {
      const was = room;
      room = r;
      if (!r) {
        el('copy-note').textContent = '';
        return show('home');
      }
      paintRoom();
      // đang sửa phòng thì không giật màn hình đi
      if (view !== 'new' || !was || r.playing) show('wait');
      else on.turn();
    },
    reject: () => {
      if (!room) return;
      el('edit').click();
      say(BAD.ten!);
    },
  };
}
