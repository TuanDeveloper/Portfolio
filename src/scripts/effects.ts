/** Thanh tiến độ cuộn, nút lên đầu trang, menu theo mục đang xem, gợn sóng khi bấm. */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = <T extends Element = HTMLElement>(s: string) =>
  Array.from(document.querySelectorAll<T>(s));

// ---------- cuộn: tiến độ, nút lên đầu ----------
const bar = document.getElementById('scroll-progress');
const toTop = document.getElementById('to-top');
toTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));

let ticking = false;
function onScroll() {
  ticking = false;
  const h = document.documentElement.scrollHeight - innerHeight;
  bar?.style.setProperty('--p', String(h > 0 ? scrollY / h : 0));
  toTop?.classList.toggle('show', scrollY > innerHeight * 1.2);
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

// ---------- header đặc nền khi cuộn ----------
const header = document.getElementById('site-header');
const solid = () => header?.classList.toggle('is-scrolled', scrollY > 24);
addEventListener('scroll', solid, { passive: true });
solid();
export {};
