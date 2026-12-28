// Usernames: a player claims one with a password, and the progress of the game stays with it on every device.
// A file of its own, accounts.db. Passwords are only there as a salted hash (scrypt), sign-ins only as a hash of their code. No internet addresses are written down.
// A username belongs to one player of the event (race.js): that is where the laps are.
import fs from 'node:fs'; import path from 'node:path'; import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
const HOUR = 36e5, DAY = 864e5, KEEP = 365 * DAY, COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, TOKEN = /^[0-9a-f]{32}$/;
export const ACCOUNT = 'paphos_me', SAVEMAX = 131072, SHORT = 8;            // the longest saved game in bytes, the shortest password
export const nameOf = s => typeof s === 'string' ? s.normalize('NFKC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '';
const low = s => nameOf(s).toLowerCase(), sha = s => createHash('sha256').update(s).digest('hex');

export function makeAccounts(dir, race) {
  const db = new DatabaseSync(path.join(dir, 'accounts.db')); db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS accounts(no INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, low TEXT UNIQUE, pass TEXT, racer TEXT, at INTEGER, seen INTEGER, rev INTEGER DEFAULT 0, save TEXT);
CREATE INDEX IF NOT EXISTS of_racer ON accounts(racer);
CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY, account INTEGER, until INTEGER) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS of_account ON logins(account);`);
  const S = {}, sql = q => S[q] ||= db.prepare(q), one = (q, ...a) => sql(q).get(...a), run = (q, ...a) => sql(q).run(...a);

  // ---------- limits: how often something may happen for one key in a span of time
  const count = new Map(), allow = (k, n, ms) => { const now = Date.now(), c = count.get(k); if (!c || now > c.until) { count.set(k, { n: 1, until: now + ms }); return true; } return ++c.n <= n; };
  setInterval(() => { const now = Date.now(); for (const [k, c] of count) if (now > c.until) count.delete(k); }, 6e4).unref();

  // ---------- passwords. The hash is slow on purpose and works beside the rest; a few at a time, because each takes 32 MB
  let busy = 0; const BUSY = [503, { error: 'Busy. Try again in a moment.' }];
  const hash = (pw, salt, o) => new Promise((ok, no) => { busy++; scrypt(pw.normalize('NFKC'), salt, 32, o, (e, k) => { busy--; e ? no(e) : ok(k); }); });
  const seal = async pw => { const salt = randomBytes(16); return `${COST.N}:${COST.r}:${COST.p}:${salt.toString('hex')}:${(await hash(pw, salt, COST)).toString('hex')}`; };
  const fits = async (pw, stored) => { const [N, r, p, salt, h] = stored.split(':'), k = await hash(pw, Buffer.from(salt, 'hex'), { ...COST, N: +N, r: +r, p: +p }); return timingSafeEqual(k, Buffer.from(h, 'hex')); };
  const poor = (pw, name) => typeof pw !== 'string' || [...pw].length < SHORT ? `The password needs at least ${SHORT} characters.` : pw.length > 200 ? 'That password is too long.' : low(pw) === low(name) ? 'The password can\'t be your username.' : '';
  // wrong passwords count for the username and for the network, before the slow part, so that many at once don't slip through
  const tries = (no, net) => allow(`try ${no} ${net}`, 10, HOUR / 4) && allow('try ' + net, 60, HOUR) && allow('try all ' + no, 200, HOUR), SLOW = [429, { error: 'Too many tries. Wait 15 minutes.' }];

  const get = no => one('SELECT * FROM accounts WHERE no=?', no), sign = no => { const t = randomBytes(16).toString('hex'); run('INSERT INTO logins VALUES(?,?,?)', sha(t), no, Date.now() + KEEP); return t; };
  const who = token => { if (!TOKEN.test(token || '')) return null; const l = one('SELECT account, until FROM logins WHERE token=?', sha(token)); return l && l.until > Date.now() ? get(l.account) || null : null; };
  const save = s => { if (!s || typeof s !== 'object' || Array.isArray(s)) return null; const t = JSON.stringify(s); return Buffer.byteLength(t) > SAVEMAX ? null : t; };
  // the player of the event that belongs to a username. One without laps is forgotten after a month (race.js), then there is a new one
  function racerOf(a, net) { if (race.knows(a.racer)) return a; const [c, , id] = race.join('', net, { name: a.name }); if (c === 200 && id) bind(a.no, id); return get(a.no); }
  const bind = (no, racer) => run('UPDATE accounts SET racer=? WHERE no=?', racer, no), owner = racer => racer ? one('SELECT no FROM accounts WHERE racer=?', racer) : undefined;
  const full = a => ({ name: a.name, rev: a.rev, save: a.save ? JSON.parse(a.save) : null });

  // Each gives [status, answer, new sign-in]. racer: the player of the event this device was until now
  async function claim(racer, net, b) {
    const name = nameOf(b?.name), bad = [...name].length < 2 ? 'A username needs 2 to 14 characters.' : poor(b?.pass, name), s = save(b?.save); if (bad) return [400, { error: bad }]; if (!s) return [400, { error: 'That did not work' }];
    const taken = () => one('SELECT no FROM accounts WHERE low=?', low(name)) && [409, { error: 'Somebody already has that username. If it is yours, sign in.' }]; if (!allow('look ' + net, 200, HOUR)) return SLOW; let t = taken(); if (t) return t; if (busy >= 4) return BUSY; if (!allow('claim ' + net, 30, HOUR)) return [429, { error: 'Too many new usernames from your network. Try again in an hour.' }];
    const pass = await seal(b.pass); if (t = taken()) return t;            // somebody can have been faster
    if (owner(racer)) racer = '';                                          // that player already belongs to a username
    const [c, x, fresh] = race.join(racer, net, { name }); if (c === 409) return [409, { error: 'That name is already on the board of the event. If it is yours, claim it on the device where you drove.' }]; if (c !== 200) return [c, x];
    const now = Date.now(), no = Number(run('INSERT INTO accounts(name,low,pass,racer,at,seen,rev,save) VALUES(?,?,?,?,?,?,1,?)', name, low(name), pass, fresh || racer, now, now, s).lastInsertRowid); return [200, { name, rev: 1 }, sign(no)];
  }
  async function enter(net, b) {
    const a = one('SELECT * FROM accounts WHERE low=?', low(b?.name)); if (typeof b?.pass !== 'string' || !b.pass || b.pass.length > 200) return [400, { error: 'Type your password.' }]; if (!tries(a?.no || 0, net)) return SLOW; if (!a) return [401, { error: 'Nobody has that username yet.' }]; if (busy >= 4) return BUSY;
    if (!await fits(b.pass, a.pass)) return [401, { error: 'That password is wrong.' }]; run('UPDATE accounts SET seen=? WHERE no=?', Date.now(), a.no); return [200, full(racerOf(a, net)), sign(a.no)];
  }
  const me = (a, net, rev) => { run('UPDATE accounts SET seen=? WHERE no=?', Date.now(), a.no); racerOf(a, net); return [200, rev === a.rev ? { name: a.name, rev } : full(a)]; };
  // rev is the version the device started from. When another device saved in between, the answer is that version, and the game puts the two together
  function keep(a, b) {
    if (!allow('keep ' + a.no, 600, HOUR)) return [429, { error: 'Too often' }]; const s = save(b?.save); if (!s) return [400, { error: 'That is not a saved game' }]; if (b.rev !== a.rev) return [409, full(a)];
    run('UPDATE accounts SET save=?, rev=rev+1, seen=? WHERE no=?', s, Date.now(), a.no); return [200, { rev: a.rev + 1 }];
  }
  async function change(a, net, b) {                                       // a new password signs out every other device
    if (!tries(a.no, net)) return SLOW; if (busy >= 4) return BUSY; if (typeof b?.pass !== 'string' || b.pass.length > 200 || !await fits(b.pass, a.pass)) return [401, { error: 'That password is wrong.' }]; const bad = poor(b.next, a.name); if (bad) return [400, { error: bad }];
    run('UPDATE accounts SET pass=? WHERE no=?', await seal(b.next), a.no); run('DELETE FROM logins WHERE account=?', a.no); return [200, { ok: 1 }, sign(a.no)];
  }
  async function remove(a, net, b) {                                       // the username, the progress and the laps
    if (!tries(a.no, net)) return SLOW; if (busy >= 4) return BUSY; if (typeof b?.pass !== 'string' || b.pass.length > 200 || !await fits(b.pass, a.pass)) return [401, { error: 'That password is wrong.' }];
    run('DELETE FROM logins WHERE account=?', a.no); run('DELETE FROM accounts WHERE no=?', a.no); race.forget(a.racer); return [200, { ok: 1 }];
  }
  const leave = token => run('DELETE FROM logins WHERE token=?', sha(String(token)));
  // may this player of the event have this name? Usernames are for their owners only
  const mayUse = (a, name) => { const n = low(name), t = one('SELECT no FROM accounts WHERE low=?', n); return a ? n === a.low : !t; };
  // for the owner of the game, when somebody forgot the password: node stats.mjs unlock <username>
  async function unlock(name) { const a = one('SELECT * FROM accounts WHERE low=?', low(name)); if (!a) return null; const pw = randomBytes(6).toString('hex'); run('UPDATE accounts SET pass=? WHERE no=?', await seal(pw), a.no); run('DELETE FROM logins WHERE account=?', a.no); return pw; }

  const copy = path.join(dir, 'accounts-backup.db'), daily = () => { try { run('DELETE FROM logins WHERE until<?', Date.now()); if (!one('SELECT no FROM accounts LIMIT 1') || fs.existsSync(copy) && Date.now() - fs.statSync(copy).mtimeMs < DAY) return; fs.rmSync(copy + '.new', { force: true }); db.exec(`VACUUM INTO '${(copy + '.new').replaceAll("'", "''")}'`); fs.renameSync(copy + '.new', copy); } catch (e) { console.log('accounts: daily work failed:', e.message); } };
  daily(); setInterval(daily, HOUR).unref();
  return { who, claim, enter, me, keep, change, remove, leave, mayUse, bind, unlock, close: () => db.close() };
}
