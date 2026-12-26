/* Calculs purs : dates, programme, charges, nutrition, progression. */
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const add = (k, n) => { const d = day(k); d.setDate(d.getDate() + n); return key(d); };
const today = () => key(new Date());
const dow = k => (day(k).getDay() + 6) % 7;
const monday = k => add(k, -dow(k));
const diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const fmt = (k, o) => day(k).toLocaleDateString('fr-FR', o);
const nf = (n, d = 0) => (+n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const kgf = n => (+n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const DOW = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

const profile = () => Store.get('profile');

/* ---------- Programme ---------- */
const cycleWeek = k => { const p = profile(); return p ? ((Math.floor(diff(monday(p.start), monday(k)) / 7) % 4) + 4) % 4 : 0; };
function planFor(k) {
  const o = Store.get('o-' + k); if (o) return o.tpl;
  const p = profile(); if (!p || k < (p.since || p.start)) return null;
  const i = p.days.indexOf(dow(k)); if (i < 0) return null;
  return SPLITS[p.days.length][i];
}
function buildSession(tpl, k) {
  const p = profile(), w = cycleWeek(k);
  let list = TPL[tpl].ex;
  if (p.level === 'debutant') list = list.slice(0, 6);
  return list.map(([id, n], i) => {
    if (p.level === 'debutant') n = Math.min(n, 3);
    if (p.level === 'avance' && i < 2) n++;
    if (w === 3) n = Math.max(2, Math.ceil(n * .6));
    return { id: p.swaps?.[id] || id, base: id, n };
  }).filter((e, i, a) => a.findIndex(x => x.id === e.id) === i);
}
const minutes = list => Math.round((list.reduce((s, e) => s + e.n * (40 + EX[e.id].t), 0) + 480) / 60 / 5) * 5;
const session = k => Store.get('s-' + k);
const doneSets = s => s ? s.ex.reduce((n, e) => n + e.sets.filter(x => x.ok).length, 0) : 0;
const sessions = () => Store.all('s-').filter(([, s]) => doneSets(s) > 0);
const status = k => { const s = session(k); if (doneSets(s)) return 'fait'; const p = planFor(k); return p ? (k < today() ? 'manque' : 'prevu') : 'repos'; };

function bodyAt(k) { let v = null; for (const [d, w] of Store.all('w-')) if (w.kg && (d <= k || v == null)) v = w.kg; return v || 70; }
const load = (ex, x, k) => (x.kg || 0) + (EX[ex].pc ? bodyAt(k) : 0);
const e1rm = (kg, r) => r <= 0 ? 0 : kg * (1 + Math.min(r, 12) / 30) / (1 + 1 / 30);
const bestOf = (ex, sets, k) => EX[ex].sec ? 0 : Math.max(0, ...sets.filter(x => x.ok && x.r).map(x => e1rm(load(ex, x, k), x.r)));
function lastOf(ex, before) {
  const a = sessions();
  for (let i = a.length - 1; i >= 0; i--) if (a[i][0] < before) { const e = a[i][1].ex.find(e => e.id === ex && e.sets.some(x => x.ok)); if (e) return { k: a[i][0], sets: e.sets.filter(x => x.ok), light: a[i][1].light }; }
  return null;
}
const recordOf = (ex, before) => Math.max(0, ...sessions().filter(([k]) => k < before).flatMap(([k, s]) => s.ex.filter(e => e.id === ex).map(e => bestOf(ex, e.sets, k))));
/* Double progression : toutes les séries en haut de la fourchette, la charge monte d'un cran. */
function suggest(ex, k) {
  const X = EX[ex], [lo, hi] = X.r, light = cycleWeek(k) === 3;
  let l = lastOf(ex, k); if (l?.light) l = lastOf(ex, l.k) || l;
  if (!l) return { kg: X.pc || X.sec ? 0 : null, r: lo, why: X.sec ? `Vise ${lo} à ${hi} s.` : X.pc ? 'Au poids du corps. Ajoute du lest quand tu tiens le haut de la fourchette.' : 'Première fois : trouve une charge qui te laisse 3 reps en réserve.' };
  const kg = Math.max(...l.sets.map(x => x.kg || 0)), min = Math.min(...l.sets.map(x => x.r || 0));
  const prev = `Dernière fois : ${X.sec ? '' : kgf(kg) + ' kg × '}${l.sets.map(x => x.r).join(', ')}${X.sec ? ' s' : ''}.`;
  if (light && !X.sec) { const st = X.i || 2.5; return { kg: X.pc ? 0 : Math.round(kg * .85 / st) * st, r: lo, why: prev + ' Semaine légère, on descend de 15 %.' }; }
  if (min >= hi && X.i) return { kg: kg + X.i, r: lo, up: X.i, why: prev + ` Fourchette remplie : +${kgf(X.i)} kg.` };
  return { kg, r: Math.min(hi, Math.max(lo, min + (X.sec ? 5 : 1))), why: prev + (X.sec ? ' Tiens un peu plus longtemps.' : ' Même charge, une rep de plus.') };
}
function plates(total, bar) {
  let s = (total - bar) / 2; if (s < 0) return null; if (s === 0) return 'barre seule';
  const out = []; for (const p of [20, 15, 10, 5, 2.5, 1.25]) while (s >= p - 1e-6) { out.push(p); s -= p; }
  return out.map(kgf).join(' + ') + ' par côté';
}
const tonnage = (s, k) => s.ex.reduce((t, e) => EX[e.id].sec ? t : t + e.sets.filter(x => x.ok).reduce((a, x) => a + load(e.id, x, k) * (x.r || 0), 0), 0);
function volume(mon) {
  const v = {}; for (const m in MUSCLES) v[m] = { p: 0, d: 0 };
  const put = (id, n, f) => { v[EX[id].m][f] += n; EX[id].s.forEach(m => v[m][f] += n / 2); };
  for (let i = 0; i < 7; i++) {
    const k = add(mon, i), s = session(k), t = planFor(k);
    if (doneSets(s)) s.ex.forEach(e => { put(e.id, e.sets.filter(x => x.ok).length, 'd'); });
    if (doneSets(s)) s.ex.forEach(e => put(e.id, s.end ? e.sets.filter(x => x.ok).length : e.sets.length, 'p'));
    else if (t) buildSession(t, k).forEach(e => put(e.id, e.n, 'p'));
  }
  return v;
}
function records(k, s) {
  return s.ex.map(e => { const b = bestOf(e.id, e.sets, k), r = recordOf(e.id, k); return r && b > r * 1.001 ? { id: e.id, v: b, was: r } : null; }).filter(Boolean);
}

/* ---------- Corps ---------- */
const weights = () => Store.all('w-').filter(([, w]) => w.kg).map(([k, w]) => ({ k, v: w.kg }));
/* Tendance : moyenne exponentielle, amortit l'eau et le sel. */
function trend(pts) { let t = null, pk; return pts.map(p => { if (t == null) t = p.v; else { const a = 1 - Math.pow(.85, Math.max(1, diff(pk, p.k))); t += a * (p.v - t); } pk = p.k; return { k: p.k, v: t }; }); }
const curWeight = () => trend(weights()).at(-1)?.v ?? 70;
/* Taux de gras, formule US Navy (mètre ruban) */
function bodyFat(m) {
  const p = profile(), L = Math.log10;
  if (!m?.cou || !m?.taille || (p.sex === 'f' && !m.hanches)) return null;
  const x = p.sex === 'f' ? m.taille + m.hanches - m.cou : m.taille - m.cou; if (x <= 0) return null;
  const f = p.sex === 'f' ? 495 / (1.29579 - .35004 * L(x) + .221 * L(p.height)) - 450 : 495 / (1.0324 - .19077 * L(x) + .15456 * L(p.height)) - 450;
  return f > 3 && f < 60 ? f : null;
}
function lean() {
  return Store.all('m-').map(([k, m]) => { const f = bodyFat(m); if (f == null) return null; const w = trend(weights().filter(p => p.k <= k)).at(-1)?.v ?? bodyAt(k); return { k, v: w * (1 - f / 100), f }; }).filter(Boolean);
}
function strength() {
  const by = {};
  for (const [k, s] of sessions()) for (const e of s.ex) { const b = bestOf(e.id, e.sets, k); if (b) (by[e.id] ||= []).push({ k, v: b }); }
  return by;
}
function strengthIndex() {
  const a = Object.values(strength()).filter(p => p.length > 1);
  return a.length ? a.reduce((s, p) => s + p.at(-1).v / p[0].v - 1, 0) / a.length * 100 : null;
}

/* ---------- Nutrition ---------- */
const ACT = { assis: 1.35, debout: 1.5, physique: 1.65 };
const GOAL = { masse: ['Prise de muscle', 1.08, 1.8], recomp: ['Recomposition', 1, 2], seche: ['Perte de gras', .82, 2.1] };
function maintenance() {
  const p = profile(), kg = curWeight(), age = new Date().getFullYear() - p.birth;
  const bmr = 10 * kg + 6.25 * p.height - 5 * age + (p.sex === 'f' ? -161 : p.sex === 'h' ? 5 : -78);
  return bmr * ACT[p.act] + p.days.length * 300 / 7;
}
/* Maintenance observée : ce que tu manges, corrigé par ce que la balance en fait. */
function observed() {
  const from = add(today(), -28), kc = foodDays().filter(f => f.k >= from && f.k < today() && f.full);
  const ws = weights(), tr = trend(ws).filter(p => p.k >= from);
  if (kc.length < 10 || tr.length < 5 || diff(tr[0].k, tr.at(-1).k) < 14) return null;
  const x = tr.map(p => diff(from, p.k)), y = tr.map(p => p.v), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  const sl = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  const v = kc.reduce((s, f) => s + f.k_, 0) / kc.length - sl * 7700, m = maintenance();
  return Math.min(m * 1.3, Math.max(m * .7, v));
}
function target(k) {
  const p = profile(), g = GOAL[p.goal], base = (p.adapt && observed() || maintenance()) * g[1], n = p.days.length;
  const kc = Math.max(p.sex === 'f' ? 1300 : 1500, base) + (planFor(k) || doneSets(session(k)) ? 200 * (7 - n) / 7 : -200 * n / 7);
  const kg = curWeight(), P = Math.min(kg, 25 * (p.height / 100) ** 2) * g[2], F = kc * .28 / 9;
  return { k: Math.round(kc / 10) * 10, p: Math.round(P), f: Math.round(F), c: Math.round(Math.max(0, kc - P * 4 - F * 9) / 4) };
}
const macros = (r, x = 1) => { const o = { k: 0, p: 0, c: 0, f: 0 }; for (const i in REC[r].i) { const q = REC[r].i[i] * x / 100, a = ING[i]; o.k += a[1] * q; o.p += a[2] * q; o.c += a[3] * q; o.f += a[4] * q; } return o; };
const sum = a => a.reduce((o, m) => ({ k: o.k + m.k, p: o.p + m.p, c: o.c + m.c, f: o.f + m.f }), { k: 0, p: 0, c: 0, f: 0 });
function allowed(r) { const d = profile().diet; return Object.keys(REC[r].i).every(i => { const a = ING[i][6].a; return !a || d[a]; }); }
const pool = slot => Object.keys(REC).filter(r => REC[r].s.includes(SLOTS[slot][1]) && allowed(r));
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const q25 = x => Math.min(2.5, Math.max(.5, Math.round(x * 4) / 4));
/* Une semaine : le dîner du soir revient au déjeuner du lendemain quand il se garde. */
function makeWeek(mon, seed = 0) {
  const r = rng(mon + '/' + seed), bag = {}, take = (slot, ok = () => true) => {
    bag[slot] ||= []; let i = bag[slot].findIndex(ok);
    if (i < 0) {
      /* Objectif riche en protéines : on garde la moitié la plus dense de chaque créneau. */
      let c = pool(slot); const t = target(mon), den = x => { const m = macros(x); return m.p / m.k; };
      if (t.p * 4 / t.k > .24 && c.length > 5) c = [...c].sort((a, b) => den(b) - den(a)).slice(0, Math.max(5, Math.ceil(c.length * .6)));
      bag[slot].push(...shuffle(c, r)); i = bag[slot].findIndex(ok);
    }
    return i < 0 ? pool(slot)[0] : bag[slot].splice(i, 1)[0];
  };
  const days = []; let prev = null;
  for (let d = 0; d < 7; d++) {
    const pdj = take('pdj'), dej = prev && REC[prev].b ? prev : take('din', x => x !== prev);
    const din = take('din', x => x !== dej && x !== pdj && (d % 2 || REC[x].b)), col = take('col', x => x !== pdj);
    const t = target(add(mon, d)), ids = { pdj, dej, col, din }; let f = fitDay(ids, t);
    if (dayMacros(f).p < t.p * .93 && pool('ren').length) f = fitDay({ ...ids, ren: take('ren') }, t);
    days.push(f); prev = din;
  }
  return { seed, days };
}
const dayMacros = d => sum(Object.values(d).map(e => macros(e.r, e.x)));
/* Ajuste les portions au quart près pour coller aux calories puis aux protéines. */
function fitDay(ids, t) {
  const o = {}; for (const s in ids) o[s] = { r: ids[s], x: q25(t.k * SLOTS[s][2] / macros(ids[s]).k) };
  const cost = () => { const m = sum(Object.values(o).map(e => macros(e.r, e.x))); return Math.abs(m.k - t.k) / t.k + Math.max(0, t.p - m.p) / t.p * .8; };
  for (let n = 0; n < 8; n++) { let best = cost(), mv = null; for (const s in o) for (const d of [-.25, .25]) { const x = o[s].x; if (x + d < .5 || x + d > 2.5) continue; o[s].x = x + d; const c = cost(); if (c < best - 1e-4) { best = c; mv = [s, x + d]; } o[s].x = x; } if (!mv) break; o[mv[0]].x = mv[1]; }
  return o;
}
const mealMemo = {};
function week(mon) {
  const saved = Store.get('mp-' + mon); if (saved) return saved;
  const id = mon + JSON.stringify([profile(), Math.round(curWeight()), Store.all('o-')]);
  return mealMemo[id] ||= makeWeek(mon);
}
const meals = k => week(monday(k)).days[dow(k)];
const food = k => Store.get('f-' + k) || { eaten: {}, extra: [] };
const foodSum = f => sum([...Object.values(f.eaten), ...f.extra]);
const foodDays = () => Store.all('f-').map(([k, f]) => { const s = foodSum(f); return { k, k_: s.k, p: s.p, full: s.k > 900 }; }).filter(f => f.k_ > 0);
/* buy : on achète des pièces entières */
function qty(i, g, buy) {
  const o = ING[i][6];
  if (o.u && buy) return String(Math.ceil(g / o.u - .1) || 1);
  if (o.u) { const n = Math.round(g / o.u * 2) / 2 || .5, w = Math.floor(n), h = n % 1 ? '½' : ''; return `${w || ''}${h}`; }
  return g >= 1000 ? nf(g / 1000, 1) + ' kg' : (g < 20 ? Math.round(g) : Math.round(g / 5) * 5) + ' g';
}

/* ---------- Easy way : un plat, deux portions ---------- */
const duo = () => { const d = Store.get('duo'); return d?.on && d.height ? d : null; };
const DGOAL = { stable: ['Rester stable', 1], leger: ['Perdre un peu', .9] };
function duoTarget(d = duo()) {
  const m = 10 * d.kg + 6.25 * d.height - 5 * (new Date().getFullYear() - d.birth) + (d.sex === 'f' ? -161 : d.sex === 'h' ? 5 : -78), keep = m * ACT[d.act] + (d.sport || 0) * 300 / 7;
  /* Jamais de déficit sous un IMC de 20, ni sous le métabolisme de base. */
  const f = d.kg / (d.height / 100) ** 2 < 20 ? 1 : DGOAL[d.goal][1];
  return { k: Math.round(Math.max(keep * f, m, 1300) / 10) * 10, p: Math.round(Math.min(d.kg, 25 * (d.height / 100) ** 2) * 1.2) };
}
/* Portion de l'autre pour un repas : 0 si le mode est coupé ou le repas non partagé. */
function portion2(k, s, r) {
  const d = duo(), e = meals(k)[s]; if (!d || !d.slots[s]) return 0;
  if (!r && e?.y) return e.y; r ||= e?.r; return r ? q25(duoTarget(d).k * SLOTS[s][2] / macros(r).k) : 0;
}

/* ---------- Courses ---------- */
const trip = k => Store.get('t-' + k) || {};
const isTrip = k => trip(k).on ?? (k >= profile().start && (profile().shop || [5]).includes(dow(k)));
function nextTrip(k, dir = 1) { for (let i = 1; i <= 35; i++) if (isTrip(add(k, i * dir))) return add(k, i * dir); return null; }
/* Une course couvre du jour même à la veille de la suivante, 14 jours au plus. */
function tripDays(k) { const n = nextTrip(k), c = Math.min(14, n ? diff(k, n) : 7); return Array.from({ length: c }, (_, i) => add(k, i)); }
/* scope : 'all' (jusqu'aux prochaines courses), 'jour', ou un créneau */
function tripMeals(k, scope = 'all') {
  const days = scope === 'all' ? tripDays(k) : [k];
  return days.flatMap(d => Object.keys(meals(d)).filter(s => SLOTS[scope] ? s === scope : !(scope === 'all' && d === today() && !trip(k).done && food(d).eaten[s])).map(s => ({ k: d, s })));
}
function shopping(list) {
  const t = {};
  for (const { k, s } of list) { const e = meals(k)[s]; if (!e) continue; const x = e.x + portion2(k, s); for (const g in REC[e.r].i) t[g] = (t[g] || 0) + REC[e.r].i[g] * x; }
  return RAYONS.map(r => [r, Object.keys(t).filter(i => ING[i][5] === r).sort((a, b) => ING[a][0].localeCompare(ING[b][0], 'fr')).map(i => [i, t[i]])]).filter(r => r[1].length);
}
