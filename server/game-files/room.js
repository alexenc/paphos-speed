// The live connection on our own server. It offers what claude.ai's room offers (peers, presence, leave), over one WebSocket.
// It can also list the public games, and says why a game can't be joined.
// A short break in the network is bridged: the server keeps the place for a few seconds and this side connects again.
const url = q => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${new URLSearchParams(q)}`;
const WHY = { 4002: 'full', 4004: 'none', 4005: 'locked', 4006: 'taken', 4007: 'many', 4009: 'tries', 4010: 'often' };
export const server = { list: async () => { const r = await fetch('./stats/rooms', { signal: AbortSignal.timeout?.(20000) }); if (!r.ok) throw new Error(r.status); return (await r.json()).rooms; }, join: (name, hello = {}) => new Promise((ok, no) => {
  const P = new Map(), fails = new Set(); let ws, id, key, mine = {}, patch = null, snap = [], over = false, open = false, lost = 0, first = true;
  const put = (peer, presence) => { P.set(peer, { peer, sameTab: peer === id, kind: 'viewer', presence }); snap = [...P.values()]; };
  const merge = (a, b) => { const o = { ...a }; for (const k in b) b[k] === null ? delete o[k] : o[k] = b[k]; return o; };
  const end = c => { if (over) return; over = true; clearInterval(T); if (first) no(new Error(WHY[c] || 'connect')); else for (const f of fails) f(); };
  const T = setInterval(() => { if (open && patch && ws.readyState === 1) { ws.send(JSON.stringify(patch)); patch = null; } }, 33);
  const room = {
    name, peers: () => snap, connected: () => open, onPeers: (_, f) => { fails.add(f); return () => fails.delete(f); }, onConnection: (_, f) => { fails.add(f); return () => fails.delete(f); },
    presence: async p => { if (over) throw Object.assign(new Error('left'), { code: 'closed' }); mine = merge(mine, p); put(id, mine); patch = { ...patch, ...p }; },
    leave: async () => { over = true; clearInterval(T); ws.close(1000); }
  };
  const connect = () => {
    const w = ws = new WebSocket(url(id ? { room: name, id, key } : { room: name, hi: 1 })), slow = setTimeout(() => w.close(), first ? 20000 : 6000);
    if (!id) { const { create, title, max, pub, pass } = hello; w.onopen = () => w.send(JSON.stringify({ create, title, max, pub, pass })); }
    w.onmessage = e => {
      const m = JSON.parse(e.data); if (over) return;
      if (m.id) { clearTimeout(slow); id = m.id; key = m.key; room.info = m.room; P.clear(); for (const [i, d] of m.all) put(i, d); put(id, mine); open = true; lost = 0; if (first) { first = false; ok(room); } else patch = mine; }
      else if (m.bye) { P.delete(m.bye); snap = [...P.values()]; }
      else put(m.p, m.f ? m.d : merge(P.get(m.p)?.presence, m.d));
    };
    w.onclose = e => { clearTimeout(slow); open = false; if (over) return; lost ||= performance.now(); if (first || e.code >= 4000 || performance.now() - lost > 9000) end(e.code); else setTimeout(() => { if (!over) connect(); }, 700); };
  };
  connect();
}) };
