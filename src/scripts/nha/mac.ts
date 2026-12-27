/** Màn hình máy tính của Tuấn: thanh menu, dock và các cửa sổ kéo được. */
import {
  ArrowLeft,
  Folder,
  Image as Photo,
  LogOut,
  Mail,
  Search,
  Send,
  Settings,
  SquareTerminal,
  StickyNote,
} from 'lucide';
import { ABOUT, PHOTOS, SERVICES, SKILLS, SOCIAL, STORY } from '@/data/home';
import { dashboard, FIXED_COLORS, phone, toDataUri } from '@/data/mocks';
import { PROJECTS } from '@/data/projects';
import { icon } from './icons';
import { contact, esc, project } from './showroom';
import type { Activity } from './showroom';
import { WALLS, wallpaper } from './wall';

type Clean = (() => void) | void;
const MARK = '<img src="/favicon.svg" alt="" />';
const noop = () => {};

interface App {
  id: string;
  name: string;
  glyph: unknown;
  tint: string;
  w: number;
  h: number;
  /** Có thì mở trang này ở thẻ mới thay vì mở cửa sổ. */
  url?: string;
  run: (body: HTMLElement, arg?: string) => Clean;
}

/** Khung có cột bên trái: Dự án và Ghi chú dùng chung. */
const split = (
  body: HTMLElement,
  title: string,
  list: [string, string][],
  first: string,
  show: (id: string, view: HTMLElement) => Clean,
) => {
  body.innerHTML = `<div class="m-split"><nav aria-label="${title}"><h3>${title}</h3>${list
    .map(([id, t]) => `<button type="button" data-side="${id}">${esc(t)}</button>`)
    .join('')}</nav><div class="m-view" tabindex="0"></div></div>`;
  const view = body.querySelector<HTMLElement>('.m-view')!;
  let clean: Clean;
  const go = (id: string) => {
    clean?.();
    view.onclick = null;
    view.innerHTML = '';
    view.scrollTop = 0;
    clean = show(id, view);
    body
      .querySelectorAll<HTMLElement>('[data-side]')
      .forEach((b) =>
        b.dataset.side === id
          ? b.setAttribute('aria-current', 'true')
          : b.removeAttribute('aria-current'),
      );
  };
  body
    .querySelectorAll<HTMLElement>('[data-side]')
    .forEach((b) => (b.onclick = () => go(b.dataset.side!)));
  go(list.some(([id]) => id === first) ? first : list[0]![0]);
  body.addEventListener('mac-go', (e) => go((e as CustomEvent<string>).detail));
  return () => clean?.();
};

/** Ảnh đại diện của từng dự án. */
const COVER: Record<string, () => string> = {
  arka: () => '<img src="/media/films/phim-2d.jpg" alt="" />',
  mobile: () =>
    (['home', 'quiz'] as const)
      .map((k) => `<img src="${toDataUri(phone(k, 'vi', FIXED_COLORS))}" alt="" />`)
      .join(''),
  platform: () => `<img src="${toDataUri(dashboard('vi', FIXED_COLORS))}" alt="" />`,
};
const WORKS = PROJECTS;

const NOTES: [string, string, () => string][] = [
  ['about', 'Giới thiệu', () => ABOUT.map((p) => `<p>${esc(p)}</p>`).join('')],
  [
    'services',
    'Dịch vụ',
    () =>
      `<dl class="facts">${SERVICES.map(({ vi: [t, d] }) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`,
  ],
  [
    'skills',
    'Công nghệ',
    () =>
      SKILLS.map(
        ([g, l]) =>
          `<h4>${esc(g)}</h4><ul class="tags">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
      ).join(''),
  ],
  [
    'story',
    'Góc riêng',
    () =>
      `<dl class="facts">${STORY.map((s) => `<dt>${esc(s.title)}</dt><dd>${esc(s.text)}</dd>`).join('')}</dl>`,
  ],
];

/** Hình nền khách chọn, giữ đến khi tải lại trang. */
let wall = 0;

export const mac: Activity = (el, finish) => {
  const quit = () => el.closest('dialog')!.close();

  const photos = (body: HTMLElement) => {
    const grid = () => {
      body.innerHTML = `<div class="m-photos">${PHOTOS.map((p, i) => `<button type="button" data-p="${i}" aria-label="Phóng to: ${esc(p.alt)}"><img src="${esc(p.src)}" alt="" /></button>`).join('')}</div>`;
      body.querySelectorAll<HTMLElement>('[data-p]').forEach(
        (b) =>
          (b.onclick = () => {
            const p = PHOTOS[Number(b.dataset.p)]!;
            body.innerHTML = `<div class="m-photo"><button type="button" class="m-back">${icon(ArrowLeft)} Tất cả ảnh</button><img src="${esc(p.src)}" alt="${esc(p.alt)}" /></div>`;
            const back = body.querySelector<HTMLElement>('.m-back')!;
            back.onclick = grid;
            back.focus();
          }),
      );
    };
    grid();
  };

  const terminal = (body: HTMLElement) => {
    body.innerHTML = `<div class="m-term"><div role="log" aria-live="polite"></div><form><label for="m-cmd">khach@tuan ~ %</label><input id="m-cmd" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" /></form></div>`;
    const out = body.querySelector<HTMLElement>('[role=log]')!;
    const input = body.querySelector<HTMLInputElement>('input')!;
    const box = body.querySelector<HTMLElement>('.m-term')!;
    const print = (t: string, cls = '') => {
      const p = document.createElement('p');
      p.className = cls;
      p.textContent = t;
      out.append(p);
      box.scrollTop = box.scrollHeight;
    };
    const past: string[] = [];
    let at = 0;
    const HELP = [
      'help       xem các lệnh',
      'whoami     Tuấn là ai',
      'ls         các dự án',
      'skills     công nghệ đang dùng',
      'open <tên> mở ứng dụng: ' + APPS.map((a) => a.id).join(', '),
      'clear      xóa màn hình',
      'exit       rời máy tính',
    ].join('\n');
    const CMD: Record<string, (arg: string) => void> = {
      help: () => print(HELP),
      whoami: () => print(ABOUT.join('\n')),
      ls: () => WORKS.forEach((p) => print(`${p.title.vi}: ${p.kind.vi}`)),
      skills: () => SKILLS.forEach(([g, l]) => print(`${g}: ${l.join(', ')}`)),
      clear: () => out.replaceChildren(),
      exit: quit,
      open: (arg) => {
        if (APPS.some((a) => a.id === arg)) open(arg);
        else print(`Không có ứng dụng "${arg}". Gõ help để xem tên.`, 'bad');
      },
    };
    print('Chào bạn! Gõ help để xem các lệnh.', 'hi');
    body.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault();
      const line = input.value.trim();
      input.value = '';
      if (!line) return;
      at = past.push(line);
      print(`khach@tuan ~ % ${line}`, 'me');
      const [c = '', ...rest] = line.toLowerCase().split(/\s+/);
      if (Object.hasOwn(CMD, c)) CMD[c]!(rest.join(' '));
      else print(`Không có lệnh "${c}". Gõ help để xem các lệnh.`, 'bad');
    };
    input.onkeydown = (e) => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      at = Math.min(past.length, Math.max(0, at + d));
      input.value = past[at] ?? '';
    };
    box.onclick = () => !getSelection()?.toString() && input.focus();
  };

  const APPS: App[] = [
    {
      id: 'finder',
      name: 'Dự án',
      glyph: Folder,
      tint: '#4db5ff,#1668e8',
      w: 860,
      h: 560,
      run: (body, arg = 'all') =>
        split(
          body,
          'Dự án',
          [['all', 'Tất cả'], ...WORKS.map((p): [string, string] => [p.id, p.title.vi])],
          arg,
          (id, view) => {
            if (id !== 'all') {
              view.innerHTML = `<h3 class="m-h">${esc(WORKS.find((p) => p.id === id)!.title.vi)}</h3><span class="cover cover-${id}">${COVER[id]!()}</span><div></div>`;
              return project(id)(view.lastElementChild as HTMLElement, noop);
            }
            view.innerHTML = `<ul class="apps">${WORKS.map((p) => `<li><button type="button" data-open="${p.id}"><span class="cover cover-${p.id}">${COVER[p.id]!()}</span><b>${esc(p.title.vi)}</b><span>${esc(p.kind.vi)}</span></button></li>`).join('')}</ul>`;
            view.onclick = (e) => {
              const b = (e.target as HTMLElement).closest<HTMLElement>('[data-open]');
              if (b) open('finder', b.dataset.open);
            };
          },
        ),
    },
    {
      id: 'notes',
      name: 'Ghi chú',
      glyph: StickyNote,
      tint: '#ffd75e,#f0a512',
      w: 720,
      h: 480,
      run: (body, arg = 'about') =>
        split(
          body,
          'Ghi chú',
          NOTES.map(([id, t]) => [id, t]),
          arg,
          (id, view) => {
            const n = NOTES.find((x) => x[0] === id)!;
            view.innerHTML = `<article class="m-note"><h3 class="m-h">${n[1]}</h3>${n[2]()}</article>`;
          },
        ),
    },
    {
      id: 'photos',
      name: 'Ảnh',
      glyph: Photo,
      tint: '#ff8fb4,#8a5bff',
      w: 760,
      h: 540,
      run: photos,
    },
    {
      id: 'terminal',
      name: 'Terminal',
      glyph: SquareTerminal,
      tint: '#454552,#17171d',
      w: 680,
      h: 420,
      run: terminal,
    },
    {
      id: 'mail',
      name: 'Thư',
      glyph: Mail,
      tint: '#5ac8ff,#1b6cf2',
      w: 680,
      h: 600,
      run: (body) => {
        body.innerHTML = '<div class="m-pad"></div>';
        return contact(body.firstElementChild as HTMLElement, noop);
      },
    },
    {
      id: 'social',
      name: SOCIAL.name,
      glyph: Send,
      tint: '#ff8a4c,#ff4f2e',
      w: 0,
      h: 0,
      url: SOCIAL.url,
      run: noop,
    },
    {
      id: 'settings',
      name: 'Cài đặt',
      glyph: Settings,
      tint: '#a3a7b5,#5c606e',
      w: 620,
      h: 360,
      run: (body) => {
        body.innerHTML = `<div class="m-pad"><h3 class="m-h">Hình nền</h3><div class="m-walls">${WALLS.map((t, i) => `<button type="button" data-w="${i}" aria-pressed="${i === wall}"><img src="${wallpaper(i)}" alt="" />${t}</button>`).join('')}</div></div>`;
        body.querySelectorAll<HTMLElement>('[data-w]').forEach(
          (b, i, all) =>
            (b.onclick = () => {
              wall = i;
              paint();
              all.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
            }),
        );
      },
    },
  ];

  el.innerHTML = `<div class="mac"><div class="m-screen">
    <div class="m-bar"><button type="button" class="m-logo" aria-label="Menu máy tính" aria-expanded="false">${MARK}</button><b class="m-app"></b>
      <i class="m-notch" aria-hidden="true"></i>
      <button type="button" class="m-find" aria-label="Tìm kiếm">${icon(Search)}</button><time></time>
      <button type="button" class="m-quit">${icon(LogOut)}<span>Rời máy</span></button></div>
    <div class="m-menu" hidden><button type="button" data-go="notes">Về Tuấn</button><button type="button" data-go="settings">Đổi hình nền</button><hr /><button type="button" data-tidy>Đóng mọi cửa sổ</button><button type="button" data-quit>Rời máy tính</button></div>
    <div class="m-desk"><div class="m-icons">${WORKS.map((p) => `<button type="button" data-work="${p.id}">${icon(Folder)}<span>${esc(p.title.vi)}</span></button>`).join('')}</div></div>
    <div class="m-spot" hidden><label>${icon(Search)}<input type="text" placeholder="Tìm ứng dụng, dự án" aria-label="Tìm ứng dụng, dự án" autocomplete="off" maxlength="40" /></label><div class="m-hits"></div></div>
    <nav class="m-dock" aria-label="Ứng dụng">${APPS.map((a) => `<button type="button" data-app="${a.id}" aria-label="${a.name}" style="--tint:linear-gradient(${a.tint})"><i>${icon(a.glyph)}</i><span>${a.name}</span></button>`).join('')}</nav>
  </div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const deskEl = $('.m-desk');
  const paint = () => ($('.m-screen').style.backgroundImage = `url("${wallpaper(wall)}")`);
  paint();

  // ---------- cửa sổ ----------
  interface Win {
    app: App;
    box: HTMLElement;
    clean: Clean;
  }
  const wins = new Map<string, Win>();
  let top = 1;
  const narrow = () => deskEl.clientWidth < 700 || innerHeight <= 480;
  const dockBtn = (id: string) => $(`[data-app="${id}"]`);
  const front = (id?: string) => {
    const w = id ? wins.get(id) : undefined;
    if (w) w.box.style.zIndex = String(++top);
    wins.forEach((x) => x.box.classList.toggle('on', x === w));
    $('.m-app').textContent = w ? w.app.name : 'Máy của Tuấn';
  };
  /** Đưa cửa sổ còn mở cao nhất lên trước. */
  const settle = () => {
    const live = [...wins.values()].filter((w) => !w.box.classList.contains('min'));
    live.sort((a, b) => Number(b.box.style.zIndex) - Number(a.box.style.zIndex));
    front(live[0]?.app.id);
    (live[0]?.box ?? dockBtn('finder')).focus({ preventScroll: true });
  };
  const shut = (id: string) => {
    const w = wins.get(id);
    if (!w) return;
    w.clean?.();
    w.box.remove();
    wins.delete(id);
    dockBtn(id).classList.remove('live');
    settle();
  };
  const hide = (id: string) => {
    const { box } = wins.get(id)!;
    const a = box.getBoundingClientRect();
    const b = dockBtn(id).getBoundingClientRect();
    box.style.setProperty('--dx', `${b.x + b.width / 2 - a.x - a.width / 2}px`);
    box.style.setProperty('--dy', `${b.y - a.y - a.height / 2}px`);
    box.querySelector('video')?.pause();
    box.classList.add('min');
    box.inert = true;
    settle();
  };
  function open(id: string, arg?: string) {
    const app = APPS.find((a) => a.id === id)!;
    if (app.url) return void window.open(app.url, '_blank', 'noopener');
    let w = wins.get(id);
    if (w) {
      w.box.classList.remove('min');
      w.box.inert = false;
      if (arg)
        w.box.querySelector('.m-body')!.dispatchEvent(new CustomEvent('mac-go', { detail: arg }));
    } else {
      const box = document.createElement('section');
      box.className = 'm-win';
      box.tabIndex = -1;
      box.setAttribute('aria-label', app.name);
      box.innerHTML = `<header><span class="m-lights"><button type="button" data-x="shut" aria-label="Đóng ${app.name}"></button><button type="button" data-x="hide" aria-label="Thu nhỏ ${app.name}"></button><button type="button" data-x="big" aria-label="Phóng to ${app.name}"></button></span><b>${app.name}</b></header><div class="m-body"></div>`;
      const W = deskEl.clientWidth;
      const H = deskEl.clientHeight;
      // chừa cột thư mục bên phải
      const free = W > 900 ? W - 140 : W;
      const ww = Math.min(app.w, free - 40);
      const hh = Math.min(app.h, H - 24);
      const n = wins.size % 5;
      box.style.width = `${ww}px`;
      box.style.height = `${hh}px`;
      box.style.left = `${Math.max(12, Math.min(free - ww - 12, (free - ww) / 2 - 40 + n * 34))}px`;
      box.style.top = `${Math.max(8, Math.min(H - hh - 8, (H - hh) / 2 - 24 + n * 28))}px`;
      deskEl.append(box);
      w = { app, box, clean: undefined };
      wins.set(id, w);
      w.clean = app.run(box.querySelector<HTMLElement>('.m-body')!, arg);
      dockBtn(id).classList.add('live');
      box.addEventListener('pointerdown', () => !box.classList.contains('on') && front(id));
      const DO: Record<string, () => void> = {
        shut: () => shut(id),
        hide: () => hide(id),
        big: () => box.classList.toggle('big'),
      };
      box
        .querySelectorAll<HTMLElement>('[data-x]')
        .forEach((b) => (b.onclick = () => DO[b.dataset.x!]!()));
      const head = box.querySelector('header')!;
      head.ondblclick = (e) => !(e.target as HTMLElement).closest('button') && DO.big!();
      head.onpointerdown = (e) => {
        if (
          narrow() ||
          box.classList.contains('big') ||
          (e.target as HTMLElement).closest('button')
        )
          return;
        const sx = e.clientX - box.offsetLeft;
        const sy = e.clientY - box.offsetTop;
        head.setPointerCapture(e.pointerId);
        head.onpointermove = (m) => {
          const x = Math.min(
            deskEl.clientWidth - 90,
            Math.max(90 - box.offsetWidth, m.clientX - sx),
          );
          const y = Math.min(deskEl.clientHeight - 44, Math.max(0, m.clientY - sy));
          box.style.left = `${x}px`;
          box.style.top = `${y}px`;
        };
        head.onpointerup = head.onpointercancel = () => (head.onpointermove = null);
      };
    }
    front(id);
    w.box.focus({ preventScroll: true });
    if (id === 'terminal') w.box.querySelector('input')!.focus();
  }

  // ---------- dock, menu, tìm kiếm ----------
  el.querySelectorAll<HTMLElement>('[data-app]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.app!;
      const w = wins.get(id);
      if (w?.box.classList.contains('on') && !w.box.classList.contains('min')) hide(id);
      else open(id);
    };
  });
  el.querySelectorAll<HTMLElement>('[data-work]').forEach(
    (b) => (b.onclick = () => open('finder', b.dataset.work)),
  );
  const menu = $('.m-menu');
  const setMenu = (on: boolean) => {
    menu.hidden = !on;
    $('.m-logo').setAttribute('aria-expanded', String(on));
  };
  $('.m-logo').onclick = () => setMenu(menu.hidden);
  menu.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    setMenu(false);
    if (b.dataset.go) open(b.dataset.go);
    else if ('tidy' in b.dataset) [...wins.keys()].forEach(shut);
    else quit();
  };
  $('.m-quit').onclick = quit;

  const spot = $('.m-spot');
  const find = $<HTMLInputElement>('.m-spot input');
  const plain = (s: string) =>
    s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/\p{M}/gu, '');
  const THINGS: [string, string, () => void][] = [
    ...APPS.map((a): [string, string, () => void] => [a.name, 'Ứng dụng', () => open(a.id)]),
    ...WORKS.map((p): [string, string, () => void] => [
      p.title.vi,
      'Dự án',
      () => open('finder', p.id),
    ]),
    ...NOTES.map(([id, t]): [string, string, () => void] => [
      t,
      'Ghi chú',
      () => open('notes', id),
    ]),
  ];
  const hits = () => {
    const q = plain(find.value.trim());
    const list = THINGS.filter(([t]) => plain(t).includes(q)).slice(0, 6);
    $('.m-hits').innerHTML = list.length ? '' : '<p>Không tìm thấy. Thử "dự án" hoặc "ảnh".</p>';
    for (const [t, kind, run] of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<b>${esc(t)}</b><span>${kind}</span>`;
      b.onclick = () => {
        setSpot(false);
        run();
      };
      $('.m-hits').append(b);
    }
  };
  const setSpot = (on: boolean) => {
    spot.hidden = !on;
    if (!on) return;
    setMenu(false);
    find.value = '';
    hits();
    find.focus();
  };
  $('.m-find').onclick = () => setSpot(spot.hidden);
  find.oninput = hits;
  const down = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    if (!t.closest('.m-menu, .m-logo')) setMenu(false);
    if (!t.closest('.m-spot, .m-find')) setSpot(false);
  };
  const key = (e: KeyboardEvent) => {
    if (e.code === 'KeyK' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setSpot(spot.hidden);
    } else if (e.key === 'Escape' && !(menu.hidden && spot.hidden)) {
      e.preventDefault();
      const back = spot.hidden ? $('.m-logo') : $('.m-find');
      setMenu(false);
      setSpot(false);
      back.focus();
    } else if (!spot.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const all = [find, ...el.querySelectorAll<HTMLElement>('.m-hits button')];
      const i = all.indexOf(document.activeElement as HTMLInputElement);
      e.preventDefault();
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]!.focus();
    } else if (e.key === 'Enter' && e.target === find) {
      e.preventDefault();
      el.querySelector<HTMLElement>('.m-hits button')?.click();
    }
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('keydown', key);

  const tick = () => {
    const d = new Date();
    const day = d.toLocaleDateString('vi-VN', {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
    });
    const hour = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    $('time').innerHTML = `<span>${day}</span> ${hour}`;
  };
  tick();
  const timer = setInterval(tick, 5000);
  front();
  open('finder');
  finish('');
  return () => {
    clearInterval(timer);
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('keydown', key);
    wins.forEach((w) => w.clean?.());
  };
};
