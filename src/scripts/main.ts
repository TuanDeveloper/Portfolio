/** Script chung: menu điện thoại, video tự chạy khi thấy. */
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');

const menuBtn = document.getElementById('menu-btn');
const menu = document.getElementById('menu');
const setMenu = (open: boolean) => {
  if (menu) menu.hidden = !open;
  menuBtn?.setAttribute('aria-expanded', String(open));
};
menuBtn?.addEventListener('click', () => setMenu(!!menu?.hidden));
menu?.addEventListener('click', (e) => (e.target as Element).closest('a') && setMenu(false));
addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

// danh sách Web liên kết: chọn xong, bấm ra ngoài, chuyển sang chỗ khác hoặc bấm Esc thì đóng
const drop = document.querySelector<HTMLDetailsElement>('[data-drop]');
if (drop) {
  const inside = (t: EventTarget | null) => t instanceof Node && drop.contains(t);
  addEventListener('click', (e) => {
    if (!inside(e.target) || (e.target as Element).closest('a')) drop.open = false;
  });
  drop.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !inside(e.relatedTarget)) drop.open = false;
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !drop.open) return;
    drop.open = false;
    drop.querySelector('summary')?.focus();
  });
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
    const card = (e.target as Element | null)?.closest?.<HTMLElement>('.card, .panel');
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
    .querySelectorAll('main h2:not(.card h2, [data-mo] h2), main .card:not([data-mo] .card)')
    .forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('wait');
      io.observe(el);
    });
}

export {};
