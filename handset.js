// The phone's own version of the start screen and of the buttons while driving: fewer things at once, and a button only while it does something.
// Its looks are in the part "phones" of style.css, all of it under body.phone. Computers and tablets never get here.
const $ = i => document.getElementById(i);

// G: me(), foot(), inp, timed() (is a lap running?), near() (is there a car to get into?), act() (what Use would do), press, closeP
export function makeHandset(G) {
  document.body.classList.add('phone');
  // the start screen: one row of cars, and what isn't needed to begin moves to the page "Games and news"
  $('tHero').textContent = 'Character'; $('tMenu').firstChild.data = 'Games and news '; $('menu').setAttribute('aria-label', 'Games and news'); const by = $('by'); if (by) $('menu').append(by);
  const row = $('carsT'), centre = () => { const b = row.querySelector('[aria-pressed=true]'); if (b) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; };
  new MutationObserver(centre).observe(row, { childList: true }); addEventListener('resize', centre); centre(); document.fonts?.ready.then(centre);
  $('mBack').hidden = false; $('mBack').onclick = () => { G.closeP(); G.press('KeyR'); };

  // while driving, about twenty times a second: Get out only when the car stands, Get in and Use only where there is something, the way back only when stuck
  let since = 0, stuck = false; const label = $('bBack').firstChild, put = (e, on) => { if (e.hidden === on) e.hidden = !on; };
  const buttons = now => {
    const me = G.me(), foot = G.foot(), v = me?.s.speed; put($('pE'), !!G.act()); put($('pF'), me ? v < 1.5 : !!foot?.ride || G.near());
    if (!me) { since = 0; stuck = false; label.data = 'Back to your car'; return; }
    const tries = Math.max(G.inp.gas, G.inp.brake) > .5 && v < .8; if (!tries) since = 0; else since ||= now; if (since && now - since > 1.5) stuck = true; else if (v > 4) stuck = false;
    label.data = 'Back on the road'; const lap = G.timed(); put($('bBack'), stuck && !lap); if (stuck && lap) put($('bLap'), true);   // on a timed lap the way back is a new lap
  };
  // the start screen: moves the picture so that the car stands in the space between the event and the row of cars
  const stage = cam => {
    const w = innerWidth, h = innerHeight, up = w < h, low = row.getBoundingClientRect().top, top = Math.max(...['cook', ...(up ? ['tEvent'] : [])].map(i => $(i)?.getBoundingClientRect().bottom || 0), 40);
    if (low) cam.setViewOffset(w, h, up || $('tEvent').hidden ? 0 : -w * .26, Math.max(-.3 * h, Math.min(.3 * h, (up ? .41 : .5) * h - (top + low) / 2)), w, h);
  };
  return { buttons, stage };
}
