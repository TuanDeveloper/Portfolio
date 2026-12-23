/**
 * Hiệu ứng của Arka: thanh tiến độ cuộn, con trỏ tùy biến, gợn sóng khi bấm, ánh phản chiếu, nút hút và thẻ nghiêng,
 * lên đầu trang, chữ tự gõ, menu theo mục đang xem, parallax. Tắt khi người dùng bật "giảm chuyển động".
 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $$ = <T extends Element = HTMLElement>(s: string) =>
  Array.from(document.querySelectorAll<T>(s));
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---------- cuộn: tiến độ, nút lên đầu, parallax, các bước, khung trình chỉnh sửa ----------
const bar = document.getElementById('scroll-progress');
const toTop = document.getElementById('to-top');
toTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
const parallax = $$('[data-parallax]');
const stand = $$('[data-scroll-stand]');

let ticking = false;
function onScroll() {
  ticking = false;
  const h = document.documentElement.scrollHeight - innerHeight;
  bar?.style.setProperty('--p', String(h > 0 ? scrollY / h : 0));
  toTop?.classList.toggle('show', scrollY > innerHeight * 1.2);
  if (reduced) return;
  for (const el of parallax) {
    const k = Number(el.dataset.parallax || 0.15);
    const r = el.parentElement!.getBoundingClientRect();
    el.style.transform = `translate3d(0, ${(r.top + r.height / 2 - innerHeight / 2) * -k}px, 0)`;
  }
  for (const el of stand) {
    const r = el.getBoundingClientRect();
    const k = clamp((innerHeight - r.top) / (innerHeight * 0.9));
    el.style.transform = `rotateX(${(1 - k) * 22}deg) scale(${0.92 + k * 0.08})`;
  }
}
addEventListener(
  'scroll',
  () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  },
  { passive: true },
);
addEventListener('resize', onScroll);
onScroll();

// ---------- menu sáng theo mục đang xem ----------
const spyLinks = $$<HTMLAnchorElement>('[data-spy]');
const spyTargets = spyLinks
  .map((a) => document.getElementById(a.hash.slice(1)))
  .filter((x): x is HTMLElement => !!x);
if (spyTargets.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        spyLinks.forEach((a) =>
          a.setAttribute('aria-current', String(a.hash === '#' + e.target.id)),
        );
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  spyTargets.forEach((t) => io.observe(t));
}

// ---------- con trỏ tùy biến ----------
const ring = document.getElementById('cursor-ring');
if (ring && fine && !reduced) {
  ring.classList.remove('hidden');
  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let rx = x;
  let ry = y;
  addEventListener(
    'pointermove',
    (e) => {
      x = e.clientX;
      y = e.clientY;
      ring.style.opacity = '1';
      const t = e.target as Element | null;
      ring.classList.toggle(
        'is-hover',
        !!t?.closest?.('a, button, summary, [data-open-video], video'),
      );
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => (ring.style.opacity = '0'));
  const follow = () => {
    rx += (x - rx) * 0.2;
    ry += (y - ry) * 0.2;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(follow);
  };
  follow();
}

// ---------- gợn sóng khi bấm nút ----------
if (!reduced)
  document.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>('.block-btn, .go');
    if (!b) return;
    const r = b.getBoundingClientRect();
    const d = Math.max(r.width, r.height);
    const s = document.createElement('span');
    s.className = 'ripple';
    Object.assign(s.style, {
      width: `${d}px`,
      height: `${d}px`,
      left: `${e.clientX - r.left - d / 2}px`,
      top: `${e.clientY - r.top - d / 2}px`,
    });
    b.appendChild(s);
    setTimeout(() => s.remove(), 750);
  });

// ---------- ánh phản chiếu trên thẻ nghiêng ----------
if (fine && !reduced)
  $$('[data-tilt], [data-glare]').forEach((el) => {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const g = document.createElement('span');
    g.className = 'glare';
    el.appendChild(g);
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      g.style.setProperty('--gx', `${((e.clientX - r.left) / r.width) * 100}%`);
      g.style.setProperty('--gy', `${((e.clientY - r.top) / r.height) * 100}%`);
    });
  });

// ---------- chữ tự gõ: gõ từng ký tự, dừng, lùi lại, sang cụm tiếp theo ----------
$$('.typer').forEach((el) => {
  const out = el.querySelector('span');
  const words = (JSON.parse(el.dataset.words ?? '[]') as string[]).map((w) =>
    Array.from(w.normalize('NFC')),
  );
  if (!out || !words.length || reduced) return;
  const facts = $$('.fact'); // cùng thứ tự với các cụm chữ
  let w = 0;
  let n = 0;
  let back = false;
  const tick = () => {
    const word = words[w]!;
    n += back ? -1 : 1;
    out.textContent = word.slice(0, n).join('');
    facts.forEach((f, i) => {
      f.classList.toggle('on', i === w && n > 0);
      f.style.setProperty('--p', i === w ? String(n / word.length) : '0');
    });
    let wait = back ? 40 : 75 + Math.random() * 70;
    const full = !back && n === word.length;
    if (full) {
      back = true;
      wait = 1900;
    } else if (back && n === 0) {
      back = false;
      w = (w + 1) % words.length;
      wait = 350;
    }
    el.classList.toggle('typing', !full && n > 0);
    setTimeout(tick, wait);
  };
  out.textContent = '';
  setTimeout(tick, 500);
});

// ---------- header đặc nền khi cuộn, quầng sáng theo chuột ----------
const header = document.getElementById('site-header');
const solid = () => header?.classList.toggle('is-scrolled', scrollY > 24);
addEventListener('scroll', solid, { passive: true });
solid();
const glow = document.getElementById('cursor-glow');
if (glow && fine && !reduced)
  addEventListener(
    'pointermove',
    (e) => {
      glow.style.opacity = '1';
      glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    },
    { passive: true },
  );

// ---------- nút hút theo con trỏ, thẻ nghiêng 3D ----------
if (fine && !reduced) {
  const at = (el: HTMLElement, e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r] as const;
  };
  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const [x, y] = at(el, e);
      el.style.transform = `translate(${x * 0.22}px, ${y * 0.3}px)`;
    });
    el.addEventListener('pointerleave', () => (el.style.transform = ''));
  });
  $$('[data-tilt]').forEach((el) => {
    const max = Number(el.dataset.tilt || 8);
    el.addEventListener('pointermove', (e) => {
      const [x, y, r] = at(el, e);
      el.style.transform = `perspective(1200px) rotateX(${(-y / r.height) * max}deg) rotateY(${(x / r.width) * max}deg)`;
    });
    el.addEventListener('pointerleave', () => (el.style.transform = ''));
  });
}

export {};
