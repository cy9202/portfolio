// 首頁漂浮圓環（ring_hero.py 產生骨架與資料）
// 作品圖散成網格、AI 工具在相連案子之間、線＝案子用了哪些 AI；Network / Tree 切換，輕微漂浮，滑鼠推開圖片
(() => {
  const root = document.querySelector('.ring-hero');
  if (!root) return;
  const D = JSON.parse(document.getElementById('ring-data').textContent);
  const stage = root.querySelector('.ring-stage');
  const wrap = root.querySelector('.ring-items');
  const svg = root.querySelector('.ring-lines');
  const cap = root.querySelector('.ring-cap');
  const count = root.querySelector('.ring-count');
  const info = root.querySelector('.ring-info');
  let infoAt = null, infoSide = -1;   // 資訊卡跟著哪張圖、放哪一邊
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const RAD = Math.PI / 180;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3);

  // ── 圖片卡（每案 3 張：封面＋兩張頁）
  const cards = [];
  D.projects.forEach((p, pi) => p.imgs.forEach(([src, ar], k) => {
    const a = document.createElement('a');
    a.className = 'rc' + (k === 0 ? ' main' : '');
    a.href = p.href;
    a.setAttribute('aria-label', `${p.title}, ${p.term}`);
    if (k) a.tabIndex = -1;
    a.innerHTML = `<img src="${src}" alt="" decoding="async">` + (k === 0 ? `<span class="rc-t">${esc(p.title)}<small>${esc(p.term)}</small></span>` : '');
    wrap.appendChild(a);
    cards.push({ el: a, p: pi, k, ar, px: 0, py: 0 });
  }));
  const N = cards.length;
  cards.forEach((c, i) => { c.theta = -Math.PI / 2 + i / N * Math.PI * 2; });
  const mainOf = D.projects.map((_, pi) => cards.find(c => c.p === pi && c.k === 0));

  // ── AI 工具（內圈）
  const slugIdx = Object.fromEntries(D.projects.map((p, i) => [p.slug, i]));
  const tools = D.tools.map((t, ti) => {
    const el = document.createElement('div');
    el.className = 'rt';
    el.innerHTML = `<i style="background:${t.color}"></i><span>${esc(t.name)}</span>`;
    wrap.appendChild(el);
    const ps = Object.keys(t.links).filter(s => s in slugIdx).map(s => slugIdx[s]);
    return { ...t, el, ti, ps };
  });
  // 內圈角度：排在相連案子的平均角度附近，少交叉
  const meanAng = t => {
    let x = 0, y = 0;
    t.ps.forEach(pi => { const c = mainOf[pi]; x += Math.cos(c.theta + 0.3); y += Math.sin(c.theta + 0.3); });
    return Math.atan2(y, x);
  };
  const byAng = [...tools].sort((a, b) => meanAng(a) - meanAng(b));
  let off = 0, ox = 0, oy = 0;
  byAng.forEach((t, j) => { const d = meanAng(t) - j / tools.length * Math.PI * 2; ox += Math.cos(d); oy += Math.sin(d); });
  off = Math.atan2(oy, ox);
  byAng.forEach((t, j) => { t.theta = off + j / tools.length * Math.PI * 2; });

  // ── 線
  const links = [];
  tools.forEach(t => Object.entries(t.links).forEach(([slug, used]) => {
    if (!(slug in slugIdx)) return;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', used ? '' : 'dash');
    path.style.stroke = t.color;
    svg.appendChild(path);
    links.push({ t, p: slugIdx[slug], path });
  }));

  // ── 樹狀圖座標（虛擬 1440×900，與 tree_net.py 同一套）
  const TW = 1440, TH = 900, n = D.projects.length, step = (TW - 300) / (n - 1);
  const treeCard = {}, treeTool = {};
  D.projects.forEach((p, pi) => {
    const x = 150 + pi * step, y = pi % 2 ? 250 : 520;
    const ar = p.imgs[0][1], s = Math.min(170 / ar, 116);
    const iw = s * ar, ih = s;
    const ix = x - 128 + (170 - iw) / 2;
    treeCard[pi + ':0'] = { x: ix + iw / 2, y: y + 116 - ih / 2, w: iw, h: ih, top: y + 116 - ih, ix, iw };
    [1, 2].forEach(k => { treeCard[pi + ':' + k] = { x: x + 56 + 36, y: y + (k - 1) * 59 + 25.5, w: 72, h: 51 }; });
  });
  const tx = t => t.ps.reduce((s, pi) => s + treeCard[pi + ':0'].x, 0) / t.ps.length;
  [...tools].sort((a, b) => tx(a) - tx(b)).forEach((t, j) => { treeTool[t.ti] = { x: 90 + j * (TW - 180) / (tools.length - 1), y: 70 }; });

  // ── 各模式參數：ax＝環面往後倒、az＝畫面內旋轉、r＝半徑（短邊比例）、P＝透視距離
  const MODES = {
    flat: { ax: 0, az: 0, r: .40, P: 1e6, cy: .50, tool: .46 },
    tilt: { ax: 62, az: -22, r: .50, P: 1500, cy: .50, tool: .46 },
    ring: { ax: 76, az: 0, r: .66, P: 1000, cy: .54, tool: .40 },
  };
  let W = 0, H = 0, M = 0;
  const measure = () => { W = stage.clientWidth; H = stage.clientHeight; M = Math.min(W, H); };
  measure();
  addEventListener('resize', () => { measure(); LAY = null; });

  function pose(mode) {
    const cs = {}, ts = {};
    if (mode === 'tree') {
      const k = Math.min(W / TW, (H - 70) / TH) * .96, x0 = (W - TW * k) / 2, y0 = 60 + (H - 70 - TH * k) / 2;
      cards.forEach(c => { const q = treeCard[c.p + ':' + c.k]; cs[c.p + ':' + c.k] = { x: x0 + q.x * k, y: y0 + q.y * k, w: q.w * k, h: q.h * k, z: 0 }; });
      tools.forEach(t => { const q = treeTool[t.ti]; ts[t.ti] = { x: x0 + q.x * k, y: y0 + q.y * k, z: 0 }; });
      return { cs, ts, tree: 1, k, x0, y0 };
    }
    if (!LAY) LAY = scatter();
    const fl = reduce ? 0 : 1;
    cards.forEach(c => {
      const q = LAY.cs[c.p + ':' + c.k];
      cs[c.p + ':' + c.k] = { x: q.x + fl * 4 * Math.sin(drift * 1.3 + q.ph), y: q.y + fl * 3 * Math.cos(drift * 1.1 + q.ph * 1.7), w: q.w, h: q.h, z: 0 };
    });
    tools.forEach(t => { const q = LAY.ts[t.ti]; ts[t.ti] = { x: q.x + fl * 3 * Math.sin(drift + q.ph), y: q.y + fl * 3 * Math.cos(drift * 1.2 + q.ph), z: 0 }; });
    return { cs, ts, tree: 0 };
  }

  // ── 分散網格：案子落在錯開的格點上，小圖掛在封面旁，AI 工具被拉到相連案子之間；彼此推開不重疊
  let LAY = null;
  function scatter() {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const S = Math.max(.55, Math.min(1.25, Math.min(W / 1440, H / 800) * 1.05));
    const cols = W > H * 1.1 ? 4 : 2, rows = Math.ceil(D.projects.length / cols);
    const top = 96, bot = W > 700 ? 110 : 80, side = Math.max(30, W * .05);
    const gw = (W - 2 * side) / cols, gh = (H - top - bot) / rows;
    const B = [];   // 方框：x,y 中心、w,h、種類
    const covers = D.projects.map((p, pi) => {
      const r = Math.floor(pi / cols), c = pi % cols;
      const ax = side + gw * (c + .5) + (r % 2 ? gw * .22 : -gw * .12) + (rnd() - .5) * gw * .2;
      const ay = top + gh * (r + .5) + (rnd() - .5) * gh * .25;
      const ar = Math.min(p.imgs[0][1], 2.6), base = 120 * S;
      const n = { kind: 'c', p: pi, k: 0, ax, ay, x: ax, y: ay, w: base * Math.sqrt(ar), h: base / Math.sqrt(ar) };
      B.push(n); return n;
    });
    cards.filter(c => c.k > 0).forEach(c => {
      const cv = covers[c.p], a = rnd() * Math.PI * 2, ar = Math.min(c.ar, 2), base = 66 * S;
      const n = { kind: 't', p: c.p, k: c.k, x: cv.x + Math.cos(a) * cv.w * .8, y: cv.y + Math.sin(a) * cv.h * 1.2, w: base * Math.sqrt(ar), h: base / Math.sqrt(ar) };
      B.push(n);
    });
    tools.forEach(t => {
      let x = 0, y = 0; t.ps.forEach(pi => { x += covers[pi].x; y += covers[pi].y; });
      const lw = t.name.length * 6.2 * Math.min(1, S + .15) + 16;
      B.push({ kind: 'a', ti: t.ti, x: x / t.ps.length + (rnd() - .5) * 60, y: y / t.ps.length + (rnd() - .5) * 60, w: lw, h: 22, off: lw / 2 - 6 });
    });
    const pad = 14 * S;
    for (let it = 0; it < 420; it++) {
      const cool = 1 - it / 480;
      // 彈簧
      B.forEach(n => {
        if (n.kind === 'c') { n.x += (n.ax - n.x) * .06; n.y += (n.ay - n.y) * .06; }
        if (n.kind === 't') {
          const cv = covers[n.p], dx = n.x - cv.x, dy = n.y - cv.y, d = Math.hypot(dx, dy) || 1;
          const L = (Math.hypot(cv.w, cv.h) + Math.hypot(n.w, n.h)) / 2 + 4 * S, f = (d - L) / d * .3;
          n.x -= dx * f; n.y -= dy * f;
        }
        if (n.kind === 'a') {
          tools[n.ti].ps.forEach(pi => {
            const cv = covers[pi], dx = n.x - cv.x, dy = n.y - cv.y, d = Math.hypot(dx, dy) || 1;
            const L = Math.hypot(cv.w, cv.h) / 2 + 70 * S, f = (d - L) / d * .02;
            n.x -= dx * f; n.y -= dy * f;
          });
        }
      });
      // 推開（工具的方框在點右邊）
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j];
        const acx = a.x + (a.off || 0), bcx = b.x + (b.off || 0);
        const ox = (a.w + b.w) / 2 + pad - Math.abs(acx - bcx), oy = (a.h + b.h) / 2 + pad - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          const wa = a.kind === 'c' ? .25 : 1, wb = b.kind === 'c' ? .25 : 1, sm = (wa + wb) * 1.0;
          if (ox * (H / W) < oy) { const sx = Math.sign(acx - bcx) || 1, m = ox * .5 * cool; a.x += sx * m * wa / sm * 2; b.x -= sx * m * wb / sm * 2; }
          else { const sy = Math.sign(a.y - b.y) || 1, m = oy * .5 * cool; a.y += sy * m * wa / sm * 2; b.y -= sy * m * wb / sm * 2; }
        }
      }
      // 邊界
      B.forEach(n => {
        const cx = n.x + (n.off || 0);
        const nx = Math.min(W - side * .5 - n.w / 2, Math.max(side * .5 + n.w / 2, cx));
        n.x += nx - cx;
        n.y = Math.min(H - bot + 30 - n.h / 2, Math.max(top - 10 + n.h / 2, n.y));
      });
    }
    const cs = {}, ts = {};
    B.forEach(n => {
      if (n.kind === 'a') ts[n.ti] = { x: n.x, y: n.y, ph: rnd() * 6.28 };
      else cs[n.p + ':' + n.k] = { x: n.x, y: n.y, w: n.w, h: n.h, ph: rnd() * 6.28 };
    });
    return { cs, ts };
  }

  // ── 狀態
  let from = 'net', to = 'net', t0 = 0, rot = 0, rotS = 0, drift = 0, last = performance.now();
  let mouse = null, hotP = -1, hotT = -1;
  root.querySelectorAll('.ring-modes button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.mode === to) return;
    from = curMode(); to = b.dataset.mode; t0 = performance.now();
    root.querySelectorAll('.ring-modes button').forEach(x => x.classList.toggle('on', x === b));
    root.classList.toggle('mode-tree', to === 'tree');
  }));
  const curMode = () => to;   // 切到一半再切：直接從目前目標開始

  stage.addEventListener('pointermove', ev => { const r = stage.getBoundingClientRect(); mouse = { x: ev.clientX - r.left, y: ev.clientY - r.top }; });
  stage.addEventListener('pointerleave', () => { mouse = null; });

  // ── 聚焦
  function setFocus(pset, tset, label) {
    root.classList.toggle('focus', !!pset);
    cards.forEach(c => c.el.classList.toggle('on', !!pset && pset.has(c.p)));
    tools.forEach(t => t.el.classList.toggle('on', !!tset && tset.has(t.ti)));
    links.forEach(l => l.path.classList.toggle('on', !!pset && pset.has(l.p) && tset.has(l.t.ti)));
    cap.innerHTML = label || '';
  }
  const dot = t => `<i style="background:${t.color}"></i>`;
  function showInfo(html, anchor) { info.innerHTML = html; infoAt = anchor; infoSide = -1; info.classList.add('show'); }
  function hideInfo() { info.classList.remove('show'); infoAt = null; }
  cards.forEach(c => {
    const on = () => {
      hotP = c.p; const p = D.projects[c.p];
      const used = tools.filter(t => t.ps.includes(c.p));
      setFocus(new Set([c.p]), new Set(used.map(t => t.ti)), '');
      count.textContent = p.no; c.el.classList.add('hot');
      const ai = used.map(t => `<li class="${t.links[p.slug] ? '' : 'maybe'}">${dot(t)}${esc(t.name)}</li>`).join('');
      showInfo(`<p class="ri-no">${esc(p.no)} · ${esc(p.term)}</p><h3>${esc(p.title)}</h3>` +
        (p.sub ? `<p class="ri-sub">${esc(p.sub)}</p>` : '') + (p.line ? `<p class="ri-line">${esc(p.line)}</p>` : '') +
        (p.facts.length ? `<dl>${p.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '') +
        (ai ? `<p class="ri-h">AI in this project</p><ul>${ai}</ul>` : '') + `<p class="ri-go">Click to open →</p>`, mainOf[c.p]);
    };
    const off = () => { hotP = -1; c.el.classList.remove('hot'); setFocus(null); hideInfo(); };
    c.el.addEventListener('pointerenter', on); c.el.addEventListener('focus', on);
    c.el.addEventListener('pointerleave', off); c.el.addEventListener('blur', off);
  });
  tools.forEach(t => {
    t.el.addEventListener('pointerenter', () => {
      hotT = t.ti;
      setFocus(new Set(t.ps), new Set([t.ti]), '');
      const ps = t.ps.map(pi => { const p = D.projects[pi]; return `<li class="${t.links[p.slug] ? '' : 'maybe'}">${dot(t)}${esc(p.title)} <span>${esc(p.term)}</span></li>`; }).join('');
      showInfo(`<p class="ri-no">AI tool</p><h3>${esc(t.name)}</h3><ul>${ps}</ul><p class="ri-key">solid dot = used · hollow = could have helped</p>`, t);
    });
    t.el.addEventListener('pointerleave', () => { hotT = -1; setFocus(null); hideInfo(); });
  });

  // ── 點圖片：案子在同一頁右側面板打開（iframe），不換頁；網址加 #slug，上一頁可關
  const panel = root.querySelector('.proj-panel'), pframe = panel.querySelector('iframe');
  const bySlug = Object.fromEntries(D.projects.map(p => [p.slug, p]));
  function openProj(slug, push) {
    const p = bySlug[slug]; if (!p) return;
    if (!pframe.src.endsWith(p.href)) pframe.src = p.href;
    panel.hidden = false; requestAnimationFrame(() => panel.classList.add('open'));
    root.classList.add('panel-open');
    if (push) history.pushState({ slug }, '', '#' + slug);
  }
  function closeProj(push) {
    panel.classList.remove('open'); root.classList.remove('panel-open');
    setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 450);
    if (push && location.hash) history.pushState({}, '', location.pathname);
  }
  cards.forEach(c => c.el.addEventListener('click', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;   // 想開新分頁的照舊
    ev.preventDefault(); openProj(D.projects[c.p].slug, true);
  }));
  panel.querySelector('.pp-close').addEventListener('click', () => closeProj(true));
  panel.querySelector('.pp-back').addEventListener('click', () => closeProj(true));
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && root.classList.contains('panel-open')) closeProj(true); });
  addEventListener('popstate', () => { const s = location.hash.slice(1); s && bySlug[s] ? openProj(s, false) : closeProj(false); });
  if (location.hash && bySlug[location.hash.slice(1)]) openProj(location.hash.slice(1), false);

  // ── 每格
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    requestAnimationFrame(frame);
    const rect = root.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    if (!reduce) drift += dt * .6;

    const e = ease((now - t0) / 950);
    const A = pose(from), B = e < 1 ? pose(to) : null;
    const get = (key, kind) => {
      const a = A[kind][key];
      if (!B) return a;
      const b = B[kind][key];
      return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w || 0, b.w || 0, e), h: lerp(a.h || 0, b.h || 0, e), z: lerp(a.z, b.z, e) };
    };
    if (e >= 1) from = to;
    const treeW = B ? lerp(A.tree, B.tree, e) : A.tree;
    const pushOn = 1 - treeW;

    cards.forEach(c => {
      const q = get(c.p + ':' + c.k, 'cs');
      let tx = 0, ty = 0;
      if (mouse && pushOn > 0 && !c.el.classList.contains('hot')) {
        const dx = q.x - mouse.x, dy = q.y - mouse.y, d = Math.hypot(dx, dy) || 1, R0 = 110;
        if (d < R0) { const m = 18 * Math.pow(1 - d / R0, 2) * pushOn; tx = dx / d * m; ty = dy / d * m; }
      }
      c.px += (tx - c.px) * .12; c.py += (ty - c.py) * .12;
      c.cx = q.x + c.px; c.cy = q.y + c.py; c.w = q.w; c.h = q.h;
      c.el.style.transform = `translate3d(${(c.cx - q.w / 2).toFixed(1)}px,${(c.cy - q.h / 2).toFixed(1)}px,0)`;
      c.el.style.width = q.w.toFixed(1) + 'px'; c.el.style.height = q.h.toFixed(1) + 'px';
      c.el.style.zIndex = 500 + Math.round(-q.z) + (c.k === 0 ? 2 : 0);
    });
    tools.forEach(t => {
      const q = get(t.ti, 'ts'); t.x = q.x; t.y = q.y;
      t.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
      t.el.style.zIndex = 2000;
    });
    if (infoAt) {
      const iw = info.offsetWidth, ih = info.offsetHeight, isCard = 'w' in infoAt;
      const ax = isCard ? infoAt.cx : infoAt.x, ay = isCard ? infoAt.cy : infoAt.y;
      const hw = isCard ? infoAt.w * .57 : 14, hh = isCard ? infoAt.h * .57 : 12, g = 18;
      if (infoSide < 0) {   // 出現時在整個畫面找「離它近、又空」的位置，之後固定
        const rects = cards.map(c => [c.cx - c.w / 2, c.cy - c.h / 2, c.cx + c.w / 2, c.cy + c.h / 2, c.el.classList.contains('on')]);
        const pts = tools.map(t => [t.x, t.y, t.el.classList.contains('on')]);
        const ov = (x, y, r) => Math.max(0, Math.min(x + iw, r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + ih, r[3]) - Math.max(y, r[1]));
        // 亮起的連線取樣成點，連同亮起的圖、工具名稱都不能被蓋到
        const linePts = [];
        links.forEach(l => { if (!l.path.classList.contains('on')) return;
          const L = l.path.getTotalLength();
          for (let k = 0; k <= 40; k++) { const q = l.path.getPointAtLength(L * k / 40); linePts.push([q.x, q.y]); } });
        const labelBox = t => { const r = t.el.querySelector('span').getBoundingClientRect(), sr = stage.getBoundingClientRect();
          return [t.x - 8, r.top - sr.top - 4, r.right - sr.left + 6, r.bottom - sr.top + 4]; };
        const onBoxes = [...rects.filter(r => r[4]), ...tools.filter(t => t.el.classList.contains('on')).map(labelBox)];
        const self = [ax - hw - 10, ay - hh - 10, ax + hw + 10, ay + hh + 10];
        const m = 14;   // 留白
        const EL = Math.max(40, W * .03), ER = Math.max(56, W * .04), ET = 90, EB = 72;
        const sr0 = stage.getBoundingClientRect();
        root.querySelectorAll('.ring-modes, .ring-br').forEach(el => { const r = el.getBoundingClientRect();
          onBoxes.push([r.left - sr0.left - 10, r.top - sr0.top - 10, r.right - sr0.left + 10, r.bottom - sr0.top + 10]); });
        const clash = (x, y) => {
          if (x < EL || y < ET || x + iw > W - ER || y + ih > H - EB) return 1e9;   // 離畫面邊緣留白
          let n = ov(x - m, y - m, self) ? 1e6 : 0;
          onBoxes.forEach(r => { if (Math.max(0, Math.min(x + iw + m, r[2]) - Math.max(x - m, r[0])) * Math.max(0, Math.min(y + ih + m, r[3]) - Math.max(y - m, r[1]))) n += 1000; });
          linePts.forEach(([px, py]) => { if (px > x - m && px < x + iw + m && py > y - m && py < y + ih + m) n += 1; });
          return n;
        };
        // 1) 封面左右、垂直置中，上下最多挪 220px；順序＝緊貼封面右→左→整組外側右→左
        const gx = 32, yc = ET + (H - ET - EB - ih) / 2;   // 垂直固定在畫面正中間
        const grp = isCard ? cards.filter(c => c.p === infoAt.p) : [];
        const gl = isCard ? Math.min(...grp.map(c => c.cx - c.w / 2)) : ax - hw, gr = isCard ? Math.max(...grp.map(c => c.cx + c.w / 2)) : ax + hw;
        const sides = [ax + hw + gx, ax - hw - gx - iw, gr + gx, gl - gx - iw];
        let best = null;
        // 候選：四個側邊位置 × 往外推 0–320px × 上下挪 0–220px，挪越少越優先
        const cand = [];
        sides.forEach((x0, si) => { const out = si % 2 ? -1 : 1;
          for (let dx = 0; dx <= 560; dx += 40) for (let dy = 0; dy <= 340; dy += 10) for (const sy of [1, -1])
            cand.push([dy * 4 + dx + si * 5, x0 + out * dx, yc + sy * dy]); });
        cand.sort((m, n) => m[0] - n[0]);
        for (const [, x, y] of cand) if (!clash(x, y)) { best = [0, x, y]; break; }
        // 2) 整個畫面找最近的乾淨位置；3) 真的沒有就挑蓋最少的
        if (!best) for (let y = ET; y <= H - ih - EB; y += 15) for (let x = EL; x <= W - iw - ER; x += 15) {
          const sc = clash(x, y) * 1e4 + Math.hypot(x + iw / 2 - ax, y + ih / 2 - ay);
          if (!best || sc < best[0]) best = [sc, x, y];
        }
        infoSide = [best[1], best[2]];
      }
      const [x, y] = infoSide;
      info.style.transform = `translate3d(${x.toFixed(0)}px,${y.toFixed(0)}px,0)`;
    }
    // 線：圓環時直線（工具→封面中心），樹狀時垂直曲線（工具→封面上緣）
    const inc = {};
    links.forEach(l => { (inc[l.p] = inc[l.p] || []).push(l); });
    Object.values(inc).forEach(ls => ls.sort((a, b) => a.t.x - b.t.x).forEach((l, i) => { l.i = i; l.n = ls.length; }));
    links.forEach(l => {
      const c = mainOf[l.p], a = { x: l.t.x, y: l.t.y };
      const ring = { x: c.cx, y: c.cy };
      const top = { x: c.cx - c.w / 2 + c.w * (l.i + 1) / (l.n + 1), y: c.cy - c.h / 2 };
      const b = { x: lerp(ring.x, top.x, treeW), y: lerp(ring.y, top.y, treeW) };
      const my = (a.y + b.y) / 2;
      const nx = -(b.y - a.y) * .12, ny = (b.x - a.x) * .12;   // 垂直方向微彎
      const c1 = { x: lerp(a.x + (b.x - a.x) / 3 + nx, a.x, treeW), y: lerp(a.y + (b.y - a.y) / 3 + ny, my, treeW) };
      const c2 = { x: lerp(a.x + (b.x - a.x) * 2 / 3 + nx, b.x, treeW), y: lerp(a.y + (b.y - a.y) * 2 / 3 + ny, my, treeW) };
      l.path.setAttribute('d', `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`);
    });
  }
  requestAnimationFrame(frame);
})();
