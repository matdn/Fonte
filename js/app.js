/* Interface : vues, feuilles, actions. */
{
const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const logo = `<svg class="logo" viewBox="0 0 1622 362" role="img" aria-label="Fonte"><use href="#logo"/></svg>`;
const ic = { x: 'M4 4L20 20M20 4L4 20', l: 'M15 4L7 12L15 20', r: 'M9 4L17 12L9 20', gear: 'M3 8H21M3 16H21M9 5V11M15 13V19', plus: 'M12 4V20M4 12H20', arrow: 'M4 12H20M13 5L20 12L13 19' };
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic[k]}"/></svg>`;
const ib = (k, a, label, x = '') => `<button class="ib" data-a="${a}" aria-label="${label}" ${x}>${svg(k)}</button>`;
const low = s => s[0].toLowerCase() + s.slice(1), dm = k => fmt(k, { day: 'numeric', month: 'long' });
const cap = s => s[0].toUpperCase() + s.slice(1);
const pc = (a, b) => Math.min(100, b ? a / b * 100 : 0).toFixed(1);
const TABS = { jour: 'Jour', calendrier: 'Calendrier', cuisine: 'Cuisine', progres: 'Progrès' };
const S = { cal: 'seances', scope: 'all', trip: null, tab: 'jour', sel: today(), month: today().slice(0, 7), cook: 'semaine', mon: monday(today()), cd: today(), rec: 'tout', q: '', range: 90, lift: null, ses: null, open: null, draft: null, full: false };
const AC = Store.account;
let sheet = null, rest = null, audio = null, lock = null, armed = null;

const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3200); };
const clone = o => JSON.parse(JSON.stringify(o));

/* ============ Vues ============ */
const mealRow = (k, s) => {
  const e = meals(k)[s]; if (!e) return ''; const f = food(k).eaten[s], m = f || macros(e.r, e.x), n = f?.n || REC[e.r].n;
  return `<div class="meal"><button data-a="meal" data-k="${k}" data-s="${s}">${glyph(m.k ? m : { p: 1, c: 1, f: 1 })}<span class="t"><b>${esc(n)}</b><span>${SLOTS[s][0]}</span> <span class="m">${nf(m.k)} kcal, ${nf(m.p)} g</span>${hers(k, s)}</span></button><button class="tick" data-a="eat" data-k="${k}" data-s="${s}" aria-pressed="${!!f}" aria-label="${SLOTS[s][0]} mangé"></button></div>`;
};
const her = () => esc(duo()?.name || 'Elle');
const hers = (k, s) => { const y = portion2(k, s); if (!y) return ''; const m = macros(meals(k)[s].r, y); return `<br><span>${her()}</span> <span class="m">${nf(m.k)} kcal, ${nf(m.p)} g</span>`; };
const slotsOf = k => Object.keys(SLOTS).filter(s => meals(k)[s]).sort((a, b) => 'pdj dej col ren din'.indexOf(a) - 'pdj dej col ren din'.indexOf(b));
const extras = k => food(k).extra.map((x, i) => `<div class="row lines-x" style="border-top:1px solid var(--line);min-height:46px"><span>${esc(x.n)} <span class="m mu">${nf(x.k)} kcal, ${nf(x.p)} g</span></span>${ib('x', 'unextra', 'Retirer', `data-k="${k}" data-i="${i}"`)}</div>`).join('');
function kcalCard(k) {
  const t = target(k), m = foodSum(food(k)), b = (n, a, z, c = '') => `<div><span class="mu">${n}</span><br><span class="m">${nf(a)} / ${z} g</span><div class="bar ${c}"><i style="width:${pc(a, z)}%"></i></div></div>`;
  return `<section class="card"><div class="row"><h3>Assiette</h3><span class="m mu">objectif ${nf(t.k)} kcal</span></div>
  <div class="kc"><p class="big">${nf(m.k)}</p><p class="m mu" style="padding-bottom:6px">${m.k <= t.k ? `reste ${nf(t.k - m.k)}` : `${nf(m.k - t.k)} au-dessus`}</p></div>
  <div class="bars">${b('Protéines', m.p, t.p, 'p')}${b('Glucides', m.c, t.c)}${b('Lipides', m.f, t.f)}</div><div style="height:16px"></div>
  ${slotsOf(k).map(s => mealRow(k, s)).join('')}${extras(k)}
  <button class="btn wide" data-a="addfood" data-k="${k}" style="margin-top:12px">Ajouter autre chose</button></section>`;
}
function hero(k) {
  const p = profile(), s = session(k), t = s && doneSets(s) ? s.tpl : planFor(k), w = cycleWeek(k), done = s?.end, vol = volume(monday(k));
  let head, list = '', cta;
  if (t && TPL[t]) {
    const L = s ? s.ex.map(e => ({ id: e.id, n: e.sets.length })) : buildSession(t, k);
    head = TPL[t].n;
    list = `<ol>${L.map((e, i) => `<li><span>${pad(i + 1)}</span><span>${EX[e.id].n}</span><span>${e.n} × ${EX[e.id].r.join('-')}${EX[e.id].sec ? ' s' : ''}</span></li>`).join('')}</ol>`;
    cta = `<button class="btn full wide" data-a="start" data-k="${k}">${done ? 'Revoir la séance' : doneSets(s) ? 'Reprendre la séance' : `Commencer, environ ${minutes(L)} min`}${svg('arrow')}</button>`;
  } else {
    let n = add(k, 1), i = 0; while (!planFor(n) && i++ < 14) n = add(n, 1);
    head = 'Jour de repos'; list = `<p style="margin-bottom:26px;max-width:34ch">Le muscle se construit maintenant. ${planFor(n) ? `Prochaine séance ${fmt(n, { weekday: 'long' })} : ${low(TPL[planFor(n)].n)}.` : ''}</p>`;
    cta = `<button class="btn wide" data-a="pick" data-k="${k}">M’entraîner quand même</button>`;
  }
  return `<section class="paper hero"><canvas aria-hidden="true"></canvas><div class="row"><span>${cap(fmt(k, { weekday: 'long', day: 'numeric', month: 'long' }))}</span><span>${CYCLE[w].n}, sem. ${w + 1}/4</span></div>
  <h1>${head}</h1>${list}
  <div class="map">${GRIDSVG}${Object.keys(GRID).map(m => { const [x, y] = GRID[m], v = vol[m]; return `<span class="${v.p && v.d / v.p > .45 ? 'on' : ''}" style="left:${x * 100}%;top:${y * 100}%">${m === 'fessiers' ? 'Fessiers, ischios' : MUSCLES[m]}<b>${nf(v.d, v.d % 1 ? 1 : 0)}/${nf(v.p, v.p % 1 ? 1 : 0)}</b></span>`; }).join('')}</div>
  <div class="foot"><p>Séries faites cette semaine. L’encre noircit quand tu travailles le muscle.</p>${t ? `<p>${CYCLE[w].d}</p>` : ''}${cta}</div></section>`;
}
function weightCard() {
  const p = weights(), t = trend(p), w = p.at(-1);
  return `<section class="card"><div class="row"><h3>Poids</h3><button class="btn" data-a="weigh">${Store.get('w-' + today())?.kg ? 'Corriger' : 'Me peser'}</button></div>
  <p class="big" style="font-size:52px;margin-top:8px">${w ? nf(w.v, 1) : '–'}<span style="font-size:20px;letter-spacing:0"> kg</span></p><p class="m mu">${t.length > 1 ? `tendance ${nf(t.at(-1).v, 1)} kg` : 'Pèse-toi le matin, à jeun, 3 fois par semaine.'}</p></section>`;
}
const V = {
  jour: () => `<div class="cols">${hero(today())}<div class="stack">${isTrip(today()) && !trip(today()).done ? `<section class="card row"><div><h3>Courses aujourd’hui</h3><p class="mu">${count(shopping(tripMeals(today())))} articles${duo() ? ', pour deux' : ''}</p></div><button class="btn full" data-a="goshop" data-k="${today()}">Voir la liste</button></section>` : ''}${kcalCard(today())}${weightCard()}</div></div>`,

  calendrier() {
    const shop = S.cal === 'courses', sw = `<div class="chips" role="tablist" style="margin-bottom:8px">${[['seances', 'Séances'], ['courses', 'Courses']].map(([a, b]) => `<button class="chip" role="tab" data-a="calmode" data-v="${a}" aria-selected="${S.cal === a}">${b}</button>`).join('')}</div>`;
    const [y, m] = S.month.split('-').map(Number), first = `${S.month}-01`, n = new Date(y, m, 0).getDate(), off = dow(first);
    const cells = Array.from({ length: n }, (_, i) => { const k = `${S.month}-${pad(i + 1)}`, st = shop ? (isTrip(k) ? (trip(k).done ? 'achete' : 'course') : 'repos') : status(k), g = 6 + Math.min(26, doneSets(session(k)) * 1.1); return `<button class="cell ${st} ${k === today() ? 'now' : ''}" style="--g:${g}px${i ? '' : `;grid-column:${off + 1}`}" data-a="day" data-k="${k}" aria-pressed="${k === S.sel}" aria-label="${fmt(k, { day: 'numeric', month: 'long' })}, ${{ fait: 'séance faite', prevu: 'séance prévue', manque: 'séance manquée', repos: shop ? 'pas de courses' : 'repos', course: 'courses à faire', achete: 'courses faites' }[st]}">${i + 1}</button>`; });
    const mo = sessions().filter(([k]) => k.startsWith(S.month)), sets = mo.reduce((a, [, s]) => a + doneSets(s), 0), ton = mo.reduce((a, [k, s]) => a + tonnage(s, k), 0);
    return `${sw}<div class="cols"><div class="stack"><section class="card"><div class="row" style="align-items:flex-end;margin-bottom:26px"><h1>${cap(new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''))}<br>${y}</h1><div class="row" style="gap:0">${ib('l', 'mo', 'Mois précédent', 'data-n="-1"')}${ib('r', 'mo', 'Mois suivant', 'data-n="1"')}</div></div>
    <div class="cal"><span class="m h">L</span><span class="m h">M</span><span class="m h">M</span><span class="m h">J</span><span class="m h">V</span><span class="m h">S</span><span class="m h">D</span>${cells.join('')}</div>
    ${shop ? '<div class="leg"><span class="c">à faire</span><span class="a">faites</span></div></section>' + shopDays() : `<div class="leg"><span class="f">faite</span><span>prévue</span><span class="x">manquée</span></div>
    <p class="m" style="margin-top:20px"><span class="g">${mo.length}</span> <span class="mu">séance${mo.length > 1 ? 's' : ''},</span> <span class="g">${sets}</span> <span class="mu">séries,</span> <span class="g">${nf(ton / 1000, 1)}</span> <span class="mu">tonnes soulevées</span></p></section>`}</div>${shop ? shopPanel(S.sel) : dayPanel(S.sel)}</div>`;
  },

  cuisine() {
    const tabs = `<div class="chips" role="tablist">${[['semaine', 'Semaine'], ['recettes', 'Recettes'], ['courses', 'Courses']].map(([a, b]) => `<button class="chip" role="tab" data-a="cook" data-v="${a}" aria-selected="${S.cook === a}">${b}</button>`).join('')}</div>`;
    if (S.cook === 'recettes') return `<div class="stack">${tabs}<h1>Recettes</h1><input type="search" id="q" data-in="q" placeholder="Tofu, lentilles, 15 min…" aria-label="Chercher une recette" value="${esc(S.q)}">
      <div class="chips">${[['tout', 'Toutes'], ['p', 'Petit-déjeuner'], ['r', 'Repas'], ['c', 'Collation'], ['v', 'Vegan'], ['b', 'À préparer d’avance'], ['e', '15 min ou moins'], ...(reg(profile().diet) === 'vege' ? [] : [['an', 'Viande et poisson'], ['ve', 'Végétarien']])].map(([a, b]) => `<button class="chip" data-a="rec" data-v="${a}" aria-pressed="${S.rec === a}">${b}</button>`).join('')}</div><div class="recs" id="recs">${recs()}</div></div>`;
    const nav = `<div class="row"><p>${fmt(S.mon, { day: 'numeric', month: 'short' })} au ${fmt(add(S.mon, 6), { day: 'numeric', month: 'short' })}</p><div class="row" style="gap:0">${ib('l', 'wk', 'Semaine précédente', 'data-n="-7"')}${ib('r', 'wk', 'Semaine suivante', 'data-n="7"')}</div></div>`;
    if (S.cook === 'courses') {
      if (!S.trip || S.trip < today() && !isTrip(S.trip)) S.trip = isTrip(today()) ? today() : nextTrip(today()) || today();
      return `<div class="stack">${tabs}<h1>Courses</h1><div class="cols">${shopPanel(S.trip, 1)}${shopDays()}</div></div>`;
    }
    const k = S.cd, t = target(k), m = dayMacros(meals(k)), cook = slotsOf(k).filter(s => s === 'din' && REC[meals(k)[s].r].b && dow(k) < 6 && meals(add(k, 1)).dej?.r === meals(k)[s].r);
    return `<div class="stack">${tabs}<div class="cols"><section class="card"><div class="row" style="align-items:flex-start"><h1>${cap(fmt(k, { weekday: 'short' }).replace('.', ''))}<br>${fmt(k, { day: '2-digit' })}.${k.slice(5, 7)}</h1>${ib('gear', 'mealcfg', 'Régler les repas')}</div><div style="margin:18px 0 8px">${nav}</div>
      <div class="d7">${DOW.map((d, i) => { const x = add(S.mon, i); return `<button data-a="cd" data-k="${x}" aria-pressed="${x === k}" aria-label="${fmt(x, { weekday: 'long', day: 'numeric' })}">${d[0].toUpperCase()}</button>`; }).join('')}</div>
      <p class="m" style="margin:22px 0 14px">${nf(m.k)} <span class="mu">kcal prévues sur ${nf(t.k)},</span> <span class="g">${nf(m.p)} g</span> <span class="mu">de protéines sur ${t.p}</span></p>
      ${slotsOf(k).map(s => mealRow(k, s)).join('')}${cook.length ? `<p style="margin-top:14px" class="mu">Double le dîner : c’est aussi le déjeuner de demain.</p>` : ''}
      <button class="btn wide" style="margin-top:16px" data-a="regen">Proposer une autre semaine</button></section>
      <div class="stack">${duoRow()}      <section class="paper"><h2 style="font-size:34px;font-weight:300;margin:4px 0 20px">${reg(profile().diet) === 'vege' ? 'Muscler une assiette végétarienne' : 'Muscler ton assiette'}</h2><ul class="lines">
      ${tips(t).map(([a, b]) => `<li style="display:grid;grid-template-columns:minmax(0,100px) minmax(0,1fr);align-items:start"><b style="font-weight:500">${a}</b><span>${b}</span></li>`).join('')}</ul></section></div></div></div>`;
  },

  progres() {
    const from = add(today(), -S.range), W = weights(), tr = trend(W).filter(p => p.k >= from), raw = W.filter(p => p.k >= from), rg = regularity(), si = strengthIndex(), by = strength(), ids = Object.keys(by).sort((a, b) => by[b].length - by[a].length), lift = by[S.lift] ? S.lift : ids[0];
    const vol = volume(monday(today())), mx = Math.max(...Object.values(vol).map(v => Math.max(v.p, v.d)), 1), dw = tr.length > 1 ? tr.at(-1).v - tr[0].v : null, sg = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + nf(Math.abs(n), d);
    const F = Array.from({ length: 14 }, (_, i) => { const k = add(today(), i - 13); return { k, v: foodSum(food(k)).k, t: target(k).k }; }), fm = Math.max(...F.map(f => Math.max(f.v, f.t))) * 1.08, obs = observed();
    return `<div class="stack"><div class="trio">
      <section class="card stat"><h3>Régularité</h3><p class="big">${rg == null ? '–' : nf(rg)}<span style="font-size:20px;letter-spacing:0"> %</span></p><p class="mu">${rg == null ? 'Ta part de séances faites s’affichera ici.' : 'Séances prévues et faites sur 28 jours.'}</p></section>
      <section class="card stat"><h3>Force</h3><p class="big">${si == null ? '–' : sg(si, 0)}<span style="font-size:20px;letter-spacing:0"> %</span></p><p class="mu">Moyenne de tes exercices depuis ta première séance.</p></section>
      <section class="card stat"><h3>Séances</h3><p class="big">${sessions().length}</p><p class="mu">${nf(sessions().reduce((a, [k, s]) => a + tonnage(s, k), 0) / 1000, 1)} tonnes soulevées en tout.</p></section></div>
    <div class="cols"><div class="stack"><section class="card"><div class="row"><h3>Poids</h3><span class="m">${tr.length ? nf(tr.at(-1).v, 1) : '–'} <span class="mu">kg</span>${dw == null ? '' : ` <span class="g">${sg(dw)}</span>`}</span></div>
      ${tr.length ? `<div class="crv" id="cw"><canvas role="img" aria-label="Courbe de tendance du poids"></canvas><span class="tip" hidden></span></div>` : '<p class="mu" style="padding:40px 0">Aucune pesée sur la période.</p>'}
      <div class="row wrap"><div class="chips w">${[[30, '1 mois'], [90, '3 mois'], [365, '1 an']].map(([n, l]) => `<button class="chip" data-a="range" data-n="${n}" aria-pressed="${S.range === n}">${l}</button>`).join('')}</div><button class="btn full" data-a="weigh">Me peser</button></div></section>
      <section class="card"><div class="row"><h3>Charge maximale estimée</h3>${lift ? `<span class="m">${nf(by[lift].at(-1).v, 1)} <span class="mu">kg</span></span>` : ''}</div>
      ${lift ? `<div class="crv" id="cl"><canvas role="img" aria-label="Évolution de la charge maximale estimée"></canvas><span class="tip" hidden></span></div><div class="f" style="margin:0"><select id="lift" data-in="lift" aria-label="Exercice">${ids.map(i => `<option value="${i}" ${i === lift ? 'selected' : ''}>${EX[i].n}</option>`).join('')}</select></div>` : '<p class="mu" style="padding:30px 0">La courbe démarre à ta première séance terminée.</p>'}</section></div>
    <div class="stack"><section class="card vol"><div class="row" style="margin-bottom:10px"><h3>Séries par muscle, cette semaine</h3></div>${Object.keys(MUSCLES).map(m => `<div><span>${MUSCLES[m]}</span><span class="m mu"><span class="g">${nf(vol[m].d, vol[m].d % 1 ? 1 : 0)}</span> / ${nf(vol[m].p, vol[m].p % 1 ? 1 : 0)}</span><div class="bar p" style="width:${pc(Math.max(vol[m].p, vol[m].d), mx)}%"><i style="width:${pc(vol[m].d, vol[m].p)}%"></i></div></div>`).join('')}<p class="mu" style="margin-top:8px">10 à 20 séries par semaine est la zone la mieux étudiée pour grossir un muscle. Un muscle secondaire compte pour une demi-série.</p></section>
      <section class="card"><div class="row"><h3>Calories, 14 jours</h3><span class="m mu">objectif ≈ ${nf(F.reduce((a, f) => a + f.t, 0) / 14)}</span></div><div class="days" role="img" aria-label="Calories notées sur 14 jours">${F.map(f => `<i class="${f.v && Math.abs(f.v / f.t - 1) < .1 ? 'ok' : ''}" style="height:${pc(f.v, fm)}%" title="${fmt(f.k, { day: 'numeric', month: 'short' })} : ${nf(f.v)} kcal"></i>`).join('')}<hr style="bottom:${pc(F.reduce((a, f) => a + f.t, 0) / 14, fm)}%"></div><div class="row m mu" style="margin-top:8px"><span>${fmt(F[0].k, { day: 'numeric', month: 'short' })}</span><span>aujourd’hui</span></div>
      <p style="margin-top:16px">${obs ? `Ta maintenance réelle : <b>${nf(Math.round(obs / 10) * 10)} kcal</b>, contre ${nf(Math.round(maintenance() / 10) * 10)} selon la formule.` : `Maintenance estimée par formule : ${nf(Math.round(maintenance() / 10) * 10)} kcal. Après deux semaines de pesées et dix jours de repas notés, Fonte calcule la tienne.`}</p>${obs ? `<button class="btn wide" style="margin-top:14px" data-a="adapt">${profile().adapt ? 'Revenir à la formule' : 'Caler mes objectifs dessus'}</button>` : ''}</section></div></div></div>`;
  },
};

const count = L => L.reduce((a, r) => a + r[1].length, 0);
/* Les coches de l'ancienne liste par semaine restent valables. */
const got = (k, sc, i) => trip(k).c?.[sc + ':' + i] ?? (sc === 'all' && !!Store.get('sh-' + monday(k))?.[i]);
/* Le menu acheté ne doit plus bouger. */
const keepWeeks = k => [...new Set(tripDays(k).map(monday))].forEach(m => { if (!Store.get('mp-' + m)) Store.set('mp-' + m, clone(week(m))); });
function shopDays() {
  const a = profile().shop || [5];
  return `<section class="card"><h3 style="margin-bottom:14px">Mes jours de courses</h3><div class="d7">${DOW.map((x, i) => `<button data-a="shopday" data-i="${i}" aria-pressed="${a.includes(i)}" aria-label="${x}">${x[0].toUpperCase()}</button>`).join('')}</div><p class="mu" style="margin-top:12px">Chaque liste couvre les repas jusqu’aux courses suivantes. Pour une exception, touche un jour du calendrier.</p></section>`;
}
function shopPanel(k, nav) {
  const on = isTrip(k), t = trip(k); let sc = S.scope; if (!on && sc === 'all') sc = 'jour'; if (SLOTS[sc] && !meals(k)[sc]) sc = 'jour'; S.scope = sc;
  const list = tripMeals(k, sc), L = shopping(list), n = count(L), d = L.reduce((a, r) => a + r[1].filter(([i]) => got(k, sc, i)).length, 0), end = tripDays(k).at(-1), pv = nav && nextTrip(k, -1), nx = nav && nextTrip(k);
  const chip = (v, l) => `<button class="chip" data-a="scope" data-v="${v}" aria-pressed="${sc === v}">${l}</button>`;
  return `<section class="paper" id="dp"><div class="row"><span>${cap(fmt(k, { weekday: 'long' }))}</span><span>${on ? (t.done ? 'Courses faites' : 'Courses à faire') : 'Pas de courses'}</span></div>
  <div class="row" style="margin:18px 0 22px;align-items:flex-end"><p class="big">${k.slice(8)}.${k.slice(5, 7)}</p>${nav ? `<div class="row" style="gap:0">${pv ? ib('l', 'tripgo', 'Courses précédentes', `data-k="${pv}"`) : ''}${nx ? ib('r', 'tripgo', 'Courses suivantes', `data-k="${nx}"`) : ''}</div>` : ''}</div>
  <div class="chips w">${on ? chip('all', `Jusqu’au ${fmt(end, { weekday: 'short', day: 'numeric', month: 'short' })}`) : ''}${chip('jour', 'Ce jour')}${slotsOf(k).map(s => chip(s, SLOTS[s][0])).join('')}</div>
  <div class="row" style="margin:24px 0 4px"><h2>${SLOTS[sc] ? REC[meals(k)[sc].r].n : `${list.length} repas${duo() ? ', pour deux' : ''}`}</h2><span class="m" id="bn">${d}/${n}</span></div>
  ${L.map(([r, x]) => `<div class="buy"><h3 style="margin:20px 0 8px">${r}</h3>${x.map(([i, g]) => `<label><input type="checkbox" data-in="buy" data-k="${k}" data-i="${i}" ${got(k, sc, i) ? 'checked' : ''}><span>${cap(ING[i][0])}</span><span class="m">${qty(i, g, 1)}</span></label>`).join('')}</div>`).join('') || '<p style="margin:14px 0">Tout est déjà mangé ou acheté.</p>'}
  <p style="margin:18px 0;color:var(--mute)">Poids cru sauf mention contraire. Épices, vinaigre, fécule et moutarde ne sont pas comptés.</p>
  <div class="chips w">${on ? `<button class="btn full" data-a="tripdone" data-k="${k}">${t.done ? 'Rouvrir' : 'Courses faites'}</button>` : `<button class="btn full" data-a="tripset" data-v="1" data-k="${k}">Faire les courses ce jour</button>`}<button class="btn" data-a="copylist" data-k="${k}">Copier la liste</button>${on && !t.done ? `<button class="btn" data-a="tripset" data-v="0" data-k="${k}">Pas ce jour-là</button>` : ''}</div></section>`;
}
function tips(t) {
  const d = profile().diet, g = reg(d), P = `${t.p} g par jour, répartis sur 4 prises de 30 à 40 g.`, crea = '3 à 5 g de monohydrate par jour est la dose étudiée. À éviter sans avis médical en cas de souci rénal.';
  if (g === 'omni') return [['Protéines', P], ['Viande rouge', 'Reste sous 500 g par semaine et garde la charcuterie pour l’occasion.'], ['Poisson', 'Deux fois par semaine, dont un gras : saumon, sardine, maquereau.'], ['Fibres', 'Garde des légumineuses plusieurs fois par semaine, elles nourrissent aussi l’intestin.'], ['Créatine', crea]];
  return [['Protéines', P + ' Les protéines végétales sont un peu moins riches en leucine : vise le haut.'], ['Compléter', 'Légumineuse + céréale dans la journée suffit, pas besoin de les combiner à chaque repas.'], ['Vitamine B12', g === 'pesco' || d.o && d.l ? 'Œufs, laitages et poisson en apportent, parfois un peu juste. Un complément est une sécurité, à voir avec ton médecin.' : 'Indispensable en complément si tu manges peu ou pas de produits animaux.'], ['Fer', 'Citron, poivron ou kiwi avec les lentilles. Thé et café à distance des repas.'], ['Créatine', 'Les végétariens en ont moins en réserve. ' + crea], ['Oméga-3', g === 'pesco' ? 'Un poisson gras par semaine, plus noix, chia et huile de colza.' : 'Noix, chia, huile de colza tous les jours. L’huile d’algue apporte EPA et DHA.']];
}
function duoRow() {
  const d = duo();
  return `<section class="card"><div class="row"><div><h3>Easy way</h3><p class="mu">Un seul plat, deux portions.</p></div><button class="sw" role="switch" aria-checked="${!!d}" aria-label="Easy way" data-a="duo"></button></div>${d ? `<div class="row" style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><span>${her()} <span class="m mu">≈ ${nf(duoTarget(d).k)} kcal par jour</span></span><button class="btn" data-a="duocfg">Régler</button></div>` : ''}</section>`;
}
function duoForm() {
  const d = S.draft, f = (i, l, u, m = 'numeric') => `<label class="f">${l}<input id="d-${i}" inputmode="${m}" autocomplete="off" data-in="pf" data-n="${i}" value="${esc(d[i])}" placeholder="${u}"></label>`;
  return `<form id="df" novalidate><p class="mu" style="margin-bottom:24px">Tu cuisines le même plat. Fonte calcule la part de chacun et adapte les courses.</p>
  <fieldset><legend>Avec qui ?</legend>${f('name', 'Prénom, facultatif', 'Elle', 'text')}<div class="two">${f('birth', 'Année de naissance', '')}${f('height', 'Taille, cm', '')}${f('kg', 'Poids, kg', '', 'decimal')}${f('sport', 'Séances de sport par semaine', '0')}</div>
  <label class="f">Sexe<select id="d-sex" data-in="pf" data-n="sex">${[['f', 'Femme'], ['h', 'Homme'], ['', 'Non précisé']].map(([v, l]) => `<option value="${v}" ${d.sex === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></fieldset>
  <fieldset><legend>Son objectif</legend>${opts('goal', [['stable', 'Rester stable', 'Les calories qu’il lui faut, sans surplus'], ['leger', 'Perdre un peu', '10 % de moins, sans descendre trop bas']])}</fieldset>
  <fieldset><legend>Ses journées</legend>${opts('act', [['assis', 'Plutôt assises'], ['debout', 'Souvent debout'], ['physique', 'Physiques']])}</fieldset>
  <fieldset><legend>Repas partagés</legend><div class="chips w">${['pdj', 'dej', 'col', 'din'].map(s => `<button type="button" class="chip" data-a="pslot" data-i="${s}" aria-pressed="${!!d.slots[s]}">${SLOTS[s][0]}</button>`).join('')}</div></fieldset>
  <p id="derr" role="alert" style="margin-bottom:14px"></p><button class="btn full wide">Activer Easy way</button></form>`;
}
function saveDuo() {
  const d = S.draft, b = num(d.birth), h = num(d.height), kg = num(d.kg), sp = d.sport === '' ? 0 : num(d.sport), Y = new Date().getFullYear();
  const bad = !(b > Y - 100 && b <= Y - 18) ? 'Vérifie l’année de naissance (4 chiffres, 18 ans minimum).' : !(h >= 120 && h <= 230) ? 'Vérifie la taille, en centimètres.' : !(kg >= 35 && kg <= 250) ? 'Vérifie le poids, en kilos.' : !(sp >= 0 && sp <= 14) ? 'Vérifie le nombre de séances de sport.' : !Object.values(d.slots).some(Boolean) ? 'Choisis au moins un repas partagé.' : '';
  if (bad) { $('#derr').textContent = bad; return; }
  Store.set('duo', { ...d, name: String(d.name).trim().slice(0, 30), birth: b, height: h, kg, sport: sp, on: true }); S.draft = null; closeSheet(); draw(); toast('Easy way activé, courses pour deux.');
}
function dayPanel(k) {
  const s = session(k), t = doneSets(s) ? s.tpl : planFor(k), st = status(k), f = foodSum(food(k)), w = Store.get('w-' + k)?.kg, past = k <= today();
  const L = t && (s && doneSets(s) ? s.ex.map(e => ({ id: e.id, t: e.sets.filter(x => x.ok).map(x => (x.kg ? kgf(x.kg) + '×' : '') + x.r).join('  ') })) : buildSession(t, k).map(e => ({ id: e.id, t: `${e.n} × ${EX[e.id].r.join('-')}` })));
  return `<section class="paper" id="dp"><div class="row"><span>${cap(fmt(k, { weekday: 'long' }))}</span><span>${{ fait: 'Faite', prevu: 'Prévue', manque: 'Manquée', repos: 'Repos' }[st]}</span></div><p class="big" style="margin:18px 0 26px">${k.slice(8)}.${k.slice(5, 7)}</p>
  <h2>${t ? TPL[t].n : 'Rien de prévu'}</h2>${s?.end && doneSets(s) ? `<p style="margin-top:6px">${Math.max(1, Math.round((s.end - s.start) / 6e4))} min, ${nf(tonnage(s, k))} kg soulevés</p>` : ''}
  ${L ? `<ul class="lines" style="margin:18px 0">${L.map(e => `<li><span>${EX[e.id].n}</span><span class="m" style="text-align:right;white-space:pre-wrap">${e.t || '–'}</span></li>`).join('')}</ul>` : '<div style="height:20px"></div>'}
  <div class="chips w">${t && past ? `<button class="btn full" data-a="start" data-k="${k}">${doneSets(s) ? 'Ouvrir' : 'Noter la séance'}</button>` : ''}${t && !doneSets(s) ? `<button class="btn" data-a="move" data-k="${k}">Déplacer</button><button class="btn" data-a="unplan" data-k="${k}">Annuler</button>` : ''}${!t ? `<button class="btn" data-a="pick" data-k="${k}">Ajouter une séance</button>` : ''}</div>
  <ul class="lines" style="margin-top:24px"><li><span>Mangé</span><span class="m">${f.k ? `${nf(f.k)} kcal, ${nf(f.p)} g prot.` : '–'}</span></li>${past ? `<li><span>Poids</span><button class="m" style="min-height:44px;text-decoration:underline;text-underline-offset:4px" data-a="weigh" data-k="${k}">${w ? nf(w, 1) + ' kg' : 'Noter'}</button></li>` : ''}<li><span>Repas du jour</span><button style="min-height:44px;text-decoration:underline;text-underline-offset:4px" data-a="gocook" data-k="${k}">Voir</button></li></ul></section>`;
}
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const vegan = r => Object.keys(REC[r].i).every(i => !ING[i][6].a && i !== 'miel');
function recs() {
  const q = norm(S.q).trim(), L = Object.keys(REC).filter(r => REC[r].s !== 'x' && allowed(r) && (S.rec === 'tout' || S.rec === 'v' && vegan(r) || S.rec === 'an' && animal(r) || S.rec === 've' && !animal(r) || S.rec === 'b' && REC[r].b || S.rec === 'e' && REC[r].min <= 15 || S.rec.length === 1 && REC[r].s.includes(S.rec)) && (!q || norm(REC[r].n + ' ' + REC[r].min + ' min ' + Object.keys(REC[r].i).map(i => ING[i][0]).join(' ')).includes(q)));
  return L.map(r => { const m = macros(r); return `<button class="rec" data-a="recipe" data-r="${r}">${glyph(m)}<b>${REC[r].n}</b><span class="m mu">${nf(m.k)} kcal, <span class="g">${nf(m.p)} g</span><br>${REC[r].min} min</span></button>`; }).join('') || '<p class="mu">Aucune recette ne correspond. Essaie un seul ingrédient.</p>';
}

/* ---------- Séance ---------- */
function sesView() {
  const k = S.ses, s = session(k), n = s.ex.reduce((a, e) => a + e.sets.length, 0), d = doneSets(s);
  if (S.open == null || !s.ex[S.open]) S.open = Math.max(0, s.ex.findIndex(e => e.sets.some(x => !x.ok)));
  return `<div class="ses"><div class="top keep">${ib('x', 'close', 'Fermer')}<span class="m">${d}/${n} séries${s.end ? '' : ' <span class="mu" id="el"></span>'}</span>${ib('gear', 'sesmenu', 'Options')}</div>
  <h1 style="margin:10px 0 14px">${TPL[s.tpl].n}</h1><p class="mu" style="margin-bottom:26px">${CYCLE[cycleWeek(k)].d}</p>
  ${s.ex.map((e, i) => { const X = EX[e.id], ok = e.sets.length && e.sets.every(x => x.ok);
    if (i !== S.open) return `<section class="ex off"><button class="exh" data-a="open" data-i="${i}"><h2>${X.n}</h2><span class="m ${ok ? 'g' : 'mu'}">${ok ? 'fait ' : ''}${e.sets.filter(x => x.ok).length}/${e.sets.length}</span></button></section>`;
    const g = suggest(e.id, k), kg = e.sets.find(x => !x.ok)?.kg ?? e.sets.at(-1)?.kg, pl = X.bar && kg ? plates(kg, X.bar) : null;
    return `<section class="ex" id="cur"><div class="row" style="align-items:flex-start"><h2>${X.n}</h2><button class="btn" data-a="swap" data-i="${i}">Changer</button></div><p class="mu">${X.c}</p><p style="margin-top:10px"${g.up ? ' class="g"' : ''}>${g.why}</p>
    <div class="sets"><span></span><span class="mu" style="text-align:center">${X.pc ? 'lest, kg' : X.sec ? 'lest, kg' : 'kg'}</span><span class="mu" style="text-align:center">${X.sec ? 'secondes' : 'reps'}, ${X.r.join(' à ')}</span><span></span>${e.sets.map((x, j) => `<span class="m mu">${j + 1}</span><input id="k${i}-${j}" class="${x.ok ? 'ok' : ''}" inputmode="decimal" autocomplete="off" data-in="kg" data-i="${i}" data-j="${j}" value="${x.kg == null ? '' : kgf(x.kg).replace(/\s/g, '')}" placeholder="–" aria-label="Série ${j + 1}, kilos"><input id="r${i}-${j}" class="${x.ok ? 'ok' : ''}" inputmode="numeric" autocomplete="off" data-in="r" data-i="${i}" data-j="${j}" value="${x.r ?? ''}" placeholder="${g.r}" aria-label="Série ${j + 1}, ${X.sec ? 'secondes' : 'répétitions'}"><button class="tick" data-a="set" data-i="${i}" data-j="${j}" aria-pressed="${!!x.ok}" aria-label="Série ${j + 1} faite"></button>`).join('')}</div>
    <div class="row wrap"><span class="m mu" id="pl">${pl || ''}</span><span class="row"><button class="btn" data-a="less" data-i="${i}" aria-label="Retirer une série">− série</button><button class="btn" data-a="more" data-i="${i}" aria-label="Ajouter une série">+ série</button></span></div></section>`; }).join('')}
  <section class="ex stack"><button class="btn wide" data-a="addex">Ajouter un exercice</button>${s.end ? '' : `<button class="btn full wide" data-a="finish">Terminer la séance</button>`}</section><div style="height:70px"></div></div>`;
}
function newSets(id, n, k) { const g = suggest(id, k); return Array.from({ length: n }, () => ({ kg: g.kg, r: g.kg == null ? null : g.r, ok: false })); }
function startSession(k, tpl) {
  let s = session(k);
  if (!s || !doneSets(s) && tpl && s.tpl !== tpl) { tpl ||= planFor(k); s = { tpl, start: Date.now(), end: null, light: cycleWeek(k) === 3, ex: buildSession(tpl, k).map(e => ({ id: e.id, base: e.base, sets: newSets(e.id, e.n, k) })) }; Store.set('s-' + k, s); }
  else if (!doneSets(s) && !s.end) { s = clone(s); s.start = Date.now(); Store.set('s-' + k, s); }
  S.ses = k; S.open = null; closeSheet(); draw(); scrollTo(0, 0); wake();
}
const edit = f => { const s = clone(session(S.ses)); const r = f(s); Store.set('s-' + S.ses, s); return r; };
async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
function beep() { try { [0, .22, .44].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.18, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + t + .18); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .2); }); navigator.vibrate?.([120, 80, 120]); } catch {} }
function tick() {
  const el = $('#el'), s = S.ses && session(S.ses); if (el && s) { const m = Math.floor((Date.now() - s.start) / 6e4); el.textContent = m < 600 ? `, ${m} min` : ''; }
  const R = $('#rest'); if (!rest) { R.hidden = true; return; }
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  if (left <= 0) { rest = null; R.hidden = true; beep(); toast('Repos terminé. Série suivante.'); return; }
  if (R.hidden) { R.innerHTML = `<span class="big"></span><button class="btn" data-a="rest" data-n="-15">−15</button><button class="btn" data-a="rest" data-n="15">+15</button>${ib('x', 'rest', 'Passer le repos', 'data-n="0"')}<i></i>`; R.hidden = false; }
  R.firstChild.textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`; R.lastChild.style.width = pc(left, rest.n) + '%';
}
setInterval(tick, 500);

/* ---------- Profil ---------- */
const blank = () => ({ sex: '', birth: '', height: '', kg: '', goal: 'masse', act: 'assis', level: 'inter', days: [0, 1, 3, 4], diet: { o: true, l: true, w: true, p: false, m: false } });
const REG = [['vege', 'Végétarien', 'Ni viande ni poisson'], ['pesco', 'Avec poisson', 'Végétarien, avec du poisson certains jours'], ['omni', 'Avec viande et poisson', 'Environ deux dîners sur trois, le reste végétarien']];
const reg = d => d.m ? 'omni' : d.p ? 'pesco' : 'vege';
const opts = (name, list) => `<div class="opt">${list.map(([v, a, b]) => `<button type="button" data-a="pf" data-n="${name}" data-v="${v}" aria-pressed="${S.draft[name] === v}">${a}${b ? `<span>${b}</span>` : ''}</button>`).join('')}</div>`;
function form(first) {
  const d = S.draft, n = d.days.length, f = (i, l, u, m = 'numeric') => `<label class="f">${l}<input id="p-${i}" inputmode="${m}" autocomplete="off" data-in="pf" data-n="${i}" value="${esc(d[i])}" placeholder="${u}"></label>`;
  return `<form id="pf" novalidate><fieldset><legend>Ton objectif</legend>${opts('goal', [['masse', 'Prendre du muscle', 'Léger surplus, environ +8 % de calories'], ['recomp', 'Recomposition', 'Calories stables, plus de protéines'], ['seche', 'Perdre du gras', 'Environ −18 %, en gardant le muscle']])}</fieldset>
  <fieldset><legend>Tes jours de salle</legend><div class="d7">${DOW.map((x, i) => `<button type="button" data-a="pday" data-i="${i}" aria-pressed="${d.days.includes(i)}" aria-label="${x}">${x[0].toUpperCase()}</button>`).join('')}</div><p class="mu" id="sp" style="margin-top:12px">${n < 2 ? 'Choisis au moins 2 jours.' : `${n} séances : ${SPLITS[n].map(t => low(TPL[t].n)).join(', ')}.`}</p></fieldset>
  <fieldset><legend>Ton niveau</legend>${opts('level', [['debutant', 'Débutant', 'Moins d’un an de pratique régulière'], ['inter', 'Intermédiaire', 'Un à trois ans'], ['avance', 'Avancé', 'Plus de trois ans, plus de séries']])}</fieldset>
  <fieldset><legend>Ton corps</legend><div class="two">${f('birth', 'Année de naissance', '1998')}${f('height', 'Taille, cm', '178')}${first ? f('kg', 'Poids, kg', '72,5', 'decimal') : ''}<label class="f">Sexe<select id="p-sex" data-in="pf" data-n="sex"><option value="">Non précisé</option><option value="h" ${d.sex === 'h' ? 'selected' : ''}>Homme</option><option value="f" ${d.sex === 'f' ? 'selected' : ''}>Femme</option></select></label></div><p class="mu">Sert uniquement au calcul des calories.</p></fieldset>
  <fieldset><legend>Hors de la salle</legend>${opts('act', [['assis', 'Plutôt assis', 'Bureau, études'], ['debout', 'Souvent debout', 'Je marche beaucoup'], ['physique', 'Physique', 'Je porte, je bouge toute la journée']])}</fieldset>
  <fieldset><legend>Dans ton assiette</legend><div class="opt">${REG.map(([v, a, b]) => `<button type="button" data-a="reg" data-v="${v}" aria-pressed="${reg(d.diet) === v}">${a}<span>${b}</span></button>`).join('')}</div><p style="margin:18px 0 10px">Tu manges aussi</p><div class="chips w">${[['o', 'Œufs'], ['l', 'Laitages'], ['w', 'Protéine en poudre']].map(([i, l]) => `<button type="button" class="chip" data-a="pdiet" data-i="${i}" aria-pressed="${!!d.diet[i]}">${l}</button>`).join('')}</div></fieldset>
  <p id="err" role="alert" style="margin-bottom:14px"></p><button class="btn full wide">${first ? 'Créer mon programme' : 'Enregistrer'}</button></form>`;
}
function saveProfile() {
  const d = S.draft, b = num(d.birth), h = num(d.height), first = !profile(), kg = first ? num(d.kg) : 1, Y = new Date().getFullYear();
  const bad = d.days.length < 2 || d.days.length > 6 ? 'Choisis entre 2 et 6 jours de salle.' : !(b > Y - 100 && b <= Y - 14) ? 'Vérifie ton année de naissance (4 chiffres, 14 ans minimum).' : !(h >= 120 && h <= 230) ? 'Vérifie ta taille, en centimètres.' : first && !(kg >= 35 && kg <= 250) ? 'Vérifie ton poids, en kilos.' : '';
  if (bad) { $('#err').textContent = bad; return; }
  const o = profile() || { start: today() }, p = { ...o, ...d, birth: b, height: h }; delete p.kg;
  if (o.days && String(o.days) !== String(d.days)) p.since = today();
  if (first) Store.set('w-' + today(), { kg });
  const eats = d => ['o', 'l', 'w', 'p', 'm'].map(i => +!!d?.[i]).join(''), changed = !first && eats(o.diet) !== eats(p.diet);
  Store.set('profile', p); if (changed) { S.rec = 'tout'; Store.all('mp-').forEach(([m]) => m >= monday(today()) && remake(m, true)); }
  S.draft = null; try { localStorage.removeItem('fonte.draft'); } catch {}
  closeSheet(); draw(); scrollTo(0, 0); toast(first ? 'Programme créé. Au travail.' : 'Réglages enregistrés.');
}

/* ============ Feuilles ============ */
let back;
function openSheet(fn, paper) { if ($('#sheet').hidden) back = document.activeElement; sheet = { fn, paper }; drawSheet(); $('#sheet').hidden = false; document.body.style.overflow = 'hidden'; const e = $('#sheet > div'); e.scrollTop = 0; e.focus(); }
function drawSheet() { const [t, b] = sheet.fn(), y = $('#sheet > div')?.scrollTop || 0; $('#sheet').innerHTML = `<div class="${sheet.paper ? 'paper' : ''}" role="dialog" aria-modal="true" aria-label="${esc(t)}" tabindex="-1" style="outline:0"><div class="sh"><span class="mu">${esc(t)}</span>${ib('x', 'closesheet', 'Fermer')}</div>${b}</div>`; $('#sheet > div').scrollTop = y; }
function closeSheet() { if (!sheet) return; sheet = null; $('#sheet').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; back?.isConnected && back.focus({ preventScroll: true }); }

function recipeSheet(r, x, ctx) {
  let q = x || 1, y = ctx ? portion2(ctx.k, ctx.s, ctx.fresh ? r : null) : 0, y0 = y;
  const f = () => { const R = REC[r], m = macros(r, q); return [ctx ? SLOTS[ctx.s][0] : 'Recette', `<p class="big" style="font-size:46px;margin-bottom:22px">${R.n}</p>
    <div class="row m"><span>${R.min} min</span><span>${nf(m.k)} kcal</span></div><div class="bars" style="margin:14px 0 24px">${[['Protéines', m.p], ['Glucides', m.c], ['Lipides', m.f]].map(([a, b]) => `<div><span>${a}</span><br><b class="m">${nf(b)} g</b></div>`).join('')}</div>
    ${y ? `<div class="serve"><p style="margin-bottom:12px">Cuisine tout ensemble, puis sers :</p><div class="split"><i style="flex:${q}"><b>${Math.round(q / (q + y) * 100)} %</b>toi</i><i style="flex:${y}"><b>${100 - Math.round(q / (q + y) * 100)} %</b>${her()}</i></div><p class="m" style="margin-top:10px">${her()} : ${nf(macros(r, y).k)} kcal, ${nf(macros(r, y).p)} g de protéines</p></div>` : ''}<div class="row" style="margin-bottom:10px"><h2>${y ? 'Ma part' : 'Ingrédients'}</h2><span class="row" style="gap:2px"><button class="ib" data-a="q" data-n="-.25" aria-label="Moins">−</button><span class="m">${nf(q, 2).replace(/,?0+$/, '')} portion</span><button class="ib" data-a="q" data-n=".25" aria-label="Plus">+</button></span></div>${y ? `<div class="row" style="margin-bottom:22px"><h2>${her()}</h2><span class="row" style="gap:2px"><button class="ib" data-a="q" data-w="y" data-n="-.25" aria-label="Moins pour ${her()}">−</button><span class="m">${nf(y, 2).replace(/,?0+$/, '')} portion</span><button class="ib" data-a="q" data-w="y" data-n=".25" aria-label="Plus pour ${her()}">+</button></span></div><h2 style="margin-bottom:10px">À cuisiner pour deux</h2>` : ''}
    <ul class="lines">${Object.keys(R.i).map(i => `<li><span>${cap(ING[i][0])}</span><span class="m">${qty(i, R.i[i] * (q + y))}</span></li>`).join('')}</ul>
    <h2 style="margin:26px 0 10px">Préparation</h2><ol class="steps">${R.d.map((d, i) => `<li><span class="m">${i + 1}</span><span>${d}</span></li>`).join('')}</ol>${R.tip ? `<p style="margin-top:14px">${R.tip}</p>` : ''}${R.b ? '<p style="margin-top:10px">Se garde 2 à 3 jours au frigo.</p>' : ''}
    <div class="stack" style="margin-top:24px">${ctx ? `<button class="btn full wide" data-a="usemeal">${ctx.fresh ? 'Mettre au menu' : y ? 'Garder ces portions' : 'Garder cette portion'}</button>${ctx.fresh ? '' : `<button class="btn wide" data-a="altmeal">Choisir un autre plat</button>`}` : `<button class="btn full wide" data-a="ateit">J’en ai mangé aujourd’hui</button><button class="btn wide" data-a="toplan">Mettre au menu</button>`}</div>`]; };
  openSheet(f, true);
  const lim = v => Math.min(4, Math.max(.25, v));
  sheet.q = (n, w) => { if (w) y = lim(y + n); else q = lim(q + n); drawSheet(); };
  sheet.use = () => { setMeal(ctx.k, ctx.s, r, q, y !== y0 ? y : ctx.fresh ? 0 : meals(ctx.k)[ctx.s].y); closeSheet(); draw(); toast('Menu mis à jour.'); };
  sheet.alt = () => altSheet(ctx.k, ctx.s);
  sheet.ate = () => { const f = clone(food(today())); f.extra.push({ n: REC[r].n, ...macros(r, q) }); Store.set('f-' + today(), f); closeSheet(); draw(); toast('Ajouté à l’assiette du jour.'); };
  sheet.plan = () => { openSheet(() => ['Mettre au menu', `<h2 style="margin-bottom:16px">Quel repas ?</h2><div class="lines">${Array.from({ length: 7 }, (_, i) => add(today(), i)).flatMap(k => Object.keys(SLOTS).filter(s => REC[r].s.includes(SLOTS[s][1])).map(s => `<button data-a="planat" data-k="${k}" data-s="${s}"><span>${cap(fmt(k, { weekday: 'long', day: 'numeric' }))}</span><span class="mu">${SLOTS[s][0]}</span></button>`)).join('')}</div>`]); sheet.planat = (k, s) => { setMeal(k, s, r, q); closeSheet(); draw(); toast('Ajouté au menu.'); }; };
}
/* Nouvelle semaine de menus, sans toucher aux jours passés ou entamés, ni (keep) à ceux dont les courses sont faites. */
function remake(mon, keep) {
  const w = week(mon), n = makeWeek(mon, (w.seed || 0) + 1), got = keep ? Store.all('t-').filter(([, t]) => t.done).flatMap(([k]) => isTrip(k) ? tripDays(k) : []) : [];
  for (let i = 0; i < 7; i++) { const k = add(mon, i); if (k < today() || Object.keys(food(k).eaten).length || got.includes(k)) n.days[i] = clone(w.days[i]); }
  Store.set('mp-' + mon, n);
}
function setMeal(k, s, r, x, y) { const m = monday(k), w = clone(week(m)); w.days[dow(k)][s] = y ? { r, x, y } : { r, x }; Store.set('mp-' + m, w); const f = clone(food(k)); if (f.eaten[s]) { f.eaten[s] = { n: REC[r].n, ...macros(r, x) }; Store.set('f-' + k, f); } }
function altSheet(k, s) {
  const cur = meals(k)[s].r, goal = macros(cur, meals(k)[s].x).k;
  openSheet(() => ['Choisir un autre plat', `<h2 style="margin-bottom:14px">${SLOTS[s][0]}, ${fmt(k, { weekday: 'long' })}</h2>${pool(s).filter(r => r !== cur).map(r => { const m = macros(r, q25(goal / macros(r).k)); return `<div class="meal" style="grid-template-columns:44px 1fr"><button data-a="alt" data-r="${r}">${glyph(m)}<span class="t"><b>${REC[r].n}</b><span class="m">${nf(m.k)} kcal, ${nf(m.p)} g, ${REC[r].min} min</span></span></button></div>`; }).join('')}`]);
  sheet.pick = r => recipeSheet(r, q25(goal / macros(r).k), { k, s, fresh: 1 });
}
function numSheet(title, fields, save, note = '', del) {
  openSheet(() => [title, `<form id="nf" novalidate>${fields.map(([i, l, v, t]) => `<label class="f">${l}<input id="n-${i}" name="${i}" ${t ? 'type="text"' : 'inputmode="decimal"'} autocomplete="off" value="${esc(v ?? '')}"></label>`).join('')}${note ? `<p class="mu" style="margin-bottom:18px">${note}</p>` : ''}<p id="nerr" role="alert" style="margin-bottom:10px"></p><button class="btn full wide">Enregistrer</button>${del ? '<button type="button" class="btn wide" style="margin-top:12px" data-a="ndel">Effacer cette pesée</button>' : ''}</form>`]);
  sheet.save = save; sheet.del = del; $('#nf input').focus();
}
function exPicker(title, cb, first = []) {
  let q = ''; const list = () => { const n = norm(q), a = [...first, ...Object.keys(EX).filter(i => !first.includes(i))]; return a.filter(i => !n || norm(EX[i].n + ' ' + MUSCLES[EX[i].m]).includes(n)).map(i => `<button data-a="ex" data-v="${i}"><span>${EX[i].n}</span><span class="mu">${first.includes(i) ? 'équivalent' : MUSCLES[EX[i].m]}</span></button>`).join(''); };
  openSheet(() => [title, `<input type="search" id="xq" data-in="xq" placeholder="Exercice ou muscle" aria-label="Chercher un exercice"><div class="lines" id="xl" style="margin-top:14px">${list()}</div>`]);
  sheet.q2 = v => { q = v; $('#xl').innerHTML = list(); }; sheet.ex = cb;
}

/* ============ Actions ============ */
const A = {
  close() { S.ses = null; rest = null; lock?.release?.().catch(() => {}); lock = null; draw(); scrollTo(0, 0); },
  closesheet: closeSheet,
  start: d => startSession(d.k),
  pick: d => openSheet(() => ['Quelle séance ?', `<h2 style="margin-bottom:14px">${cap(fmt(d.k, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><div class="lines">${Object.keys(TPL).map(t => `<button data-a="picked" data-k="${d.k}" data-v="${t}"><span>${TPL[t].n}</span><span class="mu">${TPL[t].ex.length ? [...new Set(TPL[t].ex.map(e => MUSCLES[EX[e[0]].m]))].slice(0, 2).join(', ') : 'à composer'}</span></button>`).join('')}</div>`]),
  picked(d) { Store.set('o-' + d.k, { tpl: d.v }); if (d.k === today()) startSession(d.k, d.v); else { closeSheet(); draw(); toast('Séance ajoutée.'); } },
  unplan(d) { Store.set('o-' + d.k, { tpl: null }); draw(); toast('Séance annulée.'); },
  move: d => openSheet(() => ['Déplacer la séance', `<h2 style="margin-bottom:14px">${TPL[planFor(d.k)].n}</h2><div class="lines">${Array.from({ length: 7 }, (_, i) => add(monday(d.k), i)).filter(x => x !== d.k && !doneSets(session(x))).map(x => `<button data-a="moved" data-k="${d.k}" data-to="${x}"><span>${cap(fmt(x, { weekday: 'long', day: 'numeric' }))}</span><span class="mu">${planFor(x) ? 'échanger avec ' + low(TPL[planFor(x)].n) : 'libre'}</span></button>`).join('')}</div>`]),
  moved(d) { const a = planFor(d.k), b = planFor(d.to); Store.set('o-' + d.k, { tpl: b }); Store.set('o-' + d.to, { tpl: a }); S.sel = d.to; closeSheet(); draw(); toast('Séance déplacée.'); },
  day(d) { S.sel = d.k; draw(); if (innerWidth < 1000) $('#dp').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },
  mo(d) { const [y, m] = S.month.split('-').map(Number), x = new Date(y, m - 1 + +d.n, 1, 12); S.month = key(x).slice(0, 7); S.sel = S.month === today().slice(0, 7) ? today() : S.month + '-01'; draw(); },
  cook(d) { S.cook = d.v; draw(); }, rec(d) { S.rec = d.v; draw(); },
  wk(d) { S.mon = add(S.mon, +d.n); S.cd = add(S.cd, +d.n); draw(); }, cd(d) { S.cd = d.k; draw(); },
  gocook(d) { S.cd = d.k; S.mon = monday(d.k); S.cook = 'semaine'; location.hash = 'cuisine'; },
  meal: d => recipeSheet(meals(d.k)[d.s].r, meals(d.k)[d.s].x, d), recipe: d => recipeSheet(d.r),
  q: d => sheet.q(+d.n, d.w), usemeal: () => sheet.use(), altmeal: () => sheet.alt(), alt: d => sheet.pick(d.r), ateit: () => sheet.ate(), toplan: () => sheet.plan(), planat: d => sheet.planat(d.k, d.s),
  eat(d) { const m = monday(d.k); if (!Store.get('mp-' + m)) Store.set('mp-' + m, clone(week(m))); const f = clone(food(d.k)), e = meals(d.k)[d.s]; if (f.eaten[d.s]) delete f.eaten[d.s]; else f.eaten[d.s] = { n: REC[e.r].n, ...macros(e.r, e.x) }; Store.set('f-' + d.k, f); draw(); },
  addfood: d => numSheet('Ajouter autre chose', [['n', 'Quoi ?', '', 1], ['k', 'Calories, kcal', ''], ['p', 'Protéines, g', ''], ['c', 'Glucides, g', ''], ['f', 'Lipides, g', '']], v => { const k = num(v.k), n = v.n.trim(); if (!n || !(k >= 0 && k < 6000)) return 'Il faut au moins un nom et des calories.'; const f = clone(food(d.k)); f.extra.push({ n: n.slice(0, 60), k, p: Math.max(0, num(v.p) || 0), c: Math.max(0, num(v.c) || 0), f: Math.max(0, num(v.f) || 0) }); Store.set('f-' + d.k, f); }, 'Seuls le nom et les calories sont obligatoires.'),
  unextra(d) { const f = clone(food(d.k)); f.extra.splice(+d.i, 1); Store.set('f-' + d.k, f); draw(); },
  regen() { remake(S.mon); draw(); toast('Nouvelle semaine. Les jours déjà mangés n’ont pas bougé.'); },
  mealcfg: () => A.settings(),
  account() { openSheet(() => ['Compte', `<form id="af"><h2 style="margin-bottom:18px">Synchroniser iPhone et Mac</h2><label class="f">E-mail<input id="a-mail" type="email" name="email" autocomplete="username" autocapitalize="none" value="${esc(AC.last)}"></label><label class="f">Mot de passe<input id="a-pass" type="password" name="password" autocomplete="current-password"></label><p id="aerr" role="alert" style="margin-bottom:12px"></p><div class="stack"><button class="btn full wide">Se connecter</button><button type="button" class="btn wide" data-a="signup">Créer un compte</button><button type="button" class="btn wide" style="border:0" data-a="forgot">Mot de passe oublié</button></div></form>`]); $('#af').noValidate = true; $('#a-mail').focus(); },
  signup: () => acc('signup'), forgot: () => acc('reset'),
  async syncnow() { const ok = await AC.sync(); toast(ok ? 'Tout est à jour.' : 'Pas de connexion. Tes données partiront dès que possible.'); if (!sheet) draw(); },
  async logout() { await AC.logout(); closeSheet(); draw(); toast('Déconnecté. Tes données restent sur cet appareil.'); },
  async copylist(d) { const t = shopping(tripMeals(d.k, S.scope)).map(([r, x]) => [r, x.filter(([i]) => !got(d.k, S.scope, i))]).filter(x => x[1].length).map(([r, x]) => r + '\n' + x.map(([i, g]) => `- ${ING[i][0]} : ${qty(i, g, 1)}`).join('\n')).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Liste copiée. Colle-la dans Notes ou Rappels.'); } catch { toast('La copie a été refusée par le navigateur.'); } },
  calmode(d) { S.cal = d.v; S.scope = 'all'; draw(); },
  scope(d) { S.scope = d.v; draw(); },
  tripgo(d) { S.trip = d.k; S.scope = 'all'; draw(); },
  tripset(d) { const o = clone(trip(d.k)); o.on = d.v === '1'; Store.set('t-' + d.k, o); S.scope = 'all'; draw(); toast(o.on ? 'Courses ajoutées au calendrier.' : 'Courses retirées de ce jour.'); },
  tripdone(d) { keepWeeks(d.k); const o = clone(trip(d.k)); o.done = !o.done; Store.set('t-' + d.k, o); draw(); toast(o.done ? 'Courses faites.' : 'Courses rouvertes.'); },
  shopday(d) { const p = clone(profile()), i = +d.i, a = p.shop || [5]; p.shop = a.includes(i) ? a.filter(x => x !== i) : [...a, i].sort(); Store.set('profile', p); draw(); },
  goshop(d) { S.cal = 'courses'; S.sel = d.k; S.month = d.k.slice(0, 7); S.scope = 'all'; location.hash = 'calendrier'; },
  duo() { const d = Store.get('duo'); if (!d?.height) return A.duocfg(); Store.set('duo', { ...clone(d), on: !d.on }); draw(); toast(d.on ? 'Easy way coupé, courses pour toi seul.' : 'Easy way activé, courses pour deux.'); },
  duocfg() { S.draft = { name: '', sex: 'f', birth: '', height: '', kg: '', goal: 'stable', act: 'assis', sport: '', slots: { pdj: true, dej: true, col: false, din: true }, ...clone(Store.get('duo') || {}) }; openSheet(() => ['Easy way', duoForm()]); },
  pslot(d) { S.draft.slots[d.i] = !S.draft.slots[d.i]; redraft(); },
  weigh(d) { const k = d.k || today(), w = Store.get('w-' + k)?.kg; numSheet(k === today() ? 'Pesée du jour' : 'Pesée du ' + fmt(k, { day: 'numeric', month: 'long' }), [['kg', 'Poids, kg', w ? kgf(w) : '']], v => { const n = num(v.kg); if (!(n >= 35 && n <= 250)) return 'Entre un poids en kilos, par exemple 72,4.'; Store.set('w-' + k, { kg: n }); }, 'Le matin, à jeun. Une pesée isolée varie d’un kilo ou plus : regarde la tendance.', w && weights().length > 1 ? () => Store.set('w-' + k, null) : null); },
  ndel() { sheet.del(); closeSheet(); draw(); },
  range(d) { S.range = +d.n; draw(); },
  adapt() { const p = clone(profile()); p.adapt = !p.adapt; Store.set('profile', p); draw(); toast('Objectifs recalculés.'); },
  open(d) { S.open = +d.i; draw(); $('#cur').scrollIntoView({ block: 'nearest' }); },
  set(d) {
    const i = +d.i, j = +d.j, x = session(S.ses).ex[i].sets[j], X = EX[session(S.ses).ex[i].id];
    if (!x.ok && x.kg == null && !X.pc && !X.sec) { $(`#k${i}-${j}`).focus(); toast('Note d’abord la charge.'); return; }
    audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
    const all = edit(s => { const y = s.ex[i].sets[j]; y.ok = !y.ok; if (y.ok) { y.r ||= suggest(s.ex[i].id, S.ses).r; y.kg ??= 0; } return s.ex[i].sets.every(z => z.ok); });
    const s = session(S.ses);
    if (!x.ok) { if (!s.end && S.ses === today()) { rest = { n: X.t, end: Date.now() + X.t * 1000 }; $('#rest').hidden = true; } if (all) { const nx = s.ex.findIndex((e, n) => n > i && e.sets.some(z => !z.ok)); if (nx >= 0) S.open = nx; } } else rest = null;
    draw(); tick();
  },
  more(d) { edit(s => { const a = s.ex[+d.i].sets, l = a.at(-1); a.push({ kg: l?.kg ?? null, r: l?.r ?? null, ok: false }); }); draw(); },
  less(d) { edit(s => { s.ex[+d.i].sets.length > 1 && s.ex[+d.i].sets.pop(); }); draw(); },
  rest(d) { if (+d.n) { rest.end += d.n * 1000; rest.n = Math.max(rest.n, (rest.end - Date.now()) / 1000); } else rest = null; tick(); },
  swap(d) { const i = +d.i, e = session(S.ses).ex[i]; exPicker('Remplacer', id => { edit(s => { /* Les séries déjà faites restent sur l'ancien exercice. */
    const n = s.ex[i], ok = n.sets.filter(x => x.ok), left = Math.max(1, n.sets.length - ok.length);
    if (ok.length) { s.ex.splice(i + 1, 0, { id, sets: newSets(id, left, S.ses) }); n.sets = ok; S.open = i + 1; } else { n.sets = newSets(id, left, S.ses); n.id = id; } }); if (e.base) { const p = clone(profile()); (p.swaps ||= {})[e.base] = id; Store.set('profile', p); } closeSheet(); draw(); toast('Remplacé, aussi pour les prochaines séances.'); }, EX[e.id].alt); },
  addex() { exPicker('Ajouter un exercice', id => { edit(s => { s.ex.push({ id, sets: newSets(id, 3, S.ses) }); S.open = s.ex.length - 1; }); closeSheet(); draw(); $('#cur').scrollIntoView({ block: 'center' }); }); },
  ex: d => sheet.ex(d.v),
  finish() {
    const k = S.ses; if (!doneSets(session(k))) { toast('Coche au moins une série avant de terminer.'); return; }
    edit(s => { s.end = Date.now(); if (k !== today()) s.end = s.start + minutes(s.ex.map(e => ({ id: e.id, n: e.sets.length }))) * 6e4; });
    const s = session(k), R = records(k, s); rest = null; A.close();
    openSheet(() => ['Séance terminée', `<p class="big" style="margin:8px 0 6px">${nf(tonnage(s, k))}<span style="font-size:22px;letter-spacing:0"> kg</span></p><p>soulevés en ${doneSets(s)} séries et ${Math.max(1, Math.round((s.end - s.start) / 6e4))} min.</p><h2 style="margin:30px 0 10px">${R.length ? R.length + ' record' + (R.length > 1 ? 's' : '') : 'Pas de record aujourd’hui'}</h2>${R.length ? `<ul class="lines">${R.map(r => `<li><span>${EX[r.id].n}</span><span class="m">${nf(r.v, 1)} kg (+${nf(r.v - r.was, 1)})</span></li>`).join('')}</ul><p style="margin-top:10px">Charge maximale estimée sur une répétition.</p>` : '<p>Normal : on progresse d’une rep ou d’un petit disque à la fois.</p>'}<p style="margin:24px 0">Mange 30 à 40 g de protéines dans les prochaines heures.</p><button class="btn full wide" data-a="closesheet">Fermer</button>`], true);
  },
  sesmenu: () => openSheet(() => ['Séance', `<div class="lines"><button data-a="delses"><span>Supprimer cette séance</span><span class="mu">charges et reps perdues</span></button></div>`]),
  delses(d, b) { if (armed !== 'ses') { armed = 'ses'; b.innerHTML = '<span>Toucher encore pour supprimer</span>'; setTimeout(() => armed = null, 4000); return; } armed = null; Store.set('s-' + S.ses, null); closeSheet(); A.close(); toast('Séance supprimée.'); },
  settings() { S.draft = clone({ ...blank(), ...profile() }); openSheet(() => ['Réglages', `${form(false)}<h2 style="margin:36px 0 10px">Mes données</h2>${AC.on ? cloudBox() : ''}<p class="mu" style="margin-bottom:14px"${AC.on ? ' hidden' : ''}>${Store.status === 'sync' ? 'Synchronisées sur ton compte : iPhone et Mac affichent la même chose.' : Store.status === 'attente' ? 'Enregistrées ici, en attente de connexion.' : 'Enregistrées sur cet appareil uniquement. Exporte-les de temps en temps.'}</p><div class="stack"><button class="btn wide" data-a="export">Exporter une sauvegarde</button><label class="btn wide">Importer une sauvegarde<input type="file" id="imp" data-in="imp" accept=".json,application/json" style="position:absolute;opacity:0;width:1px"></label></div>`]); },
  async export() { const n = `fonte-${today()}.json`, t = Store.dump(); try { if (window.claude?.use) { const d = await claude.use('downloads'); if (!d) throw 0; await d.save({ filename: n, data: t }); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = n; a.click(); } } catch { try { await navigator.clipboard.writeText(t); toast('Sauvegarde copiée dans le presse-papiers.'); } catch { toast('L’export n’a pas abouti.'); } } },
  pf(d) { S.draft[d.n] = d.v; redraft(); }, reg(d) { S.draft.diet.p = d.v !== 'vege'; S.draft.diet.m = d.v === 'omni'; redraft(); }, pdiet(d) { S.draft.diet[d.i] = !S.draft.diet[d.i]; redraft(); },
  pday(d) { const a = S.draft.days, i = +d.i, n = a.indexOf(i); if (n < 0) { if (a.length > 5) return toast('Garde au moins un jour de repos.'); a.push(i); } else a.splice(n, 1); a.sort(); redraft(); },
};
const syncText = () => ({ sync: 'À jour sur tous tes appareils.', attente: `En attente de connexion${AC.pending ? `, ${AC.pending} élément${AC.pending > 1 ? 's' : ''} à envoyer` : ''}.`, local: 'Connexion en cours…' })[Store.status];
const cloudBox = () => AC.email
  ? `<p>${esc(AC.email)}</p><p class="mu" id="sy" style="margin-bottom:14px">${syncText()}</p><div class="chips w" style="margin-bottom:12px"><button class="btn" data-a="syncnow">Synchroniser</button><button class="btn" data-a="logout">Se déconnecter</button></div>`
  : `<p class="mu" style="margin-bottom:14px">Connecte-toi pour retrouver les mêmes données sur iPhone et Mac.</p><button class="btn full wide" style="margin-bottom:12px" data-a="account">Se connecter</button>`;
const ERR = { offline: 'Pas de connexion au serveur. Réessaie avec du réseau.', full: 'Plus de place sur cet appareil pour changer de compte.', invalid_credentials: 'E-mail ou mot de passe incorrect.', email_not_confirmed: 'Ouvre d’abord le lien reçu par e-mail, puis reconnecte-toi.', user_already_exists: 'Ce compte existe déjà. Connecte-toi.', email_exists: 'Ce compte existe déjà. Connecte-toi.', weak_password: 'Mot de passe trop faible : 8 caractères minimum.', signup_disabled: 'Les inscriptions sont fermées sur ce projet.', over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessaie dans une heure.', email_address_not_authorized: 'Supabase refuse d’écrire à cette adresse. Utilise celle de ton compte Supabase.', email_address_invalid: 'Vérifie l’adresse e-mail.', validation_failed: 'Vérifie l’adresse e-mail.', same_password: 'Choisis un mot de passe différent de l’ancien.' };
const errText = e => ERR[e?.code] || (/fetch|network|load failed/i.test(e?.message) ? ERR.offline : 'Le serveur a refusé la demande. Réessaie dans un instant.');
async function acc(what) {
  const e = $('#a-mail').value.trim(), p = $('#a-pass').value, m = $('#aerr'), say = t => m.isConnected && (m.textContent = t);
  if (!/^\S+@\S+\.\S+$/.test(e)) return say('Entre ton adresse e-mail.');
  if (what !== 'reset' && p.length < 8) return say('Le mot de passe fait au moins 8 caractères.');
  const B = document.querySelectorAll('#af button'); B.forEach(b => b.disabled = true); say('Un instant…');
  try {
    if (what === 'reset') { await AC.reset(e); say('E-mail envoyé. Ouvre le lien pour choisir un nouveau mot de passe.'); }
    else if (what === 'signup' && !await AC.signup(e, p)) say('Compte créé. Ouvre le lien reçu par e-mail, puis reviens te connecter ici.');
    else { const ok = what === 'signup' || await AC.login(e, p); closeSheet(); draw(); scrollTo(0, 0); toast(ok ? 'Connecté. Tes données sont synchronisées.' : 'Connecté, mais la synchronisation n’a pas abouti.'); }
  } catch (x) { say(errText(x)); }
  B.forEach(b => b.disabled = false);
}
document.addEventListener('sync', () => { const e = $('#sy'); if (e) e.textContent = syncText(); });
document.addEventListener('recovery', () => { openSheet(() => ['Nouveau mot de passe', `<form id="rf" novalidate><label class="f">Nouveau mot de passe<input id="r-pass" type="password" autocomplete="new-password"></label><p id="rerr" role="alert" style="margin-bottom:12px"></p><button class="btn full wide">Enregistrer</button></form>`]); });
function redraft() { try { if (!profile()) localStorage.setItem('fonte.draft', JSON.stringify(S.draft)); } catch {} const f = document.activeElement?.dataset, id = f && Object.entries(f).map(([a, v]) => `[data-${a}="${v}"]`).join(''); if (sheet) drawSheet(); else draw(); id && $(`#pf ${id}, #df ${id}`)?.focus({ preventScroll: true }); }

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const b = e.target.closest('[data-a]'); if (!b) return; if (b.type !== 'submit' && b.form && !b.dataset.a) return;
  e.preventDefault(); const h = b.closest('#v') && scrollY; A[b.dataset.a](b.dataset, b); if (h && ['eat', 'set', 'range', 'rec', 'cd', 'more', 'less', 'unextra', 'pf', 'pday', 'pdiet', 'reg', 'scope', 'shopday', 'tripset', 'tripdone', 'duo'].includes(b.dataset.a) && b.dataset.a !== 'set') scrollTo(0, h);
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d.in) return;
  if (d.in === 'q') { S.q = t.value; $('#recs').innerHTML = recs(); }
  if (d.in === 'xq') sheet.q2(t.value);
  if (d.in === 'pf') { S.draft[d.n] = t.value; try { if (!profile()) localStorage.setItem('fonte.draft', JSON.stringify(S.draft)); } catch {} }
  if (d.in === 'buy') { keepWeeks(d.k); const o = clone(trip(d.k)); (o.c ||= {})[S.scope + ':' + d.i] = t.checked; Store.set('t-' + d.k, o); $('#bn').textContent = document.querySelectorAll('.buy input:checked').length + '/' + document.querySelectorAll('.buy input').length; }
  if (d.in === 'kg' || d.in === 'r') {
    const i = +d.i, j = +d.j, v = t.value === '' ? null : num(t.value); if (v == null && t.value !== '' || v < 0 || v > 999) return;
    /* La charge se recopie sur les séries suivantes pas encore faites. */
    edit(s => { const a = s.ex[i].sets, old = a[j].kg; a[j][d.in] = d.in === 'r' && v != null ? Math.round(v) : v; if (d.in === 'kg') a.forEach((x, n) => { if (n > j && !x.ok && x.kg === old) { x.kg = v; $(`#k${i}-${n}`).value = t.value; } }); });
    const X = EX[session(S.ses).ex[i].id]; if (d.in === 'kg' && X.bar) $('#pl').textContent = v && plates(v, X.bar) || '';
  }
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (d.in === 'lift') { S.lift = t.value; draw(); }
  if (d.in === 'imp' && t.files[0]) { try { const n = Store.restore(await t.files[0].text()); closeSheet(); draw(); toast(`Sauvegarde importée, ${n} éléments.`); } catch { toast('Ce fichier n’est pas une sauvegarde Fonte.'); } }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'pf') return saveProfile();
  if (e.target.id === 'df') return saveDuo();
  if (e.target.id === 'af') return acc('login');
  if (e.target.id === 'rf') { const p = $('#r-pass').value; if (p.length < 8) { $('#rerr').textContent = ERR.weak_password; return; } AC.password(p).then(() => { closeSheet(); toast('Mot de passe changé.'); }, x => { const m = $('#rerr'); if (m) m.textContent = errText(x); }); return; }
  if (e.target.id === 'nf') { const err = sheet.save(Object.fromEntries(new FormData(e.target))); if (err) $('#nerr').textContent = err; else { closeSheet(); draw(); toast('Enregistré.'); } }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheet) closeSheet();
  if (e.key === 'Tab' && sheet) { const f = [...$('#sheet').querySelectorAll('button,input,select')].filter(x => x.offsetParent); if (e.shiftKey ? document.activeElement === f[0] : document.activeElement === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); } }
  if (e.key === 'Enter' && e.target.dataset?.in === 'r') { e.target.blur(); A.set(e.target.dataset); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S.ses) wake(); tick(); if (S.day !== today()) { S.day = today(); if (!sheet && !S.ses) draw(); } });

/* ============ Rendu ============ */
function draw() {
  const p = profile(), v = $('#v'); document.body.classList.toggle('solo', !p || !!S.ses); document.body.dataset.tab = S.tab;
  if (!p) { S.draft ||= blank(); v.innerHTML = `<div class="onb"><section class="paper hd"><canvas aria-hidden="true"></canvas>${logo}<p style="font-size:21px;line-height:1.25;max-width:26ch;letter-spacing:-.02em">Tes séances, tes repas, tes progrès. Quelques réglages et la semaine se construit.</p></section><section class="card">${AC.on && !AC.email ? '<div class="row wrap" style="margin-bottom:28px"><span class="mu">Déjà un compte Fonte ?</span><button class="btn" data-a="account">Se connecter</button></div>' : ''}${form(true)}</section></div>`; paint(); return; }
  if (S.ses && !session(S.ses)) S.ses = null;
  v.innerHTML = S.ses ? sesView() : `<header class="top">${logo}${ib('gear', 'settings', 'Réglages')}</header>${V[S.tab]()}`;
  $('#tabs').innerHTML = `<div>${Object.entries(TABS).map(([k, n]) => `<a href="#${k}" ${k === S.tab ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</div>`;
  const mon = monday(today()), wk = Array.from({ length: 7 }, (_, i) => status(add(mon, i))), dn = wk.filter(x => x === 'fait').length, sup = { calendrier: `[${dn}/${wk.filter(x => x !== 'repos').length}]`, cuisine: `[${Object.keys(REC).filter(r => REC[r].s !== 'x' && allowed(r)).length}]` }, D = new Date(), h = (D.getHours() % 12 + D.getMinutes() / 60) * 30, mi = D.getMinutes() * 6;
  $('#side').innerHTML = `${logo}<span class="mu">Menu</span><hr>${Object.entries(TABS).map(([k, n]) => `<a href="#${k}" ${k === S.tab ? 'aria-current="page"' : ''}>${n}${sup[k] ? `<sup>${sup[k]}</sup>` : ''}</a>`).join('')}<div style="height:36px"></div><button data-a="settings" style="min-height:44px">Réglages</button><hr><div class="ck"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19"/><path d="M20 20V11" transform="rotate(${h} 20 20)"/><path d="M20 20V6" transform="rotate(${mi} 20 20)"/></svg><span class="m">${cap(fmt(today(), { weekday: 'long' }))}<br><span class="mu">${fmt(today(), { day: 'numeric', month: 'long' })}</span></span></div>`;
  paint(); tick();
}
function paint() {
  const h = $('.hero'); if (h) ink($('canvas', h), $('.map', h), volume(monday(today())));
  const o = $('.onb .hd'); if (o) { const v = {}; for (const m in MUSCLES) v[m] = { p: 14, d: { pecs: 12, quadri: 3, fessiers: 5 }[m] || 0 }; for (const m of ['epaules', 'biceps', 'triceps', 'abdos', 'dos']) v[m].p = 0; ink($('canvas', o), o, v); }
  const from = add(today(), -S.range), cw = $('#cw'), cl = $('#cl');
  if (cw) curve(cw, trend(weights()).filter(p => p.k >= from), weights().filter(p => p.k >= from), 'kg');
  if (cl) curve(cl, strength()[$('#lift').value], null, 'kg');
}
let lw = 0, rt; const ro = new ResizeObserver(() => { if (innerWidth !== lw) { lw = innerWidth; clearTimeout(rt); rt = setTimeout(paint, 80); } }); ro.observe(document.body);
function route() { const h = location.hash.slice(1); if (TABS[h]) { const c = h !== S.tab; S.tab = h; if (S.ses) { S.ses = null; rest = null; } closeSheet(); draw(); if (c) scrollTo(0, 0); } }
addEventListener('hashchange', route);
let late; const typing = () => sheet || /INPUT|SELECT/.test(document.activeElement?.tagName);
Store.on(remote => { if (remote && booted) { if (typing() && profile()) late = 1; else draw(); } });
document.addEventListener('focusout', () => setTimeout(() => { if (late && !typing()) { late = 0; draw(); } }, 50));

let booted = false;
async function boot() {
  const hot = window.claude?.hot, go = d => { if (d?.S) { for (const k of ['cal', 'scope', 'trip', 'tab', 'sel', 'month', 'cook', 'mon', 'cd', 'rec', 'range', 'ses', 'open']) if (k in d.S) S[k] = d.S[k]; if (d.S.draft && !profile()) S.draft = d.S.draft; } };
  hot?.snapshot?.(() => ({ S }));
  go(hot?.data); hot?.ready?.(d => { go(d); if (booted && !sheet) draw(); });
  const h = location.hash.slice(1); if (TABS[h]) S.tab = h; S.day = today();
  const c = Store.connect(); if (!profile()) await c;
  if (!profile() && !S.draft) { S.draft = blank(); try { S.draft = { ...S.draft, ...JSON.parse(localStorage.getItem('fonte.draft') || '{}') }; } catch {} }
  booted = true; draw(); document.fonts?.ready.then(paint);
  navigator.storage?.persist?.().catch(() => {});
  if (!window.claude && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
}
