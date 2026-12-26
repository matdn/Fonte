/* Dessins : encre sur papier, courbe lumineuse, glyphes de macros. */
const GRID = { quadri: [.25, .25, .25], pecs: [.75, .14, .2], fessiers: [.75, .37, .2], epaules: [.125, .625, .125], biceps: [.375, .625, .125], triceps: [.125, .875, .125], abdos: [.375, .875, .125], dos: [.75, .75, .27] };
const GRIDSVG = `<svg viewBox="-1 -1 402 402" aria-hidden="true"><path d="M0 0H400V400H0ZM200 0V400M0 200H400M200 100H400M300 0V200M100 200V400M0 300H200
M0 100A100 100 0 0 1 200 100A100 100 0 0 1 0 100M200 100A100 100 0 0 1 300 0A100 100 0 0 1 400 100M200 100A100 100 0 0 0 300 200A100 100 0 0 0 400 100
M0 250A50 50 0 0 1 100 250A50 50 0 0 1 0 250M100 250A50 50 0 0 1 200 250A50 50 0 0 1 100 250M0 350A50 50 0 0 1 100 350A50 50 0 0 1 0 350M100 350A50 50 0 0 1 200 350A50 50 0 0 1 100 350
M200 400A200 200 0 0 1 400 200M300 400A100 100 0 0 1 400 300"/></svg>`;

/* L'encre : gris = prévu cette semaine, noir = fait. */
function ink(cv, box, vol) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  const q = .75, W = cv.width = w * q | 0, H = cv.height = h * q | 0, g = cv.getContext('2d');
  g.fillStyle = '#dededb'; g.fillRect(0, 0, W, H);
  const a = cv.getBoundingClientRect(), b = box.getBoundingClientRect(), S = b.width * q, X = (b.left - a.left) * q, Y = (b.top - a.top) * q;
  const blot = (x, y, r, o) => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(8,8,9,${o})`); c.addColorStop(.35, `rgba(8,8,9,${o * .78})`); c.addColorStop(.7, `rgba(8,8,9,${o * .2})`); c.addColorStop(1, 'rgba(8,8,9,0)'); g.fillStyle = c; g.fillRect(0, 0, W, H); };
  const light = (x, y, r) => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, 'rgba(255,255,255,.75)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, W, H); };
  light(W * .2, H * .12, W * .9); light(X + S * .5, Y + S * .5, S * .5);
  for (const m in GRID) {
    const [x, y, r] = GRID[m], v = vol[m]; if (!v.p) continue;
    const f = Math.min(1, v.d / v.p), o = .1 + Math.min(1, v.p / 18) * .22 + f * .62, R = r * S;
    blot(X + x * S, Y + y * S, R * (1.25 + f * .35), o); blot(X + (x + r * .35) * S, Y + (y + r * .3) * S, R * .95, o * .45);
  }
  const d = g.getImageData(0, 0, W, H), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - .5) * 34; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
  g.putImageData(d, 0, 0);
}

/* Trois cercles dont l'aire suit les calories de chaque macro. */
function glyph(m) {
  const t = m.p * 4 + m.c * 4 + m.f * 9, R = v => Math.sqrt(v / t) * 19, p = R(m.p * 4), c = R(m.c * 4), f = R(m.f * 9);
  return `<svg class="gl" viewBox="0 0 48 48" aria-hidden="true"><circle cx="${48 - c - 1}" cy="${c + 1}" r="${c}"/><circle cx="${48 - f - 1}" cy="${48 - f - 1}" r="${f}"/><circle class="p" cx="${p + 1}" cy="26" r="${p}"/></svg>`;
}

/* Courbe blanche, rideau d'aurore dessous. pts: [{k,v}], raw: points bruts facultatifs */
function curve(el, pts, raw, unit, dec = 1) {
  const cv = el.querySelector('canvas'), w = el.clientWidth, h = el.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (!w) return;
  cv.width = w * D; cv.height = h * D; const g = cv.getContext('2d'); g.scale(D, D);
  const vs = [...pts, ...(raw || [])].map(p => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); const span = Math.max(hi - lo, hi * .015); lo = (lo + hi - span) / 2; hi = lo + span;
  const T = Math.max(1, diff(pts[0].k, pts.at(-1).k)), px = 12, y0 = 26, y1 = h * .56;
  const X = p => px + diff(pts[0].k, p.k) / T * (w - 2 * px), Y = p => y1 - (p.v - lo) / (hi - lo) * (y1 - y0);
  const P = pts.map(p => [X(p), Y(p)]);
  /* interpolation monotone */
  const n = P.length, s = [], t = []; for (let i = 0; i < n - 1; i++) s.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1));
  for (let i = 0; i < n; i++) t.push(i == 0 ? s[0] || 0 : i == n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 / (1 / s[i - 1] + 1 / s[i]));
  const at = x => { let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]], d = b[0] - a[0] || 1, u = (x - a[0]) / d; return (1 + 2 * u) * (1 - u) ** 2 * a[1] + u * (1 - u) ** 2 * d * t[i] + u * u * (3 - 2 * u) * b[1] + u * u * (u - 1) * d * t[i + 1]; };
  if (n > 1) {
    const f = x => .5 + .5 * Math.sin(x * .047 + 1.3) * Math.sin(x * .019 + .4) + .25 * Math.sin(x * .13);
    g.globalCompositeOperation = 'lighter';
    for (let x = Math.round(P[0][0]); x <= P[n - 1][0]; x += 1) {
      const y = at(x), e = Math.max(.08, f(x)), u = (x - P[0][0]) / (w - 2 * px), L = (h - y) * (.35 + .6 * e), o = (.1 + .42 * e) * (.45 + .55 * u);
      const c = g.createLinearGradient(0, y, 0, y + L); c.addColorStop(0, `rgba(226,244,206,${o})`); c.addColorStop(.18, `rgba(158,196,128,${o * .75})`); c.addColorStop(.55, `rgba(80,118,72,${o * .3})`); c.addColorStop(1, 'rgba(40,70,40,0)');
      g.fillStyle = c; g.fillRect(x - 1, y, 3, L);
    }
    g.globalCompositeOperation = 'source-over';
  }
  (raw || []).forEach(p => { g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.arc(X(p), Y(p), 1.7, 0, 7); g.fill(); });
  g.shadowColor = 'rgba(214,240,190,.9)'; g.shadowBlur = 12 * D; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 2.5; g.lineCap = 'round';
  if (n > 1) { g.beginPath(); for (let x = P[0][0]; x <= P[n - 1][0]; x += 1) g.lineTo(x, at(x)); g.stroke(); }
  for (const p of n > 1 ? [P[0], P[n - 1]] : P) { g.beginPath(); g.arc(p[0], p[1], 5.5, 0, 7); g.fill(); }
  const tip = el.querySelector('.tip');
  el.onpointermove = e => { const x = e.clientX - el.getBoundingClientRect().left; let i = 0; P.forEach((p, j) => { if (Math.abs(p[0] - x) < Math.abs(P[i][0] - x)) i = j; }); tip.hidden = false; tip.textContent = `${nf(pts[i].v, dec)} ${unit} · ${fmt(pts[i].k, { day: 'numeric', month: 'short' })}`; tip.style.left = Math.min(w - 70, Math.max(70, P[i][0])) + 'px'; tip.style.top = P[i][1] + 'px'; };
  el.onpointerleave = () => tip.hidden = true;
}
