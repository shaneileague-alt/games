// --- Pure rules (also used by tests.cjs) ---
const PEERS = Array.from({ length: 81 }, (_, a) => [...Array(81).keys()].filter(b => b !== a && (
  (a / 9 | 0) === (b / 9 | 0) || a % 9 === b % 9 ||
  ((a / 27 | 0) === (b / 27 | 0) && (a % 9 / 3 | 0) === (b % 9 / 3 | 0)))));
const UNITS = [];
for (let k = 0; k < 9; k++) {
  const n = [...Array(9).keys()];
  UNITS.push(n.map(j => k * 9 + j), n.map(j => j * 9 + k),
    n.map(j => (k / 3 | 0) * 27 + k % 3 * 3 + (j / 3 | 0) * 9 + j % 3));
}
const shuffle = a => { for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const options = (g, i) => { const used = new Set(PEERS[i].map(p => g[p])); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(v => !used.has(v)); };

// Fills g; stops once `limit` solutions are found and returns how many. g holds the last one if limit is 1.
function solve(g, limit) {
  let best = -1, opts = null;
  for (let i = 0; i < 81; i++) if (!g[i]) {
    const o = options(g, i);
    if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length < 2) break; }
  }
  if (best < 0) return 1;
  let n = 0;
  for (const v of shuffle(opts)) {
    g[best] = v;
    n += solve(g, limit - n);
    if (n >= limit) return n;
  }
  g[best] = 0;
  return n;
}
// Next move a person can find by simple logic: only number for a cell, or only cell for a number.
function single(g) {
  const o = g.map((v, i) => v ? [] : options(g, i));
  const i = o.findIndex(x => x.length === 1);
  if (i >= 0) return [i, o[i][0]];
  for (const u of UNITS) for (let v = 1; v < 10; v++) {
    const c = u.filter(k => o[k].includes(v));
    if (c.length === 1) return [c[0], v];
  }
  return null;
}
function simple(g) { g = [...g]; for (let m; m = single(g);) g[m[0]] = m[1]; return g.every(Boolean); }
// Easy and Normal never need more than simple logic; Hard only guarantees a single solution.
const LEVELS = [['Easy', 42, true], ['Normal', 32, true], ['Hard', 27, false], ['Hardcore']];
function generate(level) {
  const [, clues, easy] = LEVELS[level];
  const sol = Array(81).fill(0); solve(sol, 1);
  const g = [...sol]; let left = 81;
  for (const i of shuffle([...Array(81).keys()])) {
    if (left <= clues) break;
    g[i] = 0;
    if (easy ? simple(g) : solve([...g], 2) === 1) left--; else g[i] = sol[i];
  }
  return { given: g, sol };
}
if (typeof module !== 'undefined') module.exports = { generate, solve, simple, UNITS, LEVELS };

// --- Screen ---
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id), KEY = 'sudoku-1';
  let S, sel = 40, notes = false, dig = 1;   // dig: number picked in quick mode, 0 = eraser
  const G = () => S.games[S.level];
  const levelOf = num => num <= 200 ? 0 : num <= 400 ? 1 : num <= 500 ? 2 : 3, FIRST = [1, 201, 401, 501];
  const fresh = num => { const given = [...GRIDS[num - 1]].map(Number), sol = [...given]; solve(sol, 1); return { num, given, sol, v: [...given], n: Array(81).fill(0), x: Array(81).fill(0), undo: [], hints: 0, done: false }; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };

  $('diffs').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}">${l[0]}</button>`).join('');
  $('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => `<button data-v="${v}">${v}<small></small></button>`).join('') + '<button id="erase" aria-label="Erase"><svg viewBox="0 0 24 24"><path d="M8 5h13v14H8l-6-7zM12 9l6 6M18 9l-6 6"/></svg></button>';
  $('board').innerHTML = [...Array(81).keys()].map(i => `<button data-i="${i}" style="--i:${i % 9 + (i / 9 | 0)}"></button>`).join('');
  const cells = [...$('board').children], pad = [...$('pad').children].slice(0, 9);

  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  // The number pops in; a finished row, column or box lights up from that cell.
  function celebrate(i) {
    const g = G(); if (calm.matches || g.done) return;
    cells[i].animate([{ transform: 'scale(.8)' }, { transform: 'none' }], 140);
    for (const u of UNITS) if (u.includes(i) && u.every(k => g.v[k] === g.sol[k])) for (const k of u)
      cells[k].animate([{}, { background: '#e3bd6a' }, {}], { duration: 480, delay: 45 * Math.abs(u.indexOf(k) - u.indexOf(i)) });
  }

  // Notes shown in an empty cell: with auto notes, every possible number except those she crossed out (g.x).
  const shown = (g, i) => S.auto ? options(g.v, i).reduce((m, v) => m | 1 << v, 0) & ~g.x[i] : g.n[i];
  const leftOf = v => 9 - G().v.filter(x => x === v).length;
  function draw() {
    const g = G(), quick = S.quick, cur = quick ? dig : g.v[sel], notesOf = g.v.map((v, i) => v ? 0 : shown(g, i));
    cells.forEach((c, i) => {
      const v = g.v[i], x = i % 9, y = i / 9 | 0, wrong = v && !g.given[i] && v !== g.sol[i];
      const on = !g.done;
      c.className = [x === 2 || x === 5 ? 'r' : '', y === 2 || y === 5 ? 'b' : '', x === 8 ? 'e' : '', y === 8 ? 'f' : '', g.given[i] ? 'given' : '',
        on && !quick && PEERS[sel].includes(i) ? 'peer' : '', on && cur && v === cur ? 'same' : '', on && !quick && i === sel ? 'sel' : '', wrong && S.errs ? 'bad' : ''].join(' ');
      if (v) c.textContent = v;
      else c.innerHTML = notesOf[i] ? '<i>' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<span${k === cur ? ' class="hi"' : ''}>${notesOf[i] >> k & 1 ? k : ''}</span>`).join('') + '</i>' : '';
      c.setAttribute('aria-label', `Row ${y + 1}, column ${x + 1}, ${v || 'empty'}${wrong && S.errs ? ', mistake' : ''}`);
    });
    pad.forEach((b, k) => {
      const left = leftOf(k + 1);
      b.disabled = left <= 0 && !notes; b.lastChild.textContent = left > 0 ? left : '';
      b.setAttribute('aria-label', `${k + 1}, ${Math.max(left, 0)} left`);
      b.setAttribute('aria-pressed', !!quick && dig === k + 1);
    });
    $('erase').setAttribute('aria-pressed', !!quick && !dig); $('quick').setAttribute('aria-pressed', !!quick); $('board').classList.toggle('quick', !!quick);
    $('notes').setAttribute('aria-pressed', notes); $('auto').setAttribute('aria-pressed', S.auto);
    $('errs').setAttribute('aria-pressed', S.errs); $('errs').textContent = S.errs ? 'Mistakes in red: on' : 'Mistakes in red: off';
    $('num').textContent = g.num ? `${LEVELS[S.level][0]} ${g.num}` : 'Grids';
    $('play').hidden = g.done; $('win').hidden = !g.done; $('board').classList.toggle('won', g.done);
    if (g.done) $('winT').textContent = `${g.num ? 'Grid ' + g.num : 'Grid'} solved` + (g.hints ? ` with ${g.hints} hint${g.hints > 1 ? 's' : ''}.` : ' without any hint!');
  }
  // Two memes per solved grid, oldest first, in the order she solves them; g.m = first of the two, S.seen = how many were shown.
  // Without memes.js (iPhone and offline versions) the game simply skips them.
  const HAS = typeof MEMES !== 'undefined' && MEMES.length > 1;
  let popTimer;
  const giveMemes = g => { g.m = S.seen; S.seen = (S.seen + 2) % MEMES.length; };
  const preload = () => [0, 1].forEach(k => { new Image().src = memeSrc(G().m + k); });
  const memeSrc = i => `memes/${MEMES[i % MEMES.length]}.webp`;
  // One meme at a time: the arrow leads to the second, then "Next grid".
  function memes(k) {
    clearTimeout(popTimer); $('memes').hidden = false; $('mT').textContent = `Meme ${k + 1} of 2`;
    $('mArrow').hidden = k > 0; $('mNext').hidden = !k;
    const b = $('m1'); b.className = ''; b.firstChild.src = memeSrc(G().m + k);
    if (!calm.matches) b.animate([{ transform: 'scale(.6) rotate(-5deg)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }
  function change(i, v, n, x = G().x[i]) {
    const g = G(), log = [[i, g.v[i], g.n[i], g.x[i]]];
    g.v[i] = v; g.n[i] = n; g.x[i] = x;
    if (v) for (const p of PEERS[i]) if (g.n[p] >> v & 1) { log.push([p, g.v[p], g.n[p], g.x[p]]); g.n[p] &= ~(1 << v); }
    g.undo.push(log); if (g.undo.length > 300) g.undo.shift();
    if (g.v.every((x, k) => x === g.sol[k])) {
      g.done = true;
      if (g.num) S.won[g.num] = 1;
      if (HAS) { giveMemes(g); preload(); popTimer = setTimeout(memes, 1800, 0); }
    }
    save(); draw();
    if (v) celebrate(i);
  }
  function put(v) {
    const g = G(); if (g.done || g.given[sel]) return;
    if (notes) {
      if (g.v[sel]) return;
      if (!S.auto) change(sel, 0, g.n[sel] ^ 1 << v);
      else if (options(g.v, sel).includes(v)) change(sel, 0, g.n[sel], g.x[sel] ^ 1 << v);
    }
    else change(sel, g.v[sel] === v ? 0 : v, 0);
  }
  // Quick mode: pick a number, then tap every cell where it goes (or gets a note). Tapping a filled cell picks its number.
  const pick = v => { dig = v; draw(); };
  const firstLeft = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].find(v => leftOf(v) > 0) || 1;
  function tap(i) {
    const g = G(), v = g.v[i]; sel = i;
    if (!S.quick || g.done) return draw();
    if (!dig) return erase();
    const red = S.errs && v && !g.given[i] && v !== g.sol[i];
    if (v && !red) return pick(v);
    if (notes || leftOf(dig) > 0 || v === dig) put(dig);
    // All nine placed and right: move on to the next number still missing.
    if (!notes && !g.done && g.sol.every((s, k) => s !== dig || g.v[k] === s)) pick([1, 2, 3, 4, 5, 6, 7, 8].map(k => (dig + k - 1) % 9 + 1).find(k => leftOf(k) > 0) || dig);
  }
  function erase() { const g = G(); if (!g.done && !g.given[sel] && (g.v[sel] || (S.auto ? g.x[sel] : g.n[sel]))) { if (g.v[sel]) change(sel, 0, 0); else if (S.auto) change(sel, 0, g.n[sel], 0); else change(sel, 0, 0); } }
  function undo() { const g = G(), log = !g.done && g.undo.pop(); if (!log) return; for (const [i, v, n, x] of log) { g.v[i] = v; g.n[i] = n; g.x[i] = x || 0; } sel = log[0][0]; save(); draw(); }
  function hint() {
    const g = G(); if (g.done) return;
    if (S.quick || g.v[sel] === g.sol[sel]) {
      const bad = g.v.findIndex((v, i) => v && v !== g.sol[i]), m = bad < 0 && single(g.v);
      sel = bad >= 0 ? bad : m ? m[0] : g.v.indexOf(0);
    }
    g.hints++; if (S.quick) dig = g.sol[sel]; change(sel, g.sol[sel], 0);
  }
  // Opens a grid; the one being played keeps its numbers in S.play until she comes back to it.
  function open(num, restart) {
    clearTimeout(popTimer); $('memes').hidden = true;
    S.level = levelOf(num);
    const old = G();
    if (!restart && old && old.num === num && !old.done) { save(); return draw(); }
    if (old && old.num && !old.done && old.num !== num) S.play[old.num] = old;
    S.games[S.level] = !restart && S.play[num] || fresh(num);
    delete S.play[num]; for (const c of cells) for (const a of c.getAnimations()) a.cancel();
    sel = Math.max(0, G().v.indexOf(0)); notes = false; dig = firstLeft(); save(); draw();
  }
  // First grid not solved yet, from `num` on, going back to grid 1 after the last.
  const next = num => { for (let k = 0; k < GRIDS.length; k++) { const n = (num - 1 + k) % GRIDS.length + 1; if (!S.won[n]) return n; } return (num - 1) % GRIDS.length + 1; };
  function showList() {
    const now = G().num, on = new Set([...Object.keys(S.play), ...S.games.filter(g => g && !g.done && g.undo.length).map(g => g.num)].map(Number));
    $('all').innerHTML = LEVELS.map((l, i) => `<h3>${l[0]}</h3><div>` + Array.from({ length: (FIRST[i + 1] || GRIDS.length + 1) - FIRST[i] }, (_, k) => {
      const n = FIRST[i] + k, won = S.won[n];
      return `<button data-n="${n}" class="${won ? 'ok' : on.has(n) ? 'on' : ''}${n === now ? ' now' : ''}" aria-label="Grid ${n}${won ? ', solved' : on.has(n) ? ', in progress' : ''}">${n}${won ? '<svg viewBox="0 0 24 24"><path d="M5 13l5 5 9-11"/></svg>' : ''}</button>`;
    }).join('') + '</div>').join('');
    $('over').textContent = G().num ? `Start grid ${G().num} over` : 'Start over'; $('over').disabled = !G().undo.length;
    $('count').textContent = Object.keys(S.won).length + ' solved';
    $('list').hidden = false; $('all').querySelector('.now')?.scrollIntoView({ block: 'center' }); $('close').focus();
  }
  const toggle = () => { notes = !notes; draw(); };

  $('board').onclick = e => { const b = e.target.closest('button'); if (b) tap(+b.dataset.i); };
  $('pad').onclick = e => { const b = e.target.closest('[data-v]'); if (b) (S.quick ? pick : put)(+b.dataset.v); };
  $('diffs').onclick = e => { const b = e.target.closest('button'); if (b) $('all').children[b.dataset.l * 2].scrollIntoView(); };
  $('undo').onclick = undo; $('erase').onclick = () => S.quick ? pick(0) : erase();
  $('quick').onclick = () => { S.quick = !S.quick; dig = G().v[sel] || firstLeft(); save(); draw(); }; $('hint').onclick = hint; $('notes').onclick = toggle;
  $('auto').onclick = () => { S.auto = !S.auto; save(); draw(); };
  $('errs').onclick = () => { S.errs = !S.errs; save(); draw(); };
  $('new').onclick = showList; $('close').onclick = () => { $('list').hidden = true; };
  $('all').onclick = e => { const b = e.target.closest('button'); if (b) { $('list').hidden = true; open(+b.dataset.n); } };
  $('over').onclick = () => { if (G().undo.length) { $('list').hidden = true; $('ask').hidden = false; $('no').focus(); } };
  $('see').onclick = () => memes(0); $('mArrow').onclick = () => memes(1); $('mBack').onclick = () => { $('memes').hidden = true; };
  $('m1').onclick = e => e.currentTarget.classList.toggle('zoom');
  $('again').onclick = $('mNext').onclick = () => open(next((G().num || FIRST[S.level] - 1) + 1));
  $('yes').onclick = () => { $('ask').hidden = true; open(G().num || next(FIRST[S.level]), true); }; $('no').onclick = () => { $('ask').hidden = true; };
  addEventListener('keydown', e => {
    if (!S) return;
    if (!$('memes').hidden) { if (e.key === 'Escape') $('memes').hidden = true; return; }
    if (!$('list').hidden) { if (e.key === 'Escape') $('list').hidden = true; return; }
    if (!$('ask').hidden) { if (e.key === 'Escape') $('ask').hidden = true; return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const x = sel % 9, y = sel / 9 | 0;
    const to = { ArrowLeft: y * 9 + (x + 8) % 9, ArrowRight: y * 9 + (x + 1) % 9, ArrowUp: (sel + 72) % 81, ArrowDown: (sel + 9) % 81 }[e.key];
    if (to !== undefined) { e.preventDefault(); sel = to; draw(); cells[sel].focus(); }
    else if (/^[1-9]$/.test(e.key)) (S.quick ? pick : put)(+e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
    else if (e.key.toLowerCase() === 'n') toggle();
  });
  addEventListener('pagehide', () => S && save());

  const hot = window.claude?.hot;
  const boot = d => {
    let s = d?.S;
    if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch { }
    S = s?.games ? s : { level: 0, games: [null, null, null], errs: true };
    S.won ||= {}; S.play ||= {}; S.auto ??= true; S.quick ??= true; S.seen ||= 0;
    $('see').hidden = !HAS;
    if (HAS) for (const g of S.games) if (g?.done && g.m === undefined) giveMemes(g);
    for (const g of [...S.games, ...Object.values(S.play)]) if (g) g.x ||= Array(81).fill(0);
    if (!G()) open(next(FIRST[S.level])); else { sel = Math.max(0, G().v.indexOf(0)); dig = firstLeft(); draw(); }
  };
  hot?.snapshot?.(() => ({ S }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
