'use strict';
/* Puzzle en cartes. IMAGES vient de images.js : [{f,t,a,l,p}] = fichier, titre, auteur, licence, page source, dans l'ordre des niveaux.
   MEMES vient de memes.js : noms de fichiers, du plus ancien au plus récent ; deux par niveau (memesOf). */
{
const $ = id => document.getElementById(id);
const DIFFS = [
  { n: 'Easy', c: 6, r: 8 },
  { n: 'Normal', c: 8, r: 10 },
  { n: 'Hard', c: 8, r: 14 },                    // 112 pièces, cartes aussi larges qu'en Normal ; avant : 10 x 14
];
const level = p => p.cols * p.rows > 112 ? 2 : DIFFS.findIndex(d => d.c * d.r === p.cols * p.rows);   // difficulté d'une partie ; 140 et 192 = anciennes tailles, encore finissables
const HARD_EVERY = 5;                           // un niveau corsé tous les 5
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const src = i => `img/${IMAGES[i].f}.webp`;
// minis2.webp : les miniatures dans l'ordre des IMAGES, 10 par ligne
const miniCss = i => `background-image:url(minis2.webp);background-size:1000% ${Math.ceil(IMAGES.length / 10) * 100}%;background-position:${i % 10 / 9 * 100}% ${Math.floor(i / 10) / (Math.ceil(IMAGES.length / 10) - 1) * 100}%`;

/* ---------- sauvegarde ---------- */
const KEY = 'puzzle-cartes-1';
const EMPTY = { lvl: 0, diff: 1, done: {}, medal: {}, cur: null, due: 0 };   // due : niveau gagné dont le mème n'a pas encore été vu
const OLD46 = 'g31 g32 g33 g34 g35 g50 g51 g21 g23 g22 g24 g25 g27 g30 g17 g14 g11 g15 g16 g12 g6 g62 g65 g69 c1 c2 c6 c7 c14 c16 c19 c21 c41 c46 c48 c52 c66 c75 c84 c87 c92 c93 c94 c95 c96 c97'.split(' ');   // ordre des images du prototype 1, pour relire ses parties
let S = { ...EMPTY }, canSave = true;
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
S.diff = Math.min(S.diff, DIFFS.length - 1);   // Expert n'existe plus
// images changées le 30/12/2026 : m.o = l'ancienne image du même niveau ; ce qui était gagné ou commencé avec elle le reste avec la nouvelle
if (S.cur) S.cur.f ||= OLD46[S.cur.img];
for (const m of IMAGES) if (m.o) {
  if (S.done[m.o]) { S.done[m.f] ||= S.done[m.o]; if (m.o in S.medal) S.medal[m.f] ??= S.medal[m.o]; delete S.done[m.o]; delete S.medal[m.o]; }
  if (S.cur?.f === m.o) S.cur.f = m.f;
}
if (S.cur) { S.cur.img = IMAGES.findIndex(m => m.f === S.cur.f); if (S.cur.img < 0) S.cur = null; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; } };
// code de sauvegarde : toute la partie en texte, à garder ou à coller sur un autre appareil. Il dépend de l'ordre des IMAGES : n'en ajouter qu'à la fin.
const b36 = n => n.toString(36), n36 = s => parseInt(s, 36);
function toCode() {
  const c = S.cur;
  return 'PUZZLE2' + btoa([S.lvl, S.diff, S.due, IMAGES.map(m => S.done[m.f] ? b36(S.done[m.f]) : '').join('.').replace(/\.+$/, ''),
    c ? [c.lvl, c.img, c.cols, c.rows, c.time, c.moves, c.hints, ...c.pos].map(b36).join('.') : '',
    IMAGES.map(m => S.medal[m.f] ?? '-').join('').replace(/-+$/, ''), 'end'].join('|')).replace(/=+$/, '');
}
function fromCode(t) {                           // rend une partie valide, ou null
  try {
    t = t.replace(/\s/g, ''); const v2 = t.startsWith('PUZZLE2'); if (!v2 && !t.startsWith('PUZZLE1')) return null;   // PUZZLE1 : anciens codes, sans médailles
    const [lvl, diff, due, done, cur, med = '', end] = atob(t.slice(7)).split('|'), s = { ...EMPTY, lvl: +lvl, diff: Math.min(+diff, DIFFS.length - 1), due: +due, done: {}, medal: {} };
    if (v2 && end !== 'end') return null;        // code coupé
    if (!Number.isInteger(s.lvl) || s.lvl < 0 || !DIFFS[s.diff] || !Number.isInteger(s.due)) return null;
    done.split('.').forEach((v, i) => { if (v && IMAGES[i]) s.done[IMAGES[i].f] = n36(v); });
    [...med].forEach((v, i) => { if ('0123'.includes(v) && IMAGES[i]) s.medal[IMAGES[i].f] = +v; });
    if (cur) {
      const [l, img, cols, rows, time, moves, hints, ...pos] = cur.split('.').map(n36);
      if (!IMAGES[img] || pos.length !== cols * rows || [...pos].sort((a, b) => a - b).some((v, i) => v !== i)) return null;
      s.cur = { lvl: l, img, f: IMAGES[img].f, cols, rows, pos, time, moves, hints };
    }
    return s;
  } catch { return null; }
}

/* ---------- images des niveaux : dans l'ordre de la liste, puis mélangées à chaque nouveau tour ---------- */
function shuffled(n, seed) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { seed = (seed * 1664525 + 1013904223) >>> 0; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const imageOf = l => l < IMAGES.length ? l : shuffled(IMAGES.length, 77 + Math.floor(l / IMAGES.length) * 991)[l % IMAGES.length];
const isHard = l => l % HARD_EVERY === HARD_EVERY - 1;
// tous les niveaux sont ouverts : un niveau est gagné si son image l'est (au 2e tour, tout ce qui précède le niveau en cours)
const wonLvl = l => l < IMAGES.length ? !!S.done[IMAGES[l].f] : l < S.lvl;
function after(l) {                              // le prochain niveau pas encore gagné, en revenant au début si besoin ; tout gagné : nouveau tour
  const N = IMAGES.length; if (l >= N) return l + 1;
  for (let k = 1; k < N; k++) if (!wonLvl((l + k) % N)) return (l + k) % N;
  return N;
}
const diffOf = l => Math.min(DIFFS.length - 1, S.diff + (isHard(l) ? 1 : 0));

/* ---------- médailles : une par difficulté (la meilleure est gardée), et la coupe pour chaque niveau corsé ---------- */
const MEDALS = ['bronze medal', 'silver medal', 'gold medal', 'trophy'];
const disc = (a, b, c) => `<path d="M9 2h7l4 12h-7zM31 2h-7l-4 12h7z" fill="#c8323b"/><path d="M9 2h3.500l4 12H13zM31 2h-3.500l-4 12H27z" fill="#fff6e3"/><circle cx="20" cy="25" r="13" fill="${b}"/><circle cx="20" cy="24" r="12.500" fill="${a}"/><circle cx="20" cy="24" r="9" fill="none" stroke="${b}" stroke-width="1.500"/><path d="M20 17.500l2 4.200 4.600.600-3.400 3.200.900 4.600-4.100-2.300-4.100 2.300.900-4.600-3.400-3.200 4.600-.600z" fill="${c}"/>`;
const CUP = `<path d="M10 8H4c0 8 3 12 9 13M30 8h6c0 8-3 12-9 13" fill="none" stroke="#d9960f" stroke-width="3"/><path d="M9 4h22v9c0 8-5 13-11 13S9 21 9 13z" fill="#ffc83d"/><path d="M23 4h8v9c0 8-5 13-11 13 3-4 3-12 3-22z" fill="#e8a51c"/><path d="M17.500 25h5v6h-5z" fill="#d9960f"/><path d="M12 31h16v6H12z" fill="#ffc83d"/><path d="M12 34.500h16V37H12z" fill="#d9960f"/><path d="M13 8v6c0 3 1 5 2 6" fill="none" stroke="#fff6e3" stroke-width="2" stroke-linecap="round"/>`;
[disc('#d08a4c', '#94572a', '#f3c596'), disc('#cfd6de', '#8b95a1', '#fff'), disc('#ffc83d', '#c98a10', '#fff6e3'), CUP].forEach((p, i) =>
  document.documentElement.style.setProperty(`--m${i}`, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${p}</svg>`)}")`));
// les images gagnées avant l'arrivée des médailles reçoivent celle de la difficulté normale
const medalOf = i => !S.done[IMAGES[i].f] ? -1 : isHard(i) ? 3 : S.medal[IMAGES[i].f] ?? 1;
const medalTag = m => `<i class="medal" style="background-image:var(--m${m})"></i>`;

/* ---------- dos de carte folklorique ---------- */
const petal = (a, r, l, w, c) => `<path transform="translate(50 75) rotate(${a}) translate(0 ${-r})" d="M0 0C${w} ${-l * .3} ${w} ${-l * .8} 0 ${-l}C${-w} ${-l * .8} ${-w} ${-l * .3} 0 0" fill="${c}"/>`;
const backSvg = (bg, c1, c2) => {
  let p = '';
  for (let i = 0; i < 8; i++) p += petal(i * 45, 9, 24, 9, c1) + petal(i * 45 + 22.5, 9, 15, 5, c2);
  const leaf = `<path d="M50 32C42 26 40 18 50 9C60 18 58 26 50 32Z" fill="${c1}"/><path d="M46 30C34 30 26 24 24 13C36 13 44 20 46 30ZM54 30C66 30 74 24 76 13C64 13 56 20 54 30Z" fill="${c2}"/>`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150" preserveAspectRatio="none"><rect width="100" height="150" fill="${bg}"/><rect x="6" y="6" width="88" height="138" rx="6" fill="none" stroke="${c2}" stroke-width="2"/>${p}<circle cx="50" cy="75" r="8" fill="${c2}"/>${leaf}<g transform="rotate(180 50 75)">${leaf}</g></svg>`)}")`;
};
for (const [n, ...c] of [['red', '#b3262e', '#fff6e3', '#ffc83d'], ['dark', '#1b1b1f', '#2a2a30', '#34343b']]) document.documentElement.style.setProperty(`--back-${n}`, backSvg(...c));

/* ---------- règles (pures : ne touchent pas à l'écran) ----------
   pos[c] = case où se trouve la carte c. La bonne case de c est c. */
const near = (cols, rows, i) => [i % cols ? i - 1 : -1, i % cols < cols - 1 ? i + 1 : -1, i >= cols ? i - cols : -1, i < cols * (rows - 1) ? i + cols : -1];
function links(pos, cols, rows) {               // côtés soudés de chaque carte : [gauche, droite, haut, bas]
  return pos.map((p, c) => { const h = near(cols, rows, c), q = near(cols, rows, p); return h.map((n, k) => n >= 0 && q[k] === pos[n]); });
}
function groups(pos, cols, rows, L = links(pos, cols, rows)) {
  const id = Array(pos.length).fill(-1), G = [];
  for (let c = 0; c < pos.length; c++) if (id[c] < 0) {
    const g = [c]; id[c] = G.length;
    for (const x of g) near(cols, rows, x).forEach((n, k) => { if (L[x][k] && id[n] < 0) { id[n] = G.length; g.push(n); } });
    G.push(g);
  }
  return { id, G };
}
function clampMove(pos, cols, rows, g, dx, dy) {  // garde le groupe dans le plateau
  const X = g.map(c => pos[c] % cols), Y = g.map(c => Math.floor(pos[c] / cols));
  return [Math.max(-Math.min(...X), Math.min(cols - 1 - Math.max(...X), dx)), Math.max(-Math.min(...Y), Math.min(rows - 1 - Math.max(...Y), dy))];
}
function moveGroup(pos, cols, g, dx, dy) {       // les cartes recouvertes prennent les cases libérées
  const d = dy * cols + dx, from = new Set(g.map(c => pos[c])), to = new Set([...from].map(p => p + d));
  return pos.map(p => { if (from.has(p)) return p + d; if (!to.has(p)) return p; let q = p; while (to.has(q)) q -= d; return q; });
}
function deal(cols, rows) {                      // mélange sans aucune paire déjà soudée (ou presque)
  const n = cols * rows, pos = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pos[i], pos[j]] = [pos[j], pos[i]]; }
  for (let t = 0; t < 60; t++) {
    const bad = links(pos, cols, rows).flatMap((l, c) => l.some(Boolean) ? [c] : []);
    if (!bad.length) break;
    for (const c of bad) { const j = Math.floor(Math.random() * n); [pos[c], pos[j]] = [pos[j], pos[c]]; }
  }
  return pos;
}
function hintMove(pos, cols, rows) {             // rapproche un morceau du plus grand groupe
  const { id, G } = groups(pos, cols, rows); if (G.length < 2) return null;
  const off = g => [g[0] % cols - pos[g[0]] % cols, Math.floor(g[0] / cols) - Math.floor(pos[g[0]] / cols)];
  const big = G.reduce((a, b) => b.length > a.length ? b : a);
  if (big.length > 1 && pos[big[0]] !== big[0]) return { g: big, d: off(big) };
  const cand = big.flatMap(c => near(cols, rows, c)).filter(n => n >= 0 && id[n] !== id[big[0]]);
  let g = G[id[cand[Math.floor(Math.random() * cand.length)]]];
  if (pos[g[0]] === g[0]) g = big;               // le voisin est déjà bien placé : c'est l'autre qui bouge
  return { g, d: off(g) };
}

/* ---------- plateau ---------- */
let P = null, els = [], cw = 0, ch = 0, IW = 0, IH = 0, OX = 0, OY = 0, L = [], grp = null, busy = true, drag = null, history = [], zoomTimer, run = 0;
const cardsEl = $('cards'), dragEl = $('drag'), board = $('board');
const at = p => [p % P.cols * cw, Math.floor(p / P.cols) * ch];
const place = (c, dx = 0, dy = 0) => { const [x, y] = at(P.pos[c]); els[c].style.transform = `translate(${x + dx}px,${y + dy}px)`; };

function dress(c) {                              // bords : blancs et écartés si libres, invisibles si soudés
  const f = els[c].face.style, [l, r, t, b] = L[c], g = 1, j = -.6;
  f.left = (l ? 0 : g) + 'px'; f.top = (t ? 0 : g) + 'px'; f.right = (r ? j : g) + 'px'; f.bottom = (b ? j : g) + 'px';
  f.borderWidth = [t, r, b, l].map(v => v ? 0 : '1.5px').join(' ');
  const R = Math.min(6, cw * .12); f.borderRadius = [l || t, t || r, r || b, b || l].map(v => v ? 0 : R + 'px').join(' ');
  f.backgroundSize = `${IW}px ${IH}px`;
  f.backgroundPosition = `${OX - (c % P.cols) * cw - (l ? 0 : g)}px ${OY - Math.floor(c / P.cols) * ch - (t ? 0 : g)}px`;
}
function layout() {
  if (!P || $('game').hidden) return;
  const s = $('stage').getBoundingClientRect(), ratio = Math.max(.54, Math.min(2 / 3, s.width / s.height));   // téléphone : plateau plus haut que l'image, qui est rognée sur les côtés
  const W = Math.min(s.width, s.height * ratio, document.body.classList.contains('zen') ? 1400 : 760);
  cw = Math.max(8, Math.floor(W / P.cols)); ch = Math.max(8, Math.floor(Math.min(s.height, cw * P.cols / ratio) / P.rows));
  const bw = cw * P.cols, bh = ch * P.rows; IW = Math.max(bw, bh * 2 / 3); IH = IW * 1.5; OX = (bw - IW) / 2; OY = (bh - IH) / 2;
  board.style.width = cw * P.cols + 'px'; board.style.height = ch * P.rows + 'px';
  $('slots').style.background = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><rect x="1.500" y="1.500" width="${cw - 3}" height="${ch - 3}" rx="4" fill="#ffffff0a" stroke="#ffffff14"/></svg>`)}")`;
  els.forEach((e, c) => { e.classList.remove('move'); e.style.width = cw + 'px'; e.style.height = ch + 'px'; place(c); dress(c); });
}
function refresh() {
  L = links(P.pos, P.cols, P.rows); grp = groups(P.pos, P.cols, P.rows, L);
  $('prog').style.transform = `scaleX(${(P.pos.length - grp.G.length) / (P.pos.length - 1)})`;
  $('undo').disabled = !history.length;
}
function build() {
  cardsEl.textContent = ''; dragEl.textContent = '';
  const url = `url("${src(P.img)}")`;
  els = P.pos.map(() => {
    const e = document.createElement('div'); e.className = 'card';
    const inn = document.createElement('div'); inn.className = 'in';
    const f = document.createElement('div'); f.className = 'face'; f.style.backgroundImage = url;
    inn.append(f); e.append(inn); e.inn = inn; e.face = f; cardsEl.append(e); return e;
  });
}
const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
let kept;                                       // on garde l'image prête en mémoire : pas de saccade quand les cartes se retournent
const load = i => { if (kept?.i === i) return kept.p; const m = new Image(); m.src = src(i); kept = { i, m, p: m.decode().catch(() => {}) }; return kept.p; };

/* distribution : les cartes partent du paquet en bas à droite, face cachée, puis se retournent en vague */
async function dealIn() {
  const me = ++run; busy = true;
  const n = P.pos.length, X = (P.cols - 1) * cw, Y = (P.rows - 1) * ch, step = Math.min(26, 1500 / n);
  els.forEach(e => {
    e.face.style.visibility = 'hidden';
    const b = document.createElement('div'); b.className = 'back red'; e.inn.append(b); e.bk = b;
  });
  if (!calm) els.forEach((e, c) => {
    const p = P.pos[c], [x, y] = at(p); e.style.zIndex = n - p;
    e.animate([{ transform: `translate(${X}px,${Y}px)` }, { transform: `translate(${(X + x) / 2 - cw * .4}px,${(Y + y) / 2 + ch * .5}px) rotate(-7deg)`, offset: .5 }, { transform: `translate(${x}px,${y}px)` }],
      { duration: 380, delay: p * step, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'backwards' });
  });
  await Promise.all([wait(n * step + 420), load(P.img)]); if (me !== run) return;
  els.forEach((e, c) => {
    const p = P.pos[c], d = calm ? 0 : (p % P.cols + Math.floor(p / P.cols)) * 34; e.style.zIndex = '';
    setTimeout(() => {
      if (me !== run) return;
      e.inn.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 110, easing: 'ease-in' }).onfinish = () => {
        e.bk.remove(); e.face.style.visibility = '';
        e.inn.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 130, easing: 'ease-out' });
      };
    }, d);
  });
  await wait((P.cols + P.rows) * 34 + 260); if (me !== run) return;
  els.forEach(e => { e.bk?.remove(); e.face.style.visibility = ''; });
  busy = false; joinFx(els.map(() => [false, false, false, false]));
}
async function banner(text) {
  const b = $('banner'); b.textContent = text; b.hidden = false;
  await b.animate([{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 1, offset: .15 }, { transform: 'scaleY(1)', opacity: 1, offset: .85 }, { transform: 'scaleY(0)', opacity: 0 }], { duration: 1500 }).finished;
  b.hidden = true;
}

/* soudure : bords qui disparaissent, éclat blanc et rebond ; les réactions en chaîne se décalent */
function joinFx(old) {
  const hit = new Map();
  L.forEach((l, c) => { dress(c); if (l.some((v, k) => v && !old[c][k])) hit.set(grp.id[c], [...(hit.get(grp.id[c]) || []), c]); });
  let k = 0;
  for (const [g, fresh] of hit) {
    const t = k * 110, mem = grp.G[g], pts = mem.map(c => at(P.pos[c]));
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length + cw / 2, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length + ch / 2;
    if (!calm) {
      const s = 1 + Math.min(.07, .35 / Math.sqrt(mem.length + 8));
      mem.forEach((c, i) => {                    // tout le groupe grossit autour de son centre commun
        const ox = cx - pts[i][0], oy = cy - pts[i][1]; els[c].inn.style.transformOrigin = `${ox}px ${oy}px`;
        els[c].inn.animate([{ transform: 'scale(1)' }, { transform: `scale(${s})`, offset: .4 }, { transform: 'scale(1)' }], { duration: 260, delay: t, easing: 'ease-out' });
      });
      fresh.forEach(c => {
        const f = document.createElement('div'); f.className = 'flash'; els[c].inn.append(f);
        f.animate([{ opacity: .16 }, { opacity: 0 }], { duration: 320, delay: t, easing: 'ease-out' }).onfinish = () => f.remove();
      });
    }
    k++;
  }
  if (k && navigator.vibrate) try { navigator.vibrate(12); } catch {}
  return k;
}
/* applique une nouvelle disposition : la donnée change tout de suite, l'écran suit */
function commit(pos, from = 0, undoing = false) {
  const old = L, moved = pos.flatMap((p, c) => p !== P.pos[c] ? [c] : []);
  if (!undoing) { history.push(P.pos); if (history.length > 60) history.shift(); P.moves++; }
  P.pos = pos; refresh(); moved.forEach(c => { if (!from || !from.has(c)) els[c].classList.add('move'); });
  L.forEach((l, c) => { if (l.some((v, k) => !v && old[c][k])) dress(c); });
  void board.offsetWidth; moved.forEach(c => { els[c].classList.add('move'); place(c); });
  store();
  const solved = grp.G.length === 1, me = run; if (solved) busy = true;
  clearTimeout(zoomTimer);
  const settle = () => { els.forEach(e => e.classList.remove('move')); joinFx(old); if (solved) win(me); };
  if (pending) pending.old.forEach((l, c) => l.forEach((v, k) => { if (!v) old[c][k] = false; }));
  pending = { old }; zoomTimer = setTimeout(() => { pending = null; settle(); }, calm ? 0 : 230);
}
let pending = null;
function store() {
  if (P.replay) return;
  S.cur = { lvl: P.lvl, img: P.img, f: IMAGES[P.img].f, cols: P.cols, rows: P.rows, pos: P.pos, time: elapsed(), moves: P.moves, hints: P.hints }; save();
}
const elapsed = () => P.time + (document.hidden ? 0 : Math.round((Date.now() - P.t0) / 1000));

/* ---------- glisser ---------- */
let dragRaf = 0;
board.addEventListener('pointerdown', e => {
  if (busy || drag || e.button || wantPeek) return;
  const b = board.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / cw), y = Math.floor((e.clientY - b.top) / ch);
  if (x < 0 || y < 0 || x >= P.cols || y >= P.rows) return;
  const c = P.pos.indexOf(y * P.cols + x), g = grp.G[grp.id[c]];
  drag = { id: e.pointerId, g, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  try { board.setPointerCapture(e.pointerId); } catch {}
  g.forEach(k => { els[k].classList.remove('move'); dragEl.append(els[k]); });
  dragEl.style.transformOrigin = `${e.clientX - b.left}px ${e.clientY - b.top}px`; dragEl.style.transform = 'scale(1.05)';
});
board.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
  dragRaf ||= requestAnimationFrame(() => { dragRaf = 0; if (drag) dragEl.style.transform = `translate(${drag.dx}px,${drag.dy}px) scale(1.05)`; });
});
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const { g, dx, dy } = drag; drag = null;
  const [mx, my] = cancel ? [0, 0] : clampMove(P.pos, P.cols, P.rows, g, Math.round(dx / cw), Math.round(dy / ch));
  g.forEach(c => { place(c, dx, dy); cardsEl.append(els[c]); }); dragEl.style.transform = '';
  void board.offsetWidth;
  if (mx || my) commit(moveGroup(P.pos, P.cols, g, mx, my), new Set(g));
  else g.forEach(c => { els[c].classList.add('move'); place(c); });
}
board.addEventListener('pointerup', e => drop(e));
board.addEventListener('pointercancel', e => drop(e, true));

/* ---------- parties ---------- */
const show = id => { for (const s of ['home', 'game', 'gallery', 'meme']) $(s).hidden = s !== id; };
function start({ lvl, img, replay = false, saved = null }) {
  const d = DIFFS[replay ? S.diff : diffOf(lvl)];
  P = saved ? { ...saved } : { lvl, img, cols: d.c, rows: d.r, pos: deal(d.c, d.r), time: 0, moves: 0, hints: 0 };
  if (!replay) {                                 // changer de niveau met de côté le puzzle commencé, pour le retrouver plus tard
    S.park ||= {}; if (S.cur && S.cur.lvl !== lvl && S.cur.moves) S.park[S.cur.lvl] = S.cur;
    delete S.park[lvl];
  }
  peekOff(); P.replay = replay; P.t0 = Date.now(); history = []; clearTimeout(zoomTimer); pending = null; drag = null;
  const hard = !replay && isHard(lvl);
  $('game').classList.toggle('hard', hard); $('lvlName').textContent = replay ? 'Replay' : `Level ${lvl + 1}`;
  $('win').hidden = true; $('tools').hidden = false; $('shine').className = '';
  show('game'); build(); refresh(); layout(); store();
  dealIn(); if (hard && !saved) banner('Challenge level');
}
async function win(me) {
  const sec = elapsed(); await wait(420); if (me !== run) return;
  $('shine').className = 'go'; petals();
  const im = IMAGES[P.img], t = `${Math.floor(sec / 60)} min ${String(sec % 60).padStart(2, '0')} s`;
  S.done[im.f] = Math.min(S.done[im.f] || 1e9, sec);
  const m = isHard(P.img) || (!P.replay && isHard(P.lvl)) ? 3 : level(P); S.medal[im.f] = Math.max(m, S.medal[im.f] ?? -1);
  if (!P.replay) { S.lvl = after(P.lvl); S.cur = null; S.due = MEMES.length ? P.lvl + 1 : 0; if (S.due) for (const i of memesOf(P.lvl)) new Image().src = memeSrc(i); }
  save();
  $('wTitle').textContent = im.t; $('wInfo').textContent = `${P.pos.length} pieces, ${t}, ${P.moves} move${P.moves > 1 ? 's' : ''}${P.hints ? `, ${P.hints} hint${P.hints > 1 ? 's' : ''}` : ''}`;
  $('wMedal').style.backgroundImage = `var(--m${m})`; $('wMedal').setAttribute('aria-label', MEDALS[m]);
  if (!calm) $('wMedal').animate([{ transform: 'scale(0) rotate(-25deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: .6 }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
  $('nextGo').textContent = P.replay ? 'Continue' : 'Next level';
  const auto = !P.replay && S.due; $('next').hidden = !!auto;
  $('tools').hidden = true; $('win').hidden = false; $('win').classList.toggle('float', !!auto); if (!auto) layout();   // avant le mème : posé sur le bas de l'image, sans rien redimensionner
  if (P.replay) return;
  load(imageOf(S.lvl));
  if (auto) { await new Promise(r => setTimeout(r, 2600)); if (me === run) meme(); }   // l'animation finie, le mème arrive tout seul
}
function petals() {
  if (calm) return;
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i'); p.className = 'petal'; p.style.background = ['#ffc83d', '#fff6e3', '#e4434c', '#f58ba0'][i % 4]; document.body.append(p);
    const x = Math.random() * innerWidth, dx = (Math.random() - .5) * 220;
    p.animate([{ transform: `translate(${x}px,-30px) rotate(0)` }, { transform: `translate(${x + dx}px,${innerHeight + 30}px) rotate(${400 + Math.random() * 500}deg)` }], { duration: 1900 + Math.random() * 1700, delay: Math.random() * 700, fill: 'backwards', easing: 'cubic-bezier(.3,.3,.7,1)' }).onfinish = () => p.remove();
  }
}
$('undo').onclick = () => { if (!busy && !wantPeek && history.length) commit(history.pop(), 0, true); };
$('hint').onclick = () => {
  if (busy || drag || wantPeek) return; const h = hintMove(P.pos, P.cols, P.rows); if (!h) return;
  P.hints++; commit(moveGroup(P.pos, P.cols, h.g, ...h.d));
};
// modèle : tant qu'on reste appuyé, le plateau est retourné et montre l'image finale.
// L'affichage suit une minuterie, jamais la fin de l'animation : l'image apparaît même si l'animation est retardée.
let wantPeek = false, peekTimer, peekAnim;
function peek(on) {
  if (on === wantPeek || (on && drag)) return;
  wantPeek = on; $('peek').classList.toggle('on', on);
  if (on) $('peekImg').src = src(P.img);
  clearTimeout(peekTimer); peekAnim?.cancel();
  if (!calm) peekAnim = board.animate([{ transform: 'scaleX(1)', easing: 'ease-in' }, { transform: 'scaleX(0)', offset: .45, easing: 'ease-out' }, { transform: 'scaleX(1)' }], 240);
  peekTimer = setTimeout(() => { $('peekImg').hidden = !wantPeek; }, calm ? 0 : 108);
}
function peekOff() { wantPeek = false; clearTimeout(peekTimer); peekAnim?.cancel(); $('peekImg').hidden = true; $('peek').classList.remove('on'); }
$('peek').addEventListener('pointerdown', e => { if (e.button) return; try { $('peek').setPointerCapture(e.pointerId); } catch {} peek(true); });
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => peek(false));
$('peek').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); peek(true); } });
$('peek').addEventListener('keyup', () => peek(false));
$('peek').addEventListener('contextmenu', e => e.preventDefault());

/* ---------- plein écran : sans barre du haut, boutons tout petits ----------
   Certains navigateurs (iPhone, page intégrée) refusent le vrai plein écran : la vue épurée marche quand même. */
function zen(on) {
  document.body.classList.toggle('zen', on); layout();
  try { if (on) document.documentElement.requestFullscreen?.()?.catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); } catch {}
}
$('full').onclick = () => zen(true); $('unfull').onclick = () => zen(false);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('zen')) zen(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('zen')) zen(false); });

/* ---------- accueil : une vignette par niveau, avec sa médaille ---------- */
let from = 'home';
function home() {
  run++; peekOff(); clearTimeout(zoomTimer); pending = null; drag = null; from = 'home'; show('home');
  const N = IMAGES.length, first = Math.floor(S.lvl / N) * N, box = $('levels'); box.textContent = '';
  for (let l = first; l < first + N; l++) {
    const b = document.createElement('button'), i = imageOf(l), num = `<b>${l + 1}</b>`;
    if (l === S.lvl) {
      b.className = 'now'; b.innerHTML = `${num}<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>`; b.setAttribute('aria-label', `Play level ${l + 1}`); b.onclick = () => $('play').click();
    } else if (wonLvl(l)) {
      const m = medalOf(i); b.className = 'won'; b.style.cssText = miniCss(i); b.innerHTML = num + '<svg class="ok" viewBox="0 0 24 24"><path d="M6 12.500l4 4 8-9"/></svg>' + (m < 0 ? '' : medalTag(m));
      b.setAttribute('aria-label', `Level ${l + 1}, completed, ${IMAGES[i].t}${m < 0 ? '' : `, ${MEDALS[m]}`}`); b.onclick = () => view(i);
    } else { b.className = 'dark'; b.innerHTML = num; b.setAttribute('aria-label', `Play level ${l + 1}`); b.onclick = () => { S.lvl = l; save(); $('play').click(); }; }
    box.append(b);
  }
  const now = box.querySelector('.now'); box.scrollTop = now.offsetTop - box.offsetTop - (box.clientHeight - now.offsetHeight) / 2;
  const count = [0, 0, 0, 0]; IMAGES.forEach((_, i) => { const m = medalOf(i); if (m >= 0) count[m]++; });
  $('shelf').innerHTML = count.map((n, m) => `<span aria-label="${n} ${MEDALS[m]}">${medalTag(m)}${n}</span>`).join('');
  homeText();
}
// la partie en cours ne se reprend que dans sa difficulté ; en choisir une autre propose une nouvelle donne
const resumable = () => { const c = S.cur?.lvl === S.lvl ? S.cur : S.park?.[S.lvl]; return c && IMAGES[c.img] && level(c) === diffOf(S.lvl) ? c : null; };
function homeText() {
  load(resumable()?.img ?? imageOf(S.lvl));      // l'image du prochain puzzle se charge pendant l'accueil
  $('diffs').innerHTML = DIFFS.map((d, i) => `<button role="radio" aria-checked="${i === S.diff}" data-i="${i}">${medalTag(i)}${d.n}<small>${d.c * d.r} pieces</small></button>`).join('');
  const c = resumable(), d = DIFFS[diffOf(S.lvl)];
  $('playWord').textContent = c ? 'Resume' : 'Play';
  $('playSub').textContent = `${isHard(S.lvl) ? 'Challenge level' : 'Level'} ${S.lvl + 1}, ${c ? c.pos.length : d.c * d.r} pieces`;
}
$('diffs').onclick = e => {
  const b = e.target.closest('button'); if (!b || +b.dataset.i === S.diff) return;
  S.diff = +b.dataset.i; save(); homeText();
};
$('play').onclick = () => {
  const c = resumable();
  if (c) start({ lvl: S.lvl, saved: c }); else start({ lvl: S.lvl, img: imageOf(S.lvl) });
};
$('back').onclick = () => { if (grp.G.length > 1) store(); else if (!P.replay && S.due && !$('win').hidden) return meme(); home(); };
$('next').onclick = () => P.replay ? (from === 'gallery' ? gallery() : home()) : nextLevel();

/* ---------- les deux mèmes gagnés : jusqu'au niveau 78, le n-ième et celui 78 plus loin (inchangé, pour garder ceux déjà gagnés) ;
   ensuite les deux suivants. Aucun doublon sur les 150 niveaux ---------- */
const memesOf = l => (l < 78 ? [l, l + 78] : [2 * l, 2 * l + 1]).map(i => i % MEMES.length);
const nextLevel = () => start({ lvl: S.lvl, img: imageOf(S.lvl) });
const memeSrc = i => `memes/${MEMES[i]}.webp`;
function meme(k = 0) {   // un mème à la fois : flèche vers le deuxième, puis « Next level »
  run++; show('meme'); setMeme('mmImg', memesOf(S.due - 1)[k]);
  $('mmT').textContent = `Meme ${k + 1} of 2`; $('mmArrow').hidden = k > 0; $('mmNext').hidden = !k;
  if (!calm) $('mmImg').animate([{ transform: 'scale(.6) rotate(-5deg)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: .7 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
}
function setMeme(id, i) { const m = $(id); m.classList.remove('wide'); m.src = memeSrc(i); m.alt = `Meme #${i + 1}`; m.parentElement.scrollTop = 0; }
$('vImg').onclick = $('mmImg').onclick = e => e.target.classList.toggle('wide');   // toucher pour agrandir
$('mmArrow').onclick = () => meme(1);
$('mmNext').onclick = () => { S.due = 0; save(); nextLevel(); };

/* ---------- galerie ---------- */
let viewed = 0, tab = 0;
function view(i) { viewed = i; $('vImg').src = src(i); $('vImg').alt = IMAGES[i].t; $('vImg').classList.remove('wide'); $('vText').textContent = IMAGES[i].t; $('vPlay').hidden = false; $('viewer').hidden = false; }
function gallery() {
  run++; from = 'gallery'; show('gallery'); ['tabImg', 'tabMeme'].forEach((id, i) => $(id).setAttribute('aria-selected', i === tab)); if (tab) return memeGrid(); const g = $('gGrid'); g.textContent = ''; let n = 0;
  const order = IMAGES.map((_, i) => i).sort((a, b) => !!S.done[IMAGES[b].f] - !!S.done[IMAGES[a].f]);
  for (const i of order) {
    if (S.done[IMAGES[i].f]) {
      n++; const b = document.createElement('button'); b.style.cssText = miniCss(i); b.setAttribute('aria-label', IMAGES[i].t);
      b.onclick = () => view(i); g.append(b);
    } else { const c = document.createElement('i'); c.className = 'back dark'; g.append(c); }
  }
  $('gCount').textContent = `${n}/${IMAGES.length}`;
}
function memeGrid() {
  const g = $('gGrid'); g.textContent = ''; let n = 0;
  const got = new Set(); for (let l = 0; l < Math.max(IMAGES.length, S.lvl); l++) if (wonLvl(l)) memesOf(l).forEach(i => got.add(i));
  MEMES.forEach((_, i) => {
    if (got.has(i)) {
      n++; const b = document.createElement('button'), m = document.createElement('img'); m.loading = 'lazy'; m.src = memeSrc(i); m.alt = `Meme #${i + 1}`; b.append(m);
      b.onclick = () => { setMeme('vImg', i); $('vText').textContent = `Meme #${i + 1}`; $('vPlay').hidden = true; $('viewer').hidden = false; }; g.append(b);
    } else { const c = document.createElement('i'); c.className = 'back red'; g.append(c); }
  });
  $('gCount').textContent = `${n}/${MEMES.length}`;
}
$('tabImg').onclick = () => { tab = 0; gallery(); }; $('tabMeme').onclick = () => { tab = 1; gallery(); };
$('openGallery').onclick = gallery; $('gBack').onclick = () => home();
$('vClose').onclick = () => { $('viewer').hidden = true; };
$('vPlay').onclick = () => { $('viewer').hidden = true; start({ img: viewed, replay: true }); };

/* ---------- réglages ---------- */
const menu = () => { $('reshuffle').hidden = $('game').hidden || busy; $('menu').hidden = false; };
$('openMenu').onclick = $('openMenu2').onclick = menu;
const say = t => { $('saveMsg').textContent = t; };
$('openSave').onclick = () => {
  if (!$('game').hidden && !busy && !P.replay && grp.G.length > 1) store();
  $('menu').hidden = true; $('code').value = toCode(); $('codeIn').value = ''; $('saveSheet').hidden = false;
  say(canSave ? `You are on level ${S.lvl + 1}. The game saves by itself on this device.` : 'This browser blocks automatic saving: copy the code before you leave.');
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('code').value); say('Code copied. Keep it in a message or a note.'); }
  catch { $('code').focus(); $('code').select(); say(document.execCommand('copy') ? 'Code copied. Keep it in a message or a note.' : 'Copy the selected code.'); }
};
$('loadCode').onclick = () => {
  const s = fromCode($('codeIn').value); if (!s) return say('This code is not complete. Copy all of it, then paste it here.');
  S = s; save(); P = null; $('saveSheet').hidden = true; home();
};
$('sClose').onclick = () => { $('saveSheet').hidden = true; };
$('mClose').onclick = () => { $('menu').hidden = true; };
$('reshuffle').onclick = () => { $('menu').hidden = true; const p = P, { c, r } = DIFFS[level(p)]; start({ lvl: p.lvl, replay: p.replay, img: p.img, saved: { lvl: p.lvl, img: p.img, cols: c, rows: r, pos: deal(c, r), time: 0, moves: 0, hints: 0 } }); };
for (const m of IMAGES) {
  const li = document.createElement('li'), a = document.createElement('a'); a.href = m.p; a.target = '_blank'; a.rel = 'noopener'; a.textContent = m.t;
  li.append(a, ` : ${m.a || 'unknown author'}, ${m.l}, cropped`); $('credits').append(li);
}

/* le chrono s'arrête quand la page est cachée */
document.addEventListener('visibilitychange', () => {
  if (!P || $('game').hidden || grp.G.length < 2) return;
  if (document.hidden) { P.time += Math.round((Date.now() - P.t0) / 1000); P.t0 = Date.now(); store(); } else P.t0 = Date.now();
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
window.JEU = { toCode, fromCode, imageOf, links, groups, moveGroup, clampMove, deal, hintMove, DIFFS, get etat() { return { P, S, busy, groupes: grp?.G.length }; } };
save(); if (S.due && MEMES.length) meme(); else home();
}
