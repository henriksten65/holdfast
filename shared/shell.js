// The interface all games share: board, clues, computer and online play.
// Each game supplies Rules (rules.js), Brain (ai.js) and Game (view.js).
{
const $ = id => document.getElementById(id);
const NAME = Game.players, calm = matchMedia('(prefers-reduced-motion:reduce)');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(`surj.${Game.id}.${k}`)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(`surj.${Game.id}.${k}`, JSON.stringify(v)); } catch { } },
};
document.body.className = Game.id;
document.body.insertAdjacentHTML('afterbegin', `
<header>
  <h1><a href="${location.protocol === 'file:' ? '../index.html' : '../'}" aria-label="All games">${ART.icon(Game.id)}</a>${Game.name}</h1>
  <nav><button id="undo">Undo</button><button id="resign" hidden>Resign</button><button id="rules-open">Rules</button><button id="new-open" class="main">New game</button></nav>
</header>
<main>
  <section id="players" aria-label="Players">
    <div class="player" id="p-w"><i class="disc w"></i><div><b class="name"></b><span class="sub"></span></div><strong class="pts"></strong></div>
    <div class="player" id="p-b"><strong class="pts"></strong><div><b class="name"></b><span class="sub"></span></div><i class="disc b"></i></div>
  </section>
  <p id="status" role="status"></p><div id="board"></div><p id="hint"></p><div id="notice" hidden></div>
</main>
<footer>${Game.name} plays by the rules of ${Game.original}, a board game by Kris Burm. This is an unofficial fan version with its own look.</footer>
<dialog id="setup" aria-labelledby="setup-title"><form method="dialog">
  <h2 id="setup-title">New game</h2>
  ${[['mode', 'Opponent', [['ai', 'Computer'], ['hot', 'Same screen'], ['net', 'Online']]],
    ['level', 'Computer’s strength (10 is strongest)', Array.from({ length: 10 }, (_, k) => [`${k + 1}`, k + 1])],
    ['colour', 'You play', [['w', `${NAME.w} (starts)`], ['b', NAME.b], ['x', 'Random']]],
    ['opt', Game.opt.label, Game.opt.list || [['1', Game.opt.yes], ['0', Game.opt.no]]]].map(([n, label, list]) =>
      `<fieldset id="f-${n}"><legend>${label}</legend><div class="pick">${list.map(([v, t]) =>
        `<label><input type="radio" name="${n}" value="${v}"${v === { mode: 'ai', level: '5', colour: 'w', opt: '1' }[n] ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}
  <p id="setup-note"></p>
  <div class="row"><button type="button" id="setup-cancel">Cancel</button><button id="go" value="go" class="main">Start game</button></div>
</form></dialog>
<dialog id="rules" aria-labelledby="rules-title"><h2 id="rules-title">How to play</h2>${$('rules-text').innerHTML}
  <form method="dialog" class="row"><button class="main">Close</button></form></dialog>`);

// game: { mode: 'ai'|'hot'|'net', human, level, opt, log, states, net... }
// In a game with time: game.time is the time of a local game, game.skew the difference to the server's clock
let game = null, selected = null, pointed = null, busy = false, sending = false, tall = null, aiJob = 0, epoch = 0;
const state = () => game.states[game.states.length - 1];
const finished = () => state().over || !!game.resigned;
// The player whose pieces give movement clues for this viewer
// Milliseconds since the first move, for games where time counts
function now() {
  const s = state();
  if (!s.timed || !game.log.length || finished()) return s.t;
  return Math.max(s.t, Math.round(game.mode === 'net' ? performance.now() + game.skew : game.time));
}
const mine = () => game.mode === 'hot' ? state().turn : game.human;
const myTurn = () => !busy && !sending && !finished() && state().turn === mine() && (game.mode !== 'net' || (game.ready && !game.gone));

/* ---------- drawing ---------- */
const place = i => Game.pos(i, tall);
let cells = new Map();
function buildBoard() {
  const now = innerWidth < 640;
  if (now === tall) return;
  tall = now;
  const [w, h] = Game.size(tall);
  $('board').style.setProperty('--ratio', w / h);
  $('board').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="Game board">${Game.back(tall)}
    <g id="cells">${Game.ids.map(i => `<g class="cell" data-i="${i}" tabindex="-1" role="button" transform="translate(${place(i)})">
      <circle class="hit" r="${Game.r + 5}"/><g class="base"></g><g class="ghost"></g><g class="piece"></g>
      <circle class="mark" r="${Game.r}"/><circle class="focus" r="${Game.r + 3}"/><path class="cross" d="M-11-11L11 11M11-11L-11 11"/>${ART.lock}</g>`).join('')}</g>
    <g id="lines"></g><g id="air"></g></svg>`;
  cells = new Map([...document.querySelectorAll('.cell')].map(g => [+g.dataset.i, g]));
  cells.get(Game.ids[0]).tabIndex = 0;
}
function fill(g, part, html) { if (g['_' + part] !== html) { g.querySelector('.' + part).innerHTML = html; g['_' + part] = html; } }

// What the viewer could do now; outside their turn, what they could do if it were
function options() {
  const s = state(), me = mine();
  if (!me || finished()) return [];
  if (s.turn === me) return Rules.moves(s, now());
  return ['move', 'push', 'place'].includes(s.phase) ? Rules.moves({ ...s, turn: me }, now()) : [];
}
// A jumping piece that has to go on is picked up by itself
const forced = (s, list) => s.phase === 'hop' && myTurn() ? list[0]?.[0] ?? null : null;
// The steps the last player took, back to the change of turn
function lastTrail() {
  const n = game.log.length;
  if (!n) return [];
  const who = game.states[n - 1].turn, out = [];
  for (let k = n - 1; k >= 0 && game.states[k].turn === who && n - k < 9; k--) {
    out.push(...bare(game.states[k], game.log[k]));
    if (['set', 'move', 'push', 'place'].includes(game.states[k].phase)) break; // the turn began here
  }
  return out;
}

function render() {
  if (!game || busy) return; // push() draws the result when its animation is over
  Game.clock = now();
  const s = state(), me = mine(), on = myTurn(), list = options(), last = lastTrail();
  const single = new Set(list.filter(m => m.length === 1).map(m => m[0]));
  const starts = new Set(list.filter(m => m.length === 2).map(m => m[0]));
  const stuck = i => i !== null && !starts.has(i) && !single.has(i) && !finished() && me ? Game.stuck(s, i, me) : null;
  if (selected !== null && !starts.has(selected) && !stuck(selected)) selected = null;
  const src = selected ?? forced(s, list) ?? (starts.has(pointed) || stuck(pointed) ? pointed : null);
  const goal = new Set(list.filter(m => m.length === 2 && m[0] === src).map(m => m[1]));
  const aim = src !== null && goal.has(pointed) ? pointed : null;
  const step = on && (aim !== null ? [src, aim] : src === null && single.has(pointed) ? [pointed] : null);
  const seen = step && Game.preview ? Game.preview(s, step) : {}, lost = seen.lost || [], turned = seen.turned || [];
  const eager = on && src === null && Game.eager(s), ghost = on && Game.ghost ? Game.ghost(s) : '';

  $('cells').setAttribute('class', (goal.size ? 'show' : '') + (goal.size > 15 ? ' many' : '') + (on ? '' : ' soft'));
  for (const [i, g] of cells) {
    const cls = ['cell'];
    if (starts.has(i) || single.has(i)) cls.push('own');
    if (on && single.has(i)) cls.push('free');
    if (last.includes(i)) cls.push('last');
    if (i === src) cls.push(goal.size ? 'source' : 'stuck');
    if (goal.has(i)) cls.push('target');
    if (eager && (starts.has(i) || single.has(i))) cls.push('can');
    if (lost.includes(i)) cls.push('drift');
    if (turned.includes(i)) cls.push('turned');
    g.setAttribute('class', cls.join(' '));
    g.style.display = Game.shown && !Game.shown(s, i) ? 'none' : '';
    fill(g, 'base', Game.base(s, i)); fill(g, 'piece', Game.piece(s, i)); fill(g, 'ghost', ghost);
    g.setAttribute('aria-label', Game.label(s, i) + (goal.has(i) ? ', possible landing' : ''));
  }
  $('lines').innerHTML = src === null || goal.size > 15 ? '' : [...goal].map(j => {
    const [a, b] = place(src), [c, d] = place(j), l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l, r = Game.r + 4;
    return l > 2 * r + 4 ? `<line x1="${a + u * r}" y1="${b + v * r}" x2="${c - u * r}" y2="${d - v * r}"/>` : '';
  }).join('');
  // The board has one tab stop; move it if that cell has just been hidden
  const stop = [...cells.values()].find(g => g.tabIndex === 0);
  if (stop.style.display === 'none') {
    const first = cells.get(Game.ids[0]), had = document.activeElement === stop;
    stop.tabIndex = -1; first.tabIndex = 0;
    if (had) first.focus({ preventScroll: true });
  }
  $('hint').textContent = src !== null ? (goal.size ? step && Game.effect?.(s, step) || Game.about(s, src, goal.size) : stuck(src))
    : step && Game.effect?.(s, step) || (pointed !== null && Game.note?.(s, pointed)) || (on ? Game.hint(s) : '');
  renderInfo();
}

function renderInfo() {
  const s = state(), end = finished();
  for (const c of 'wb') {
    const el = $('p-' + c), you = game.mode !== 'hot' && game.human === c;
    el.classList.toggle('on', !end && s.turn === c);
    el.querySelector('.name').textContent = NAME[c];
    const sub = you ? 'You' : game.mode === 'ai' ? `Computer, level ${game.level}` : game.mode === 'net' ? (game.ready ? (game.human ? 'Opponent' : 'Player') : 'Not here yet') : '';
    // Not in the status line, which screen readers read out at every change
    const secs = !end && s.timed && game.log.length && s.turn === c ? Math.max(0, Math.ceil((s.t + s.limit - now()) / 1000)) : null;
    el.querySelector('.sub').textContent = secs === null ? sub : `${secs} s left`;
    el.classList.toggle('late', secs !== null && secs <= 5);
    fill(el, 'pts', Game.card(s, c));
  }
  let t;
  if (end) {
    const w = game.resigned ? other(game.resigned) : s.winner, why = game.resigned ? `${NAME[game.resigned]} resigned` : Game.result(s);
    t = (w === null ? 'A draw' : game.mode !== 'hot' && game.human ? (w === game.human ? 'You win' : 'You lose') : `${NAME[w]} wins`) + `: ${why}.`;
  } else if (game.gone) t = 'This game is no longer on the server';
  else if (game.mode === 'net' && !game.ready) t = 'Waiting for your opponent';
  else {
    const who = game.mode !== 'hot' && game.human === s.turn ? 'Your turn' : game.mode === 'ai' ? 'The computer is thinking' : `${NAME[s.turn]}’s turn`;
    t = s.late ? `${NAME[s.late]} missed a turn. ${who}` : s.passed ? `${NAME[other(s.turn)]} can’t move and passes. ${who}` : who;
  }
  if ($('status').textContent !== t) $('status').textContent = t;
  $('undo').hidden = game.mode === 'net';
  $('undo').disabled = busy || undoLength() === null;
  $('resign').hidden = !(game.mode === 'net' && game.human && game.ready && !end && !game.gone);
  renderNotice(end);
}

function renderNotice(end) {
  let kind = '';
  if (game.gone) kind = '';
  else if (game.mode === 'net' && !game.ready) kind = 'invite';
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
let flashTimer, flashed = '';
function flash(text) { // short message in place of the hint
  $('hint').textContent = flashed = text;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { flashed = ''; if ($('hint').textContent === text) render(); }, 5000);
}

/* ---------- playing a step ---------- */
const svg = html => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = html; return g; };
const at = (i, more = '') => `translate(${place(i)[0]}px,${place(i)[1]}px)${more}`;
const within = (a, ms) => Promise.race([a.finished.catch(() => { }), new Promise(r => setTimeout(r, ms))]);
// Game.anim says which pieces travel (fly) and which disappear (gone)
async function animate(before, m, now, mark) {
  if (calm.matches || document.hidden || !Game.anim) return;
  const { fly = [], gone = [] } = Game.anim(before, m, now), air = $('air');
  const flights = fly.map(f => {
    const g = svg(f.svg), [x, y] = place(f.from), [u, v] = place(f.to);
    fill(cells.get(f.from), 'piece', f.leave || '');
    air.append(g);
    return within(g.animate(f.slide ? [{ transform: at(f.from) }, { transform: at(f.to) }]
      : [{ transform: at(f.from) }, { transform: `translate(${(x + u) / 2}px,${(y + v) / 2 - 16}px) scale(1.12)`, offset: .5 }, { transform: at(f.to) }],
      { duration: 380, easing: 'ease-in-out', fill: 'forwards' }), 800);
  });
  await Promise.all(flights);
  if (!gone.length || mark !== epoch) return;
  for (const { id, svg: s } of gone) {
    const g = svg(s);
    fill(cells.get(id), 'piece', '');
    air.append(g);
    g.animate([{ transform: at(id), opacity: 1 }, { transform: at(id, ' translate(12px,30px) scale(.8)'), opacity: 0 }], { duration: 550, easing: 'ease-in', fill: 'forwards' });
  }
  for (const f of fly) if (gone.some(x => x.id === f.to)) air.children[fly.indexOf(f)].style.display = 'none';
  await new Promise(r => setTimeout(r, 550));
}

async function push(m) {
  const mark = epoch, before = state(), now = Rules.apply(before, m);
  busy = true; selected = null;
  $('lines').innerHTML = ''; $('cells').setAttribute('class', '');
  await animate(before, m, now, mark);
  if (mark !== epoch) return false; // another game was opened meanwhile
  game.log.push(m); game.states.push(now); busy = false;
  render(); $('air').replaceChildren(); save();
  return true;
}
async function humanMove(m) {
  const g = game, ply = g.log.length, mark = epoch;
  if (state().timed) {
    if (g.mode !== 'net') { m = [...m, now()]; if (!Rules.legal(state(), m)) return render(); } // the sand ran out just now
    else { // the server's clock decides, so wait for its answer
      sending = true; selected = null; render();
      const d = await post('move', { id: g.id, token: g.token, round: g.round, ply, move: m }).catch(e => e);
      if (mark !== epoch) return;
      sending = false;
      if (d.game) { receive(d.game); render(); } else { render(); flash(d.message); drain(); }
      return;
    }
  }
  if (g.mode !== 'net') { if (await push(m)) next(); return; }
  sending = true;
  const sent = post('move', { id: g.id, token: g.token, round: g.round, ply, move: m }).then(() => null, e => e);
  await push(m);
  const problem = await sent;
  if (mark !== epoch) return;
  sending = false;
  if (problem) { load(g, g.log.slice(0, ply)); flash(problem.message); } else render();
  drain(); next();
}
// The only possible row is taken without asking
const automatic = s => s.phase === 'row' && !s.over && Rules.moves(s).length <= 2;
function next() {
  if (!game || finished()) return;
  if (game.mode === 'ai' && state().turn !== game.human) return think();
  if (!myTurn() || !automatic(state())) return;
  const mark = epoch, ply = game.log.length;
  setTimeout(() => { if (mark === epoch && ply === game.log.length && myTurn()) humanMove(Rules.moves(state())[0]); }, calm.matches ? 60 : 800);
}

let worker = null;
try { if (location.protocol !== 'file:') { worker = new Worker('../shared/worker.js?' + Game.id); worker.onerror = () => { worker = null; next(); }; } } catch { worker = null; }
function think() {
  const id = ++aiJob, s = state(), began = Date.now(), pause = calm.matches ? 60 : s.phase === 'set' ? 250 : 600;
  const got = (move, wait) => setTimeout(async () => {
    if (id !== aiJob) return;
    if (s.timed) {
      if (game.log.length && now() < move[move.length - 1]) return got(move, 100); // it chose to wait
      move = [...bare(s, move), now()];
      if (!Rules.legal(state(), move)) { if (!Rules.ticks(state(), now())) think(); return; }
    }
    if (await push(move)) next();
  }, wait ?? Math.max(0, pause - (Date.now() - began)));
  if (worker) {
    worker.onmessage = e => { if (e.data.id === aiJob) got(e.data.move); };
    worker.postMessage({ id, state: s, level: game.level, now: now() });
  } else setTimeout(() => { if (id === aiJob) got(Search.choose(s, game.level, 0, now())); }, 60);
}

// The clock of games with time. A local game stands still while the page is hidden or a window is open
let ticked = 0, shown = 0;
setInterval(() => {
  const at = performance.now(), passed = Math.min(1000, at - ticked);
  ticked = at;
  if (!game || !state().timed || !game.log.length || finished()) return;
  const net = game.mode === 'net';
  if (!net && !document.hidden && !document.querySelector('dialog[open]')) game.time += passed;
  if (busy || sending || game.gone) return;
  if (!net && Rules.ticks(state(), now())) { aiJob++; push([Rules.TICK, now()]).then(ok => { if (ok) next(); }); return; }
  // Online either player's page reports it, a moment later so that a move on its way still counts
  if (net && game.human && game.ready && at > (game.asked || 0) && Rules.ticks(state(), now() - 500)) {
    const g = game;
    g.asked = at + 2000;
    post('move', { id: g.id, token: g.token, round: g.round, ply: g.log.length, move: [Rules.TICK] }).then(d => { if (g === game) receive(d.game); }, () => { });
  }
  if (Math.floor(now() / 500) === shown) return;
  shown = Math.floor(now() / 500);
  const kept = $('hint').textContent === flashed ? flashed : null;
  render();
  if (kept) $('hint').textContent = kept;
}, 100);

// Undo goes back to this viewer's previous decision; a dealt opening stays put
function undoLength() {
  if (game.mode === 'net') return null;
  for (let n = game.log.length - 1; n >= game.floor; n--) if ((game.mode === 'hot' || game.states[n].turn === game.human) && !automatic(game.states[n])) return n;
  return null;
}
$('undo').onclick = () => { if (!game || busy) return; const n = undoLength(); if (n !== null) { load(game, game.log.slice(0, n)); save(); next(); } };

/* ---------- pointer, touch and keyboard ---------- */
const cellOf = e => { const g = e.target.closest?.('.cell'); return g ? +g.dataset.i : null; };
function point(i) { if (i !== pointed) { pointed = i; render(); } }
$('board').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') point(cellOf(e)); });
$('board').addEventListener('pointerleave', () => point(null));
$('board').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) point(cellOf(e)); });
$('board').addEventListener('focusout', e => { if (!$('board').contains(e.relatedTarget)) point(null); });
$('board').addEventListener('click', e => act(cellOf(e)));
function act(i) {
  if (busy || !game) return;
  const s = state(), list = options(), from = selected ?? forced(s, list);
  if (i !== null && myTurn()) {
    const m = list.find(x => x.length === 2 && x[0] === from && x[1] === i) || list.find(x => x.length === 1 && x[0] === i);
    if (m) return humanMove(m);
  }
  selected = i === null || i === selected || finished() || !(list.some(m => m.length === 2 && m[0] === i) || (mine() && Game.stuck(s, i, mine()))) ? null : i;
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
  for (const [j, g] of cells) {
    if (g.style.display === 'none') continue;
    const dx = place(j)[0] - x, dy = place(j)[1] - y, along = dx * want[0] + dy * want[1], off = Math.abs(dx * want[1]) + Math.abs(dy * want[0]);
    if (along > 8 && along + 2 * off < cost) { cost = along + 2 * off; best = j; }
  }
  if (best !== null) { for (const g of cells.values()) g.tabIndex = -1; cells.get(best).tabIndex = 0; cells.get(best).focus(); }
});

/* ---------- starting and restoring games ---------- */
function load(g, log) {
  epoch++; aiJob++; busy = sending = false; selected = null;
  g.log = []; g.states = [Rules.start(g.opt)];
  for (const m of log) { g.states.push(Rules.apply(g.states[g.states.length - 1], m)); g.log.push(m); }
  g.time = g.states[g.states.length - 1].t || 0;
  game = g; $('air').replaceChildren(); $('notice').dataset.kind = '-';
  render();
}
function save() {
  if (game.mode === 'net') return;
  const { mode, human, level, opt, floor, log } = game;
  store.set('save', { mode, human, level, opt, floor, log });
}
function local(o) {
  stopNet();
  if (location.hash) history.replaceState(null, '', location.pathname);
  const log = Rules.opening(o.opt);
  load({ ...o, floor: log.length }, log);
  save(); next();
}
function again() { // swap sides against the computer
  const { mode, human, level, opt } = game;
  local({ mode, human: mode === 'ai' ? other(human) : null, level, opt });
}

const form = $('setup').querySelector('form');
let online = false;
fetch('../api/ping').then(r => r.json()).then(d => { online = d.ok === true; }).catch(() => { }).finally(formChanged);
function formChanged() {
  const mode = form.elements.mode.value;
  $('f-level').hidden = mode !== 'ai'; $('f-colour').hidden = mode === 'hot';
  $('go').disabled = mode === 'net' && !online;
  const about = mode === 'hot' ? 'You share this screen and take turns.' : mode === 'net' ? (online ? 'You get a link to send to your opponent.' : 'Online games need the server. See the README.') : '';
  $('setup-note').textContent = [Game.opt.notes?.[form.elements.opt.value], about].filter(Boolean).join(' ');
}
form.addEventListener('change', formChanged);
$('new-open').onclick = () => { formChanged(); $('setup').showModal(); };
$('setup-cancel').onclick = () => $('setup').close('');
$('rules-open').onclick = () => { $('rules').showModal(); $('rules').scrollTop = 0; };
$('setup').addEventListener('close', async () => {
  if ($('setup').returnValue !== 'go') return;
  $('setup').returnValue = '';
  const f = form.elements, mode = f.mode.value, opt = Game.opt.list ? +f.opt.value : f.opt.value === '1', c = f.colour.value;
  store.set('setup', { mode, level: f.level.value, colour: c, opt: f.opt.value });
  if (mode !== 'net') return local({ mode, human: mode === 'ai' ? (c === 'x' ? 'wb'[Math.random() * 2 | 0] : c) : null, level: f.level.value, opt });
  try {
    const d = await post('new', { kind: Game.id, colour: c, opt });
    remember(d); enter(d);
  } catch (e) { flash(e.message); }
});

/* ---------- online ---------- */
let netRun = 0, inbox = null;
async function post(action, data) {
  let r, d;
  try {
    r = await fetch('../api/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    d = await r.json();
  } catch { throw new Error('No contact with the server. Try again.'); }
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong.'), { status: r.status });
  return d;
}
// Shared by all games, so that a link opened on the wrong game's page keeps its seat
function allSeats() { try { return JSON.parse(localStorage.getItem('surj.seats')) || {}; } catch { return {}; } }
function remember(d) {
  if (!d.token) return;
  const seats = allSeats();
  seats[d.game.id] = d.token;
  for (const k of Object.keys(seats).slice(0, -30)) delete seats[k];
  try { localStorage.setItem('surj.seats', JSON.stringify(seats)); } catch { }
}
function stopNet() { netRun++; inbox = null; }
function enter(d) {
  if (d.game.kind !== Game.id) return location.replace(`../${d.game.kind}/#g=${d.game.id}`);
  stopNet();
  history.replaceState(null, '', '#g=' + d.game.id);
  const g = { mode: 'net', id: d.game.id, token: d.token, human: d.colour, opt: d.game.opt, skew: d.game.now - performance.now() };
  Object.assign(g, facts(d.game));
  load(g, d.game.log); next();
  listen(g, d.game.version);
}
const facts = v => ({ round: v.round, ready: v.ready, resigned: v.resigned, rematch: v.rematch });
async function listen(g, since) {
  const run = netRun;
  while (run === netRun) {
    try {
      const r = await fetch(`../api/state?id=${encodeURIComponent(g.id)}&since=${since}`), d = await r.json();
      if (run !== netRun) return;
      if (r.status === 404) { g.gone = true; return render(); }
      if (!r.ok) throw 0;
      since = d.game.version; receive(d.game);
    } catch {
      if (run !== netRun) return;
      flash('Lost contact with the server, trying again…');
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}
// Answers can overtake each other; an older one must not bring back an old position
function receive(v) { if (game.mode === 'net' && v.id === game.id) game.skew = v.now - performance.now(); if (!inbox || v.version >= inbox.version) inbox = v; drain(); }
// Bring the board up to the newest state from the server, one move at a time
async function drain() {
  if (busy || sending || !inbox || game.mode !== 'net') return;
  const v = inbox, g = game;
  if (v.round !== g.round) { // rematch: colours are swapped
    try {
      const human = g.token ? (await post('seat', { id: g.id, token: g.token })).colour : null;
      if (g !== game || busy || g.round === v.round) return;
      g.human = human;
    } catch (e) { return flash(e.message); }
    Object.assign(g, facts(v));
    load(g, v.log);
    return drain();
  }
  const same = g.log.every((m, i) => !v.log[i] || String(m) === String(v.log[i]));
  if (!same || v.log.length > g.log.length + 6) { Object.assign(g, facts(v)); load(g, v.log); return next(); }
  while (g.log.length < v.log.length) if (!await push(v.log[g.log.length])) return;
  if (inbox !== v) return drain();
  Object.assign(g, facts(v));
  render(); next();
}
async function send(action) {
  const g = game;
  try { const d = await post(action, { id: g.id, token: g.token }); if (g === game) receive(d.game); } catch (e) { flash(e.message); }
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
  const token = allSeats()[id];
  try {
    const d = token ? { ...await post('seat', { id, token }), token } : await post('join', { id });
    remember(d); enter(d);
    if (!d.colour) flash('Both seats are taken, so you are watching.');
    return true;
  } catch (e) { // without an answer the link may still be good, so keep it for a reload
    if (e.status) history.replaceState(null, '', game?.mode === 'net' ? '#g=' + game.id : location.pathname);
    return e.message;
  }
}
addEventListener('hashchange', async () => { const e = await openLink(); if (typeof e === 'string') flash(e); });
addEventListener('resize', function resized() {
  if (busy) return setTimeout(resized, 200);
  const t = tall; buildBoard(); if (t !== tall) render();
});

// Up to v0.5 there were three levels
const tenLevels = v => ({ easy: '3', medium: '5', hard: '10' })[v] || v || '5';
async function boot() {
  buildBoard();
  const set = store.get('setup');
  if (set) set.level = tenLevels(set.level);
  if (set) for (const k of ['mode', 'level', 'colour', 'opt']) form.elements[k].value = set[k];
  const link = await openLink();
  if (link === true) return;
  const old = store.get('save');
  try {
    load({ mode: old.mode, human: old.human, level: tenLevels(old.level), opt: old.opt, floor: old.floor }, old.log); next();
  } catch { // first visit: a game against the computer is ready to play
    local({ mode: 'ai', human: 'w', level: '5', opt: true });
  }
  if (link) flash(link);
}
window.shell = { get state() { return game && state(); }, get ready() { return !!game && myTurn(); }, get now() { return now(); }, set time(t) { game.time = t; } }; // for the tests
boot();
}
