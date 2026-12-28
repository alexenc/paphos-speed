// Who made the game, at the bottom of the start screen. An empty value leaves its part out; with both empty nothing shows.
export const CREDIT = {
  instagram: 'aphrodite_speed',                                           // the name alone, without @ or address
  mail: ''                                                                // for businesses that want a side quest of their own; without it the line points to Instagram
};

export function showCredit(at, { instagram, mail } = CREDIT) {
  const line = (id, instagramToo, mailToo) => {
    const p = document.createElement('div'); p.id = id;
    const part = (before, text, href) => { const s = document.createElement('span'), a = document.createElement('a'); a.href = href; a.textContent = text; if (href.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener'; } s.append(before, a); p.append(s); };
    if (instagramToo) part('Created by ', '@' + instagram, `https://www.instagram.com/${encodeURIComponent(instagram)}/`); if (mailToo) part('Have a business? Get your own side quest in the game: ', mail || '@' + instagram, mail ? `mailto:${mail}?subject=${encodeURIComponent('A side quest for my business')}` : `https://www.instagram.com/${encodeURIComponent(instagram)}/`); return p;
  };
  if (instagram || mail) at.append(line('by', instagram, true)); if (instagram) at.querySelector('h1').after(line('byTop', true));      // on phones the bottom is out of sight, so the name also stands by the title
}
