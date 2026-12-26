/* Stockage : cache local d'abord (hors ligne), synchronisé avec la base privée de l'artifact Claude,
   ou avec Supabase quand js/config.js est rempli et qu'un compte est connecté.
   Chaque document : { t: horodatage, d: données | null }. Le plus récent gagne. */
const Store = (() => {
  const KEY = 'fonte.v1';
  const CFG = window.FONTE_SUPABASE, cloud = !window.claude?.use && !!(CFG?.url && CFG?.key);
  let docs = {}, synced = {}, col = null, ready = false;
  /* Compte Supabase lié à cet appareil : owner = son id, cur = date de la dernière ligne reçue */
  let owner = null, email = null, cur = null, sb = null, session = null, running = null, again = false, st2;
  const subs = new Set(), busy = new Set(), queued = new Set();
  let status = 'local';
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); docs = s.docs || {}; synced = s.synced || {}; owner = s.owner || null; email = s.email || null; cur = s.cur || null; } catch {}
  let lt; const persist = () => { clearTimeout(lt); lt = setTimeout(flush, 60); };
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify({ docs, synced, owner, email, cur })); } catch {} };
  addEventListener('pagehide', flush);
  const emit = remote => subs.forEach(f => f(remote));
  const setStatus = s => { if (s !== status) { status = s; document.dispatchEvent(new CustomEvent('sync', { detail: s })); } };

  async function push(id) {
    if (cloud) return later();
    if (!col || !ready) return;
    if (busy.has(id)) { queued.add(id); return; }
    busy.add(id);
    const doc = docs[id];
    try {
      await col.doc(id).set(JSON.parse(JSON.stringify(doc)));
      synced[id] = doc.t; persist(); setStatus('sync');
    } catch { setStatus('attente'); setTimeout(() => push(id), 15000); }
    busy.delete(id);
    if (queued.delete(id) || docs[id].t !== doc.t && synced[id] === doc.t) push(id);
  }
  const timers = {};
  const get = id => docs[id]?.d ?? null;
  function set(id, d) {
    docs[id] = { t: Date.now(), d }; persist();
    clearTimeout(timers[id]); timers[id] = setTimeout(() => push(id), 500);
    emit(false);
  }
  const all = prefix => Object.keys(docs).filter(k => k.startsWith(prefix) && docs[k].d != null).sort().map(k => [k.slice(prefix.length), docs[k].d]);

  /* Résout quand la première réponse serveur est arrivée, ou qu'il n'y en aura pas. */
  function connect() {
    if (cloud) return Promise.race([connectCloud().catch(() => false), new Promise(r => setTimeout(r, 10000, false))]);
    if (!window.claude?.use) return Promise.resolve(false);
    return new Promise(res => {
      const timer = setTimeout(() => res(false), 10000);
      (async () => {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        const uid = db && user && await user.id();
        if (!uid) { clearTimeout(timer); return res(false); }
        col = db.collection('data/users/' + uid);
        col.onSnapshot(snap => {
          let changed = false;
          snap.docs.forEach(s => {
            const r = s.data(), l = docs[s.id];
            if (!r || typeof r.t !== 'number') return;
            /* Un profil recréé sur un appareil jamais synchronisé ne doit pas écraser le vrai. */
            const fresh = s.id === 'profile' && l && !synced[s.id];
            if (!l || r.t > l.t || fresh) { docs[s.id] = JSON.parse(JSON.stringify(r)); changed = true; }
            if (docs[s.id].t === r.t) synced[s.id] = r.t;
          });
          if (!snap.metadata?.fromCache && !ready) {
            ready = true; setStatus('sync');
            Object.keys(docs).forEach(id => { if (synced[id] !== docs[id].t) push(id); });
            clearTimeout(timer); res(true);
          }
          if (changed) { persist(); emit(true); }
        }, () => { setStatus('attente'); clearTimeout(timer); res(false); });
      })().catch(() => { clearTimeout(timer); res(false); });
    });
  }
  /* ---------- Supabase ---------- */
  const later = () => { if (!session) return; clearTimeout(st2); st2 = setTimeout(sync, 200); };
  const dirty = () => Object.keys(docs).filter(id => synced[id] !== docs[id].t);
  async function pull() {
    /* Deux minutes de recouvrement : une écriture validée en retard n'est pas oubliée. */
    const since = cur ? new Date(new Date(cur) - 12e4).toISOString() : '1970-01-01T00:00:00Z', first = !cur; let changed = false, top = cur;
    for (let from = 0; ; from += 500) {
      const { data, error } = await sb.from('docs').select('id,t,d,updated_at').gte('updated_at', since).order('updated_at').order('id').range(from, from + 499);
      if (error) throw error;
      for (const r of data) {
        const l = docs[r.id];
        if (!l || r.t > l.t || first && r.id === 'profile' && !synced[r.id]) { docs[r.id] = { t: r.t, d: r.d }; changed = true; }
        if (docs[r.id].t === r.t) synced[r.id] = r.t;
        top = r.updated_at;
      }
      if (data.length < 500) break;
    }
    cur = top || new Date(0).toISOString(); ready = true; persist(); if (changed) emit(true);
  }
  /* Reçoit puis envoie. Un seul passage à la fois. */
  function sync() {
    if (!session) return Promise.resolve(false);
    if (navigator.onLine === false) { setStatus('attente'); return Promise.resolve(false); }
    if (running) { again = true; return running; }
    const uid = session.user.id;
    return running = (async () => {
      try {
        do {
          again = false; await pull();
          for (let ids; (ids = dirty().slice(0, 200)).length;) {
            if (session?.user.id !== uid) return false;
            const rows = ids.map(id => ({ user_id: uid, id, t: docs[id].t, d: docs[id].d }));
            const { error } = await sb.from('docs').upsert(rows, { onConflict: 'user_id,id' });
            if (error) throw error;
            rows.forEach(r => synced[r.id] = r.t); persist();
          }
        } while (again);
        setStatus('sync'); return true;
      } catch (e) { console.warn('Fonte, synchro :', e.message || e); setStatus('attente'); return false; }
      finally { running = null; }
    })();
  }
  /* Autre compte sur le même appareil : on range les données du précédent, sans les mélanger ni les perdre. */
  function adopt(s) {
    session = s; const uid = s.user.id;
    if (owner && owner !== uid) {
      try {
        localStorage.setItem('fonte.compte.' + owner, JSON.stringify({ docs, synced, cur }));
        const o = JSON.parse(localStorage.getItem('fonte.compte.' + uid) || '{}'); docs = o.docs || {}; synced = o.synced || {}; cur = o.cur || null;
      } catch { session = null; return false; }
      emit(true);
    }
    owner = uid; email = s.user.email; flush(); return true;
  }
  async function connectCloud() {
    if (!window.supabase) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'js/vendor/supabase.js'; e.onload = ok; e.onerror = no; document.head.append(e); });
    sb = supabase.createClient(CFG.url, CFG.key, { auth: { storageKey: 'fonte.auth' } });
    sb.auth.onAuthStateChange((ev, s) => {
      /* Hors du rappel : supabase-js y garde un verrou. */
      setTimeout(() => {
        if (ev === 'SIGNED_OUT') { session = null; ready = false; setStatus('local'); return; }
        if (s) { const novel = session?.user.id !== s.user.id; if (novel) { if (adopt(s)) sync(); } else session = s; }
        if (ev === 'PASSWORD_RECOVERY') document.dispatchEvent(new Event('recovery'));
      });
    });
    const wake = () => { if (!document.hidden) sync(); };
    addEventListener('online', wake); document.addEventListener('visibilitychange', () => document.hidden ? sync() : wake()); setInterval(wake, 30000);
    const { data } = await sb.auth.getSession();
    if (data.session) { if (session?.user.id !== data.session.user.id) adopt(data.session); return sync(); }
    if (owner) setStatus(navigator.onLine === false ? 'attente' : 'local'); return false;
  }
  const here = () => location.origin + location.pathname;
  const account = {
    get on() { return cloud; }, get email() { return session ? email : null; }, get last() { return email; },
    async login(e, p) { if (!sb) throw { code: 'offline' }; const { data, error } = await sb.auth.signInWithPassword({ email: e, password: p }); if (error) throw error; if (session?.user.id !== data.user.id && !adopt(data.session)) throw { code: 'full' }; return sync(); },
    async signup(e, p) { if (!sb) throw { code: 'offline' }; const { data, error } = await sb.auth.signUp({ email: e, password: p, options: { emailRedirectTo: here() } }); if (error) throw error; if (data.user?.identities?.length === 0) throw { code: 'user_already_exists' }; if (data.session) { if (session?.user.id !== data.user.id) adopt(data.session); await sync(); } return !!data.session; },
    async reset(e) { if (!sb) throw { code: 'offline' }; const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: here() }); if (error) throw error; },
    async password(p) { const { error } = await sb.auth.updateUser({ password: p }); if (error) throw error; },
    async logout() { await sync(); await sb.auth.signOut({ scope: 'local' }); session = null; setStatus('local'); },
    sync, get pending() { return dirty().length; },
  };

  const dump = () => JSON.stringify({ app: 'fonte', v: 1, docs }, null, 1);
  function restore(text) {
    const s = JSON.parse(text);
    if (s.app !== 'fonte' || typeof s.docs !== 'object') throw new Error('format');
    let n = 0;
    for (const id in s.docs) { const d = s.docs[id]; if (/^[a-z]+(-[\w-]+)?$/.test(id) && typeof d?.t === 'number' && (!docs[id] || d.t >= docs[id].t)) { docs[id] = { t: d.t, d: d.d }; delete synced[id]; push(id); n++; } }
    flush(); emit(true); return n;
  }
  return { get, set, all, connect, dump, restore, account, on: f => subs.add(f), get status() { return status; } };
})();
