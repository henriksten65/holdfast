// TYD. s.h holds the hourglasses, s.n the number of rings on each space, s.d when a glass runs out (0: not started).
// Moves: [from, to] moves a glass and drops a ring, [space] drops an extra ring. In a game with time every log entry
// ends with the game time in milliseconds, and [TICK, time] says that time has run out for whoever has the turn.
const Rules = (() => {
  const G = Hex.grid(3), N = G.cells.length, CAP = G.cells.map(c => 4 - c.dist), TICK = 900;
  const TIMES = [[0, 0], [180000, 15000], [360000, 30000], [120000, 10000]]; // without time, normal, calm, fast: sand in a glass and time for a turn
  const CORNERS = [[3, 0], [0, 3], [-3, 3], [-3, 0], [0, -3], [3, -3]].map(([q, r]) => G.cells.findIndex(c => c.q === q && c.r === r));

  function start(opt) {
    const [sand, limit] = TIMES[+opt];
    const h = Array(N).fill('');
    CORNERS.forEach((i, k) => { h[i] = k % 2 ? 'b' : 'w'; });
    return {
      h, n: Array(N).fill(0), d: Array(N).fill(0), left: { w: 32, b: 32 }, turn: 'w', phase: 'move', bonus: null,
      timed: sand > 0, sand, limit, t: 0, late: null, passed: false, over: false, winner: null, ply: 0,
    };
  }
  const dead = (s, i, t = s.t) => s.d[i] > 0 && s.d[i] <= t;
  const open = (s, i) => G.near[i].filter(j => j !== undefined && !s.h[j] && s.n[j] < CAP[j]);
  // Without the time at the end. The time matters because a glass that has run out can't move
  function moves(s, t = s.t) {
    if (s.over) return [];
    if (s.phase === 'extra') return s.n.flatMap((n, i) => n < CAP[i] ? [[i]] : []);
    const all = s.h.flatMap((c, i) => c === s.turn && !dead(s, i, t) ? open(s, i).map(j => [i, j]) : []);
    const fresh = s.timed ? all.filter(m => !s.d[m[0]]) : []; // every glass has to be started first
    return fresh.length ? fresh : all;
  }
  const ticks = (s, t) => s.timed && !s.over && s.ply > 0 && (t - s.t >= s.limit || !moves(s, t).length);
  function legal(s, m) {
    if (s.over || !Array.isArray(m)) return false;
    if (!s.timed) return moves(s).some(x => sameMove(x, m));
    const t = m[m.length - 1], what = m.slice(0, -1);
    if (!Number.isInteger(t) || t < s.t) return false;
    return sameMove(what, [TICK]) ? ticks(s, t) : moves(s, t).some(x => sameMove(x, what));
  }
  function end(n) {
    n.over = true;
    const last = c => n.h.flatMap((x, i) => x === c ? [n.d[i]] : []).sort((a, b) => b - a), w = last('w'), b = last('b');
    let diff = n.left.b - n.left.w; // fewest rings left wins, then the glass that runs longest
    for (let k = 0; k < 3 && !diff && n.timed; k++) diff = w[k] - b[k];
    n.winner = diff > 0 ? 'w' : diff < 0 ? 'b' : null;
    return n;
  }
  const can = (n, c) => moves({ ...n, turn: c, phase: 'move' }).length > 0;
  function settle(n) { // the turn of n.turn is over
    const foe = other(n.turn);
    n.phase = 'move'; n.bonus = null;
    if (can(n, foe)) n.turn = foe; else if (can(n, n.turn)) n.passed = true; else return end(n);
    return n;
  }
  function drop(n, i) {
    n.n[i]++;
    if (--n.left[n.turn]) return false;
    n.over = true; n.winner = n.turn;
    return true;
  }
  function step(s, m) {
    const n = { ...s, h: s.h.slice(), n: s.n.slice(), d: s.d.slice(), left: { ...s.left }, late: null, passed: false, ply: s.ply + 1 };
    if (s.timed) n.t = m[m.length - 1];
    if (m[0] === TICK) {
      const foe = other(s.turn);
      if (s.phase === 'extra') return settle(n);
      if (!can(n, s.turn)) { if (!can(n, foe)) return end(n); n.turn = foe; n.passed = true; n.bonus = null; return n; }
      n.late = s.turn; n.bonus = null;
      const idle = n.h.findIndex((c, i) => c === s.turn && !n.d[i]); // a missed turn starts a glass anyway
      if (idle >= 0) n.d[idle] = n.t + s.sand;
      if (can(n, foe)) { n.turn = foe; n.bonus = foe; }
      return n;
    }
    if (s.phase === 'extra') return drop(n, m[0]) ? n : settle(n);
    const [a, b] = m;
    n.h[a] = ''; n.h[b] = s.turn; n.d[a] = 0;
    if (s.timed) n.d[b] = Math.max(1, n.t + s.sand - (s.d[a] ? s.d[a] - n.t : 0)); // turned over: what had run down is on top again
    if (drop(n, b)) return n;
    if (n.bonus === s.turn && n.n.some((x, i) => x < CAP[i])) { n.phase = 'extra'; n.bonus = null; return n; }
    return settle(n);
  }
  return checked({ G, CAP, TICK, start, dead, open, moves, ticks, legal, step });
})();
