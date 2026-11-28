// 點圖紙開燈箱；再點一次放大到原尺寸，可捲動看細節
const lb = document.querySelector('.lightbox');
const lbScroll = lb.querySelector('.lb-scroll');
const lbImg = lb.querySelector('img');
document.querySelectorAll('.sheet img').forEach(img => {
  img.addEventListener('click', () => {
    lbImg.src = img.src; lbImg.alt = img.alt;
    lbScroll.classList.remove('zoom'); lb.hidden = false;
    document.body.style.overflow = 'hidden';
  });
});
lbImg.addEventListener('click', ev => {
  ev.stopPropagation();
  lbScroll.classList.toggle('zoom');
});
function close() { lb.hidden = true; document.body.style.overflow = ''; }
lbScroll.addEventListener('click', close);
lb.querySelector('.lb-close').addEventListener('click', close);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !lb.hidden) close(); });
