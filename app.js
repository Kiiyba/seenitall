'use strict';
/* SeenItAll: film and TV discovery on top of TMDB, plus hand-curated themed shelves (data.js).
   Everything personal (lists, favourites, token) is stored in this browser's localStorage. */
(() => {
const VER = 43;
const API = 'https://api.themoviedb.org/3', IMG = 'https://image.tmdb.org/t/p/';
/* image sizes; Data saver (You › Display and data) swaps to smaller ones */
const Q = () => S.lowres ? { card: 'w185', deck: 'w500', next: 'w342', back: 'w300', bg: 'w92', thumb: 'w92' } : { card: 'w342', deck: 'original', next: 'w780', back: 'w780', bg: 'w342', thumb: 'w154' };
const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), panel = $('#panel'), hideBtn = $('#hide');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
const dur = m => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? h + 'h' + (r ? ' ' + r + 'm' : '') : m + 'm'; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const today = new Date().toISOString().slice(0, 10);
const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);

/* ---------- saved state ---------- */
const KEY = 'seenitall.v1', MKEY = 'seenitall.map';
let S = null; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
S = Object.assign({ token: '', region: 'GB', seen: [], loved: [], watch: [], nope: [], fav: [], items: {}, hide: true, kind: '', lib: 'watch', start: 'picks', deckHint: false, moods: [], gpref: {}, eras: [], len: '', subs: true, svc: ['any'], svcMode: 'prefer', home: null, theme: 'auto', acc: '#e5383b', auto: null, autoSeen: [], nopeWhy: {}, queue: [], fav10: [], lay: {}, sig: {}, kpref: {}, tune: [], pl: [], plSaved: [], homeTab: 'fy', lowres: !!(navigator.connection && navigator.connection.saveData) }, S && typeof S === 'object' ? S : {});
/* v42: Home moves to the new default (big three first, then the best ten for you) once, as asked */
if (S.homeV !== 2) { S.home = null; S.homeV = 2; }
let MAP = {}; try { MAP = JSON.parse(localStorage.getItem(MKEY)) || {}; } catch (e) {}
let ver = 0;
let onSaved = null;
const save = () => { ver++; if (onSaved) onSaved(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const saveMap = debounce(() => { try { localStorage.setItem(MKEY, JSON.stringify(MAP)); } catch (e) {} }, 600);

/* ---------- curated data ---------- */
const REG = {KR:'Asia',JP:'Asia',HK:'Asia',TW:'Asia',CN:'Asia',IN:'Asia',TH:'Asia',ID:'Asia',IR:'Asia',AU:'Australia & NZ',NZ:'Australia & NZ',UK:'UK & Ireland',IE:'UK & Ireland',US:'North America',CA:'North America',MX:'Latin America',BR:'Latin America',AR:'Latin America',FR:'Europe',DE:'Europe',ES:'Europe',IT:'Europe',DK:'Europe',SE:'Europe',NO:'Europe'};
const REGC = {'Asia':'KR|JP|CN|HK|TW|IN|TH|ID|IR|PH|VN|MY|SG','Australia & NZ':'AU|NZ','UK & Ireland':'GB|IE','North America':'US|CA','Latin America':'MX|BR|AR|CL|CO|PE|UY|CU','Europe':'FR|DE|ES|IT|DK|SE|NO|FI|NL|BE|PL|AT|CH|PT|GR|IS|CZ|HU|RO','Africa & Middle East':'NG|ZA|EG|MA|SN|KE|TR|IL|LB|PS|SA|AE'};
const TONE = {dark:'Dark',tense:'Tense',warm:'Warm',funny:'Funny',melancholy:'Melancholy',strange:'Strange',thrilling:'Thrilling'};
const CUR = (window.CUR_RAW || '').trim().split('\n').map(l => { const p = l.split('|'); return { rid: slug(p[0]) + '-' + p[1], t: p[0], y: +p[1], k: p[2], c: p[3], d: p[4], g: p[6].split(' ').filter(Boolean), tags: p[7].split(' ').filter(Boolean), tone: p[8], r: +p[9], im: +p[10], lb: p[11] ? +p[11] : 0, log: p[12], reg: REG[p[3]] }; });
const CURBY = {}; CUR.forEach(c => CURBY[c.rid] = c);
const CURKEY = {};
const curScore = c => c.lb ? c.lb * 2 : c.im;

const has = t => f => f.tags.includes(t);
const SH = [
 ['bucket','Bucket list','The ones everyone says you have to see',has('bucket')],
 ['sleeper','Sleeper hits','Small releases that found their audience later',has('sleeper')],
 ['kr','Korean cinema','Twisty, genre-bending and rarely predictable',f=>f.c==='KR'],
 ['dread','Slow-burn dread','Actual horror, patiently built',f=>f.g.includes('horror')&&f.tags.includes('slow')],
 ['cult','Cult classics','Loved loudly by the people who found them',has('cult')],
 ['short','Short and sweet','For when it is already late',f=>f.k==='m'&&f.r<95],
 ['mind','Talk about it after','You will want to talk about these afterwards',has('mind')],
 ['oz','Australia & NZ','Outback dread, suburban crime, deadpan comedy',f=>f.reg==='Australia & NZ'],
 ['neon','Neon noir','Night streets and bad decisions',has('neon')],
 ['under','Underrated','Better than their reputation',has('under')],
 ['sad','Quietly devastating','Bring tissues, not explosions',has('sad')],
 ['heist','Heists and cons','Plans, double-crosses and getaways',has('heist')],
 ['folk','Folk horror','Old rituals in remote places',has('folk')],
 ['uk','British and Irish','From kitchen-sink to country-pub hitmen',f=>f.reg==='UK & Ireland'],
 ['room','Nowhere to run','One room, one train, one car',has('room')],
 ['night','One crazy night','Everything changes before sunrise',has('night')],
 ['debut','Astonishing debuts','First features that arrived fully formed',has('debut')],
 ['jp','Japanese essentials','Ozu to anime to J-horror',f=>f.c==='JP'],
 ['feel','Feel-good, not dumb','Warm without being soppy',has('feel')],
 ['pretty','Gorgeous to look at','Pause on any frame',has('pretty')],
 ['latam','Latin American cinema','Mexico City, Rio and Buenos Aires',f=>f.reg==='Latin America'],
 ['euro','European cinema','Scandinavian chills to Italian classics',f=>f.reg==='Europe'],
 ['road','Outback and open road','Long roads, wide skies, nowhere to hide',has('road')],
 ['old','Before 1970','Old films that still hit hard',f=>f.y<1970],
 ['cheap','Shoestring gems','Big ideas, tiny budgets',has('cheap')],
 ['revenge','Revenge stories','Served cold, mostly',has('revenge')],
 ['tv','Series worth bingeing','Worth giving up a few weekends for',f=>f.k==='t'],
 ['epic','Clear the evening','Two and a half hours or more',f=>f.k==='m'&&f.r>=150]
];
const SHM = {}; SH.forEach(s => SHM[s[0]] = s);

const FR = [
 ['marvel','Marvel','The MCU and beyond',[['co','Marvel Studios']]],
 ['dc','DC','Gotham, Metropolis and friends',[['co','DC Films'],['co','DC Studios'],['co','DC Entertainment']]],
 ['pixar','Pixar','Toys, robots, monsters and feelings',[['co','Pixar']]],
 ['disney','Disney','Animated classics and live-action adventures',[['co','Walt Disney Animation Studios'],['co','Walt Disney Pictures']]],
 ['dreamworks','DreamWorks','Ogres, dragons and kung fu pandas',[['co','DreamWorks Animation']]],
 ['ghibli','Studio Ghibli','Hand-drawn wonder from Miyazaki and Takahata',[['co','Studio Ghibli']]],
 ['monsterverse','MonsterVerse','Godzilla, Kong and the titans',[['col','MonsterVerse'],['kw','monsterverse']]],
 ['starwars','Star Wars','A long time ago, in a galaxy far, far away',[['col','Star Wars Collection']]],
 ['middleearth','Middle-earth','The Lord of the Rings and The Hobbit',[['col','The Lord of the Rings Collection'],['col','The Hobbit Collection']]],
 ['wizarding','Wizarding World','Harry Potter and Fantastic Beasts',[['col','Harry Potter Collection'],['col','Fantastic Beasts Collection']]],
 ['bond','James Bond','007, from Connery to Craig',[['col','James Bond Collection']]],
 ['mi','Mission: Impossible','Tom Cruise versus gravity',[['col','Mission: Impossible Collection']]],
 ['a24','A24','The indie studio behind modern cult hits',[['co','A24']]]
];
const FRM = {}; FR.forEach(f => FRM[f[0]] = f);

const PAL = [['#4a0f16','#0c0607','#d8323c'],['#1f3a52','#070c12','#8cc0e6'],['#d98a2b','#5a210d','#ffe0a8'],['#e8505b','#4b1230','#ffd23f'],['#30448a','#0c1128','#a9bcf0'],['#5d2b8c','#0f2a22','#86e8bf'],['#cf3b1f','#1c0b08','#ffb04d']];
const TPAL = {dark:0,tense:1,warm:2,funny:3,melancholy:4,strange:5,thrilling:6};

const I = {
 check:'<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 heart:'<svg class="i" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/></svg>',
 plus:'<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
 play:'<svg class="i" viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>',
 x:'<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 l:'<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
 r:'<svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
 shuf:'<svg class="i" viewBox="0 0 24 24"><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3.5M17 7h3m-3 0c-2 0-3 1.5-4 3.5M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
 star:'<svg class="i" viewBox="0 0 24 24"><path d="M12 3l2.6 5.6L20 9.5l-4 4 1 6-5-2.8-5 2.8 1-6-4-4 5.4-.9z"/></svg>',
 search:'<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
 info:'<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
 grid:'<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
 cards:'<svg class="i" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="16" rx="2"/><path d="M9 21h6"/></svg>',
 up:'<svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
 down:'<svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
 bookmark:'<svg class="i" viewBox="0 0 24 24"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>',
 edit:'<svg class="i" viewBox="0 0 24 24"><path d="M4 7h10M4 12h16M4 17h7"/><circle cx="17" cy="7" r="2"/><circle cx="14" cy="17" r="2"/></svg>',
 dots:'<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>'
};
I.back = I.l;
const LOGO = '<svg viewBox="4.5 2 43.5 32" aria-hidden="true"><rect x="7.5" y="5" width="33" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M45.5 14v8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M16 18Q24 9 32 18Q24 27 16 18Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>';

/* ---------- TMDB access ---------- */
let active = 0; const waitQ = []; const memo = new Map();
const acquire = () => new Promise(r => { if (active < 6) { active++; r(); } else waitQ.push(r); });
const release = () => { const n = waitQ.shift(); if (n) n(); else active--; };
function api(path, params = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) u.searchParams.set(k, v);
  if (!u.searchParams.has('language')) u.searchParams.set('language', 'en-GB');
  const tok = (S.token || '').trim(), h = { accept: 'application/json' };
  if (/^[a-f0-9]{32}$/i.test(tok)) u.searchParams.set('api_key', tok); else h.Authorization = 'Bearer ' + tok;
  const key = u.toString();
  if (memo.has(key)) return memo.get(key);
  const p = (async () => {
    await acquire();
    try {
      for (let a = 0; a < 3; a++) {
        const r = await fetch(u, { headers: h });
        if (r.status === 429) { await sleep(800 * (a + 1)); continue; }
        if (r.status === 401) throw Object.assign(new Error('Your TMDB token was rejected.'), { auth: true });
        if (!r.ok) throw new Error('TMDB error ' + r.status);
        return await r.json();
      }
      throw new Error('TMDB is busy. Try again in a moment.');
    } finally { release(); }
  })();
  memo.set(key, p); p.catch(() => memo.delete(key));
  return p;
}

const ITEMS = {};
function mk(x, kind) {
  if (!x || x.media_type === 'person') return null;
  const k = kind || (x.media_type === 'tv' ? 't' : x.media_type === 'movie' ? 'm' : (x.title !== undefined ? 'm' : 't'));
  const it = { key: k + ':' + x.id, id: x.id, k, t: x.title || x.name || '', y: (x.release_date || x.first_air_date || '').slice(0, 4), p: x.poster_path || null, b: x.backdrop_path || null, g: x.genre_ids || (x.genres || []).map(g => g.id), r: x.vote_average || 0, vc: x.vote_count || 0, ov: x.overview || '', lg: x.original_language || '' };
  const old = ITEMS[it.key]; ITEMS[it.key] = old ? Object.assign(old, it) : it;
  return ITEMS[it.key];
}
const snap = it => ({ key: it.key, id: it.id, k: it.k, t: it.t, y: it.y, p: it.p, b: it.b || null, g: it.g || [], r: it.r || 0, vc: it.vc || 0, lg: it.lg || '' });
Object.values(S.items).forEach(it => { if (it && it.key) ITEMS[it.key] = Object.assign({}, it); });
Object.entries(MAP).forEach(([rid, v]) => { if (v && v.key) { if (!ITEMS[v.key]) ITEMS[v.key] = Object.assign({}, v); if (CURBY[rid]) CURKEY[v.key] = CURBY[rid]; } });

const GENRES = { m: [], t: [] }, GNAME = {};
const TVG = { 28: 10759, 12: 10759, 878: 10765, 14: 10765, 10752: 10768 };
async function loadGenres() {
  const [a, b] = await Promise.all([api('/genre/movie/list'), api('/genre/tv/list')]);
  GENRES.m = a.genres.filter(g => g.id !== 10770); GENRES.t = b.genres;
  [...b.genres, ...a.genres].forEach(g => GNAME[g.id] = g.name);
}
const tvIds = () => new Set(GENRES.t.map(g => g.id));
function tvify(m) {
  if (!m) return null;
  const t = {}, tv = tvIds();
  for (const [k, v] of Object.entries(m)) {
    if (k === 'with_runtime.gte' || k === 'with_runtime.lte' || k === 'with_companies' || k === 'with_keywords') return null;
    if (k === 'primary_release_date.gte') t['first_air_date.gte'] = v;
    else if (k === 'primary_release_date.lte') t['first_air_date.lte'] = v;
    else if (k === 'with_genres') { const g = tv.has(+v) ? +v : TVG[v]; if (!g) return null; t[k] = g; }
    else if (k === 'sort_by') t[k] = String(v).replace('primary_release_date', 'first_air_date');
    else if (k === 'vote_count.gte') t[k] = Math.max(20, Math.round(v / 2.5));
    else t[k] = v;
  }
  return t;
}
function interleave(lists) { const o = [], n = Math.max(0, ...lists.map(l => l.length)); for (let i = 0; i < n; i++) lists.forEach(l => { if (l[i]) o.push(l[i]); }); return o; }
/* m: movie discover params (null to skip movies); t: tv params (undefined = derive from m, null = skip) */
/* raw = true skips the user's taste preferences (used by Discover, where filters are explicit) */
async function disc(m0, page = 1, t, raw) {
  const kind = S.kind, jobs = [], tp0 = t === undefined ? tvify(m0) : t;
  const m = raw ? m0 : prefM(m0, 'm'), tp = raw ? tp0 : prefM(tp0, 't');
  if (kind !== 't' && m) jobs.push(api('/discover/movie', Object.assign({ include_adult: false, page }, m)).then(r => r.results.map(x => mk(x, 'm'))));
  if (kind !== 'm' && tp) jobs.push(api('/discover/tv', Object.assign({ include_adult: false, page }, tp)).then(r => r.results.map(x => mk(x, 't'))));
  const res = await Promise.allSettled(jobs);
  const auth = res.find(r => r.status === 'rejected' && r.reason && r.reason.auth);
  if (auth) throw auth.reason;
  return interleave(res.filter(r => r.status === 'fulfilled').map(r => r.value));
}
function genreDisc(g, page = 1) {
  const base = { sort_by: 'popularity.desc', 'vote_count.gte': 300, 'vote_average.gte': 6.5 };
  const inM = GENRES.m.some(x => x.id == g), inT = GENRES.t.some(x => x.id == g);
  const m = inM ? Object.assign({ with_genres: g }, base) : null;
  const tg = inT ? g : TVG[g];
  const t = tg ? Object.assign({}, base, { with_genres: tg, 'vote_count.gte': 120 }) : null;
  return disc(m, page, t);
}
const trending = () => api('/trending/' + (S.kind === 'm' ? 'movie' : S.kind === 't' ? 'tv' : 'all') + '/week').then(r => r.results.map(x => mk(x, S.kind || null)).filter(Boolean));
const recsFor = s => api(`/${s.k === 't' ? 'tv' : 'movie'}/${s.id}/recommendations`).then(r => r.results.map(x => mk(x, x.media_type ? null : s.k)).filter(Boolean));

async function personCredits(id, dept) {
  const d = await api('/person/' + id + '/combined_credits');
  return creditsOf(d, dept);
}
function creditsOf(cc, dept) {
  const dir = dept === 'Directing' || dept === 'Writing' || dept === 'Creator';
  let src = dir ? (cc.crew || []).filter(x => x.job === 'Director' || x.job === 'Creator' || x.job === 'Writer' && x.media_type === 'tv') : (cc.cast || []);
  if (!src.length) src = dir ? (cc.cast || []) : (cc.crew || []).filter(x => x.job === 'Director');
  const seen = new Set(), out = [];
  src.forEach(x => {
    if (/(^|\W)(self|himself|herself|narrator)(\W|$)/i.test(x.character || '')) return;
    if ((x.genre_ids || []).some(g => g === 10767 || g === 10763 || g === 10764 || g === 99)) return;
    if ((x.vote_count || 0) < 15) return;
    const it = mk(x); if (!it || seen.has(it.key)) return; seen.add(it.key); out.push(it);
  });
  return out.sort((a, b) => b.vc - a.vc);
}

const pick = (list, name) => { const n = norm(name); return list.find(x => norm(x.name) === n) || list.find(x => norm(x.name).startsWith(n)) || null; };
async function frResolve(f) {
  const mk2 = 'fr:' + f[0];
  if (MAP[mk2]) return MAP[mk2];
  const out = { co: [], col: [], kw: [] };
  for (const [type, q] of f[3]) {
    try {
      const r = await api(type === 'co' ? '/search/company' : type === 'col' ? '/search/collection' : '/search/keyword', { query: q, language: type === 'col' ? 'en-US' : undefined });
      const hit = pick(r.results || [], q);
      if (hit) out[type].push(hit.id);
    } catch (e) { if (e.auth) throw e; }
    if (type === 'kw' && out.col.length) break;
  }
  if (out.co.length || out.col.length || out.kw.length) { MAP[mk2] = out; saveMap(); }
  return out;
}
async function frItems(f) {
  const r = await frResolve(f);
  if (r.col.length) {
    const cols = await Promise.all(r.col.map(id => api('/collection/' + id).catch(() => ({ parts: [] }))));
    const parts = cols.flatMap(c => c.parts || []).filter(x => x.release_date && x.release_date <= today);
    return parts.sort((a, b) => a.release_date.localeCompare(b.release_date)).map(x => mk(x, 'm'));
  }
  const m = { sort_by: 'popularity.desc', 'vote_count.gte': 40 };
  if (r.co.length) m.with_companies = r.co.join('|'); else if (r.kw.length) m.with_keywords = r.kw.join('|'); else return [];
  const [a, b] = await Promise.all([disc(m, 1, null), disc(m, 2, null)]);
  return [...a, ...b];
}

async function resolveCur(c) {
  if (MAP[c.rid]) return ITEMS[MAP[c.rid].key] || MAP[c.rid];
  const path = c.k === 't' ? '/search/tv' : '/search/movie', yk = c.k === 't' ? 'first_air_date_year' : 'primary_release_year';
  let r = await api(path, { query: c.t, [yk]: c.y });
  let best = (r.results || [])[0];
  if (!best) {
    r = await api(path, { query: c.t });
    best = (r.results || []).map(x => ({ x, d: Math.abs(+(x.release_date || x.first_air_date || '0').slice(0, 4) - c.y) })).sort((a, b) => a.d - b.d)[0];
    best = best && best.d <= 2 ? best.x : null;
  }
  if (!best) return null;
  const it = mk(best, c.k);
  MAP[c.rid] = snap(it); CURKEY[it.key] = c; saveMap();
  return it;
}
function curItem(c) {
  const m = MAP[c.rid];
  if (m && m.key) return ITEMS[m.key] || m;
  return { key: 'c:' + c.rid, k: c.k, t: c.t, y: String(c.y), p: null, r: c.im, pend: true, tone: c.tone };
}

/* ---------- lists ---------- */
const isSeen = it => S.seen.includes(it.key), isLoved = it => S.loved.includes(it.key), isWatch = it => S.watch.includes(it.key), isNope = it => S.nope.includes(it.key);
const kindOk = it => !S.kind || it.k === S.kind;
const visible = list => list.filter(it => it && it.t && kindOk(it) && !isNope(it) && !isNever(it) && !(S.hide && isSeen(it)));
function toggle(kind, key) {
  const it = ITEMS[key]; if (!it) return;
  const on = !S[kind].includes(key);
  const rm = k => { S[k] = S[k].filter(x => x !== key); };
  if (on) { S[kind].push(key); if (kind === 'loved' && !S.seen.includes(key)) S.seen.push(key); if (kind !== 'watch') rm('watch'); if (kind === 'watch') { rm('seen'); rm('loved'); rm('nope'); } }
  else { rm(kind); if (kind === 'seen') rm('loved'); }
  if (S.seen.includes(key) || S.watch.includes(key) || S.nope.includes(key)) S.items[key] = snap(it); else delete S.items[key];
  S.queue = S.queue.filter(k => S.watch.includes(k)); S.fav10 = S.fav10.filter(k => S.loved.includes(k));
  save(); learnSoon();
}
const isFav = id => S.fav.some(f => f.id == id);
function toggleFav(id, n, d, p) {
  if (isFav(id)) S.fav = S.fav.filter(f => f.id != id); else S.fav.push({ id: +id, n, d: d || 'Acting', p: p || null });
  save();
}

/* ---------- rendering pieces ---------- */
function poster(it) {
  const h = hash(it.key), pal = PAL[it.tone ? TPAL[it.tone] : h % PAL.length] || PAL[0];
  const bd = isLoved(it) ? '<span class="l" title="Loved">' + I.heart + '</span>' : isSeen(it) ? '<span title="Seen">' + I.check + '</span>' : isWatch(it) ? '<span title="On your watchlist">' + I.plus + '</span>' : '';
  const img = it.p ? `<img src="${IMG}${Q().card}${esc(it.p)}" alt="" draggable="false" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('hi');this.remove()">` : '';
  return `<div class="p m${h % 4}${img ? ' hi' : ''}" style="--a:${pal[0]};--b:${pal[1]};--c:${pal[2]};--ang:${150 + h % 50}deg">${img}<span class="pc">${esc(it.y || '')}</span>${bd ? '<span class="bd">' + bd + '</span>' : ''}<span class="pt">${esc(it.t)}</span></div>`;
}
/* no "…": a line that doesn't fit shrinks a little; only as a last resort does a title wrap */
const shortT = t => { const i = t.indexOf(': '); return i > 2 && t.length > 22 ? t.slice(i + 2) : t; };
function fitText(root) {
  (root || document).querySelectorAll('.shh h2, .shh p, .ytx small, .ytx b, .cm, .st b, .st span, .ltile b').forEach(el => {
    el.style.fontSize = ''; el.style.whiteSpace = '';
    if (!el.clientWidth || el.scrollWidth <= el.clientWidth + 1) return;
    const base = parseFloat(getComputedStyle(el).fontSize), min = base * (el.tagName === 'H2' ? .66 : .84);
    let f = base; while (el.scrollWidth > el.clientWidth + 1 && f > min) { f -= .5; el.style.fontSize = f + 'px'; }
    if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = 'normal';
  });
}
const refit = debounce(() => fitText(view), 150);
addEventListener('resize', refit); if (document.fonts) document.fonts.ready.then(refit);
const card = it => `<button class="cd" data-open="${esc(it.key)}" aria-label="${esc(it.t)}${it.y ? ', ' + esc(it.y) : ''}">${poster(it)}<span class="cm">${esc(it.y || '')}${it.r ? ` · <b>${it.r.toFixed(1)}</b>` : ''}${it.k === 't' ? ' · TV' : ''}</span></button>`;
const skel = n => '<div class="sk"></div>'.repeat(n);
const head = (id, title, sub, more) => `<div class="shh"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${more ? `<button class="lnk" ${more}>See all</button>` : ''}<button class="arr" data-sc="-1" aria-label="Scroll left">${I.l}</button><button class="arr" data-sc="1" aria-label="Scroll right">${I.r}</button></div>`;

const LOAD = new Map(); let lid = 0;
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('seen-in'); const f = LOAD.get(e.target.id); LOAD.delete(e.target.id); if (f) f(e.target); } }), { rootMargin: '700px 0px' });
const arm = root => root.querySelectorAll('[data-lazy]').forEach(el => io.observe(el));

function lazyShelf(title, sub, loader, more, min = 4, id) {
  id = id || 'ls' + (++lid);
  LOAD.set(id, async el => {
    try {
      const items = visible(await loader());
      if (items.length < min) { el.remove(); return; }
      el.querySelector('.row').innerHTML = items.slice(0, 30).map(card).join(''); fitText(el);
    } catch (e) { if (e.auth) return authFail(); el.remove(); }
  });
  return `<section class="sh" id="${id}" data-lazy>${head(id, title, sub, more)}<div class="row" tabindex="0">${skel(6)}</div></section>`;
}
function curShelf(title, sub, list, more, min = 4, id) {
  const vis = list.filter(c => { const it = curItem(c); return kindOk(it) && !isNope(it) && !(S.hide && isSeen(it)); }).sort((a, b) => curScore(b) - curScore(a)).slice(0, 24);
  if (vis.length < min) return '';
  id = id || 'cs' + (++lid);
  LOAD.set(id, el => resolveMany(vis, el));
  return `<section class="sh" id="${id}" data-lazy>${head(id, title, sub, more)}<div class="row" tabindex="0">${vis.map(c => card(curItem(c))).join('')}</div></section>`;
}
async function resolveMany(list, el) {
  await Promise.all(list.map(async c => {
    if (MAP[c.rid]) return;
    try {
      const it = await resolveCur(c);
      const b = el.querySelector(`[data-open="c:${c.rid}"]`);
      if (!b || !it) return;
      if ((S.hide && isSeen(it)) || isNope(it)) b.remove(); else b.outerHTML = card(it);
    } catch (e) { if (e.auth) authFail(); }
  }));
}
const errBox = e => `<div class="err">${esc(e && e.message || 'Something went wrong loading this.')} ${e && e.auth ? '<a class="lnk" href="#library">Check your TMDB token</a>' : ''}</div>`;
function authFail() { if (!authShown) { authShown = true; view.insertAdjacentHTML('afterbegin', `<div class="pad">${errBox({ message: 'TMDB rejected your token, so nothing can load.', auth: true })}</div>`); } }
let authShown = false;

/* ---------- views ---------- */
let pickIx = 0, recCache = { v: -1, p: null };
function recs() {
  if (recCache.v === ver && recCache.p) return recCache.p;
  recCache = { v: ver, p: computeRecs() };
  return recCache.p;
}
async function computeRecs() {
  const seedKeys = (S.loved.length ? S.loved : S.seen).slice(-10);
  const seeds = seedKeys.map(k => S.items[k]).filter(Boolean), verb = S.loved.length ? 'loved' : 'watched';
  const tally = new Map();
  const add = (it, w, why, ws) => { if (!it) return; const t = tally.get(it.key) || { it, s: 0, why: '', ws: -1 }; t.s += w; if (ws > t.ws) { t.ws = ws; t.why = why; } tally.set(it.key, t); };
  await Promise.all(seeds.map(async s => { try { (await recsFor(s)).forEach((it, i) => add(it, 1 + (20 - i) / 20, `Because you ${verb} ${shortT(s.t)}.`, 1 + (20 - i) / 20)); } catch (e) {} }));
  await Promise.all(S.fav.slice(0, 8).map(async f => { try { (await personCredits(f.id, f.d)).slice(0, 20).forEach((it, i) => add(it, 1.6 - i / 40, `Because ${f.n} is one of your favourites.`, 5)); } catch (e) {} }));
  /* genres the user keeps rejecting count against a title */
  return [...tally.values()].filter(t => !S.seen.includes(t.it.key) && !S.nope.includes(t.it.key) && !isNever(t.it))
    .map(t => { t.s -= avOf(t.it) * 1.2; t.s += prefBoost(t.it) + tasteScore(t.it) + .25 * Math.log10((t.it.vc || 0) + 1); return t; })
    .sort((a, b) => b.s - a.s || b.it.r - a.it.r);
}
function genreAff() {
  const c = {};
  S.seen.forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { c[g] = (c[g] || 0) + (S.loved.includes(k) ? 2 : 1); }); });
  return Object.entries(c).filter(e => e[1] >= 3 && GNAME[e[0]]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => +e[0]);
}

async function fillHero() {
  const el = $('#hero'); if (!el) return;
  let list = [];
  try { list = await topTen(); } catch (e) { if (e.auth) return authFail(); }
  if (!$('#hero')) return;
  if (!list.length) { el.remove(); return; }
  const { it, why } = list[0];
  const more = $('#morepicks');
  if (more && list.length > 1) { more.hidden = false; more.querySelector('.row').innerHTML = list.slice(1, 10).map((t, i) => card(t.it).replace('<button class="cd"', `<button class="cd" data-rank="${i + 2}"`)).join(''); }
  const meta = [it.y, it.k === 't' ? 'Series' : '', it.r ? 'TMDB ' + it.r.toFixed(1) : ''].filter(Boolean).join(' · ');
  el.className = 'hero' + (it.b ? ' hbg' : '');
  if (it.b) el.style.setProperty('--img', `url("${IMG}${Q().back}${it.b}")`);
  el.innerHTML = `<button data-open="${esc(it.key)}" aria-label="${esc(it.t)}">${poster(it)}</button><div class="hh"><span class="eyb">Tonight's picks · #1</span><h1>${esc(it.t)}</h1><p class="meta">${esc(meta)}</p></div><div class="hb"><p class="log ov">${esc(it.ov || '')}</p><p class="meta" style="margin:-6px 0 14px">${esc(why || '')}</p><div class="btns"><button class="b pri" data-open="${esc(it.key)}">Details</button><button class="b" data-act="watch" data-id="${esc(it.key)}" aria-pressed="${isWatch(it)}">${I.plus}Watchlist</button><button class="b" data-act="nope" data-id="${esc(it.key)}">${I.x}Not interested</button><a class="b" href="#picks">${I.cards}Open Picks</a></div></div>`;
}

/* Discover: search on top, everything else as picture tiles. Filters live behind one button. */
function tileRows() {
  const decs = []; for (let y = Math.floor(new Date().getFullYear() / 10) * 10; y >= 1950; y -= 10) decs.push(y);
  return [
    ['tg', 'Genres', 'Popular and well rated first', (S.kind === 't' ? GENRES.t : GENRES.m).filter(g => ![10763, 10764, 10766, 10767].includes(g.id)).map(g => ({ id: 'g' + g.id, n: g.name, f: { gen: String(g.id) }, img: () => genreDisc(g.id) }))],
    ['tc', 'Themes', 'Hand-picked collections', SH.map(s => ({ id: 'c' + s[0], n: s[1], f: { cat: s[0] }, img: async () => (await Promise.all(CUR.filter(s[3]).sort((a, b) => curScore(b) - curScore(a)).slice(0, 3).map(c => resolveCur(c).catch(() => null)))).filter(Boolean) }))],
    S.kind === 't' ? null : ['ts', 'Studios and franchises', 'Franchises run in release order', FR.map(f => ({ id: 's' + f[0], n: f[1], f: { fr: f[0] }, img: () => frItems(f) }))],
    ['td', 'Decades', 'The best of every era', decs.map(y => ({ id: 'd' + y, n: 'The ' + y + 's', f: { dec: String(y) }, img: () => disc({ sort_by: 'vote_count.desc', 'primary_release_date.gte': y + '-01-01', 'primary_release_date.lte': (y + 9) + '-12-31' }, 1, undefined, true) }))],
    ['tr', 'Around the world', 'Acclaimed from everywhere', Object.keys(REGC).map(r => ({ id: 'r' + r, n: r, f: { reg: r }, img: () => disc({ with_origin_country: REGC[r], sort_by: 'vote_count.desc' }, 1, undefined, true) }))]
  ].filter(Boolean);
}
const tileKey = id => 'tile:' + id + ':' + (S.kind || 'a');
function tileH(t) {
  const b = MAP[tileKey(t.id)], pal = PAL[hash(t.id) % PAL.length];
  return `<button class="tile${b ? ' ld' : ''}${t.c ? ' ' + t.c : ''}" ${t.a || `data-tile="${esc(t.id)}"`} data-tid="${esc(t.id)}" style="--a:${pal[0]};--b:${pal[1]}${b ? `;--img:url('${IMG}w300${esc(b)}')` : ''}"><b>${esc(t.n)}</b>${t.bd !== undefined ? `<i class="tbd">${t.bd}</i>` : ''}${t.m != null ? `<span class="tm"><span style="width:${Math.round(t.m * 100)}%"></span></span>` : ''}</button>`;
}
/* a sideways row of picture tiles; each fades in a still from a well-known title once it scrolls near */
function tileSection(id, t, sub, tiles, cls) {
  LOAD.set(id, el => tiles.forEach(async tl => {
    if (!tl.img || MAP[tileKey(tl.id)]) return;
    try {
      const l = (await tl.img()) || [], it = l.filter(x => x && x.b).sort((a, b) => (b.vc || 0) - (a.vc || 0))[0]; if (!it) return;
      MAP[tileKey(tl.id)] = it.b; saveMap();
      const src = IMG + 'w300' + it.b, im = new Image(); im.src = src; await im.decode().catch(() => {});
      const btn = el.querySelector(`[data-tid="${CSS.escape(tl.id)}"]`); if (!btn) return;
      btn.style.setProperty('--img', `url('${src}')`); btn.classList.add('ld');
    } catch (e) { if (e.auth) authFail(); }
  }));
  return `<section class="sh${cls ? ' ' + cls : ''}" id="${id}" data-lazy>${head(id, t, sub, '')}<div class="row tiles" tabindex="0">${tiles.map(tileH).join('')}</div></section>`;
}
function tilesHTML() { return tileRows().map(([id, t, sub, tiles]) => tileSection(id, t, sub, tiles)).join('') + '<div style="height:24px"></div>'; }
const fCount = () => groups().filter(g => D[g[0]]).length + (D.sort !== 'popularity.desc' ? 1 : 0);
const fSummary = () => groups().filter(g => D[g[0]]).map(g => (g[2].find(o => String(o[0]) === D[g[0]]) || [0, ''])[1]).filter(Boolean).join(' · ');
const SORTS = [['popularity.desc', 'Popular'], ['vote_average.desc', 'Top rated'], ['primary_release_date.desc', 'Newest'], ['primary_release_date.asc', 'Oldest']];
function discover() {
  view.innerHTML = `<div class="pad"><h1 class="ttl">Discover</h1><div class="search"><label for="q">${I.search}<input id="q" type="search" placeholder="Title, director or actor" autocomplete="off" value="${esc(D.q)}"></label><button class="fbtn" id="fbtn" data-fsheet aria-label="Filters"></button></div><div id="ppl"></div></div><div id="dbody"></div>`;
  const q = $('#q');
  q.addEventListener('input', debounce(() => { D.q = q.value; D.page = 1; discBody(); }, 350));
  discBody();
}
function discBody() {
  const b = $('#dbody'); if (!b) return;
  const n = fCount(), fb = $('#fbtn'); if (fb) fb.innerHTML = I.edit + (n ? `<i>${n}</i>` : '');
  const act = !!(D.q.trim() || groups().some(g => D[g[0]]) || D.sort !== 'popularity.desc');
  if (act) { if (!$('#res')) b.innerHTML = `<div class="pad"><div id="res"></div></div>`; results(); }
  else { const p = $('#ppl'); if (p) p.innerHTML = ''; if (b.dataset.mode !== 'tiles') { b.innerHTML = tilesHTML(); arm(b); fitText(b); } }
  b.dataset.mode = act ? 'res' : 'tiles';
}
/* colour wheel: hue around the ring, strength towards the edge, brightness on the slider (kept in a readable range) */
function wheelSheet() {
  cur = curP = null; hist = []; show();
  let [h, sa, v] = hexHsv(S.acc || '#e5383b');
  panel.innerHTML = sbar() + `<h2 class="ph">Any colour</h2><p class="meta">Drag around the wheel, and use the slider for brightness.</p><div class="wheel" id="wheel"><span class="wdot" id="wdot"></span></div><input class="wl" id="wl" type="range" min="30" max="100" value="${Math.round(v)}" aria-label="Brightness"><div class="wprev"><span class="lnk">Links look like this</span><button class="b pri" data-close>Use this colour</button></div>`;
  const wh = $('#wheel'), dot = $('#wdot'), sl = $('#wl');
  const paint = () => { S.acc = hsvHex(h, sa, v); applyLook(); wh.style.setProperty('--wv', v); const R = wh.clientWidth / 2, a = h * Math.PI / 180, d = R * Math.min(1, sa / 100); dot.style.left = (R + Math.cos(a) * d) + 'px'; dot.style.top = (R + Math.sin(a) * d) + 'px'; };
  const pick = e => { const r = wh.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; h = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; sa = Math.min(100, Math.hypot(x, y) / (r.width / 2) * 100); paint(); };
  wh.addEventListener('pointerdown', e => { wh.setPointerCapture(e.pointerId); pick(e); });
  wh.addEventListener('pointermove', e => { if (wh.hasPointerCapture(e.pointerId)) pick(e); });
  wh.addEventListener('pointerup', () => save());
  sl.addEventListener('input', () => { v = +sl.value; paint(); }); sl.addEventListener('change', () => save());
  requestAnimationFrame(paint); dirty = true;
}
function filterSheet() {
  cur = curP = null; hist = []; show();
  panel.innerHTML = sbar() + `<h2 class="ph">Filters</h2><div class="fg"><span>Sort</span><div class="chips">${SORTS.map(o => `<button class="ch" data-sortv="${o[0]}" aria-pressed="${D.sort === o[0]}">${o[1]}</button>`).join('')}</div></div><div id="fl">${filtersHTML()}</div><div class="fdone"><button class="b" data-fclear>Clear all</button><button class="b pri" data-close>Show results</button></div>`;
}

const freshD = () => ({ q: '', cat: '', fr: '', gen: '', reg: '', dec: '', len: '', rate: '', sort: 'popularity.desc', page: 1 });
let D = freshD(), Dres = [], Ddone = false;
function groups() {
  const decs = []; for (let y = Math.floor(new Date().getFullYear() / 10) * 10; y >= 1920; y -= 10) decs.push([String(y), y + 's']);
  return [
    ['cat', 'Theme', SH.map(s => [s[0], s[1]])],
    ['gen', 'Genre', (S.kind === 't' ? GENRES.t : GENRES.m).map(g => [String(g.id), g.name])],
    ['fr', 'Studio', S.kind === 't' ? [] : FR.map(f => [f[0], f[1]])],
    ['reg', 'Region', Object.keys(REGC).map(r => [r, r])],
    ['dec', 'Decade', decs],
    ['len', 'Length', S.kind === 't' ? [] : [['s', 'Under 95 min'], ['m', '95 to 120 min'], ['l', '2 to 2½ hours'], ['x', 'Over 2½ hours']]],
    ['rate', 'Rating', [['7', '7+'], ['7.5', '7.5+'], ['8', '8+']]]
  ].filter(g => g[2].length);
}
const filtersHTML = () => groups().map(g => `<div class="fg"><span>${g[1]}</span><div class="chips">${g[2].map(o => `<button class="ch" data-f="${g[0]}" data-v="${esc(o[0])}" aria-pressed="${D[g[0]] === String(o[0])}">${esc(o[1])}</button>`).join('')}</div></div>`).join('');
let rq = 0;
async function results(append) {
  const my = ++rq, res = $('#res'); if (!res) return;
  if (!append) { Dres = []; Ddone = false; res.innerHTML = `<div class="grid" style="margin-top:16px">${skel(9)}</div>`; }
  const q = D.q.trim(), ppl = $('#ppl');
  if (!append && ppl) { ppl.innerHTML = ''; if (q.length > 1) api('/search/person', { query: q }).then(r => { if (my !== rq) return; const ps = (r.results || []).filter(p => p.known_for_department === 'Acting' || p.known_for_department === 'Directing' || p.known_for_department === 'Writing').slice(0, 6); if (ps.length) ppl.innerHTML = `<div class="prow">${ps.map(p => `<button class="pp" data-person="${p.id}" data-pn="${esc(p.name)}"><span>${p.profile_path ? `<img src="${IMG}w185${esc(p.profile_path)}" alt="" loading="lazy">` : esc(p.name.split(' ').map(w => w[0]).slice(0, 2).join(''))}</span><b>${esc(p.name)}</b></button>`).join('')}</div>`; }).catch(() => {}); }
  try {
    let items = [], cur = null;
    if (D.cat) { cur = CUR.filter(SHM[D.cat][3]).sort((a, b) => curScore(b) - curScore(a)); items = cur.map(curItem); Ddone = true; }
    else if (D.fr) { items = await frItems(FRM[D.fr]); Ddone = true; }
    else if (q) {
      /* a search by name always covers films and series, whatever the Films/Series switch says */
      const r = await api('/search/multi', { query: q, page: D.page, include_adult: false });
      items = r.results.map(x => mk(x)).filter(Boolean); Ddone = D.page >= (r.total_pages || 1);
    } else {
      const m = { sort_by: D.sort };
      if (D.sort === 'vote_average.desc') m['vote_count.gte'] = 300;
      if (D.gen) m.with_genres = D.gen;
      if (D.reg) m.with_origin_country = REGC[D.reg];
      if (D.dec) { m['primary_release_date.gte'] = D.dec + '-01-01'; m['primary_release_date.lte'] = (+D.dec + 9) + '-12-31'; }
      if (D.sort.startsWith('primary_release_date') && !D.dec) m['primary_release_date.lte'] = today;
      if (D.len) { const L = { s: [0, 94], m: [95, 120], l: [121, 150], x: [151, 999] }[D.len]; m['with_runtime.gte'] = L[0]; m['with_runtime.lte'] = L[1]; }
      if (D.rate) { m['vote_average.gte'] = D.rate; m['vote_count.gte'] = Math.max(m['vote_count.gte'] || 0, 150); }
      if (D.sort.startsWith('primary_release_date')) m['vote_count.gte'] = Math.max(m['vote_count.gte'] || 0, 20);
      let mm = m;
      if (S.kind !== 't' && D.gen && !GENRES.m.some(g => g.id == D.gen)) mm = null;
      items = await disc(mm, D.page, undefined, true); Ddone = items.length < 10;
    }
    if (my !== rq) return;
    if (cur) items = items.filter(it => kindOk(it));
    const fresh = items.filter(it => it && !Dres.some(x => x.key === it.key));
    Dres = Dres.concat(fresh);
    const shown = q ? Dres.slice() : Dres.filter(it => kindOk(it) && !(S.hide && isSeen(it)) && !isNope(it)), hidden = Dres.length - shown.length;
    const active = q || groups().some(g => D[g[0]]);
    const sum = fSummary();
    res.innerHTML = `<div class="cnt"><span>${sum ? esc(sum) + ' · ' : ''}${shown.length}${Ddone ? '' : '+'} title${shown.length === 1 ? '' : 's'}${hidden ? ` · ${hidden} hidden` : ''}</span><span>${hidden ? '<button class="lnk" data-showseen>Show seen</button> ' : ''}${active ? '<button class="lnk" data-clear>Clear</button>' : ''}</span></div>` +
      (shown.length ? `<div class="grid">${shown.map(card).join('')}</div>` : `<div class="empty">Nothing matches that combination. Try loosening a filter.</div>`) +
      (Ddone ? '' : `<div class="more"><button class="b" data-more>Load more</button></div>`);
    if (cur) resolveMany(cur, res);
  } catch (e) { if (my === rq) res.innerHTML = errBox(e); }
}

async function foryou() {
  const n = S.loved.length || S.seen.length;
  let h = `<div class="pad"><h1 class="ttl">For you</h1>`;
  if (!n && !S.fav.length) { view.innerHTML = h + `<div class="empty">Mark a few things you've seen and loved, or add favourite directors and actors, and your recommendations will appear here.<br><br><a class="b pri" href="#library">Add what you've seen</a></div></div>`; return; }
  if (S.fav.length) h += `<p class="meta">Your favourite directors and actors:</p><div class="chips wrap" style="margin:10px 0 16px">${S.fav.map(f => `<button class="ch fav" data-person="${f.id}" data-pn="${esc(f.n)}">${I.star}${esc(f.n)}</button>`).join('')}</div>`;
  const c = {}; S.seen.forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { c[g] = (c[g] || 0) + (S.loved.includes(k) ? 2 : 1); }); });
  const top = Object.entries(c).filter(e => GNAME[e[0]]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (top.length) h += `<p class="meta">Built from ${n} title${n === 1 ? '' : 's'} you ${S.loved.length ? 'loved' : 'have seen'}. You lean towards:</p><div class="chips wrap" style="margin:10px 0 4px">${top.map(([g, k]) => `<button class="ch" data-gen="${g}">${esc(GNAME[g])} <small>${k}</small></button>`).join('')}</div>`;
  h += `</div><div id="fyr"><section class="sh"><div class="row">${skel(6)}</div></section></div>`;
  S.loved.slice(-4).reverse().map(k => S.items[k]).filter(Boolean).forEach(s => { h += lazyShelf('More like ' + s.t, '', () => recsFor(s)); });
  S.fav.slice(0, 6).forEach(f => { h += lazyShelf((f.d === 'Directing' ? 'More from ' : 'More with ') + f.n, '', () => personCredits(f.id, f.d), `data-person="${f.id}" data-pn="${esc(f.n)}"`, 1); });
  view.innerHTML = h; arm(view);
  try {
    const r = (await recs()).filter(t => kindOk(t.it) && !(S.hide && isSeen(t.it)));
    const el = $('#fyr'); if (!el) return;
    el.innerHTML = r.length ? `<section class="sh">${head('', 'Top picks for you', 'Ranked by how often they come up across everything you love')}<div class="row" tabindex="0">${r.slice(0, 15).map(t => card(t.it)).join('')}</div></section>` + (r.length > 15 ? `<div class="pad"><h2 class="bh" style="margin-top:28px">Also for you</h2><div class="grid">${r.slice(15, 60).map(t => card(t.it)).join('')}</div></div>` : '') : '';
  } catch (e) { const el = $('#fyr'); if (el) el.innerHTML = `<div class="pad">${errBox(e)}</div>`; }
}

let qaq = 0;
async function qaList(v) {
  const el = $('#qal'); if (!el) return; const my = ++qaq, q = v.trim();
  let list = [];
  try {
    if (q) { const r = await api('/search/multi', { query: q }); list = r.results.map(x => mk(x)).filter(Boolean).slice(0, 10); }
    else list = visible(await Promise.all(CUR.filter(has('bucket')).slice(0, 14).map(c => resolveCur(c).catch(() => null)))).filter(Boolean).slice(0, 6);
  } catch (e) { if (my === qaq) el.innerHTML = errBox(e); return; }
  if (my !== qaq) return;
  el.innerHTML = (q ? '' : '<p class="meta" style="margin:10px 0 0">Seen any of these bucket-list titles?</p>') + list.map(it => `<div class="qr"><button class="tx" data-open="${esc(it.key)}" style="text-align:left"><b>${esc(it.t)}</b><span>${esc(it.y || '')}${it.k === 't' ? ' · Series' : ''}</span></button><button class="ib" data-act="seen" data-id="${esc(it.key)}" data-qa aria-pressed="${isSeen(it)}" aria-label="Seen">${I.check}</button><button class="ib" data-act="loved" data-id="${esc(it.key)}" data-qa aria-pressed="${isLoved(it)}" aria-label="Loved">${I.heart}</button></div>`).join('') + (q && !list.length ? '<p class="meta" style="margin-top:10px">No matches.</p>' : '');
}
let pqq = 0;
async function pqList(v) {
  const el = $('#pql'); if (!el) return; const my = ++pqq, q = v.trim();
  if (!q) { el.innerHTML = ''; return; }
  try {
    const r = await api('/search/person', { query: q }); if (my !== pqq) return;
    const ps = (r.results || []).filter(p => ['Acting', 'Directing', 'Writing'].includes(p.known_for_department)).slice(0, 12);
    el.innerHTML = ps.length ? pkRow('pk-q', 'Results', '', ps.map((p, i) => { const k = (p.known_for || []).find(k => k.poster_path); return pkCard({ id: p.id, n: p.name, p: p.profile_path, d: p.known_for_department, posters: (p.known_for || []).filter(k => k.poster_path).slice(0, 5).map(k => [k.poster_path, k.title || k.name]), sub: roleOf(p.known_for_department) + (k ? ' · ' + shortT(k.title || k.name) : '') }, i); }).join('')) : '<p class="meta pad" style="margin-top:6px">No one found.</p>';
    pkFill(el);
  } catch (e) { if (my === pqq) el.innerHTML = errBox(e); }
}
const roleOf = d => d === 'Directing' ? 'Director' : d === 'Writing' ? 'Writer' : d === 'Creator' ? 'Creator' : 'Actor';
const headshot = (p, attrs, badge, role) => `<button class="pp${p.add ? ' add' : ''}" ${attrs}><span>${p.p ? `<img src="${IMG}w185${esc(p.p)}" alt="" loading="lazy">` : `<span class="ini">${p.add ? I.plus : esc(String(p.n).split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`}${badge !== undefined ? `<i class="tbd">${badge}</i>` : ''}</span><b>${esc(p.n)}</b>${role ? `<small>${esc(role)}</small>` : ''}</button>`;
const favBtn = p => headshot(p, `data-fav="${p.id}" data-fn="${esc(p.n)}" data-fd="${esc(p.d || 'Acting')}" data-fp="${esc(p.p || '')}" data-pq`, isFav(p.id) ? I.check : I.plus, roleOf(p.d));
/* People cards: a face and their best-known film, stacked like two cards. The corner button flips them. */
const pkPosters = id => { const v = MAP['pkp:' + id]; return !v ? null : Array.isArray(v[0]) ? v : [v]; };
const pkLayer = (c, d, inner, label) => `<button class="pkl" style="--d:${d};--v:${Math.min(d, 3)}" data-person="${c.id}" data-pn="${esc(c.n)}" aria-label="${esc(label)}">${inner}</button>`;
const pkImg = (pp, alt) => `<img src="${IMG}w342${esc(pp)}" alt="${esc(alt || '')}" loading="lazy" draggable="false">`;
/* a stack: their face on top, then up to five of their films behind it */
function pkCard(c, i) {
  const ps = (c.posters && c.posters.length ? c.posters : pkPosters(c.id) || []).slice(0, 5), fav = isFav(c.id), sub = c.sub || roleOf(c.d);
  const face = c.p ? pkImg(c.p) : `<span class="ini">${esc(String(c.n).split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`;
  const layers = [pkLayer(c, 0, face, c.n), ...(ps.length ? ps.map((pp, j) => pkLayer(c, j + 1, pkImg(pp[0], pp[1]), pp[1] || c.n)) : [pkLayer(c, 1, '<span class="sk"></span>', c.n)])];
  return `<div class="pkc" style="animation-delay:${Math.min(i || 0, 6) * 45}ms"><div class="pk"${ps.length ? '' : ` data-need="${c.id}" data-nd="${esc(c.d || 'Acting')}"`}>${layers.reverse().join('')}
    <button class="pksw" data-pkswap aria-label="Flip through ${esc(c.n)} and their work">${I.shuf}</button>
    <button class="pkfav" data-fav="${c.id}" data-fn="${esc(c.n)}" data-fd="${esc(c.d || 'Acting')}" data-fp="${esc(c.p || '')}" data-pq aria-label="${fav ? 'Remove from' : 'Add to'} your people"><i class="tbd">${fav ? I.check : I.plus}</i></button>
  </div><b class="pkn">${esc(c.n)}</b><small>${esc(sub)}</small></div>`;
}
const setD = (el, d) => { el.style.setProperty('--d', d); el.style.setProperty('--v', Math.min(d, 3)); };
/* the top card slides out, tucks in at the back, and everything else steps forward one place */
function pkSwap(pk) {
  if (!pk || pk.dataset.busy) return;
  const ls = [...pk.querySelectorAll('.pkl')], n = ls.length; if (n < 2) return;
  pk.dataset.busy = '1';
  const top = ls.find(l => +l.style.getPropertyValue('--d') === 0);
  const v = Math.min(n - 1, 3), e = 'cubic-bezier(.22,.9,.24,1)';
  top.style.setProperty('--backT', `translate(${v * 8}px,${-v * 8}px) rotate(${v * 3.5}deg) scale(${1 - v * .045})`);
  ls.forEach(l => { if (l !== top) setD(l, +l.style.getPropertyValue('--d') - 1); });
  top.style.animation = `pkOut .62s ${e} forwards`;
  setTimeout(() => { setD(top, n - 1); top.style.animation = ''; delete pk.dataset.busy; }, 640);
}
/* fill in films for cards that didn't come with any */
function pkFill(root) {
  (root || view).querySelectorAll('.pk[data-need]').forEach(async pk => {
    const id = pk.dataset.need; pk.removeAttribute('data-need');
    try {
      const ps = (await personCredits(id, pk.dataset.nd)).filter(x => x.p).slice(0, 5).map(x => [x.p, x.t]); if (!ps.length) return;
      MAP['pkp:' + id] = ps; saveMap();
      const sk = pk.querySelector('.pkl .sk'); if (!sk) return;
      const first = sk.parentNode, n = pk.querySelector('.pkl[style*="--d:0"]');
      first.innerHTML = pkImg(ps[0][0], ps[0][1]);
      ps.slice(1).forEach((pp, j) => { const b = document.createElement('div'); b.innerHTML = pkLayer({ id, n: first.dataset.pn }, j + 2, pkImg(pp[0], pp[1]), pp[1]); pk.insertBefore(b.firstChild, pk.firstChild); });
      void n;
    } catch (e) {}
  });
}
const pkRow = (id, t, sub, inner) => `<section class="sh ysh" id="${id}">${head('', t, sub, '')}<div class="row pkrow" tabindex="0">${inner || '<div class="sk"></div>'.repeat(4)}</div></section>`;
function pkPut(id, cards) { const sec = $('#' + id); if (!sec) return; if (!cards.length) { sec.remove(); return; } sec.querySelector('.row').innerHTML = cards.map(pkCard).join(''); fitText(sec); pkFill(sec); }
function favl() {
  const sec = $('#pk-fav'); if (!sec) return;
  sec.querySelector('.row').innerHTML = S.fav.length ? S.fav.slice().reverse().map(pkCard).join('') : `<div class="pkc pkempty"><div class="pk"><button class="pkl" data-focus="pq"><span class="ini">${I.plus}</span></button></div><b class="pkn">No one yet</b><small>Find someone above, or add a suggestion below</small></div>`;
  pkFill(sec);
}
function syncFavBtns() { view.querySelectorAll('[data-fav][data-pq]').forEach(b => { const on = isFav(b.dataset.fav), bd = b.querySelector('.tbd'); if (bd) bd.innerHTML = on ? I.check : I.plus; b.setAttribute('aria-label', (on ? 'Remove from' : 'Add to') + ' your people'); }); favl(); }
/* credits of a film, cached: directors and the top-billed cast */
async function filmCrew(k, id, key) {
  let c = MAP['crd:' + key];
  if (!c) { const r = await api(`/${k === 't' ? 'tv' : 'movie'}/${id}/credits`); c = { d: (r.crew || []).filter(x => x.job === 'Director' || x.job === 'Creator').map(x => [x.id, x.name, x.profile_path]), c: (r.cast || []).slice(0, 5).map(x => [x.id, x.name, x.profile_path]) }; MAP['crd:' + key] = c; saveMap(); }
  return c;
}
/* suggestions: who's behind and in what you love, who's popular, and who made the most-watched films */
async function peopleRows() {
  const loved = S.loved.map(k => ITEMS[k] || S.items[k]).filter(it => it && it.p).slice(-20);
  const dir = {}, cast = {};
  await Promise.all(loved.map(async it => {
    try {
      const c = await filmCrew(it.k, it.id, it.key);
      c.d.forEach(([id, n, pp]) => { const o = dir[id] || (dir[id] = { id, n, p: pp, d: 'Directing', c: 0, posters: [], pt: it.t }); o.c++; if (o.posters.length < 5) o.posters.push([it.p, it.t]); });
      c.c.forEach(([id, n, pp]) => { const o = cast[id] || (cast[id] = { id, n, p: pp, d: 'Acting', c: 0, posters: [], pt: it.t }); o.c++; if (o.posters.length < 5) o.posters.push([it.p, it.t]); });
    } catch (e) {}
  }));
  const pick = (o, word) => Object.values(o).filter(x => !isFav(x.id) && x.p).sort((a, b) => b.c - a.c).slice(0, 14).map(x => Object.assign(x, { sub: x.c > 1 ? `${word} ${x.c} you loved` : `${word === 'Made' ? 'Made' : 'In'} ${shortT(x.pt)}` }));
  pkPut('pk-dir', pick(dir, 'Made'));
  pkPut('pk-cast', Object.values(cast).filter(x => x.c > 1 || Object.keys(cast).length < 30).length ? pick(cast, 'In') : []);
  try {
    const [a, b] = await Promise.all([1, 2].map(pg => api('/person/popular', { page: pg })));
    const pop = [...new Map([...a.results, ...b.results].map(x => [x.id, x])).values()].filter(x => x.profile_path && !isFav(x.id) && ['Acting', 'Directing'].includes(x.known_for_department) && (x.known_for || []).some(k => k.poster_path));
    pkPut('pk-pop', pop.slice(0, 16).map(x => { const k = x.known_for.find(k => k.poster_path); return { id: x.id, n: x.name, p: x.profile_path, d: x.known_for_department, posters: x.known_for.filter(k => k.poster_path).slice(0, 5).map(k => [k.poster_path, k.title || k.name]), sub: `${roleOf(x.known_for_department)} · ${shortT(k.title || k.name)}` }; }));
  } catch (e) { pkPut('pk-pop', []); }
  try {
    const top = (await api('/discover/movie', { sort_by: 'vote_count.desc', page: 1 })).results.slice(0, 20), big = {};
    await Promise.all(top.map(async m => { try { const c = await filmCrew('m', m.id, 'm:' + m.id); c.d.forEach(([id, n, pp]) => { const o = big[id] || (big[id] = { id, n, p: pp, d: 'Directing', c: 0, posters: [], pt: m.title }); o.c++; if (m.poster_path && o.posters.length < 5) o.posters.push([m.poster_path, m.title]); }); } catch (e) {} }));
    pkPut('pk-big', Object.values(big).filter(x => !isFav(x.id) && x.p).sort((a, b) => b.c - a.c).slice(0, 14).map(x => Object.assign(x, { sub: x.c > 1 ? `Director · ${x.c} of the most-watched` : `Director · ${shortT(x.pt)}` })));
  } catch (e) { pkPut('pk-big', []); }
}

/* SIA2 codes move lists between devices running this app: exact TMDB keys, so no searching needed. */
function exportCode() {
  const keys = [...new Set([...S.seen, ...S.loved, ...S.watch, ...S.nope])], items = {};
  keys.forEach(k => { if (S.items[k]) items[k] = S.items[k]; });
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 2, seen: S.seen, loved: S.loved, watch: S.watch, nope: S.nope, items, fav: S.fav, queue: S.queue, fav10: S.fav10 }));
  let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'SIA2:' + btoa(bin);
}
function mergeV2(data) {
  let added = 0;
  ['seen', 'loved', 'watch', 'nope'].forEach(l => (data[l] || []).forEach(k => {
    const it = data.items && data.items[k]; if (!it || !it.key) return;
    if (!S.items[k]) S.items[k] = it;
    if (!ITEMS[k]) ITEMS[k] = Object.assign({}, it);
    if (!S[l].includes(k)) { S[l].push(k); added++; }
  }));
  S.loved.forEach(k => { if (!S.seen.includes(k)) S.seen.push(k); });
  S.watch = S.watch.filter(k => !S.seen.includes(k) && !S.nope.includes(k));
  (data.queue || []).forEach(k => { if (S.watch.includes(k) && !S.queue.includes(k)) S.queue.push(k); });
  (data.fav10 || []).forEach(k => { if (S.loved.includes(k) && !S.fav10.includes(k) && S.fav10.length < 10) S.fav10.push(k); });
  let favs = 0; (data.fav || []).forEach(f => { if (f && f.id && !isFav(f.id)) { S.fav.push(f); favs++; } });
  save(); you();
  $('#impmsg').textContent = `Combined. Added ${added} list entr${added === 1 ? 'y' : 'ies'}${favs ? ` and ${favs} favourite ${favs === 1 ? 'person' : 'people'}` : ''}. Anything already here was kept.`;
}
async function runImport(code) {
  const msg = $('#impmsg'); const say = t => { if (msg) msg.textContent = t; };
  let data;
  try { const b = atob(code.trim().replace(/^SIA[12]:/, '').replace(/\s+/g, '')); data = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, ch => ch.charCodeAt(0)))); }
  catch (e) { say('That code doesn\'t look right. Copy it again and paste the whole thing.'); return; }
  if (data && data.v === 2) return mergeV2(data);
  const lists = ['seen', 'loved', 'watch'], all = [];
  lists.forEach(l => (data[l] || []).forEach(e => all.push([l, e])));
  let done = 0, miss = [];
  const resolveOne = async e => { const [t, y, k] = e; const c = CURBY[slug(t) + '-' + y] || { rid: slug(t) + '-' + y, t, y: +y, k: k || 'm' }; return resolveCur(c); };
  const cache = {};
  for (let i = 0; i < all.length; i += 6) {
    await Promise.all(all.slice(i, i + 6).map(async ([l, e]) => {
      const id = e.join('|');
      try { const it = cache[id] || (cache[id] = await resolveOne(e)); if (!it) { miss.push(e[0]); return; }
        if (!S[l].includes(it.key)) S[l].push(it.key); S.items[it.key] = snap(it); } catch (err) { miss.push(e[0]); }
      done++; say(`Importing… ${done} of ${all.length}`);
    }));
  }
  S.watch = S.watch.filter(k => !S.seen.includes(k));
  for (const n of data.fav || []) { try { const r = await api('/search/person', { query: n }); const p = (r.results || [])[0]; if (p && !isFav(p.id)) S.fav.push({ id: p.id, n: p.name, d: p.known_for_department, p: p.profile_path }); } catch (e) {} }
  save();
  you();
  $('#impmsg').textContent = `Imported ${all.length - miss.length} of ${all.length} titles${(data.fav || []).length ? ' and your favourite people' : ''}.` + (miss.length ? ' Couldn\'t match: ' + [...new Set(miss)].join(', ') + '.' : '');
}

function setup(msg) {
  view.innerHTML = `<div class="pad setup"><h1 class="ttl">Welcome to SeenItAll</h1>
  <p>SeenItAll gets its films, posters, trailers and streaming info from TMDB, the free film database. It needs your free TMDB key to do that. You only do this once, and it's saved on this device.</p>
  <ol><li>Sign in at <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener">themoviedb.org → Settings → API</a></li><li>Copy the <b>API Read Access Token</b>, the long one starting <i>eyJ</i></li><li>Paste it below</li></ol>
  <form id="tokf"><div class="search"><label for="tok"><input id="tok" type="password" autocomplete="off" placeholder="Paste your token" value=""></label></div><button class="b pri" type="submit">Connect</button></form>
  <p class="meta" id="tokmsg">${esc(msg || '')}</p>
  <h2 class="bh" style="margin-top:34px">Already use SeenItAll?</h2><p class="meta">Sign in and your lists, settings and TMDB key come with you.</p>${signInForm()}</div>`;
  googleReady().then(g => { const el = $('#acg'); if (el && g) el.innerHTML = `<button class="b gbtn" data-google>Continue with Google</button>`; });
  $('#tokf').addEventListener('submit', async e => {
    e.preventDefault();
    const v = $('#tok').value.trim(); if (!v) return;
    $('#tokmsg').textContent = 'Checking…'; memo.clear(); S.token = v;
    try { await loadGenres(); save(); authShown = false; last = ''; ready = Promise.resolve(); if (!location.hash && S.start !== 'home') history.replaceState(null, '', '#picks'); route(true); }
    catch (err) { S.token = ''; $('#tokmsg').textContent = err.auth ? 'TMDB didn\'t accept that token. Check you copied the whole Read Access Token.' : 'Couldn\'t reach TMDB. Check your connection and try again.'; }
  });
}

/* ---------- detail + person sheets ---------- */
let cur = null, curP = null, curF = null, hist = [], dirty = false;
function show() { panel.classList.remove('addp'); closePop(); if (sheet.hidden) { sheet.hidden = false; document.body.classList.add('lock'); } panel.scrollTop = 0; }
function pushCur() { if (!sheet.hidden && (cur || curP || curF)) hist.push(cur ? { f: cur } : curP ? { p: curP } : { x: curF }); curF = null; }
function closeD() { trailersDone(); sheet.hidden = true; document.body.classList.remove('lock'); panel.innerHTML = ''; cur = curP = curF = null; hist = []; if (dirty) { dirty = false; if (last === 'picks') { if (!DK) deck(); else renderDk(0); } else route(true); } }
function goBack() { const h = hist.pop(); if (!h) return; if (h.f) openD(h.f, false); else if (h.x) factSheet(h.x, false); else openP(h.p.id, h.p.n, false); }
const sbar = () => `<div class="sbar">${hist.length ? `<button class="x" data-back aria-label="Back">${I.back}</button>` : '<span></span>'}<button class="x" data-close aria-label="Close">${I.x}</button></div>`;
const hidBar = key => S.nope.includes(key) ? `<div class="hidbar"><span>You marked this Not interested, so it's hidden everywhere.</span><button class="b pri" data-unhide="${esc(key)}">Bring it back</button></div>` : '';
const actBtns = it => [['seen', 'Seen', I.check], ['loved', 'Loved', I.heart], ['watch', 'Watchlist', I.plus], ['nope', S.nope.includes(it.key) ? 'Hidden · tap to undo' : 'Not interested', I.x]].map(([k, l, ic]) => `<button class="b" data-act="${k}" data-id="${esc(it.key)}" aria-pressed="${S[k].includes(it.key)}">${ic}${l}</button>`).join('') + `<button class="b" data-plsheet="${esc(it.key)}">${PLI}Playlist</button>`;

async function openD(key, push = true) {
  if (key.startsWith('c:')) {
    const c = CURBY[key.slice(2)]; if (!c) return;
    if (push) pushCur(); cur = key; curP = null; show();
    panel.innerHTML = sbar() + `<h2 class="ph">${esc(c.t)}</h2><div class="sk wide"></div>`;
    try { const it = await resolveCur(c); if (cur !== key) return; if (!it) { panel.innerHTML = sbar() + `<h2 class="ph">${esc(c.t)}</h2><div class="err">Couldn't find this one on TMDB.</div>`; return; } cur = null; return openD(it.key, false); }
    catch (e) { if (cur === key) panel.insertAdjacentHTML('beforeend', errBox(e)); return; }
  }
  if (push) pushCur(); cur = key; curP = null; show();
  const it0 = ITEMS[key];
  panel.innerHTML = sbar() + hidBar(key) + (it0 ? `<div class="dh">${poster(it0)}<div><h2>${esc(it0.t)}</h2><p class="meta">${esc(it0.y || '')}</p></div></div>` : '') + '<div class="sk wide"></div>';
  const [k, id] = key.split(':');
  try {
    const d = await api(`/${k === 't' ? 'tv' : 'movie'}/${id}`, { append_to_response: 'credits,videos,watch/providers,recommendations', include_video_language: 'en,null' });
    if (cur !== key) return;
    renderD(key, d);
  } catch (e) { if (cur === key) panel.insertAdjacentHTML('beforeend', errBox(e)); }
}
function renderD(key, d) {
  const k = key[0], it = mk(d, k), c = CURKEY[key];
  if (S.items[key]) { S.items[key] = snap(it); save(); }
  const dirs = (k === 't' ? (d.created_by || []) : (d.credits && d.credits.crew || []).filter(p => p.job === 'Director')).map(p => ({ id: p.id, n: p.name, d: 'Directing', p: p.profile_path }));
  const cast = (d.credits && d.credits.cast || []).slice(0, 10).map(p => ({ id: p.id, n: p.name, d: 'Acting', p: p.profile_path }));
  const rt = k === 't' ? [d.number_of_seasons ? d.number_of_seasons + ' season' + (d.number_of_seasons > 1 ? 's' : '') : '', d.episode_run_time && d.episode_run_time[0] ? d.episode_run_time[0] + ' min episodes' : ''].filter(Boolean).join(', ') : dur(d.runtime);
  const ctry = (d.production_countries || []).map(x => x.name === 'United Kingdom' ? 'UK' : x.name === 'United States of America' ? 'US' : x.name).slice(0, 2).join(', ');
  const vids = (d.videos && d.videos.results || []).filter(v => v.site === 'YouTube');
  const tr = vids.find(v => v.type === 'Trailer' && v.official) || vids.find(v => v.type === 'Trailer') || vids.find(v => v.type === 'Teaser');
  const wp = d['watch/providers'] && d['watch/providers'].results && d['watch/providers'].results[S.region];
  const person = p => `<button class="ch${isFav(p.id) ? ' fav' : ''}" data-person="${p.id}" data-pn="${esc(p.n)}">${isFav(p.id) ? I.star : ''}${esc(p.n)}</button>`;
  const rec = (d.recommendations && d.recommendations.results || []).map(x => mk(x, x.media_type ? null : k)).filter(Boolean);
  const cats = c ? SH.filter(s => s[3](c)).map(s => `<button class="ch" data-cat="${s[0]}">${esc(s[1])}</button>`).join('') : '';
  const lazyRows = [...dirs.slice(0, 2).map(p => [p, 'More from ' + p.n]), ...cast.slice(0, 2).map(p => [p, 'More with ' + p.n])].map(([p, t]) => {
    const id2 = 'pr' + (++lid);
    LOAD.set(id2, async el => { try { const l = (await personCredits(p.id, p.d)).filter(x => x.key !== key); if (!l.length) { el.remove(); return; } el.querySelector('.row').innerHTML = l.slice(0, 20).map(card).join(''); } catch (e) { el.remove(); } });
    return `<section id="${id2}" data-lazy><div class="mh"><h3>${esc(t)}</h3><button class="lnk" data-person="${p.id}" data-pn="${esc(p.n)}">See all</button></div><div class="row" tabindex="0">${skel(4)}</div></section>`;
  }).join('');
  const prov = () => {
    if (!wp) return `<p class="meta">No streaming info for your region yet.</p>`;
    const g = [['flatrate', 'Stream'], ['free', 'Free'], ['ads', 'With ads'], ['rent', 'Rent'], ['buy', 'Buy']].filter(([x]) => wp[x] && wp[x].length).map(([x, l]) => `<div class="pv"><span>${l}</span><div class="pvl">${wp[x].slice(0, 8).map(p => `<img src="${IMG}w92${esc(p.logo_path)}" alt="${esc(p.provider_name)}" title="${esc(p.provider_name)}" loading="lazy">`).join('')}</div></div>`).join('');
    return (g || '<p class="meta">Not available to stream, rent or buy here right now.</p>') + (wp.link ? `<a class="lnk" href="${esc(wp.link)}" target="_blank" rel="noopener">All viewing options</a>` : '') + '<p class="att">Streaming data from JustWatch</p>';
  };
  panel.innerHTML = `${sbar()}${hidBar(key)}
  <div class="dh">${poster(it)}<div><h2>${esc(it.t)}</h2><p class="meta">${[it.y, ctry, rt].filter(Boolean).map(esc).join(' · ')}</p>
  <div class="rt">${d.vote_average ? `<span><b>${d.vote_average.toFixed(1)}</b>TMDB · ${(d.vote_count || 0).toLocaleString('en-GB')} votes</span>` : ''}${c && c.im ? `<span><b>${c.im.toFixed(1)}</b>IMDb*</span>` : ''}${c && c.lb ? `<span><b>${c.lb.toFixed(1)}</b>Letterboxd*</span>` : ''}</div>
  <p class="meta">${(d.genres || []).map(g => esc(g.name)).join(', ')}</p></div></div>
  ${d.tagline ? `<p class="tag">${esc(d.tagline)}</p>` : ''}<p class="log">${esc(d.overview || (c && c.log) || '')}</p>
  <div class="btns acts">${actBtns(it)}</div>
  ${tr ? `<button class="tr" data-trailer="${esc(tr.key)}" style="background-image:url('https://i.ytimg.com/vi/${encodeURIComponent(tr.key)}/hqdefault.jpg')"><span>${I.play}Play trailer</span></button>` : ''}
  <h3>Where to watch</h3>${prov()}
  ${dirs.length ? `<h3>${k === 't' ? 'Created by' : 'Directed by'}</h3><div class="chips wrap">${dirs.map(person).join('')}</div>` : ''}
  ${cast.length ? `<h3>Starring</h3><div class="chips wrap">${cast.map(person).join('')}</div>` : ''}
  <h3>Find more in</h3><div class="chips wrap">${(d.genres || []).map(g => `<button class="ch" data-gen="${g.id}">${esc(g.name)}</button>`).join('')}${(d.belongs_to_collection ? `<button class="ch" data-col="${d.belongs_to_collection.id}" data-cn="${esc(d.belongs_to_collection.name)}">${esc(d.belongs_to_collection.name)}</button>` : '')}${cats}</div>
  ${lazyRows}
  ${rec.length ? `<h3>More like this</h3><div class="row" tabindex="0">${rec.map(card).join('')}</div>` : ''}
  ${c ? '<p class="att" style="margin-top:18px">* Curated pick. Ratings marked * are approximate.</p>' : ''}`;
  arm(panel);
}
async function openP(id, name, push = true) {
  if (push) pushCur(); curP = { id: +id, n: name }; cur = null; show();
  panel.innerHTML = sbar() + `<h2 class="ph">${esc(name)}</h2><div class="sk wide"></div>`;
  try {
    const d = await api('/person/' + id, { append_to_response: 'combined_credits' });
    if (!curP || curP.id != id) return;
    const dept = d.known_for_department || 'Acting', list = creditsOf(d.combined_credits || {}, dept), seenN = list.filter(isSeen).length;
    const role = dept === 'Directing' ? 'Director' : dept === 'Acting' ? 'Actor' : dept;
    const bio = (d.biography || '').trim();
    panel.innerHTML = `${sbar()}<div class="phd">${d.profile_path ? `<img class="ppic" src="${IMG}w185${esc(d.profile_path)}" alt="">` : ''}<div><h2 class="ph">${esc(d.name)}</h2><p class="meta">${esc(role)}${d.place_of_birth ? ' · ' + esc(d.place_of_birth) : ''}</p></div></div>
    <p class="meta" style="margin-top:12px">${list.length} title${list.length === 1 ? '' : 's'} · you've seen ${seenN}</p>
    <div class="btns" style="margin:12px 0 8px"><button class="b" data-fav="${d.id}" data-fn="${esc(d.name)}" data-fd="${esc(dept)}" data-fp="${esc(d.profile_path || '')}" aria-pressed="${isFav(d.id)}">${I.star}${isFav(d.id) ? 'In your favourites' : 'Add to favourites'}</button></div>
    ${bio ? (bio.length > 320 ? `<details class="bio"><summary>${esc(bio.slice(0, 300))}… <span>Read more</span></summary>${esc(bio.slice(300))}</details>` : `<p class="bio">${esc(bio)}</p>`) : ''}
    <h3>${dept === 'Directing' ? 'Directed' : 'Known for'}</h3><div class="grid">${list.slice(0, 80).map(card).join('')}</div>`;
  } catch (e) { if (curP && curP.id == id) panel.insertAdjacentHTML('beforeend', errBox(e)); }
}

/* ---------- taste preferences (set in You and first-run setup) ---------- */
const MOODS = [['dark', 'Dark', [80, 53, 27, 9648]], ['tense', 'Tense', [53, 9648, 80]], ['funny', 'Funny', [35]], ['warm', 'Warm', [10751, 10749, 16]], ['strange', 'Strange', [878, 14, 9648]], ['thrilling', 'Thrilling', [28, 12, 53]], ['moving', 'Moving', [18, 10749, 10402]], ['epic', 'Epic', [12, 14, 36, 10752]]];
const ERAS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const ACCENTS = [['#e5383b', 'Red'], ['#ff3b4f', 'Cherry'], ['#ff2d78', 'Hot pink'], ['#ff6ec7', 'Bubblegum'], ['#ff8fab', 'Blush'], ['#ff6b4a', 'Coral'], ['#ff7a1a', 'Tangerine'], ['#ffad1f', 'Amber'], ['#ffd93d', 'Sunshine'], ['#ffe98a', 'Butter'], ['#d4f53c', 'Lime'], ['#7dff6b', 'Neon green'], ['#22d67a', 'Emerald'], ['#3df5c4', 'Mint'], ['#22e3e3', 'Aqua'], ['#3fc8ff', 'Sky'], ['#4d8bff', 'Blue'], ['#7b7bff', 'Periwinkle'], ['#a35bff', 'Violet'], ['#d65bff', 'Orchid'], ['#c9b6ff', 'Lavender'], ['#ffc4a3', 'Peach'], ['#ffffff', 'White'], ['#9aa4b2', 'Silver']];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = h => { const c = hexRgb(h).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const hsvHex = (h, s, v) => { s /= 100; v /= 100; const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const hexHsv = hx => { const [r, g, b] = hexRgb(hx), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; } return [h, mx ? d / mx * 100 : 0, mx * 100]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const blend = (hx, to, t) => { const a = hexRgb(hx), b = hexRgb(to); return '#' + a.map((v, i) => Math.round((v + (b[i] - v) * t) * 255).toString(16).padStart(2, '0')).join(''); };
const hslHex = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const hexHsl = hx => { const [r, g, b] = hexRgb(hx), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; } return [h, s * 100, l * 100]; };
const isNever = it => (it.g || []).some(g => (S.gpref[g] || 0) < 0);
function neverIds(k) {
  const ids = Object.keys(S.gpref).filter(g => S.gpref[g] < 0).map(Number), list = new Set((k === 't' ? GENRES.t : GENRES.m).map(g => g.id));
  const out = new Set(); ids.forEach(g => { if (list.has(g)) out.add(g); else if (k === 't' && TVG[g]) out.add(TVG[g]); });
  return [...out];
}
function prefBoost(it) {
  const g = it.g || []; let b = 0;
  b += Math.min(1, g.filter(x => (S.gpref[x] || 0) > 0).length * .5);
  const mg = new Set(S.moods.flatMap(m => (MOODS.find(x => x[0] === m) || [0, 0, []])[2]));
  b += Math.min(.6, g.filter(x => mg.has(x)).length * .3);
  if (S.eras.length && it.y && S.eras.includes(Math.floor(+it.y / 10) * 10)) b += .4;
  return b;
}
const hasSvc = () => S.svc.length && !S.svc.includes('any');
const svcP = () => ({ with_watch_providers: S.svc.join('|'), watch_region: S.region, with_watch_monetization_types: 'flatrate|free|ads' });
function prefM(p, k) {
  if (!p) return p;
  const o = Object.assign({}, p), nev = neverIds(k);
  if (nev.length) o.without_genres = [o.without_genres, ...nev].filter(Boolean).join(',');
  if (!S.subs && !o.with_origin_country) o.with_original_language = 'en';
  if (S.len && k === 'm' && !o['with_runtime.gte'] && !o['with_runtime.lte']) { const L = { s: [0, 99], m: [100, 140], l: [141, 999] }[S.len]; if (L) { o['with_runtime.gte'] = L[0]; o['with_runtime.lte'] = L[1]; } }
  if (S.svcMode === 'only' && hasSvc() && !o.with_watch_providers) Object.assign(o, svcP());
  return o;
}
/* how well known and well liked a title is: 3 = famous and acclaimed, 2 = well known, 1 = niche, 0 = too obscure for picks */
function tier(it) {
  const v = it.vc || 0, r = it.r || 0;
  if (it.k === 't') return v >= 500 && r >= 7.2 ? 3 : v >= 150 && r >= 7 ? 2 : v >= 50 && r >= 6.8 ? 1 : 0;
  return v >= 2000 && r >= 6.8 ? 3 : v >= 600 && r >= 6.6 ? 2 : v >= 150 && r >= 6.4 ? 1 : 0;
}
/* What you pass on: genres that keep turning up in what you hide, weighed against what you love and watch.
   Hidden titles that look like sequels (part of a series) or are poorly rated count only lightly: they are
   more likely "bad film" than "not my genre". A genre you lean away from is never ruled out, but only its
   biggest, best-reviewed titles get through, and loving more of it brings it back up. */
let AV = { v: -1, m: {} };
function aversion() {
  if (AV.v === ver) return AV.m;
  const pos = {}, neg = {}, add = (o, it, w) => (it.g || []).forEach(g => { o[g] = (o[g] || 0) + w; });
  S.loved.forEach(k => { const it = S.items[k]; if (it) add(pos, it, 2); });
  S.seen.forEach(k => { if (S.loved.includes(k)) return; const it = S.items[k]; if (it) add(pos, it, .6); });
  S.nope.forEach(k => {
    const it = S.items[k]; if (!it) return;
    const why = S.nopeWhy[k], c = MAP['col:' + k];
    let w = why === 'thing' ? 1.5 : why ? .2 : 1;
    if (!why && c && c.id) w = .3;
    if (!why && it.r && it.r < 6.3) w = Math.min(w, .4);
    add(neg, it, w);
  });
  const m = {}; Object.keys(neg).forEach(g => { const n = neg[g], p = pos[g] || 0; if (n >= 2) m[g] = n / (n + p + 1); });
  AV = { v: ver, m }; return m;
}
const avOf = it => Math.max(0, ...(it.g || []).map(g => aversion()[g] || 0));
function passes(it) {
  const a = avOf(it);
  if (a >= .5) return tier(it) === 3 && (it.r || 0) >= 7.5 && (it.vc || 0) >= (it.k === 't' ? 1000 : 5000);
  if (a >= .3) return tier(it) === 3;
  return true;
}
const fameScore = it => (it.r || 0) + .9 * Math.log10((it.vc || 0) + 1);
const prefChanged = () => { S.top = null; DK = null; save(); };
function applyLook() {
  const r = document.documentElement;
  if (S.theme === 'light' || S.theme === 'dark') r.dataset.theme = S.theme; else delete r.dataset.theme;
  r.style.setProperty('--acc', S.acc || '#e5383b');
  /* text on accent-coloured buttons: white unless the colour is pale, then near-black */
  const acc = S.acc || '#e5383b';
  r.style.setProperty('--onAcc', lum(acc) > .4 ? '#141414' : '#fff');
  /* accent used as text: darkened just enough on light backgrounds, lightened on dark ones, so any colour stays readable */
  r.style.setProperty('--accTx', acc); /* the accent is used exactly as chosen, everywhere */
}

/* ---------- Home rows: a library of rows you can switch on, hide and reorder ---------- */
const KWROWS = [['time travel', 'Time travel', 'Loops, paradoxes and second chances'], ['based on true story', 'True stories', 'It really happened, more or less'], ['dystopia', 'Dystopias', 'Futures that went wrong'], ['coming of age', 'Coming of age', 'Growing up, on screen'], ['serial killer', 'Serial killers', 'The hunt, and the hunted'], ['zombie', 'Zombies', 'The dead, walking'], ['christmas', 'Christmas', 'For the festive season'], ['road trip', 'Road trips', 'Life in the passenger seat'], ['sports', 'Sport', 'Underdogs and big finals'], ['musical', 'Musicals', 'When talking isn\'t enough'], ['artificial intelligence', 'Artificial intelligence', 'Machines that think'], ['post-apocalyptic future', 'After the end of the world', 'Survivors and wastelands'], ['conspiracy', 'Conspiracies', 'Trust no one'], ['survival', 'Survival', 'Against the odds and the elements'], ['haunted house', 'Haunted houses', 'Don\'t go upstairs'], ['cyberpunk', 'Cyberpunk', 'High tech, low life'], ['high school', 'High school', 'Lockers, proms and drama'], ['spy', 'Spies', 'Secrets, gadgets and double agents'], ['superhero', 'Superheroes', 'Capes and causes'], ['courtroom', 'Courtroom dramas', 'All rise']];
const GROUPS = ['For you', 'Live', 'Themes', 'Genres', 'Topics', 'Studios and franchises', 'Decades', 'Regions'];
const OLD_ORDER = ['trending', 'cur:bucket', 'because0', 'gems', 'cur:sleeper', 'cur:kr', 'fav', 'cur:dread', 'cur:cult', 'aff0', 'cur:short', 'cur:mind', 'fresh', 'cur:oz', 'cur:neon', 'because1', 'cur:under', 'cur:sad', 'cur:heist', 'aff1', 'cur:folk', 'cur:uk', 'cur:room', 'because2', 'cur:night', 'cur:debut', 'aff2', 'cur:jp', 'cur:feel', 'cur:pretty', 'greats', 'cur:latam', 'cur:euro', 'cur:road', 'cur:old', 'cur:cheap', 'cur:revenge', 'cur:tv', 'cur:epic'];
/* IMDb Top 250, snapshot of 1 January 2026 (refresh now and then). All Timers re-sorts it for each person */
const IMDB250 = [["The Shawshank Redemption",1994],["The Godfather",1972],["The Dark Knight",2008],["The Godfather Part II",1974],["12 Angry Men",1957],["The Lord of the Rings: The Return of the King",2003],["Schindler's List",1993],["The Lord of the Rings: The Fellowship of the Ring",2001],["Pulp Fiction",1994],["The Good, the Bad and the Ugly",1966],["The Lord of the Rings: The Two Towers",2002],["Forrest Gump",1994],["Fight Club",1999],["Inception",2010],["The Empire Strikes Back",1980],["The Matrix",1999],["Goodfellas",1990],["Interstellar",2014],["One Flew Over the Cuckoo's Nest",1975],["Se7en",1995],["It's a Wonderful Life",1946],["The Silence of the Lambs",1991],["Seven Samurai",1954],["Saving Private Ryan",1998],["The Green Mile",1999],["City of God",2002],["Life Is Beautiful",1997],["Terminator 2: Judgment Day",1991],["Star Wars",1977],["Back to the Future",1985],["Spirited Away",2001],["The Pianist",2002],["Gladiator",2000],["Parasite",2019],["Psycho",1960],["Grave of the Fireflies",1988],["The Lion King",1994],["Harakiri",1962],["The Departed",2006],["Whiplash",2014],["The Prestige",2006],["American History X",1998],["Léon: The Professional",1994],["Spider-Man: Across the Spider-Verse",2023],["Cinema Paradiso",1988],["Casablanca",1942],["The Intouchables",2011],["The Usual Suspects",1995],["Alien",1979],["Modern Times",1936],["Rear Window",1954],["Django Unchained",2012],["Once Upon a Time in the West",1968],["City Lights",1931],["Apocalypse Now",1979],["WALL·E",2008],["Memento",2000],["Dune: Part Two",2024],["Raiders of the Lost Ark",1981],["Avengers: Infinity War",2018],["The Lives of Others",2006],["Spider-Man: Into the Spider-Verse",2018],["Sunset Boulevard",1950],["Witness for the Prosecution",1957],["Paths of Glory",1957],["The Shining",1980],["The Great Dictator",1940],["Inglourious Basterds",2009],["12th Fail",2023],["Aliens",1986],["High and Low",1963],["The Dark Knight Rises",2012],["Coco",2017],["Avengers: Endgame",2019],["Good Will Hunting",1997],["Amadeus",1984],["Toy Story",1995],["Your Name.",2016],["Das Boot",1981],["Oldboy",2003],["Dr. Strangelove",1964],["Braveheart",1995],["Princess Mononoke",1997],["American Beauty",1999],["3 Idiots",2009],["Capernaum",2018],["Joker",2019],["Singin' in the Rain",1952],["Once Upon a Time in America",1984],["Come and See",1985],["Requiem for a Dream",2000],["Return of the Jedi",1983],["Toy Story 3",2010],["The Hunt",2012],["Ikiru",1952],["Incendies",2010],["Eternal Sunshine of the Spotless Mind",2004],["The Apartment",1960],["Lawrence of Arabia",1962],["2001: A Space Odyssey",1968],["Reservoir Dogs",1992],["Scarface",1983],["Heat",1995],["Double Indemnity",1944],["Up",2009],["North by Northwest",1959],["Like Stars on Earth",2007],["Full Metal Jacket",1987],["M",1931],["Citizen Kane",1941],["Amélie",2001],["Vertigo",1958],["A Separation",2011],["Die Hard",1988],["To Kill a Mockingbird",1962],["The Sting",1973],["Indiana Jones and the Last Crusade",1989],["A Clockwork Orange",1971],["Metropolis",1927],["Snatch",2000],["1917",2019],["L.A. Confidential",1997],["Downfall",2004],["Dangal",2016],["Bicycle Thieves",1948],["Oppenheimer",2023],["The Wolf of Wall Street",2013],["The Truman Show",1998],["Green Book",2018],["Batman Begins",2005],["Shutter Island",2010],["Hamilton",2020],["Judgment at Nuremberg",1961],["Taxi Driver",1976],["For a Few Dollars More",1965],["Some Like It Hot",1959],["Jurassic Park",1993],["There Will Be Blood",2007],["The Kid",1921],["The Father",2020],["All About Eve",1950],["The Sixth Sense",1999],["Ran",1985],["Casino",1995],["No Country for Old Men",2007],["The Thing",1982],["Top Gun: Maverick",2022],["Prisoners",2013],["Pan's Labyrinth",2006],["Unforgiven",1992],["Kill Bill: Vol. 1",2003],["A Beautiful Mind",2001],["Hababam Sinifi",1975],["The Treasure of the Sierra Madre",1948],["Howl's Moving Castle",2004],["Finding Nemo",2003],["Yojimbo",1961],["The Great Escape",1963],["Klaus",2019],["The Elephant Man",1980],["The Best of Youth",2003],["Monty Python and the Holy Grail",1975],["Dial M for Murder",1954],["Demon Slayer: Kimetsu no Yaiba Infinity Castle",2025],["Gone with the Wind",1939],["The Secret in Their Eyes",2009],["Chinatown",1974],["Lock, Stock and Two Smoking Barrels",1998],["V for Vendetta",2005],["Inside Out",2015],["Rashomon",1950],["Catch Me If You Can",2002],["Three Billboards Outside Ebbing, Missouri",2017],["Trainspotting",1996],["The Bridge on the River Kwai",1957],["Harry Potter and the Deathly Hallows: Part 2",2011],["Dead Poets Society",1989],["Fargo",1996],["Raging Bull",1980],["Warrior",2011],["The Wild Robot",2024],["Barry Lyndon",1975],["Ben-Hur",1959],["Million Dollar Baby",2004],["Mad Max: Fury Road",2015],["Gran Torino",2008],["My Neighbor Totoro",1988],["Children of Heaven",1997],["Hacksaw Ridge",2016],["The Grand Budapest Hotel",2014],["12 Years a Slave",2013],["Before Sunrise",1995],["Blade Runner",1982],["Ratatouille",2007],["Memories of Murder",2003],["Spider-Man: No Way Home",2021],["How to Train Your Dragon",2010],["Gone Girl",2014],["Monsters, Inc.",2001],["Jaws",1975],["In the Name of the Father",1993],["Ford v Ferrari",2019],["Wild Tales",2014],["The Gold Rush",1925],["Sherlock Jr.",1924],["Mary and Max",2009],["The Deer Hunter",1978],["The Wages of Fear",1953],["The General",1926],["Logan",2017],["Mr. Smith Goes to Washington",1939],["Rocky",1976],["On the Waterfront",1954],["Tokyo Story",1953],["Wild Strawberries",1957],["Pirates of the Caribbean: The Curse of the Black Pearl",2003],["Spotlight",2015],["Maharaja",2024],["The Third Man",1949],["La Haine",1995],["Jai Bhim",2021],["The Terminator",1984],["The Big Lebowski",1998],["The Sound of Music",1965],["A Silent Voice: The Movie",2016],["Chainsaw Man – The Movie: Reze Arc",2025],["The Best Years of Our Lives",1946],["The Seventh Seal",1957],["Room",2015],["Hotel Rwanda",2004],["Before Sunset",2004],["Platoon",1986],["The Incredibles",2004],["The Exorcist",1973],["Hachi: A Dog's Tale",2009],["Rush",2013],["The Wizard of Oz",1939],["Stand by Me",1986],["The Iron Giant",1999],["The Passion of Joan of Arc",1928],["My Father and My Son",2005],["The Battle of Algiers",1966],["The Handmaiden",2016],["Network",1976],["Gangs of Wasseypur",2012],["Drishyam",2015],["Demon Slayer: Kimetsu no Yaiba the Movie: Mugen Train",2020],["The Grapes of Wrath",1940],["To Be or Not to Be",1942],["Andhadhun",2018]];
const uniqK = l => { const s = new Set(); return l.filter(x => x && !s.has(x.key) && s.add(x.key)); };
const halfYearAgo = new Date(Date.now() - 182 * 864e5).toISOString().slice(0, 10);
const kwIds = async names => (await Promise.all(names.map(n => kwId(n).catch(() => null)))).filter(Boolean).join('|');
async function kwRow(names, m, p, tv) { const k = await kwIds(names); if (!k) return []; return disc(Object.assign({ with_keywords: k, sort_by: 'popularity.desc' }, m), p, tv); }
/* The fun rows. Most come from cats.js: TMDB tag groups worked out from ~6,000 well-known titles, each list scored and
   checked by hand, so a category always means the same thing. Only specific tag groups top up with this year's
   releases (same core tags and genre rules). A few rows are recipes (length, genre, rating) or hand-picked lists. */
const catItem = a => a && mk({ id: a[1], [a[0] === 't' ? 'name' : 'title']: a[2], [a[0] === 't' ? 'first_air_date' : 'release_date']: a[3] ? a[3] + '-01-01' : '', poster_path: a[4] || null, vote_average: a[5], vote_count: a[6], genre_ids: a[7], original_language: a[8] }, a[0]);
async function catRow(id, p) {
  const c = (window.CATS || {})[id]; if (!c || p > 1) return [];
  const base = c.l.map(i => catItem(window.CATI[i])).filter(Boolean);
  let fresh = [];
  if (c.k.length) {
    const q = Object.assign({ with_keywords: c.k.join('|'), 'vote_count.gte': 150, 'vote_average.gte': 6.5, sort_by: 'popularity.desc' }, c.wg.length ? { with_genres: c.wg.join('|') } : {}, c.ng.length ? { without_genres: c.ng.join(',') } : {});
    try { fresh = await disc(Object.assign({ 'primary_release_date.gte': yearAgo }, q), 1, Object.assign({ 'first_air_date.gte': yearAgo }, q), true); } catch (e) {}
  }
  return uniqK([...base.slice(0, 5), ...fresh.slice(0, 3), ...base.slice(5)]);
}
const pickedRow = list => async p => p > 1 ? [] : (await Promise.all(list.map(e => spResolve(e).catch(() => null)))).filter(Boolean);
const TWISTS = [['The Sixth Sense', 1999], ['The Usual Suspects', 1995], ['Fight Club', 1999], ['Shutter Island', 2010], ['The Prestige', 2006], ['Oldboy', 2003], ['Gone Girl', 2014], ['Memento', 2000], ['The Others', 2001], ['Primal Fear', 1996], ['Se7en', 1995], ['Saw', 2004], ['Get Out', 2017], ['Arrival', 2016], ['Identity', 2003], ['Orphan', 2009], ['Prisoners', 2013], ['Planet of the Apes', 1968], ['Psycho', 1960], ['The Invisible Guest', 2016], ['Predestination', 2014], ['The Game', 1997], ['Unbreakable', 2000], ['Split', 2017], ['The Village', 2004], ['Now You See Me', 2013], ['Searching', 2018], ['Knives Out', 2019], ['The Machinist', 2004], ['Triangle', 2009], ['Les Diaboliques', 1955], ['Witness for the Prosecution', 1957], ['Chinatown', 1974], ['The Wailing', 2016], ['Incendies', 2010], ['Mulholland Drive', 2001]];
const EAT_RICH = [['Parasite', 2019], ['Triangle of Sadness', 2022], ['The Menu', 2022], ['Knives Out', 2019], ['Glass Onion: A Knives Out Mystery', 2022], ['Ready or Not', 2019], ['Saltburn', 2023], ['Us', 2019], ['The Platform', 2019], ['Snowpiercer', 2013], ['Trading Places', 1983], ['The Great Gatsby', 2013], ['In Time', 2011], ['Match Point', 2005], ['The Wolf of Wall Street', 2013], ['Bodies Bodies Bodies', 2022], ['Anora', 2024], ['Burning', 2018], ['Gosford Park', 2001], ['The Discreet Charm of the Bourgeoisie', 1972], ['Elysium', 2013], ['Squid Game', 2021, 't'], ['Succession', 2018, 't'], ['The White Lotus', 2021, 't']];
const RECIPES = {
  lockin: ['Lock-in', 'Long, demanding and worth every minute', [18, 36], p => disc({ 'with_runtime.gte': 160, 'vote_average.gte': 7.6, 'vote_count.gte': 2000, sort_by: 'vote_count.desc' }, p, null)],
  alone: ['Don\'t watch alone', 'The properly scary ones', [27], p => disc({ with_genres: 27, 'vote_average.gte': 7, 'vote_count.gte': 1500, sort_by: 'vote_count.desc' }, p)],
  dumb: ['Big dumb fun', 'Loud, silly and crowd-pleasing', [28, 35], p => disc({ with_genres: '28,35', 'vote_average.gte': 5.8, 'vote_average.lte': 7.2, 'vote_count.gte': 2000, sort_by: 'popularity.desc' }, p, null)],
  kids: ['Not just for kids', 'Animation that works for grown-ups', [16], p => disc({ with_genres: 16, 'vote_average.gte': 7.8, 'vote_count.gte': 2000, sort_by: 'vote_average.desc' }, p)],
  twist: ['You didn\'t see that coming', 'Famous for the twist (hand-picked, no spoilers)', [9648, 53], pickedRow(TWISTS)],
  rich: ['Eat the rich', 'Class satire with teeth (hand-picked)', [35, 18], pickedRow(EAT_RICH)]
};
/* the order fun rows are offered in when nothing about you separates them */
const FUN_ORDER = ['flirty', 'guns', 'lockin', 'twist', 'skills', 'eotw', 'heist', 'spies', 'water', 'laughs', 'duvet', 'edge', 'alone', 'ugly', 'dumb', 'meet', 'rich', 'loops', 'robots', 'montage', 'xmas', 'kids', 'space', 'killer', 'whodunit', 'ghosts', 'slasher', 'zombies', 'afterend', 'aliens', 'dystopia', 'capes', 'sorcery', 'fairytale', 'teen', 'speed', 'prison', 'court', 'war', 'mob', 'treasure', 'fame', 'fists', 'road', 'song', 'fangs', 'cosmic', 'cops', 'wild', 'west', 'pirates'];
const FUN = FUN_ORDER.map(id => { const r = RECIPES[id], c = (window.CATS || {})[id]; return r ? [id, r[0], r[1], r[2], r[3]] : c ? [id, c.t, c.s, c.g, p => catRow(id, p)] : null; }).filter(Boolean);
/* Friday Night Flicks: the biggest earners, the franchise heavyweights, and whatever's big right now */
const fnfLoad = async p => uniqK(interleave(await Promise.all([
  disc({ sort_by: 'revenue.desc', 'vote_average.gte': 6.4, 'vote_count.gte': 4000 }, p, null),
  disc({ sort_by: 'popularity.desc', 'vote_count.gte': 8000, 'vote_average.gte': 6.8 }, p, null),
  disc({ sort_by: 'popularity.desc', 'primary_release_date.gte': halfYearAgo, 'vote_count.gte': 300, 'vote_average.gte': 6.5 }, p, { sort_by: 'popularity.desc', 'first_air_date.gte': yearAgo, 'vote_count.gte': 300, 'vote_average.gte': 7.5 })
].map(x => x.catch(() => [])))));
/* All Timers: the IMDb Top 250, with the ones that suit you nudged up. Top 80 first, the rest fill in behind */
let ALLT_BG = false;
async function allTimers(p) {
  if (p > 1) return [];
  const rk = new Map();
  await Promise.all(IMDB250.slice(0, 80).map(async (e, i) => { const it = await spResolve(e).catch(() => null); if (it) rk.set(it.key, i); }));
  IMDB250.forEach((e, i) => { if (i < 80) return; const c = MAP['spr:' + slug(e[0]) + '-' + e[1] + 'm']; if (c && c.key) { if (!ITEMS[c.key]) ITEMS[c.key] = Object.assign({}, c); rk.set(c.key, i); } });
  if (!ALLT_BG) { ALLT_BG = true; setTimeout(() => IMDB250.slice(80).forEach(e => spResolve(e).catch(() => {})), 5000); }
  const P = profile();
  return [...rk].map(([k, i]) => ({ it: ITEMS[k], s: (1 - i / 250) * .6 + (P.n >= 3 ? (tasteScore(ITEMS[k]) + 2) / 4 : .5) * .4 })).filter(x => x.it).sort((a, b) => b.s - a.s).map(x => x.it);
}
/* Home's default: the big three, then the ten that suit you best. Fun rows come before standard ones */
const TOP3 = ['cur:bucket', 'fnf', 'allt'];
const TIER = { 'Top': 9, 'Just for fun': 3, 'For you': 2.2, 'Themes': 1.5, 'Live': 1.2, 'Topics': 1, 'Studios and franchises': .8, 'Decades': .6, 'Regions': .5, 'Genres': .3 };
/* 0 to 1: how much a category is you, from the genres and decades in your taste profile */
function rowRel(d) {
  const P = profile(); if (P.n < 8) return 0;
  if (d.mine) return d.mine;
  const f = (d.g || []).map(g => 'g:' + g).concat(d.e ? ['e:' + d.e] : []); if (!f.length) return 0;
  const mx = Math.max(1e-6, ...Object.entries(P.w).filter(([k]) => k[0] === 'g' || k[0] === 'e').map(e => e[1]));
  return Math.max(0, ...f.map(k => (P.w[k] || 0) / mx));
}
const rowRank = d => (TIER[d.grp] || 1) + rowRel(d) * 1.6;
function defOrder() {
  const defs = rowDefs(), top = TOP3.filter(id => defs.some(d => d.id === id)), funI = new Map(FUN.map((f, i) => ['fun:' + f[0], i]));
  const fun = defs.filter(d => d.grp === 'Just for fun').sort((a, b) => rowRank(b) - rowRank(a) || funI.get(a.id) - funI.get(b.id));
  const mine = defs.filter(d => /^(because|fav$)/.test(d.id)).sort((a, b) => rowRank(b) - rowRank(a)).slice(0, 2);
  const pick = fun.slice(0, 10 - mine.length);
  mine.forEach((d, i) => pick.splice(Math.min(pick.length, 3 + i * 4), 0, d));
  return [...top, ...pick.slice(0, 10).map(d => d.id)];
}
const homeOrder = () => {
  if (!(S.home && Array.isArray(S.home.order))) { S.home = Object.assign({ min: [] }, S.home, { order: defOrder() }); saveQuiet(); }
  return S.home.order.slice();
};
/* as your taste builds: when a category you don't have would suit you clearly better than one of your weakest rows,
   that row's swap button gets a dot and the swap sheet leads with it. Two at most; "keep" remembers the answer */
let SUG = {};
function computeSug() {
  SUG = {}; const P = profile(); if (P.n < 12) return;
  const o = homeOrder(), defs = rowDefs(), by = new Map(defs.map(d => [d.id, d])), no = new Set((S.home && S.home.no) || []);
  const shown = o.filter(id => !TOP3.includes(id) && by.has(id)).map(id => ({ d: by.get(id), r: rowRank(by.get(id)) })).sort((a, b) => a.r - b.r);
  const cand = defs.filter(d => !o.includes(d.id) && !TOP3.includes(d.id) && rowRel(d) >= .45).map(d => ({ d, r: rowRank(d) })).sort((a, b) => b.r - a.r), used = new Set();
  shown.slice(0, 3).forEach(w => { if (Object.keys(SUG).length >= 2) return; const c = cand.find(c => !used.has(c.d.id) && c.r > w.r + .6 && !no.has(w.d.id + '>' + c.d.id)); if (c) { SUG[w.d.id] = c.d.id; used.add(c.d.id); } });
}
function sugWhy(d) {
  if (d.mine) return d.sub || 'Made from what you watch';
  const P = profile(), f = (d.g || []).map(g => 'g:' + g).concat(d.e ? ['e:' + d.e] : []).sort((a, b) => (P.w[b] || 0) - (P.w[a] || 0))[0];
  if (!f) return d.sub; return f[0] === 'e' ? `You've been watching a lot from the ${f.slice(2)}s` : `You watch a lot of ${(GNAME[f.slice(2)] || 'this').toLowerCase()}`;
}
const cssId = id => 'r-' + id.replace(/[^a-z0-9]/gi, '_');
async function kwId(name) {
  const k = 'kw:' + name; if (MAP[k]) return MAP[k];
  const r = await api('/search/keyword', { query: name }); const hit = pick(r.results || [], name);
  if (hit) { MAP[k] = hit.id; saveMap(); return hit.id; } return null;
}
const kwDisc = async (id, p = 1) => { if (!id) return []; return disc({ with_keywords: id, sort_by: 'popularity.desc', 'vote_count.gte': 300 }, p, { with_keywords: id, sort_by: 'popularity.desc', 'vote_count.gte': 60 }); };
/* Every row has a loader that takes a page number; "See all" opens #row/<id> with the full list (and Load more when paged). */
function rowDefs() {
  const R = [], add = (id, grp, t, sub, mk) => R.push({ id, grp, t, sub, mk });
  const seeAll = id => `data-go="row/${encodeURIComponent(id)}"`;
  const lz = (id, grp, t, sub, load, o = {}) => R.push({ id, grp, t, sub, load, paged: o.paged !== false, mk: sid => lazyShelf(t, sub, () => load(1), o.more || seeAll(id), o.min || 4, sid) });
  const loved = S.loved.map(k => S.items[k]).filter(Boolean).reverse(), aff = genreAff();
  const trendP = p => api('/trending/' + (S.kind === 'm' ? 'movie' : S.kind === 't' ? 'tv' : 'all') + '/week', { page: p }).then(r => r.results.map(x => mk(x, S.kind || null)).filter(Boolean));
  const recsP = (s, p) => api(`/${s.k === 't' ? 'tv' : 'movie'}/${s.id}/recommendations`, { page: p }).then(r => r.results.map(x => mk(x, x.media_type ? null : s.k)).filter(Boolean));
  const last1 = () => R[R.length - 1];
  lz('fnf', 'Top', 'Friday Night Flicks', 'Blockbusters, big franchises and the ones everyone is talking about', fnfLoad);
  lz('allt', 'Top', 'All Timers', 'IMDb\'s top films of all time, in the order that suits you', allTimers, { paged: false });
  FUN.forEach(([id, t, sub, g, load]) => { lz('fun:' + id, 'Just for fun', t, sub, load); last1().g = g; });
  [0, 1, 2].forEach(i => { const s = loved[i]; if (s) { lz('because' + i, 'For you', shortT(s.t), 'Because you loved it: picks from its fans', p => recsP(s, p)); last1().mine = 1 - i * .1; } });
  [0, 1, 2].forEach(i => { const g = aff[i]; if (g != null && GNAME[g]) { lz('aff' + i, 'For you', GNAME[g], 'One of your most-watched genres', p => genreDisc(g, p)); last1().g = [g]; } });
  if (S.fav.length) lz('fav', 'For you', 'From your favourite people', S.fav.slice(0, 3).map(f => f.n).join(', ') + (S.fav.length > 3 ? ' and more' : ''), async () => interleave(await Promise.all(S.fav.map(f => personCredits(f.id, f.d).catch(() => [])))), { paged: false, min: 2 });
  ((S.auto && S.auto.rows) || []).forEach(a => {
    const load = a.kind === 'gp' ? p => disc({ with_genres: `${a.a},${a.b}`, sort_by: 'popularity.desc', 'vote_count.gte': 300 }, p) : a.kind === 'dec' ? p => disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 800, 'primary_release_date.gte': a.d + '-01-01', 'primary_release_date.lte': (a.d + 9) + '-12-31' }, p) : p => kwDisc(a.kw, p);
    lz(a.id, 'For you', a.t, a.sub, load); last1().mine = .9;
  });
  lz('trending', 'Live', 'Trending this week', 'What everyone is watching right now', trendP);
  lz('gems', 'Live', 'Hidden gems', 'Highly rated, not widely seen', p => disc({ sort_by: 'vote_average.desc', 'vote_average.gte': 7.3, 'vote_count.gte': 200, 'vote_count.lte': 1500 }, p));
  lz('fresh', 'Live', 'New and acclaimed', 'Well reviewed from the last 12 months', p => disc({ sort_by: 'popularity.desc', 'primary_release_date.gte': yearAgo, 'primary_release_date.lte': today, 'vote_average.gte': 7, 'vote_count.gte': 80 }, p));
  lz('greats', 'Live', 'All-time greats', 'The most loved titles you haven\'t seen yet', p => disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 8000 }, p, { sort_by: 'vote_average.desc', 'vote_count.gte': 3000 }));
  lz('popular', 'Live', 'Popular right now', 'Big, well-liked and everywhere', p => disc({ sort_by: 'popularity.desc', 'vote_count.gte': 1000, 'vote_average.gte': 6.8 }, p));
  if (hasSvc()) lz('onsvc', 'Live', 'On your services', 'Acclaimed and ready to stream', p => disc(Object.assign({ sort_by: 'popularity.desc', 'vote_count.gte': 500, 'vote_average.gte': 7 }, svcP()), p));
  SH.filter(s => s[0] !== 'epic').forEach(s => add('cur:' + s[0], 'Themes', s[1], s[2], id => curShelf(s[1], s[2], CUR.filter(s[3]), `data-cat="${s[0]}"`, 4, id)));
  const gs = new Map(); [...GENRES.m, ...GENRES.t].forEach(g => { if (![10763, 10764, 10766, 10767].includes(g.id) && !gs.has(g.name)) gs.set(g.name, g.id); });
  [...gs].sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, g]) => { lz('g:' + g, 'Genres', 'Best of ' + n, 'Popular and well rated', p => genreDisc(g, p)); last1().g = [g]; });
  KWROWS.filter(k => !['time travel', 'artificial intelligence', 'christmas'].includes(k[0])).forEach(([q, t, sub]) => lz('kw:' + q, 'Topics', t, sub, async p => kwDisc(await kwId(q), p)));
  if (S.kind !== 't') FR.forEach(f => lz('fr:' + f[0], 'Studios and franchises', f[1], f[2], () => frItems(f), { paged: false, min: 2 }));
  ERAS.slice(1).forEach(d => lz('dec:' + d, 'Decades', 'Best of the ' + d + 's', 'The most loved titles from the decade', p => disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 1000, 'primary_release_date.gte': d + '-01-01', 'primary_release_date.lte': (d + 9) + '-12-31' }, p)));
  R.forEach(d => { if (d.id.startsWith('dec:')) d.e = +d.id.slice(4); });
  Object.keys(REGC).forEach(r => lz('reg:' + r, 'Regions', 'Acclaimed: ' + r, 'Popular and well rated', p => disc({ with_origin_country: REGC[r], sort_by: 'popularity.desc', 'vote_count.gte': 300, 'vote_average.gte': 7 }, p)));
  return R;
}
/* the full list behind a row's "See all" */
let RP = null;
const findDef = id => { const m = /^([wls]):/.exec(id || ''); return m ? listDefs(m[1]).find(x => x.id === id) : rowDefs().find(x => x.id === id); };
function rowPage(id) {
  const d = findDef(id);
  if (!d || !d.load) { location.hash = 'home'; return; }
  RP = { d, page: 1, items: [], keys: new Set() };
  view.innerHTML = `<div class="pad ypage"><a class="yback" href="${d.back || '#home'}">${I.l}${esc(d.backN || 'Home')}</a><h1 class="ttl">${esc(d.t)}</h1>${d.sub ? `<p class="meta ysub">${esc(d.sub)}</p>` : ''}<div class="grid rpg" id="rpg">${skel(9)}</div><div class="more" id="rpm"></div></div>`;
  rowMore();
}
async function rowMore() {
  const my = RP; let list = [];
  try { list = await my.d.load(my.page); list = my.d.local ? list : visible(list); } catch (e) { const g = $('#rpg'); if (g && RP === my) g.innerHTML = errBox(e); return; }
  if (RP !== my || !$('#rpg')) return;
  const fresh = list.filter(it => !my.keys.has(it.key)); fresh.forEach(it => my.keys.add(it.key)); my.items.push(...fresh);
  $('#rpg').innerHTML = my.items.length ? my.items.map(my.d.local ? lcard : card).join('') : '<div class="empty">Nothing to show here right now.</div>';
  $('#rpm').innerHTML = my.d.paged && fresh.length >= 6 && my.page < 25 ? '<button class="b" data-rpmore>Load more</button>' : '';
}
let SHOWN_ROWS = [];
/* Each row is a banner: shuffle swaps it for a row you don't have, the eye folds it away (header stays),
   holding the header lets you drag it up or down. A + at the bottom adds niche rows. */
const EYE = '<svg class="i" viewBox="0 0 24 24"><path d="M3 12Q12 4 21 12Q12 20 3 12Z"/></svg>';
const EYE_SHUT = '<svg class="i" viewBox="0 0 24 24"><path d="M3 12h18"/></svg>';
const isMin = id => (pga() || HOMEA).min().includes(id);
const setHome = patch => { S.home = Object.assign({ order: homeOrder(), min: [] }, S.home, patch); save(); };
/* Loved and Seen rows are for keeping things tidy, not discovery, so they get no shuffle */
function bannerize(html, id) {
  const min = isMin(id), basic = last === 'list';
  return html.replace('<section class="sh"', `<section class="sh bn${min ? ' min' : ''}" data-rid="${esc(id)}"`)
    .replace('<button class="arr" data-sc="-1"', `<span class="bctl">${basic ? '' : `<button class="bi${last === 'home' && SUG[id] ? ' sug' : ''}" data-swap="${esc(id)}" aria-label="${last === 'home' && SUG[id] ? 'A category that suits you better' : 'Swap for another category'}">${I.shuf}</button>`}<button class="bi" data-eye="${esc(id)}" aria-label="${min ? 'Open' : 'Fold away'} this row" aria-pressed="${!min}">${min ? EYE_SHUT : EYE}</button><button class="bi" data-rmrow="${esc(id)}" aria-label="Remove this row">${I.x}</button></span><button class="arr" data-sc="-1"`);
}
function home() {
  if (S.homeTab === 'pl') return plHome();
  const defs = rowDefs(), by = {}; defs.forEach(d => by[d.id] = d);
  computeSug();
  let h = homeSwitch() + `<div class="pad tunewrap">${tuneBar('htq')}</div>`;
  if (tuneOn()) h += lazyShelf('Tuned for you', tuneLabel(), () => tuned(1), '', 1, 'tunedrow');
  h += `<section class="hero" id="hero"><div class="sk" style="grid-area:p"></div><div class="hh"><span class="eyb">Tonight's picks</span><h1>Finding something…</h1></div></section>`;
  h += `<section class="sh" id="morepicks" hidden>${head('', 'Tonight\'s top 10', 'Saved for you and refreshed every day', 'data-go="picks"')}<div class="row" tabindex="0"></div></section>`;
  const q = S.queue.map(k => ITEMS[k] || S.items[k]).filter(it => it && kindOk(it));
  if (q.length) h += `<section class="sh" id="upnext" data-lazy>${head('', 'Up next', 'Your queue, in your order', 'data-go="watch"')}<div class="row" tabindex="0">${q.map((it, i) => plain(card(it)).replace('<button class="cd"', `<button class="cd" data-qn="${i + 1}"`)).join('')}</div></section>`;
  SHOWN_ROWS = [];
  homeOrder().forEach(id => { const d = by[id]; if (!d) return; const html = d.mk(cssId(id)); if (html) { SHOWN_ROWS.push(id); h += bannerize(html, id); } });
  h += `<div class="addrow"><button class="addb" data-addrow aria-label="Add a category">${I.plus}</button><span>Add a category</span></div>`;
  view.innerHTML = h; arm(view); fillHero(); homeDrag(); fitText(view);
  computeAuto().catch(() => {});
}
/* the X folds a row away for good; it can come back from + at the bottom */
function removeRow(id) {
  const A = pga() || HOMEA; A.remove(id); SHOWN_ROWS = SHOWN_ROWS.filter(x => x !== id);
  const sec = view.querySelector(`[data-rid="${CSS.escape(id)}"]`); if (!sec) return;
  const ease = 'cubic-bezier(.22,.9,.24,1)';
  sec.style.height = sec.offsetHeight + 'px'; sec.style.overflow = 'hidden'; void sec.offsetHeight;
  sec.style.transition = `height .55s ${ease}, margin .55s ${ease}, opacity .35s ease, transform .55s ${ease}`;
  sec.style.height = '0px'; sec.style.marginTop = '0px'; sec.style.opacity = '0'; sec.style.transform = 'scale(.97)';
  setTimeout(() => sec.remove(), 580);
  flash('Removed. Add it back any time with +');
}
function eyeRow(id) {
  const A = pga() || HOMEA, m = new Set(A.min()); m.has(id) ? m.delete(id) : m.add(id); A.set({ min: [...m] });
  const sec = view.querySelector(`[data-rid="${CSS.escape(id)}"]`); if (!sec) return;
  sec.classList.toggle('min', m.has(id));
  const b = sec.querySelector('[data-eye]'); b.innerHTML = m.has(id) ? EYE_SHUT : EYE; b.setAttribute('aria-pressed', String(!m.has(id)));
}
const GROUP_L = [['Just for fun', 'Just for fun'], ['Top', 'The big three'], ['For you', 'Made for you'], ['Themes', 'Hand-picked themes'], ['Live', 'Live from TMDB'], ['Topics', 'Niche topics'], ['Studios and franchises', 'Studios and franchises'], ['Decades', 'Decades'], ['Regions', 'Around the world'], ['Genres', 'Genres']];
/* the swap button slides out a small menu: a "new for you" pick if there is one, the top matches, and Surprise me */
let POP = null;
function closePop() { if (!POP) return; const p = POP; POP = null; p.classList.remove('on'); setTimeout(() => p.remove(), 260); }
function swapPop(id, btn) {
  if (POP && POP.dataset.for === id) return closePop();
  closePop();
  const A = pga() || HOMEA, home = A === HOMEA, defs = home ? rowDefs() : A.defs(), o = A.order();
  const pool = home ? defs.filter(d => !o.includes(d.id)) : A.pool();
  const sug = home && SUG[id] ? defs.find(d => d.id === SUG[id]) : null;
  const rec = (home ? pool.filter(d => d !== sug).map(d => [d, rowRank(d)]) : pool.map(d => [d, Math.random()])).sort((a, b) => b[1] - a[1]).slice(0, sug ? 2 : 3).map(x => x[0]);
  const it = d => `<button class="popi" data-swapto="${esc(d.id)}" data-swapfrom="${esc(id)}">${esc(d.t)}</button>`;
  const el = document.createElement('div'); el.className = 'pop'; el.dataset.for = id; el.setAttribute('role', 'menu');
  el.innerHTML = (sug ? `<button class="popi sug" data-swapto="${esc(sug.id)}" data-swapfrom="${esc(id)}"><b>${esc(sug.t)}</b><small>${esc(sugWhy(sug))}</small></button>` : '') +
    rec.map(it).join('') + `<button class="popi rnd" data-swaprnd="${esc(id)}">${I.shuf}Surprise me</button>` + (sug ? `<button class="popi keep" data-sugno="${esc(id)}">Keep this row</button>` : '');
  document.body.appendChild(el);
  const r = btn.getBoundingClientRect(), h = el.offsetHeight, below = r.bottom + 6 + h < innerHeight - 70;
  el.style.top = (below ? r.bottom + 6 : Math.max(10, r.top - 6 - h)) + 'px'; el.style.right = Math.max(10, innerWidth - r.right - 4) + 'px';
  el.style.transformOrigin = (below ? 'top' : 'bottom') + ' right';
  void el.offsetWidth; el.classList.add('on'); POP = el;
}
addEventListener('scroll', () => closePop(), { passive: true });
addEventListener('hashchange', () => closePop());
function sugKeep(id) {
  const to = SUG[id]; if (!to) return closePop();
  closePop();
  S.home = Object.assign({}, S.home, { no: [...((S.home && S.home.no) || []), id + '>' + to] }); delete SUG[id]; save();
  const b = view.querySelector(`[data-swap="${CSS.escape(id)}"]`); if (b) b.classList.remove('sug');
  closeSheetQuiet();
}
function closeSheetQuiet() { sheet.hidden = true; document.body.classList.remove('lock'); panel.innerHTML = ''; dirty = false; }
function swapRow(id, to) {
  const A = pga() || HOMEA, sec = view.querySelector(`[data-rid="${CSS.escape(id)}"]`);
  closePop();
  if (to) {
    const d = (A === HOMEA ? rowDefs() : A.defs()).find(x => x.id === to); if (!d) return;
    const html = d.mk(cssId(d.id)) || `<section class="sh"><div class="shh"><div><h2>${esc(d.t)}</h2></div></div></section>`;
    A.replace(id, d.id); delete SUG[id];
    if (SHOWN_ROWS.includes(id)) SHOWN_ROWS[SHOWN_ROWS.indexOf(id)] = d.id;
    if (sec) { sec.outerHTML = bannerize(html, d.id); const n = view.querySelector(`[data-rid="${CSS.escape(d.id)}"]`); if (n) { n.classList.add('swapin'); fitText(n); n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } arm(view); }
    return;
  }
  let pool = A.pool();
  const niche = pool.filter(d => d.grp === 'Topics' || d.grp === 'Themes');
  for (let tries = 0; tries < 6 && pool.length; tries++) {
    const d = pickOne(niche.length && Math.random() < .7 ? niche : pool);
    pool = pool.filter(x => x !== d); niche.splice(niche.indexOf(d), niche.includes(d) ? 1 : 0);
    const html = d.mk(cssId(d.id)); if (!html) continue;
    A.replace(id, d.id);
    SHOWN_ROWS[SHOWN_ROWS.indexOf(id)] = d.id;
    if (sec) { sec.outerHTML = bannerize(html, d.id); const n = view.querySelector(`[data-rid="${CSS.escape(d.id)}"]`); if (n) { n.classList.add('swapin'); fitText(n); } arm(view); }
    return;
  }
}
/* Add a category: the one place the full list appears. Text tabs along the top, plain rows below */
const TAB_L = { 'Just for fun': 'Fun', 'Top': 'Big three', 'For you': 'For you', 'Themes': 'Themes', 'Live': 'Live', 'Topics': 'Topics', 'Studios and franchises': 'Studios', 'Decades': 'Decades', 'Regions': 'World', 'Genres': 'Genres' };
let ADDS = null;
function addRowSheet() {
  const A = pga() || HOMEA, home = A === HOMEA, defs = home ? rowDefs().filter(d => !homeOrder().includes(d.id)) : A.pool();
  const gl = (home ? GROUP_L.map(x => x[0]) : [...new Set(defs.map(d => d.grp))]).filter(g => defs.some(d => d.grp === g));
  ADDS = { defs, g: gl[0] };
  cur = curP = null; hist = []; show(); panel.classList.add('addp');
  panel.innerHTML = sbar() + `<h2 class="ph">Add a category</h2>` + (gl.length
    ? `<div class="atabs" role="tablist">${gl.map(g => `<button role="tab" data-atab="${esc(g)}" aria-selected="${g === ADDS.g}">${esc(TAB_L[g] || g)}</button>`).join('')}</div><div class="alist" id="alist">${addList(ADDS.g)}</div>`
    : `<p class="meta">Everything is already on ${esc(A.name)}.</p>`);
}
const addList = g => ADDS.defs.filter(d => d.grp === g).map(d => `<button class="ai" data-addid="${esc(d.id)}"><span><b>${esc(d.t)}</b>${d.sub ? `<small>${esc(d.sub)}</small>` : ''}</span>${I.plus}</button>`).join('');
function addTab(g) {
  if (!ADDS) return; ADDS.g = g;
  panel.querySelectorAll('[data-atab]').forEach(b => b.setAttribute('aria-selected', b.dataset.atab === g));
  const l = $('#alist'); if (!l) return; l.innerHTML = addList(g); l.classList.remove('sw'); void l.offsetWidth; l.classList.add('sw');
  const tb = panel.querySelector(`[data-atab="${CSS.escape(g)}"]`); if (tb) tb.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function addRow(id) {
  (pga() || HOMEA).addTop(id);
  sheet.hidden = true; document.body.classList.remove('lock'); panel.innerHTML = ''; dirty = false;
  route(true);
  setTimeout(() => { const el = view.querySelector(`[data-rid="${CSS.escape(id)}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('swapin'); } }, 80);
}
/* press and hold a row title, then drag. That row fades back and a small album-style card follows your finger;
   a faint line floats where it will land. Nothing else moves until you let go, then the rows glide into place. */
let drag = null;
function homeDrag() {
  if (view.dataset.dragInit) return; view.dataset.dragInit = '1';
  const ease = 'cubic-bezier(.22,.9,.24,1)';
  const start = (x, y, target) => {
    if (!pga() || drag || pd) return;
    const hd = target.closest('.sh.bn .shh'); if (!hd || target.closest('button,a')) return;
    drag = { sec: hd.closest('.sh'), x, y, live: false, t: setTimeout(lift, 380) };
  };
  function lift() {
    if (!drag) return; drag.live = true; if (navigator.vibrate) navigator.vibrate(10);
    const sec = drag.sec, img = sec.querySelector('.row img'), t = sec.querySelector('.shh h2').textContent;
    document.documentElement.classList.add('dragging');
    const g = document.createElement('div'); g.className = 'ghost';
    g.innerHTML = `<span class="gth">${img ? `<img src="${esc(img.src)}" alt="">` : ''}</span><b>${esc(t)}</b>${I.edit}`;
    g.style.transform = `translateY(${drag.y - 32}px) scale(.94)`; document.body.appendChild(g);
    const line = document.createElement('div'); line.className = 'dline'; document.body.appendChild(line);
    drag.g = g; drag.line = line;
    sec.classList.add('lifting');
    requestAnimationFrame(() => { g.classList.add('on'); g.style.transform = `translateY(${drag.y - 32}px)`; });
    place(); tick();
  }
  /* where would it land? before the first other row whose middle is below the finger */
  function place() {
    if (!drag || !drag.live) return;
    const others = [...view.querySelectorAll('.sh.bn')].filter(s => s !== drag.sec);
    let before = null, top;
    for (const s of others) { const r = s.getBoundingClientRect(); if (drag.y < r.top + r.height / 2) { before = s; top = r.top - 10; break; } }
    if (!before && others.length) top = others[others.length - 1].getBoundingClientRect().bottom + 8;
    drag.before = before;
    drag.line.style.transform = `translateY(${Math.round(top + window.scrollY)}px)`;
    drag.line.classList.add('on');
  }
  function tick() {
    if (!drag || !drag.live) return;
    const y = drag.y, edge = 120;
    const d = y < edge ? -(edge - y) / edge : y > innerHeight - edge ? (y - innerHeight + edge) / edge : 0;
    const v = Math.sign(d) * Math.min(1, d * d) * 9; /* gentle, speeds up the closer you get to the edge */
    if (v) { window.scrollBy(0, v); place(); }
    requestAnimationFrame(tick);
  }
  const move = (x, y) => {
    if (!drag) return false;
    if (!drag.live) { if (Math.hypot(x - drag.x, y - drag.y) > 8) { clearTimeout(drag.t); drag = null; } return false; }
    drag.y = y; drag.g.style.transform = `translateY(${y - 32}px)`; place();
    return true;
  };
  const end = () => {
    if (!drag) return; clearTimeout(drag.t); const d = drag; drag = null; if (!d.live) return;
    const secs = [...view.querySelectorAll('.sh.bn')], first = new Map(secs.map(s => [s, s.getBoundingClientRect().top]));
    if (d.before) d.before.before(d.sec); else secs[secs.length - 1].after(d.sec);
    /* FLIP: everything that moved glides from where it was */
    secs.forEach(s => { const dy = first.get(s) - s.getBoundingClientRect().top; if (Math.abs(dy) > 1) { s.style.transition = 'none'; s.style.transform = `translateY(${dy}px)`; } });
    requestAnimationFrame(() => requestAnimationFrame(() => secs.forEach(s => { if (s.style.transform) { s.style.transition = `transform .55s ${ease}`; s.style.transform = ''; } })));
    setTimeout(() => secs.forEach(s => { s.style.transition = ''; }), 650);
    d.sec.classList.remove('lifting');
    const to = d.sec.getBoundingClientRect().top;
    d.g.style.transform = `translateY(${to}px)`; d.g.classList.remove('on'); d.line.classList.remove('on');
    setTimeout(() => { d.g.remove(); d.line.remove(); document.documentElement.classList.remove('dragging'); }, 500);
    const ids = [...view.querySelectorAll('.sh.bn')].map(s => s.dataset.rid);
    const A = pga() || HOMEA; A.set({ order: [...ids, ...A.order().filter(x => !ids.includes(x))] }); SHOWN_ROWS = ids;
  };
  view.addEventListener('touchstart', e => { if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true });
  view.addEventListener('touchmove', e => { if (drag && move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false });
  view.addEventListener('touchend', end); view.addEventListener('touchcancel', end);
  view.addEventListener('mousedown', e => { if (e.button === 0) start(e.clientX, e.clientY, e.target); });
  addEventListener('mousemove', e => { if (drag && move(e.clientX, e.clientY)) e.preventDefault(); });
  addEventListener('mouseup', end);
  view.addEventListener('contextmenu', e => { if (drag) e.preventDefault(); });
}

/* ---------- Watchlist, Loved and Seen: each one is a mini Home ---------- */
const LISTS = { w: ['watch', 'Watchlist', '#watch'], l: ['loved', 'Loved', '#list/loved'], s: ['seen', 'Seen', '#list/seen'] };
const LBY = { watch: 'w', loved: 'l', seen: 's' };
let LSUB = '';
const plain = h => h.replace(/<span class="bd">.*?<\/span><\/span>/, '');
const lcard = it => (last === 'list' && LSUB === 'seen') ? card(it) : plain(card(it));
const listItems = L => S[LISTS[L][0]].map(k => ITEMS[k] || S.items[k]).filter(it => it && it.t && kindOk(it));
const HOMEA = {
  name: 'Home',
  defs: () => rowDefs(), order: () => homeOrder(), min: () => (S.home && S.home.min) || [],
  set: p => setHome(p),
  pool: () => { const o = homeOrder(); return rowDefs().filter(d => !o.includes(d.id) && d.grp !== 'For you'); },
  replace(a, b) { const o = homeOrder(); o[o.indexOf(a)] = b; setHome({ order: o, min: HOMEA.min().filter(x => x !== a) }); },
  addTop(id) { const o = homeOrder().filter(x => x !== id); o.unshift(id); setHome({ order: o }); },
  remove(id) { setHome({ order: homeOrder().filter(x => x !== id), min: HOMEA.min().filter(x => x !== id) }); }
};
function listA(L) {
  const lay = () => S.lay[L] || {};
  const A = {
    name: L === 'w' ? 'your watchlist' : LISTS[L][1],
    defs: () => listDefs(L),
    order() {
      const l = lay(), defs = listDefs(L), ids = new Set(defs.map(d => d.id)), off = new Set(l.off || []);
      const o = (l.order || []).filter(id => ids.has(id) && !off.has(id));
      defs.forEach(d => { if (d.on && !o.includes(d.id) && !off.has(d.id)) o.push(d.id); });
      return o;
    },
    min: () => lay().min || [],
    set(p) { S.lay[L] = Object.assign({ order: A.order(), min: [], off: [] }, S.lay[L], p); save(); },
    pool: () => { const o = A.order(); return listDefs(L).filter(d => !o.includes(d.id)); },
    replace(a, b) { const o = A.order(); o[o.indexOf(a)] = b; A.set({ order: o, min: A.min().filter(x => x !== a), off: [...(lay().off || []).filter(x => x !== b), a] }); },
    addTop(id) { const o = A.order().filter(x => x !== id); o.unshift(id); A.set({ order: o, off: (lay().off || []).filter(x => x !== id) }); },
    remove(id) { A.set({ order: A.order().filter(x => x !== id), min: A.min().filter(x => x !== id), off: [...(lay().off || []).filter(x => x !== id), id] }); }
  };
  return A;
}
function pga() {
  if (last === 'home') return HOMEA;
  if (last === 'watch') return listA('w');
  if (last === 'list' && LBY[LSUB]) return listA(LBY[LSUB]);
  return null;
}
const countPhrase = (L, n) => `${n} ${{ w: 'to watch', l: 'you love', s: 'you\'ve seen' }[L]}`;
const listShelf = (t, sub, items, more, id) => `<section class="sh" id="${id}" data-lazy>${head(id, t, sub, more)}<div class="row" tabindex="0">${items.slice(0, 40).map(lcard).join('')}</div></section>`;
function listDefs(L) {
  const all = listItems(L), R = [], back = LISTS[L][2], backN = LISTS[L][1];
  const add = (id, grp, t, sub, items, on, lazy) => {
    if (!lazy && !items.length) return;
    const full = L + ':' + id, more = `data-go="row/${encodeURIComponent(full)}"`;
    R.push({ id: full, grp, t, sub, on, back, backN, local: true, paged: false, load: lazy || (async () => items),
      mk: sid => lazy ? (LOAD.set(sid, async el => { try { const l = await lazy(); if (!l.length) return el.remove(); el.querySelector('.row').innerHTML = l.slice(0, 40).map(lcard).join(''); fitText(el); } catch (e) { el.remove(); } }), `<section class="sh" id="${sid}" data-lazy>${head(sid, t, sub, more)}<div class="row" tabindex="0">${skel(4)}</div></section>`) : listShelf(t, sub, items, more, sid) });
  };
  const rec = all.slice().reverse();
  add('recent', 'Your list', { w: 'Added recently', l: 'Recently loved', s: 'Recently seen' }[L], { w: 'The latest things you saved', l: 'The newest of your favourites', s: 'What you watched last' }[L], rec, true);
  if (L === 'w' && hasSvc()) add('onsvc', 'Your list', 'On your services', 'Ready to stream tonight', [], true, async () => {
    const out = await Promise.all(rec.slice(0, 60).map(async it => {
      let c = MAP['wp:' + it.key];
      if (!c || Date.now() - c.d > 7 * 864e5) { try { const r = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}/watch/providers`), x = (r.results || {})[S.region] || {}; c = { d: Date.now(), ids: [...(x.flatrate || []), ...(x.free || []), ...(x.ads || [])].map(p => p.provider_id) }; MAP['wp:' + it.key] = c; saveMap(); } catch (e) { return null; } }
      return c.ids.some(id => S.svc.includes(id)) ? it : null;
    }));
    return out.filter(Boolean);
  });
  add('rated', 'Your list', 'Highest rated', 'Top marks on TMDB', all.filter(it => it.r).sort((a, b) => b.r - a.r), true);
  if (!S.kind) { add('films', 'Your list', 'Films', 'Every film on this list', rec.filter(it => it.k === 'm'), false); add('series', 'Your list', 'Series', 'Every series on this list', rec.filter(it => it.k === 't'), true); }
  const gc = {}; all.forEach(it => (it.g || []).forEach(g => { if (GNAME[g]) gc[g] = (gc[g] || 0) + 1; }));
  Object.entries(gc).sort((a, b) => b[1] - a[1]).forEach(([g, n], i) => add('g:' + g, 'Genres', GNAME[g], countPhrase(L, n), rec.filter(it => (it.g || []).includes(+g)), i < 6));
  const dc = {}; all.forEach(it => { const y = +it.y; if (y) { const d = Math.floor(y / 10) * 10; dc[d] = (dc[d] || 0) + 1; } });
  Object.entries(dc).sort((a, b) => b[1] - a[1]).forEach(([d, n], i) => add('d:' + d, 'Decades', 'The ' + d + 's', countPhrase(L, n), rec.filter(it => Math.floor(+it.y / 10) * 10 === +d), i < 2));
  return R;
}
function layRows(A) {
  const by = {}; A.defs().forEach(d => by[d.id] = d); SHOWN_ROWS = []; let h = '';
  A.order().forEach(id => { const d = by[id]; if (!d) return; const html = d.mk(cssId(id)); if (html) { SHOWN_ROWS.push(id); h += bannerize(html, id); } });
  return h;
}
const ADDROW = `<div class="addrow"><button class="addb" data-addrow aria-label="Add a category">${I.plus}</button><span>Add a category</span></div>`;

/* stats strip: a sideways row of numbers about the list */
function statsHTML(L, all) {
  const n = all.length; if (!n) return '';
  const g = {}, d = {};
  all.forEach(it => { (it.g || []).forEach(x => { if (GNAME[x]) g[x] = (g[x] || 0) + 1; }); const y = +it.y; if (y) { const k = Math.floor(y / 10) * 10; d[k] = (d[k] || 0) + 1; } });
  const tg = Object.entries(g).sort((a, b) => b[1] - a[1])[0], td = Object.entries(d).sort((a, b) => b[1] - a[1])[0];
  const rs = all.filter(it => it.r), avg = rs.length ? rs.reduce((s, it) => s + it.r, 0) / rs.length : 0;
  const films = all.filter(it => it.k === 'm').length, ser = n - films, ys = all.map(it => +it.y).filter(Boolean);
  const T = [
    [n, { w: 'to watch', l: 'loved', s: 'seen' }[L], 'acc'],
    ['<span class="sk2" id="sthr"></span>', { w: 'hours to watch', l: 'hours of favourites', s: 'hours watched' }[L]],
    tg && [esc(GNAME[tg[0]]), 'top genre'],
    td && [td[0] + 's', 'favourite decade'],
    avg && [avg.toFixed(1), 'average rating'],
    !S.kind && films && ser && [films, films === 1 ? 'film' : 'films'],
    !S.kind && films && ser && [ser, ser === 1 ? 'series' : 'series'],
    ys.length > 1 && Math.min(...ys) !== Math.max(...ys) && [Math.min(...ys) + '–' + String(Math.max(...ys)).slice(2), 'oldest to newest']
  ].filter(Boolean);
  return `<section class="sh stsec" data-lazy><div class="row stt">${T.map(([v, l, c]) => `<div class="st${c ? ' ' + c : ''}"><b>${v}</b><span>${l}</span></div>`).join('')}</div></section>`;
}
async function statsFill(all) {
  const el = $('#sthr'); if (!el) return;
  const todo = all.slice(-150); let mins = 0, known = 0;
  await Promise.all(todo.map(async it => {
    let m = MAP['rt:' + it.key];
    if (m == null) { try { const r = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}`); m = it.k === 't' ? (r.number_of_episodes || 0) * (((r.episode_run_time || [])[0]) || (r.last_episode_to_air && r.last_episode_to_air.runtime) || 45) : (r.runtime || 0); MAP['rt:' + it.key] = m; saveMap(); } catch (e) { return; } }
    mins += m; known++;
  }));
  if (!el.isConnected) return;
  const st = el.closest('.st');
  if (!known) { st.remove(); return; }
  el.outerHTML = Math.round(mins * all.length / todo.length / 60).toLocaleString();
  st.classList.add('pop'); fitText(st);
}

/* drop zones: the watchlist queue and your all-time top 10 */
const ZONES = {
  queue: { list: () => S.queue, set: v => { S.queue = v; }, max: 60, t: 'Up next', sub: 'Your queue, in your order. Hold a poster to move it', empty: 'Hold any poster below and drag it here to start your queue' },
  fav10: { list: () => S.fav10, set: v => { S.fav10 = v; }, max: 10, t: 'Your top 10', sub: 'Your all-time favourites. Hold a poster to drag it in' }
};
function zoneHTML(z) {
  const keys = ZONES[z].list().filter(k => (ITEMS[k] || S.items[k]) && kindOk(ITEMS[k] || S.items[k]));
  const cards = keys.map((k, i) => plain(card(ITEMS[k] || S.items[k])).replace('<button class="cd"', `<button class="cd" data-zk="${esc(k)}" data-${z === 'fav10' ? 'rank' : 'qn'}="${i + 1}"`)).join('');
  let fill = '';
  if (z === 'fav10') for (let i = keys.length; i < 10; i++) fill += `<div class="zslot"><span>${i + 1}</span></div>`;
  else fill = `<div class="zempty"${keys.length ? ' hidden' : ''}>${I.plus}<span>${ZONES[z].empty}</span></div>`;
  return `<section class="sh zone z-${z}" id="z-${z}">${head('', ZONES[z].t, ZONES[z].sub, '')}<div class="row zrow${keys.length ? '' : ' is-empty'}" data-zone="${z}" tabindex="0">${cards}${fill}</div></section>`;
}
function rerenderZone(z, key) {
  const sec = $('#z-' + z); if (!sec) return null;
  const sl = sec.querySelector('.row').scrollLeft, tmp = document.createElement('div'); tmp.innerHTML = zoneHTML(z);
  const n = tmp.firstElementChild; sec.replaceWith(n); n.querySelector('.row').scrollLeft = sl; fitText(n);
  const up = $('#upnext'); if (up) up.remove();
  return key ? n.querySelector(`[data-zk="${CSS.escape(key)}"]`) : null;
}

/* top 10 from the watchlist: acclaim, fame and your taste, with a gentle daily shuffle */
function wlTop() {
  const q = new Set(S.queue), c = {};
  [...S.loved, ...S.seen].forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { c[g] = (c[g] || 0) + (S.loved.includes(k) ? 2 : 1); }); });
  const mx = Math.max(1, ...Object.values(c));
  return listItems('w').filter(it => !q.has(it.key)).map(it => ({ it, s: (it.r || 6) + .9 * Math.log10((it.vc || 0) + 1) + prefBoost(it) + .5 * Math.max(0, ...(it.g || []).map(g => (c[g] || 0) / mx)) + tasteScore(it) * .8 - avOf(it) + (hash(today + it.key) % 100) / 220 }))
    .sort((a, b) => b.s - a.s).slice(0, 10).map(x => x.it);
}
/* search inside a list: title, year, genres, themes and film/series all count; every word has to match */
const LSQ = {};
function lsMatch(it, q) {
  const words = norm(q).trim().split(/\s+/).filter(Boolean); if (!words.length) return true;
  const r = MAP['ft:' + it.key], hay = norm([it.t, it.y, ...(it.g || []).map(g => GNAME[g] || ''), it.k === 't' ? 'series tv show' : 'film movie', ...(r ? r.k.map(k => k[1]) : [])].join(' '));
  return words.every(w => hay.includes(w));
}
const lsBox = (pg, ph) => `<div class="pad lsrch"><div class="search"><label for="lsq">${I.search}<input id="lsq" type="search" placeholder="${esc(ph)}" autocomplete="off" value="${esc(LSQ[pg] || '')}"></label></div></div><div class="pad" id="lsres"></div>`;
function lsWire(pg, items, extra) {
  const inp = $('#lsq'); if (!inp) return;
  const run = () => {
    const q = inp.value, res = $('#lsres'); LSQ[pg] = q; if (!res) return;
    const on = !!q.trim(); view.classList.toggle('lsearching', on);
    if (!on) { res.innerHTML = ''; if (extra) extra(''); return; }
    const n = norm(q.trim()), hits = items.filter(it => lsMatch(it, q)).sort((a, b) => (norm(b.t).startsWith(n) ? 1 : 0) - (norm(a.t).startsWith(n) ? 1 : 0));
    res.innerHTML = `<p class="meta lscount">${hits.length ? `${hits.length} match${hits.length === 1 ? '' : 'es'}` : 'Nothing here matches that'}</p>${hits.length ? `<div class="grid lsgrid">${hits.slice(0, 120).map(lcard).join('')}</div>` : ''}${extra ? '<div id="lsx"></div>' : ''}`;
    if (extra) extra(q);
  };
  inp.addEventListener('input', debounce(run, 160));
  if (inp.value.trim()) run();
}
function watchPage() {
  const all = listItems('w');
  if (!all.length) { view.innerHTML = `<div class="pad"><h1 class="ttl">Watchlist</h1><div class="lempty">${I.bookmark}<b>Nothing saved yet</b><span>Swipe right in Picks, or tap Watchlist on any title, and it lands here.</span><a class="b pri" href="#picks">Open Picks</a></div></div>` + plRowHTML(); return; }
  let h = `<div class="pad lhead"><h1 class="ttl">Watchlist</h1></div>` + lsBox('w', `Search your watchlist`) + zoneHTML('queue');
  const top = wlTop();
  if (top.length >= 2) h += `<section class="sh" id="wtop" data-lazy>${head('', 'Top 10 to watch', 'Picked from your watchlist, refreshed daily', '')}<div class="row rk10" tabindex="0">${top.map((it, i) => plain(card(it)).replace('<button class="cd"', `<button class="cd" data-rank="${i + 1}"`)).join('')}</div></section>`;
  h += plRowHTML() + statsHTML('w', all) + layRows(listA('w')) + ADDROW;
  view.innerHTML = h; arm(view); homeDrag(); posterDrag(); fitText(view); statsFill(all); lsWire('w', all);
}
function listPage(sub) {
  LSUB = sub;
  const back = `<a class="yback" href="#you">${I.l}You</a>`;
  if (sub === 'nope') {
    const all = S.nope.slice().reverse().map(k => ITEMS[k] || S.items[k]).filter(it => it && kindOk(it));
    view.innerHTML = `<div class="pad lhead">${back}<h1 class="ttl">Hidden</h1><p class="meta">${all.length ? 'Tap a title to bring it back' : 'Titles you mark Not interested land here'}</p></div>${all.length ? lsBox('h', 'Search what you\'ve hidden') : ''}<div class="pad"><div class="grid hgrid">${all.map(it => plain(card(it))).join('')}</div></div>`;
    lsWire('h', all);
    return;
  }
  const L = LBY[sub]; if (!L || L === 'w') { location.replace(L === 'w' ? '#watch' : '#you'); return; }
  const all = listItems(L);
  let h = `<div class="pad lhead">${back}<h1 class="ttl">${LISTS[L][1]}</h1></div>` + (all.length || L === 's' ? lsBox(L, L === 's' ? 'Search what you\'ve seen, or add something' : 'Search what you love') : '');
  if (L === 'l' && all.length) h += plRowHTML().replace('<section class="sh"', '<section class="sh lsonly"');
  if (L === 'l') h += all.length ? zoneHTML('fav10') : `<div class="pad"><div class="lempty">${I.heart}<b>Nothing loved yet</b><span>Heart the things you love and they collect here, ready for your top 10.</span></div></div>`;
  h += statsHTML(L, all);
  h += layRows(listA(L)) + (all.length ? ADDROW : '');
  view.innerHTML = h; arm(view); homeDrag(); posterDrag(); fitText(view); statsFill(all);
  /* on Seen, the same box also finds things to add from everywhere */
  lsWire(L, all, L === 's' ? q => { const x = $('#lsx'); if (!x) return; x.innerHTML = q.trim() ? `<h3 class="lsh">Add from everywhere</h3><div id="qal"></div>` : ''; if (q.trim()) qaList(q); } : null);
}

/* hold a poster, then drag it into a zone; drag one out of a zone to take it off */
let pd = null, pdClick = 0;
function flipRow(row, mutate) {
  const ease = 'cubic-bezier(.22,.9,.24,1)', els = [...row.children], f = new Map(els.map(e => [e, e.getBoundingClientRect().left]));
  mutate();
  [...row.children].forEach(e => {
    const a = f.get(e); if (a == null) return; const dx = a - e.getBoundingClientRect().left;
    if (Math.abs(dx) > 1) { e.style.transition = 'none'; e.style.transform = `translateX(${dx}px)`; requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = `transform .45s ${ease}`; e.style.transform = ''; })); }
  });
}
function posterDrag() {
  if (view.dataset.pdInit) return; view.dataset.pdInit = '1';
  const ease = 'cubic-bezier(.22,.9,.24,1)';
  const start = (x, y, target) => {
    if (pd || drag || !view.querySelector('[data-zone]')) return;
    const c = target.closest('.cd[data-open]'); if (!c || !view.contains(c)) return;
    pd = { c, x, y, live: false, t: setTimeout(lift, 380) };
  };
  function setGap(zn, before) {
    const rows = new Set([...view.querySelectorAll('.zgap')].map(g => g.parentNode)); if (zn) rows.add(zn);
    rows.forEach(row => flipRow(row, () => {
      row.querySelectorAll('.zgap').forEach(g => g.remove());
      const on = row === zn;
      if (on) { const g = document.createElement('div'); g.className = 'zgap'; const ref = before || row.querySelector('.zslot,.zempty'); ref ? row.insertBefore(g, ref) : row.appendChild(g); }
      row.querySelectorAll('.zslot').forEach(s => { s.hidden = false; });
      const sl = row.querySelectorAll('.zslot'); if (on && sl.length) sl[sl.length - 1].hidden = true;
      const em = row.querySelector('.zempty'), shown = [...row.querySelectorAll('.cd')].some(c => c.style.display !== 'none');
      if (em) em.hidden = on || shown;
      row.classList.toggle('is-empty', !on && !shown);
    }));
  }
  function hover() {
    let plc = null;
    view.querySelectorAll('[data-pldrop]').forEach(c => { if (!c.dataset.pldrop) return; const r = c.getBoundingClientRect(); if (pd.x > r.left && pd.x < r.right && pd.y > r.top && pd.y < r.bottom) plc = c; });
    view.querySelectorAll('.plover').forEach(c => { if (c !== plc) c.classList.remove('plover'); });
    if (plc) { plc.classList.add('plover'); pd.pl = plc.dataset.pldrop; if (pd.zn) { pd.zn = null; pd.i = -1; setGap(null); } return; }
    pd.pl = null;
    let zn = null;
    view.querySelectorAll('[data-zone]').forEach(z => { const r = z.getBoundingClientRect(); if (pd.y > r.top - 36 && pd.y < r.bottom + 36) zn = z; });
    if (!zn) { if (pd.zn) { pd.zn = null; pd.i = -1; setGap(null); } return; }
    const cs = [...zn.querySelectorAll('.cd')].filter(c => c !== pd.c && c.dataset.zk !== pd.key && c.style.display !== 'none');
    /* work out the slot from the row's fixed grid, not from where the cards currently sit: the cards slide
       aside to open the gap, so measuring them would flip the gap back and forth under the finger */
    const cw = (zn.querySelector('.cd:not([style*="none"]),.zslot,.zgap') || {}).offsetWidth || 120, gp = parseFloat(getComputedStyle(zn).columnGap) || 12;
    const x0 = zn.getBoundingClientRect().left + parseFloat(getComputedStyle(zn).paddingLeft) - zn.scrollLeft;
    let i = Math.floor((pd.x - x0) / (cw + gp)); i = Math.max(0, Math.min(cs.length, i));
    if (pd.zn === zn && pd.i === i) return;
    pd.zn = zn; pd.i = i; setGap(zn, cs[i] || null);
  }
  function lift() {
    if (!pd) return; pd.live = true; if (navigator.vibrate) navigator.vibrate(10);
    const c = pd.c, po = c.querySelector('.p'), r = po.getBoundingClientRect(), img = po.querySelector('img');
    pd.key = c.dataset.open; const fz = c.closest('[data-zone]'); pd.from = fz ? fz.dataset.zone : '';
    pd.s = Math.min(1, 112 / r.width); pd.w = r.width; pd.h = r.height; pd.lx = pd.x; pd.ly = pd.y; pd.moved = false;
    const g = document.createElement('div'); g.className = 'pghost'; g.innerHTML = img ? `<img src="${esc(img.src)}" alt="">` : po.outerHTML;
    g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; g.style.transform = `translate(${r.left}px,${r.top}px)`;
    document.body.appendChild(g); pd.g = g;
    document.documentElement.classList.add('dragging');
    view.querySelectorAll('[data-zone]').forEach(z => z.closest('.sh').classList.add('armed'));
    if (pd.from) { const i = [...fz.querySelectorAll('.cd')].indexOf(c); flipRow(fz, () => { c.style.display = 'none'; }); pd.zn = null; pd.i = -1; void i; }
    else c.classList.add('lifting');
    requestAnimationFrame(() => { g.classList.add('on'); place(); hover(); });
    setTimeout(() => { if (pd && pd.g === g) g.style.transition = 'transform .1s ease-out, opacity .3s ease'; }, 420);
    tick();
  }
  const place = () => { const w = pd.w * pd.s, h = pd.h * pd.s; pd.g.style.transform = `translate(${pd.x - w / 2}px,${pd.y - h * .6}px) scale(${pd.s}) rotate(-3deg)`; };
  function tick() {
    if (!pd || !pd.live || pd.carry) return;
    const y = pd.y, edge = 110, bot = innerHeight - 70;
    const d = y < edge ? -(edge - y) / edge : y > bot - edge ? Math.min(1, (y - bot + edge) / edge) : 0;
    const v = Math.sign(d) * Math.min(1, d * d) * 9; if (v) window.scrollBy(0, v);
    if (pd.zn) { const r = pd.zn.getBoundingClientRect(), e2 = 56; const h = pd.x < r.left + e2 ? -(r.left + e2 - pd.x) / e2 : pd.x > r.right - e2 ? (pd.x - r.right + e2) / e2 : 0; if (h) pd.zn.scrollLeft += Math.sign(h) * Math.min(1, h * h) * 10; }
    if (v || pd.zn) hover();
    requestAnimationFrame(tick);
  }
  const move = (x, y) => {
    if (!pd) return false;
    if (!pd.live) { if (Math.hypot(x - pd.x, y - pd.y) > 8) { clearTimeout(pd.t); pd = null; } return false; }
    if (pd.carry) return false;
    if (Math.hypot(x - pd.lx, y - pd.ly) > 12) pd.moved = true;
    pd.x = x; pd.y = y; place(); hover(); return true;
  };
  /* if the phone never let the finger drag (it held still, or the browser took the touch), keep the poster
     picked up: it floats above the tab bar and the next tap says where it goes */
  function carry() {
    pd.carry = true; pdClick = Date.now(); setGap(null); pd.zn = null; pd.i = -1;
    const g = pd.g, w = pd.w * pd.s * .85, h = pd.h * pd.s * .85;
    g.style.transition = `transform .55s ${ease}, opacity .3s ease`;
    g.style.transform = `translate(${innerWidth / 2 - w / 2}px,${innerHeight - 92 - h - 34}px) scale(${pd.s * .85}) rotate(-3deg)`;
    const lab = document.createElement('div'); lab.className = 'pglab'; lab.textContent = 'Tap where it goes'; document.body.appendChild(lab); pd.lab = lab;
    requestAnimationFrame(() => lab.classList.add('on'));
  }
  const end = () => {
    if (!pd) return; clearTimeout(pd.t);
    if (!pd.live) { pd = null; return; }
    if (pd.carry) return;
    if (!pd.moved) return carry();
    drop();
  };
  function drop() {
    const d = pd; pd = null; if (d.lab) { d.lab.classList.remove('on'); setTimeout(() => d.lab.remove(), 400); }
    pdClick = Date.now();
    if (d.pl) {
      const card = view.querySelector(`[data-pldrop="${CSS.escape(d.pl)}"]`), it = ITEMS[d.key] || S.items[d.key];
      const p = d.pl === 'new' ? plCreate('New playlist') : plOwn(d.pl), ok = p && it && plAdd(p, it);
      view.querySelectorAll('.sh.armed').forEach(x => x.classList.remove('armed')); document.documentElement.classList.remove('dragging');
      d.c.classList.remove('lifting'); if (d.from) { d.c.style.display = ''; rerenderZone(d.from); }
      const r = card ? card.querySelector('.lfan').getBoundingClientRect() : null;
      d.g.style.transition = `transform .45s ${ease}, opacity .4s ease`;
      if (r) d.g.style.transform = `translate(${r.left + r.width / 2 - d.w * .15}px,${r.top + r.height / 2 - d.h * .15}px) scale(.3)`;
      d.g.style.opacity = '0'; setTimeout(() => d.g.remove(), 460);
      if (p) flash(ok ? `Added to ${p.t}` : `Already in ${p.t}`);
      setTimeout(() => { const row = $('#plrow'); if (row) { const sl = row.querySelector('.row').scrollLeft, t = document.createElement('div'); t.innerHTML = plRowHTML(); row.replaceWith(t.firstElementChild); const nr = $('#plrow'); nr.querySelector('.row').scrollLeft = sl; } }, 420);
      return;
    }
    view.querySelectorAll('.sh.armed').forEach(s => s.classList.remove('armed'));
    document.documentElement.classList.remove('dragging');
    const g = d.g; g.style.transition = `transform .45s ${ease}, opacity .35s ease`;
    const done = () => setTimeout(() => g.remove(), 460);
    if (d.zn && d.zn.isConnected && d.zn.querySelector('.zgap')) {
      const z = d.zn.dataset.zone, Z = ZONES[z]; const vis = Z.list().filter(k => k !== d.key && (ITEMS[k] || S.items[k]) && kindOk(ITEMS[k] || S.items[k]));
      const list = Z.list().filter(k => k !== d.key), at = d.i < vis.length ? list.indexOf(vis[d.i]) : list.length;
      list.splice(at < 0 ? list.length : at, 0, d.key); Z.set(list.slice(0, Z.max)); save();
      const tgt = rerenderZone(z, d.key);
      if (tgt) { const row = tgt.parentNode, rr = row.getBoundingClientRect(), tr = tgt.getBoundingClientRect(); if (tr.left < rr.left || tr.right > rr.right) row.scrollLeft += tr.left - rr.left - 16; const r = tgt.querySelector('.p').getBoundingClientRect(); tgt.style.opacity = '0'; g.style.transform = `translate(${r.left}px,${r.top}px) scale(${r.width / d.w})`; setTimeout(() => { tgt.style.transition = 'opacity .3s ease'; tgt.style.opacity = ''; g.style.opacity = '0'; }, 420); }
      else g.style.opacity = '0';
      if (d.from && d.from !== z) rerenderZone(d.from);
    } else if (d.from) {
      const Z = ZONES[d.from]; Z.set(Z.list().filter(k => k !== d.key)); save(); rerenderZone(d.from);
      g.style.transform += ' scale(.6)'; g.style.opacity = '0';
    } else {
      const r = d.c.querySelector('.p').getBoundingClientRect(); g.style.transform = `translate(${r.left}px,${r.top}px)`;
      setTimeout(() => { g.style.opacity = '0'; d.c.classList.remove('lifting'); }, 380);
    }
    if (d.zn || d.from) d.c.classList.remove('lifting');
    done();
  }
  view.addEventListener('touchstart', e => { if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true });
  view.addEventListener('touchmove', e => { if (pd && move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false });
  view.addEventListener('touchend', end); view.addEventListener('touchcancel', end);
  addEventListener('pointermove', e => { if (pd && pd.live && e.pointerType !== 'mouse') move(e.clientX, e.clientY); }, { passive: true });
  addEventListener('pointercancel', e => { if (pd && pd.live && e.pointerType !== 'mouse') end(); });
  view.addEventListener('mousedown', e => { if (e.button === 0) start(e.clientX, e.clientY, e.target); });
  addEventListener('mousemove', e => { if (pd && move(e.clientX, e.clientY)) e.preventDefault(); });
  addEventListener('mouseup', end);
  view.addEventListener('contextmenu', e => { if (pd) e.preventDefault(); });
  /* Android Chrome starts its own image drag on a long press, which swallows the touch: stop it */
  view.addEventListener('dragstart', e => { if (document.body.classList.contains('pdz')) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (pd && pd.carry) { e.stopPropagation(); e.preventDefault(); if (Date.now() - pdClick < 250) return; pd.x = e.clientX; pd.y = e.clientY; hover(); return drop(); }
    if (Date.now() - pdClick < 500 && view.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

/* rows generated from what you watch: genre pairs, a favourite decade, recurring keywords */
const KW_SKIP = /woman director|based on (novel|comic|book|manga|play|short)|stinger|sequel|remake|independent film|^anime$|duringcredits|aftercredits|live action|biography|lgbt|3d|imax/i;
let autoBusy = false;
async function computeAuto() {
  const keys = [...new Set([...S.loved, ...S.seen])], sig = keys.length + ':' + S.loved.length;
  if (autoBusy || keys.length < 6 || (S.auto && S.auto.sig === sig)) return;
  autoBusy = true;
  try {
    const items = keys.map(k => S.items[k]).filter(Boolean), rows = [], lv = it => S.loved.includes(it.key) ? 2 : 1;
    const pc = {}; items.forEach(it => { const g = (it.g || []).filter(x => GNAME[x]).slice(0, 4); for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) { const p = [g[a], g[b]].sort((x, y) => x - y).join('-'); pc[p] = (pc[p] || 0) + lv(it); } });
    Object.entries(pc).filter(e => e[1] >= 4).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([p]) => { const [a, b] = p.split('-').map(Number); rows.push({ id: 'au:g:' + p, kind: 'gp', a, b, t: `${GNAME[a]} + ${GNAME[b]}`, sub: 'Made for you: a mix you keep coming back to' }); });
    const dc = {}; items.forEach(it => { const y = +it.y; if (y) { const d = Math.floor(y / 10) * 10; dc[d] = (dc[d] || 0) + 1; } });
    Object.entries(dc).filter(e => e[1] >= 5 && e[1] / items.length >= .25 && +e[0] < 2020).sort((a, b) => b[1] - a[1]).slice(0, 1).forEach(([d]) => rows.push({ id: 'au:d:' + d, kind: 'dec', d: +d, t: `More from the ${d}s`, sub: 'Made for you: you watch a lot from this decade' }));
    const seeds = (S.loved.length >= 5 ? S.loved : keys).slice(-15).map(k => S.items[k]).filter(Boolean), kc = {}, kn = {};
    await Promise.all(seeds.map(async it => {
      let ks = MAP['kwo:' + it.key];
      if (!ks) { try { const r = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}/keywords`); ks = (r.keywords || r.results || []).map(k => [k.id, k.name]); MAP['kwo:' + it.key] = ks; saveMap(); } catch (e) { ks = []; } }
      ks.forEach(([id, name]) => { if (KW_SKIP.test(name)) return; kc[id] = (kc[id] || 0) + 1; kn[id] = name; });
    }));
    Object.entries(kc).filter(e => e[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([id]) => rows.push({ id: 'au:k:' + id, kind: 'kw', kw: +id, t: kn[id].charAt(0).toUpperCase() + kn[id].slice(1), sub: `Made for you: it keeps turning up in what you ${S.loved.length ? 'love' : 'watch'}` }));
    const known = new Set(S.autoSeen || []), fresh = rows.filter(r => !known.has(r.id));
    S.auto = { sig, rows }; S.autoSeen = [...known, ...fresh.map(r => r.id)];
    saveQuiet();
  } finally { autoBusy = false; }
}

/* ---------- Playlists ----------
   Your own ordered lists ("Star Wars in the right order"). They live with the rest of your lists and sync with
   your account. A playlist you share is also published to the shared playlists table, so a link or search can
   find it; private ones never leave your account. */
const PLI = '<svg class="i" viewBox="0 0 24 24"><path d="M4 6h12M4 11h12M4 16h7"/><path d="M17 14v6l4-3z"/></svg>';
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const plSnap = it => ({ key: it.key, id: it.id, k: it.k, t: it.t, y: it.y, p: it.p, b: it.b || null, g: it.g || [], r: it.r || 0, vc: it.vc || 0 });
const plOwn = id => (S.pl || []).find(p => p.id === id);
const plSavedOf = id => (S.plSaved || []).find(p => p.id === id);
function plCreate(title, items) { const p = { id: newId(), t: (title || 'New playlist').slice(0, 80), d: '', it: (items || []).map(plSnap), vis: 'private', u: Date.now() }; S.pl = [p, ...(S.pl || [])]; save(); return p; }
function plTouch(p) { p.u = Date.now(); save(); pubSoon(p.id); }
function plAdd(p, it) { if (!it || p.it.some(x => x.key === it.key)) return false; if (p.it.length >= 300) { flash('A playlist can hold 300 titles'); return false; } p.it.push(plSnap(it)); plTouch(p); return true; }
function plRemove(p, key) { p.it = p.it.filter(x => x.key !== key); plTouch(p); }
function plDelete(p) { S.pl = S.pl.filter(x => x !== p); save(); if (p.vis !== 'private') unpublish(p.id); }
function plCover(it, n = 3) { const ks = it.filter(x => x.p).slice(0, n), pos = ['c', 'r', 'l']; return ks.map((x, i) => `<img class="f${pos[i]}" src="${IMG}${Q().thumb}${esc(x.p)}" alt="" loading="lazy" draggable="false">`).reverse().join(''); }
const plVisName = v => ({ private: 'Private', link: 'Anyone with the link', public: 'Public' })[v] || 'Private';
/* publishing shared playlists */
const pubT = {};
function pubSoon(id) { clearTimeout(pubT[id]); pubT[id] = setTimeout(() => { const p = plOwn(id); if (p) publish(p); }, 1500); }
async function publish(p) {
  if (!ME || !SB) return;
  if (p.vis === 'private') return unpublish(p.id);
  const h = JSON.stringify([p.t, p.d, p.vis, p.it.map(x => x.key), PROF && PROF.username]);
  if (MAP['pub:' + p.id] === h) return;
  const { error } = await SB.from('playlists').upsert({ id: p.id, owner: ME.id, owner_name: PROF && PROF.username || null, title: p.t, description: p.d || null, items: p.it, visibility: p.vis, updated_at: new Date().toISOString() });
  if (error) { flash(/42501|permission|relation|does not exist/i.test(error.code + error.message) ? 'Sharing isn\'t set up in the database yet' : 'Couldn\'t share that just now'); return; }
  MAP['pub:' + p.id] = h; saveMap();
}
async function unpublish(id) { delete MAP['pub:' + id]; saveMap(); if (!ME || !SB) return; try { await SB.from('playlists').delete().eq('id', id); } catch (e) {} }
const publishAll = () => (S.pl || []).forEach(p => { if (p.vis !== 'private') publish(p); });
async function fetchShared(id) {
  await sbLoad();
  const { data, error } = await SB.rpc('get_playlist', { pid: id });
  if (error) throw error;
  const r = Array.isArray(data) ? data[0] : data; if (!r) return null;
  return { id: r.id, t: r.title, d: r.description || '', it: r.items || [], vis: r.visibility, n: r.owner_name || '', owner: r.owner, u: Date.parse(r.updated_at) || 0 };
}
/* Watchlist row: your playlists and the ones you've saved; posters can be dropped onto a card */
function plRowHTML() {
  const own = S.pl || [], sv = S.plSaved || [];
  const card = (p, saved) => `<a class="ltile plc" href="#pl/${p.id}" data-pldrop="${saved ? '' : p.id}"><span class="lfan">${plCover(p.it) || `<i>${PLI}</i>`}</span><b>${esc(p.t)}</b><small>${p.it.length} title${p.it.length === 1 ? '' : 's'}${saved ? ' · Saved' : p.vis !== 'private' ? ' · Shared' : ''}</small></a>`;
  return `<section class="sh" id="plrow">${head('', 'Your playlists', 'Your own watch orders, to keep or share', '')}<div class="row ltiles" tabindex="0"><button class="ltile plc plnew" data-plnew data-pldrop="new"><span class="lfan"><i>${I.plus}</i></span><b>New playlist</b><small>Or drop a poster here</small></button>${own.map(p => card(p)).join('')}${sv.map(p => card(p, true)).join('')}</div></section>`;
}
/* the playlist page */
let PLV = null; /* the playlist being viewed: { p, own, saved } */
async function plPage(id) {
  let p = plOwn(id), own = !!p, saved = plSavedOf(id);
  if (!p) {
    view.innerHTML = `<div class="pad ypage"><a class="yback" href="#watch">${I.l}Watchlist</a><div class="sk wide"></div></div>`;
    try { p = id.startsWith('sp-') ? await spPlaylist(id) : await fetchShared(id); } catch (e) { p = null; }
    if (lastKey !== 'pl/' + id) return;
    if (!p && saved) p = saved;
    if (!p) { view.innerHTML = `<div class="pad ypage"><a class="yback" href="#watch">${I.l}Watchlist</a><div class="lempty">${PLI}<b>This playlist isn't available</b><span>It may have been made private or deleted.</span></div></div>`; return; }
    if (saved) { Object.assign(saved, { t: p.t, it: p.it, n: p.n, u: p.u }); save(); }
    if (ME && p.owner === ME.id) { own = true; }
  }
  PLV = { p, own, saved: !!saved };
  p.it.forEach(x => { if (!ITEMS[x.key]) ITEMS[x.key] = Object.assign({}, x); });
  const items = p.it, meta = plMeta(p, own);
  view.innerHTML = `<div class="pad ypage plhead"><a class="yback" href="${id.startsWith('sp-') || !own ? '#home' : '#watch'}">${I.l}${id.startsWith('sp-') || !own ? 'Playlists' : 'Watchlist'}</a>
    <div class="plcov"><span class="lfan big" id="plcov">${plCover(p.it) || `<i>${PLI}</i>`}</span></div>
    ${own ? `<input class="plt" id="plt" value="${esc(p.t)}" maxlength="80" aria-label="Playlist name"><textarea class="pld" id="pld" rows="1" maxlength="500" placeholder="Add a description">${esc(p.d || '')}</textarea>` : `<h1 class="ttl plt2">${esc(p.t)}</h1>${p.d ? `<p class="pld2">${esc(p.d)}</p>` : ''}`}
    <p class="meta" id="plmeta">${p.staff ? 'Staff pick · ' : ''}${esc(meta)}</p>
    <div class="btns plbtns">${p.it.length ? `<button class="b pri" data-plqueue>${I.play}Add all to my queue</button>` : ''}${own ? `<button class="b" data-plshare>Share</button>` : `<button class="b" data-plsave aria-pressed="${!!saved}">${saved ? I.check + 'Saved' : I.plus + 'Save'}</button><button class="b" data-plcopy>Make a copy</button>`}</div></div>
    <div class="pad"><div class="pll" id="pll">${items.map((x, i) => plRow(x, i, own)).join('') || `<div class="lempty"><span>${own ? 'Search below to add films and series, or drop posters onto this playlist on your Watchlist.' : 'Nothing in here yet.'}</span></div>`}</div>
    ${own ? `<div class="search pladd"><label for="pla">${I.search}<input id="pla" type="search" placeholder="Add a film or series" autocomplete="off"></label></div><div id="pal"></div><div class="pldelw"><button class="lnk" data-pldel>Delete this playlist</button></div>` : ''}</div><div style="height:30px"></div>`;
  if (own) {
    const t = $('#plt'), d = $('#pld');
    const grow = () => { d.style.height = 'auto'; d.style.height = d.scrollHeight + 'px'; }; grow();
    t.addEventListener('change', () => { p.t = t.value.trim().slice(0, 80) || 'New playlist'; t.value = p.t; plTouch(p); });
    d.addEventListener('input', grow); d.addEventListener('change', () => { p.d = d.value.trim().slice(0, 500); plTouch(p); });
    const a = $('#pla'); a.addEventListener('input', debounce(() => plSearch(a.value), 300));
    rowSort($('#pll'), keys => { const by = {}; p.it.forEach(x => { by[x.key] = x; }); const hidden = p.it.filter(x => !keys.includes(x.key)); p.it = [...keys.map(k => by[k]).filter(Boolean), ...hidden]; plTouch(p); renumber(); });
  }
}
const plRow = (x, i, own) => `<div class="plr" data-plkey="${esc(x.key)}"><span class="pln">${i + 1}</span><button class="plm" data-open="${esc(x.key)}"><span class="lthumb">${x.p ? `<img src="${IMG}${Q().thumb}${esc(x.p)}" alt="" loading="lazy" draggable="false">` : ''}</span><span class="ltx"><b>${esc(x.t)}</b><small>${esc(x.y || '')}${x.k === 't' ? ' · TV' : ''}${S.seen.includes(x.key) ? ' · Seen' : ''}</small></span></button>${own ? `<button class="plx" data-plrm="${esc(x.key)}" aria-label="Remove ${esc(x.t)}">${I.x}</button>` : ''}</div>`;
function plMeta(p, own) { const seenN = p.it.filter(x => S.seen.includes(x.key)).length; return [p.n ? '@' + p.n : own ? 'Yours' : '', `${p.it.length} title${p.it.length === 1 ? '' : 's'}`, seenN ? `${seenN} seen` : '', own ? plVisName(p.vis) : ''].filter(Boolean).join(' · '); }
function plHeadSync() { if (!PLV) return; const m = $('#plmeta'), c = $('#plcov'); if (m) m.textContent = plMeta(PLV.p, PLV.own); if (c) c.innerHTML = plCover(PLV.p.it) || `<i>${PLI}</i>`; }
function renumber() { plHeadSync(); view.querySelectorAll('#pll .plr .pln').forEach((n, i) => { n.textContent = i + 1; }); }
let plq = 0;
async function plSearch(v) {
  const el = $('#pal'); if (!el || !PLV) return; const my = ++plq, q = v.trim();
  if (!q) { el.innerHTML = ''; return; }
  try {
    const [a, b] = await Promise.all([api('/search/multi', { query: q }), api('/search/multi', { query: q, page: 2 }).catch(() => ({ results: [] }))]); if (my !== plq) return;
    const seen = new Set(), list = [...a.results, ...b.results].map(x => mk(x)).filter(it => it && !seen.has(it.key) && seen.add(it.key)).map(it => { const t = norm(it.t), n = norm(q); return [it, (t === n ? 2 : t.startsWith(n) ? 1 : 0) * 1e9 + (it.vc || 0)]; }).sort((x, y) => y[1] - x[1]).slice(0, 15).map(x => x[0]);
    el.innerHTML = list.map(it => { const inn = PLV.p.it.some(x => x.key === it.key); return `<div class="qr"><button class="tx" data-open="${esc(it.key)}" style="text-align:left"><b>${esc(it.t)}</b><span>${esc(it.y || '')}${it.k === 't' ? ' · TV' : ''}</span></button><button class="ib" data-pladd="${esc(it.key)}" aria-pressed="${inn}" aria-label="Add ${esc(it.t)}">${inn ? I.check : I.plus}</button></div>`; }).join('') || '<p class="meta" style="margin-top:10px">No matches.</p>';
  } catch (e) { if (my === plq) el.innerHTML = errBox(e); }
}
/* hold a row, then drag it up or down; the rows around it slide out of the way */
function rowSort(list, done) {
  if (!list) return; let st = null; const ease = 'cubic-bezier(.22,.9,.24,1)';
  const flipEl = (el, mutate) => { const a = el.getBoundingClientRect().top; mutate(); const d = a - el.getBoundingClientRect().top; if (Math.abs(d) > 1) { el.style.transition = 'none'; el.style.transform = `translateY(${d}px)`; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = `transform .4s ${ease}`; el.style.transform = ''; })); } };
  const start = (y, t) => { const r = t.closest('.plr'); if (!r || !list.contains(r) || t.closest('.plx') || st) return; st = { r, y0: y + scrollY, y: y, live: false, t: setTimeout(lift, 380) }; };
  function lift() { if (!st) return; st.live = true; st.n0 = st.r.offsetTop; if (navigator.vibrate) navigator.vibrate(10); st.r.classList.add('drag'); document.documentElement.classList.add('dragging'); tick(); }
  function place() {
    const yP = st.y + scrollY, dy = yP - st.y0, rows = [...list.querySelectorAll('.plr')], i = rows.indexOf(st.r), h = st.r.offsetHeight, c = st.n0 + dy + h / 2;
    const nx = rows[i + 1], pv = rows[i - 1];
    if (nx && c > nx.offsetTop + nx.offsetHeight / 2) flipEl(nx, () => nx.after(st.r));
    else if (pv && c < pv.offsetTop + pv.offsetHeight / 2) flipEl(pv, () => pv.before(st.r));
    st.r.style.transition = 'none'; st.r.style.transform = `translateY(${st.n0 + dy - st.r.offsetTop}px) scale(1.02)`;
  }
  function tick() { if (!st || !st.live) return; const y = st.y, e = 100, b = innerHeight - 80; const d = y < e ? -(e - y) / e : y > b - e ? Math.min(1, (y - b + e) / e) : 0; if (d) { scrollBy(0, Math.sign(d) * d * d * 8); place(); } requestAnimationFrame(tick); }
  const move = y => { if (!st) return false; if (!st.live) { if (Math.abs(y - st.y) > 8) { clearTimeout(st.t); st = null; } return false; } st.y = y; place(); return true; };
  const end = () => { if (!st) return; clearTimeout(st.t); const s = st; st = null; if (!s.live) return; pdClick = Date.now(); s.r.style.transition = `transform .4s ${ease}`; s.r.style.transform = ''; s.r.classList.remove('drag'); document.documentElement.classList.remove('dragging'); done([...list.querySelectorAll('.plr')].map(r => r.dataset.plkey)); };
  list.addEventListener('touchstart', e => { if (e.touches.length === 1) start(e.touches[0].clientY, e.target); }, { passive: true });
  list.addEventListener('touchmove', e => { if (st && move(e.touches[0].clientY)) e.preventDefault(); }, { passive: false });
  list.addEventListener('touchend', end); list.addEventListener('touchcancel', end);
  list.addEventListener('mousedown', e => { if (e.button === 0) start(e.clientY, e.target); });
  addEventListener('mousemove', e => { if (st && move(e.clientY)) e.preventDefault(); }); addEventListener('mouseup', end);
  list.addEventListener('contextmenu', e => { if (st) e.preventDefault(); });
}
/* add a title to playlists from its details sheet */
function plSheet(key) {
  const it = ITEMS[key]; if (!it) return;
  pushCur(); cur = null; curP = null; show();
  const rows = (S.pl || []).map(p => { const on = p.it.some(x => x.key === key); return `<button class="plsr" data-pltog="${p.id}" data-key="${esc(key)}" aria-pressed="${on}"><span class="lthumb">${p.it[0] && p.it[0].p ? `<img src="${IMG}w92${esc(p.it[0].p)}" alt="">` : ''}</span><span class="ltx"><b>${esc(p.t)}</b><small>${p.it.length} title${p.it.length === 1 ? '' : 's'}</small></span><i class="tbd">${on ? I.check : I.plus}</i></button>`; }).join('');
  panel.innerHTML = sbar() + `<h2 class="ph">Add to a playlist</h2><p class="meta">${esc(it.t)}</p><div class="plsl">${rows}</div><form class="acf plnf" data-plnewform data-key="${esc(key)}"><div class="search"><label for="plnn">${I.plus}<input id="plnn" maxlength="80" placeholder="New playlist name" autocomplete="off"></label></div><button class="b pri" type="submit">Create and add</button></form>`;
}
function plQueueAll(p) {
  let n = 0;
  p.it.forEach(x => { if (S.seen.includes(x.key) || S.nope.includes(x.key)) return; if (!ITEMS[x.key]) ITEMS[x.key] = Object.assign({}, x); if (!S.watch.includes(x.key)) toggle('watch', x.key); if (!S.queue.includes(x.key)) { S.queue.push(x.key); n++; } });
  save(); flash(n ? `Added ${n} to your queue, in order` : 'Everything here is already queued or seen');
}
function plShareSheet(p) {
  cur = curP = null; hist = []; show();
  const url = new URL('./', location.href).href + '#pl/' + p.id;
  panel.innerHTML = sbar() + `<h2 class="ph">Share</h2><p class="meta">${esc(p.t)}</p>` + (ME ? `<div class="seg plvis">${[['private', 'Private'], ['link', 'With a link'], ['public', 'Public']].map(([v, l]) => `<button data-plvis="${v}" aria-pressed="${p.vis === v}">${l}</button>`).join('')}</div><p class="meta" id="plvm">${{ private: 'Only you can see it.', link: 'Anyone you send the link to can view and save it. It won\'t show up in search.', public: 'Anyone can find it in search, even if the rest of your profile is private.' }[p.vis]}</p>${p.vis !== 'private' ? `<div class="btns" style="margin-top:14px"><button class="b pri" data-plsend="${esc(url)}">Send the link</button></div>` : ''}` : `<p class="pline" style="margin:14px 0">Sign in to share playlists. Your account keeps them in sync too.</p><a class="b pri" href="#you/account" data-close>Sign in</a>`);
}

/* ---------- Staff picks: hand-made playlists, matched to TMDB by title and year on first view ---------- */
const STAFF = [
  ['story', 'sp-starwars', 'Star Wars in story order', 'The whole saga in the order it happens, prequels to sequels, with the two spin-offs slotted in.', [['The Phantom Menace', 1999], ['Attack of the Clones', 2002], ['Revenge of the Sith', 2005], ['Solo: A Star Wars Story', 2018], ['Rogue One: A Star Wars Story', 2016], ['Star Wars', 1977], ['The Empire Strikes Back', 1980], ['Return of the Jedi', 1983], ['The Force Awakens', 2015], ['The Last Jedi', 2017], ['The Rise of Skywalker', 2019]]],
  ['story', 'sp-infinity', 'Marvel\'s Infinity Saga in story order', 'From 1940s Brooklyn to Endgame: all 23 films in timeline order.', [['Captain America: The First Avenger', 2011], ['Captain Marvel', 2019], ['Iron Man', 2008], ['Iron Man 2', 2010], ['The Incredible Hulk', 2008], ['Thor', 2011], ['The Avengers', 2012], ['Thor: The Dark World', 2013], ['Iron Man 3', 2013], ['Captain America: The Winter Soldier', 2014], ['Guardians of the Galaxy', 2014], ['Guardians of the Galaxy Vol. 2', 2017], ['Avengers: Age of Ultron', 2015], ['Ant-Man', 2015], ['Captain America: Civil War', 2016], ['Black Widow', 2021], ['Black Panther', 2018], ['Spider-Man: Homecoming', 2017], ['Doctor Strange', 2016], ['Thor: Ragnarok', 2017], ['Ant-Man and the Wasp', 2018], ['Avengers: Infinity War', 2018], ['Avengers: Endgame', 2019]]],
  ['story', 'sp-middleearth', 'Middle-earth in story order', 'Bilbo\'s adventure first, then the Fellowship. Six films, one long journey.', [['The Hobbit: An Unexpected Journey', 2012], ['The Hobbit: The Desolation of Smaug', 2013], ['The Hobbit: The Battle of the Five Armies', 2014], ['The Lord of the Rings: The Fellowship of the Ring', 2001], ['The Lord of the Rings: The Two Towers', 2002], ['The Lord of the Rings: The Return of the King', 2003]]],
  ['story', 'sp-wizarding', 'The Wizarding World in story order', 'Newt Scamander\'s 1920s first, then all eight years at Hogwarts.', [['Fantastic Beasts and Where to Find Them', 2016], ['Fantastic Beasts: The Crimes of Grindelwald', 2018], ['Fantastic Beasts: The Secrets of Dumbledore', 2022], ['Harry Potter and the Philosopher\'s Stone', 2001], ['Harry Potter and the Chamber of Secrets', 2002], ['Harry Potter and the Prisoner of Azkaban', 2004], ['Harry Potter and the Goblet of Fire', 2005], ['Harry Potter and the Order of the Phoenix', 2007], ['Harry Potter and the Half-Blood Prince', 2009], ['Harry Potter and the Deathly Hallows: Part 1', 2010], ['Harry Potter and the Deathly Hallows: Part 2', 2011]]],
  ['story', 'sp-alien', 'Alien in story order', 'From the Engineers to Resurrection, with Romulus where it belongs: between Alien and Aliens.', [['Prometheus', 2012], ['Alien: Covenant', 2017], ['Alien', 1979], ['Alien: Romulus', 2024], ['Aliens', 1986], ['Alien 3', 1992], ['Alien Resurrection', 1997]]],
  ['story', 'sp-madmax', 'Mad Max in story order', 'The Wasteland from the beginning, with Furiosa leading straight into Fury Road.', [['Mad Max', 1979], ['Mad Max 2', 1981], ['Mad Max Beyond Thunderdome', 1985], ['Furiosa: A Mad Max Saga', 2024], ['Mad Max: Fury Road', 2015]]],
  ['story', 'sp-apes', 'Planet of the Apes: the new saga', 'Caesar\'s rise and what came after. Four films, one story.', [['Rise of the Planet of the Apes', 2011], ['Dawn of the Planet of the Apes', 2014], ['War for the Planet of the Apes', 2017], ['Kingdom of the Planet of the Apes', 2024]]],
  ['runs', 'sp-mi', 'Mission: Impossible, all eight', 'Ethan Hunt, three decades of stunts, in order.', [['Mission: Impossible', 1996], ['Mission: Impossible II', 2000], ['Mission: Impossible III', 2006], ['Mission: Impossible - Ghost Protocol', 2011], ['Mission: Impossible - Rogue Nation', 2015], ['Mission: Impossible - Fallout', 2018], ['Mission: Impossible - Dead Reckoning Part One', 2023], ['Mission: Impossible - The Final Reckoning', 2025]]],
  ['runs', 'sp-craig', 'Bond: the Daniel Craig years', 'Five films that tell one complete story.', [['Casino Royale', 2006], ['Quantum of Solace', 2008], ['Skyfall', 2012], ['Spectre', 2015], ['No Time to Die', 2021]]],
  ['runs', 'sp-darkknight', 'The Dark Knight trilogy', 'Nolan\'s Batman, beginning to end.', [['Batman Begins', 2005], ['The Dark Knight', 2008], ['The Dark Knight Rises', 2012]]],
  ['runs', 'sp-bttf', 'Back to the Future', 'All three. Great Scott.', [['Back to the Future', 1985], ['Back to the Future Part II', 1989], ['Back to the Future Part III', 1990]]],
  ['runs', 'sp-toystory', 'Toy Story 1 to 4', 'Woody, Buzz and the gang, from the first film to the last.', [['Toy Story', 1995], ['Toy Story 2', 1999], ['Toy Story 3', 2010], ['Toy Story 4', 2019]]],
  ['runs', 'sp-before', 'The Before trilogy', 'Jesse and Céline, nine years apart each time.', [['Before Sunrise', 1995], ['Before Sunset', 2004], ['Before Midnight', 2013]]],
  ['runs', 'sp-cornetto', 'The Cornetto trilogy', 'Edgar Wright, Simon Pegg and Nick Frost: zombies, cults and a pub crawl.', [['Shaun of the Dead', 2004], ['Hot Fuzz', 2007], ['The World\'s End', 2013]]],
  ['packs', 'sp-nolan', 'Christopher Nolan, in order', 'Watch a director grow, from a tiny debut to Oppenheimer.', [['Following', 1998], ['Memento', 2000], ['Insomnia', 2002], ['Batman Begins', 2005], ['The Prestige', 2006], ['The Dark Knight', 2008], ['Inception', 2010], ['The Dark Knight Rises', 2012], ['Interstellar', 2014], ['Dunkirk', 2017], ['Tenet', 2020], ['Oppenheimer', 2023]]],
  ['packs', 'sp-ghibli', 'Studio Ghibli starter pack', 'Gentlest first, wildest last. Ten films to fall in love with.', [['My Neighbor Totoro', 1988], ['Kiki\'s Delivery Service', 1989], ['Spirited Away', 2001], ['Howl\'s Moving Castle', 2004], ['Castle in the Sky', 1986], ['Porco Rosso', 1992], ['Nausicaä of the Valley of the Wind', 1984], ['Princess Mononoke', 1997], ['Ponyo', 2008], ['The Boy and the Heron', 2023]]],
  ['packs', 'sp-mind', 'Mind-benders to watch twice', 'Films that change the second time round.', [['Memento', 2000], ['Primer', 2004], ['Coherence', 2013], ['Arrival', 2016], ['Predestination', 2014], ['Inception', 2010], ['Shutter Island', 2010], ['Donnie Darko', 2001], ['Triangle', 2009], ['Enemy', 2013], ['The Prestige', 2006], ['Everything Everywhere All at Once', 2022]]],
  ['packs', 'sp-comfort', 'Comfort films for a bad week', 'Warm, funny and kind. Pick one and put the kettle on.', [['Paddington 2', 2017], ['The Princess Bride', 1987], ['Chef', 2014], ['School of Rock', 2003], ['Hunt for the Wilderpeople', 2016], ['Little Miss Sunshine', 2006], ['The Grand Budapest Hotel', 2014], ['About Time', 2013], ['Amélie', 2001], ['Groundhog Day', 1993], ['Paddington', 2014]]],
  ['packs', 'sp-heists', 'Heists done right', 'Plans, crews, double-crosses and getaways, from 1955 to now.', [['Rififi', 1955], ['The Italian Job', 1969], ['Heat', 1995], ['Ocean\'s Eleven', 2001], ['Inside Man', 2006], ['The Town', 2010], ['Hell or High Water', 2016], ['Baby Driver', 2017], ['Logan Lucky', 2017], ['Widows', 2018]]],
  ['packs', 'sp-tv', 'Prestige TV starter pack', 'The series everyone says you have to see.', [['The Sopranos', 1999, 't'], ['The Wire', 2002, 't'], ['Breaking Bad', 2008, 't'], ['Mad Men', 2007, 't'], ['The Leftovers', 2014, 't'], ['Better Call Saul', 2015, 't'], ['Fleabag', 2016, 't'], ['Succession', 2018, 't'], ['Chernobyl', 2019, 't'], ['True Detective', 2014, 't']]]
];
const STAFF_GROUPS = [['story', 'In story order', 'Whole sagas, in the order they happen'], ['runs', 'Watch straight through', 'Trilogies and runs, start to finish'], ['packs', 'Starter packs and moods', 'Where to begin, and what fits the evening']];
const spOf = id => STAFF.find(s => s[1] === id);
async function spResolve(e) {
  const k = e[2] || 'm', key = 'spr:' + slug(e[0]) + '-' + e[1] + k, c = MAP[key];
  if (c && c.key) { if (!ITEMS[c.key]) ITEMS[c.key] = Object.assign({}, c); return ITEMS[c.key]; }
  const path = k === 't' ? '/search/tv' : '/search/movie', yk = k === 't' ? 'first_air_date_year' : 'primary_release_year';
  let r = await api(path, { query: e[0], [yk]: e[1] }), best = (r.results || []).slice().sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))[0];
  if (!best) { r = await api(path, { query: e[0] }); const o = (r.results || []).map(x => ({ x, d: Math.abs(+(x.release_date || x.first_air_date || '0').slice(0, 4) - e[1]) })).filter(o => o.d <= 1).sort((a, b) => a.d - b.d || (b.x.vote_count || 0) - (a.x.vote_count || 0))[0]; best = o && o.x; }
  if (!best) return null;
  const it = mk(best, k); MAP[key] = plSnap(it); saveMap(); return it;
}
async function spPlaylist(id) {
  const s = spOf(id); if (!s) return null;
  const its = (await Promise.all(s[4].map(e => spResolve(e).catch(() => null)))).filter(Boolean);
  return { id, t: s[2], d: s[3], it: its.map(plSnap), vis: 'public', n: 'SeenItAll', u: 0, staff: true };
}
const spCached = s => s[4].map(e => MAP['spr:' + slug(e[0]) + '-' + e[1] + (e[2] || 'm')]).filter(x => x && x.key);
function spCard(s) { const its = spCached(s); return `<a class="ltile plc" href="#pl/${s[1]}" data-sp="${s[1]}"><span class="lfan">${plCover(its) || `<i>${PLI}</i>`}</span><b>${esc(s[2])}</b><small>${s[4].length} ${s[4].every(e => e[2] === 't') ? 'series' : 'titles'}</small></a>`; }
/* Home, Playlists side */
function plHome() {
  let h = homeSwitch();
  if ((S.pl || []).length || (S.plSaved || []).length) h += plRowHTML().replace('<section class="sh" id="plrow">', '<section class="sh" id="plrow">');
  else h += `<section class="sh">${head('', 'Your playlists', 'Make your own watch orders, then keep or share them', '')}<div class="row ltiles" tabindex="0"><button class="ltile plc plnew" data-plnew><span class="lfan"><i>${I.plus}</i></span><b>New playlist</b><small>Start one now</small></button></div></section>`;
  STAFF_GROUPS.forEach(([g, t, sub]) => {
    const id = 'spg-' + g, list = STAFF.filter(s => s[0] === g);
    LOAD.set(id, el => list.forEach(async s => {
      if (spCached(s).length >= Math.min(3, s[4].length)) return;
      await Promise.all(s[4].slice(0, 3).map(e => spResolve(e).catch(() => null)));
      const c = el.querySelector(`[data-sp="${s[1]}"] .lfan`); if (c) { c.innerHTML = plCover(spCached(s)) || `<i>${PLI}</i>`; c.classList.add('pop'); }
    }));
    h += `<section class="sh" id="${id}" data-lazy>${head(id, t, sub, '')}<div class="row ltiles" tabindex="0">${list.map(spCard).join('')}</div></section>`;
  });
  h += `<section class="sh" id="comrow" hidden>${head('comrow', 'From the community', 'Playlists other people have made public', '')}<div class="row ltiles" tabindex="0"></div></section><div style="height:30px"></div>`;
  view.innerHTML = h; arm(view); fitText(view); communityRow();
}
async function communityRow() {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/playlists?select=id,title,owner_name,items&visibility=eq.public&order=updated_at.desc&limit=24`, { headers: { apikey: SB_KEY } });
    if (!r.ok) return; const rows = await r.json(), sec = $('#comrow'); if (!sec || !rows.length) return;
    sec.querySelector('.row').innerHTML = rows.map(p => `<a class="ltile plc" href="#pl/${esc(p.id)}"><span class="lfan">${plCover(p.items || []) || `<i>${PLI}</i>`}</span><b>${esc(p.title)}</b><small>${p.owner_name ? '@' + esc(p.owner_name) + ' · ' : ''}${(p.items || []).length} titles</small></a>`).join('');
    sec.hidden = false; fitText(sec);
  } catch (e) {}
}
let HSW_FROM = null, HSLIDE = 0;
const homeSwitch = () => `<div class="pad hswp"><div class="hsw" id="hsw" role="tablist" aria-label="Home" data-on="${HSW_FROM || S.homeTab || 'fy'}">${[['fy', 'For you'], ['pl', 'Playlists']].map(([v, l]) => `<button role="tab" data-htab="${v}" aria-selected="${(S.homeTab || 'fy') === v}">${l}</button>`).join('')}</div></div>`;
/* the switch's thumb slides across, and the whole page slides with it: out one side, in from the other */
async function switchHome(v) {
  const from = S.homeTab || 'fy'; if (from === v || HSLIDE) return; HSLIDE = 1;
  const dir = v === 'pl' ? 1 : -1, e = 'cubic-bezier(.5,0,.2,1)'; /* gentle start, soft landing: a real slide rather than a snap */
  const sw = $('#hsw'); if (sw) sw.dataset.on = v;
  window.scrollTo(0, 0);
  const old = document.createElement('div'); old.className = 'hslide'; old.innerHTML = view.innerHTML; old.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  const sw0 = old.querySelector('.hswp'); if (sw0) sw0.style.visibility = 'hidden';
  S.homeTab = v; saveQuiet(); HSW_FROM = from;
  await route(true);
  const nsw = $('#hsw'); HSW_FROM = null; if (nsw) { void nsw.offsetWidth; nsw.dataset.on = v; }
  document.body.appendChild(old);
  const top = view.getBoundingClientRect().top;
  old.style.top = top + 'px';
  const panes = [...view.children].filter(n => !n.classList.contains('hswp'));
  panes.forEach(n => { n.style.transition = 'none'; n.style.transform = `translateX(${dir * 100}%)`; });
  old.style.transform = 'translateX(0)';
  void view.offsetWidth; void old.offsetWidth; /* commit the start positions, then let both glide */
  panes.forEach(n => { n.style.transition = `transform .55s ${e}`; n.style.transform = ''; });
  old.style.transition = `transform .55s ${e}, opacity .55s ease`; old.style.transform = `translateX(${-dir * 100}%)`; old.style.opacity = '.4';
  setTimeout(() => { old.remove(); panes.forEach(n => { n.style.transition = ''; n.style.transform = ''; }); HSLIDE = 0; }, 600);
}

/* ---------- Account and sync (Supabase) ----------
   The app works fully signed out. Signing in keeps a private copy of your lists and settings in your account,
   so every device you sign in on stays the same. Sync is a three-way merge against the last synced copy:
   whatever changed on this device and whatever changed elsewhere are both kept, and removals carry over too. */
const SB_URL = 'https://bsegnkffvbwfjeqgyxqi.supabase.co', SB_KEY = 'sb_publishable_N5vk7c_78aDjWGIG8WjjxA_NGzSc07i';
const BKEY = 'seenitall.base';
let SB = null, sbP = null, ME = null, PROF = null, SYNC = { busy: false, at: 0, err: '', again: false }, GOOGLE = null;
const sbStored = () => { try { return Object.keys(localStorage).some(k => /^sb-.*-auth-token/.test(k)); } catch (e) { return false; } };
function sbLoad() {
  return sbP || (sbP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'sb.js?v=' + VER;
    s.onload = () => {
      SB = window.supabase.createClient(SB_URL, SB_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
      SB.auth.onAuthStateChange((ev, session) => setTimeout(() => onAuth(session, ev), 0));
      res(SB);
    };
    s.onerror = () => { sbP = null; rej(new Error('Couldn\'t reach the account service. Check your connection.')); };
    document.head.appendChild(s);
  }));
}
/* lists keep their order; everything else is compared as a whole value */
const SYNC_LISTS = ['seen', 'loved', 'watch', 'nope', 'queue', 'fav10'];
const SYNC_FIELDS = ['home', 'homeV', 'lay', 'gpref', 'kpref', 'moods', 'eras', 'len', 'subs', 'svc', 'svcMode', 'region', 'theme', 'acc', 'hide', 'kind', 'nopeWhy', 'tune', 'auto', 'autoSeen', 'onboarded', 'deckHint', 'token'];
function syncPack(src) {
  const o = { v: 1 }; SYNC_LISTS.forEach(k => { o[k] = (src[k] || []).slice(); }); SYNC_FIELDS.forEach(k => { if (src[k] !== undefined) o[k] = src[k]; });
  o.fav = (src.fav || []).slice(); o.items = Object.assign({}, src.items); o.sig = Object.assign({}, src.sig); o.pl = src.pl || []; o.plSaved = src.plSaved || [];
  return JSON.parse(JSON.stringify(o));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function mergeList(base, loc, rem) {
  base = base || []; loc = loc || []; rem = rem || [];
  if (same(rem, base)) return loc.slice(); if (same(loc, base)) return rem.slice();
  const b = new Set(base), l = new Set(loc), r = new Set(rem);
  const gone = new Set([...base.filter(k => !l.has(k)), ...base.filter(k => !r.has(k))]);
  const out = rem.filter(k => !gone.has(k));
  loc.forEach(k => { if (!gone.has(k) && !out.includes(k)) out.push(k); });
  void b; return out;
}
function syncMerge(base, loc, rem) {
  base = base || {}; const out = { v: 1 };
  SYNC_LISTS.forEach(k => { out[k] = mergeList(base[k], loc[k], rem[k]); });
  const first = !base.v; base = base.v ? base : {};
  SYNC_FIELDS.forEach(k => { let v = first ? (rem[k] !== undefined ? rem[k] : loc[k]) : (!same(loc[k], base[k]) ? loc[k] : rem[k] !== undefined ? rem[k] : loc[k]); if (k === 'token') v = v || loc.token || rem.token || ''; if (v !== undefined) out[k] = v; });
  const fb = (base.fav || []).map(f => f.id), fl = (loc.fav || []).map(f => f.id), fr = (rem.fav || []).map(f => f.id), fids = mergeList(fb, fl, fr), fby = {};
  [...(rem.fav || []), ...(loc.fav || [])].forEach(f => { fby[f.id] = f; }); out.fav = fids.map(id => fby[id]).filter(Boolean);
  const byId = (b, l, r) => { const ids = mergeList((b || []).map(x => x.id), (l || []).map(x => x.id), (r || []).map(x => x.id)), L = {}, R = {}; (l || []).forEach(x => { L[x.id] = x; }); (r || []).forEach(x => { R[x.id] = x; }); return ids.map(id => !L[id] ? R[id] : !R[id] ? L[id] : ((L[id].u || 0) >= (R[id].u || 0) ? L[id] : R[id])).filter(Boolean); };
  out.pl = byId(base.pl, loc.pl, rem.pl); out.plSaved = byId(base.plSaved, loc.plSaved, rem.plSaved);
  out.items = Object.assign({}, rem.items, loc.items);
  const sg = Object.assign({}, rem.sig); Object.entries(loc.sig || {}).forEach(([k, v]) => { if (!sg[k] || v[1] >= sg[k][1]) sg[k] = v; }); out.sig = sg;
  /* tidy: loved implies seen; a watchlist title you've since seen leaves the watchlist; snapshots only for listed titles */
  out.loved.forEach(k => { if (!out.seen.includes(k)) out.seen.push(k); });
  out.watch = out.watch.filter(k => !out.seen.includes(k) && !out.nope.includes(k));
  out.queue = out.queue.filter(k => out.watch.includes(k)); out.fav10 = out.fav10.filter(k => out.loved.includes(k)).slice(0, 10);
  const keep = new Set([...out.seen, ...out.watch, ...out.nope]); Object.keys(out.items).forEach(k => { if (!keep.has(k)) delete out.items[k]; });
  return out;
}
const getBase = () => { try { return JSON.parse(localStorage.getItem(BKEY)) || null; } catch (e) { return null; } };
const setBase = b => { try { if (b) localStorage.setItem(BKEY, JSON.stringify(b)); else localStorage.removeItem(BKEY); } catch (e) {} };
async function syncNow(quiet) {
  if (!SB || !ME) return; if (SYNC.busy) { SYNC.again = true; return; }
  SYNC.busy = true; SYNC.err = ''; paintSync();
  try {
    const { data: row, error } = await SB.from('user_data').select('data,updated_at').eq('user_id', ME.id).maybeSingle();
    if (error) throw error;
    const loc = syncPack(S), rem = row && row.data && row.data.v ? row.data : null, base = getBase();
    const merged = rem ? syncMerge(base, loc, rem) : loc;
    const before = JSON.stringify(syncPack(S));
    SYNC_LISTS.concat(SYNC_FIELDS, ['fav', 'items', 'sig', 'pl', 'plSaved']).forEach(k => { if (merged[k] !== undefined) S[k] = merged[k]; });
    Object.values(S.items).forEach(it => { if (it && it.key && !ITEMS[it.key]) ITEMS[it.key] = Object.assign({}, it); });
    saveQuiet(); ver++;
    if (!rem || !same(rem, merged)) { const { error: e2 } = await SB.from('user_data').upsert({ user_id: ME.id, data: merged, updated_at: new Date().toISOString() }); if (e2) throw e2; }
    setBase(merged); SYNC.at = Date.now(); publishAll();
    if (JSON.stringify(syncPack(S)) !== before) { applyLook(); syncTop(); S.top = null; if (last === 'picks' && DK) { /* keep the deck you're swiping; titles now seen or hidden drop out as you go */ } else { DK = null; if (!quiet || last !== 'picks') route(true); } }
  } catch (e) { SYNC.err = /42501|permission/i.test((e && (e.code || e.message)) || '') ? 'The database isn\'t letting the app in yet. Run the grant lines in Supabase.' : (e && e.message) || 'Sync failed'; }
  finally { SYNC.busy = false; paintSync(); if (SYNC.again) { SYNC.again = false; syncNow(true); } }
}
const syncSoon = debounce(() => syncNow(true), 4000);
onSaved = () => { if (ME) syncSoon(); };
function paintSync() { const el = $('#syncst'); if (el) el.textContent = syncLabel(); }
function syncLabel() {
  if (SYNC.busy) return 'Syncing';
  if (SYNC.err) return SYNC.err;
  if (!SYNC.at) return 'Not synced yet';
  const s = Math.round((Date.now() - SYNC.at) / 1000);
  return 'Synced ' + (s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago');
}
async function onAuth(session, ev) {
  const was = ME && ME.id;
  ME = session && session.user ? { id: session.user.id, email: session.user.email } : null;
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
  if (!ME) { PROF = null; if (was) route(true); return; }
  if (was === ME.id && ev !== 'SIGNED_IN') return;
  try { const { data } = await SB.from('profiles').select('*').eq('id', ME.id).maybeSingle(); PROF = data || null; } catch (e) { PROF = null; }
  if (!was) { if (!getBase()) flash('Signed in. Bringing your lists together'); await syncNow(false); }
  if (last === 'you' || last === 'setup') route(true);
}
async function sendLink(email) {
  const m = $('#acmsg'); const say = t => { if (m) m.textContent = t; };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('That doesn\'t look like an email address.');
  say('Sending');
  try {
    await sbLoad();
    const { error } = await SB.auth.signInWithOtp({ email, options: { emailRedirectTo: new URL('./', location.href).href } });
    if (error) throw error;
    say('Check your email and tap the link on this phone. You can close this page meanwhile.');
  } catch (e) { say(/rate/i.test(e.message || '') ? 'Too many sign-in emails just now. Try again in a little while.' : (e.message || 'Couldn\'t send the email.')); }
}
async function googleIn() {
  try { await sbLoad(); const { error } = await SB.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('./', location.href).href } }); if (error) throw error; }
  catch (e) { const m = $('#acmsg'); if (m) m.textContent = e.message || 'Google sign-in isn\'t available yet.'; }
}
async function googleReady() {
  if (GOOGLE !== null) return GOOGLE;
  try { const r = await fetch(SB_URL + '/auth/v1/settings', { headers: { apikey: SB_KEY } }); GOOGLE = !!((await r.json()).external || {}).google; } catch (e) { GOOGLE = false; }
  return GOOGLE;
}
async function saveUsername(u, dn) {
  const m = $('#unmsg'); const say = t => { if (m) m.textContent = t; };
  u = (u || '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return say('3 to 20 characters: lowercase letters, numbers and underscores.');
  say('Saving');
  const row = { id: ME.id, username: u, display_name: (dn || '').trim().slice(0, 40) || null };
  const { data, error } = PROF ? await SB.from('profiles').update(row).eq('id', ME.id).select().maybeSingle() : await SB.from('profiles').insert(row).select().maybeSingle();
  if (error) return say(error.code === '23505' ? 'That username is taken. Try another.' : /42501|permission/.test(error.code + error.message) ? 'The database isn\'t letting the app in yet. Run the grant lines in Supabase.' : error.message);
  PROF = data; refreshYou();
}
async function setVisibility(v) {
  if (!PROF) return;
  const { data, error } = await SB.from('profiles').update({ visibility: v }).eq('id', ME.id).select().maybeSingle();
  if (error) { flash('Couldn\'t change that just now'); return; }
  PROF = data; refreshYou();
}
async function signOut() {
  await syncNow(true);
  try { await SB.auth.signOut(); } catch (e) {}
  ME = null; PROF = null; setBase(null); SYNC = { busy: false, at: 0, err: '', again: false };
  flash('Signed out. Everything stays on this phone too'); refreshYou();
}
const signInForm = () => `<form class="acf" data-acform><div class="search"><label for="acem">${I.search.replace('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>')}<input id="acem" type="email" inputmode="email" autocomplete="email" placeholder="Your email address"></label></div><button class="b pri" type="submit">Email me a sign-in link</button></form><div id="acg"></div><p class="meta" id="acmsg"></p>`;
function accountPage() {
  if (!ME) {
    view.innerHTML = yhead('Account', 'Keep your lists in sync on every device') + `<div class="pad"><div class="pcard acard"><p class="pline">Sign in and everything you've saved here, your lists, top 10, queue and taste, follows you to any phone or computer. Your account starts private.</p>${signInForm()}</div></div>`;
    googleReady().then(g => { const el = $('#acg'); if (el && g) el.innerHTML = `<button class="b gbtn" data-google>Continue with Google</button>`; });
    return;
  }
  const vis = PROF ? PROF.visibility : 'private';
  view.innerHTML = yhead('Account', esc(ME.email || '')) + `<div class="pad">
    <div class="pcard acard">${PROF && PROF.username ? `<span class="eyb">Signed in</span><p class="pline uname">@${esc(PROF.username)}</p>${PROF.display_name ? `<p class="meta">${esc(PROF.display_name)}</p>` : ''}` : `<span class="eyb">One last thing</span><p class="pline">Choose a username. It's how friends will find you once sharing arrives.</p>`}
      <form class="acf" data-unform><div class="search"><label for="unq">@<input id="unq" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="username" value="${esc(PROF && PROF.username || '')}"></label></div><div class="search"><label for="dnq"><input id="dnq" autocomplete="name" placeholder="Display name (optional)" value="${esc(PROF && PROF.display_name || '')}"></label></div><button class="b${PROF ? '' : ' pri'}" type="submit">${PROF ? 'Save changes' : 'Save username'}</button></form><p class="meta" id="unmsg"></p></div>
  </div>` +
    ysec('Sync', '', `<p class="meta" id="syncst">${esc(syncLabel())}</p><div class="btns" style="margin-top:10px"><button class="b" data-syncnow>Sync now</button></div>`) +
    ysec('Privacy', vis === 'public' ? 'Anyone can find your profile' : 'Only you can see your profile', `<div class="seg">${[['private', 'Private'], ['public', 'Public']].map(([v, l]) => `<button data-vis="${v}" aria-pressed="${vis === v}" ${PROF ? '' : 'disabled'}>${l}</button>`).join('')}</div><p class="meta" style="margin-top:10px">Sharing chosen lists on their own arrives with playlists.</p>`) +
    ysec('', '', `<div class="btns"><button class="b" data-signout>Sign out</button></div>`) + '<div style="height:30px"></div>';
}

/* ---------- You: lists, taste, streaming, people, layout, look, data ---------- */
const REGIONS = [['GB', 'United Kingdom'], ['IE', 'Ireland'], ['US', 'United States'], ['CA', 'Canada'], ['AU', 'Australia'], ['NZ', 'New Zealand'], ['FR', 'France'], ['DE', 'Germany'], ['ES', 'Spain'], ['IT', 'Italy'], ['NL', 'Netherlands'], ['JP', 'Japan'], ['KR', 'South Korea'], ['IN', 'India']];
const regionSel = id => `<select id="${id}" aria-label="Region">${REGIONS.map(r => `<option value="${r[0]}"${S.region === r[0] ? ' selected' : ''}>${r[1]}</option>`).join('')}</select>`;
function allGenres() { const m = new Map(); [...GENRES.m, ...GENRES.t].forEach(g => { if (![10763, 10767, 10766].includes(g.id) && ![...m.values()].includes(g.name)) m.set(g.id, g.name); }); return [...m].map(([id, n]) => ({ id, n })).sort((a, b) => a.n.localeCompare(b.n)); }
let PROV = {};
async function providers() {
  if (PROV[S.region]) return PROV[S.region];
  const [a, b] = await Promise.all([api('/watch/providers/movie', { watch_region: S.region }), api('/watch/providers/tv', { watch_region: S.region }).catch(() => ({ results: [] }))]);
  const m = new Map();
  [...(a.results || []), ...(b.results || [])].forEach(p => { const pr = (p.display_priorities && p.display_priorities[S.region] != null) ? p.display_priorities[S.region] : (p.display_priority != null ? p.display_priority : 99); const o = m.get(p.provider_id); if (!o || pr < o.pr) m.set(p.provider_id, { id: p.provider_id, n: p.provider_name, l: p.logo_path, pr }); });
  return (PROV[S.region] = [...m.values()].sort((x, y) => x.pr - y.pr).slice(0, 20));
}
const svcChips = list => `<button class="svi${!hasSvc() ? ' on' : ''}" data-svc="any"><span class="svl">${I.grid}</span><i class="tbd">${!hasSvc() ? I.check : ''}</i>Anything</button>` + list.map(p => `<button class="svi${S.svc.includes(p.id) ? ' on' : ''}" data-svc="${p.id}" style="animation-delay:${Math.min(12, list.indexOf(p)) * 25}ms"><span class="svl">${p.l ? `<img src="${IMG}w92${esc(p.l)}" alt="" loading="lazy">` : ''}</span><i class="tbd">${S.svc.includes(p.id) ? I.check : ''}</i>${esc(p.n)}</button>`).join('');
function fillSvc() { const el = $('#svcl'); if (!el) return; providers().then(l => { const g = $('#svcl'); if (g) { g.innerHTML = svcChips(l); g.classList.toggle('some', !!hasSvc()); } }).catch(e => { el.innerHTML = errBox(e); }); }
/* You: a calm hub (profile card + a few big rows), each opening its own uncluttered page */
let YSUB = '';
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function profileLine() {
  const items = [...new Set([...S.loved, ...S.seen])].map(k => S.items[k]).filter(Boolean);
  if (items.length < 3) return 'Mark a few things as seen or loved and a picture of your taste will build up here.';
  const g = {}, d = {}, w = it => S.loved.includes(it.key) ? 2 : 1;
  items.forEach(it => { (it.g || []).forEach(x => { if (GNAME[x]) g[x] = (g[x] || 0) + w(it); }); const y = +it.y; if (y) { const k = Math.floor(y / 10) * 10; d[k] = (d[k] || 0) + w(it); } });
  const top = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => GNAME[e[0]].toLowerCase().replace(' & ', ' and '));
  const td = Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0] + 's');
  const tv = items.filter(it => it.k === 't').length / items.length;
  return `You go for ${tv > .6 ? 'series' : tv < .25 ? 'films' : 'films and series'} in ${andList(top)}${td.length ? `, mostly from the ${andList(td)}` : ''}.`;
}
const YPAGES = [['account', 'Account and sync', '<svg class="i" viewBox="0 0 24 24"><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 8.98z"/><path d="M12 11v6M9.5 13.5L12 11l2.5 2.5"/></svg>'], ['taste', 'Taste', I.heart], ['stream', 'Where you watch', I.play], ['people', 'People', I.star], ['display', 'Display and data', I.edit], ['data', 'Move or reset', I.down]];
function ySummary(id) {
  if (id === 'account') return ME ? (PROF && PROF.username ? '@' + PROF.username : 'Choose a username') + ' · ' + syncLabel() : 'Sign in to sync across devices';
  if (id === 'lists') return `${S.watch.length} to watch · ${S.seen.length} seen · ${S.nope.length} hidden`;
  if (id === 'taste') { const l = Object.keys(S.gpref).filter(g => S.gpref[g] > 0).map(g => GNAME[g]).filter(Boolean); const m = S.moods.map(x => (MOODS.find(y => y[0] === x) || [0, x])[1]); return [...l, ...m].slice(0, 4).join(' · ') || 'Genres, moods, eras'; }
  if (id === 'stream') { if (!hasSvc()) return 'Anything · ' + (REGIONS.find(r => r[0] === S.region) || [0, S.region])[1]; const p = PROV[S.region] || []; return S.svc.map(id => (p.find(x => x.id === id) || {}).n).filter(Boolean).join(' · ') || S.svc.length + ' services'; }
  if (id === 'people') return S.fav.map(f => f.n).slice(0, 3).join(' · ') || 'Directors and actors you love';
  if (id === 'display') return [{ auto: 'Matches your phone', light: 'Light', dark: 'Dark' }[S.theme || 'auto'], S.lowres ? 'Data saver on' : 'Full quality'].join(' · ');
  return 'Move your lists, change token, start over';
}
const ypage = (title, sub, body) => `<div class="pad ypage"><a class="yback" href="#you">${I.l}You</a><h1 class="ttl">${title}</h1>${sub ? `<p class="meta ysub">${sub}</p>` : ''}${body}</div>`;
const yhead = (title, sub) => `<div class="pad ypage"><a class="yback" href="#you">${I.l}You</a><h1 class="ttl">${title}</h1>${sub ? `<p class="meta ysub">${sub}</p>` : ''}</div>`;
const ysec = (title, sub, body) => `<section class="sh ysh">${head('', title, sub, '')}<div class="pad">${body}</div></section>`;
const ycard = (title, sub, body) => `<section class="ycard">${title ? `<h3>${title}</h3>` : ''}${sub ? `<p class="meta">${sub}</p>` : ''}${body}</section>`;
const LACT = { watch: 'Remove', seen: 'Remove', loved: 'Unlove', nope: 'Bring back' };
function lrow(it, tab) {
  return `<div class="lrow" data-lkey="${esc(it.key)}" data-ltab="${tab}"><button class="lmain" data-open="${esc(it.key)}"><span class="lthumb">${it.p ? `<img src="${IMG}${Q().thumb}${esc(it.p)}" alt="" loading="lazy">` : ''}</span><span class="ltx"><b>${esc(it.t)}</b><small>${esc(it.y || '')}${it.k === 't' ? ' · Series' : ''}</small></span></button><button class="lact" data-lact="${tab}" data-id="${esc(it.key)}">${LACT[tab]}</button></div>`;
}
function you(sub) {
  if (sub !== undefined) YSUB = sub || '';
  const p = YSUB;
  if (!p) {
    view.innerHTML = `<div class="pad yhub"><h1 class="ttl">You</h1>
    <div class="pcard">${tilesHTMLs(tasteTiles(), true) || `<p class="pline">${esc(profileLine())}</p>`}<div class="pstats"><span><b>${S.seen.length}</b>seen</span><span><b>${S.loved.length}</b>loved</span><span><b>${S.watch.length}</b>to watch</span><span id="achn" hidden><b></b>achievements</span></div></div>
    </div><section class="sh ylists"><div class="shh"><div><h2>Your lists</h2></div></div><div class="row ltiles" tabindex="0">${[['watch', 'Watchlist', '#watch'], ['loved', 'Loved', '#list/loved'], ['seen', 'Seen', '#list/seen'], ['nope', 'Hidden', '#list/nope']].map(([k, n, href]) => {
      const ks = S[k].slice(-3).reverse().filter(key => (S.items[key] || {}).p), pos = ['c', 'r', 'l'];
      const imgs = ks.map((key, i) => `<img class="f${pos[i]}" src="${IMG}${Q().thumb}${esc(S.items[key].p)}" alt="" loading="lazy">`).reverse().join('');
      return `<a class="ltile" href="${href}"><span class="lfan">${imgs || `<i>${k === 'nope' ? I.x : k === 'loved' ? I.heart : k === 'seen' ? I.check : I.bookmark}</i>`}</span><b>${n}</b><small>${S[k].length}</small></a>`;
    }).join('')}</div></section><div class="pad yhub2">
    <nav class="ymenu">${YPAGES.map(([id, t, ic]) => `<a class="yrow" href="#you/${id}"><span class="yic">${ic}</span><span class="ytx"><b>${t}</b><small>${esc(ySummary(id))}</small></span>${I.r}</a>`).join('')}</nav>
    <p class="foot">Everything here stays on this device. This product uses the TMDB API but is not endorsed or certified by TMDB. Data and images from <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a>; streaming info from JustWatch. Version ${VER}.</p></div>`;
    fillAchN();
    if (!PROV[S.region] && hasSvc()) providers().then(() => { if (last === 'you' && !YSUB) you(''); }).catch(() => {});
    return;
  }
  if (p === 'lists') { YSUB = ''; return you(''); }
  if (p === 'account') return accountPage();
  if (p === 'oldlists') {
    const tab = S.lib || 'watch', all = (S[tab] || []).slice().reverse().map(k => S.items[k]).filter(it => it && kindOk(it)), n = YSHOW || 40;
    view.innerHTML = ypage('Your lists', 'Swipe a title left, or tap the button, to take it off a list.', `
     <div class="seg" role="group" aria-label="Lists">${[['watch', 'To watch', S.watch.length], ['seen', 'Seen', S.seen.length], ['loved', 'Loved', S.loved.length], ['nope', 'Hidden', S.nope.length]].map(t => `<button data-lib="${t[0]}" aria-pressed="${tab === t[0]}">${t[1]} <small>${t[2]}</small></button>`).join('')}</div>
     <div class="llist">${all.length ? all.slice(0, n).map(it => lrow(it, tab)).join('') + (all.length > n ? `<button class="b" data-ymore style="margin:14px auto;display:flex">Show more</button>` : '') : `<div class="empty">${{ watch: 'Nothing saved yet. Swipe right in Picks to keep something here.', seen: 'Nothing marked as seen yet.', loved: 'Heart the things you love to shape your picks.', nope: 'Nothing hidden. Titles you mark Not interested land here.' }[tab]}</div>`}</div>
     ${ycard('Add things you\'ve seen', 'Tick what you\'ve watched and heart what you loved.', `<div class="search"><label for="qa">${I.search}<input id="qa" type="search" placeholder="Search any film or series" autocomplete="off"></label></div><div id="qal"></div>`)}`);
    const qa = $('#qa'); qa.addEventListener('input', debounce(() => qaList(qa.value), 300)); qaList('');
    listSwipe();
  } else if (p === 'taste') {
    const aff = {}; [...S.loved, ...S.seen].forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { aff[g] = (aff[g] || 0) + (S.loved.includes(k) ? 2 : 1); }); });
    const gs = allGenres().sort((a, b) => (aff[b.id] || 0) - (aff[a.id] || 0) || a.n.localeCompare(b.n));
    const gv = id => S.gpref[id] || 0;
    const pass = Object.entries(aversion()).filter(e => e[1] >= .3 && GNAME[e[0]]).sort((a, b) => b[1] - a[1]);
    const th = topThemes(1, 14), kp = Object.keys(S.kpref).filter(k => S.kpref[k]).map(Number), passK = topThemes(-1, 8);
    const thT = [...new Map([...th.map(t => [t.id, t]), ...kp.filter(id => KWN[id]).map(id => [id, { id, n: KWN[id] }])]).values()];
    const kv = id => S.kpref[id] || 0;
    view.innerHTML = yhead('Taste', 'Shapes Picks, your top 10 and Home') +
      `<div class="pad">${tilesHTMLs(tasteTiles()) || '<div class="pcard"><p class="pline">Love, watch and save a few more things and a picture of your taste builds up here.</p></div>'}<p class="meta tlearn" id="learnp">${learnBusy ? `Reading ${LEARN.done} of ${LEARN.all} titles` : `Learned from ${profile().n} titles, plus how you swipe`}</p></div>` +
      `<section class="sh ysh achs">${head('', 'Achievements', 'Sagas finished, awards ticked off, hours clocked', '')}<div id="achr"><div class="row achrow">${'<div class="ach sk2w"></div>'.repeat(3)}</div></div></section>` +
      `<section class="sh ysh">${head('', 'Fun facts', 'Oddly specific things about what you watch', '')}<div class="pad"><div class="facts" id="facts"><div class="ff sk2w"></div><div class="ff sk2w"></div><div class="ff sk2w"></div></div></div></section>` +
      (thT.length ? tileSection('tt-k', 'Themes you love', 'Tap for more of it, twice for never', thT.map(t => ({ id: 'k' + t.id, n: t.n.charAt(0).toUpperCase() + t.n.slice(1), img: () => kwDisc(t.id), a: `data-kp="${t.id}"`, c: kv(t.id) > 0 ? 'on' : kv(t.id) < 0 ? 'never' : '', bd: kv(t.id) > 0 ? I.heart : kv(t.id) < 0 ? I.x : '' })), 'ysh') : '') +
      tileSection('tt-g', 'Genres', 'Tap for more of it, twice for never', gs.map(g => ({ id: 'g' + g.id, n: g.n, img: () => genreDisc(g.id), a: `data-gp="${g.id}"`, c: gv(g.id) > 0 ? 'on' : gv(g.id) < 0 ? 'never' : '', bd: gv(g.id) > 0 ? I.heart : gv(g.id) < 0 ? I.x : '' })), 'ysh') +
      (pass.length || passK.length ? tileSection('tt-p', 'What you pass on', 'Learned from what you hide and skip', [...pass.map(([g, v]) => ({ id: 'g' + g, n: GNAME[g], img: () => genreDisc(+g), a: 'data-noop', c: 'pass', m: Math.min(1, v) })), ...passK.map(t => ({ id: 'k' + t.id, n: t.n.charAt(0).toUpperCase() + t.n.slice(1), img: () => kwDisc(t.id), a: 'data-noop', c: 'pass', m: Math.min(1, t.v / ((passK[0] || t).v || 1)) }))], 'ysh') : '') +
      tileSection('tt-m', 'Moods', 'What you usually feel like', MOODS.map(m => ({ id: 'm' + m[0], n: m[1], img: () => disc({ with_genres: m[2].join('|'), sort_by: 'vote_count.desc' }, 1, undefined, true), a: `data-mood="${m[0]}"`, c: S.moods.includes(m[0]) ? 'on' : '', bd: S.moods.includes(m[0]) ? I.check : '' })), 'ysh') +
      tileSection('tt-e', 'Eras', 'Decades you love', ERAS.map(y => ({ id: 'd' + y, n: 'The ' + y + 's', img: () => disc({ sort_by: 'vote_count.desc', 'primary_release_date.gte': y + '-01-01', 'primary_release_date.lte': (y + 9) + '-12-31' }, 1, undefined, true), a: `data-era="${y}"`, c: S.eras.includes(y) ? 'on' : '', bd: S.eras.includes(y) ? I.check : '' })), 'ysh') +
      ysec('Film length', '', `<div class="seg">${[['', 'Any'], ['s', 'Short'], ['m', 'Standard'], ['l', 'Long']].map(([v, l]) => `<button data-len="${v}" aria-pressed="${S.len === v}">${l}</button>`).join('')}</div>`) +
      ysec('Subtitles', '', `<div class="seg">${[['1', 'Fine by me'], ['0', 'English only']].map(([v, l]) => `<button data-subs="${v}" aria-pressed="${String(+S.subs) === v}">${l}</button>`).join('')}</div>`) + '<div style="height:30px"></div>';
    arm(view); fillAch(); fillFacts();
  } else if (p === 'stream') {
    view.innerHTML = yhead('Where you watch', 'Picks lean towards what you can watch tonight') +
      ysec('Region', '', regionSel('reg')) +
      ysec('Your services', 'Tap the ones you have', `<div class="svcg${hasSvc() ? ' some' : ''}" id="svcl"><span class="meta">Loading services</span></div>`) +
      (hasSvc() ? ysec('How strict', 'Only also filters Home rows', `<div class="seg">${[['prefer', 'Prefer these'], ['only', 'Only these']].map(([v, l]) => `<button data-svcmode="${v}" aria-pressed="${S.svcMode === v}">${l}</button>`).join('')}</div>`) +
        lazyShelf('On your services', 'Acclaimed and ready to stream tonight', () => disc(Object.assign({ sort_by: 'popularity.desc', 'vote_count.gte': 500, 'vote_average.gte': 7 }, svcP()), 1), '', 4) : '') + '<div style="height:30px"></div>';
    $('#reg').addEventListener('change', e => { S.region = e.target.value; prefChanged(); fillSvc(); });
    fillSvc(); arm(view);
  } else if (p === 'people') {
    view.innerHTML = yhead('People', 'Their work gets a boost and a row of its own') +
      `<div class="pad"><div class="search"><label for="pq">${I.search}<input id="pq" type="search" placeholder="Find a director or actor" autocomplete="off"></label></div></div><div id="pql"></div>` +
      pkRow('pk-fav', 'Your people', 'Tap the corner to flip to their work', ' ') +
      (S.loved.length ? pkRow('pk-dir', 'Behind what you love', 'Directors of the films you loved') + pkRow('pk-cast', 'Faces from what you love', 'Actors who keep turning up') : '') +
      pkRow('pk-pop', 'Popular right now', 'The names everyone is watching') +
      pkRow('pk-big', 'Celebrated directors', 'Behind the most-watched films ever') + '<div style="height:30px"></div>';
    const pq = $('#pq'); pq.addEventListener('input', debounce(() => pqList(pq.value), 300)); favl(); peopleRows();
  } else if (p === 'display') {
    const acc = S.acc || '#e5383b', custom = !ACCENTS.some(a => a[0] === acc);
    view.innerHTML = ypage('Display and data', '', `
     ${ycard('Theme', '', `<div class="seg">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button data-theme="${v}" aria-pressed="${(S.theme || 'auto') === v}">${l}</button>`).join('')}</div>`)}
     ${ycard('Accent colour', 'Or open the wheel for any colour you like', `<div class="sws">${ACCENTS.map(([c, n]) => `<button class="swc" data-accent="${c}" style="--c:${c}" aria-label="${n}" aria-pressed="${acc === c}"></button>`).join('')}<button class="swc wh" data-wheel aria-label="Colour wheel" aria-pressed="${custom}" ${custom ? `style="background:${acc}"` : ''}>${I.plus}</button></div>`)}
     ${ycard('Image quality', 'Data saver uses smaller posters everywhere. Slightly softer, much lighter on mobile data.', `<div class="seg">${[['0', 'Full quality'], ['1', 'Data saver']].map(([v, l]) => `<button data-lowres="${v}" aria-pressed="${String(+!!S.lowres) === v}">${l}</button>`).join('')}</div>`)}
     ${ycard('Open the app on', '', `<div class="seg">${[['picks', 'Picks'], ['home', 'Home']].map(([v, l]) => `<button data-start="${v}" aria-pressed="${(S.start === 'home' ? 'home' : 'picks') === v}">${l}</button>`).join('')}</div>`)}
     ${ycard('Home layout', 'On Home, hold a row title to drag it, tap the eye to fold it, or shuffle it for something new.', `<div class="btns"><button class="b" data-resethome>Reset Home to the default</button><button class="b" data-redo>Redo first-time setup</button></div><p class="meta" id="setmsg"></p>`)}`);
  } else if (p === 'data') {
    view.innerHTML = ypage('Move or reset', 'Your lists are stored only on this device.', `
     ${ycard('Bring lists in', 'Paste a code from the old prototype or from SeenItAll on another device. Lists are combined; nothing is removed.', `<textarea class="ta" id="imp" placeholder="Paste your code here"></textarea><div class="btns" style="margin-top:10px"><button class="b pri" data-imp>Import</button></div><p class="meta" id="impmsg"></p>`)}
     ${ycard('Take your lists to another device', 'Copy this, then paste it into You › Move or reset on the other device.', `<textarea class="ta" id="exp" readonly>${esc(exportCode())}</textarea><div class="btns" style="margin-top:10px"><button class="b" data-exp>Copy code</button></div><p class="meta" id="expmsg"></p>`)}
     ${ycard('Account', '', `<div class="btns"><button class="b" data-tok>Change TMDB token</button><button class="b" data-wipe>Clear all my data</button></div><p class="meta" id="setmsg"></p>`)}`);
  } else { YSUB = ''; return you(''); }
}
let YSHOW = 40;
function listAct(tab, key) {
  if (!ITEMS[key] && S.items[key]) ITEMS[key] = Object.assign({}, S.items[key]);
  if (S[tab] && S[tab].includes(key)) toggle(tab, key);
  if (tab === 'nope') { S.top = null; DK = null; }
}
function listSwipe() {
  view.querySelectorAll('.lrow').forEach(row => {
    let sx = 0, sy = 0, dx = 0, on = false, ax = null;
    row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; sx = e.clientX; sy = e.clientY; dx = 0; ax = null; on = true; row.style.transition = 'none'; });
    row.addEventListener('pointermove', e => { if (!on) return; dx = e.clientX - sx; const dy = e.clientY - sy; if (!ax && Math.hypot(dx, dy) > 8) ax = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (ax === 'x') { row.style.transform = `translateX(${Math.min(0, dx)}px)`; row.classList.toggle('arm', dx < -90); } });
    const end = () => { if (!on) return; on = false; row.style.transition = 'transform .25s, opacity .25s'; if (ax === 'x' && dx < -90) { row.style.transform = 'translateX(-110%)'; row.style.opacity = '0'; row.dataset.swiped = '1'; setTimeout(() => { listAct(row.dataset.ltab, row.dataset.lkey); refreshYou(); }, 220); } else { row.style.transform = ''; row.classList.remove('arm'); } };
    row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
    row.addEventListener('click', e => { if (row.dataset.swiped || (ax === 'x' && Math.abs(dx) > 8)) { e.stopPropagation(); e.preventDefault(); } }, true);
  });
}
function setTile(b, cls, bd) { b.classList.remove('on', 'never'); if (cls) b.classList.add(cls); const t = b.querySelector('.tbd'); if (t) t.innerHTML = bd; }
function syncTiles() {
  view.querySelectorAll('.tile[data-gp]').forEach(b => { const v = S.gpref[b.dataset.gp] || 0; setTile(b, v > 0 ? 'on' : v < 0 ? 'never' : '', v > 0 ? I.heart : v < 0 ? I.x : ''); });
  view.querySelectorAll('.tile[data-kp]').forEach(b => { const v = S.kpref[b.dataset.kp] || 0; setTile(b, v > 0 ? 'on' : v < 0 ? 'never' : '', v > 0 ? I.heart : v < 0 ? I.x : ''); });
  view.querySelectorAll('.tile[data-mood]').forEach(b => { const on = S.moods.includes(b.dataset.mood); setTile(b, on ? 'on' : '', on ? I.check : ''); });
  view.querySelectorAll('.tile[data-era]').forEach(b => { const on = S.eras.includes(+b.dataset.era); setTile(b, on ? 'on' : '', on ? I.check : ''); });
  view.querySelectorAll('.svi[data-svc]').forEach(b => { const on = b.dataset.svc === 'any' ? !hasSvc() : S.svc.includes(+b.dataset.svc); setTile(b, on ? 'on' : '', on ? I.check : ''); });
  const g = $('#svcl'); if (g) g.classList.toggle('some', !!hasSvc());
}
let wasSvc = false;
function tasteAct(ds) {
  wasSvc = !!hasSvc();
  if (ds.gp) { const g = +ds.gp, v = S.gpref[g] || 0, n = v === 0 ? 1 : v === 1 ? -1 : 0; if (n) S.gpref[g] = n; else delete S.gpref[g]; }
  else if (ds.kp) { const k = +ds.kp, v = S.kpref[k] || 0, n = v === 0 ? 1 : v === 1 ? -1 : 0; if (n) S.kpref[k] = n; else delete S.kpref[k]; }
  else if (ds.mood) S.moods = S.moods.includes(ds.mood) ? S.moods.filter(x => x !== ds.mood) : [...S.moods, ds.mood];
  else if (ds.era) { const d = +ds.era; S.eras = S.eras.includes(d) ? S.eras.filter(x => x !== d) : [...S.eras, d]; }
  else if (ds.len !== undefined) S.len = ds.len;
  else if (ds.subs !== undefined) S.subs = ds.subs === '1';
  else if (ds.svc) { if (ds.svc === 'any') S.svc = ['any']; else { const id = +ds.svc, s = S.svc.filter(x => x !== 'any'); S.svc = s.includes(id) ? s.filter(x => x !== id) : [...s, id]; if (!S.svc.length) S.svc = ['any']; } }
  else if (ds.svcmode) S.svcMode = ds.svcmode;
  else if (ds.theme) { S.theme = ds.theme; save(); applyLook(); return refreshYou(); }
  else if (ds.accent) { S.acc = ds.accent; save(); applyLook(); view.querySelectorAll('.swc').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.accent === S.acc))); const w = view.querySelector('.swc.wh'); if (w) w.style.background = ''; return; }
  prefChanged();
  /* tiles and service icons update where they are, so rows don't jump or replay their entrance */
  if (last === 'you' && (YSUB === 'taste' || YSUB === 'stream') && (ds.gp || ds.kp || ds.mood || ds.era || (ds.svc && hasSvc() === wasSvc))) return syncTiles();
  refreshYou();
}
function refreshYou() { if (last === 'welcome') return onboard(); const y = window.scrollY, sl = [...view.querySelectorAll('.row,.prow2')].map(r => r.scrollLeft); you(); view.querySelectorAll('.row,.prow2').forEach((r, i) => { r.scrollLeft = sl[i] || 0; }); window.scrollTo(0, y); }

/* ---------- first-run setup: only when this device has nothing saved yet ---------- */
const RANKABLE = ['trending', 'popular', 'cur:bucket', 'greats', 'cur:mind', 'cur:feel', 'cur:cult', 'cur:sleeper', 'cur:dread', 'cur:heist', 'cur:sad', 'cur:tv'];
const needsSetup = () => !S.onboarded && !S.seen.length && !S.loved.length && !S.watch.length && !S.fav.length;
let OB = null;
function onboard() {
  document.body.classList.add('onb');
  if (!OB) OB = { step: 0, rank: [] };
  const st = OB.step, nav = (next = 'Next') => `<div class="obnav">${st ? '<button class="b" data-ob="back">Back</button>' : '<span></span>'}<button class="b pri" data-ob="next">${next}</button></div>`;
  let body = '';
  if (st === 0) body = `<h1 class="ttl">What do you watch?</h1><p class="meta">Four quick questions so your first picks feel like yours. Skip anything you like.</p>
    <h2 class="bh">I mostly watch</h2><div class="seg">${[['', 'Both'], ['m', 'Films'], ['t', 'Series']].map(([k, l]) => `<button data-obkind="${k}" aria-pressed="${S.kind === k}">${l}</button>`).join('')}</div>
    <h2 class="bh">Moods I usually go for</h2><div class="chips wrap">${MOODS.map(m => `<button class="ch" data-mood="${m[0]}" aria-pressed="${S.moods.includes(m[0])}">${m[1]}</button>`).join('')}</div>
    <p class="meta" style="margin-top:26px">Already use SeenItAll somewhere else? <button class="lnk" data-ob="import">Bring your lists over instead</button></p>` + nav();
  else if (st === 1) body = `<h1 class="ttl">Tap what you've seen</h1><p class="meta">Tap once if you've seen it, twice if you loved it, three times to undo. The more you tap, the better your picks.</p><div class="grid obg" id="obg">${skel(12)}</div>` + nav();
  else if (st === 2) body = `<h1 class="ttl">Where do you watch?</h1><p class="meta">Picks will lean towards what you can stream tonight. You can change this any time in You.</p>
    <div class="fg" style="margin-top:12px"><span>Region</span>${regionSel('obreg')}</div><div class="svcg" id="svcl" style="margin-top:16px"><span class="meta">Loading services</span></div>` + nav();
  else body = `<h1 class="ttl">Rank your top 5</h1><p class="meta">Tap the five kinds of row you'd most like at the top of Home, in order. Tap again to remove.</p>
    <div class="rkl">${RANKABLE.map(id => { const d = rowDefs().find(x => x.id === id); if (!d) return ''; const n = OB.rank.indexOf(id) + 1; return `<button class="rk${n ? ' on' : ''}" data-obrank="${esc(id)}"><b>${n || ''}</b><span>${esc(d.t)}<small>${esc(d.sub)}</small></span></button>`; }).join('')}</div>` + nav('Finish');
  view.innerHTML = `<div class="pad ob"><div class="obtop"><div class="obdots">${[0, 1, 2, 3].map(i => `<span class="${i <= st ? 'on' : ''}"></span>`).join('')}</div><button class="lnk" data-ob="skip">Skip setup</button></div>${body}</div>`;
  window.scrollTo(0, 0);
  if (st === 1) obPosters();
  if (st === 2) { fillSvc(); $('#obreg').addEventListener('change', e => { S.region = e.target.value; save(); fillSvc(); }); }
}
const obCard = it => card(it).replace('data-open=', 'data-obt=');
async function obPosters() {
  try {
    const raw = await Promise.all([1, 2].map(p => disc({ sort_by: 'vote_count.desc' }, p, { sort_by: 'vote_count.desc' }, true)));
    const list = interleave(raw).filter(it => it && it.p && kindOk(it)).slice(0, 24);
    if ($('#obg')) $('#obg').innerHTML = list.map(obCard).join('');
  } catch (e) { if ($('#obg')) $('#obg').innerHTML = errBox(e); }
}
function obCycle(key, el) {
  const it = ITEMS[key]; if (!it) return;
  if (isLoved(it)) toggle('seen', key); else if (isSeen(it)) toggle('loved', key); else toggle('seen', key);
  el.outerHTML = obCard(it);
}
function obAct(a) {
  if (a === 'next') { if (OB.step >= 3) return obFinish(); OB.step++; return onboard(); }
  if (a === 'back') { OB.step = Math.max(0, OB.step - 1); return onboard(); }
  if (a === 'skip') return obFinish();
  if (a === 'import') { S.onboarded = true; save(); OB = null; document.body.classList.remove('onb'); location.hash = 'you/data'; }
}
function obFinish() {
  if (OB && OB.rank.length) { const pk = OB.rank.filter(id => !TOP3.includes(id)), rest = defOrder().filter(id => !TOP3.includes(id) && !pk.includes(id)); S.home = Object.assign({}, S.home, { order: [...TOP3, ...pk, ...rest].slice(0, Math.max(13, TOP3.length + pk.length)) }); }
  S.onboarded = true; S.top = null; DK = null; OB = null; save();
  document.body.classList.remove('onb'); syncTop();
  if (location.hash === '#picks') route(true); else location.hash = 'picks';
}

/* ---------- Picks: full-screen swipe deck ----------
   up/down = next/previous, right = watchlist, left = not interested, tap = trailer.
   The feed mixes many sources at random pages, so it never runs out and never repeats the same order.
   Anything shown here stays out of the deck for an hour (SHOWN, kept in its own storage key). */
const SKEY = 'seenitall.shown', HOUR = 3600e3;
let SHOWN = {}; try { SHOWN = JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) {}
let shownT = 0;
const flushShown = () => { clearTimeout(shownT); shownT = 0; const cut = Date.now() - 7 * 864e5; for (const k in SHOWN) if (SHOWN[k] < cut) delete SHOWN[k]; try { localStorage.setItem(SKEY, JSON.stringify(SHOWN)); } catch (e) {} };
const saveShown = () => { if (!shownT) shownT = setTimeout(flushShown, 400); }; /* throttled, so fast swiping still saves */
addEventListener('pagehide', flushShown); document.addEventListener('visibilitychange', () => { if (document.hidden) flushShown(); });
const freshPick = it => !SHOWN[it.key] || Date.now() - SHOWN[it.key] > HOUR;
const rnd = n => 1 + Math.floor(Math.random() * n);
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let DK = null, wheelT = 0;
const deckOk = it => it && it.t && it.p && kindOk(it) && !isSeen(it) && !isNope(it) && !isWatch(it) && !isNever(it);
const kindName = () => S.kind === 'm' ? 'Films' : S.kind === 't' ? 'Series' : 'Films & series';
/* Titles go into pools by tier (3 = famous and acclaimed ... 1 = niche). The deck is dealt from the pools:
   the first 40 cards are famous/acclaimed only (falling back to well-known), then well-known titles mix in,
   and niche ones only after 100 cards. Within a pool, personal picks and your taste rank higher. */
const newDK = () => ({ pools: { 3: [], 2: [], 1: [] }, list: [], i: 0, keys: new Set(), kind: S.kind });
const poolSize = () => DK.pools[3].length + DK.pools[2].length;
function dkAdd(it, why, pers, bonus) {
  if (!it || DK.keys.has(it.key) || !deckOk(it) || !freshPick(it)) return;
  let t = tier(it); if (!t || !passes(it)) return;
  if ((bonus || 0) >= 2.5) t = 3; /* next films in a series you love skip the queue */
  DK.keys.add(it.key);
  if (kwNever(it)) return;
  DK.pools[t].push({ it, why, s: fameScore(it) + prefBoost(it) + tasteScore(it) * 1.1 - avOf(it) * 1.5 + (pers ? 1.2 : 0) + (bonus || 0) + Math.random() * .8 });
}
function deal(n) {
  for (let k = 0; k < n; k++) {
    const d = DK.list.length, w = d < 40 ? [1, 0, 0] : d < 100 ? [.75, .25, 0] : [.55, .3, .15], r = Math.random();
    const want = r < w[0] ? 3 : r < w[0] + w[1] ? 2 : 1;
    const t = [want, 3, 2, 1].find(x => DK.pools[x].length && (x > 1 || d >= 100 || !poolSize()));
    if (!t) return;
    const p = DK.pools[t]; p.sort((a, b) => b.s - a.s);
    DK.list.push(p.splice(Math.floor(Math.random() * Math.min(4, p.length)), 1)[0]);
  }
}
function deckSources() {
  const d = DK ? DK.list.length : 0, only = S.svcMode === 'only' && hasSvc();
  const T = (w, pers) => l => l.map(it => [it, w, pers]);
  const big = () => disc({ sort_by: 'vote_count.desc' }, rnd(d < 60 ? 8 : 20), { sort_by: 'vote_count.desc' }).then(T('One of the biggest titles you haven\'t seen.'));
  const src = [big, big,
    () => disc({ sort_by: 'popularity.desc', 'vote_count.gte': 2000, 'vote_average.gte': 6.8 }, rnd(15), { sort_by: 'popularity.desc', 'vote_count.gte': 500, 'vote_average.gte': 7.2 }).then(T('Popular and acclaimed.')),
    () => disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 4000 }, rnd(10), { sort_by: 'vote_average.desc', 'vote_count.gte': 1000 }).then(T('One of the all-time greats.')),
    () => disc({ sort_by: 'popularity.desc', 'vote_count.gte': 600, 'vote_average.gte': 7, 'primary_release_date.gte': (new Date().getFullYear() - 3) + '-01-01' }, rnd(3)).then(T('Recent and acclaimed.')),
    () => { const e = S.eras.length ? pickOne(S.eras) : pickOne(ERAS.slice(2)); return disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 1500, 'primary_release_date.gte': e + '-01-01', 'primary_release_date.lte': (e + 9) + '-12-31' }, rnd(3)).then(T(`A classic from the ${e}s.`, S.eras.includes(e))); }
  ];
  const personal = [];
  if (S.moods.length) personal.push(() => { const m = MOODS.find(x => x[0] === pickOne(S.moods)); return disc({ with_genres: m[2].join('|'), sort_by: 'popularity.desc', 'vote_count.gte': 1500, 'vote_average.gte': 6.8 }, rnd(6)).then(T(`For when you want something ${m[1].toLowerCase()}.`, true)); });
  const likes = [...Object.keys(S.gpref).filter(g => S.gpref[g] > 0).map(Number), ...genreAff()];
  if (likes.length) personal.push(() => { const g = pickOne(likes); return disc({ with_genres: g, sort_by: 'popularity.desc', 'vote_count.gte': 1200, 'vote_average.gte': 6.8 }, rnd(6)).then(T(`More ${GNAME[g] || 'of what you like'}.`, true)); });
  ((S.auto && S.auto.rows) || []).filter(a => a.kind === 'kw' || a.kind === 'gp').forEach(a => personal.push(() => (a.kind === 'kw' ? disc({ with_keywords: a.kw, sort_by: 'popularity.desc', 'vote_count.gte': 800 }, rnd(3), { with_keywords: a.kw, sort_by: 'popularity.desc', 'vote_count.gte': 150 }) : disc({ with_genres: `${a.a},${a.b}`, sort_by: 'popularity.desc', 'vote_count.gte': 800 }, rnd(4))).then(T(`Made for you: ${a.t.toLowerCase()}.`, true))));
  if (hasSvc()) { const f = () => disc(Object.assign({ sort_by: 'popularity.desc', 'vote_count.gte': 1000, 'vote_average.gte': 6.8 }, svcP()), rnd(8)).then(T('On your services tonight.', true)); personal.push(f, f); }
  if (!only) {
    const seeds = S.loved.length ? S.loved : S.seen;
    if (seeds.length) { const f = () => { const s = S.items[pickOne(seeds)]; return s ? recsFor(s).then(T(`Because you ${S.loved.includes(s.key) ? 'loved' : 'watched'} ${shortT(s.t)}.`, true)) : Promise.resolve([]); }; personal.push(f, f); }
    src.push(() => api('/trending/' + (S.kind === 'm' ? 'movie' : S.kind === 't' ? 'tv' : 'all') + '/day', { page: rnd(3) }).then(r => r.results.map(x => mk(x, S.kind || null)).filter(Boolean)).then(T('Trending today.')));
  }
  if (d >= 80) {
    src.push(() => disc({ sort_by: 'vote_average.desc', 'vote_average.gte': 7.3, 'vote_count.gte': 300, 'vote_count.lte': 1500 }, rnd(10)).then(T('A hidden gem: highly rated, less widely seen.')));
    src.push(() => { const r = pickOne(Object.keys(REGC)); return disc({ sort_by: 'popularity.desc', 'vote_count.gte': 400, 'vote_average.gte': 7, with_origin_country: REGC[r] }, rnd(4)).then(T(`Acclaimed in ${r}.`)); });
    if (!only) src.push(() => Promise.all(shuffle(CUR.filter(c => !S.kind || c.k === S.kind)).slice(0, 8).map(c => resolveCur(c).then(it => it ? [it, `Hand-picked for our ${(SH.find(s => s[3](c)) || ['', 'favourites'])[1]} shelf.`] : null).catch(() => null))).then(a => a.filter(Boolean)));
  }
  const th = topThemes(1, 6);
  if (th.length) personal.push(() => { const t = pickOne(th); return disc({ with_keywords: t.id, sort_by: 'vote_count.desc', 'vote_count.gte': 300 }, rnd(3), { with_keywords: t.id, sort_by: 'vote_count.desc', 'vote_count.gte': 80 }).then(T(`Made for you: ${t.n}.`, true)); });
  if (tuneOn()) { const f = () => tuned(rnd(6)).then(l => l.map(it => [it, `Tuned: ${tuneLabel()}.`, true])); return [f, f, f, f, f, ...personal]; }
  return [...src, ...personal, ...personal];
}
/* series: put the earliest unseen film first, and push the rest of series you love */
const COLS = {};
async function colOf(it) {
  if (!it || it.k !== 'm') return 0;
  const k = 'col:' + it.key; if (MAP[k] !== undefined) return MAP[k];
  try { const d = await api('/movie/' + it.id); MAP[k] = d.belongs_to_collection ? { id: d.belongs_to_collection.id, n: d.belongs_to_collection.name } : 0; saveMap(); return MAP[k]; } catch (e) { return 0; }
}
async function colParts(c) {
  if (COLS[c.id]) return COLS[c.id];
  try { const r = await api('/collection/' + c.id); return (COLS[c.id] = (r.parts || []).filter(p => p.release_date && p.release_date <= today && p.poster_path).sort((a, b) => a.release_date.localeCompare(b.release_date)).map(p => mk(p, 'm'))); } catch (e) { return []; }
}
const colName = c => c.n.replace(/\s*[-:–]?\s*(Collection|Saga|Series)$/i, '');
async function firstUnseen(it, skipWatch) {
  const c = await colOf(it); if (!c) return null;
  const f = (await colParts(c)).find(p => !S.seen.includes(p.key) && !S.nope.includes(p.key) && !(skipWatch && S.watch.includes(p.key)));
  return f && f.key !== it.key ? { it: f, c } : null;
}
async function orderAhead(fromCur) {
  const my = DK; if (!my) return;
  const jobs = [];
  for (let j = fromCur ? my.i : my.i + 1; j <= Math.min(my.i + 4, my.list.length - 1); j++) {
    const e = my.list[j]; if (!e || e.ord || e.it.k !== 'm') continue; e.ord = true;
    jobs.push(firstUnseen(e.it, true).then(f => {
      if (!f || DK !== my || (!fromCur && my.list.indexOf(e) <= my.i)) return;
      const idx = my.list.findIndex(x => x.it.key === f.it.key);
      if (idx >= 0 && idx <= my.i) return; /* the earlier film was already shown, so let this one through */
      if (idx >= 0) my.list.splice(idx, 1);
      [3, 2, 1].forEach(t => { my.pools[t] = my.pools[t].filter(x => x.it.key !== f.it.key); });
      my.keys.add(f.it.key); e.it = f.it; e.why = `Start at the beginning: the first ${colName(f.c)} film you haven't seen.`;
    }).catch(() => {}));
  }
  await Promise.all(jobs);
}
async function franchises() {
  const lovedM = S.loved.map(k => S.items[k]).filter(it => it && it.k === 'm').slice(-15), cnt = {};
  await Promise.all(lovedM.map(async it => { const c = await colOf(it); if (c) cnt[c.id] = c; }));
  await Promise.all(Object.values(cnt).map(async c => (await colParts(c)).forEach(p => { if (!S.seen.includes(p.key)) dkAdd(p, `More ${colName(c)}, a series you love.`, true, 2.5); })));
}
function nopeWhy(v) {
  const key = DK && DK.lastNope, t = $('#dkt'); if (!key) return;
  if (v === 'now') { S.nope = S.nope.filter(x => x !== key); if (!S.seen.includes(key) && !S.watch.includes(key)) delete S.items[key]; delete S.nopeWhy[key]; SHOWN[key] = Date.now() + 30 * 864e5; flushShown(); }
  else S.nopeWhy[key] = v;
  save(); DK.lastNope = null; DK.undo = null;
  if (t) { t.classList.remove('wide'); t.innerHTML = `<span>${v === 'now' ? 'Okay. It can come back in a month.' : 'Thanks, noted.'}</span>`; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 1600); }
}
function deckFill() {
  const my = DK;
  return my.fillP || (my.fillP = (async () => {
    if (tuneOn()) { const why = `Tuned: ${tuneLabel()}.`; await Promise.all([1, 2, 3].map(p => tuned(p).then(l => l.forEach(it => dkAdd(it, why, true, 3))).catch(() => {}))); if (DK === my && poolSize() >= 8) { deal(12); return; } }
    /* the most-rated titles on TMDB are the true household names */
    await Promise.all([1, 2, 3].map(p => disc({ sort_by: 'vote_count.desc' }, p, { sort_by: 'vote_count.desc' }).then(l => l.forEach(it => dkAdd(it, 'One of the biggest titles you haven\'t seen.'))).catch(() => {})));
    await franchises().catch(() => {});
    if (!(S.svcMode === 'only' && hasSvc())) {
      let r = []; try { r = await recs(); } catch (e) {}
      r.slice(0, 60).forEach(t => dkAdd(t.it, t.why, true));
      try { (await trending()).forEach(it => dkAdd(it, 'Trending this week.')); } catch (e) { if (e.auth) authFail(); }
    }
    await deckMore(); if (poolSize() < 30) await deckMore();
    if (DK === my) { deal(12); await orderAhead(true); }
  })());
}
async function deckMore() {
  const my = DK; if (!my || my.busy) return;
  my.busy = true;
  try {
    for (let tries = 0; tries < 4; tries++) {
      const before = poolSize();
      const res = await Promise.all(shuffle(deckSources()).slice(0, 3).map(f => f().catch(() => [])));
      if (DK !== my) return;
      res.flat().forEach(([it, w, p]) => dkAdd(it, w, p));
      if (poolSize() - before >= 12) break;
    }
  } finally { my.busy = false; }
}
function dkCard(e, cls) {
  const it = e.it, meta = [it.y, it.k === 't' ? 'Series' : 'Film', ...(it.g || []).slice(0, 2).map(g => GNAME[g]).filter(Boolean), it.r ? '★ ' + it.r.toFixed(1) : ''].filter(Boolean).join(' · ');
  return `<div class="dkcard ${cls}" data-key="${esc(it.key)}"><div class="dkbg" style="background-image:url('${IMG}${Q().bg}${esc(it.p)}')"></div><img class="dkpo" src="${IMG}${Q().deck}${esc(it.p)}" decoding="sync" alt="" draggable="false"><span class="dks w">Watchlist</span><span class="dks n">Not for me</span><div class="dkplay">${I.play}</div><div class="dkinfo">${e.why ? `<span class="dkwhy">${esc(e.why)}</span>` : ''}<h2>${esc(it.t)}</h2><p class="meta">${esc(meta)}</p>${it.ov ? `<p class="dkov">${esc(it.ov)}</p>` : ''}</div></div>`;
}
const dkUI = () => `<div class="dkrail"><button class="dkrb" data-dk="loved"><span>${I.heart}</span>Loved it</button><button class="dkrb" data-dk="seen"><span>${I.check}</span>Seen it</button><button class="dkrb" data-dk="trailer"><span>${I.play}</span>Trailer</button><button class="dkrb" data-dk="info"><span>${I.info}</span>Details</button><button class="dkrb" data-dk="home" aria-label="Browse everything"><span>${I.grid}</span>Browse</button></div>`;
const dkHint = () => `<div class="dkhint" id="dkhint"><div><h2 class="ph">Picks</h2><ul><li><b>Swipe up or down</b>Next or previous pick</li><li><b>Swipe right</b>Add it to your watchlist</li><li><b>Swipe left</b>Not interested. It won't be suggested again</li><li><b>Tap the poster</b>Play the trailer</li><li><b>Tap Browse, bottom right</b>Go to the full app</li></ul><button class="b pri" data-dk="hintok">Got it</button></div></div>`;
function deck() {
  document.body.classList.add('decking'); window.scrollTo(0, 0);
  let el = $('#deck');
  if (!el) { el = document.createElement('div'); el.id = 'deck'; el.className = 'deck'; document.body.appendChild(el); el.addEventListener('wheel', e => { if (!sheet.hidden || Math.abs(e.deltaY) < 25 || Date.now() - wheelT < 650) return; wheelT = Date.now(); deckMove(e.deltaY > 0 ? 1 : -1); }, { passive: true }); }
  el.innerHTML = `<div class="dkst" id="dkst"><div class="dkload">Finding your picks…</div></div><div class="dktop"><span class="dkh">${LOGO}Picks</span><span class="dktr2"><button class="dktune${tuneOn() ? ' on' : ''}" data-dk="tune" aria-label="Tune your picks">${I.edit}</button><button class="dkkind" data-dk="kind" aria-label="Switch between films, series or both">${kindName()}</button></span></div><div class="dkui">${dkUI()}</div><div class="dkt" id="dkt" hidden></div>${S.deckHint ? '' : dkHint()}`;
  deckGestures($('#dkst'));
  if (!DK || DK.kind !== S.kind) DK = newDK();
  const my = DK;
  deckFill().then(() => { if (DK === my && last === 'picks') renderDk(0); });
}
const curCard = () => $('#dkst .dkcard.cur'), nxCard = () => $('#dkst .dkcard.nx');
/* dir: 1 = came from below (already promoted from behind), -1 = slides in from above, 0 = fade in */
function renderDk(dir = 0) {
  const st = $('#dkst'); if (!st || !DK) return;
  if (DK.list.length - DK.i < 8) deal(10);
  while (DK.i < DK.list.length && !deckOk(DK.list[DK.i].it)) DK.list.splice(DK.i, 1);
  let j = DK.i + 1; while (j < DK.list.length && !deckOk(DK.list[j].it)) DK.list.splice(j, 1);
  if (poolSize() < 25 && !DK.busy) { const my = DK; deckMore().then(() => { if (DK !== my || last !== 'picks') return; if (DK.list.length - DK.i < 8) deal(10); if (!curCard()) renderDk(0); else if (!nxCard() && DK.list[DK.i + 1]) curCard().insertAdjacentHTML('beforebegin', dkCard(DK.list[DK.i + 1], 'nx')); }); }
  const e = DK.list[DK.i], n = DK.list[DK.i + 1];
  if (!e) { st.innerHTML = DK.busy ? '<div class="dkload">Finding more picks…</div>' : '<div class="dkload"><p>You\'ve seen every pick for now. More appear as the hour passes.</p><button class="b pri" data-dk="home">Browse everything</button></div>'; return; }
  const old = nxCard(), ease = 'cubic-bezier(.22,.9,.24,1)';
  if (dir > 0 && old && old.dataset.key === e.it.key) {
    /* the waiting card is already on screen with its image loaded: bring it forward instead of rebuilding it */
    const gone = curCard(); if (gone) gone.remove();
    old.style.transition = 'none'; old.style.transform = ''; old.style.filter = ''; old.classList.replace('nx', 'cur');
    if (n) old.insertAdjacentHTML('beforebegin', dkCard(n, 'nx'));
  } else {
    const t = document.createElement('div'); t.innerHTML = (n ? dkCard(n, 'nx') : '') + dkCard(e, 'cur');
    const c = t.querySelector('.dkcard.cur'), im = c.querySelector('.dkpo');
    c.style.opacity = '0'; c.style.transform = dir < 0 ? 'translateY(-100%)' : 'scale(.96)';
    const olds = [...st.children];
    const go = () => { if (!c.isConnected) return; requestAnimationFrame(() => { c.style.transition = `transform .45s ${ease}, opacity .35s ease`; c.style.opacity = ''; c.style.transform = ''; setTimeout(() => olds.forEach(x => x.remove()), 480); }); };
    olds.forEach(x => { if (x.classList.contains('nx')) x.remove(); else x.classList.replace('cur', 'old'); });
    st.append(...t.children);
    if (im.complete) go(); else { const to = setTimeout(go, 350); im.decode().catch(() => {}).then(() => { clearTimeout(to); go(); }); }
  }
  SHOWN[e.it.key] = Date.now(); saveShown();
  if (!DW || DW.it.key !== e.it.key) DW = { it: e.it, t: Date.now() };
  orderAhead();
  const nn = DK.list[DK.i + 2]; if (nn) { const im = new Image(); im.src = IMG + Q().deck + nn.it.p; }
}
function dkStamp(dx) {
  const c = curCard(); if (!c) return;
  const w = Math.max(0, Math.min(1, dx / 110)), n = Math.max(0, Math.min(1, -dx / 110));
  const sw = c.querySelector('.dks.w'), sn = c.querySelector('.dks.n');
  sw.style.opacity = w; sw.style.transform = `rotate(-12deg) scale(${.7 + .3 * w})`;
  sn.style.opacity = n; sn.style.transform = `rotate(12deg) scale(${.7 + .3 * n})`;
}
/* the card waiting behind grows forward as the top card moves away */
function dkLift(p, anim) {
  const n = nxCard(); if (!n) return;
  p = Math.max(0, Math.min(1, p));
  n.style.transition = anim ? 'transform .25s ease-out, filter .25s ease-out' : 'none';
  n.style.transform = `scale(${.9 + .1 * p})`; n.style.filter = `brightness(${.45 + .55 * p})`;
}
function deckGestures(st) {
  let sx = 0, sy = 0, dx = 0, dy = 0, ax = null, t0 = 0, c = null, pid = null;
  st.addEventListener('pointerdown', e => {
    if ((DK && DK.anim) || e.button > 0 || !e.target.closest('.dkcard.cur') || e.target.closest('.dktr')) return;
    if (e.pointerType === 'touch' && e.clientX < 22) return; /* leave the edge for the phone's own back gesture */
    if (c) { c.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; c.style.transform = ''; } /* a drag that never got its finish */
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; ax = null; t0 = Date.now();
    c = curCard(); if (!c) return; c.style.transition = 'none'; try { st.setPointerCapture(pid); } catch (x) {}
  });
  st.addEventListener('pointermove', e => {
    if (e.pointerId !== pid || !c) return;
    dx = e.clientX - sx; dy = e.clientY - sy;
    if (!ax && Math.hypot(dx, dy) > 10) ax = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (ax === 'x') { c.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; dkStamp(dx); dkLift(Math.abs(dx) / (st.clientWidth * .6)); }
    else if (ax === 'y') { c.style.transform = dy < 0 ? `translateY(${dy}px) scale(${1 - Math.min(.06, -dy / 4000)})` : `translateY(${dy * .4}px)`; if (dy < 0) dkLift(-dy / (st.clientHeight * .5)); }
  });
  const end = (e, cancel) => {
    if (e.pointerId !== pid || !c) return; pid = null;
    const dt = Math.max(1, Date.now() - t0), W = st.clientWidth, H = st.clientHeight, card = c; c = null;
    if (!ax) { if (!cancel && dt < 450) deckAct('trailer'); return; }
    if (!cancel && ax === 'x' && (Math.abs(dx) > W * .28 || Math.abs(dx) / dt > .6)) return deckSwipe(dx > 0 ? 'watch' : 'nope');
    if (!cancel && ax === 'y' && (Math.abs(dy) > H * .14 || Math.abs(dy) / dt > .5)) return deckMove(dy < 0 ? 1 : -1);
    card.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; card.style.transform = ''; dkStamp(0); dkLift(0, true);
  };
  st.addEventListener('pointerup', e => end(e, false));
  st.addEventListener('pointercancel', e => end(e, true));
  st.addEventListener('lostpointercapture', e => end(e, true));
}
const dkSettle = c => { if (!c) return; c.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; c.style.opacity = ''; c.style.transform = ''; dkStamp(0); dkLift(0, true); };
/* run the end of a card animation; if anything goes wrong the deck still unlocks */
const dkAfter = (ms, fn) => setTimeout(() => { try { fn(); } catch (e) { console.error(e); } finally { if (DK) DK.anim = false; } }, ms);
function deckMove(dir) {
  if (dir > 0) dwellEnd('past'); else DW = null; trailersDone();
  const c = curCard(); if (!c || !DK || DK.anim) return dkSettle(c);
  if (dir < 0 && DK.i === 0) { c.style.transition = 'transform .25s'; c.style.transform = ''; return; }
  DK.anim = true;
  c.style.transition = 'transform .24s ease-in, opacity .24s'; c.style.transform = `translateY(${dir > 0 ? -100 : 100}%)`;
  if (dir > 0) dkLift(1, true);
  dkAfter(240, () => { DK.anim = false; DK.i = Math.max(0, DK.i + dir); renderDk(dir > 0 ? 1 : -1); });
}
function deckSwipe(kind) {
  DW = null; trailersDone();
  const st = $('#dkst'), c = curCard(), e = DK && DK.list[DK.i]; if (!c || !e || DK.anim) return dkSettle(c);
  const key = e.it.key, prev = ['seen', 'loved', 'watch', 'nope'].filter(l => S[l].includes(key)), W = st.clientWidth;
  DK.anim = true; c.style.transition = 'transform .26s ease-in, opacity .26s';
  if (kind === 'watch' || kind === 'nope') { dkStamp(kind === 'watch' ? 200 : -200); c.style.transform = `translateX(${(kind === 'watch' ? 1 : -1) * W * 1.4}px) rotate(${kind === 'watch' ? 22 : -22}deg)`; }
  else { c.style.transform = 'translateY(-20%) scale(.85)'; c.style.opacity = '0'; }
  dkLift(1, true);
  dkAfter(260, () => {
    DK.anim = false; toggle(kind, key); DK.list.splice(DK.i, 1); renderDk(1);
    if (kind === 'nope') DK.lastNope = key;
    dkToast({ watch: 'Added to your watchlist', nope: 'Hidden', seen: 'Marked as seen', loved: 'Loved, and marked as seen' }[kind], () => {
      ['seen', 'loved', 'watch', 'nope'].forEach(l => { S[l] = S[l].filter(x => x !== key); if (prev.includes(l)) S[l].push(key); });
      if (prev.length) S.items[key] = snap(e.it); else delete S.items[key];
      delete S.nopeWhy[key]; save(); DK.list.splice(DK.i, 0, e); renderDk(0);
    });
  });
}
let toastT = 0;
/* after Not interested, optional one-tap reasons sit in the toast; swiping carries on regardless */
function dkToast(msg, undo, why) {
  const t = $('#dkt'); if (!t) return;
  DK.undo = undo || null; if (!why) DK.lastNope = null;
  t.classList.toggle('wide', !!why);
  t.innerHTML = `<div class="t1"><span>${esc(msg)}</span>${undo ? '<button data-dk="undo">Undo</button>' : ''}</div>${why ? `<div class="whys"><small>Why? (optional)</small>${[['thing', 'Not my thing'], ['sequel', 'Bad sequel'], ['now', 'Not right now'], ['other', 'Something else']].map(([v, l]) => `<button data-why="${v}">${l}</button>`).join('')}</div>` : ''}`; t.hidden = false;
  t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; if (DK) { DK.undo = null; DK.lastNope = null; } }, why ? 6000 : 4000);
}
async function deckTrailer(e) {
  const c = curCard(); if (!c || c.querySelector('.dktr')) return;
  const it = e.it;
  try {
    const d = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}/videos`, { language: 'en-US', include_video_language: 'en,null' });
    const v = (d.results || []).filter(x => x.site === 'YouTube');
    const tr = v.find(x => x.type === 'Trailer' && x.official) || v.find(x => x.type === 'Trailer') || v.find(x => x.type === 'Teaser');
    if (!DK || DK.list[DK.i] !== e) return;
    if (!tr) return dkToast('No trailer for this one');
    c.insertAdjacentHTML('beforeend', `<div class="dktr"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(tr.key)}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><button class="x" data-dk="trclose" aria-label="Close trailer">${I.x}</button></div>`);
    trackTrailer(c.querySelector('.dktr iframe'), it);
  } catch (err) { if (err.auth) authFail(); dkToast('Couldn\'t load the trailer'); }
}
function deckAct(a) {
  if (a === 'home') { location.hash = 'home'; return; }
  if (a === 'hintok') { S.deckHint = true; save(); const h = $('#dkhint'); if (h) h.remove(); return; }
  if (!DK) return;
  if (a === 'undo') { const u = DK.undo; DK.undo = null; const t = $('#dkt'); if (t) t.hidden = true; if (u) u(); return; }
  if (a === 'tune') return tuneSheet();
  if (a === 'kind') { S.kind = S.kind === '' ? 'm' : S.kind === 'm' ? 't' : ''; pickIx = 0; save(); syncTop(); return deck(); }
  if (a === 'trclose') { const t = $('#dkst .dktr'); if (t) { trailersDone(t); t.remove(); } return; }
  const e = DK.list[DK.i]; if (!e || DK.anim) return;
  if (a === 'info') return openD(e.it.key);
  if (a === 'trailer') return deckTrailer(e);
  if (['watch', 'nope', 'seen', 'loved'].includes(a)) return deckSwipe(a);
}

/* ---------- Taste engine ----------
   Every title gets a fingerprint: genres, era, film or series, language, plus (fetched once and cached) its
   keywords, budget scale, length and whether it's part of a series. Your profile is a weighted blend of the
   fingerprints of what you love (strongest), watch, save and linger on, minus what you hide and skip.
   Candidates are scored by how well their fingerprint matches. */
const featKey = it => 'ft:' + it.key;
function feats(it) {
  const f = (it.g || []).map(g => 'g:' + g), y = +it.y;
  if (y) f.push('e:' + Math.floor(y / 10) * 10);
  f.push('t:' + it.k);
  const r = MAP[featKey(it)];
  if (r) { r.k.forEach(([id]) => f.push('w:' + id)); if (r.b) f.push('b:' + r.b); if (r.c) f.push('c:1'); else f.push('c:0'); if (r.l) f.push('l:' + (r.l === 'en' ? 'en' : 'x')); if (r.r) f.push('r:' + r.r); }
  else if (it.lg) f.push('l:' + (it.lg === 'en' ? 'en' : 'x'));
  return f;
}
const KWN = {};
Object.keys(MAP).forEach(k => { if (k.startsWith('ft:') && MAP[k].k) MAP[k].k.forEach(([id, n]) => { KWN[id] = n; }); });
async function fetchFeat(it) {
  if (MAP[featKey(it)] || !it.id) return;
  const d = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}`, { append_to_response: 'keywords' });
  const kw = ((d.keywords && (d.keywords.keywords || d.keywords.results)) || []).filter(k => !KW_SKIP.test(k.name)).slice(0, 14).map(k => [k.id, k.name]);
  kw.forEach(([id, n]) => { KWN[id] = n; });
  const rt = it.k === 't' ? ((d.episode_run_time || [])[0] || 0) : (d.runtime || 0);
  MAP[featKey(it)] = { k: kw, b: it.k === 'm' && d.budget ? (d.budget >= 80e6 ? 'big' : d.budget >= 15e6 ? 'mid' : 'low') : '', c: d.belongs_to_collection ? 1 : 0, l: d.original_language || '', r: it.k === 'm' && rt ? (rt < 95 ? 's' : rt > 140 ? 'l' : 'm') : '' };
  if (!it.lg && d.original_language) it.lg = d.original_language;
  saveMap();
}
/* learn quietly in the background: fingerprints for everything in your lists and what you've lingered on */
let featV = 0, learnBusy = false, LEARN = { done: 0, all: 0 };
const sigItems = () => Object.keys(S.sig || {}).map(k => MAP['si:' + k]).filter(Boolean);
function tasteSources() {
  const out = new Map(), add = (k, w) => { const it = ITEMS[k] || S.items[k] || MAP['si:' + k]; if (!it || !it.key) return; const o = out.get(k) || { it, w: 0 }; o.w += w; out.set(k, o); };
  S.loved.forEach(k => add(k, 3)); S.fav10.forEach(k => add(k, 1.5));
  S.seen.forEach(k => { if (!S.loved.includes(k)) add(k, 1); });
  S.watch.forEach(k => add(k, .8));
  Object.entries(S.sig || {}).forEach(([k, v]) => add(k, Math.max(-1, Math.min(1.5, v[0]))));
  S.nope.forEach(k => { const it = S.items[k]; if (!it) return; const c = MAP['col:' + k], why = S.nopeWhy[k]; let w = why === 'thing' ? 1.5 : why ? .3 : 1; if (!why && c && c.id) w = .35; if (!why && it.r && it.r < 6.3) w = Math.min(w, .4); add(k, -w); });
  return [...out.values()];
}
async function learnTaste() {
  if (learnBusy || !S.token) return; learnBusy = true;
  try {
    const src = tasteSources().sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).slice(0, 180).map(x => x.it).filter(it => !MAP[featKey(it)]);
    LEARN = { done: 0, all: src.length };
    for (let i = 0; i < src.length; i += 6) {
      await Promise.all(src.slice(i, i + 6).map(it => fetchFeat(it).catch(() => {})));
      LEARN.done = Math.min(src.length, i + 6); featV++;
      const lp = $('#learnp'); if (lp) lp.textContent = `Reading ${LEARN.done} of ${LEARN.all} titles`;
    }
  } finally { learnBusy = false; featV++; }
}
const learnSoon = debounce(() => learnTaste(), 2500);
/* the profile: feature weights, discounted for features that turn up everywhere */
let TP = { v: '', w: {}, n: 0, k: 1 };
function profile() {
  const v = ver + ':' + featV; if (TP.v === v) return TP;
  const src = tasteSources(), w = {}, df = {};
  src.forEach(({ it, w: x }) => { const f = feats(it); f.forEach(k => { w[k] = (w[k] || 0) + x / Math.sqrt(f.length); df[k] = (df[k] || 0) + 1; }); });
  const n = src.length;
  Object.keys(w).forEach(k => { const common = df[k] / Math.max(1, n); w[k] *= k[0] === 'w' ? (df[k] >= 2 ? 1.4 : .5) : (1 - .5 * common); });
  TP = { v, w, n, k: 1 };
  const raw = src.filter(s => s.w > 0).map(s => rawTaste(s.it)).sort((a, b) => b - a), p = raw[Math.floor(raw.length * .2)] || 1;
  TP.k = p > 0 ? 1.4 / p : 1;
  return TP;
}
function rawTaste(it) { const f = feats(it), w = TP.w; let s = 0; f.forEach(k => { s += w[k] || 0; }); return s / Math.sqrt(f.length || 1); }
/* how well a title fits you: roughly -2 (not you at all) to +2 (very you); 0 when there's nothing to go on */
function tasteScore(it) {
  const P = profile(); if (P.n < 3) return 0;
  let s = rawTaste(it) * P.k;
  const r = MAP[featKey(it)]; if (r) r.k.forEach(([id]) => { const v = S.kpref[id] || 0; if (v > 0) s += .6; else if (v < 0) s -= 3; });
  return Math.max(-2.5, Math.min(2.5, s));
}
const kwNever = it => { const r = MAP[featKey(it)]; return !!(r && r.k.some(([id]) => (S.kpref[id] || 0) < 0)); };
/* keywords that define your taste, strongest first (only ones seen in more than one title) */
function topThemes(sign = 1, n = 12) {
  const P = profile(), cnt = {};
  tasteSources().forEach(({ it, w }) => { if (Math.sign(w) !== sign) return; const r = MAP[featKey(it)]; if (r) r.k.forEach(([id]) => { cnt[id] = (cnt[id] || 0) + 1; }); });
  return Object.keys(cnt).filter(id => cnt[id] >= 2 && KWN[id] && sign * (P.w['w:' + id] || 0) > 0).sort((a, b) => sign * (P.w['w:' + b] - P.w['w:' + a])).slice(0, n).map(id => ({ id: +id, n: KWN[id], v: Math.abs(P.w['w:' + id]), c: cnt[id] }));
}
/* plain-English picture of the profile. Genres and vibes are chosen by how much more you watch them than the
   catalogue at large (drama is in everything, so it only shows when you really lean that way), and every line
   is anchored with titles from your own lists. */
const GBASE = { 18: .45, 35: .3, 28: .28, 53: .25, 12: .2, 80: .17, 10749: .15, 878: .13, 27: .12, 14: .12, 10751: .1, 9648: .1, 16: .08, 36: .05, 10752: .04, 10402: .04, 99: .03, 37: .02, 10759: .3, 10765: .2, 10768: .03, 10762: .05, 10763: .02, 10764: .03, 10766: .01, 10767: .02 };
const VIBES = [
  ['feel-good', .3, [35, 10751, 10402], /feel[- ]?good|heartwarming|friendship|underdog|coming of age|wholesome|uplifting|hope|road trip|christmas|holiday|buddy|kindness|found family|family relationships|romantic comedy|teamwork|dream come true/],
  ['funny', .3, [35], /comedy|parody|satire|spoof|slapstick|absurd|farce|mockumentary/],
  ['dark', .32, [80, 27, 53], /murder|serial killer|revenge|violence|corruption|psychopath|drug|gangster|torture|nihilism|noir|kidnapping|abuse|dystopia/],
  ['thrilling', .38, [28, 53, 10759], /chase|heist|escape|race against time|explosion|spy|assassin|hostage|car chase|shootout/],
  ['mind-bending', .07, [], /time travel|time loop|alternate reality|parallel|dream|nonlinear|twist|simulation|memory|identity|multiverse|paradox|artificial intelligence/],
  ['fantastical', .28, [14, 878, 10765], /magic|space|alien|dragon|superhero|mythology|wizard|creature|monster|future|robot|fairy tale/],
  ['moving', .4, [18, 10749], /grief|loss|tearjerker|terminal illness|loneliness|redemption|sacrifice|bittersweet|tragedy|love/]
];
function tasteSummary() {
  const src = tasteSources().filter(s => s.w > 0); if (src.length < 4) return null;
  const tot = src.reduce((a, s) => a + s.w, 0), R = it => MAP[featKey(it)] || null;
  const kws = it => { const r = R(it); return r ? r.k.map(k => k[1]).join('|') : ''; };
  const share = test => src.filter(s => test(s.it)).reduce((a, s) => a + s.w, 0) / tot;
  const known = src.filter(s => R(s.it)), ktot = known.reduce((a, s) => a + s.w, 0) || 1;
  const kshare = test => known.filter(s => test(R(s.it), s.it)).reduce((a, s) => a + s.w, 0) / ktot;
  /* examples: your strongest titles (loved first) that show the trait, never the same title twice */
  const used = new Set();
  const ex = (test, n = 2) => { const l = src.filter(s => !used.has(s.it.key) && test(s.it)).sort((a, b) => b.w - a.w || (b.it.vc || 0) - (a.it.vc || 0)).slice(0, n).map(s => s.it); l.forEach(it => used.add(it.key)); return l.map(it => shortT(it.t)); };
  const think = l => l.length ? ` Think ${andList(l)}.` : '';
  /* vibes */
  const vs = VIBES.map(v => { const sh = share(it => (v[2].length && (it.g || []).some(g => v[2].includes(g))) || v[3].test(kws(it))); return { n: v[0], sh, lift: sh / v[1], m: it => (v[2].length && (it.g || []).some(g => v[2].includes(g))) || v[3].test(kws(it)) }; })
    .filter(v => v.sh >= .2 && v.lift >= 1.1).sort((a, b) => b.sh * Math.sqrt(b.lift) - a.sh * Math.sqrt(a.lift));
  /* distinctive genres */
  const g = {}; src.forEach(({ it, w }) => (it.g || []).forEach(x => { if (GNAME[x] && x !== 16) g[x] = (g[x] || 0) + w; }));
  const gs = Object.entries(g).map(([id, w]) => { const sh = w / tot; return { id: +id, sh, s: sh * Math.sqrt(sh / (GBASE[id] || .1)) }; }).filter(x => x.sh >= .12).sort((a, b) => b.s - a.s).slice(0, 3);
  const gname = id => GNAME[id].toLowerCase().replace(' & ', ' and ');
  const tv = share(it => it.k === 't'), kind = tv > .6 ? 'series' : tv < .25 ? 'films' : 'films and series';
  const yrs = src.map(s => +s.it.y).filter(Boolean), after = y => yrs.filter(x => x >= y).length / (yrs.length || 1);
  const era = after(2000) > .75 ? 'mostly from after 2000' : after(1990) < .4 ? 'with a real soft spot for older classics' : after(2010) > .6 ? 'mostly recent' : 'from across the decades';
  const out = [];
  const top2 = vs.slice(0, 2);
  const lead = top2.length ? `You lean ${andList(top2.map(v => v.n))}` : 'You lean towards';
  const gl = gs.map(x => gname(x.id));
  out.push(`${lead}${top2.length ? ': ' : ' '}${gl.length ? andList(gl) + ' ' : ''}${kind}, ${era}.${think(ex(it => (top2.length ? top2.every(v => v.m(it)) || top2[0].m(it) : true) && (!gs.length || (it.g || []).some(x => gs.some(y => y.id === x)))))}`);
  if (vs.length > 2) out.push(`Also a lot that's ${andList(vs.slice(2, 4).map(v => v.n))}.${think(ex(it => vs[2].m(it), 2))}`);
  if (known.length >= 4) {
    const bits = [], tests = [];
    const big = kshare(r => r.b === 'big'), low = kshare(r => r.b === 'low'), col = kshare(r => r.c), foreign = kshare(r => r.l && r.l !== 'en'), anim = share(it => (it.g || []).includes(16));
    if (big > .45) { bits.push('big-budget'); tests.push(it => (R(it) || {}).b === 'big'); } else if (low > .35) { bits.push('smaller, independent'); tests.push(it => (R(it) || {}).b === 'low'); }
    if (col > .5) { bits.push('happy to follow a franchise'); tests.push(it => (R(it) || {}).c); } else if (col < .25) bits.push('original stories over franchises');
    if (anim >= .6) { bits.push('mostly animation'); tests.push(it => (it.g || []).includes(16)); } else if (anim > .12) { bits.push('animation in the mix'); tests.push(it => (it.g || []).includes(16)); }
    if (foreign > .2) { bits.push('plenty not in English'); tests.push(it => { const l = (R(it) || {}).l || it.lg; return l && l !== 'en'; }); }
    if (bits.length) out.push(bits[0].charAt(0).toUpperCase() + andList(bits).slice(1) + '.' + think(tests.length ? ex(tests[tests.length - 1], 2) : []));
  }
  const th = topThemes(1, 4);
  if (th.length >= 2) out.push(`Themes you keep coming back to: ${andList(th.map(t => t.n))}.${think(ex(it => { const r = R(it); return !!(r && r.k.some(([id]) => th.some(t => t.id === id))); }, 2))}`);
  const pass = topThemes(-1, 3).map(t => t.n);
  const pg = Object.entries(aversion()).filter(e => e[1] >= .3 && GNAME[e[0]]).slice(0, 2).map(e => GNAME[e[0]].toLowerCase());
  if (pass.length || pg.length) out.push(`You tend to pass on ${andList([...pg, ...pass].slice(0, 3))}.`);
  return out;
}

/* ---------- Taste at a glance: four icon tiles and some fun facts ---------- */
const svgI = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const TI = {
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0M9 9.5h.01M15 9.5h.01"/>',
  mask: '<path d="M5 4h14v6a7 7 0 0 1-14 0z"/><path d="M9 9h.01M15 9h.01M9 15q3-2 6 0"/>',
  boom: '<path d="M12 2l2 6 6-2-4 5 5 4h-6l-1 7-3-6-5 3 2-6-5-3 6-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z"/><path d="M7.5 11h.01M10 7h.01M15 7.5h.01"/>',
  blade: '<path d="M14 4l6 6-9 9H5v-6z"/><path d="M9 15l2 2"/>',
  camera: '<rect x="3" y="7" width="13" height="11" rx="2"/><path d="M16 11l5-3v9l-5-3"/>',
  house: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M10 20v-5h4v5"/>',
  wand: '<path d="M4 20L16 8"/><path d="M15 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  columns: '<path d="M4 20h16M6 17V9M10 17V9M14 17V9M18 17V9M3 9l9-5 9 5z"/>',
  ghost: '<path d="M6 20V11a6 6 0 0 1 12 0v9l-2-2-2 2-2-2-2 2-2-2z"/><path d="M10 11h.01M14 11h.01"/>',
  note: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  lens: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/>',
  rocket: '<path d="M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2z"/><path d="M9 15l-3 4M15 15l3 4M12 9h.01"/>',
  eye: '<path d="M2 12q10-10 20 0q-10 10-20 0z"/><circle cx="12" cy="12" r="3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  cactus: '<path d="M10 21V5a2 2 0 0 1 4 0v16M10 12H7a2 2 0 0 1-2-2V8M14 10h3a2 2 0 0 0 2-2V6M7 21h10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  spiral: '<path d="M12 12a1 1 0 1 1 1-1 3 3 0 1 1-3-3 5 5 0 1 1-5 5 7 7 0 1 1 7 7"/>',
  star: '<path d="M12 3l2.5 6 6.5.5-5 4 1.5 6.5L12 17l-5.5 3 1.5-6.5-5-4 6.5-.5z"/>',
  drop: '<path d="M12 3s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clap: '<path d="M4 10h16v10H4z"/><path d="M4 10l2-5h14l-2 5M9 5l-2 5M14 5l-2 5"/>',
  tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M9 2l3 4 3-4"/>',
  gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M12 21L9 9l3-6 3 6z"/>',
  seed: '<path d="M12 21v-9"/><path d="M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 14c0-3-2-5-7-5 0 4 2 5 7 5z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  palm: '<path d="M12 21V11"/><path d="M12 11C9 6 5 6 3 8c3 0 6 1 9 3zM12 11c3-5 7-5 9-3-3 0-6 1-9 3zM12 11c-1-4 0-7 3-8-1 3-2 5-3 8z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M10 17h4"/>'
};
const GICON = { 35: 'smile', 18: 'mask', 28: 'boom', 12: 'compass', 16: 'palette', 80: 'blade', 99: 'camera', 10751: 'house', 14: 'wand', 36: 'columns', 27: 'ghost', 10402: 'note', 9648: 'lens', 10749: 'heart', 878: 'rocket', 53: 'eye', 10752: 'shield', 37: 'cactus', 10759: 'boom', 10765: 'rocket', 10768: 'shield', 10762: 'house', 10764: 'camera', 10767: 'camera', 10766: 'mask', 10763: 'camera' };
const VICON = { 'feel-good': 'sun', funny: 'smile', dark: 'moon', thrilling: 'bolt', 'mind-bending': 'spiral', fantastical: 'star', moving: 'drop' };
function tasteTiles() {
  const src = tasteSources().filter(s => s.w > 0); if (src.length < 4) return null;
  const tot = src.reduce((a, s) => a + s.w, 0), R = it => MAP[featKey(it)] || null;
  const kws = it => { const r = R(it); return r ? r.k.map(k => k[1]).join('|') : ''; };
  const share = test => src.filter(s => test(s.it)).reduce((a, s) => a + s.w, 0) / tot;
  const known = src.filter(s => R(s.it)), ktot = known.reduce((a, s) => a + s.w, 0) || 1, kshare = test => known.filter(s => test(R(s.it), s.it)).reduce((a, s) => a + s.w, 0) / ktot;
  const g = {}; src.forEach(({ it, w }) => (it.g || []).forEach(x => { if (GNAME[x] && x !== 16) g[x] = (g[x] || 0) + w; }));
  const gs = Object.entries(g).map(([id, w]) => { const sh = w / tot; return { id: +id, s: sh * Math.sqrt(sh / (GBASE[id] || .1)) }; }).sort((a, b) => b.s - a.s);
  const vs = VIBES.map(v => { const m = it => (v[2].length && (it.g || []).some(x => v[2].includes(x))) || v[3].test(kws(it)), sh = share(m); return { n: v[0], sh, lift: sh / v[1] }; }).filter(v => v.sh >= .2 && v.lift >= 1.05).sort((a, b) => b.sh * Math.sqrt(b.lift) - a.sh * Math.sqrt(a.lift));
  const dc = {}; src.forEach(({ it, w }) => { const y = +it.y; if (y) { const d = Math.floor(y / 10) * 10; dc[d] = (dc[d] || 0) + w; } });
  const era = Object.entries(dc).sort((a, b) => b[1] - a[1])[0];
  const style = [
    ['Animation', 'palette', share(it => (it.g || []).includes(16)), .35],
    ['World cinema', 'globe', kshare(r => r.l && r.l !== 'en'), .3],
    ['Blockbusters', 'gem', kshare(r => r.b === 'big'), .45],
    ['Indie', 'seed', kshare(r => r.b === 'low'), .3],
    ['Franchises', 'link', kshare(r => r.c), .5],
    ['Originals', 'bulb', known.length >= 4 ? 1 - kshare(r => r.c) : 0, .78]
  ].map(([n, ic, sh, base]) => ({ n, ic, s: sh / base })).sort((a, b) => b.s - a.s)[0];
  const tv = share(it => it.k === 't');
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  return [
    gs[0] && { l: 'Top genre', v: GNAME[gs[0].id].replace(' & ', ' and '), ic: GICON[gs[0].id] || 'clap' },
    { l: 'Mood', v: vs[0] ? cap(vs[0].n) : 'A bit of everything', ic: vs[0] ? VICON[vs[0].n] : 'star' },
    era && { l: 'Era', v: 'The ' + era[0] + 's', vs: era[0] + 's', ic: 'cal' },
    style && style.s >= 1 ? { l: 'Style', v: style.n, ic: style.ic } : { l: 'Mostly', v: tv > .6 ? 'Series' : tv < .3 ? 'Films' : 'Films and series', ic: tv > .6 ? 'tv' : 'clap' }
  ].filter(Boolean);
}
const tilesHTMLs = (t, small) => t ? `<div class="tg${small ? ' sm' : ''}">${t.map((x, i) => `<div class="tgi" style="animation-delay:${i * 60}ms"><span class="tgic">${svgI(TI[x.ic] || TI.star)}</span><small>${esc(x.l)}</small><b>${esc(small && x.vs || x.v)}</b></div>`).join('')}</div>` : '';
/* fun facts: oddly specific things found in what you've seen */
let FF = { v: '', p: null };
function funFacts() { const v = ver + ':' + featV; if (FF.v === v && FF.p) return FF.p; FF = { v, p: computeFacts() }; return FF.p; }
async function computeFacts() {
  const seen = S.seen.map(k => ITEMS[k] || S.items[k]).filter(Boolean), movies = seen.filter(it => it.k === 'm'), out = [];
  if (seen.length < 5) return out;
  const add = (score, ic, html, kind, ctx) => out.push({ score, ic, html, kind, ctx });
  const isSeen = x => S.seen.includes(x.key);
  const split = (list, a = 'Still to see', b = "Seen") => [{ h: a, items: list.filter(x => !isSeen(x)) }, { h: b, items: list.filter(isSeen) }];
  /* who made and starred in what you've seen */
  const { dirs, cast } = await seenCrew(movies);
  /* the one or two hardest achievements earn a spot here too */
  try { (await achievements()).filter(a => a.done && a.h >= 6).sort((a, b) => b.h - a.h).slice(0, 2).forEach(a => add(9 + a.h / 5, a.ic, a.unit === 'hours' ? `Over <b>${a.steps[a.lv - 1].toLocaleString()} hours</b> ${esc(a.sub.slice(6))}. That's ${Math.round(a.steps[a.lv - 1] / 24)} days straight.` : a.unit ? `Over <b>${a.steps[a.lv - 1].toLocaleString()} ${esc(a.sub)}</b>.` : a.f, 'ach', { ach: a })); } catch (e) {}
  const topD = Object.values(dirs).filter(d => d.c >= 2).sort((a, b) => b.c - a.c).slice(0, 4);
  await Promise.all(topD.map(async d => {
    try {
      const films = (await personCredits(d.id, 'Directing')).filter(x => x.k === 'm' && x.y && x.y <= today.slice(0, 4) && (x.vc || 0) >= 80);
      const n = films.length, s = films.filter(x => S.seen.includes(x.key)), miss = films.filter(x => !S.seen.includes(x.key)), nm = esc(d.n);
      if (n < 3) return; /* "every film" needs a long filmography to impress, "all but one" works at any size */
      const ctx = { t: 'Films by ' + d.n, g: split(films) };
      if (!miss.length) return; /* a full filmography is an achievement now */
      if (miss.length === 1) add(9 + n / 5, 'flag', `You've seen all but one ${nm} film. The missing one: <b>${esc(shortT(miss[0].t))}</b>.`, 'dir', ctx);
      else if (miss.length && s.length >= 4 && s.length / n >= .5) add(5 + s.length / n, 'clap', `You've seen <b>${s.length} of ${n}</b> films by ${nm}.`, 'dir', ctx);
    } catch (e) {}
  }));
  const ta = Object.values(cast).sort((a, b) => b.c - a.c)[0];
  if (ta && ta.c >= 3) add(4 + ta.c / 2, 'user', `<b>${esc(ta.n)}</b> is in ${ta.c} films you've seen. More than anyone else.`, 'cast', { t: ta.n, load: async () => split((await personCredits(ta.id, 'Acting')).filter(x => x.k === 'm' && x.y && x.y <= today.slice(0, 4)).sort((a, b) => (b.vc || 0) - (a.vc || 0)).slice(0, 40), 'Not seen yet') });
  /* series you've finished or nearly finished */
  for (const it of movies.slice(-60)) { const c = MAP['col:' + it.key]; if (c === undefined) { colOf(it).catch(() => {}); } }
  const cols = {}; movies.forEach(it => { const c = MAP['col:' + it.key]; if (c && c.id) cols[c.id] = c; });
  await Promise.all(Object.values(cols).slice(0, 12).map(async c => {
    const parts = await colParts(c); if (parts.length < 2) return;
    const miss = parts.filter(p => !S.seen.includes(p.key)), nm = esc(colName(c));
    /* finishing a trilogy, or even all eight Harry Potters, isn't a feat. Only the really long runs count. One off is worth saying at any length: people often don't know a trilogy exists */
    const ctx = { t: colName(c), g: split(parts) };
    if (miss.length === 1 && parts.length >= 3) add(8, 'flag', `One film off finishing ${nm}: <b>${esc(shortT(miss[0].t))}</b>.`, 'col', ctx);
  }));
  /* years, age, languages, ratings */
  const yc = {}; seen.forEach(it => { if (it.y) yc[it.y] = (yc[it.y] || 0) + 1; });
  const fy = Object.entries(yc).sort((a, b) => b[1] - a[1])[0];
  if (fy && fy[1] >= 4) add(3 + fy[1] / 3, 'cal', `<b>${fy[0]}</b> is your year. You've seen ${fy[1]} things from it.`, 'year', { t: 'Your ' + fy[0], g: [{ h: 'What you\'ve seen from ' + fy[0], items: seen.filter(it => it.y === fy[0]) }] });
  /* a recent year you've skipped entirely, but only when the years either side are well covered, so it stands out */
  const Y = +today.slice(0, 4), my = {}; movies.forEach(it => { if (+it.y) my[+it.y] = (my[+it.y] || 0) + 1; });
  const recent = movies.filter(it => +it.y >= Y - 15 && +it.y < Y).length;
  const gaps = []; for (let y = Y - 14; y < Y - 1; y++) if (!my[y]) gaps.push(y);
  if (recent >= 25 && gaps.length && gaps.length <= 2) {
    const g = gaps.map(y => ({ y, n: Math.min(my[y - 1] || 0, my[y + 1] || 0) })).sort((a, b) => b.n - a.n)[0];
    if (g.n >= 2) add(6 + g.n / 2, 'cal', `You haven't seen a single film from <b>${g.y}</b>. You've seen ${my[g.y - 1]} from ${g.y - 1} and ${my[g.y + 1]} from ${g.y + 1}.`, 'gap', { t: 'Films from ' + g.y, load: async () => [{ h: 'The big ones from ' + g.y, items: (await api('/discover/movie', { primary_release_year: g.y, sort_by: 'vote_count.desc', include_adult: false })).results.map(x => mk(x, 'm')).filter(x => x && !S.nope.includes(x.key)) }] });
  }
  const old = seen.filter(it => +it.y).sort((a, b) => +a.y - +b.y)[0];
  if (old && +old.y < 1975) add(3 + (1975 - +old.y) / 15, 'clock', `The oldest thing you've seen is <b>${esc(shortT(old.t))}</b>, from ${old.y}.`, 'old', { t: 'Your oldest', g: [{ h: 'Oldest first', items: seen.filter(it => +it.y && +it.y < 1990).sort((a, b) => +a.y - +b.y).slice(0, 18) }] });
  const langs = new Set(seen.map(it => (MAP[featKey(it)] || {}).l || it.lg).filter(Boolean));
  if (langs.size >= 4) add(3 + langs.size / 3, 'globe', `You've watched things in <b>${langs.size} languages</b>.`, 'lang', { t: 'Your languages', load: async () => byLang(seen) });
  const mins = seen.map(it => MAP['rt:' + it.key]).filter(x => x != null);
  if (mins.length >= seen.length * .6 && mins.length >= 10) { const h = Math.round(mins.reduce((a, b) => a + b, 0) * seen.length / mins.length / 60); add(4, 'clock', `About <b>${h.toLocaleString()} hours</b> of watching. That's ${Math.round(h / 24)} days straight.`, 'hours'); }
  const gems = seen.filter(it => it.vc && it.vc < 500);
  if (gems.length >= 3) add(3 + gems.length / 4, 'gem', `<b>${gems.length}</b> things you've seen have under 500 votes on TMDB. Proper deep cuts.`, 'gems', { t: 'Deep cuts', g: [{ h: 'Under 500 votes on TMDB', items: gems.sort((a, b) => a.vc - b.vc) }] });
  const brave = S.loved.map(k => ITEMS[k] || S.items[k]).filter(it => it && it.r && it.r < 6.2).sort((a, b) => a.r - b.r)[0];
  if (brave) add(5, 'heart', `You loved <b>${esc(shortT(brave.t))}</b>, rated just ${brave.r.toFixed(1)} on TMDB. A brave call.`, 'brave', { open: brave.key });
  const lv = S.loved.map(k => ITEMS[k] || S.items[k]).filter(it => it && it.r);
  if (lv.length >= 5) { const a = lv.reduce((s, it) => s + it.r, 0) / lv.length; if (a >= 7.6) add(3.5, 'star', `What you love averages <b>${a.toFixed(1)}</b> on TMDB. The critics agree with you.`, 'avg', { t: 'What you love', g: [{ h: 'Highest rated first', items: lv.slice().sort((a, b) => b.r - a.r) }] }); }
  const used = {}, pick = [];
  out.sort((a, b) => b.score - a.score).forEach(f => { if ((used[f.kind] || 0) < (f.kind === 'dir' || f.kind === 'col' || f.kind === 'ach' ? 2 : 1) && pick.length < 5) { used[f.kind] = (used[f.kind] || 0) + 1; pick.push(f); } });
  return pick;
}
let FFL = [];
/* the story behind a fact: what you've seen and what's still out there */
/* what you've seen, grouped by language and by decade (for the fact and badge sheets) */
const LGN = (() => { let d = null; try { d = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) {} return c => c === 'cn' ? 'Cantonese' : c === 'xx' ? 'No language' : (d && d.of(c)) || c.toUpperCase(); })();
const langOf = it => (MAP[featKey(it)] || {}).l || it.lg;
function byLang(seen) {
  const g = {}; seen.forEach(it => { const l = langOf(it); if (l) (g[l] = g[l] || []).push(it); });
  return Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([l, items]) => ({ h: LGN(l), items }));
}
async function byDecade(movies) {
  const now = Math.floor(+today.slice(0, 4) / 10) * 10, g = {}, out = [];
  movies.forEach(it => { const d = Math.floor(+it.y / 10) * 10; if (d >= 1920) (g[d] = g[d] || []).push(it); });
  for (let d = 1920; d <= now; d += 10) {
    if (g[d]) { out.push({ h: `The ${d}s`, items: g[d].sort((a, b) => +a.y - +b.y) }); continue; }
    /* a decade you've missed: its most-watched films, as somewhere to start */
    let items = []; try { items = (await api('/discover/movie', { sort_by: 'vote_count.desc', include_adult: false, 'primary_release_date.gte': d + '-01-01', 'primary_release_date.lte': (d + 9) + '-12-31' })).results.map(x => mk(x, 'm')).filter(x => x && !S.nope.includes(x.key)).slice(0, 9); } catch (e) {}
    out.push({ h: `The ${d}s · nothing seen yet, start here`, items, miss: true });
  }
  return out;
}
async function factSheet(f, push = true) {
  const c = f.ctx; if (!c) return;
  if (c.open) return openD(c.open);
  if (c.ach) return achSheet(c.ach);
  if (push) pushCur(); else curF = null; cur = curP = null; curF = f; show();
  const body = g => g.filter(x => x.items.length).map(x => `<section class="ffs${x.miss ? ' miss' : ''}"><h3>${esc(x.h)}${x.miss ? '' : ` <small>${x.items.length}</small>`}</h3><div class="${x.miss ? 'row' : 'grid'}">${x.items.map(card).join('')}</div></section>`).join('') || '<p class="meta">Nothing to show here yet.</p>';
  panel.innerHTML = sbar() + `<h2 class="ph">${esc(c.t)}</h2><p class="meta ffq">${f.html}</p>${c.body || ''}<div id="ffb">${c.g ? body(c.g) : c.load ? `<div class="grid">${skel(6)}</div>` : ''}</div>`;
  if (!c.g && c.load) { try { c.g = await c.load(); } catch (e) { c.g = []; } if (curF === f) { const b = $('#ffb'); if (b) b.innerHTML = body(c.g); } }
}
function fillFacts() {
  const el = $('#facts'); if (!el) return;
  funFacts().then(f => { if (!el.isConnected) return; FFL = f; el.innerHTML = f.length ? f.map((x, i) => x.ctx ? `<button class="ff" data-ff="${i}" style="animation-delay:${i * 70}ms"><span class="tgic">${svgI(TI[x.ic] || TI.star)}</span><p>${x.html}</p><span class="ffgo" aria-hidden="true">›</span></button>` : `<div class="ff" style="animation-delay:${i * 70}ms"><span class="tgic">${svgI(TI[x.ic] || TI.star)}</span><p>${x.html}</p></div>`).join('') : '<p class="meta">Mark a few more things as seen and some fun facts will turn up here.</p>'; }).catch(() => { el.innerHTML = ''; });
}

/* ---------- Achievements: sagas finished, awards ticked off, hours clocked ----------
   sets are earned when every title is seen; levelled ones climb through tiers. h = how hard, used to pick the ones worth a fun fact */
const BEST_PIC = [['Gladiator', 2000], ['A Beautiful Mind', 2001], ['Chicago', 2002], ['The Lord of the Rings: The Return of the King', 2003], ['Million Dollar Baby', 2004], ['Crash', 2004], ['The Departed', 2006], ['No Country for Old Men', 2007], ['Slumdog Millionaire', 2008], ['The Hurt Locker', 2008], ['The King\'s Speech', 2010], ['The Artist', 2011], ['Argo', 2012], ['12 Years a Slave', 2013], ['Birdman', 2014], ['Spotlight', 2015], ['Moonlight', 2016], ['The Shape of Water', 2017], ['Green Book', 2018], ['Parasite', 2019], ['Nomadland', 2020], ['CODA', 2021], ['Everything Everywhere All at Once', 2022], ['Oppenheimer', 2023], ['Anora', 2024], ['One Battle After Another', 2025]];
const PALME = [['Dancer in the Dark', 2000], ['The Son\'s Room', 2001], ['The Pianist', 2002], ['Elephant', 2003], ['Fahrenheit 9/11', 2004], ['L\'Enfant', 2005], ['The Wind That Shakes the Barley', 2006], ['4 Months, 3 Weeks and 2 Days', 2007], ['The Class', 2008], ['The White Ribbon', 2009], ['Uncle Boonmee Who Can Recall His Past Lives', 2010], ['The Tree of Life', 2011], ['Amour', 2012], ['Blue Is the Warmest Colour', 2013], ['Winter Sleep', 2014], ['Dheepan', 2015], ['I, Daniel Blake', 2016], ['The Square', 2017], ['Shoplifters', 2018], ['Parasite', 2019], ['Titane', 2021], ['Triangle of Sadness', 2022], ['Anatomy of a Fall', 2023], ['Anora', 2024], ['It Was Just an Accident', 2025]];
const GHIBLI = [['Nausicaä of the Valley of the Wind', 1984], ['Castle in the Sky', 1986], ['My Neighbor Totoro', 1988], ['Grave of the Fireflies', 1988], ['Kiki\'s Delivery Service', 1989], ['Only Yesterday', 1991], ['Porco Rosso', 1992], ['Pom Poko', 1994], ['Whisper of the Heart', 1995], ['Princess Mononoke', 1997], ['My Neighbors the Yamadas', 1999], ['Spirited Away', 2001], ['The Cat Returns', 2002], ['Howl\'s Moving Castle', 2004], ['Tales from Earthsea', 2006], ['Ponyo', 2008], ['Arrietty', 2010], ['From Up on Poppy Hill', 2011], ['The Wind Rises', 2013], ['The Tale of the Princess Kaguya', 2013], ['When Marnie Was There', 2014], ['Earwig and the Witch', 2020], ['The Boy and the Heron', 2023]];
const SAGA_N = { 'sp-infinity': 'The Infinity Saga', 'sp-starwars': 'Star Wars', 'sp-wizarding': 'The Wizarding World', 'sp-alien': 'Alien', 'sp-mi': 'Mission: Impossible', 'sp-middleearth': 'Middle-earth' };
let AC = { v: '', p: null }, ACHL = [];
function achievements() { const v = ver + ':' + featV; if (AC.v === v && AC.p) return AC.p; AC = { v, p: computeAch() }; return AC.p; }
/* every seen title's runtime (series: episodes × episode length), fetched once and cached */
async function runtimes(list) {
  const todo = list.slice(-400);
  await Promise.all(todo.map(async it => { if (MAP['rt:' + it.key] != null) return; try { const r = await api(`/${it.k === 't' ? 'tv' : 'movie'}/${it.id}`); MAP['rt:' + it.key] = it.k === 't' ? (r.number_of_episodes || 0) * (((r.episode_run_time || [])[0]) || (r.last_episode_to_air && r.last_episode_to_air.runtime) || 45) : (r.runtime || 0); } catch (e) {} }));
  saveMap();
  const known = list.map(it => MAP['rt:' + it.key]).filter(x => x != null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) * list.length / known.length / 60) : 0;
}
async function computeAch() {
  const seen = S.seen.map(k => ITEMS[k] || S.items[k]).filter(Boolean), movies = seen.filter(it => it.k === 'm'), series = seen.filter(it => it.k === 't'), out = [];
  if (seen.length < 5) return out;
  const isSeen = x => S.seen.includes(x.key);
  const set = (id, n, ic, items, h, sub, f) => { if (items.length < 3) return; const s = items.filter(isSeen).length; out.push({ id, n, ic, items, s, t: items.length, done: s === items.length, h, sub, f: f || `You've finished all ${items.length} films of <b>${esc(n)}</b>.` }); };
  const resolve = async l => (await Promise.all(l.map(e => spResolve(e).catch(() => null)))).filter(Boolean);
  const fmt = n => n.toLocaleString();
  const lvl = (id, n, ic, v, steps, unit, sub, h) => { const i = steps.filter(x => v >= x).length; out.push({ id, n, ic, v, steps, unit, lv: i, done: i > 0, s: v, t: steps[Math.min(i, steps.length - 1)], next: steps[i], h: i ? h * i : 0, sub }); };
  await Promise.all([
    /* sagas: the long staff-picked ones, plus any 10+ film series from what you've seen */
    ...STAFF.filter(s => SAGA_N[s[1]] && s[4].length >= 7).map(async s => set(s[1], SAGA_N[s[1]], 'link', await resolve(s[4]), s[4].length / 2, s[4].length + ' films')),
    (async () => {
      const cols = {}; movies.forEach(it => { const c = MAP['col:' + it.key]; if (c && c.id) cols[c.id] = c; });
      await Promise.all(Object.values(cols).map(async c => { const parts = await colParts(c).catch(() => []); if (parts.length >= 10) set('col' + c.id, colName(c), 'link', parts, parts.length / 2, parts.length + ' films'); }));
    })(),
    (async () => set('bp', 'Best Picture', 'trophy', await resolve(BEST_PIC), 16, 'Every winner since 2000', 'You\'ve seen <b>every Best Picture winner</b> since 2000.'))(),
    (async () => set('palme', 'Palme d\'Or', 'palm', await resolve(PALME), 18, 'Every winner since 2000', 'You\'ve seen <b>every Palme d\'Or winner</b> since 2000.'))(),
    (async () => set('ghibli', 'Studio Ghibli', 'wand', await resolve(GHIBLI), 11, 'Every feature film', 'You\'ve seen <b>every Studio Ghibli film</b>.'))(),
    /* directors whose whole filmography you've seen (seven films or more) */
    (async () => {
      const { dirs } = await seenCrew(movies);
      await Promise.all(Object.values(dirs).filter(d => d.c >= 7).slice(0, 6).map(async d => {
        try { const films = (await personCredits(d.id, 'Directing')).filter(x => x.k === 'm' && x.y && x.y <= today.slice(0, 4) && (x.vc || 0) >= 80); if (films.length >= 7) set('dir' + d.id, d.n, 'clap', films, films.length / 2, 'Every film', `You've seen <b>every</b> ${esc(d.n)} film. All ${films.length} of them.`); } catch (e) {}
      }));
    })(),
    (async () => lvl('hm', 'Film hours', 'clock', await runtimes(movies), [50, 100, 250, 500, 1000, 2000], 'hours', 'hours of films', 2.5))(),
    (async () => lvl('ht', 'Series hours', 'tv', await runtimes(series), [50, 100, 250, 500, 1000, 2000], 'hours', 'hours of series', 2.5))()
  ]);
  lvl('n', 'Seen it all', 'eye', seen.length, [50, 100, 250, 500, 1000, 2000], 'titles', 'titles seen', 2.5);
  const langs = new Set(seen.map(it => (MAP[featKey(it)] || {}).l || it.lg).filter(Boolean));
  lvl('lang', 'Globetrotter', 'globe', langs.size, [5, 10, 15, 20], 'languages', 'languages', 4); out[out.length - 1].load = async () => byLang(seen);
  const decs = new Set(movies.map(it => Math.floor(+it.y / 10) * 10).filter(d => d >= 1920));
  lvl('dec', 'Time traveller', 'cal', decs.size, [6, 9, 11], 'decades', 'decades since the 1920s', 5); out[out.length - 1].load = () => byDecade(movies);
  return out;
}
/* who directed and starred in the films you've seen (shared by the facts and the achievements) */
let SC = { v: '', p: null };
function seenCrew(movies) {
  const v = ver + ':' + featV; if (SC.v === v && SC.p) return SC.p;
  SC = { v, p: (async () => { const dirs = {}, cast = {}; await Promise.all(movies.slice(-90).map(async it => { try { const c = await filmCrew('m', it.id, it.key); c.d.forEach(([id, n]) => { (dirs[id] = dirs[id] || { id, n, c: 0 }).c++; }); c.c.forEach(([id, n]) => { (cast[id] = cast[id] || { id, n, c: 0 }).c++; }); } catch (e) {} })); return { dirs, cast }; })() };
  return SC.p;
}
const achDetail = a => a.unit ? (a.lv ? `${a.steps[a.lv - 1].toLocaleString()}+ ${a.sub}` : `${a.s.toLocaleString()} of ${a.steps[0].toLocaleString()} ${a.unit}`) : a.done ? `All ${a.t} · ${a.sub}` : `${a.s} of ${a.t} · ${a.sub}`;
const achBar = a => { const f = a.unit ? (a.next ? (a.s - (a.lv ? a.steps[a.lv - 1] : 0)) / (a.next - (a.lv ? a.steps[a.lv - 1] : 0)) : 1) : a.s / a.t; return a.unit && !a.next ? '' : `<i class="achbar"><span style="width:${Math.max(4, Math.min(100, f * 100)).toFixed(0)}%"></span></i>`; };
const achBadge = (a, i, k) => `<button class="ach${a.done ? '' : ' lock'}" data-ach="${i}" style="animation-delay:${k * 50}ms"><span class="achic">${svgI(TI[a.ic] || TI.trophy)}${a.unit && a.lv ? `<em>${a.lv}</em>` : ''}</span><b>${esc(a.n)}</b><small>${esc(achDetail(a))}</small>${a.done && !a.unit ? '' : achBar(a)}</button>`;
function fillAchN() { const el = $('#achn'); if (!el) return; achievements().then(all => { const n = all.filter(a => a.done).length; if (el.isConnected && n) { el.querySelector('b').textContent = n; el.hidden = false; } }).catch(() => {}); }
function fillAch() {
  const el = $('#achr'); if (!el) return;
  achievements().then(all => {
    if (!el.isConnected) return; ACHL = all;
    const got = all.map((a, i) => [a, i]).filter(([a]) => a.done).sort((x, y) => y[0].h - x[0].h);
    const near = all.map((a, i) => [a, i]).filter(([a]) => !a.done && a.s > 0).map(([a, i]) => [a, i, a.unit ? a.s / a.steps[0] : a.s / a.t]).filter(x => x[2] >= .15).sort((x, y) => y[2] - x[2]).slice(0, 10);
    if (!got.length && !near.length) { el.closest('section').remove(); return; }
    el.innerHTML = (got.length ? `<div class="row achrow" tabindex="0">${got.map(([a, i], k) => achBadge(a, i, k)).join('')}</div>` : `<p class="meta pad">Nothing earned yet. You're closest to these.</p>`) +
      (near.length ? `<h3 class="achh pad">Nearly there</h3><div class="row achrow" tabindex="0">${near.map(([a, i], k) => achBadge(a, i, k)).join('')}</div>` : '');
  }).catch(() => { const s = el.closest('section'); if (s) s.remove(); });
}
function achSheet(a) {
  if (!a) return;
  const ctx = a.unit
    ? { t: a.n, load: a.load, body: `<div class="achlv">${a.steps.map((x, j) => `<div class="${j < a.lv ? 'on' : ''}"><span>${svgI(TI[j < a.lv ? 'trophy' : a.ic] || TI.star)}</span><b>${x.toLocaleString()} ${esc(a.unit)}</b>${j === a.lv ? `<small>${(x - a.s).toLocaleString()} to go</small>` : ''}</div>`).join('')}</div>` }
    : { t: a.n, g: [{ h: 'Still to see', items: a.items.filter(x => !S.seen.includes(x.key)) }, { h: 'Seen', items: a.items.filter(x => S.seen.includes(x.key)) }] };
  factSheet({ html: esc(achDetail(a)), ctx });
}

/* ---------- Behaviour signals from Picks ----------
   a long look is a gentle yes, a quick swipe past a gentle no, a trailer watched most of the way a strong yes */
function sig(it, dw) {
  if (!it || !it.key) return; S.sig = S.sig || {};
  const o = S.sig[it.key] || [0, 0]; o[0] = Math.max(-1, Math.min(2, o[0] + dw)); o[1] = Date.now(); S.sig[it.key] = o;
  MAP['si:' + it.key] = packIt(it); saveMap();
  const ks = Object.keys(S.sig); if (ks.length > 500) ks.sort((a, b) => S.sig[a][1] - S.sig[b][1]).slice(0, ks.length - 450).forEach(k => { delete S.sig[k]; delete MAP['si:' + k]; });
  saveQuiet(); learnSoon();
}
let DW = null; /* the card being looked at: { it, t } */
function dwellEnd(how) {
  const d = DW; DW = null; if (!d) return;
  const dt = Date.now() - d.t;
  if (how === 'past') { if (dt < 1300) sig(d.it, -.25); else if (dt > 7000) sig(d.it, dt > 14000 ? .5 : .3); }
}
/* YouTube trailers report how far they've played (the embed's postMessage protocol, no extra script) */
const TRW = new Map(); /* iframe → { it, d, t, opened } */
function trackTrailer(fr, it) {
  if (!fr || !it) return;
  TRW.set(fr, { it, d: 0, t: 0, opened: Date.now() });
  sig(it, .25);
  fr.addEventListener('load', () => { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (e) {} });
}
addEventListener('message', e => {
  if (!/youtube/.test(e.origin || '')) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
  const info = m && m.info; if (!info) return;
  TRW.forEach((v, fr) => { if (fr.contentWindow === e.source) { if (info.duration) v.d = info.duration; if (info.currentTime != null) v.t = Math.max(v.t, info.currentTime); } });
});
function trailerDone(fr) {
  const v = TRW.get(fr); if (!v) return; TRW.delete(fr);
  const frac = v.d ? v.t / v.d : 0, secs = (Date.now() - v.opened) / 1000;
  if (frac > .6 || (!v.d && secs > 70)) sig(v.it, .8); else if (secs < 8 || (v.d && frac < .12)) sig(v.it, -.3);
}
function trailersDone(root) { TRW.forEach((v, fr) => { if (!root || !fr.isConnected || root.contains(fr)) trailerDone(fr); }); }

/* ---------- Tune: type what you're in the mood for ---------- */
const GSYN = { 'sci-fi': 878, scifi: 878, 'science fiction': 878, romcom: [10749, 35], 'rom-com': [10749, 35], horror: 27, scary: 27, funny: 35, comedy: 35, animated: 16, cartoon: 16, anime: 16, thriller: 53, crime: 80, mystery: 9648, war: 10752, western: 37, documentary: 99, doc: 99, family: 10751, kids: 10751, fantasy: 14, romance: 10749, romantic: 10749, action: 28, adventure: 12, history: 36, historical: 36, musical: 10402, music: 10402, drama: 18 };
async function parseTune(text) {
  const out = [], parts = text.toLowerCase().split(/,|;|\band\b|\+/).map(x => x.trim()).filter(Boolean);
  for (const p of parts) {
    const dec = /^(?:the )?(?:19|20)?(\d)0'?s$/.exec(p.replace(/\s/g, ''));
    if (dec) { let y = +dec[1] * 10; y += y >= 30 ? 1900 : 2000; if (/^(?:the)?(19|20)/.test(p.replace(/\s/g, ''))) y = +p.replace(/\D/g, '').slice(0, 4); out.push({ t: 'd', y, n: y + 's' }); continue; }
    if (/^(series|tv|shows?)$/.test(p)) { out.push({ t: 'kind', v: 't', n: 'Series' }); continue; }
    if (/^(films?|movies?)$/.test(p)) { out.push({ t: 'kind', v: 'm', n: 'Films' }); continue; }
    if (/^(short|quick)$/.test(p)) { out.push({ t: 'len', v: 's', n: 'Short' }); continue; }
    if (/^(long|epic)$/.test(p)) { out.push({ t: 'len', v: 'l', n: 'Long' }); continue; }
    const mood = MOODS.find(m => m[0] === p || m[1].toLowerCase() === p);
    const gn = Object.entries(GNAME).find(([, n]) => n.toLowerCase() === p), gs = GSYN[p];
    if (gs || gn) { const ids = gs ? [].concat(gs) : [+gn[0]]; out.push({ t: 'g', ids, n: gn ? gn[1] : p.charAt(0).toUpperCase() + p.slice(1) }); continue; }
    if (mood) { out.push({ t: 'm', ids: mood[2], n: mood[1] }); continue; }
    try {
      const r = await api('/search/keyword', { query: p }), res = r.results || [];
      const hit = res.find(k => k.name.toLowerCase() === p) || res.find(k => k.name.toLowerCase().startsWith(p)) || res[0];
      if (hit) { KWN[hit.id] = hit.name; out.push({ t: 'k', id: hit.id, n: hit.name.charAt(0).toUpperCase() + hit.name.slice(1) }); }
    } catch (e) {}
  }
  return out;
}
const tuneOn = () => (S.tune || []).length > 0;
const tuneLabel = () => (S.tune || []).map(c => c.n).join(' · ');
function tuneQuery() {
  const T = S.tune || [], m = { sort_by: 'vote_count.desc', 'vote_count.gte': 120 };
  const g = T.filter(c => c.t === 'g').flatMap(c => c.ids), md = T.filter(c => c.t === 'm').flatMap(c => c.ids), k = T.filter(c => c.t === 'k').map(c => c.id), d = T.filter(c => c.t === 'd').map(c => c.y), ln = T.find(c => c.t === 'len');
  if (g.length) m.with_genres = [...new Set(g)].join(',');
  else if (md.length) m.with_genres = [...new Set(md)].join('|');
  if (k.length) m.with_keywords = k.join('|');
  if (d.length) { m['primary_release_date.gte'] = Math.min(...d) + '-01-01'; m['primary_release_date.lte'] = (Math.max(...d) + 9) + '-12-31'; }
  if (ln) { m['with_runtime.gte'] = ln.v === 's' ? 0 : 140; m['with_runtime.lte'] = ln.v === 's' ? 99 : 999; }
  const kind = (T.find(c => c.t === 'kind') || {}).v;
  return { m, films: kind !== 't', tv: kind !== 'm' && !ln };
}
/* discover with the tune; series get the same filters translated (keywords carried over) */
function tuned(page) {
  const q = tuneQuery(), base = Object.assign({}, q.m), kw = base.with_keywords; delete base.with_keywords;
  let t = null; if (q.tv) { const tv = tvify(base); if (tv) { t = tv; if (kw) t.with_keywords = kw; t['vote_count.gte'] = 40; } }
  return disc(q.films ? q.m : null, page, t, true);
}
const tuneChips = () => (S.tune || []).map((c, i) => `<button class="tchip" data-untune="${i}" aria-label="Remove ${esc(c.n)}">${esc(c.n)}${I.x}</button>`).join('');
const tuneBar = id => `<form class="tune" data-tuneform><label>${I.edit}<input id="${id}" type="search" placeholder="Tune it: time travel, 90s, funny" autocomplete="off"></label></form><div class="tchips" id="${id}c">${tuneChips()}${tuneOn() ? '<button class="tchip clr" data-untune="all">Clear</button>' : ''}</div>`;
async function addTune(text, from) {
  const add = await parseTune(text); if (!add.length) { flash('Couldn\'t find anything for that'); return; }
  S.tune = [...(S.tune || []), ...add].slice(-6); save(); DK = null;
  afterTune(from);
}
function afterTune(from) {
  if (from === 'picks' && !sheet.hidden) { const c = $('#tpc'); if (c) c.innerHTML = tuneChips() + (tuneOn() ? '<button class="tchip clr" data-untune="all">Clear</button>' : ''); dirty = true; return; }
  if (last === 'home') { route(true); window.scrollTo(0, 0); }
}
function tuneSheet() {
  cur = curP = null; hist = []; show();
  panel.innerHTML = sbar() + `<h2 class="ph">Tune your picks</h2><p class="meta">Type a theme, genre, decade or mood. Picks leans hard into it until you clear it.</p>` + tuneBar('tpq').replace('id="tpqc"', 'id="tpc"');
  setTimeout(() => { const i = $('#tpq'); if (i) i.focus(); }, 300);
}
/* ---------- Tonight's picks on Home: a remembered top 10, refreshed daily ---------- */
const packIt = it => ({ key: it.key, id: it.id, k: it.k, t: it.t, y: it.y, p: it.p, b: it.b || null, g: it.g || [], r: it.r || 0, vc: it.vc || 0, lg: it.lg || '', ov: (it.ov || '').slice(0, 400) });
const saveQuiet = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
async function topTen() {
  const ok = it => it && it.t && kindOk(it) && !S.seen.includes(it.key) && !S.nope.includes(it.key);
  const T = S.top && S.top.day === today && S.top.kind === S.kind ? S.top : null;
  let keep = T ? T.list.filter(t => ok(t.it)) : [];
  keep.forEach(t => { if (!ITEMS[t.it.key]) ITEMS[t.it.key] = Object.assign({}, t.it); });
  if (keep.length >= 10) return keep.slice(0, 10);
  let cand = [];
  const good = it => ok(it) && tier(it) >= 2 && !isNever(it) && !isWatch(it) && passes(it);
  try { cand = (await recs()).slice(0, 100).filter(t => good(t.it)).map(t => ({ it: t.it, why: t.why, s: t.s * .6 + fameScore(t.it) + 1 })); } catch (e) {}
  if (cand.length < 20) {
    const [a, b, c] = await Promise.all([trending().catch(() => []), disc({ sort_by: 'popularity.desc', 'vote_count.gte': 2000, 'vote_average.gte': 7 }, 1, { sort_by: 'popularity.desc', 'vote_count.gte': 500, 'vote_average.gte': 7.5 }).catch(() => []), disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 6000 }, 1, { sort_by: 'vote_average.desc', 'vote_count.gte': 1500 }).catch(() => [])]);
    cand = cand.concat(a.filter(good).map(it => ({ it, why: 'Trending this week.', s: fameScore(it) + prefBoost(it) })), b.filter(good).map(it => ({ it, why: 'Popular and acclaimed.', s: fameScore(it) + prefBoost(it) })), c.filter(good).map(it => ({ it, why: 'One of the all-time greats.', s: fameScore(it) + prefBoost(it) - .3 })));
  }
  /* read the fingerprints of the front-runners so the final order reflects your taste in detail */
  await Promise.race([Promise.all(cand.sort((x, y) => y.s - x.s).slice(0, 24).map(c => fetchFeat(c.it).catch(() => {}))), sleep(2500)]);
  cand.forEach(c => { c.s += tasteScore(c.it) * .9; if (kwNever(c.it)) c.s -= 9; });
  cand.sort((x, y) => y.s - x.s);
  const subs = await Promise.all(cand.slice(0, 30).map(c => firstUnseen(c.it).catch(() => null)));
  for (let i = 0; i < cand.length && keep.length < 10; i++) {
    let { it, why } = cand[i]; const f = subs[i];
    if (f) { if (!ok(f.it) || isWatch(f.it)) continue; it = f.it; why = `Start with the first ${colName(f.c)} film.`; }
    if (!keep.some(k => k.it.key === it.key)) keep.push({ it: packIt(it), why });
  }
  S.top = { day: today, kind: S.kind, list: keep }; saveQuiet();
  return keep;
}

/* ---------- routing + events ---------- */
let last = '', lastKey = '', ready = Promise.resolve();
async function route(force) {
  if (!S.token) { last = 'setup'; setTabs(''); return setup(); }
  let v = (location.hash || '#home').slice(1); if (v === 'library') v = 'you'; if (v === 'edithome') v = 'home'; if (v === 'browse' || v === 'foryou' || v === 'you/lists') { v = v === 'you/lists' ? 'list/seen' : 'discover'; history.replaceState(null, '', '#' + v); }
  const [base, sub0] = v.split('/'); const sub = sub0 ? decodeURIComponent(sub0) : sub0;
  let r = ['home', 'discover', 'watch', 'list', 'you', 'picks', 'welcome', 'row', 'pl'].includes(base) ? base : 'home';
  if (needsSetup() && r !== 'you') r = 'welcome';
  if (r !== 'welcome') document.body.classList.remove('onb');
  const rk = r + '/' + (r === 'you' || r === 'row' || r === 'list' || r === 'pl' ? sub || '' : '');
  if (rk === lastKey && !force) return;
  const y = rk === lastKey ? window.scrollY : 0; if (rk !== lastKey) YSHOW = 40; last = r; lastKey = rk; if (r === 'list') LSUB = sub || ''; setTabs(r === 'row' ? ((findDef(sub) || {}).back === '#watch' ? 'watch' : (findDef(sub) || {}).back ? 'you' : 'home') : r === 'list' ? 'you' : r === 'pl' ? 'watch' : r);
  document.body.classList.toggle('pdz', r === 'watch' || r === 'list');
  if (r !== 'picks') { const dk = $('#deck'); if (dk) dk.remove(); document.body.classList.remove('decking'); }
  try { await ready; } catch (e) { if (e.auth) { S.token = ''; save(); return setup('TMDB rejected the saved token. Paste a new one.'); } view.innerHTML = `<div class="pad">${errBox(e)}</div>`; ready = loadGenres(); return; }
  LOAD.clear(); io.disconnect();
  if (pd) { if (pd.g) pd.g.remove(); if (pd.lab) pd.lab.remove(); pd = null; document.documentElement.classList.remove('dragging'); }
  ({ home, discover, pl: () => plPage(sub || ''), watch: watchPage, list: () => listPage(sub || ''), you: () => you(sub || ''), row: () => rowPage(sub), picks: deck, welcome: onboard })[r]();
  if (r !== 'picks') requestAnimationFrame(() => fitText(view));
  window.scrollTo(0, y);
}
function setTabs(r) { document.querySelectorAll('#tabs a').forEach(a => { if (a.dataset.tab === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
const EYE_ON = '<svg class="i" viewBox="0 0 24 24"><path d="M2.5 12Q12 3.5 21.5 12Q12 20.5 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>', EYE_OFF = '<svg class="i" viewBox="0 0 24 24"><path d="M2.5 12Q12 3.5 21.5 12Q12 20.5 2.5 12Z"/><path d="M4 20L20 4"/></svg>';
function syncTop() { hideBtn.setAttribute('aria-checked', String(!!S.hide)); hideBtn.innerHTML = S.hide ? EYE_OFF : EYE_ON; document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === (S.kind || '')))); }
let flashT = 0;
function flash(msg) { let f = $('#flash'); if (!f) { f = document.createElement('div'); f.id = 'flash'; f.className = 'flash'; document.body.appendChild(f); } f.textContent = msg; requestAnimationFrame(() => f.classList.add('on')); clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('on'), 1800); }
/* the header slides away while you scroll down and comes back as soon as you scroll up */
let lastSY = 0, topT = 0; addEventListener('scroll', () => { if (topT) return; topT = requestAnimationFrame(() => { topT = 0; const y = scrollY, t = $('#top'); if (!t) return; if (y > lastSY + 6 && y > 90 && !document.documentElement.classList.contains('dragging')) t.classList.add('away'); else if (y < lastSY - 6 || y < 90) t.classList.remove('away'); lastSY = y; }); }, { passive: true });
function goDiscover(patch) {
  D = Object.assign(freshD(), patch);
  if (!sheet.hidden) { sheet.hidden = true; document.body.classList.remove('lock'); cur = curP = null; hist = []; dirty = false; }
  if (location.hash === '#discover') route(true); else location.hash = 'discover';
  window.scrollTo(0, 0);
}
hideBtn.addEventListener('click', () => { S.hide = !S.hide; save(); syncTop(); flash(S.hide ? 'Hiding what you\'ve seen' : 'Showing everything, seen included'); route(true); });

function sheetLists(key) {
  const it = ITEMS[key]; if (!it) return;
  panel.querySelectorAll('.btns.acts').forEach(el => { el.innerHTML = actBtns(it); });
  const hb = panel.querySelector('.hidbar'); if (hb) hb.remove();
  const sb = panel.querySelector('.sbar'); if (sb && S.nope.includes(key)) sb.insertAdjacentHTML('afterend', hidBar(key));
}
document.addEventListener('click', e => {
  if (POP && !e.target.closest('.pop') && !e.target.closest('[data-swap]')) { closePop(); e.preventDefault(); return; } /* a tap outside only closes the menu */
  const t = e.target.closest('button,a'); if (!t) return; const ds = t.dataset;
  if (ds.close !== undefined) return closeD();
  if (ds.dk) return deckAct(ds.dk);
  if (ds.go) { location.hash = ds.go; return; }
  if (ds.rpmore !== undefined) { if (RP) { RP.page++; t.disabled = true; t.textContent = 'Loading…'; rowMore(); } return; }
  if (ds.unhide) {
    if (S.nope.includes(ds.unhide) && ITEMS[ds.unhide]) toggle('nope', ds.unhide);
    if (!sheet.hidden) { dirty = true; sheetLists(ds.unhide); return; }
    return refreshYou();
  }
  if (ds.fsheet !== undefined) return filterSheet();
  if (ds.htab) return switchHome(ds.htab);
  if (ds.plnew !== undefined) { const p = plCreate('New playlist'); location.hash = 'pl/' + p.id; return; }
  if (ds.plsheet) return plSheet(ds.plsheet);
  if (ds.pltog) { const p = plOwn(ds.pltog), k = ds.key; if (!p) return; if (p.it.some(x => x.key === k)) plRemove(p, k); else plAdd(p, ITEMS[k]); const on = p.it.some(x => x.key === k); t.setAttribute('aria-pressed', String(on)); t.querySelector('.tbd').innerHTML = on ? I.check : I.plus; t.querySelector('small').textContent = `${p.it.length} title${p.it.length === 1 ? '' : 's'}`; dirty = true; return; }
  if (ds.plqueue !== undefined) { if (PLV) plQueueAll(PLV.p); return; }
  if (ds.plshare !== undefined) { if (PLV && PLV.own) plShareSheet(PLV.p); return; }
  if (ds.plvis) { const p = PLV && PLV.p; if (!p) return; p.vis = ds.plvis; plTouch(p); publish(p); dirty = true; return plShareSheet(p); }
  if (ds.plsend) { const u = ds.plsend, p = PLV && PLV.p; if (navigator.share) navigator.share({ title: p ? p.t : 'Playlist', text: p ? `${p.t} on SeenItAll` : '', url: u }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => flash('Link copied')); return; }
  if (ds.pldel !== undefined) { if (!t.dataset.armed) { t.dataset.armed = '1'; t.textContent = 'Tap again to delete'; return; } if (PLV) plDelete(PLV.p); location.hash = 'watch'; return; }
  if (ds.plsave !== undefined) { const p = PLV && PLV.p; if (!p) return; if (plSavedOf(p.id)) { S.plSaved = S.plSaved.filter(x => x.id !== p.id); flash('Removed from your playlists'); } else { S.plSaved = [{ id: p.id, t: p.t, n: p.n || '', it: p.it, u: Date.now() }, ...(S.plSaved || [])]; flash('Saved to your playlists'); } save(); return route(true); }
  if (ds.plcopy !== undefined) { const p = PLV && PLV.p; if (!p) return; const c = plCreate(p.t, p.it); c.d = p.d || ''; save(); flash('Copied. This one is yours to change'); location.hash = 'pl/' + c.id; return; }
  if (ds.plrm) { const p = PLV && PLV.own && PLV.p; if (!p) return; const row = t.closest('.plr'); plRemove(p, ds.plrm); if (row) { row.style.transition = 'opacity .3s ease, transform .4s cubic-bezier(.22,.9,.24,1)'; row.style.opacity = '0'; row.style.transform = 'translateX(-30px)'; setTimeout(() => { row.remove(); renumber(); }, 320); } return; }
  if (ds.pladd) { const p = PLV && PLV.own && PLV.p, it = ITEMS[ds.pladd]; if (!p || !it) return; if (p.it.some(x => x.key === it.key)) plRemove(p, it.key); else plAdd(p, it); const on = p.it.some(x => x.key === it.key); t.setAttribute('aria-pressed', String(on)); t.innerHTML = on ? I.check : I.plus; const l = $('#pll'); if (l) { l.innerHTML = p.it.map((x, i) => plRow(x, i, true)).join(''); } plHeadSync(); return; }
  if (ds.google !== undefined) return googleIn();
  if (ds.syncnow !== undefined) return syncNow(false);
  if (ds.vis) return setVisibility(ds.vis);
  if (ds.signout !== undefined) return signOut();
  if (ds.untune !== undefined) { S.tune = ds.untune === 'all' ? [] : (S.tune || []).filter((c, i) => i !== +ds.untune); save(); DK = null; return afterTune(sheet.hidden ? '' : 'picks'); }
  if (ds.wheel !== undefined) return wheelSheet();
  if (ds.focus) { const f = $('#' + ds.focus); if (f) f.focus(); return; }
  if (ds.noop !== undefined) return;
  if (ds.pkswap !== undefined) return pkSwap(t.closest('.pk'));
  if (ds.fclear !== undefined) { D = freshD(); D.q = ($('#q') || {}).value || ''; const fl = $('#fl'); if (fl) fl.innerHTML = filtersHTML(); panel.querySelectorAll('[data-sortv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sortv === D.sort))); discBody(); return; }
  if (ds.sortv) { D.sort = ds.sortv; D.page = 1; panel.querySelectorAll('[data-sortv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sortv === D.sort))); discBody(); return; }
  if (ds.tile) { for (const r of tileRows()) { const tl = r[3].find(x => x.id === ds.tile); if (tl) return goDiscover(tl.f); } return; }
  if (ds.eye) return eyeRow(ds.eye);
  if (ds.rmrow) return removeRow(ds.rmrow);
  if (ds.swapto) return swapRow(ds.swapfrom, ds.swapto);
  if (ds.swaprnd) return swapRow(ds.swaprnd);
  if (ds.sugno) return sugKeep(ds.sugno);
  if (ds.swap) return swapPop(ds.swap, t);
  if (ds.atab) return addTab(ds.atab);
  if (ds.addrow !== undefined) return addRowSheet();
  if (ds.addid) return addRow(ds.addid);
  if (ds.why) return nopeWhy(ds.why);
  if (ds.lact) { listAct(ds.lact, ds.id); return refreshYou(); }
  if (ds.ymore !== undefined) { YSHOW += 60; return refreshYou(); }
  if (ds.lowres !== undefined) { S.lowres = ds.lowres === '1'; save(); return refreshYou(); }
  if (ds.start) { S.start = ds.start; save(); return refreshYou(); }
  if (ds.resethome !== undefined) { S.home = null; save(); const m = $('#setmsg'); if (m) m.textContent = 'Home is back to the default layout.'; return; }
  if (ds.ob) return obAct(ds.ob);
  if (ds.obt) return obCycle(ds.obt, t);
  if (ds.obrank) { const i = OB.rank.indexOf(ds.obrank); if (i >= 0) OB.rank.splice(i, 1); else if (OB.rank.length < 5) OB.rank.push(ds.obrank); return onboard(); }
  if (ds.obkind !== undefined) { S.kind = ds.obkind; save(); syncTop(); return onboard(); }
  if (ds.redo !== undefined) { OB = null; location.hash = 'welcome'; return; }
  if (ds.gp || ds.kp || ds.mood || ds.era || ds.len !== undefined || ds.subs !== undefined || ds.svc || ds.svcmode || ds.theme || ds.accent) return tasteAct(ds);
  if (ds.act) {
    toggle(ds.act, ds.id); dirty = true;
    if (!sheet.hidden) { sheetLists(ds.id); return; }
    if (ds.qa !== undefined) { if (last === 'list') { dirty = false; return route(true); } qaList($('#qa') ? $('#qa').value : ''); dirty = false; return; }
    dirty = false; return route(true);
  }
  if (ds.ff) return factSheet(FFL[+ds.ff]);
  if (ds.ach) return achSheet(ACHL[+ds.ach]);
  if (ds.open) return openD(ds.open);
  if (ds.person) return openP(ds.person, ds.pn || '');
  if (ds.back !== undefined) return goBack();
  if (ds.trailer) { t.outerHTML = `<iframe class="trf" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ds.trailer)}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; const fr = panel.querySelector('iframe.trf'); if (fr && cur && ITEMS[cur]) trackTrailer(fr, ITEMS[cur]); return; }
  if (ds.fav) {
    toggleFav(ds.fav, ds.fn, ds.fd, ds.fp);
    if (!sheet.hidden) { dirty = true; t.setAttribute('aria-pressed', String(isFav(ds.fav))); t.innerHTML = I.star + (isFav(ds.fav) ? 'In your favourites' : 'Add to favourites'); return; }
    if (ds.pq !== undefined) { syncFavBtns(); flash(isFav(ds.fav) ? ds.fn + ' added to your people' : ds.fn + ' removed'); return; }
    return route(true);
  }
  if (ds.kind !== undefined) { S.kind = ds.kind; pickIx = 0; save(); syncTop(); route(true); window.scrollTo(0, 0); return; }
  if (ds.shuf !== undefined) { pickIx++; return fillHero(); }
  if (ds.sc) { const row = t.closest('.sh').querySelector('.row'); row.scrollBy({ left: +ds.sc * row.clientWidth * .85, behavior: 'smooth' }); return; }
  if (ds.cat) return goDiscover({ cat: ds.cat });
  if (ds.fr) return goDiscover({ fr: ds.fr });
  if (ds.gen) return goDiscover({ gen: ds.gen });
  if (ds.col) { const f = ['col' + ds.col, ds.cn, '', []]; MAP['fr:col' + ds.col] = { co: [], col: [+ds.col], kw: [] }; FRM[f[0]] = f; return goDiscover({ fr: f[0] }); }
  if (ds.jump) { const el = document.getElementById(ds.jump); if (el) el.scrollIntoView({ behavior: 'smooth' }); return; }
  if (ds.f) { D[ds.f] = D[ds.f] === ds.v ? '' : ds.v; if (ds.f === 'cat' && D.cat) { D.fr = ''; } if (ds.f === 'fr' && D.fr) { D.cat = ''; } D.page = 1; const fl = $('#fl'); if (fl) { const sl = [...fl.querySelectorAll('.chips')].map(c => c.scrollLeft); fl.innerHTML = filtersHTML(); fl.querySelectorAll('.chips').forEach((c, i) => { c.scrollLeft = sl[i] || 0; }); } discBody(); return; }
  if (ds.more !== undefined) { D.page++; t.disabled = true; t.textContent = 'Loading…'; return results(true); }
  if (ds.clear !== undefined) { D = freshD(); return discover(); }
  if (ds.showseen !== undefined) { S.hide = false; save(); syncTop(); return results(); }
  if (ds.lib) { S.lib = ds.lib; YSHOW = 40; save(); return refreshYou(); }
  if (ds.imp !== undefined) { const v = $('#imp').value; if (v.trim()) runImport(v); return; }
  if (ds.exp !== undefined) { const ta = $('#exp'), m = $('#expmsg'); const fb = () => { ta.focus(); ta.select(); if (m) m.textContent = 'Selected. Copy it with your device\'s copy option.'; }; if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(() => { if (m) m.textContent = 'Copied. Now paste it into Library on your other device.'; }, fb); else fb(); return; }
  if (ds.tok !== undefined) { S.token = ''; memo.clear(); save(); return route(true); }
  if (ds.wipe !== undefined) {
    if (t.dataset.armed) { if (ME && SB) { SB.auth.signOut().catch(() => {}); ME = null; PROF = null; setBase(null); } const tok = S.token, reg = S.region; S = { token: tok, region: reg, seen: [], loved: [], watch: [], nope: [], fav: [], items: {}, hide: true, kind: '', lib: 'watch', start: S.start, deckHint: S.deckHint, moods: [], gpref: {}, eras: [], len: '', subs: true, svc: ['any'], svcMode: 'prefer', home: null, theme: S.theme, acc: S.acc, auto: null, autoSeen: [], nopeWhy: {}, queue: [], fav10: [], lay: {}, sig: {}, kpref: {}, tune: [], pl: [], plSaved: [], lowres: S.lowres, onboarded: false }; DK = null; OB = null; save(); syncTop(); return route(true); }
    t.dataset.armed = '1'; t.textContent = 'Tap again to clear everything'; return;
  }
});
sheet.addEventListener('click', e => { if (e.target === sheet) closeD(); });
document.addEventListener('submit', e => {
  const nf = e.target.closest('[data-plnewform]');
  if (nf) { e.preventDefault(); const n = ($('#plnn') || {}).value || ''; const p = plCreate(n.trim() || 'New playlist'); plAdd(p, ITEMS[nf.dataset.key]); flash(`Added to ${p.t}`); dirty = true; return goBack(); }
  if (e.target.closest('[data-acform]')) { e.preventDefault(); return sendLink(($('#acem') || {}).value || ''); }
  if (e.target.closest('[data-unform]')) { e.preventDefault(); return saveUsername(($('#unq') || {}).value, ($('#dnq') || {}).value); }
});
document.addEventListener('submit', e => { const f = e.target.closest('[data-tuneform]'); if (!f) return; e.preventDefault(); const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.blur(); i.value = ''; addTune(v, sheet.hidden ? '' : 'picks'); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden) return closeD();
  if (last !== 'picks' || !sheet.hidden || !DK || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); deckMove(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'ArrowRight') deckAct('watch');
  else if (e.key === 'ArrowLeft') deckAct('nope');
  else if (e.key === ' ') { e.preventDefault(); deckAct('trailer'); }
});
window.addEventListener('hashchange', () => route());
let pxT = 0; addEventListener('scroll', () => { if (pxT || last !== 'home') return; pxT = requestAnimationFrame(() => { pxT = 0; const h = $('#hero'); if (h) h.style.setProperty('--py', Math.min(120, scrollY * .22).toFixed(1) + 'px'); }); }, { passive: true });
/* another tab or the installed app saved. Take its lists quietly; never reload while you're looking at this one */
let OTHER = false;
window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  if (document.hidden) OTHER = true;
  try { const n = JSON.parse(e.newValue); SYNC_LISTS.concat(['items', 'sig', 'pl', 'plSaved']).forEach(k => { if (n[k] !== undefined) S[k] = n[k]; }); ver++; } catch (x) {}
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && OTHER && last !== 'picks') { OTHER = false; route(true); } });

applyLook(); syncTop();
/* ?debug in the address shows which touch signals the phone sends (for fixing gestures) */
if (/debug/.test(location.search)) {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;z-index:99;left:6px;top:6px;max-width:80vw;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.82);color:#7f7;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre';
  document.body.appendChild(box); const log = []; let mv = 0, pm = 0, t0 = 0;
  const put = t => { log.push(t); if (log.length > 16) log.shift(); box.textContent = 'v' + VER + '\n' + log.join('\n'); };
  const ms = () => (Date.now() - t0) + 'ms';
  addEventListener('touchstart', e => { t0 = Date.now(); mv = pm = 0; put('touchstart ' + (e.target.className || e.target.tagName)); }, { capture: true, passive: true });
  addEventListener('touchmove', e => { if (++mv % 5 === 1) put('touchmove #' + mv + ' ' + ms() + ' cancelable=' + e.cancelable + (pd ? ' pd:' + (pd.live ? 'live' : 'wait') : '')); }, { capture: true, passive: true });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && ++pm % 5 === 1) put('pointermove #' + pm + ' ' + ms()); }, { capture: true, passive: true });
  ['touchend', 'touchcancel', 'pointercancel', 'contextmenu', 'dragstart', 'selectstart', 'click'].forEach(n => addEventListener(n, () => put(n + ' ' + ms() + (pd ? ' pd:' + (pd.carry ? 'carry' : pd.live ? 'live' : 'wait') : '')), { capture: true, passive: true }));
  put('ready');
}
if (sbStored() || /[?&]code=/.test(location.search)) sbLoad().catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (ME) syncNow(true); else if (SB && sbStored()) SB.auth.getSession().then(r => { if (r.data && r.data.session) onAuth(r.data.session, 'SIGNED_IN'); }); });
if (S.token) { ready = loadGenres(); ready.then(() => setTimeout(learnTaste, 3500)).catch(() => {}); }
if (S.token && !location.hash && S.start !== 'home') history.replaceState(null, '', '#picks');
route(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
