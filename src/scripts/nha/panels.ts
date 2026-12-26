/** Bảng chi tiết mở ra từ từng góc phòng. */
import { ABOUT, LIFE, PHOTOS, SKILLS, STORY, WINS } from '@/data/home';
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

export const PANELS: Record<Station['id'], { title: string; run: Activity }> = {
  bio: { title: 'Tiểu sử', run: bio },
  services: { title: 'Tuấn nhận làm', run: services },
  desk: { title: 'Máy tính của Tuấn', run: mac },
  contact: { title: 'Liên hệ', run: contact },
  skills: { title: 'Công nghệ và thành tựu', run: skills },
};
