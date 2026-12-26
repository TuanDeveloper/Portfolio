/** Nội dung dùng chung cho các bảng và máy tính: dự án, dịch vụ, liên hệ. */
import { CONTACTS } from '@/config/site';
import { SERVICES } from '@/data/home';
import { PROJECTS } from '@/data/projects';
import { GLYPHS, icon } from './icons';

type Clean = (() => void) | void;
/** `pick`: mục chọn sẵn, ví dụ dịch vụ khách vừa bấm. */
export type Activity = (el: HTMLElement, finish: (line: string) => void, pick?: number) => Clean;

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const $ = <T extends HTMLElement = HTMLElement>(el: HTMLElement, q: string) =>
  el.querySelector<T>(q)!;
/** Nhóm nút chọn một. */
const picks = (name: string, list: readonly string[]) =>
  `<div class="picks" role="group" aria-label="${name}">${list
    .map((t, i) => `<button type="button" data-pick="${i}" aria-pressed="${!i}">${esc(t)}</button>`)
    .join('')}</div>`;
const press = (el: HTMLElement, n: number) =>
  el
    .querySelectorAll<HTMLElement>('[data-pick]')
    .forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));

export const project =
  (id: string): Activity =>
  (el, finish) => {
    const p = PROJECTS.find((x) => x.id === id)!;
    el.innerHTML = `<p class="kind">${esc(p.kind.vi)}. ${esc(p.role.vi)}</p><p class="lead">${esc(p.summary.vi)}</p>
      <ul class="ticks">${p.done.vi.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <ul class="tags">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="row">${p.url ? `<a class="alt" href="${esc(p.url)}" target="_blank" rel="noopener">Mở website</a>` : ''}<a class="act" href="/du-an/${p.slug.vi}">Xem chi tiết dự án</a></div>`;
    finish('');
  };

export const linkList = () =>
  `<ul class="links">${CONTACTS.filter((c) => c.href)
    .map(
      (c) =>
        `<li><a href="${esc(c.href)}" ${c.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}><b>${esc(c.label)}</b><span>${esc(c.value)}</span></a></li>`,
    )
    .join('')}</ul>`;

const NEEDS = [...SERVICES.map((s) => s.vi[0]), 'Học lập trình'];
export const contact: Activity = (el, finish, pick) => {
  const mail = CONTACTS.find((c) => c.href.startsWith('mailto:'));
  let need = pick ?? 0;
  const form = mail
    ? `<h3 class="shelf">Kể việc bạn cần</h3><form class="maker"><p class="q-label">Bạn đang cần</p>${picks('Bạn đang cần', NEEDS)}
      <label for="ct">Kể ngắn về việc đó</label>
      <textarea id="ct" rows="3" maxlength="600" placeholder="Tôi đang cần"></textarea>
      <div class="row"><button class="act">Mở email đã soạn sẵn</button></div></form>`
    : '';
  // khách đã chọn dịch vụ thì đưa mẫu lên trước, còn lại thì các kênh liên hệ lên trước
  el.innerHTML =
    pick === undefined
      ? linkList() + form
      : `${form}<h3 class="shelf">Hoặc nhắn thẳng</h3>${linkList()}`;
  press(el, need);
  el.querySelectorAll<HTMLElement>('[data-pick]').forEach(
    (b, i) => (b.onclick = () => press(el, (need = i))),
  );
  if (mail)
    $<HTMLFormElement>(el, 'form').onsubmit = (e) => {
      e.preventDefault();
      const text = $<HTMLTextAreaElement>(el, '#ct').value.trim();
      const body = `Chào Tuấn,\n\nTôi đang cần: ${NEEDS[need]}.\n${text}\n`;
      location.href = `${mail.href}?subject=${encodeURIComponent(`${NEEDS[need]}: liên hệ từ tuanmentor.com`)}&body=${encodeURIComponent(body)}`;
    };
  finish('');
};

/** Sáu dịch vụ; bấm một dịch vụ thì mở mẫu liên hệ đã chọn sẵn dịch vụ đó. */
export const services: Activity = (el, finish, pick) => {
  const form = (n: number) => {
    const s = SERVICES[n]!;
    el.innerHTML = `<div class="svc-one"><i>${icon(GLYPHS[s.icon])}</i><div><h3>${esc(s.vi[0])}</h3><p>${esc(s.vi[1])}</p></div></div><div></div>
      <div class="row"><button type="button" class="alt">Xem dịch vụ khác</button></div>`;
    contact(el.children[1] as HTMLElement, finish, n);
    $(el, ':scope > .row button').onclick = () => {
      list();
      $(el, '.svc button').focus();
    };
    el.closest('dialog')?.scrollTo(0, 0);
  };
  const list = () => {
    el.innerHTML = `<ul class="svc">${SERVICES.map(
      (s) =>
        `<li><button type="button"><i>${icon(GLYPHS[s.icon])}</i><b>${esc(s.vi[0])}</b><span>${esc(s.vi[1])}</span></button></li>`,
    ).join('')}</ul>`;
    el.querySelectorAll<HTMLElement>('.svc button').forEach((b, i) => (b.onclick = () => form(i)));
  };
  if (pick === undefined) list();
  else form(pick);
  finish('');
};
