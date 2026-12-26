/**
 * Chuyển động của từng khu vực, phần hình nằm ở styles/motion.css.
 * Khu vực có data-mo: chưa tới thì mang lớp "pre", tới nơi đổi thành "in"; "live" chỉ có khi đang
 * nằm trên màn hình, để hiệu ứng lặp nghỉ khi không ai xem. Máy tắt hiệu ứng thì không chạy gì.
 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const areas = document.querySelectorAll<HTMLElement>('[data-mo]');

/** Số đếm lên từ 0, giữ nguyên dấu chấm hoặc phẩy và dấu cộng. */
function count(el: HTMLElement) {
  const text = (el.dataset.full ??= el.textContent!);
  const end = Number(text.replace(/\D/g, ''));
  const sep = /[.,]/.exec(text)?.[0] ?? '';
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / 1500);
    const n = Math.round(end * (1 - (1 - k) ** 4));
    el.textContent = k < 1 ? String(n).replace(/\B(?=(\d{3})+$)/g, sep) + '+' : text;
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

if (!reduced) {
  const enter = new IntersectionObserver(
    (list) =>
      list.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        if (!target.classList.replace('pre', 'in')) return;
        target.querySelectorAll<HTMLElement>('.facts dd').forEach(count);
        target.dispatchEvent(new Event('enter'));
      }),
    { rootMargin: '0px 0px -32% 0px' },
  );
  const live = new IntersectionObserver((list) =>
    list.forEach(({ target, isIntersecting }) => {
      target.classList.toggle('live', isIntersecting);
      // ra khỏi màn hình thì về trạng thái chờ, lần sau cuộn tới lại chạy
      if (!isIntersecting) {
        target.classList.remove('in');
        target.classList.add('pre');
      }
    }),
  );
  areas.forEach((a) => {
    if (a.getBoundingClientRect().top >= innerHeight * 0.68) a.classList.add('pre');
    live.observe(a);
    enter.observe(a);
  });

  // tường ảnh: đèn rọi theo chuột
  const wall = document.querySelector<HTMLElement>('.scene-me');
  wall?.addEventListener('pointermove', (e) => {
    const r = wall.getBoundingClientRect();
    wall.style.setProperty('--lx', `${e.clientX - r.left}px`);
    wall.style.setProperty('--ly', `${e.clientY - r.top}px`);
  });

  // Bíp ngoái theo chuột
  const bip = document.querySelector<HTMLElement>('.faq img');
  if (bip)
    addEventListener(
      'pointermove',
      (e) => {
        if (!bip.closest('.live')) return;
        const r = bip.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / innerWidth;
        const dy = (e.clientY - r.top - r.height / 2) / innerHeight;
        bip.style.transform = `perspective(40rem) rotateY(${dx * 38}deg) rotateX(${-dy * 26}deg)`;
      },
      { passive: true },
    );
}

// Bíp trả lời, chữ hiện ra từng chữ; phần chưa gõ vẫn giữ chỗ để khung không giật
const bubble = document.querySelector<HTMLElement>('.bubble');
if (bubble) {
  const [shown, rest] = bubble.querySelectorAll('span');
  const status = document.querySelector('.faq [role="status"]')!;
  const asks = document.querySelectorAll<HTMLElement>('.faq button');
  let timer = 0;
  const say = (text: string) => {
    clearInterval(timer);
    let i = reduced ? text.length : 0;
    const put = () => {
      shown!.textContent = text.slice(0, i);
      rest!.textContent = text.slice(i);
      if (i++ >= text.length) clearInterval(timer);
    };
    put();
    if (!reduced) timer = window.setInterval(put, 24);
  };
  asks.forEach((b) =>
    b.addEventListener('click', () => {
      asks.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      status.textContent = b.dataset.a!;
      say(b.dataset.a!);
    }),
  );
  bubble.closest('.faq')!.addEventListener('enter', () => say(asks[0]!.dataset.a!));
}

export {};
