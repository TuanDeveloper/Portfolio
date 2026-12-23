/** Script chung: đổi sáng/tối, menu điện thoại, đoạn văn sáng dần, video tự chạy khi thấy. */
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');

const syncBar = () => {
  const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg);
  dispatchEvent(new Event('site:colors'));
};

const themeBtn = document.getElementById('theme-btn');
const markTheme = () =>
  themeBtn?.setAttribute('aria-pressed', String(root.dataset.theme === 'light'));
themeBtn?.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('tt-theme', root.dataset.theme);
  markTheme();
  syncBar();
});
markTheme();

const menuBtn = document.getElementById('menu-btn');
const menu = document.getElementById('menu');
const setMenu = (open: boolean) => {
  if (menu) menu.hidden = !open;
  menuBtn?.setAttribute('aria-expanded', String(open));
};
menuBtn?.addEventListener('click', () => setMenu(!!menu?.hidden));
menu?.addEventListener('click', (e) => (e.target as Element).closest('a') && setMenu(false));
addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

const lit = document.querySelector<HTMLElement>('.lit');
if (lit && !reduced) {
  const words = Array.from(lit.querySelectorAll('span'));
  let queued = false;
  const paint = () => {
    queued = false;
    const r = lit.getBoundingClientRect();
    const k = (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3);
    words.forEach((w, i) => {
      const on = Math.min(1, Math.max(0, k * words.length - i));
      w.style.setProperty('--on', on.toFixed(2));
    });
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(paint);
    queued = true;
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  paint();
}

if (!reduced) {
  const io = new IntersectionObserver((items) =>
    items.forEach(({ target, isIntersecting }) => {
      const v = target as HTMLVideoElement;
      if (isIntersecting) v.play().catch(() => {});
      else v.pause();
    }),
  );
  document.querySelectorAll('video[data-auto]').forEach((v) => io.observe(v));
}

// viền thẻ sáng theo con trỏ
document.addEventListener(
  'pointermove',
  (e) => {
    const card = (e.target as Element | null)?.closest?.<HTMLElement>('.card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  },
  { passive: true },
);

// hiện dần khi cuộn tới; chỉ ẩn phần còn nằm dưới màn hình
if (!reduced) {
  const io = new IntersectionObserver(
    (items) =>
      items.forEach((it) => {
        if (!it.isIntersecting) return;
        it.target.classList.remove('wait');
        io.unobserve(it.target);
      }),
    { rootMargin: '0px 0px -6% 0px' },
  );
  document
    .querySelectorAll('main h2:not(.card h2), main .card:not(.panel .card), main figure')
    .forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('wait');
      io.observe(el);
    });
}

export {};
