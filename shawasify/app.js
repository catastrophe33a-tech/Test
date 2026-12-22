/* shawasify: plain JavaScript, no dependencies. Only loads its own files. */
(function () {
'use strict';

/* ---------- Helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, big) => `<svg class="ic${big ? ' ic-24' : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const setIcon = (el, name) => el.querySelector('use').setAttribute('href', '#i-' + name);
const setLabel = (el, text) => { el.setAttribute('aria-label', text); el.title = text; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const DAY = 864e5;
/* Isolates a name inside an English sentence, so Arabic names don't reorder the words around them. */
const iso = s => '\u2068' + s + '\u2069';
const isRtl = s => /^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/u.test(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 767.98px)');
const PAGE_TITLE = document.title;

function clock(s) {
  s = Math.floor(isFinite(s) && s > 0 ? s : 0);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
function songs(n) { return `${n} ${n === 1 ? 'song' : 'songs'}`; }
function totals(list) {
  if (!list.length) return 'No songs yet';
  if (list.some(t => !t.duration)) return songs(list.length); /* lengths of hosted songs arrive one by one */
  const min = Math.round(list.reduce((a, t) => a + (t.duration || 0), 0) / 60);
  const h = Math.floor(min / 60);
  return `${songs(list.length)}, ${h ? h + ' hr ' : ''}${min % 60} min`;
}
const len = t => t.duration ? clock(t.duration) : '';
function addedText(ms) {
  const midnight = d => new Date(d).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(Date.now()) - midnight(ms)) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- Demo songs (audio is synthesised on play, see renderDemo) ---------- */
const DEMO = [
  { title: 'Saffron Hour', artist: 'Mira Solane', album: 'Golden Low', duration: 214, art: 0, ago: 0, liked: true, synth: { bpm: 92, root: 45, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]] },
    lyrics: '[00:10.4]Streetlights pour like honey\n[00:15.6]over windows going dark\n[00:20.900]We were counting all the colours\n[00:26.0]in the last of every spark\n[00:31.300]Stay a little longer\n[00:36.500]let the evening take its time\n[00:41.700]It is only saffron hour\n[00:47.000]and the whole warm sky is mine\n[01:02.600]Radio in the kitchen\n[01:07.800]half a song we never knew\n[01:13.000]Every word was missing\n[01:18.300]so we made up something new\n[01:23.500]Stay a little longer\n[01:28.700]let the evening take its time\n[01:33.900]It is only saffron hour\n[01:39.100]and the whole warm sky is mine\n[02:05.200]Hold the light, hold the light\n[02:15.600]hold the light a while\n[02:36.500]It is only saffron hour\n[02:41.700]and the whole warm sky is mine' },
  { title: 'Paper Harbour', artist: 'The Night Ferry', album: 'Tidewriting', duration: 247, art: 1, ago: 0, synth: { bpm: 78, root: 48, prog: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]] } },
  { title: 'Velvet Static', artist: 'Oko Marlowe', album: 'Soft Machines Dream', duration: 189, art: 2, ago: 1, synth: { bpm: 112, root: 43, prog: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 8]] } },
  { title: 'Slow Comet', artist: 'Juniper Vale', album: 'Orbit Letters', duration: 268, art: 3, ago: 1, liked: true, synth: { bpm: 70, root: 50, prog: [[0, 4, 7, 14], [-5, -1, 2, 7], [-3, 0, 4, 11], [-7, -3, 0, 7]] } },
  { title: 'Rooftop Mathematics', artist: 'Dana & the Decimals', album: 'Long Division', duration: 176, art: 4, ago: 3, synth: { bpm: 120, root: 47, prog: [[0, 4, 7, 11], [2, 5, 9, 12], [-3, 0, 4, 7], [-5, -1, 2, 5]] } },
  { title: 'Cinnamon Weather', artist: 'Mira Solane', album: 'Golden Low', duration: 203, art: 0, ago: 4, synth: { bpm: 86, root: 46, prog: [[0, 3, 7, 14], [-2, 2, 5, 10], [-4, 0, 3, 7], [-5, -1, 2, 5]] } },
  { title: 'Glass Orchard', artist: 'Ferro Lune', album: 'Greenhouse Tapes', duration: 231, art: 5, ago: 9, liked: true, synth: { bpm: 100, root: 44, prog: [[0, 4, 7, 11], [4, 7, 11, 14], [-3, 0, 4, 7], [5, 9, 12, 16]] } },
  { title: 'Last Train, First Light', artist: 'The Night Ferry', album: 'Tidewriting', duration: 295, art: 1, ago: 15, synth: { bpm: 82, root: 41, prog: [[0, 7, 10, 15], [-4, 3, 7, 12], [3, 7, 10, 14], [-2, 5, 9, 14]] } }
];
function seed() {
  const mine = playlists.filter(p => !['pl-late', 'pl-slow', 'pl-city'].includes(p.id));
  tracks = DEMO.map((d, i) => Object.assign({ id: 'demo-' + i, demo: true, liked: false, added: Date.now() - d.ago * DAY - i * 1000 }, d));
  playlists = [
    { id: 'pl-late', name: 'Late night saffron', ids: tracks.map(t => t.id) },
    { id: 'pl-slow', name: 'Slow mornings', ids: ['demo-3', 'demo-1', 'demo-5', 'demo-7'] },
    { id: 'pl-city', name: 'City after rain', ids: ['demo-2', 'demo-4', 'demo-6'] }
  ].concat(mine);
}

/* ---------- State ---------- */
let tracks = [], playlists = [];
let view = 'all', query = '';
let queue = [], source = [], qi = -1, context = null, current = null;
let shuffle = false, repeat = 'off', volume = 0.8, muted = false;
const byId = id => tracks.find(t => t.id === id);
const playlistOf = v => playlists.find(p => p.id === v);

/* ---------- Storage (IndexedDB, falls back to this session only) ---------- */
let db = null, warned = false;
function openDb() {
  return new Promise(resolve => {
    try {
      const r = indexedDB.open('shawasify', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('tracks', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = r.onblocked = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
function transact(store, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode), r = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(r && r.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
async function saveTracks(list) {
  if (!db) { if (!warned) toast("Storage isn't available. New songs will only last until you close this tab.", true); warned = true; return; }
  try { await transact('tracks', 'readwrite', s => { list.forEach(t => s.put(t)); }); }
  catch (e) { toast('Storage is full. New songs will only last until you close this tab.', true); }
}
function dropTracks(ids) { if (db) transact('tracks', 'readwrite', s => { ids.forEach(id => s.delete(id)); }).catch(() => {}); }
function saveMeta() { if (db) transact('meta', 'readwrite', s => { s.put({ playlists, shuffle, repeat, volume, muted }, 'state'); }).catch(() => {}); }

/* ---------- Cover art ---------- */
const PAIRS = [['#FFB52E', '#C2347A'], ['#3FB8C9', '#27306F'], ['#A25BFF', '#3A1466'], ['#FF8A5C', '#4B2A8C'], ['#F2D45C', '#1F7A6B'], ['#8FD17A', '#17505E'], ['#FF6B6B', '#571B4F'], ['#6FA0FF', '#7A2E8E'], ['#F59BB9', '#A33B32'], ['#D8B48A', '#5A3346']];
const SHAPES = [
  (a, b) => `radial-gradient(circle at 72% 28%, ${a} 0 22%, transparent 23%), linear-gradient(160deg, ${b} 20%, ${a} 130%)`,
  (a, b) => `radial-gradient(circle at 50% 118%, ${b} 0 58%, transparent 59%), linear-gradient(180deg, ${a}, ${b} 140%)`,
  (a, b) => `conic-gradient(from 210deg at 62% 60%, ${a}, ${b} 55%, ${a})`,
  (a, b) => `radial-gradient(circle at 20% 85%, ${a}, transparent 62%), linear-gradient(35deg, ${b}, ${b})`,
  (a, b) => `linear-gradient(135deg, ${a} 50%, ${b} 50.500%)`,
  (a, b) => `radial-gradient(circle at 0 0, ${a} 0 38%, transparent 39%), radial-gradient(circle at 100% 100%, ${a} 0 38%, transparent 39%), linear-gradient(${b}, ${b})`
];
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const artIndex = t => t.art != null ? t.art : hash(t.album && !t.youtube && t.album !== 'Unknown album' ? t.album : t.title);
const pairFor = t => PAIRS[artIndex(t) % PAIRS.length];
const coverUrls = new Map(), tints = new Map();
const letter = t => t.cover || t.coverUrl || t.art != null ? '' : (/[\p{L}\p{N}]/u.exec(t.title) || ['♪'])[0].toUpperCase();
/* Letters sit at very different heights on the line, Arabic ones above all. This centres the ink of each cover letter. */
const inks = new Set(), inkCss = document.head.appendChild(document.createElement('style')), ruler = document.createElement('canvas').getContext('2d');
const DISPLAY = '700 100px "Aref Ruqaa", Cairo, system-ui, sans-serif';
function measureInk() {
  ruler.font = DISPLAY;
  inkCss.textContent = [...inks].map(l => {
    const m = ruler.measureText(l), up = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent - m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 200;
    return isFinite(up) ? `.cover[data-l="${l}"]::before{transform:translateY(${up.toFixed(3)}em)}` : '';
  }).join('');
}
if (document.fonts && document.fonts.load) document.fonts.load(DISPLAY, 'سa').then(measureInk).catch(() => {}); /* measure again once the font is in */
const SPOTS = [[84, 14], [12, 88], [88, 90], [10, 10]];
function letterArt(t) {
  const [a, b] = pairFor(t), [x, y] = SPOTS[hash(t.title) % 4], l = letter(t);
  if (!inks.has(l)) { inks.add(l); measureInk(); }
  return `radial-gradient(circle at ${x}% ${y}%, ${a} 36%, transparent calc(36% + 1px)), linear-gradient(150deg, ${b}, color-mix(in oklab, ${b}, ${a} 42%))`;
}
function art(t) {
  if (t.coverUrl) return `background-image:url("${t.coverUrl}")`;
  if (t.cover) {
    if (!coverUrls.has(t.id)) coverUrls.set(t.id, URL.createObjectURL(t.cover));
    return `background-image:url("${coverUrls.get(t.id)}")`;
  }
  const p = pairFor(t);
  return `background-image:${letter(t) ? letterArt(t) : SHAPES[artIndex(t) % SHAPES.length](p[0], p[1])}`;
}
const coverHtml = (t, inner = '') => `<div class="cover" style="${t ? esc(art(t)) : ''}"${t && letter(t) ? ` data-l="${esc(letter(t))}"` : ''}>${inner}</div>`;
function paint(el, t) { el.style.cssText = t ? art(t) : ''; el.dataset.l = t ? letter(t) : ''; }
async function tintFor(t) {
  if (!t.cover && !t.coverUrl) return pairFor(t)[0];
  if (!tints.has(t.id)) {
    try {
      /* Average the cover, letting vivid pixels count for more so the tint is not muddy. */
      const bmp = await createImageBitmap(t.cover || await (await fetch(t.coverUrl)).blob()), c = document.createElement('canvas');
      c.width = c.height = 24;
      const g = c.getContext('2d'); g.drawImage(bmp, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data, sum = [0, 0, 0]; let total = 0;
      for (let i = 0; i < d.length; i += 4) {
        const hi = Math.max(d[i], d[i + 1], d[i + 2]), w = 1 + 12 * ((hi - Math.min(d[i], d[i + 1], d[i + 2])) / 255) ** 2;
        total += w; for (let k = 0; k < 3; k++) sum[k] += d[i + k] * w;
      }
      tints.set(t.id, `rgb(${sum.map(v => Math.round(v / total)).join(',')})`);
    } catch (e) { tints.set(t.id, '#B3A6BC'); }
  }
  return tints.get(t.id);
}

/* The header follows the art of the current song, or of the open page when nothing is playing. */
async function applyTint() {
  const first = viewTracks()[0], t = current || (playlistOf(view) && first), v = view, was = current;
  const c = t ? await tintFor(t) : view === 'liked' ? '#FF6B6B' : playlistOf(view) ? '#B3A6BC' : '#FFB52E';
  if (v !== view || was !== current) return;
  [$('hero'), $('bar'), $('tracks')].forEach(el => el.style.setProperty('--tint', c));
}

/* Header artwork: the song that is playing (or the first one) in front, the next two fanned out behind it. */
let artShown = '';
function renderArt() {
  const list = viewTracks(), liked = view === 'liked';
  const show = html => { if (html !== artShown) $('headArt').innerHTML = artShown = html; };
  if (liked || !list.length) return show(`<div class="cover${liked ? ' heart' : ''}">${icon(liked ? 'heart' : 'list')}</div>`);
  const front = current && context === view && list.includes(current) ? current : list[0], at = list.indexOf(front);
  const look = t => art(t) + letter(t), pile = [front], seen = new Set([look(front)]);
  for (let k = 1; k < list.length && pile.length < 3; k++) {
    const t = list[(at + k) % list.length];
    if (!seen.has(look(t))) { seen.add(look(t)); pile.push(t); }
  }
  show(pile.reverse().map(t => coverHtml(t)).join(''));
}

/* ---------- Rendering ---------- */
let shared = false; /* true on a hosted copy that ships its own songs, see loadPublic */
const artistOf = t => t.artist === 'Unknown artist' ? '' : t.artist;
const albumOf = t => t.youtube || t.album === 'Unknown album' ? '' : t.album;
function viewTracks(v = view) {
  if (v === 'all') return tracks;
  if (v === 'liked') return tracks.filter(t => t.liked);
  const p = playlistOf(v);
  return p ? p.ids.map(byId).filter(Boolean) : [];
}
/* Search ignores accents and spelling variants: احمد finds أحمد, and cafe finds Café. */
const fold = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}|\u0640/gu, '').replace(/[ىی]/g, 'ي').replace(/ة/g, 'ه').replace(/ک/g, 'ك');
function visibleTracks() {
  const q = fold(query.trim()), list = viewTracks();
  return q ? list.filter(t => fold(`${t.title} ${t.artist} ${t.album}`).includes(q)) : list;
}
function renderSidebar() {
  $('playlists').innerHTML = playlists.map(p => {
    const first = p.ids.map(byId).find(Boolean);
    return `<button class="nav-item" data-view="${esc(p.id)}" title="${esc(p.name)}">${coverHtml(first)}<span dir="auto">${esc(p.name)}</span></button>`;
  }).join('');
  document.querySelectorAll('[data-view]').forEach(b => b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  playlistOf(view) ? $('tabPlaylists').setAttribute('aria-current', 'page') : $('tabPlaylists').removeAttribute('aria-current');
}
const EQ = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
const RECORD = '<svg class="record" viewBox="0 0 168 168" aria-hidden="true"><g class="disc"><circle cx="76" cy="90" r="66"/><circle cx="76" cy="90" r="24"/><circle cx="76" cy="90" r="4"/><path d="M34 90a42 42 0 0 1 42-42M118 90a42 42 0 0 1-42 42M24 90a52 52 0 0 1 52-52M128 90a52 52 0 0 1-52 52"/></g><path d="M150 14v52l-34 38M108 98l14 12"/><circle cx="150" cy="14" r="8"/></svg>';
const emptyHtml = (h, text, buttons) => `<h2>${h}</h2><p>${text}</p><div class="empty-actions">${buttons.map((b, i) => `<button class="btn${i ? '' : ' btn-primary'}" data-act="${b[0]}">${b[1]}</button>`).join('')}</div>`;

function renderView() {
  const list = viewTracks(), p = playlistOf(view), none = !tracks.length && !p;
  $('hero').hidden = none;
  $('toolbar').hidden = !list.length && !p;
  $('headPlay').hidden = $('headShuffle').hidden = !list.length;
  document.querySelector('.search').hidden = !list.length;
  document.querySelector('.toolbar .share').hidden = view !== 'all'; /* the link opens the whole site, not one playlist */
  $('headMore').hidden = !p && !(view === 'all' && tracks.some(t => t.demo));
  $('headLabel').textContent = p ? 'Playlist' : shared && view === 'all' ? 'Shared with you' : 'Library';
  $('headTitle').textContent = p ? p.name : view === 'all' ? 'All songs' : 'Liked songs';
  $('headMeta').textContent = totals(list);
  $('main').classList.toggle('few', list.length < 8); /* phones hide the search field for short lists */
  renderArt(); applyTint();
  renderRows();
}
const notes = t => [t.youtube && 'YouTube', t.lyrics && 'Lyrics', shared && !t.pub && 'Only on this device'].filter(Boolean);
function renderRows() {
  const list = visibleTracks(), empty = $('empty');
  $('tracks').hidden = !list.length;
  /* A column that would be empty, or the same for every visitor, is left out. */
  $('tracks').classList.toggle('no-album', !list.some(albumOf));
  $('tracks').classList.toggle('no-added', shared && list.every(t => t.pub));
  $('rows').innerHTML = list.map((t, i) => `<tr data-i="${i}" data-id="${esc(t.id)}">
<td class="c-num"><button class="row-play"><span class="n">${i + 1}</span>${EQ}${icon('play')}</button></td>
<td class="c-title"><div class="cell-title">${coverHtml(t, EQ)}<div><div class="t-title" dir="auto" title="${esc(t.title)}">${esc(t.title)}</div><div class="t-sub">${artistOf(t) ? `<bdi class="t-artist">${esc(artistOf(t))}</bdi>` : ''}<span class="t-len">${len(t)}</span>${notes(t).map(n => `<span>${n}</span>`).join('')}</div></div></div></td>
<td class="c-album" dir="auto" title="${esc(albumOf(t))}">${esc(albumOf(t))}</td><td class="c-added">${t.pub ? '' : addedText(t.added)}</td>
<td class="c-time"><div class="cell-time"><button class="icon-btn like">${icon('heart')}</button><span class="time">${len(t)}</span><button class="icon-btn more" aria-haspopup="menu" aria-label="More options for ${esc(iso(t.title))}" title="More options">${icon('more')}</button></div></td></tr>`).join('');
  empty.hidden = !!list.length;
  empty.classList.toggle('full', !tracks.length && !playlistOf(view));
  if (!list.length) {
    if (!tracks.length && !playlistOf(view)) empty.innerHTML = RECORD + emptyHtml('Bring your music in', 'Drop songs or a folder here. Everything stays on this device.', [['files', 'Choose files'], ['folder', 'Choose folder']]) + '<button class="link" data-act="demo">Or try the demo songs</button>';
    else if (viewTracks().length) empty.innerHTML = emptyHtml(`No songs match “${esc(iso(query.trim()))}”`, 'Check the spelling or try another word.', [['clear', 'Clear search']]);
    else if (view === 'liked') empty.innerHTML = emptyHtml('No liked songs yet', 'Tap the heart on any song to keep it here.', [['all', 'Browse all songs']]);
    else empty.innerHTML = emptyHtml('This playlist is empty', 'Add songs from your library to get it started.', [['all', 'Browse all songs']]);
  }
  sync();
}
function setLike(btn, t) { btn.classList.toggle('on', !!t.liked); setLabel(btn, t.liked ? 'Unlike' : 'Like'); }

/* Updates everything that depends on what is playing, without rebuilding rows. */
function sync() {
  const playing = !!current && !audio.paused;
  document.querySelectorAll('#rows tr').forEach(tr => {
    const t = byId(tr.dataset.id), on = current && t === current, b = tr.querySelector('.row-play');
    if (!t) return;
    tr.classList.toggle('current', !!on);
    tr.classList.toggle('playing', !!on && playing);
    setIcon(b, on && playing ? 'pause' : 'play');
    setLabel(b, `${on && playing ? 'Pause' : 'Play'} ${iso(t.title)}`);
    setLike(tr.querySelector('.like'), t);
  });
  setIcon($('play'), playing ? 'pause' : 'play'); setLabel($('play'), playing ? 'Pause' : 'Play');
  const here = playing && context === view;
  setIcon($('headPlay'), here ? 'pause' : 'play'); $('headPlay').querySelector('span').textContent = here ? slow ? 'Loading' : 'Pause' : 'Play';
  $('headPlay').classList.toggle('here', here);
  /* Before anything plays, the bar shows the song that Play will start. */
  const first = current || visibleTracks()[0] || tracks[0];
  $('nowTitle').textContent = $('nowTitle').title = first ? first.title : 'Nothing playing';
  $('nowArtist').textContent = !first ? '' : !current ? 'Press play to start' : slow ? 'Loading…' : artistOf(current);
  $('bar').classList.toggle('idle', !current); paint($('nowCover'), first);
  $('lyricsBtn').classList.toggle('has', !!(current && current.lyrics));
  $('nowLike').hidden = $('expand').hidden = !current; if (current) setLike($('nowLike'), current);
  $('seek').disabled = $('prev').disabled = $('next').disabled = !current;
  $('play').disabled = !current && !tracks.length;
  $('shuffle').classList.toggle('on', shuffle); $('shuffle').setAttribute('aria-pressed', shuffle);
  $('repeat').classList.toggle('on', repeat !== 'off'); setIcon($('repeat'), repeat === 'one' ? 'repeat1' : 'repeat'); setLabel($('repeat'), 'Repeat: ' + repeat);
  const silent = muted || !volume;
  setIcon($('mute'), silent ? 'mute' : 'vol'); setLabel($('mute'), silent ? 'Unmute' : 'Mute');
  $('volume').value = muted ? 0 : volume; $('volume').style.setProperty('--p', (muted ? 0 : volume) * 100 + '%');
  $('volume').setAttribute('aria-valuetext', Math.round((muted ? 0 : volume) * 100) + '%');
  $('vizTitle').textContent = current ? current.title : ''; $('vizArtist').textContent = current ? artistOf(current) : '';
  $('vizIdle').hidden = !!current;
  document.title = playing ? [current.title, artistOf(current)].filter(Boolean).join(' · ') : PAGE_TITLE;
  wakeHero();
}
function syncTime() {
  const d = isFinite(audio.duration) && audio.duration || (current && current.duration) || 0, s = $('seek');
  const now = current ? audio.currentTime : 0;
  s.max = d || 1; s.value = now; s.style.setProperty('--p', (d ? now / d * 100 : 0) + '%');
  $('bar').style.setProperty('--p', (d ? now / d * 100 : 0) + '%');
  s.setAttribute('aria-valuetext', `${clock(now)} of ${clock(d)}`);
  $('timeNow').textContent = clock(now); $('timeEnd').textContent = clock(d);
  syncLyrics();
}

/* ---------- Loading feedback ---------- */
let busy = false, slow = false, slowTimer = 0, longTimer = 0;
/* `busy` is true while a song should be playing but has no sound yet. It only shows after 300ms, so quick starts don't flash. */
function setBusy(on) {
  if (on === busy) return;
  busy = on; clearTimeout(slowTimer); clearTimeout(longTimer);
  const show = v => { slow = v; document.body.classList.toggle('busy', v); $('play').setAttribute('aria-busy', v); sync(); };
  if (!on) { if (slow) show(false); return; }
  slowTimer = setTimeout(show, 300, true);
  if (current && current.url) longTimer = setTimeout(toast, 9000, 'Still loading. Long songs can take a moment on a slow connection.');
}
/* The lighter part of the seek bar is how much of a hosted song has arrived. */
function syncBuffer() {
  let end = 0; const b = el.buffered, d = el.duration;
  if (current && current.url && d > 0 && isFinite(d)) for (let i = 0; i < b.length; i++) if (b.start(i) <= el.currentTime + 1) end = Math.max(end, b.end(i));
  $('seek').style.setProperty('--b', (end ? end / d * 100 : 0) + '%');
}

/* ---------- Playback ---------- */
const el = $('audio');
/* YouTube songs play in YouTube's embedded player. `audio` below hides which of the two is in use. */
const yt = { on: false, player: null, ready: false, paused: true, ended: false, id: '', want: false, nudge: 0 };
function ytApi() {
  if (!yt.api) yt.api = new Promise((resolve, reject) => {
    if (window.YT && YT.Player) return resolve();
    window.onYouTubeIframeAPIReady = resolve;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { yt.api = null; reject(); }; document.head.append(s);
  });
  return yt.api;
}
function ytShow(on) { if (!on) setBusy(false); yt.on = on; $('yt').hidden = !on; document.body.classList.toggle('has-yt', on); }
async function ytLoad(id, autoplay) {
  Object.assign(yt, { id, want: autoplay, paused: true, ended: false }); ytShow(true); clearTimeout(yt.nudge); setBusy(autoplay);
  if (autoplay) yt.nudge = setTimeout(() => { if (yt.on && yt.id === id && yt.want && yt.paused) { setBusy(false); toast('Tap the video to start it'); } }, 5000);
  if (yt.ready) return autoplay ? yt.player.loadVideoById(id) : yt.player.cueVideoById(id);
  if (yt.player) return;
  try { await ytApi(); } catch (e) { if (yt.on) { setBusy(false); toast("Can't reach YouTube. Check your connection and try again.", true); } return; }
  if (yt.player || !yt.on) return;
  const first = yt.id;
  yt.player = new YT.Player('ytPlayer', {
    width: '100%', height: '100%', videoId: first, playerVars: { autoplay: yt.want ? 1 : 0, playsinline: 1, rel: 0 },
    events: {
      onReady: () => {
        yt.ready = true; applyVolume();
        if (!yt.on) yt.player.stopVideo();
        else if (yt.id !== first) yt.want ? yt.player.loadVideoById(yt.id) : yt.player.cueVideoById(yt.id);
        else if (yt.want) yt.player.playVideo();
      },
      onStateChange: e => {
        if (!yt.on) return;
        if (e.data === 3) return setBusy(yt.want);
        if (e.data >= 0) setBusy(false);
        if (e.data === 1) Object.assign(yt, { paused: false, ended: false });
        else if (e.data === 0) { Object.assign(yt, { paused: true, ended: true }); sync(); return step(1, true); }
        else if (e.data === 2) Object.assign(yt, { paused: true, want: false });
        else return;
        sync(); syncTime();
      },
      onError: e => {
        if (!yt.on || !current) return;
        yt.want = false; clearTimeout(yt.nudge); setBusy(false);
        toast(e.data === 153 ? 'YouTube songs only play when the site is online.' : `YouTube can't play ${iso(current.title)} here.`, true);
        if (e.data !== 153 && qi < queue.length - 1) step(1, true); else sync();
      }
    }
  });
}
setInterval(() => { if (yt.on && !yt.paused) syncTime(); }, 250);
const audio = {
  get paused() { return yt.on ? yt.paused : el.paused; },
  get duration() { return yt.on ? (yt.ready && yt.player.getDuration && yt.player.getDuration()) || (current && current.duration) || 0 : el.duration; },
  get currentTime() { return yt.on ? (yt.ready && !yt.ended && yt.player.getCurrentTime && yt.player.getCurrentTime()) || 0 : el.currentTime; },
  set currentTime(s) { if (!yt.on) el.currentTime = s; else if (yt.ready) yt.player.seekTo(s, true); },
  get error() { return yt.on ? null : el.error; },
  pause() { if (!yt.on) return el.pause(); yt.want = false; if (yt.ready) yt.player.pauseVideo(); },
  play() { if (!yt.on) return el.play(); yt.want = true; if (yt.ready) yt.player.playVideo(); else ytLoad(yt.id, true); return Promise.resolve(); }
};
let ctx = null, analyser = null, gain = null, srcUrl = null, resumeAt = 0;
function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); analyser = ctx.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0.82; analyser.minDecibels = -85; analyser.maxDecibels = -14;
    gain = ctx.createGain();
    ctx.createMediaElementSource(el).connect(analyser); analyser.connect(gain); gain.connect(ctx.destination);
    applyVolume();
  }
  if (ctx.state !== 'running') ctx.resume();
}
/* Volume sits after the analyser, so the visualizer still moves when the sound is low. */
function applyVolume() {
  const v = muted ? 0 : volume * volume;
  if (gain) { el.volume = 1; gain.gain.setTargetAtTime(v, ctx.currentTime, 0.015); } else el.volume = v;
  if (yt.ready) { yt.player.setVolume(volume * 100); muted ? yt.player.mute() : yt.player.unMute(); }
}
function load(t, autoplay = true) {
  setBusy(false); current = t; resumeAt = 0; renderArt();
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  srcUrl = null;
  if (t.youtube) {
    el.pause(); el.removeAttribute('src'); el.load(); ytLoad(t.youtube, autoplay);
    mediaInfo(null); renderLyrics(); sync(); syncTime(); applyTint(); liftRow(); return;
  }
  if (yt.on) { audio.pause(); ytShow(false); }
  srcUrl = t.url ? null : URL.createObjectURL(t.file || renderDemo(t));
  el.src = t.url || srcUrl;
  if (autoplay) { play(); setBusy(!!t.url); }
  mediaInfo(t); renderLyrics(); sync(); syncTime(); applyTint();
}
/* The video sits over the bottom of the list. If it would hide the row that is playing, scroll that row above it. */
function liftRow() {
  const tr = $('rows').querySelector('.current'), v = $('yt').getBoundingClientRect(), r = tr && tr.getBoundingClientRect();
  if (r && r.bottom > v.top && r.top < v.bottom) $('main').scrollBy({ top: r.bottom - v.top + 8, behavior: reduced.matches ? 'auto' : 'smooth' });
}
function play() { if (!yt.on) initAudio(); audio.play().catch(e => { if (e.name !== 'AbortError' && e.name !== 'NotSupportedError') { setBusy(false); sync(); } }); }
function toggle() {
  if (!current) { const l = visibleTracks(); return playFrom(l.length ? l : tracks, 0, l.length ? view : 'all'); }
  if (audio.error) { /* the last try failed: load the song again and carry on from the same place */
    const at = el.currentTime || resumeAt; load(current); resumeAt = at;
  } else audio.paused ? play() : audio.pause();
}
function playFrom(list, i, from) {
  if (!list.length) return;
  source = list.map(t => t.id); context = from;
  if (shuffle) { const id = source[i]; queue = [id].concat(shuffled(source.filter((_, k) => k !== i))); qi = 0; }
  else { queue = source.slice(); qi = i; }
  load(byId(queue[qi]));
}
/* After a media error the element must be reloaded before it can play again. */
function rewind() { if (yt.on && yt.ended) { yt.ended = false; yt.player.cueVideoById(yt.id); syncTime(); } else if (audio.error) load(current, false); else { audio.currentTime = 0; syncTime(); } }
function step(dir, auto) {
  if (!current) return;
  if (auto && repeat === 'one') { rewind(); return play(); }
  if (dir < 0 && (audio.currentTime > 3 || (qi === 0 && repeat !== 'all'))) return rewind();
  let n = qi + dir;
  if (n >= queue.length) {
    if (repeat !== 'all') { audio.pause(); return rewind(); }
    if (shuffle) queue = shuffled(queue);
    n = 0;
  }
  if (n < 0) n = queue.length - 1;
  qi = n; load(byId(queue[qi]), auto || !audio.paused);
}
function stop() {
  audio.pause(); if (yt.on) ytShow(false); current = null; queue = source = []; qi = -1; context = null;
  el.removeAttribute('src'); el.load(); mediaInfo(null); renderLyrics(); renderArt(); sync(); syncTime(); applyTint(); setExpanded(false);
}
function toggleShuffle() {
  shuffle = !shuffle;
  if (current) {
    if (shuffle) { queue = [current.id].concat(shuffled(queue.filter((_, i) => i !== qi))); qi = 0; }
    else { queue = source.slice(); qi = queue.indexOf(current.id); if (qi < 0) { queue.unshift(current.id); qi = 0; } }
  }
  sync(); saveMeta();
}
function setVolume(v) { volume = clamp(Math.round(v * 100) / 100, 0, 1); muted = false; applyVolume(); sync(); saveMeta(); }
function toggleMute() { if (!volume) return setVolume(0.5); muted = !muted; applyVolume(); sync(); saveMeta(); }
function seekBy(s) { if (current) { audio.currentTime = clamp(audio.currentTime + s, 0, audio.duration || 0); syncTime(); } }
function mediaInfo(t) {
  if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
  const pic = t && (t.coverUrl ? new URL(t.coverUrl, location.href).href : coverUrls.get(t.id)); /* shown on a phone's lock screen */
  navigator.mediaSession.metadata = t ? new MediaMetadata({ title: t.title, artist: artistOf(t), album: albumOf(t), artwork: pic ? [{ src: pic }] : [] }) : null;
}
if ('mediaSession' in navigator) {
  const on = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch (e) { /* action not supported */ } };
  on('play', toggle); on('pause', toggle); on('previoustrack', () => step(-1)); on('nexttrack', () => step(1));
}
let wasPlaying = false; /* still true when 'error' fires, because 'pause' follows it */
el.addEventListener('play', () => { wasPlaying = true; if (el.readyState < 3) setBusy(true); sync(); });
el.addEventListener('pause', () => { wasPlaying = false; if (!yt.on) setBusy(false); sync(); });
el.addEventListener('waiting', () => { if (!el.paused) setBusy(true); });
el.addEventListener('playing', () => setBusy(false));
el.addEventListener('ended', () => step(1, true));
el.addEventListener('loadedmetadata', () => { if (resumeAt) el.currentTime = resumeAt; resumeAt = 0; });
['timeupdate', 'loadedmetadata', 'seeked'].forEach(e => el.addEventListener(e, syncTime));
['progress', 'timeupdate', 'loadedmetadata', 'emptied'].forEach(e => el.addEventListener(e, syncBuffer));
el.addEventListener('error', () => {
  if (!current || !audio.error) return;
  /* Chromium can fail when seeking into the last moments of a FLAC file: treat that as the end of the song. */
  if (audio.error.code === 2 && current.duration > 2 && current.duration - audio.currentTime < 2) return wasPlaying ? step(1, true) : rewind();
  setBusy(false);
  if (current.url) toast(`${iso(current.title)} didn't load. Check your connection and try again.`, true);
  else cantPlay(current.fileName || current.title);
  sync();
});

/* ---------- Demo synth: builds four looping layers, then arranges them into a WAV ---------- */
function renderDemo(t) {
  const SR = 22050, s = t.synth, beat = 60 / s.bpm, bar = beat * 4, L = Math.round(bar * 8 * SR), TAU = Math.PI * 2;
  const layer = () => new Float32Array(L), pad = layer(), bass = layer(), arp = layer(), drum = layer();
  let r = hash(t.title) || 1;
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  /* Notes wrap round the loop point so there is no click or gap. */
  function note(buf, at, len, f, amp, attack, release, harm) {
    const start = Math.round(at * SR), n = Math.round((len + release) * SR), w = TAU * f / SR;
    for (let i = 0; i < n; i++) {
      const x = i / SR, env = Math.min(1, x / attack) * (x > len ? Math.max(0, 1 - (x - len) / release) : 1);
      let y = Math.sin(w * i);
      for (let h = 0; h < harm.length; h++) y += harm[h] * Math.sin(w * (h + 2) * i);
      buf[(start + i) % L] += y * env * amp;
    }
  }
  function pluck(at, f, amp) {
    const start = Math.round(at * SR), n = Math.round(0.9 * SR), w = TAU * f / SR;
    for (let i = 0; i < n; i++) {
      const y = (Math.sin(w * i) + 0.35 * Math.sin(2 * w * i) * Math.exp(-i / 2500)) * Math.exp(-i / 4600) * Math.min(1, i / 60) * amp;
      arp[(start + i) % L] += y;
      arp[(start + i + Math.round(beat * 0.75 * SR)) % L] += y * 0.35;
    }
  }
  function hit(at, kind) {
    const start = Math.round(at * SR), n = Math.round((kind === 'hat' ? 0.05 : kind === 'snare' ? 0.18 : 0.28) * SR);
    let ph = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n; let y;
      if (kind === 'kick') { ph += TAU * (46 + 90 * Math.exp(-i / 500)) / SR; y = Math.sin(ph) * (1 - k) * 0.5; }
      else { const w = rnd() * 2 - 1; y = (w - last) * Math.pow(1 - k, 3) * (kind === 'hat' ? 0.05 : 0.13); last = w; }
      drum[(start + i) % L] += y;
    }
  }
  for (let b = 0; b < 8; b++) {
    const chord = s.prog[Math.floor(b / 2)], at = b * bar;
    if (b % 2 === 0) chord.forEach((c, i) => {
      note(pad, at, bar * 2 - 0.3, hz(s.root + 12 + c), 0.055, 0.5, 0.8, [0.3, 0.12]);
      note(pad, at, bar * 2 - 0.3, hz(s.root + 12 + c) * 1.004, 0.04, 0.7, 0.8, [0.2]);
      if (!i) note(pad, at, bar * 2 - 0.3, hz(s.root + 24 + c), 0.02, 0.9, 0.8, []);
    });
    [0, 1.5, 2.5].forEach((q, i) => note(bass, at + q * beat, beat * (i ? 0.6 : 1.1), hz(s.root - 12 + chord[0]), 0.17, 0.01, 0.12, [0.35, 0.1]));
    for (let q = 0; q < 8; q++) {
      if (rnd() < 0.78) pluck(at + q * beat / 2, hz(s.root + 24 + chord[(q * 3 + b) % 4]), 0.08 + rnd() * 0.05);
      hit(at + q * beat / 2, 'hat');
    }
    [0, 2, 2.75].forEach(q => hit(at + q * beat, 'kick'));
    [1, 3].forEach(q => hit(at + q * beat, 'snare'));
  }
  const N = Math.round(t.duration * SR), wav = new DataView(new ArrayBuffer(44 + N * 2));
  const str = (o, x) => { for (let i = 0; i < x.length; i++) wav.setUint8(o + i, x.charCodeAt(i)); };
  str(0, 'RIFF'); wav.setUint32(4, 36 + N * 2, true); str(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, SR, true); wav.setUint32(28, SR * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); str(36, 'data'); wav.setUint32(40, N * 2, true);
  const PLAN = [[1, 0, .7, 0], [1, 1, .8, .8], [1, 1, 1, 1], [1.2, .5, .6, 0]]; /* pad, bass, arp, drums */
  const pcm = new Int16Array(wav.buffer, 44), half = L / 2, xf = SR * 0.05, fade = SR * 5;
  for (let i = 0; i < N; i++) {
    const k = i % L, sec = Math.floor(i / half), g = PLAN[sec < 1 ? 0 : sec % 8 === 7 ? 3 : sec % 4 === 1 ? 1 : 2];
    const inSec = i - sec * half, edge = Math.min(1, inSec / xf);
    let y = pad[k] * g[0] + (bass[k] * g[1] + arp[k] * g[2] + drum[k] * g[3]) * edge;
    y *= Math.min(1, (N - i) / fade);
    pcm[i] = Math.tanh(y * 1.3) * 30000;
  }
  return new Blob([wav.buffer], { type: 'audio/wav' });
}

/* ---------- Reading song files ---------- */
const AUDIO_EXT = /\.(mp3|m4a|m4b|mp4|mpeg|mpga|aac|flac|ogg|oga|opus|wav|webm|aif|aiff|wma|alac)$/i;
const baseName = n => n.replace(/\.[^.]+$/, '');
/* File names often carry invisible direction marks, or underscores in place of spaces. */
function tidy(s) {
  s = String(s || '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
  if (!/\s/.test(s.trim())) s = s.replace(/_+/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}
/* The song's own tags come first, then the file name: "03 - Artist - Title". */
function describe(fileName, tag) {
  const name = tidy(tidy(baseName(fileName)).replace(/^\d{1,3}[\s._-]+(?=\D)/, '')), dash = name.split(' - ');
  return {
    title: tidy(tag.title) || (dash.length > 1 ? dash.slice(1).join(' - ') : name) || fileName,
    artist: tidy(tag.artist) || (dash.length > 1 ? dash[0] : 'Unknown artist'), album: tidy(tag.album) || 'Unknown album'
  };
}
const text = (bytes, enc) => new TextDecoder(enc).decode(bytes);
const ascii = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
const readBytes = async (file, a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());

function parseId3(b) {
  const out = {}, ver = b[3], ss = o => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
  const end = Math.min(b.length, 10 + ss(6));
  if (ver < 4 && b[5] & 0x80) { /* undo unsynchronisation */
    const c = [...b.subarray(0, 10)]; for (let i = 10; i < end; i++) { c.push(b[i]); if (b[i] === 255 && b[i + 1] === 0) i++; }
    const clean = Uint8Array.from(c); clean[5] &= 0x7F; return parseId3(clean);
  }
  let o = 10;
  if (b[5] & 0x40) o += ver === 4 ? ss(10) : 4 + new DataView(b.buffer, b.byteOffset).getUint32(10);
  const enc = e => e === 1 ? 'utf-16le' : e === 2 ? 'utf-16be' : e === 3 ? 'utf-8' : 'windows-1252';
  const decode = (e, d) => { if (e === 1 && d[0] === 0xFE && d[1] === 0xFF) return text(d.subarray(2), 'utf-16be'); return text(d, enc(e)); };
  const nul = (d, i, e) => { const wide = e === 1 || e === 2; for (; i < d.length; i += wide ? 2 : 1) if (!d[i] && (!wide || !d[i + 1])) return [i, i + (wide ? 2 : 1)]; return [d.length, d.length]; };
  const names = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TALB: 'album', TAL: 'album' };
  const hd = ver === 2 ? 6 : 10;
  while (o + hd < end && b[o]) {
    const id = ascii(b, o, ver === 2 ? 3 : 4);
    const size = ver === 2 ? (b[o + 3] << 16) | (b[o + 4] << 8) | b[o + 5] : ver === 4 ? ss(o + 4) : ((b[o + 4] << 24) | (b[o + 5] << 16) | (b[o + 6] << 8) | b[o + 7]) >>> 0;
    let d = b.subarray(o + hd, Math.min(end, o + hd + size));
    if (ver === 4 && b[o + 9] & 1) d = d.subarray(4);
    o += hd + size;
    if (!d.length) continue;
    if (names[id]) out[names[id]] = decode(d[0], d.subarray(1)).replace(/^\uFEFF/, '').split('\0')[0].trim();
    else if (id === 'USLT' || id === 'ULT') out.lyrics = decode(d[0], d.subarray(nul(d, 4, d[0])[1])).replace(/\uFEFF|\0/g, '');
    else if ((id === 'APIC' || id === 'PIC') && !out.cover) {
      let i, mime;
      if (id === 'PIC') { mime = /png/i.test(ascii(d, 1, 3)) ? 'image/png' : 'image/jpeg'; i = 5; }
      else { const z = nul(d, 1, 0); mime = ascii(d, 1, z[0] - 1); i = z[1] + 1; }
      out.cover = new Blob([d.slice(nul(d, i, d[0])[1])], { type: mime.includes('/') ? mime : 'image/jpeg' });
    }
  }
  return out;
}
async function parseFlac(file) {
  const out = {}; let o = 4, last = false;
  while (!last && o < file.size) {
    const h = await readBytes(file, o, o + 4); if (h.length < 4) break;
    last = !!(h[0] & 128); const type = h[0] & 127, size = (h[1] << 16) | (h[2] << 8) | h[3]; o += 4;
    if (type === 4 || (type === 6 && !out.cover)) {
      const b = await readBytes(file, o, o + size), v = new DataView(b.buffer);
      if (type === 4) {
        let p = 4 + v.getUint32(0, true), n = v.getUint32(p, true); p += 4;
        while (n--) {
          const len = v.getUint32(p, true), s = text(b.subarray(p + 4, p + 4 + len)), eq = s.indexOf('='), k = s.slice(0, eq).toLowerCase(), val = s.slice(eq + 1); p += 4 + len;
          if (['title', 'artist', 'album'].includes(k)) out[k] = out[k] || val; else if (/^(unsynced)?lyrics$/.test(k)) out.lyrics = val;
        }
      } else {
        let p = 4; const ml = v.getUint32(p), mime = ascii(b, p + 4, ml); p += 4 + ml; p += 4 + v.getUint32(p) + 16;
        out.cover = new Blob([b.slice(p + 4, p + 4 + v.getUint32(p))], { type: mime });
      }
    }
    o += size;
  }
  return out;
}
async function parseMp4(file) {
  const out = {}; let o = 0;
  while (o + 8 <= file.size) {
    const h = await readBytes(file, o, o + 16), v = new DataView(h.buffer);
    let size = v.getUint32(0); if (size === 1) size = Number(v.getBigUint64(8)); if (size === 0) size = file.size - o;
    if (size < 8) break;
    if (ascii(h, 4, 4) === 'moov') {
      const b = await readBytes(file, o, o + size), m = new DataView(b.buffer);
      const walk = (a, end) => {
        while (a + 8 <= end) {
          const n = m.getUint32(a), id = ascii(b, a + 4, 4); if (n < 8) break;
          if (id === 'udta' || id === 'ilst' || id === 'moov') walk(a + 8, a + n);
          else if (id === 'meta') walk(a + 12, a + n);
          else {
            const key = { '\xA9nam': 'title', '\xA9ART': 'artist', '\xA9alb': 'album', '\xA9lyr': 'lyrics', covr: 'cover' }[id];
            if (key && ascii(b, a + 12, 4) === 'data') {
              const d = b.slice(a + 24, a + 8 + m.getUint32(a + 8));
              out[key] = key === 'cover' ? new Blob([d], { type: b[a + 19] === 14 ? 'image/png' : 'image/jpeg' }) : text(d);
            }
          }
          a += n;
        }
      };
      walk(0, b.length); break;
    }
    o += size;
  }
  return out;
}
/* WAV: titles live in a LIST/INFO chunk or an embedded ID3 chunk. */
async function parseWav(file) {
  const out = {}; let o = 12;
  while (o + 8 <= file.size) {
    const h = await readBytes(file, o, o + 8), id = ascii(h, 0, 4), size = new DataView(h.buffer).getUint32(4, true);
    if (/^id3 $/i.test(id)) Object.assign(out, parseId3(await readBytes(file, o + 8, o + 8 + size)));
    else if (id === 'LIST') {
      const b = await readBytes(file, o + 8, o + 8 + size), v = new DataView(b.buffer);
      if (ascii(b, 0, 4) === 'INFO') for (let p = 4; p + 8 <= b.length;) {
        const n = v.getUint32(p + 4, true), key = { INAM: 'title', IART: 'artist', IPRD: 'album' }[ascii(b, p, 4)], raw = b.subarray(p + 8, p + 8 + n);
        if (key && !out[key]) { let val; try { val = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch (e) { val = text(raw, 'windows-1252'); } out[key] = val.split('\0')[0].trim(); }
        p += 8 + n + (n & 1);
      }
    }
    o += 8 + size + (size & 1);
  }
  return out;
}
async function readTags(file) {
  try {
    const h = await readBytes(file, 0, 12);
    if (ascii(h, 0, 3) === 'ID3') return parseId3(await readBytes(file, 0, 10 + ((h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9])));
    if (ascii(h, 0, 4) === 'fLaC') return await parseFlac(file);
    if (ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'WAVE') return await parseWav(file);
    if (ascii(h, 4, 4) === 'ftyp') return await parseMp4(file);
  } catch (e) { /* damaged tags: use the file name instead */ }
  return {};
}
function readDuration(file) {
  return new Promise((resolve, reject) => {
    const a = new Audio(), url = URL.createObjectURL(file);
    const done = fn => { clearTimeout(timer); URL.revokeObjectURL(url); fn(); };
    const timer = setTimeout(() => done(reject), 15000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => { const d = a.duration; done(() => resolve(isFinite(d) ? d : 0)); };
    a.onerror = () => done(reject);
    a.src = url;
  });
}
const cantPlay = name => toast(`Can't play ${iso(name)}. This browser doesn't support the format.`, true);

const nameKey = n => baseName(n).trim().toLowerCase();
/* An .lrc matches a song by file name first, then "artist - title", then title. */
function songForLrc(key) {
  return tracks.find(t => t.fileName && nameKey(t.fileName) === key) ||
    tracks.find(t => `${t.artist} - ${t.title}`.toLowerCase() === key) || tracks.find(t => t.title.toLowerCase() === key);
}
async function matchLyrics(lrc) {
  const done = [], missed = [];
  for (const [key, f] of lrc) {
    const t = songForLrc(key);
    if (t) { t.lyrics = await f.text(); done.push(t); } else missed.push(f.name);
  }
  if (done.length) {
    if (done.includes(current)) renderLyrics();
    toast(done.length === 1 ? `Lyrics added to ${iso(done[0].title)}` : `Lyrics added to ${songs(done.length)}`);
    await saveTracks(done);
  }
  if (missed.length) toast(missed.length === 1 ? `No song matches ${iso(missed[0])}` : `${missed.length} lyrics files don't match a song`, true);
}

async function addFiles(files) {
  files = [...files];
  const audioFiles = files.filter(f => AUDIO_EXT.test(f.name) || /^audio\//.test(f.type));
  const pathOf = f => f.webkitRelativePath || f.folderPath || f.name;
  audioFiles.sort((a, b) => pathOf(a).localeCompare(pathOf(b), undefined, { numeric: true, sensitivity: 'base' }));
  const stamp = Date.now();
  const lrc = new Map(files.filter(f => /\.lrc$/i.test(f.name)).map(f => [nameKey(f.name), f]));
  const progress = audioFiles.length > 5 ? toast(`Adding ${songs(audioFiles.length)}…`, false, true) : null;
  const target = playlistOf(view), added = [], failed = []; let repeats = 0;
  for (const f of audioFiles) {
    const same = tracks.concat(added).find(t => t.fileName === f.name && t.file && t.file.size === f.size);
    if (same) { repeats++; continue; }
    try {
      const duration = await readDuration(f), tag = await readTags(f);
      const words = lrc.get(nameKey(f.name));
      if (words) lrc.delete(nameKey(f.name));
      added.push({
        id: uid(), fileName: f.name, file: f, duration, added: stamp - added.length, liked: false, ...describe(f.name, tag),
        cover: tag.cover && tag.cover.size ? tag.cover : null, lyrics: words ? await words.text() : tag.lyrics || ''
      });
    } catch (e) { failed.push(f.name); }
  }
  if (progress) progress.remove();
  if (added.length) {
    tracks = added.concat(tracks);
    if (target) { target.ids.push(...added.map(t => t.id)); saveMeta(); }
    renderSidebar(); renderView(); toast(`${songs(added.length)} added${shared ? '. Only you can see ' + (added.length > 1 ? 'them' : 'it') + ', on this device' : ''}`);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    await saveTracks(added);
  } else if (repeats) toast('Already in your library');
  else if (!failed.length && !lrc.size) toast('No songs found to add', true);
  if (lrc.size) await matchLyrics(lrc);
  failed.slice(0, 3).forEach(cantPlay);
}

/* Drag and drop, including folders */
async function filesFrom(entry) {
  if (entry.isFile) return new Promise(r => entry.file(f => r([Object.assign(f, { folderPath: entry.fullPath })]), () => r([])));
  const reader = entry.createReader(), out = [];
  for (;;) {
    const batch = await new Promise(r => reader.readEntries(r, () => r([])));
    if (!batch.length) return out;
    for (const e of batch) out.push(...await filesFrom(e));
  }
}
/* Chrome blocks the entry API above on file:// pages, so file system handles are tried first. */
async function filesFromHandle(h, path = '') {
  path += '/' + h.name;
  if (h.kind === 'file') return [Object.assign(await h.getFile(), { folderPath: path })];
  const out = [];
  for await (const child of h.values()) out.push(...await filesFromHandle(child, path));
  return out;
}
let dragDepth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { e.preventDefault(); dragDepth++; $('drop').hidden = false; } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; $('drop').hidden = true; } });
addEventListener('drop', async e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth = 0; $('drop').hidden = true;
  const plain = [...e.dataTransfer.files], entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.some(x => x.isDirectory)) return addFiles(plain);
  /* Handles must be requested before the first await, while the drop data is still readable. */
  const handles = [...e.dataTransfer.items].filter(i => i.kind === 'file' && i.getAsFileSystemHandle).map(i => i.getAsFileSystemHandle());
  let all = [];
  try { for (const h of await Promise.all(handles)) if (h) all.push(...await filesFromHandle(h)); } catch (err) { all = []; }
  if (!all.length) for (const x of entries) all.push(...await filesFrom(x));
  if (all.length) addFiles(all); else toast("Can't read that folder. Use Add music, then Choose folder.", true);
});

/* ---------- Library actions ---------- */
function toggleLike(t) {
  t.liked = !t.liked; saveTracks([t]);
  if (view === 'liked') { renderView(); $('main').focus(); } else sync();
}
function removeTracks(ids) {
  const gone = new Set(ids), wasPlaying = !audio.paused, lost = current && gone.has(current.id);
  tracks = tracks.filter(t => !gone.has(t.id));
  playlists.forEach(p => { p.ids = p.ids.filter(id => !gone.has(id)); });
  const after = queue.slice(qi + (lost ? 0 : 1)).filter(id => !gone.has(id));
  queue = queue.slice(0, qi + (lost ? 0 : 1)).filter(id => !gone.has(id)); qi = queue.length - (lost ? 0 : 1);
  queue = queue.concat(after); source = source.filter(id => !gone.has(id));
  dropTracks(ids); saveMeta();
  ids.forEach(id => { if (coverUrls.has(id)) { URL.revokeObjectURL(coverUrls.get(id)); coverUrls.delete(id); } });
  if (lost) after.length ? load(byId(queue[qi]), wasPlaying) : stop();
  renderSidebar(); renderView(); $('main').focus();
}
function addToPlaylist(p, t) {
  if (!p.ids.includes(t.id)) p.ids.push(t.id);
  saveMeta(); renderSidebar(); if (view === p.id) renderView();
  toast(`Added to ${iso(p.name)}`);
}
async function createPlaylist(t) {
  const name = await ask({ title: 'New playlist', ok: 'Create', input: '' });
  if (!name) return;
  const p = { id: 'pl-' + uid(), name, ids: t ? [t.id] : [] };
  playlists.push(p); saveMeta();
  if (t) { renderSidebar(); toast(`Added to ${iso(name)}`); } else go(p.id);
}
function go(v) {
  view = v; query = $('search').value = ''; renderSidebar(); renderView(); $('main').scrollTop = 0;
  if (small.matches) showLyrics(false);
}

/* ---------- Menus, dialog, toasts ---------- */
let menuAnchor = null;
function openMenu(anchor, items, note) {
  const m = $('menu'), r = anchor.getBoundingClientRect(); menuAnchor = anchor;
  m.innerHTML = note ? `<p>${note}</p>` : ''; m.hidden = false; $('scrim').hidden = !small.matches;
  items.forEach(([label, fn, keep]) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dir = 'auto'; b.textContent = label;
    b.onclick = () => { if (!keep) closeMenu(true); fn(); }; m.append(b);
  });
  m.style.left = clamp(r.right - m.offsetWidth, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + 'px';
  m.querySelector('button').focus();
}
function closeMenu(refocus) { if ($('menu').hidden) return; $('menu').hidden = $('scrim').hidden = true; if (refocus && menuAnchor && menuAnchor.isConnected) menuAnchor.focus(); }
$('menu').addEventListener('keydown', e => {
  const b = [...$('menu').querySelectorAll('button')], i = b.indexOf(document.activeElement);
  const n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
  if (n !== undefined) { e.preventDefault(); b[(n + b.length) % b.length].focus(); }
  else if (e.key === 'Tab') { e.preventDefault(); closeMenu(true); }
});
addEventListener('pointerdown', e => { if (!$('menu').contains(e.target) && e.target !== $('scrim')) closeMenu(); });
$('scrim').onclick = () => closeMenu(true); /* on click, so the tap cannot reach the row underneath */
addEventListener('resize', () => closeMenu());
$('main').addEventListener('scroll', () => closeMenu());

function trackMenu(anchor, t) {
  const p = playlistOf(view);
  const items = [
    ['Play next', () => {
      if (!current) return playFrom([t], 0, null);
      queue.splice(qi + 1, 0, t.id); toast(`Playing ${iso(t.title)} next`);
    }],
    ['Add to playlist', () => openMenu(anchor, playlists.map(x => [x.name, () => addToPlaylist(x, t)]).concat([['New playlist', () => createPlaylist(t)]])), true],
    [t.liked ? 'Unlike' : 'Like', () => toggleLike(t)]
  ];
  if (p) items.push(['Remove from playlist', () => { p.ids = p.ids.filter(id => id !== t.id); saveMeta(); renderSidebar(); renderView(); $('main').focus(); }]);
  if (!t.pub) items.push(['Remove from library', () => removeTracks([t.id])]);
  openMenu(anchor, items);
}
function headMenu() {
  const p = playlistOf(view);
  if (!p) return openMenu($('headMore'), [['Remove demo songs', () => {
    playlists = playlists.filter(x => !x.ids.length || !x.ids.every(id => (byId(id) || {}).demo));
    removeTracks(tracks.filter(t => t.demo).map(t => t.id));
  }]]);
  openMenu($('headMore'), [
    ['Rename', async () => { const name = await ask({ title: 'Rename playlist', ok: 'Save', input: p.name }); if (name) { p.name = name; saveMeta(); renderSidebar(); renderView(); } }],
    ['Delete playlist', async () => {
      if (!await ask({ title: `Delete “${iso(p.name)}”?`, text: 'The songs stay in your library.', ok: 'Delete' })) return;
      playlists = playlists.filter(x => x !== p); saveMeta(); go('all');
    }]
  ]);
}
function ask({ title, text: msg = '', ok, input }) {
  const d = $('dialog'), field = $('dlgInput'), hasInput = input !== undefined;
  $('dlgTitle').textContent = title; $('dlgText').textContent = msg; $('dlgText').hidden = !msg; $('dlgOk').textContent = ok;
  field.hidden = !hasInput; field.required = hasInput; field.value = input || '';
  d.returnValue = ''; d.showModal(); if (hasInput) field.select();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'ok' && (hasInput ? field.value.trim() : true)), { once: true }));
}
$('dlgCancel').onclick = () => $('dialog').close('');
function toast(msg, bad, sticky) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' error' : ''); t.textContent = msg;
  $('toasts').append(t); if (!sticky) setTimeout(() => t.remove(), bad ? 7000 : 3500);
  return t;
}

/* ---------- Lyrics ---------- */
let lines = [], lineAt = -1, handsOff = 0;
function parseLrc(src) {
  const out = [];
  src.split(/\r\n|\r|\n/).forEach(l => {
    const words = l.replace(/\[[^\]]*\]/g, '').replace(/<\d+:[\d.]+>/g, '').trim();
    for (const m of l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)) if (words) out.push({ at: +m[1] * 60 + +m[2].replace(':', '.'), words });
  });
  return out.sort((a, b) => a.at - b.at);
}
function renderLyrics() {
  const body = $('lyricsBody'), src = current && current.lyrics || '';
  lines = parseLrc(src); lineAt = -1; body.scrollTop = 0;
  body.dir = isRtl(lines.length ? lines.map(l => l.words).join(' ') : src) ? 'rtl' : 'ltr'; $('lyricsAdd').hidden = !current || !src;
  if (!current) body.innerHTML = '<div class="empty"><p>Nothing playing</p></div>';
  else if (!src.trim()) body.innerHTML = `<div class="empty">${emptyHtml('No lyrics for this song', 'Add an .lrc or .txt file to see the words here.', [['lyrics', 'Add lyrics file']])}</div>`;
  else if (lines.length) body.innerHTML = lines.map((l, i) => `<button class="line" data-line="${i}">${esc(l.words)}</button>`).join('');
  else body.innerHTML = src.split(/\r\n|\r|\n/).map(l => `<p class="line plain">${esc(l) || '&nbsp;'}</p>`).join('');
  syncLyrics();
}
function syncLyrics() {
  if (!lines.length || $('lyrics').hidden) return;
  let i = -1; while (i + 1 < lines.length && lines[i + 1].at <= audio.currentTime + 0.05) i++;
  if (i === lineAt) return;
  const body = $('lyricsBody'), els = body.children;
  if (els[lineAt]) { els[lineAt].classList.remove('now-line'); els[lineAt].removeAttribute('aria-current'); }
  lineAt = i;
  if (i < 0) return;
  els[i].classList.add('now-line'); els[i].setAttribute('aria-current', 'true');
  if (Date.now() > handsOff) body.scrollTo({ top: els[i].offsetTop - body.clientHeight * 0.35, behavior: reduced.matches ? 'auto' : 'smooth' });
}
['wheel', 'touchmove'].forEach(e => $('lyricsBody').addEventListener(e, () => { handsOff = Date.now() + 4000; }, { passive: true }));
function showLyrics(on) {
  if (on) { showViz(false); setExpanded(false); }
  $('lyrics').hidden = !on; $('lyricsBtn').classList.toggle('on', on); $('lyricsBtn').setAttribute('aria-pressed', on);
  if (on) { lineAt = -1; renderLyrics(); }
}
$('pickLyrics').onchange = async e => {
  const f = e.target.files[0], t = current; e.target.value = '';
  if (f && t) { t.lyrics = await f.text(); saveTracks([t]); renderLyrics(); }
};

/* ---------- Full-screen player (small screens) ---------- */
let expanded = false, closeTimer = 0;
function setInert() {
  const viz = !$('viz').hidden;
  ['sidebar', 'main', 'lyrics'].forEach(id => { $(id).inert = viz || expanded; });
  $('viz').inert = expanded;
}
function setExpanded(on) {
  if (on === expanded || (on && (!small.matches || !current))) return;
  const bar = $('bar'), done = () => bar.classList.remove('expanded', 'closing');
  const hadFocus = bar.contains(document.activeElement);
  expanded = on; clearTimeout(closeTimer); setInert(); wakeHero(); $('expand').setAttribute('aria-expanded', on);
  bar.classList.remove('closing');
  if (on) { bar.classList.add('expanded'); $('collapse').focus({ focusVisible: false }); return; }
  if (reduced.matches || !small.matches) done();
  else { void bar.offsetWidth; bar.classList.add('closing'); closeTimer = setTimeout(done, 210); }
  if (hadFocus) setTimeout(() => { if (!expanded && small.matches && [document.body, $('collapse')].includes(document.activeElement)) $('expand').focus({ focusVisible: false }); }, 230);
}
small.addEventListener('change', () => { if (!small.matches) setExpanded(false); closeMenu(); });
$('expand').onclick = () => setExpanded(true);
$('collapse').onclick = () => setExpanded(false);
/* Swipe up on the mini player to open it, down on the full one to close it. */
let swipe = null;
$('bar').addEventListener('pointerdown', e => { swipe = small.matches && !e.target.closest('input') ? { x: e.clientX, y: e.clientY } : null; });
$('bar').addEventListener('pointerup', e => {
  if (!swipe) return;
  const dy = e.clientY - swipe.y, dx = Math.abs(e.clientX - swipe.x); swipe = null;
  if (Math.abs(dy) > 50 && Math.abs(dy) > dx) setExpanded(dy < 0);
});

/* ---------- Visualizer ---------- */
let mode = 'bars', raf = 0, quietTimer = 0;
const canvas = $('vizCanvas'), g2 = canvas.getContext('2d');
function showViz(on) {
  if (on) setExpanded(false);
  if ($('viz').hidden === !on) return;
  $('viz').hidden = !on; $('vizBtn').classList.toggle('on', on); $('vizBtn').setAttribute('aria-pressed', on);
  setInert();
  if (on) { wake(); raf = requestAnimationFrame(draw); } else { cancelAnimationFrame(raf); if (document.fullscreenElement) document.exitFullscreen(); wakeHero(); }
}
function setMode(m) { mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); }
function wake() { $('viz').classList.remove('quiet'); clearTimeout(quietTimer); quietTimer = setTimeout(() => $('viz').classList.add('quiet'), 3000); }
['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach(e => $('viz').addEventListener(e, wake));

const freq = new Uint8Array(2048), wave = new Uint8Array(4096);
/* Log-spaced bands: equal room for bass and treble. */
function band(i, n) {
  const a = 3 * Math.pow(400, i / n), b = 3 * Math.pow(400, (i + 1) / n), lo = Math.floor(a), f = a - lo;
  let m = freq[lo] * (1 - f) + freq[lo + 1] * f; /* bass bands are narrower than one bin, so blend */
  for (let k = lo + 1; k < b; k++) m = Math.max(m, freq[k]);
  return m / 255;
}
function draw(now) {
  raf = requestAnimationFrame(draw);
  const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, W, H);
  if (!current) return;
  if (analyser) { analyser.getByteFrequencyData(freq); analyser.getByteTimeDomainData(wave); }
  const grad = g2.createLinearGradient(0, H, 0, 0); grad.addColorStop(0, '#FF6B6B'); grad.addColorStop(0.75, '#FFB52E');
  g2.lineCap = 'round'; g2.lineJoin = 'round';
  if (reduced.matches || yt.on) { /* YouTube's sound can't be analysed, so draw the calm wave */
    g2.strokeStyle = grad; g2.lineWidth = 4; g2.beginPath();
    for (let x = 0; x <= W; x += 8) g2.lineTo(x, H / 2 + Math.sin(x / W * 6 + (audio.paused ? 0 : now / 2500)) * H * 0.08);
    g2.stroke();
  } else if (mode === 'bars') {
    const n = clamp(Math.floor(W / 18), 20, 80), w = W / n, base = H * 0.74; g2.fillStyle = grad;
    for (let i = 0; i < n; i++) {
      const v = Math.pow(band(i, n), 1.6), h = Math.max(4, v * H * 0.6);
      g2.globalAlpha = 1; g2.beginPath(); g2.roundRect(i * w + w * 0.18, base - h, w * 0.64, h, 4); g2.fill();
      g2.globalAlpha = 0.14; g2.beginPath(); g2.roundRect(i * w + w * 0.18, base + 6, w * 0.64, h * 0.3, 4); g2.fill();
    }
    g2.globalAlpha = 1;
  } else if (mode === 'wave') {
    const lg = g2.createLinearGradient(0, 0, W, 0); lg.addColorStop(0, '#FF6B6B'); lg.addColorStop(0.5, '#FFB52E'); lg.addColorStop(1, '#FF6B6B'); g2.strokeStyle = lg;
    [[1, 4, 1], [0.6, 2, 0.45], [-0.6, 2, 0.45]].forEach(([k, lw, al]) => {
      g2.lineWidth = lw; g2.globalAlpha = al; g2.beginPath();
      for (let i = 0; i < 1024; i += 4) g2.lineTo(i / 1020 * W, H * 0.48 + (wave[i] - 128) / 128 * H * 0.75 * k * Math.sin(i / 1020 * Math.PI));
      g2.stroke();
    });
    g2.globalAlpha = 1;
  } else {
    const bass = (band(0, 8) + band(1, 8)) / 2, R = Math.min(W, H) * (0.15 + bass * 0.09), cx = W / 2, cy = H * 0.47, n = 96;
    const rg = g2.createRadialGradient(cx, cy, 0, cx, cy, R * 3); rg.addColorStop(0, `rgba(255,107,107,${0.15 + bass * 0.35})`); rg.addColorStop(1, 'rgba(255,107,107,0)');
    g2.fillStyle = rg; g2.fillRect(0, 0, W, H); g2.strokeStyle = grad; g2.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      const v = Math.pow(band(i < n / 2 ? i : n - 1 - i, n / 2), 1.7), a = i / n * Math.PI * 2 + Math.PI / 2, r2 = R + 14 + v * R * 1.1;
      g2.beginPath(); g2.moveTo(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12)); g2.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g2.stroke();
    }
    g2.fillStyle = '#FFB52E'; g2.beginPath(); g2.arc(cx, cy, R, 0, Math.PI * 2); g2.fill();
  }
}
/* The header has its own equalizer. It moves with the music, and rests in a shape made from the song's title. */
const heroCanvas = $('heroViz'), g3 = heroCanvas.getContext('2d'), levels = [];
let heroRaf = 0;
function wakeHero() { if (!heroRaf) heroRaf = requestAnimationFrame(drawHero); }
function drawHero(now) {
  heroRaf = 0;
  const W = heroCanvas.clientWidth, H = heroCanvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (W < 96) { heroCanvas.width = 0; return; } /* no room beside the title */
  if (!H || !$('viz').hidden || expanded || $('main').scrollTop > $('hero').offsetHeight) return; /* out of sight: sync, scroll or a new size wakes it */
  if (heroCanvas.width !== Math.round(W * dpr) || heroCanvas.height !== Math.round(H * dpr)) { heroCanvas.width = Math.round(W * dpr); heroCanvas.height = Math.round(H * dpr); }
  const n = Math.max(10, Math.floor(W / 16)), w = W / n, moving = !!current && !audio.paused && !busy && !reduced.matches, first = current || viewTracks()[0];
  const seedOf = hash(first ? first.title : view);
  if (moving && analyser && !yt.on) analyser.getByteFrequencyData(freq);
  g3.setTransform(dpr, 0, 0, dpr, 0, 0); g3.clearRect(0, 0, W, H);
  const fill = g3.createLinearGradient(0, H, 0, 0); fill.addColorStop(0, 'rgba(255,107,107,.5)'); fill.addColorStop(.8, 'rgba(255,181,46,.95)'); g3.fillStyle = fill;
  let unsettled = false;
  for (let i = 0; i < n; i++) {
    const rest = .1 + .3 * Math.abs(Math.sin(seedOf % 97 + i * .55) * Math.sin(seedOf % 31 + i * .21));
    /* YouTube's sound can't be read, so its songs get a slow travelling wave. */
    const goal = !moving ? rest : yt.on ? rest + .16 + .16 * Math.sin(now / 420 - i * .5) : .05 + .95 * Math.pow(band(n * .16 + i, n * 1.37), 1.5); /* about 70 Hz to 6 kHz, where songs are busiest */
    if (levels[i] === undefined) levels[i] = rest;
    levels[i] = reduced.matches ? goal : levels[i] + (goal - levels[i]) * (moving ? .35 : .1);
    if (Math.abs(goal - levels[i]) > .004) unsettled = true;
    const h = Math.max(3, levels[i] * H);
    g3.beginPath(); g3.roundRect(i * w + w * .2, H - h, w * .6, h + 6, 3); g3.fill();
  }
  levels.length = n;
  if (moving || unsettled) wakeHero();
}
$('main').addEventListener('scroll', wakeHero, { passive: true });
new ResizeObserver(wakeHero).observe(heroCanvas);

$('vizFull').hidden = !document.fullscreenEnabled;
$('vizFull').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : $('viz').requestFullscreen().catch(() => {}); };
document.addEventListener('fullscreenchange', () => { const f = !!document.fullscreenElement; setIcon($('vizFull'), f ? 'exit' : 'full'); setLabel($('vizFull'), f ? 'Exit full screen' : 'Full screen'); });

/* ---------- Events ---------- */
const ACTIONS = {
  add: b => openMenu(b, [['Choose files', ACTIONS.files], ['Choose folder', ACTIONS.folder]], shared && 'Only you will see songs you add here.'),
  share: async () => {
    const url = location.href.split('#')[0];
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ title: 'shawasify', url }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a chat to share.'); } catch (e) { toast(url); }
  },
  files: () => $('pickFiles').click(), folder: () => $('pickFolder').click(), lyrics: () => $('pickLyrics').click(),
  clear: () => { query = $('search').value = ''; renderRows(); $('search').focus(); }, all: () => go('all'),
  demo: () => { seed(); saveTracks(tracks); saveMeta(); go('pl-late'); $('main').focus(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.view) go(b.dataset.view);
  else if (b.dataset.act) ACTIONS[b.dataset.act](b);
  else if (b.dataset.mode) setMode(b.dataset.mode);
  else if (b.dataset.line) { audio.currentTime = lines[b.dataset.line].at; handsOff = 0; if (audio.paused) play(); syncTime(); }
});
function playRow(tr) {
  const t = byId(tr.dataset.id);
  t === current ? toggle() : playFrom(visibleTracks(), +tr.dataset.i, view);
}
$('rows').addEventListener('click', e => {
  const tr = e.target.closest('tr'), b = e.target.closest('button'); if (!tr) return;
  const t = byId(tr.dataset.id);
  if (!b) { if (small.matches || matchMedia('(hover: none)').matches) playRow(tr); return; }
  if (b.classList.contains('row-play')) playRow(tr);
  else if (b.classList.contains('like')) toggleLike(t);
  else trackMenu(b, t);
});
$('rows').addEventListener('mousedown', e => { if (e.detail > 1) e.preventDefault(); }); /* a double click plays, so don't select the word too */
$('rows').addEventListener('dblclick', e => { const tr = e.target.closest('tr'); if (tr && !e.target.closest('button')) playFrom(visibleTracks(), +tr.dataset.i, view); });
$('rows').addEventListener('contextmenu', e => { const tr = e.target.closest('tr'); if (tr) { e.preventDefault(); trackMenu(tr.querySelector('.more'), byId(tr.dataset.id)); } });
$('headPlay').onclick = () => { current && context === view ? toggle() : playFrom(visibleTracks(), 0, view); };
$('headShuffle').onclick = () => { const l = visibleTracks(); if (!l.length) return; shuffle = true; saveMeta(); playFrom(l, Math.floor(Math.random() * l.length), view); };
$('headMore').onclick = headMenu;
$('search').oninput = e => { query = e.target.value; renderRows(); };
$('newPlaylist').onclick = () => createPlaylist();
$('tabPlaylists').onclick = () => openMenu($('tabPlaylists'), playlists.map(p => [p.name, () => go(p.id)]).concat([['New playlist', () => createPlaylist()]]));
['pickFiles', 'pickFolder'].forEach(id => { $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); }; });
$('play').onclick = toggle; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('shuffle').onclick = toggleShuffle;
$('repeat').onclick = () => { repeat = { off: 'all', all: 'one', one: 'off' }[repeat]; sync(); saveMeta(); };
$('nowLike').onclick = () => { if (current) toggleLike(current); };
$('seek').oninput = e => { if (current) { audio.currentTime = +e.target.value; syncTime(); } };
$('volume').oninput = e => setVolume(+e.target.value);
$('mute').onclick = toggleMute;
$('lyricsBtn').onclick = () => showLyrics($('lyrics').hidden || !$('viz').hidden || expanded);
$('lyricsClose').onclick = () => { showLyrics(false); (small.matches ? $('expand') : $('lyricsBtn')).focus(); };
$('lyricsAdd').onclick = ACTIONS.lyrics;
$('vizBtn').onclick = () => showViz($('viz').hidden || expanded);
$('vizClose').onclick = () => { showViz(false); (small.matches ? $('expand') : $('vizBtn')).focus(); };

/* After a mouse click, Space should play or pause, not press the clicked button again. */
let byPointer = false, eatSpace = false;
addEventListener('pointerdown', () => { byPointer = true; }, true);
addEventListener('keydown', e => { if (e.key === 'Tab') byPointer = false; }, true);
addEventListener('keyup', e => { if (e.key === ' ' && eatSpace) { eatSpace = false; e.preventDefault(); } });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('dialog').open) return;
  const el = e.target, typing = el.matches && el.matches('input[type=text], input[type=search]');
  if (e.key === 'Escape') {
    if (!$('menu').hidden) closeMenu(true); else if (expanded) setExpanded(false); else if (!$('viz').hidden) $('vizClose').click(); else if (!$('lyrics').hidden && !typing) $('lyricsClose').click();
    return;
  }
  if (typing || !$('menu').hidden) return;
  const range = el.matches && el.matches('#volume');
  const k = e.key.toLowerCase();
  if (k === ' ') { if (el.closest && el.closest('button') && !byPointer) return; eatSpace = true; if (!e.repeat) toggle(); }
  else if (k === 'arrowleft' && !range) seekBy(-5);
  else if (k === 'arrowright' && !range) seekBy(5);
  else if (k === 'arrowup' && !range) setVolume((muted ? 0 : volume) + 0.05);
  else if (k === 'arrowdown' && !range) setVolume((muted ? 0 : volume) - 0.05);
  else if (e.repeat) return;
  else if (k === 'm') toggleMute();
  else if (k === 'l') $('lyricsBtn').click();
  else if (k === 'v') $('vizBtn').click();
  else return;
  e.preventDefault();
});

/* ---------- Public songs ---------- */
/* A hosted copy can ship a songs.json (see build-songs.js). Those songs replace the demos for every visitor. */
async function loadPublic() {
  if (!/^https?:$/.test(location.protocol)) return;
  let list;
  const inline = $('songList'); /* the single-file version carries its list inside the page */
  try {
    if (inline) list = JSON.parse(inline.textContent);
    else { const r = await fetch('songs.json', { cache: 'no-cache' }); if (!r.ok) return; list = await r.json(); }
  } catch (e) { return; }
  if (!Array.isArray(list) || !list.length) return;
  shared = true; document.body.classList.add('shared');
  $('dropText').textContent = 'Add your own songs. Only you will see them.';
  const now = Date.now(), pub = list.map((s, i) => {
    const id = 'pub-' + (s.youtube || s.file), old = byId(id) || {};
    return Object.assign({ liked: false, duration: 0, added: now - i }, old, s, { id, pub: true, coverUrl: s.coverUrl || '', fileName: s.file || '' });
  });
  const keep = new Set(pub.map(t => t.id)), gone = tracks.filter(t => t.demo || (t.pub && !keep.has(t.id))).map(t => t.id), lost = new Set(gone);
  tracks = pub.concat(tracks.filter(t => !lost.has(t.id) && !keep.has(t.id)));
  playlists = playlists.filter(p => !p.ids.length || p.ids.some(id => !lost.has(id)));
  playlists.forEach(p => { p.ids = p.ids.filter(id => !lost.has(id)); });
  dropTracks(gone); saveMeta(); if (db) saveTracks(pub);
  return pub;
}
async function fillDurations(list) {
  for (const t of list) if (t.url && !t.duration) {
    await new Promise(done => {
      const a = new Audio(); a.preload = 'metadata';
      a.onloadedmetadata = () => { if (isFinite(a.duration)) t.duration = a.duration; done(); };
      a.onerror = done; setTimeout(done, 10000); a.src = t.url;
    });
    const row = [...$('rows').children].find(tr => tr.dataset.id === t.id);
    if (row) row.querySelectorAll('.time, .t-len').forEach(x => { x.textContent = len(t); });
    $('headMeta').textContent = totals(viewTracks());
    if (db) saveTracks([t]);
  }
}

/* ---------- Start ---------- */
(async function start() {
  setMode('bars');
  db = await openDb();
  let meta = null;
  if (db) try { [meta, tracks] = await Promise.all([transact('meta', 'readonly', s => s.get('state')), transact('tracks', 'readonly', s => s.getAll())]); } catch (e) { db = null; tracks = []; }
  if (meta) { playlists = meta.playlists; shuffle = meta.shuffle; repeat = meta.repeat; volume = meta.volume; muted = meta.muted; tracks.sort((a, b) => b.added - a.added); }
  else { seed(); if (db) { await saveTracks(tracks); saveMeta(); } }
  const pub = await loadPublic();
  applyVolume();
  view = playlistOf('pl-late') ? 'pl-late' : 'all';
  renderSidebar(); renderView(); renderLyrics(); syncTime();
  if (pub) { if (pub.some(t => t.youtube)) ytApi().catch(() => {}); fillDurations(pub); }
})();
})();
