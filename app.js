'use strict';
/* SeenItAll: film and TV discovery on top of TMDB, plus hand-curated themed shelves (data.js).
   Everything personal (lists, favourites, token) is stored in this browser's localStorage. */
(() => {
const API = 'https://api.themoviedb.org/3', IMG = 'https://image.tmdb.org/t/p/';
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
S = Object.assign({ token: '', region: 'GB', seen: [], loved: [], watch: [], nope: [], fav: [], items: {}, hide: true, kind: '', lib: 'watch', start: 'picks', deckHint: false }, S && typeof S === 'object' ? S : {});
let MAP = {}; try { MAP = JSON.parse(localStorage.getItem(MKEY)) || {}; } catch (e) {}
let ver = 0;
const save = () => { ver++; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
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
 ['bucket','Bucket list','The ones people mean when they say you have to',has('bucket')],
 ['sleeper','Sleeper hits','Small releases that found their audience later',has('sleeper')],
 ['kr','Korean cinema','Twisty, genre-bending and rarely predictable',f=>f.c==='KR'],
 ['dread','Slow-burn dread','Actual horror, patiently built',f=>f.g.includes('horror')&&f.tags.includes('slow')],
 ['cult','Cult classics','Loved loudly by the people who found them',has('cult')],
 ['short','Under 95 minutes','For when it is already late',f=>f.k==='m'&&f.r<95],
 ['mind','Mind-benders','You will want to talk about these afterwards',has('mind')],
 ['oz','Australia and New Zealand','Outback dread, suburban crime, deadpan comedy',f=>f.reg==='Australia & NZ'],
 ['neon','Neon noir','Night streets and bad decisions',has('neon')],
 ['under','Underrated','Better than their reputation',has('under')],
 ['sad','Quietly devastating','Bring tissues, not explosions',has('sad')],
 ['heist','Heists and cons','Plans, double-crosses and getaways',has('heist')],
 ['folk','Folk horror','Old rituals in remote places',has('folk')],
 ['uk','British and Irish','From kitchen-sink to country-pub hitmen',f=>f.reg==='UK & Ireland'],
 ['room','Trapped in one place','One room, one train, one car',has('room')],
 ['night','Over a single night','Everything changes before sunrise',has('night')],
 ['debut','Astonishing debuts','First features that arrived fully formed',has('debut')],
 ['jp','Japanese essentials','Ozu to anime to J-horror',f=>f.c==='JP'],
 ['feel','Feel-good, not dumb','Warm without being soppy',has('feel')],
 ['pretty','Gorgeous to look at','Pause on any frame',has('pretty')],
 ['latam','Latin American cinema','Mexico City, Rio and Buenos Aires',f=>f.reg==='Latin America'],
 ['euro','European cinema','Scandinavian chills to Italian classics',f=>f.reg==='Europe'],
 ['road','Outback and open road','Long roads, wide skies, nowhere to hide',has('road')],
 ['old','Before 1970','Old films that still hit hard',f=>f.y<1970],
 ['cheap','Made for pocket change','Big ideas, tiny budgets',has('cheap')],
 ['revenge','Revenge stories','Served cold, mostly',has('revenge')],
 ['tv','Series worth the commitment','Worth giving up a few weekends for',f=>f.k==='t'],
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
 cards:'<svg class="i" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="16" rx="2"/><path d="M9 21h6"/></svg>'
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
  const it = { key: k + ':' + x.id, id: x.id, k, t: x.title || x.name || '', y: (x.release_date || x.first_air_date || '').slice(0, 4), p: x.poster_path || null, b: x.backdrop_path || null, g: x.genre_ids || (x.genres || []).map(g => g.id), r: x.vote_average || 0, vc: x.vote_count || 0, ov: x.overview || '' };
  const old = ITEMS[it.key]; ITEMS[it.key] = old ? Object.assign(old, it) : it;
  return ITEMS[it.key];
}
const snap = it => ({ key: it.key, id: it.id, k: it.k, t: it.t, y: it.y, p: it.p, b: it.b || null, g: it.g || [], r: it.r || 0 });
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
async function disc(m, page = 1, t) {
  const kind = S.kind, jobs = [];
  if (kind !== 't' && m) jobs.push(api('/discover/movie', Object.assign({ include_adult: false, page }, m)).then(r => r.results.map(x => mk(x, 'm'))));
  const tp = t === undefined ? tvify(m) : t;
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
const visible = list => list.filter(it => it && it.t && kindOk(it) && !isNope(it) && !(S.hide && isSeen(it)));
function toggle(kind, key) {
  const it = ITEMS[key]; if (!it) return;
  const on = !S[kind].includes(key);
  const rm = k => { S[k] = S[k].filter(x => x !== key); };
  if (on) { S[kind].push(key); if (kind === 'loved' && !S.seen.includes(key)) S.seen.push(key); if (kind !== 'watch') rm('watch'); if (kind === 'watch') { rm('seen'); rm('loved'); rm('nope'); } }
  else { rm(kind); if (kind === 'seen') rm('loved'); }
  if (S.seen.includes(key) || S.watch.includes(key) || S.nope.includes(key)) S.items[key] = snap(it); else delete S.items[key];
  save();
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
  const img = it.p ? `<img src="${IMG}w342${esc(it.p)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('hi');this.remove()">` : '';
  return `<div class="p m${h % 4}${img ? ' hi' : ''}" style="--a:${pal[0]};--b:${pal[1]};--c:${pal[2]};--ang:${150 + h % 50}deg">${img}<span class="pc">${esc(it.y || '')}</span>${bd ? '<span class="bd">' + bd + '</span>' : ''}<span class="pt">${esc(it.t)}</span></div>`;
}
const card = it => `<button class="cd" data-open="${esc(it.key)}" aria-label="${esc(it.t)}${it.y ? ', ' + esc(it.y) : ''}">${poster(it)}<span class="cm">${esc(it.y || '')}${it.r ? ` · <b>${it.r.toFixed(1)}</b>` : ''}${it.k === 't' ? ' · Series' : ''}</span></button>`;
const skel = n => '<div class="sk"></div>'.repeat(n);
const head = (id, title, sub, more) => `<div class="shh"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${more ? `<button class="lnk" ${more}>See all</button>` : ''}<button class="arr" data-sc="-1" aria-label="Scroll left">${I.l}</button><button class="arr" data-sc="1" aria-label="Scroll right">${I.r}</button></div>`;

const LOAD = new Map(); let lid = 0;
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const f = LOAD.get(e.target.id); LOAD.delete(e.target.id); if (f) f(e.target); } }), { rootMargin: '700px 0px' });
const arm = root => root.querySelectorAll('[data-lazy]').forEach(el => io.observe(el));

function lazyShelf(title, sub, loader, more, min = 4, id) {
  id = id || 'ls' + (++lid);
  LOAD.set(id, async el => {
    try {
      const items = visible(await loader());
      if (items.length < min) { el.remove(); return; }
      el.querySelector('.row').innerHTML = items.slice(0, 30).map(card).join('');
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
  await Promise.all(seeds.map(async s => { try { (await recsFor(s)).forEach((it, i) => add(it, 1 + (20 - i) / 20, `Because you ${verb} ${s.t}.`, 1 + (20 - i) / 20)); } catch (e) {} }));
  await Promise.all(S.fav.slice(0, 8).map(async f => { try { (await personCredits(f.id, f.d)).slice(0, 20).forEach((it, i) => add(it, 1.6 - i / 40, `Because ${f.n} is one of your favourites.`, 5)); } catch (e) {} }));
  /* genres the user keeps rejecting count against a title */
  const ng = {}; S.nope.forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { ng[g] = (ng[g] || 0) + 1; }); });
  return [...tally.values()].filter(t => !S.seen.includes(t.it.key) && !S.nope.includes(t.it.key))
    .map(t => { t.s -= (t.it.g || []).reduce((a, g) => a + (ng[g] >= 2 ? Math.min(ng[g], 6) * 0.08 : 0), 0); return t; })
    .sort((a, b) => b.s - a.s || b.it.r - a.it.r);
}
function genreAff() {
  const c = {};
  S.seen.forEach(k => { const it = S.items[k]; if (it) (it.g || []).forEach(g => { c[g] = (c[g] || 0) + (S.loved.includes(k) ? 2 : 1); }); });
  return Object.entries(c).filter(e => e[1] >= 3 && GNAME[e[0]]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => +e[0]);
}

function home() {
  const loved = S.loved.map(k => S.items[k]).filter(Boolean).reverse(), aff = genreAff();
  const because = s => lazyShelf('Because you loved ' + s.t, 'From people who loved it too', () => recsFor(s));
  const gShelf = g => lazyShelf(GNAME[g], 'One of your most-watched genres', () => genreDisc(g), `data-gen="${g}"`);
  const live = {
    gems: () => lazyShelf('Hidden gems', 'Highly rated, not widely seen', () => disc({ sort_by: 'vote_average.desc', 'vote_average.gte': 7.3, 'vote_count.gte': 200, 'vote_count.lte': 1500 })),
    fresh: () => lazyShelf('New and acclaimed', 'Well reviewed from the last 12 months', () => disc({ sort_by: 'popularity.desc', 'primary_release_date.gte': yearAgo, 'primary_release_date.lte': today, 'vote_average.gte': 7, 'vote_count.gte': 80 })),
    greats: () => lazyShelf('All-time greats you haven\'t seen', 'The most loved titles on TMDB', () => Promise.all([disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 8000 }, 1, { sort_by: 'vote_average.desc', 'vote_count.gte': 3000 }), disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 8000 }, 2, { sort_by: 'vote_average.desc', 'vote_count.gte': 3000 })]).then(a => a.flat())),
    fav: () => S.fav.length ? lazyShelf('From your favourite people', S.fav.slice(0, 3).map(f => f.n).join(', ') + (S.fav.length > 3 ? ' and more' : ''), async () => interleave(await Promise.all(S.fav.map(f => personCredits(f.id, f.d).catch(() => [])))), '', 2) : ''
  };
  let h = `<section class="hero" id="hero"><div class="sk" style="grid-area:p"></div><div class="hh"><span class="eyb">Tonight's picks</span><h1>Finding something…</h1></div></section>`;
  h += `<section class="sh" id="morepicks" hidden>${head('', 'The rest of tonight\'s top 10', 'Your best picks, saved and refreshed every day', 'data-go="picks"')}<div class="row" tabindex="0"></div></section>`;
  h += lazyShelf('Trending this week', 'What everyone is watching right now', trending);
  SH.forEach((s, i) => {
    if (i === 1 && loved[0]) h += because(loved[0]);
    if (i === 1) h += live.gems();
    if (i === 3) h += live.fav();
    if (i === 5 && aff[0] != null) h += gShelf(aff[0]);
    if (i === 7) h += live.fresh();
    if (i === 9 && loved[1]) h += because(loved[1]);
    if (i === 12 && aff[1] != null) h += gShelf(aff[1]);
    if (i === 15 && loved[2]) h += because(loved[2]);
    if (i === 18 && aff[2] != null) h += gShelf(aff[2]);
    if (i === 21) h += live.greats();
    h += curShelf(s[1], s[2], CUR.filter(s[3]), `data-cat="${s[0]}"`);
  });
  h += `<p class="foot pad">Themed rows are hand-picked. Everything else is live from TMDB.</p>`;
  view.innerHTML = h; arm(view); fillHero();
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
  if (it.b) el.style.setProperty('--img', `url("${IMG}w780${it.b}")`);
  el.innerHTML = `<button data-open="${esc(it.key)}" aria-label="${esc(it.t)}">${poster(it)}</button><div class="hh"><span class="eyb">Tonight's picks · #1</span><h1>${esc(it.t)}</h1><p class="meta">${esc(meta)}</p></div><div class="hb"><p class="log ov">${esc(it.ov || '')}</p><p class="meta" style="margin:-6px 0 14px">${esc(why || '')}</p><div class="btns"><button class="b pri" data-open="${esc(it.key)}">Details</button><button class="b" data-act="watch" data-id="${esc(it.key)}" aria-pressed="${isWatch(it)}">${I.plus}Watchlist</button><button class="b" data-act="nope" data-id="${esc(it.key)}">${I.x}Not interested</button><a class="b" href="#picks">${I.cards}Open Picks</a></div></div>`;
}

function browse() {
  const gl = S.kind === 't' ? GENRES.t : GENRES.m;
  let h = `<div class="pad"><h1 class="ttl">Browse</h1><p class="meta">Every genre, studio and franchise. The genres you watch most also appear on Home.</p>
  <h2 class="bh">Genres</h2><div class="chips wrap">${gl.map(g => `<button class="ch" data-jump="g-${g.id}">${esc(g.name)}</button>`).join('')}</div>
  ${S.kind === 't' ? '' : `<h2 class="bh">Studios and franchises</h2><div class="chips wrap">${FR.map(f => `<button class="ch" data-jump="s-${f[0]}">${esc(f[1])}</button>`).join('')}</div>`}</div>`;
  gl.forEach(g => { h += lazyShelf(g.name, '', () => genreDisc(g.id), `data-gen="${g.id}"`, 4, 'g-' + g.id); });
  if (S.kind !== 't') {
    h += `<div class="pad"><h2 class="bh" style="margin-top:36px">Studios and franchises</h2><p class="meta">Franchises run in release order.</p></div>`;
    FR.forEach(f => { h += lazyShelf(f[1], f[2], () => frItems(f), `data-fr="${f[0]}"`, 2, 's-' + f[0]); });
  }
  view.innerHTML = h; arm(view);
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
function discover() {
  view.innerHTML = `<div class="pad"><h1 class="ttl">Discover</h1><div class="search"><label for="q">${I.search}<input id="q" type="search" placeholder="Title, director or actor" autocomplete="off" value="${esc(D.q)}"></label><select id="sort" aria-label="Sort">${[['popularity.desc', 'Popular'], ['vote_average.desc', 'Top rated'], ['primary_release_date.desc', 'Newest'], ['primary_release_date.asc', 'Oldest']].map(o => `<option value="${o[0]}"${D.sort === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></div>
  <div id="ppl"></div><div id="fl">${filtersHTML()}</div><div id="res"></div></div>`;
  const q = $('#q');
  q.addEventListener('input', debounce(() => { D.q = q.value; D.page = 1; results(); }, 350));
  $('#sort').addEventListener('change', e => { D.sort = e.target.value; D.page = 1; results(); });
  results();
}
let rq = 0;
async function results(append) {
  const my = ++rq, res = $('#res'); if (!res) return;
  if (!append) { Dres = []; Ddone = false; res.innerHTML = `<div class="grid" style="margin-top:16px">${skel(9)}</div>`; }
  const q = D.q.trim(), ppl = $('#ppl');
  if (!append && ppl) { ppl.innerHTML = ''; if (q.length > 1) api('/search/person', { query: q }).then(r => { if (my !== rq) return; const ps = (r.results || []).filter(p => p.known_for_department === 'Acting' || p.known_for_department === 'Directing' || p.known_for_department === 'Writing').slice(0, 6); if (ps.length) ppl.innerHTML = `<p class="meta" style="margin:4px 0 6px">People</p><div class="chips wrap" style="margin-bottom:8px">${ps.map(p => `<button class="ch pch" data-person="${p.id}" data-pn="${esc(p.name)}">${p.profile_path ? `<img src="${IMG}w45${esc(p.profile_path)}" alt="">` : ''}${esc(p.name)}</button>`).join('')}</div>`; }).catch(() => {}); }
  try {
    let items = [], cur = null;
    if (D.cat) { cur = CUR.filter(SHM[D.cat][3]).sort((a, b) => curScore(b) - curScore(a)); items = cur.map(curItem); Ddone = true; }
    else if (D.fr) { items = await frItems(FRM[D.fr]); Ddone = true; }
    else if (q) {
      const path = S.kind === 'm' ? '/search/movie' : S.kind === 't' ? '/search/tv' : '/search/multi';
      const r = await api(path, { query: q, page: D.page, include_adult: false });
      items = r.results.map(x => mk(x, S.kind || null)).filter(Boolean); Ddone = D.page >= (r.total_pages || 1);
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
      items = await disc(mm, D.page); Ddone = items.length < 10;
    }
    if (my !== rq) return;
    if (cur) items = items.filter(it => kindOk(it));
    const fresh = items.filter(it => it && !Dres.some(x => x.key === it.key));
    Dres = Dres.concat(fresh);
    const shown = Dres.filter(it => kindOk(it) && !(S.hide && isSeen(it)) && (q || !isNope(it))), hidden = Dres.length - shown.length;
    const active = q || groups().some(g => D[g[0]]);
    res.innerHTML = `<div class="cnt"><span>${shown.length}${Ddone ? '' : '+'} title${shown.length === 1 ? '' : 's'}${hidden ? ` · ${hidden} hidden` : ''}</span><span>${hidden ? '<button class="lnk" data-showseen>Show seen</button> ' : ''}${active ? '<button class="lnk" data-clear>Clear</button>' : ''}</span></div>` +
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

function library() {
  const tab = S.lib || 'watch', ids = S[tab] || [];
  const list = ids.slice().reverse().map(k => S.items[k]).filter(it => it && kindOk(it));
  view.innerHTML = `<div class="pad"><h1 class="ttl">Library</h1>
  <div class="stats"><div><b>${S.seen.length}</b><span>seen</span></div><div><b>${S.loved.length}</b><span>loved</span></div><div><b>${S.watch.length}</b><span>on watchlist</span></div></div>
  <div class="qa"><h3>Add things you've already seen</h3><p class="meta">Tick what you've watched and heart what you loved. Recommendations update as you go.</p><div class="search"><label for="qa">${I.search}<input id="qa" type="search" placeholder="Search any film or series" autocomplete="off"></label></div><div id="qal"></div></div>
  <div class="qa"><h3>Favourite directors and actors</h3><p class="meta">Their work gets a boost in your recommendations and its own rows.</p><div id="favl" class="chips wrap" style="margin:10px 0 0"></div><div class="search"><label for="pq">${I.search}<input id="pq" type="search" placeholder="Add a director or actor" autocomplete="off"></label></div><div id="pql"></div></div>
  <div class="seg" role="group" aria-label="Lists">${[['watch', 'Watchlist', S.watch.length], ['seen', 'Seen', S.seen.length], ['loved', 'Loved', S.loved.length], ['nope', 'Hidden', S.nope.length]].map(t => `<button data-lib="${t[0]}" aria-pressed="${tab === t[0]}">${t[1]} ${t[2]}</button>`).join('')}</div>
  ${tab === 'nope' && list.length ? '<p class="meta" style="margin:-4px 0 12px">Titles you marked "Not interested". Open one and tap Not interested again to bring it back.</p>' : ''}
  <div>${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty">${tab === 'watch' ? 'Nothing saved yet. Tap Watchlist on any title to keep it here.' : tab === 'seen' ? 'Nothing marked as seen yet.' : tab === 'nope' ? 'Nothing hidden. Titles you mark "Not interested" go here, and you can bring them back.' : 'Heart the things you love to shape your recommendations.'}</div>`}</div>
  <div class="qa" style="margin-top:28px"><h3>Bring in lists from the prototype or another device</h3><p class="meta">Paste a code from the old SeenItAll prototype (Library → "Move to the SeenItAll app") or from SeenItAll on another device. Lists are combined; nothing here is removed.</p><textarea class="ta" id="imp" placeholder="Paste your code here"></textarea><div class="btns" style="margin-top:8px"><button class="b pri" data-imp>Import</button></div><p class="meta" id="impmsg"></p></div>
  <div class="qa"><h3>Move your lists to another device</h3><p class="meta">Copy this code and paste it into Library on your other device. It carries your seen, loved and watchlist titles and favourite people.</p><textarea class="ta" id="exp" readonly>${esc(exportCode())}</textarea><div class="btns" style="margin-top:8px"><button class="b" data-exp>Copy code</button></div><p class="meta" id="expmsg"></p></div>
  <div class="qa"><h3>Settings</h3>
   <div class="fg"><span>Region</span><select id="reg" aria-label="Region for where-to-watch">${[['GB','United Kingdom'],['IE','Ireland'],['US','United States'],['CA','Canada'],['AU','Australia'],['NZ','New Zealand'],['FR','France'],['DE','Germany'],['ES','Spain'],['IT','Italy'],['NL','Netherlands'],['JP','Japan'],['KR','South Korea'],['IN','India']].map(r => `<option value="${r[0]}"${S.region === r[0] ? ' selected' : ''}>${r[1]}</option>`).join('')}</select></div>
   <p class="meta">Region decides which streaming services are shown under "Where to watch".</p>
   <div class="fg" style="margin-top:10px"><span>Open on</span><select id="start" aria-label="Screen the app opens on"><option value="picks"${S.start !== 'home' ? ' selected' : ''}>Picks (swipe)</option><option value="home"${S.start === 'home' ? ' selected' : ''}>Home</option></select></div>
   <div class="btns" style="margin-top:10px"><button class="b" data-tok>Change TMDB token</button><button class="b" data-wipe>Clear all my data</button></div><p class="meta" id="setmsg"></p></div>
  <p class="foot">This product uses the TMDB API but is not endorsed or certified by TMDB. Film and TV data and images from <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a>. Streaming availability from JustWatch.<br>Your lists are stored only on this device.</p></div>`;
  const qa = $('#qa'); qa.addEventListener('input', debounce(() => qaList(qa.value), 300)); qaList('');
  const pq = $('#pq'); pq.addEventListener('input', debounce(() => pqList(pq.value), 300)); pqList(''); favl();
  $('#reg').addEventListener('change', e => { S.region = e.target.value; save(); $('#setmsg').textContent = 'Saved.'; });
  $('#start').addEventListener('change', e => { S.start = e.target.value; save(); $('#setmsg').textContent = 'Saved.'; });
}
let qaq = 0;
async function qaList(v) {
  const el = $('#qal'); if (!el) return; const my = ++qaq, q = v.trim();
  let list = [];
  try {
    if (q) { const r = await api(S.kind === 'm' ? '/search/movie' : S.kind === 't' ? '/search/tv' : '/search/multi', { query: q }); list = r.results.map(x => mk(x, S.kind || null)).filter(Boolean).slice(0, 10); }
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
    const ps = (r.results || []).filter(p => p.known_for_department === 'Acting' || p.known_for_department === 'Directing' || p.known_for_department === 'Writing').slice(0, 8);
    el.innerHTML = ps.map(p => `<div class="qr"><button class="tx" data-person="${p.id}" data-pn="${esc(p.name)}" style="text-align:left"><b>${esc(p.name)}</b><span>${p.known_for_department === 'Acting' ? 'Actor' : p.known_for_department === 'Directing' ? 'Director' : 'Writer'}${(p.known_for || []).length ? ' · ' + esc(p.known_for.slice(0, 2).map(x => x.title || x.name).join(', ')) : ''}</span></button><button class="ib" data-fav="${p.id}" data-fn="${esc(p.name)}" data-fd="${esc(p.known_for_department)}" data-fp="${esc(p.profile_path || '')}" data-pq aria-pressed="${isFav(p.id)}" aria-label="Favourite">${I.star}</button></div>`).join('') || '<p class="meta" style="margin-top:10px">No one found.</p>';
  } catch (e) { if (my === pqq) el.innerHTML = errBox(e); }
}
function favl() { const el = $('#favl'); if (el) el.innerHTML = S.fav.length ? S.fav.map(f => `<button class="ch fav" data-person="${f.id}" data-pn="${esc(f.n)}">${I.star}${esc(f.n)}</button>`).join('') : '<span class="meta">None yet. Search below, or tap a name on any title.</span>'; }

/* SIA2 codes move lists between devices running this app: exact TMDB keys, so no searching needed. */
function exportCode() {
  const keys = [...new Set([...S.seen, ...S.loved, ...S.watch, ...S.nope])], items = {};
  keys.forEach(k => { if (S.items[k]) items[k] = S.items[k]; });
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 2, seen: S.seen, loved: S.loved, watch: S.watch, nope: S.nope, items, fav: S.fav }));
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
  let favs = 0; (data.fav || []).forEach(f => { if (f && f.id && !isFav(f.id)) { S.fav.push(f); favs++; } });
  save(); library();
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
  library();
  $('#impmsg').textContent = `Imported ${all.length - miss.length} of ${all.length} titles${(data.fav || []).length ? ' and your favourite people' : ''}.` + (miss.length ? ' Couldn\'t match: ' + [...new Set(miss)].join(', ') + '.' : '');
}

function setup(msg) {
  view.innerHTML = `<div class="pad setup"><h1 class="ttl">Welcome to SeenItAll</h1>
  <p>SeenItAll gets its films, posters, trailers and streaming info from TMDB, the free film database. It needs your free TMDB key to do that. You only do this once, and it's saved on this device.</p>
  <ol><li>Sign in at <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener">themoviedb.org → Settings → API</a></li><li>Copy the <b>API Read Access Token</b>, the long one starting <i>eyJ</i></li><li>Paste it below</li></ol>
  <form id="tokf"><div class="search"><label for="tok"><input id="tok" type="password" autocomplete="off" placeholder="Paste your token" value=""></label></div><button class="b pri" type="submit">Connect</button></form>
  <p class="meta" id="tokmsg">${esc(msg || '')}</p></div>`;
  $('#tokf').addEventListener('submit', async e => {
    e.preventDefault();
    const v = $('#tok').value.trim(); if (!v) return;
    $('#tokmsg').textContent = 'Checking…'; memo.clear(); S.token = v;
    try { await loadGenres(); save(); authShown = false; last = ''; ready = Promise.resolve(); if (!location.hash && S.start !== 'home') history.replaceState(null, '', '#picks'); route(true); }
    catch (err) { S.token = ''; $('#tokmsg').textContent = err.auth ? 'TMDB didn\'t accept that token. Check you copied the whole Read Access Token.' : 'Couldn\'t reach TMDB. Check your connection and try again.'; }
  });
}

/* ---------- detail + person sheets ---------- */
let cur = null, curP = null, hist = [], dirty = false;
function show() { if (sheet.hidden) { sheet.hidden = false; document.body.classList.add('lock'); } panel.scrollTop = 0; }
function pushCur() { if (!sheet.hidden && (cur || curP)) hist.push(cur ? { f: cur } : { p: curP }); }
function closeD() { sheet.hidden = true; document.body.classList.remove('lock'); panel.innerHTML = ''; cur = curP = null; hist = []; if (dirty) { dirty = false; if (last === 'picks') renderDk(0); else route(true); } }
function goBack() { const h = hist.pop(); if (!h) return; if (h.f) openD(h.f, false); else openP(h.p.id, h.p.n, false); }
const sbar = () => `<div class="sbar">${hist.length ? `<button class="x" data-back aria-label="Back">${I.back}</button>` : '<span></span>'}<button class="x" data-close aria-label="Close">${I.x}</button></div>`;
const actBtns = it => [['seen', 'Seen', I.check], ['loved', 'Loved', I.heart], ['watch', 'Watchlist', I.plus], ['nope', 'Not interested', I.x]].map(([k, l, ic]) => `<button class="b" data-act="${k}" data-id="${esc(it.key)}" aria-pressed="${S[k].includes(it.key)}">${ic}${l}</button>`).join('');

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
  panel.innerHTML = sbar() + (it0 ? `<div class="dh">${poster(it0)}<div><h2>${esc(it0.t)}</h2><p class="meta">${esc(it0.y || '')}</p></div></div>` : '') + '<div class="sk wide"></div>';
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
  panel.innerHTML = `${sbar()}
  <div class="dh">${poster(it)}<div><h2>${esc(it.t)}</h2><p class="meta">${[it.y, ctry, rt].filter(Boolean).map(esc).join(' · ')}</p>
  <div class="rt">${d.vote_average ? `<span><b>${d.vote_average.toFixed(1)}</b>TMDB · ${(d.vote_count || 0).toLocaleString('en-GB')} votes</span>` : ''}${c && c.im ? `<span><b>${c.im.toFixed(1)}</b>IMDb*</span>` : ''}${c && c.lb ? `<span><b>${c.lb.toFixed(1)}</b>Letterboxd*</span>` : ''}</div>
  <p class="meta">${(d.genres || []).map(g => esc(g.name)).join(', ')}</p></div></div>
  ${d.tagline ? `<p class="tag">${esc(d.tagline)}</p>` : ''}<p class="log">${esc(d.overview || (c && c.log) || '')}</p>
  <div class="btns">${actBtns(it)}</div>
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
const deckOk = it => it && it.t && it.p && kindOk(it) && !isSeen(it) && !isNope(it) && !isWatch(it);
const kindName = () => S.kind === 'm' ? 'Films' : S.kind === 't' ? 'Series' : 'Films & series';
function dkAdd(it, why) { if (!it || DK.keys.has(it.key) || !deckOk(it) || !freshPick(it)) return; DK.keys.add(it.key); DK.list.push({ it, why }); }
function deckSources() {
  const tag = w => l => l.map(it => [it, w]);
  const src = [
    () => disc({ sort_by: 'popularity.desc', 'vote_count.gte': 400, 'vote_average.gte': 6.8 }, rnd(25)).then(tag('Popular and well rated.')),
    () => disc({ sort_by: 'vote_average.desc', 'vote_average.gte': 7.3, 'vote_count.gte': 200, 'vote_count.lte': 1500 }, rnd(15)).then(tag('A hidden gem: highly rated, not widely seen.')),
    () => disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 3000 }, rnd(12), { sort_by: 'vote_average.desc', 'vote_count.gte': 1200 }).then(tag('One of the all-time greats.')),
    () => { const d = pickOne([1960, 1970, 1980, 1990, 2000, 2010, 2020]); return disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 500, 'primary_release_date.gte': d + '-01-01', 'primary_release_date.lte': (d + 9) + '-12-31' }, rnd(4)).then(tag(`A standout from the ${d}s.`)); },
    () => { const r = pickOne(Object.keys(REGC)); return disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 150, with_origin_country: REGC[r] }, rnd(5)).then(tag(`Acclaimed in ${r}.`)); },
    () => api('/trending/' + (S.kind === 'm' ? 'movie' : S.kind === 't' ? 'tv' : 'all') + '/day', { page: rnd(5) }).then(r => r.results.map(x => mk(x, S.kind || null)).filter(Boolean)).then(tag('Trending today.')),
    () => Promise.all(shuffle(CUR.filter(c => !S.kind || c.k === S.kind)).slice(0, 8).map(c => resolveCur(c).then(it => it ? [it, `Hand-picked for our ${(SH.find(s => s[3](c)) || ['', 'favourites'])[1]} shelf.`] : null).catch(() => null))).then(a => a.filter(Boolean))
  ];
  const aff = genreAff();
  if (aff.length) { const f = () => { const g = pickOne(aff); return genreDisc(g, rnd(8)).then(tag(`More ${GNAME[g]}, one of your most-watched genres.`)); }; src.push(f, f); }
  const seeds = S.loved.length ? S.loved : S.seen;
  if (seeds.length) { const f = () => { const s = S.items[pickOne(seeds)]; return s ? recsFor(s).then(tag(`Because you ${S.loved.includes(s.key) ? 'loved' : 'watched'} ${s.t}.`)) : Promise.resolve([]); }; src.push(f, f); }
  return src;
}
function deckFill() {
  const my = DK;
  return my.fillP || (my.fillP = (async () => {
    let r = []; try { r = await recs(); } catch (e) {}
    /* best personal picks first, but shuffled in small groups so the order differs every time */
    const top = r.slice(0, 36);
    for (let i = 0; i < top.length; i += 6) shuffle(top.slice(i, i + 6)).forEach(t => dkAdd(t.it, t.why));
    try { shuffle(await trending()).forEach(it => dkAdd(it, 'Trending this week.')); } catch (e) { if (e.auth) authFail(); }
    if (my.list.length < 20) await deckMore();
  })());
}
async function deckMore() {
  const my = DK; if (!my || my.busy) return;
  my.busy = true;
  try {
    for (let tries = 0; tries < 5; tries++) {
      const res = await Promise.all(shuffle(deckSources()).slice(0, 3).map(f => f().catch(() => [])));
      if (DK !== my) return;
      const before = my.list.length;
      shuffle(interleave(res)).forEach(([it, w]) => dkAdd(it, w));
      if (my.list.length - before >= 8) break;
    }
  } finally { my.busy = false; }
}
function dkCard(e, cls) {
  const it = e.it, meta = [it.y, it.k === 't' ? 'Series' : 'Film', ...(it.g || []).slice(0, 2).map(g => GNAME[g]).filter(Boolean), it.r ? '★ ' + it.r.toFixed(1) : ''].filter(Boolean).join(' · ');
  return `<div class="dkcard ${cls}"><div class="dkbg" style="background-image:url('${IMG}w342${esc(it.p)}')"></div><img class="dkpo" src="${IMG}w780${esc(it.p)}" alt="" draggable="false"><span class="dks w">Watchlist</span><span class="dks n">Not for me</span><div class="dkplay">${I.play}</div><div class="dkinfo">${e.why ? `<span class="dkwhy">${esc(e.why)}</span>` : ''}<h2>${esc(it.t)}</h2><p class="meta">${esc(meta)}</p>${it.ov ? `<p class="dkov">${esc(it.ov)}</p>` : ''}</div></div>`;
}
const dkUI = () => `<div class="dkrail"><button class="dkrb" data-dk="loved"><span>${I.heart}</span>Loved it</button><button class="dkrb" data-dk="seen"><span>${I.check}</span>Seen it</button><button class="dkrb" data-dk="trailer"><span>${I.play}</span>Trailer</button><button class="dkrb" data-dk="info"><span>${I.info}</span>Details</button></div>`;
const dkHint = () => `<div class="dkhint" id="dkhint"><div><h2 class="ph">Picks</h2><ul><li><b>Swipe up or down</b>Next or previous pick</li><li><b>Swipe right</b>Add it to your watchlist</li><li><b>Swipe left</b>Not interested. It won't be suggested again</li><li><b>Tap the poster</b>Play the trailer</li><li><b>Tap the grid icon at the bottom</b>Browse everything in the full app</li></ul><button class="b pri" data-dk="hintok">Got it</button></div></div>`;
function deck() {
  document.body.classList.add('decking'); window.scrollTo(0, 0);
  let el = $('#deck');
  if (!el) { el = document.createElement('div'); el.id = 'deck'; el.className = 'deck'; document.body.appendChild(el); el.addEventListener('wheel', e => { if (!sheet.hidden || Math.abs(e.deltaY) < 25 || Date.now() - wheelT < 650) return; wheelT = Date.now(); deckMove(e.deltaY > 0 ? 1 : -1); }, { passive: true }); }
  el.innerHTML = `<div class="dkst" id="dkst"><div class="dkload">Finding your picks…</div></div><div class="dktop"><span class="dkh">${LOGO}Picks</span><button class="dkkind" data-dk="kind" aria-label="Switch between films, series or both">${kindName()}</button></div><div class="dkui">${dkUI()}</div><button class="dkbar" data-dk="home" aria-label="Browse everything" title="Browse everything">${I.grid}</button><div class="dkt" id="dkt" hidden></div>${S.deckHint ? '' : dkHint()}`;
  deckGestures($('#dkst'));
  if (!DK || DK.kind !== S.kind) DK = { list: [], i: 0, keys: new Set(), kind: S.kind };
  const my = DK;
  deckFill().then(() => { if (DK === my && last === 'picks') renderDk(0); });
}
const curCard = () => $('#dkst .dkcard.cur'), nxCard = () => $('#dkst .dkcard.nx');
/* dir: 1 = came from below (already promoted from behind), -1 = slides in from above, 0 = fade in */
function renderDk(dir = 0) {
  const st = $('#dkst'); if (!st || !DK) return;
  while (DK.i < DK.list.length && !deckOk(DK.list[DK.i].it)) DK.list.splice(DK.i, 1);
  let j = DK.i + 1; while (j < DK.list.length && !deckOk(DK.list[j].it)) DK.list.splice(j, 1);
  if (DK.i >= DK.list.length - 6 && !DK.busy) { const my = DK; deckMore().then(() => { if (DK !== my || last !== 'picks') return; if (!curCard()) renderDk(0); else if (!nxCard() && DK.list[DK.i + 1]) curCard().insertAdjacentHTML('beforebegin', dkCard(DK.list[DK.i + 1], 'nx')); }); }
  const e = DK.list[DK.i], n = DK.list[DK.i + 1];
  if (!e) { st.innerHTML = DK.busy ? '<div class="dkload">Finding more picks…</div>' : '<div class="dkload"><p>You\'ve seen every pick for now. More appear as the hour passes.</p><button class="b pri" data-dk="home">Browse everything</button></div>'; return; }
  st.innerHTML = (n ? dkCard(n, 'nx') : '') + dkCard(e, 'cur');
  const c = curCard();
  if (dir < 0) { c.style.transform = 'translateY(-100%)'; requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; c.style.transform = ''; })); }
  else if (dir === 0) { c.style.transform = 'scale(.94)'; c.style.opacity = '0'; requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1), opacity .25s'; c.style.transform = ''; c.style.opacity = ''; })); }
  SHOWN[e.it.key] = Date.now(); saveShown();
  const nn = DK.list[DK.i + 2]; if (nn) { const im = new Image(); im.src = IMG + 'w780' + nn.it.p; }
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
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; ax = null; t0 = Date.now();
    c = curCard(); c.style.transition = 'none'; st.setPointerCapture(pid);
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
}
function deckMove(dir) {
  const c = curCard(); if (!c || !DK || DK.anim) return;
  if (dir < 0 && DK.i === 0) { c.style.transition = 'transform .25s'; c.style.transform = ''; return; }
  DK.anim = true;
  c.style.transition = 'transform .24s ease-in, opacity .24s'; c.style.transform = `translateY(${dir > 0 ? -100 : 100}%)`;
  if (dir > 0) dkLift(1, true);
  setTimeout(() => { DK.anim = false; DK.i = Math.max(0, DK.i + dir); renderDk(dir > 0 ? 1 : -1); }, 240);
}
function deckSwipe(kind) {
  const st = $('#dkst'), c = curCard(), e = DK && DK.list[DK.i]; if (!c || !e || DK.anim) return;
  const key = e.it.key, prev = ['seen', 'loved', 'watch', 'nope'].filter(l => S[l].includes(key)), W = st.clientWidth;
  DK.anim = true; c.style.transition = 'transform .26s ease-in, opacity .26s';
  if (kind === 'watch' || kind === 'nope') { dkStamp(kind === 'watch' ? 200 : -200); c.style.transform = `translateX(${(kind === 'watch' ? 1 : -1) * W * 1.4}px) rotate(${kind === 'watch' ? 22 : -22}deg)`; }
  else { c.style.transform = 'translateY(-20%) scale(.85)'; c.style.opacity = '0'; }
  dkLift(1, true);
  setTimeout(() => {
    DK.anim = false; toggle(kind, key); DK.list.splice(DK.i, 1); renderDk(1);
    dkToast({ watch: 'Added to your watchlist', nope: 'Got it. We won\'t suggest that again', seen: 'Marked as seen', loved: 'Loved, and marked as seen' }[kind], () => {
      ['seen', 'loved', 'watch', 'nope'].forEach(l => { S[l] = S[l].filter(x => x !== key); if (prev.includes(l)) S[l].push(key); });
      if (prev.length) S.items[key] = snap(e.it); else delete S.items[key];
      save(); DK.list.splice(DK.i, 0, e); renderDk(0);
    });
  }, 260);
}
let toastT = 0;
function dkToast(msg, undo) {
  const t = $('#dkt'); if (!t) return;
  DK.undo = undo || null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-dk="undo">Undo</button>' : ''}`; t.hidden = false;
  t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; if (DK) DK.undo = null; }, 4000);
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
    c.insertAdjacentHTML('beforeend', `<div class="dktr"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(tr.key)}?autoplay=1&playsinline=1&rel=0" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><button class="x" data-dk="trclose" aria-label="Close trailer">${I.x}</button></div>`);
  } catch (err) { if (err.auth) authFail(); dkToast('Couldn\'t load the trailer'); }
}
function deckAct(a) {
  if (a === 'home') { location.hash = 'home'; return; }
  if (a === 'hintok') { S.deckHint = true; save(); const h = $('#dkhint'); if (h) h.remove(); return; }
  if (!DK) return;
  if (a === 'undo') { const u = DK.undo; DK.undo = null; const t = $('#dkt'); if (t) t.hidden = true; if (u) u(); return; }
  if (a === 'kind') { S.kind = S.kind === '' ? 'm' : S.kind === 'm' ? 't' : ''; pickIx = 0; save(); syncTop(); return deck(); }
  if (a === 'trclose') { const t = $('#dkst .dktr'); if (t) t.remove(); return; }
  const e = DK.list[DK.i]; if (!e || DK.anim) return;
  if (a === 'info') return openD(e.it.key);
  if (a === 'trailer') return deckTrailer(e);
  if (['watch', 'nope', 'seen', 'loved'].includes(a)) return deckSwipe(a);
}

/* ---------- Tonight's picks on Home: a remembered top 10, refreshed daily ---------- */
const packIt = it => ({ key: it.key, id: it.id, k: it.k, t: it.t, y: it.y, p: it.p, b: it.b || null, g: it.g || [], r: it.r || 0, vc: it.vc || 0, ov: (it.ov || '').slice(0, 400) });
const saveQuiet = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
async function topTen() {
  const ok = it => it && it.t && kindOk(it) && !S.seen.includes(it.key) && !S.nope.includes(it.key);
  const T = S.top && S.top.day === today && S.top.kind === S.kind ? S.top : null;
  let keep = T ? T.list.filter(t => ok(t.it)) : [];
  keep.forEach(t => { if (!ITEMS[t.it.key]) ITEMS[t.it.key] = Object.assign({}, t.it); });
  if (keep.length >= 10) return keep.slice(0, 10);
  let cand = [];
  try { cand = (await recs()).slice(0, 80).map(t => ({ it: t.it, why: t.why, s: t.s + (t.it.r || 0) / 4 + Math.log10(Math.max(10, t.it.vc || 10)) / 4 })); } catch (e) {}
  if (cand.length < 15) {
    const [a, b] = await Promise.all([trending().catch(() => []), disc({ sort_by: 'vote_average.desc', 'vote_count.gte': 4000 }, 1, { sort_by: 'vote_average.desc', 'vote_count.gte': 1500 }).catch(() => [])]);
    cand = cand.concat(a.map(it => ({ it, why: 'Trending this week.', s: (it.r || 0) / 4 })), b.map(it => ({ it, why: 'One of the all-time greats.', s: (it.r || 0) / 4 - .2 })));
  }
  for (const c of cand.sort((x, y) => y.s - x.s)) { if (keep.length >= 10) break; if (ok(c.it) && !keep.some(k => k.it.key === c.it.key)) keep.push({ it: packIt(c.it), why: c.why }); }
  S.top = { day: today, kind: S.kind, list: keep }; saveQuiet();
  return keep;
}

/* ---------- routing + events ---------- */
let last = '', ready = Promise.resolve();
async function route(force) {
  if (!S.token) { last = 'setup'; setTabs(''); return setup(); }
  const v = (location.hash || '#home').slice(1);
  const r = ['home', 'discover', 'browse', 'foryou', 'library', 'picks'].includes(v) ? v : 'home';
  if (r === last && !force) return;
  const y = r === last ? window.scrollY : 0; last = r; setTabs(r);
  if (r !== 'picks') { const dk = $('#deck'); if (dk) dk.remove(); document.body.classList.remove('decking'); }
  try { await ready; } catch (e) { if (e.auth) { S.token = ''; save(); return setup('TMDB rejected the saved token. Paste a new one.'); } view.innerHTML = `<div class="pad">${errBox(e)}</div>`; ready = loadGenres(); return; }
  LOAD.clear(); io.disconnect();
  ({ home, discover, browse, foryou, library, picks: deck })[r]();
  window.scrollTo(0, y);
}
function setTabs(r) { document.querySelectorAll('#tabs a').forEach(a => { if (a.dataset.tab === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
function syncTop() { hideBtn.setAttribute('aria-checked', String(!!S.hide)); document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === (S.kind || '')))); }
function goDiscover(patch) {
  D = Object.assign(freshD(), patch);
  if (!sheet.hidden) { sheet.hidden = true; document.body.classList.remove('lock'); cur = curP = null; hist = []; dirty = false; }
  if (location.hash === '#discover') route(true); else location.hash = 'discover';
  window.scrollTo(0, 0);
}
hideBtn.addEventListener('click', () => { S.hide = !S.hide; save(); syncTop(); route(true); });

document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return; const ds = t.dataset;
  if (ds.close !== undefined) return closeD();
  if (ds.dk) return deckAct(ds.dk);
  if (ds.go) { location.hash = ds.go; return; }
  if (ds.act) {
    toggle(ds.act, ds.id); dirty = true;
    if (!sheet.hidden) { panel.querySelectorAll('[data-act]').forEach(b => b.setAttribute('aria-pressed', String(S[b.dataset.act].includes(b.dataset.id)))); return; }
    if (ds.qa !== undefined) { qaList($('#qa') ? $('#qa').value : ''); dirty = false; return; }
    dirty = false; return route(true);
  }
  if (ds.open) return openD(ds.open);
  if (ds.person) return openP(ds.person, ds.pn || '');
  if (ds.back !== undefined) return goBack();
  if (ds.trailer) { t.outerHTML = `<iframe class="trf" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ds.trailer)}?autoplay=1&playsinline=1&rel=0" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; return; }
  if (ds.fav) {
    toggleFav(ds.fav, ds.fn, ds.fd, ds.fp);
    if (!sheet.hidden) { dirty = true; t.setAttribute('aria-pressed', String(isFav(ds.fav))); t.innerHTML = I.star + (isFav(ds.fav) ? 'In your favourites' : 'Add to favourites'); return; }
    if (ds.pq !== undefined) { t.setAttribute('aria-pressed', String(isFav(ds.fav))); favl(); return; }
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
  if (ds.f) { D[ds.f] = D[ds.f] === ds.v ? '' : ds.v; if (ds.f === 'cat' && D.cat) { D.fr = ''; } if (ds.f === 'fr' && D.fr) { D.cat = ''; } D.page = 1; $('#fl').innerHTML = filtersHTML(); results(); return; }
  if (ds.more !== undefined) { D.page++; t.disabled = true; t.textContent = 'Loading…'; return results(true); }
  if (ds.clear !== undefined) { D = Object.assign(freshD(), { sort: D.sort }); return discover(); }
  if (ds.showseen !== undefined) { S.hide = false; save(); syncTop(); return results(); }
  if (ds.lib) { S.lib = ds.lib; save(); return library(); }
  if (ds.imp !== undefined) { const v = $('#imp').value; if (v.trim()) runImport(v); return; }
  if (ds.exp !== undefined) { const ta = $('#exp'), m = $('#expmsg'); const fb = () => { ta.focus(); ta.select(); if (m) m.textContent = 'Selected. Copy it with your device\'s copy option.'; }; if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(() => { if (m) m.textContent = 'Copied. Now paste it into Library on your other device.'; }, fb); else fb(); return; }
  if (ds.tok !== undefined) { S.token = ''; memo.clear(); save(); return route(true); }
  if (ds.wipe !== undefined) {
    if (t.dataset.armed) { const tok = S.token, reg = S.region; S = { token: tok, region: reg, seen: [], loved: [], watch: [], nope: [], fav: [], items: {}, hide: true, kind: '', lib: 'watch', start: S.start, deckHint: S.deckHint }; DK = null; save(); syncTop(); return library(); }
    t.dataset.armed = '1'; t.textContent = 'Tap again to clear everything'; return;
  }
});
sheet.addEventListener('click', e => { if (e.target === sheet) closeD(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden) return closeD();
  if (last !== 'picks' || !sheet.hidden || !DK || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); deckMove(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'ArrowRight') deckAct('watch');
  else if (e.key === 'ArrowLeft') deckAct('nope');
  else if (e.key === ' ') { e.preventDefault(); deckAct('trailer'); }
});
window.addEventListener('hashchange', () => route());
window.addEventListener('storage', e => { if (e.key === KEY) location.reload(); });

syncTop();
if (S.token) ready = loadGenres();
if (S.token && !location.hash && S.start !== 'home') history.replaceState(null, '', '#picks');
route(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
