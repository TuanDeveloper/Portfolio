/**
 * Card đồ họa phải dựng từng kiểu chuyển màu ở lần gặp đầu tiên, mất 0,1 đến 0,3 giây mỗi kiểu.
 * Vẽ trước mỗi kiểu một ô 6px giấu sau ảnh đầu trang ngay khi trang tải xong, để lúc cuộn không khựng.
 */
const paint = () => {
  const row = document.createElement('div');
  row.setAttribute('aria-hidden', 'true');
  row.style.cssText =
    'position:absolute;inset:4px 0 auto;z-index:-1;display:flex;flex-wrap:wrap;pointer-events:none';
  const seen = new Set<string>();
  for (const el of document.querySelectorAll('body *'))
    for (const part of [null, '::before', '::after']) {
      const s = getComputedStyle(el, part);
      if (!s.backgroundImage.includes('gradient') || (part && s.content === 'none')) continue;
      const key = s.backgroundImage + s.borderRadius + s.backgroundClip + s.maskImage;
      if (seen.has(key)) continue;
      seen.add(key);
      const dot = document.createElement('i');
      dot.style.cssText = 'width:6px;height:6px;font-size:6px;line-height:1;color:transparent';
      dot.style.background = s.background;
      dot.style.borderRadius = s.borderRadius;
      dot.style.mask = s.mask;
      if (s.backgroundClip === 'text') dot.textContent = 'o';
      row.append(dot);
    }
  document.body.append(row);
  setTimeout(() => row.remove(), 1500);
};
const soon = () => setTimeout(paint, 200);
if (document.readyState === 'complete') soon();
else addEventListener('load', soon, { once: true });

export {};
