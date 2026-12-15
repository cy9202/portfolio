// 在首頁面板（iframe）裡打開時：藏掉頁首頁尾；回首頁、About 等連結改在整個視窗開
if (window.self !== window.top) {
  document.documentElement.classList.add('embed');
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]');
    if (a && !/\/projects\//.test(a.href) && !a.href.startsWith('mailto:')) a.target = '_top';
  });
}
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
// 首頁網狀圖：滑到專案→放大、顯示名稱、相連技能留著、其他慢慢淡掉
const net = document.querySelector('.net');
if (net) {
  const all = net.querySelectorAll('.link, .root, .skill, .proj');
  const clear = () => { net.classList.remove('focus'); all.forEach(n => n.classList.remove('on', 'hot')); };
  const light = (sel) => { net.classList.add('focus'); net.querySelectorAll(sel).forEach(n => n.classList.add('on')); };
  net.querySelectorAll('.proj').forEach(a => {
    const p = a.dataset.p;
    const on = () => {
      clear();
      const skills = [...net.querySelectorAll(`.link[data-p="${p}"]`)].map(l => l.dataset.s);
      light(`.link[data-p="${p}"], .root[data-p="${p}"]`);
      skills.forEach(s => light(`.skill[data-s="${s}"]`));
      a.classList.add('on', 'hot');
    };
    a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
    a.addEventListener('mouseleave', clear); a.addEventListener('blur', clear);
  });
  net.querySelectorAll('.skill').forEach(g => {
    g.addEventListener('mouseenter', () => {
      clear();
      light(`.link[data-s="${g.dataset.s}"]`); light(`.slabel[data-s="${g.dataset.s}"]`); g.classList.add('on', 'hot');
      g.dataset.p.split(' ').forEach(p => light(`.proj[data-p="${p}"]`));
    });
    g.addEventListener('mouseleave', clear);
  });
}
