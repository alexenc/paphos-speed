// Visitor statistics: a small signal to our own server every half minute while the game is on screen, and the cookie notice.
// Without a yes nothing is saved on the device except the "no". The game never waits for any of this and runs the same if it fails.
const KEY = 'paphos-visitor', YEAR = 365 * 864e5, hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const read = () => { try { const c = JSON.parse(localStorage.getItem(KEY)); return c && Date.now() - c.at < YEAR ? c : null; } catch { return null; } };
const write = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { } };

// where the player came from: the site, or a word in the link such as ?from=instagram
const from = (() => { try { const w = new URLSearchParams(location.search).get('from'); if (w) return w.slice(0, 40); const h = document.referrer && new URL(document.referrer).hostname; return h && h !== location.hostname ? h : ''; } catch { return ''; } })();

export function visits(game, playing, spots) {
  let choice = read(), id, secs, last = 0, away = 0, seen, fresh, quest = null, still = 0, spot = null, wasIn = false, wins = {}, hits = 0;
  const begin = () => { id = hex(12); secs = 0; hits = 0; seen = [new Set(), new Set(), new Set()]; fresh = [[], [], []]; fresh.q = []; };
  const count = () => { const n = performance.now(); if (last) secs += Math.min(35, (n - last) / 1000); last = document.hidden ? 0 : n; };
  const send = () => {
    count(); choice = read() || choice; const cut = L => L.splice(0, 40), b = { s: id, t: Math.round(secs), p: playing() ? 1 : 0, r: from, m: navigator.maxTouchPoints > 1 ? 1 : 0 };
    if (game.fell) { b.x = game.fell; game.fell = null; }                                                            // a phone closed the game last time: at which step
    if (choice?.id) b.v = choice.id; if (playing()) { b.c = game.me?.kind || game.save.car; b.f = game.multi?.friends ? 1 : 0; }
    for (const [i, k] of ['n', 'h', 'i'].entries()) if (fresh[i].length) b[k] = cut(fresh[i]); if (fresh.q.length) b.q = cut(fresh.q);
    hits++; try { navigator.sendBeacon('./stats/hit', JSON.stringify(b)); } catch { }
  };
  const mark = (i, name) => { if (!seen[i].has(name)) { seen[i].add(name); fresh[i].push(name); } };
  // once a second: which businesses are close, whether the player stops there, and what the quests do
  const look = () => {
    if (document.hidden || !playing() || !game.save) return; const inside = !!game.inside, p = game.me ? game.me.s : game.foot;
    if (inside && !wasIn && spot) mark(2, spot); wasIn = inside;
    if (p && !inside) {
      const slow = !game.me || game.me.s.speed < 1.5; still = slow ? still + 1 : 0; let near = 15, s = game.shop; spot = null;
      for (const [name, x, z] of spots()) { const d = Math.hypot(x - p.x, z - p.z); if (d < 40) mark(0, name); if (d < 25 && still >= 5) mark(1, name); if (d < near) { near = d; spot = name; } }
      if (s && Math.hypot(s.x - p.x, s.z - p.z) < 6) spot = null;                                                    // the made-up bakery of the game is nobody's business
    }
    const now = game.quest?.on?.d.id || null, done = game.save.quests || {}; if (now && now !== quest) fresh.q.push([now, 's']); quest = now;
    for (const k in done) { if (wins[k] !== undefined && done[k].n > wins[k]) fresh.q.push([k, 'f']); wins[k] = done[k].n; }
  };
  begin(); if (!document.hidden) last = performance.now(); for (const k in game.save?.quests || {}) wins[k] = game.save.quests[k].n;
  setTimeout(send, 1500); setInterval(() => { try { look(); } catch { } }, 1000); setInterval(() => { if (!document.hidden) send(); }, 30000); document.getElementById('start').addEventListener('click', () => setTimeout(send, 300));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { send(); away = Date.now(); } else { if (away && Date.now() - away > 18e5) begin(); last = performance.now(); if (!hits) send(); } });

  // ---------- the notice and the link to the privacy page, on the loading screen
  const title = document.getElementById('title'), link = document.createElement('a'); link.id = 'priv'; link.href = './stats/privacy'; link.target = '_blank'; link.textContent = 'Privacy and cookies'; const phone = document.body.classList.contains('phone'); (phone ? document.getElementById('menu') : title.firstElementChild).append(link);
  if (choice) return; const box = document.createElement('div'); box.id = 'cook'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Cookies');
  box.innerHTML = '<p><b>Cookies</b> May we remember this device? It shows us how often you play and which places and quests in the game you visit, for our own statistics and to show local businesses. <a href="./stats/privacy" target="_blank">More</a></p><div><button data-c="1">Accept</button><button data-c="0">No thanks</button></div>';
  phone ? document.getElementById('carsT').before(box) : title.append(box); document.getElementById('start').addEventListener('click', () => box.remove());
  for (const b of box.querySelectorAll('button')) b.onclick = () => { choice = b.dataset.c === '1' ? { id: hex(16), at: Date.now() } : { no: 1, at: Date.now() }; write(choice); box.remove(); if (choice.id) send(); };
}
