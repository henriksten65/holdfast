{
const { CELLS, NEAR, other, top } = Engine;
const $ = id => document.getElementById(id);
const NAME = { w: 'White', b: 'Black', r: 'Red' };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('holdfast.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('holdfast.' + k, JSON.stringify(v)); } catch { } },
};

// game: { mode: 'ai'|'hot'|'net', human, level, log, states, net... }
let game = null, selected = null, pointed = null, busy = false, tall = null, aiJob = 0, epoch = 0;
const state = () => game.states[game.states.length - 1];
const finished = () => state().over || !!game.resigned;
// The colour whose pieces give movement clues for this viewer
const mine = () => game.mode === 'hot' ? state().turn : game.human;
const myTurn = () => !busy && !finished() && state().turn === mine() && (game.mode !== 'net' || game.ready);

/* ---------- drawing ---------- */
const place = i => tall ? [CELLS[i].y * 58 + 60, CELLS[i].x * 33.5 + 52] : [CELLS[i].x * 33.5 + 60, CELLS[i].y * 58 + 60];
const FACE = { w: '#fffaf0', b: '#24343f', r: '#ff5d47' }, SIDE = { w: '#c9b993', b: '#0a141a', r: '#a92e22' };
const MARK = {
  w: '<path d="M0 17V-17M0 17L-10-14M0 17L10-14M0 17L-18-5M0 17L18-5" stroke="#dccfb0" stroke-width="2.5" stroke-linecap="round" fill="none"/>',
  b: '<g fill="none" stroke="#4d6370" stroke-width="2.5"><circle r="17"/><circle r="10"/><circle r="3"/></g>',
  r: '<g stroke="#ffd9c4" stroke-width="5" stroke-linecap="round">' + [0, 60, 120, 180, 240, 300].map(a => `<path d="M0-8V-15" transform="rotate(${a})"/>`).join('') + '</g>',
};
function piece(s) {
  if (!s) return '';
  const n = s.length, step = n < 2 ? 0 : Math.min(5, 24 / (n - 1)), c = top(s);
  let out = '<ellipse cx="4" cy="7" rx="25" ry="23" fill="#7a5a2a" opacity=".45"/>';
  for (let k = 0; k < n; k++) out += `<circle cy="${4 - k * step}" r="24" fill="${SIDE[s[k]]}"/><circle cy="${1.5 - k * step}" r="24" fill="${FACE[s[k]]}"/>`;
  out += `<g transform="translate(0 ${-(n - 1) * step})">`;
  if (n === 1) out += MARK[c];
  else out += `<text class="num" fill="${c === 'w' ? '#102a33' : '#fff'}">${n}</text>` +
    (s.includes('r') ? '<circle cx="15" cy="-13" r="7" fill="#ff5d47" stroke="#fff6e0" stroke-width="2.5"/>' : '');
  return out + '</g>';
}
const LOCK = '<g class="lock" transform="translate(17 17)"><circle r="13" fill="#102a33" stroke="#fff6e0" stroke-width="2"/><path d="M-3.5-1V-4a3.5 3.5 0 0 1 7 0V-1" fill="none" stroke="#fff6e0" stroke-width="2.2"/><rect x="-6" y="-1.5" width="12" height="8" rx="1.5" fill="#fff6e0"/></g>';

let cells = [];
function buildBoard() {
  const wide = innerWidth < 640;
  if (wide === tall) return;
  tall = wide;
  const corner = [0, 8, 29, 48, 40, 19].map(place).map(p => p.join()).join(' ');
  const [w, h] = tall ? [352, 774] : [790, 352];
  const rock = (stroke, width, dy) => `<polygon points="${corner}" transform="translate(0 ${dy})" fill="${stroke}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
  $('board').className = tall ? 'tall' : '';
  $('board').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="Game board">
    ${rock('#5fc3c0', 118, 5)}${rock('#a9e4d8', 102, 5)}${rock('#a87b3d', 78, 9)}${rock('#f2dcae', 78, 0)}
    <g id="cells">${CELLS.map((_, i) => `<g class="cell" data-i="${i}" tabindex="-1" role="button" transform="translate(${place(i)})">
      <circle class="hit" r="32"/><circle class="pit" r="21"/><g class="ghost"></g><g class="piece"></g>
      <circle class="mark" r="28"/><circle class="focus" r="31"/><path class="cross" d="M-11-11L11 11M11-11L-11 11"/>${LOCK}</g>`).join('')}</g>
    <g id="lines"></g><g id="air"></g></svg>`;
  cells = [...document.querySelectorAll('.cell')];
  cells[0].tabIndex = 0;
}

function lostBy(m) {
  const s = state();
  return myTurn() && Engine.legal(s, m) ? Engine.apply(s, m).lost : [];
}
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;

function render() {
  const s = state(), last = game.log[game.log.length - 1] || [], me = mine(), on = myTurn();
  const placing = Engine.placing(s), ghost = on && placing ? Engine.toPlace(s) : '';
  // Movement clue: a selected piece wins over a merely pointed-at one
  const own = i => !placing && !finished() && s.stacks[i] && top(s.stacks[i]) === me;
  const src = selected ?? (pointed !== null && own(pointed) ? pointed : null);
  const goal = src === null ? [] : Engine.targets(s.stacks, src);
  const aim = src !== null && goal.includes(pointed) ? pointed : null;
  const lost = aim === null ? [] : lostBy([src, aim]);

  $('cells').setAttribute('class', (goal.length ? 'show' : '') + (on ? '' : ' soft'));
  cells.forEach((g, i) => {
    const x = s.stacks[i], cls = ['cell'];
    if (own(i)) cls.push('own');
    if (ghost && !x) cls.push('free');
    if (last.includes(i)) cls.push('last');
    if (i === src) cls.push(goal.length ? 'source' : 'stuck');
    if (goal.includes(i)) cls.push('target');
    if (lost.includes(i)) cls.push('drift');
    g.setAttribute('class', cls.join(' '));
    if (g.dataset.s !== x) { g.children[3].innerHTML = piece(x); g.dataset.s = x; }
    if (g.dataset.g !== ghost) { g.children[2].innerHTML = piece(ghost); g.dataset.g = ghost; }
    g.setAttribute('aria-label', CELLS[i].name + ': ' + (!x ? 'empty' : x === 'r' ? 'red anchor' :
      `${NAME[top(x)]}, height ${x.length}${x.includes('r') ? ', carries an anchor' : ''}`) + (goal.includes(i) ? ', possible landing' : ''));
  });
  $('lines').innerHTML = goal.map(j => {
    const [a, b] = place(src), [c, d] = place(j), l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l;
    return l > 66 ? `<line x1="${a + u * 32}" y1="${b + v * 32}" x2="${c - u * 32}" y2="${d - v * 32}"/>` : '';
  }).join('');

  // The sentence under the board says the same thing in words
  let hint = '';
  if (src !== null) {
    const n = s.stacks[src].length, far = count(n, 'space');
    if (goal.length) hint = aim !== null && lost.length ? `Landing on ${CELLS[aim].name} makes ${count(lost.reduce((t, i) => t + after(src, aim, i), 0), 'piece')} drift away.`
      : `This ${n > 1 ? 'stack' : 'piece'} moves ${far} and has ${count(goal.length, 'possible landing')}.`;
    else hint = Engine.hemmed(s.stacks, src) ? 'This one can’t move: it has neighbours on all six sides.' : `This one can’t move: there is nothing to land on exactly ${far} away.`;
  } else if (on) hint = placing ? (s.ply < 3 ? 'Put a red anchor on any empty space.' : `Put a ${NAME[s.turn].toLowerCase()} piece on any empty space.`)
    : 'Point at or tap one of your pieces to see where it can go.';
  else if (pointed !== null && s.stacks[pointed] === 'r') hint = 'A lone red anchor never moves by itself.';
  $('hint').textContent = hint;
  renderInfo();
}
// How many pieces cell i loses when src lands on aim
const after = (src, aim, i) => {
  const st = state().stacks;
  return i === aim ? st[src].length + st[aim].length : st[i].length;
};

function result() {
  const p = Engine.score(state());
  if (game.resigned) return { winner: other(game.resigned), text: `${NAME[game.resigned]} resigned` };
  return p.w === p.b ? { winner: null, text: `A draw, ${p.w} each` } : { winner: p.w > p.b ? 'w' : 'b', text: `${Math.max(p.w, p.b)} to ${Math.min(p.w, p.b)}` };
}
function renderInfo() {
  const s = state(), pts = Engine.score(s), end = finished();
  for (const c of 'wb') {
    const el = $('p-' + c), you = game.mode !== 'hot' && game.human === c;
    el.classList.toggle('on', !end && s.turn === c);
    el.querySelector('.name').textContent = NAME[c];
    el.querySelector('.sub').textContent = you ? 'You' : game.mode === 'ai' ? `Computer, ${game.level}` : game.mode === 'net' ? (game.ready ? (game.human ? 'Opponent' : 'Player') : 'Not here yet') : '';
    el.querySelector('.pts').textContent = pts[c];
  }
  let t;
  if (end) {
    const r = result();
    t = r.winner === null ? r.text + '.' : (game.mode !== 'hot' && game.human ? (r.winner === game.human ? 'You win' : 'You lose') : NAME[r.winner] + ' wins') + `: ${r.text}.`;
  } else if (game.mode === 'net' && !game.ready) t = 'Waiting for your opponent';
  else {
    const who = game.mode !== 'hot' && game.human === s.turn ? 'Your turn' : game.mode === 'ai' ? 'The computer is thinking' : `${NAME[s.turn]}’s turn`;
    t = s.passed ? `${NAME[other(s.turn)]} can’t move and passes. ${who}` : who;
  }
  if ($('status').textContent !== t) $('status').textContent = t;
  $('undo').hidden = game.mode === 'net';
  $('undo').disabled = busy || undoLength() === null;
  $('resign').hidden = !(game.mode === 'net' && game.human && game.ready && !end);
  renderNotice(end);
}

function renderNotice(end) {
  let kind = '';
  if (game.mode === 'net' && !game.ready) kind = 'invite';
  else if (end && !busy) kind = game.mode !== 'net' ? 'again' : !game.human ? '' : game.rematch.includes(game.human) ? 'asked' : game.rematch.length ? 'offer' : 'rematch';
  const box = $('notice');
  if (box.dataset.kind === kind) return;
  box.dataset.kind = kind; box.hidden = !kind; box.replaceChildren();
  const button = (text, fn) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; return b; };
  if (kind === 'invite') {
    const link = document.createElement('input');
    link.id = 'invite-link'; link.readOnly = true; link.value = location.href; link.setAttribute('aria-label', 'Invitation link'); link.onfocus = () => link.select();
    const copy = button('Copy link', async () => {
      try { await navigator.clipboard.writeText(link.value); } catch { link.focus(); link.select(); document.execCommand('copy'); }
      copy.textContent = 'Copied';
    });
    box.append('Send this link to your opponent:', link, copy);
    if (['localhost', '127.0.0.1'].includes(location.hostname)) box.append('It only works on this computer. To play from another one, see the README.');
  }
  if (kind === 'again') box.append('Good game.', button('Play again', again));
  if (kind === 'rematch') box.append(button('Ask for a rematch', () => send('rematch')));
  if (kind === 'offer') box.append('Your opponent wants a rematch.', button('Accept', () => send('rematch')));
  if (kind === 'asked') box.append('Waiting for your opponent to accept the rematch.');
}
let flashTimer;
function flash(text) { // short message in place of the hint
  $('hint').textContent = text;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { if (game && $('hint').textContent === text) render(); }, 5000);
}

/* ---------- playing a move ---------- */
async function animate(before, m, now) {
  if (calm.matches || document.hidden || m.length < 2) return;
  const air = $('air'), [a, b] = m, [x, y] = place(a), [u, v] = place(b), g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = piece(before.stacks[a]); air.replaceChildren(g);
  cells[a].children[3].innerHTML = ''; cells[a].dataset.s = '?';
  await done(g.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: `translate(${(x + u) / 2}px,${(y + v) / 2 - 16}px) scale(1.12)`, offset: .5 }, { transform: `translate(${u}px,${v}px)` }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' }));
  if (now.lost.length) {
    const st = before.stacks.slice(); st[b] += st[a];
    air.replaceChildren(...now.lost.map(i => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'g'), [p, q] = place(i);
      e.innerHTML = piece(st[i]);
      cells[i].children[3].innerHTML = ''; cells[i].dataset.s = '?';
      e.animate([{ transform: `translate(${p}px,${q}px)`, opacity: 1 }, { transform: `translate(${p + 14}px,${q + 34}px) scale(.8)`, opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
      return e;
    }));
    await new Promise(r => setTimeout(r, 600));
  }
}
const done = a => Promise.race([a.finished.catch(() => { }), new Promise(r => setTimeout(r, 900))]);

async function push(m) {
  const mark = epoch, before = state(), now = Engine.apply(before, m);
  busy = true; selected = null;
  $('lines').innerHTML = ''; $('cells').setAttribute('class', '');
  await animate(before, m, now);
  if (mark !== epoch) return false; // another game was opened meanwhile
  game.log.push(m); game.states.push(now); busy = false;
  render(); $('air').replaceChildren(); save();
  return true;
}
async function humanMove(m) {
  const g = game, ply = g.log.length;
  if (g.mode === 'net') {
    const sent = post('move', { id: g.id, token: g.token, round: g.round, ply, move: m });
    sent.catch(() => { });
    await push(m);
    try { await sent; } catch (e) { if (g === game) { load(g, g.log.slice(0, ply)); flash(e.message); } }
    if (g === game) drain();
  } else if (await push(m)) next();
}
function next() { if (game.mode === 'ai' && !finished() && state().turn !== game.human) think(); }

let worker = null;
try { if (location.protocol !== 'file:') { worker = new Worker('ai.js'); worker.onerror = () => { worker = null; next(); }; } } catch { worker = null; }
function think() {
  const id = ++aiJob, s = state(), began = Date.now();
  const got = move => setTimeout(async () => { if (id === aiJob && await push(move)) next(); }, Math.max(0, (Engine.placing(s) ? 250 : 600) - (Date.now() - began)));
  if (worker) {
    worker.onmessage = e => { if (e.data.id === aiJob) got(e.data.move); };
    worker.postMessage({ id, state: s, level: game.level });
  } else setTimeout(() => { if (id === aiJob) got(AI.choose(s, game.level)); }, 60);
}

// Undo goes back to this viewer's previous decision; a random opening stays put
function undoLength() {
  if (game.mode === 'net') return null;
  for (let n = game.log.length - 1; n >= (game.quick ? 49 : 0); n--) if (game.mode === 'hot' || game.states[n].turn === game.human) return n;
  return null;
}
$('undo').onclick = () => { const n = undoLength(); if (n !== null) { load(game, game.log.slice(0, n)); save(); next(); } };

/* ---------- pointer, touch and keyboard ---------- */
const cellOf = e => { const g = e.target.closest?.('.cell'); return g ? +g.dataset.i : null; };
function point(i) { if (i !== pointed) { pointed = i; if (!busy) render(); } }
$('board').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') point(cellOf(e)); });
$('board').addEventListener('pointerleave', () => point(null));
$('board').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) point(cellOf(e)); });
$('board').addEventListener('focusout', () => point(null));
$('board').addEventListener('click', e => act(cellOf(e)));
function act(i) {
  if (busy || !game) return;
  const s = state();
  if (i === null) selected = null;
  else if (Engine.placing(s)) { if (myTurn() && !s.stacks[i]) return humanMove([i]); }
  else if (selected !== null && myTurn() && Engine.legal(s, [selected, i])) return humanMove([selected, i]);
  else selected = !finished() && s.stacks[i] && top(s.stacks[i]) === mine() && selected !== i ? i : null;
  render();
}
$('board').addEventListener('keydown', e => {
  const i = cellOf(e);
  if (e.key === 'Escape') { selected = null; render(); }
  if (i === null) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return act(i); }
  const want = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!want) return;
  e.preventDefault();
  const [x, y] = place(i);
  let best = null, cost = 1e9;
  for (const j of NEAR[i]) {
    const dx = place(j)[0] - x, dy = place(j)[1] - y, along = dx * want[0] + dy * want[1], off = Math.abs(dx * want[1] + dy * want[0]);
    if (along > 20 && off - along < cost) { cost = off - along; best = j; }
  }
  if (best !== null) { cells[i].tabIndex = -1; cells[best].tabIndex = 0; cells[best].focus(); }
});

/* ---------- starting and restoring games ---------- */
function load(g, log) {
  epoch++; aiJob++; busy = false; selected = null;
  g.log = []; g.states = [Engine.start()];
  for (const m of log) { g.states.push(Engine.apply(g.states[g.states.length - 1], m)); g.log.push(m); }
  game = g; $('air').replaceChildren(); $('notice').dataset.kind = '-';
  render();
}
function save() {
  if (game.mode === 'net') return;
  const { mode, human, level, quick, log } = game;
  store.set('save', { mode, human, level, quick, log });
}
function local(opt) {
  stopNet();
  if (location.hash) history.replaceState(null, '', location.pathname);
  load({ ...opt }, opt.quick ? Engine.randomSetup() : []);
  save(); next();
}
function again() { // swap colours against the computer
  const { mode, human, level, quick } = game;
  local({ mode, human: mode === 'ai' ? other(human) : null, level, quick });
}

const form = $('setup').querySelector('form');
let online = false;
fetch('api/ping').then(r => r.json()).then(d => { online = d.ok === true; }).catch(() => { }).finally(formChanged);
function formChanged() {
  const mode = form.elements.mode.value;
  $('f-level').hidden = mode !== 'ai'; $('f-colour').hidden = mode === 'hot';
  $('go').disabled = mode === 'net' && !online;
  $('setup-note').textContent = mode === 'hot' ? 'You share this screen and take turns.' : mode === 'net' ? (online ? 'You get a link to send to your opponent.' : 'Online games need the Holdfast server. See the README.') : '';
}
form.addEventListener('change', formChanged);
$('new-open').onclick = () => { formChanged(); $('setup').showModal(); };
$('rules-open').onclick = () => $('rules').showModal();
$('setup').addEventListener('close', async () => {
  if ($('setup').returnValue !== 'go') return;
  $('setup').returnValue = '';
  const f = form.elements, mode = f.mode.value, quick = f.quick.value === '1', c = f.colour.value;
  store.set('setup', { mode, level: f.level.value, colour: c, quick: f.quick.value });
  if (mode !== 'net') return local({ mode, human: mode === 'ai' ? (c === 'x' ? 'wb'[Math.random() * 2 | 0] : c) : null, level: f.level.value, quick });
  try {
    const d = await post('new', { colour: c, quick });
    remember(d); enter(d);
  } catch (e) { flash(e.message); }
});

/* ---------- online ---------- */
let netRun = 0, inbox = null;
async function post(action, data) {
  let r, d;
  try {
    r = await fetch('api/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    d = await r.json();
  } catch { throw new Error('No contact with the server. Try again.'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong.');
  return d;
}
function remember(d) {
  if (!d.token) return;
  const seats = store.get('seats') || {};
  seats[d.game.id] = d.token;
  for (const k of Object.keys(seats).slice(0, -30)) delete seats[k];
  store.set('seats', seats);
}
function stopNet() { netRun++; inbox = null; }
function enter(d) {
  stopNet();
  history.replaceState(null, '', '#g=' + d.game.id);
  const g = { mode: 'net', id: d.game.id, token: d.token, human: d.colour };
  Object.assign(g, facts(d.game));
  load(g, d.game.log);
  listen(g, d.game.version);
}
const facts = v => ({ round: v.round, ready: v.ready, resigned: v.resigned, rematch: v.rematch });
async function listen(g, since) {
  const run = netRun;
  while (run === netRun) {
    try {
      const r = await fetch(`api/state?id=${encodeURIComponent(g.id)}&since=${since}`), d = await r.json();
      if (run !== netRun) return;
      if (r.status === 404) { $('status').textContent = d.error; return; }
      if (!r.ok) throw 0;
      since = d.game.version; inbox = d.game;
      drain();
    } catch {
      if (run !== netRun) return;
      flash('Lost contact with the server, trying again…');
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}
// Bring the board up to the newest state from the server, one move at a time
async function drain() {
  if (busy || !inbox || game.mode !== 'net') return;
  const v = inbox, g = game;
  if (v.round !== g.round) { // rematch: colours are swapped
    try {
      const human = g.token ? (await post('seat', { id: g.id, token: g.token })).colour : null;
      if (g !== game || busy) return;
      g.human = human;
    } catch (e) { return flash(e.message); }
    Object.assign(g, facts(v));
    load(g, v.log);
    return drain();
  }
  const same = g.log.every((m, i) => !v.log[i] || String(m) === String(v.log[i]));
  if (!same || v.log.length > g.log.length + 3) { Object.assign(g, facts(v)); return load(g, v.log); }
  while (g.log.length < v.log.length) if (!await push(v.log[g.log.length])) return;
  if (inbox !== v) return drain();
  Object.assign(g, facts(v));
  render();
}
async function send(action) {
  const g = game;
  try { const d = await post(action, { id: g.id, token: g.token }); if (g === game && (!inbox || d.game.version >= inbox.version)) { inbox = d.game; drain(); } } catch (e) { flash(e.message); }
}
let sure = 0;
$('resign').onclick = () => { // second click confirms
  if (sure) { clearTimeout(sure); sure = 0; $('resign').textContent = 'Resign'; return send('resign'); }
  $('resign').textContent = 'Really resign?';
  sure = setTimeout(() => { sure = 0; $('resign').textContent = 'Resign'; }, 4000);
};

async function openLink() {
  const id = /^#g=([\w-]+)$/.exec(location.hash)?.[1];
  if (!id) return false;
  const token = (store.get('seats') || {})[id];
  try {
    const d = token ? { ...await post('seat', { id, token }), token } : await post('join', { id });
    remember(d); enter(d);
    if (!d.colour) flash('Both seats are taken, so you are watching.');
    return true;
  } catch (e) { history.replaceState(null, '', location.pathname); return e.message; }
}
addEventListener('hashchange', openLink);
addEventListener('resize', () => { const t = tall; buildBoard(); if (t !== tall && game) { cells.forEach(g => { delete g.dataset.s; }); render(); } });

async function boot() {
  buildBoard();
  const set = store.get('setup');
  if (set) { form.elements.mode.value = set.mode; form.elements.level.value = set.level; form.elements.colour.value = set.colour; form.elements.quick.value = set.quick; }
  const link = await openLink();
  if (link === true) return;
  const old = store.get('save');
  try {
    load({ mode: old.mode, human: old.human, level: old.level, quick: old.quick }, old.log); next();
  } catch { // first visit: a game against the computer is ready to play
    local({ mode: 'ai', human: 'w', level: 'medium', quick: true });
  }
  if (link) flash(link);
}
boot();
}
