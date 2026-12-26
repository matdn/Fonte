/* Stockage : cache local d'abord (hors ligne), synchronisé avec la base privée de l'artifact quand elle existe.
   Chaque document : { t: horodatage, d: données | null }. Le plus récent gagne. */
const Store = (() => {
  const KEY = 'fonte.v1';
  let docs = {}, synced = {}, col = null, ready = false;
  const subs = new Set(), busy = new Set(), queued = new Set();
  let status = 'local';
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); docs = s.docs || {}; synced = s.synced || {}; } catch {}
  let lt; const persist = () => { clearTimeout(lt); lt = setTimeout(flush, 60); };
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify({ docs, synced })); } catch {} };
  addEventListener('pagehide', flush);
  const emit = remote => subs.forEach(f => f(remote));
  const setStatus = s => { if (s !== status) { status = s; document.dispatchEvent(new CustomEvent('sync', { detail: s })); } };

  async function push(id) {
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
  const dump = () => JSON.stringify({ app: 'fonte', v: 1, docs }, null, 1);
  function restore(text) {
    const s = JSON.parse(text);
    if (s.app !== 'fonte' || typeof s.docs !== 'object') throw new Error('format');
    let n = 0;
    for (const id in s.docs) { const d = s.docs[id]; if (/^[a-z]+(-[\w-]+)?$/.test(id) && typeof d?.t === 'number' && (!docs[id] || d.t >= docs[id].t)) { docs[id] = { t: d.t, d: d.d }; delete synced[id]; push(id); n++; } }
    flush(); emit(true); return n;
  }
  return { get, set, all, connect, dump, restore, on: f => subs.add(f), get status() { return status; } };
})();
