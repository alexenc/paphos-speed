// The houses, put up on another core while the page does everything else. early.js starts this worker before the game itself has loaded; buildBuildings in
// facade.js asks for the result. It runs the same modules as the page over the same map data, so what comes out is the same to the last corner.
// Every module that is needed here takes three.js from three.js, not from 'three', and does nothing with the page while it loads.
const asked = new Promise(ok => { onmessage = ok; });
self.matchMedia = () => ({ matches: false }); self.screen = { width: 1920, height: 1080 }; self.document = { createElement: () => new OffscreenCanvas(1, 1) };   // all that the map modules want from a page
let last = 0; const turn = f => { const t = performance.now(); if (t - last > 200) { last = t; postMessage({ f }); } };

async function build() {
  const { W, loadData, siteMap } = await import('./world.js'), { raise } = await import('./facade.js'), { CITY } = await import('./cells.js'), { TX } = await import('./kit.js'), { layLand, layTerraces } = await import('./land.js');
  await loadData(() => { }); layLand(); layTerraces();
  // what the houses change in W goes back: whatever is new, was replaced or has grown
  const size = v => Array.isArray(v) ? v.length : v?.size, note = o => new Map(Object.keys(o).map(k => [k, [o[k], size(o[k])]])), news = (o, was) => Object.fromEntries(Object.keys(o).filter(k => typeof o[k] !== 'function' && (was.get(k)?.[0] !== o[k] || was.get(k)[1] !== size(o[k]))).map(k => [k, o[k]]));
  const inW = note(W), inStreet = note(W.street), lists = ['green', 'glass', 'jetsAt'], pieces = [], d = { pieces, text: TX }, move = new Set();
  CITY.show = p => { for (const k of 'PMUX') { p[k] = p[k].slice(); move.add(p[k].buffer); } pieces.push(p); }; CITY.records = (a, n) => { d.table = a; d.n = n; move.add(a.buffer); };
  siteMap(); await raise(turn); move.add(W.siteA.buffer);
  d.W = news(W, inW); d.W.signs = W.signs; delete d.W.street; d.street = news(W.street, inStreet); d.more = Object.fromEntries(lists.map(k => { delete d.W[k]; return [k, W[k]]; }));
  return [d, [...move]];
}
const done = build().catch(e => [{ error: String(e?.stack || e) }, []]); await asked; postMessage(...await done);
