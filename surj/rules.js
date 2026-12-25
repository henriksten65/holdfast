// SURJ. Lower case is a single piece, upper case a crested (double) one.
// Moves: [dot, first space] pushes a piece in, [end, end] takes a row, [900] / [901] takes / keeps a crested piece.
const Rules = (() => {
  const G = Hex.grid(4), DOTS = [], LINES = {}, N = G.cells.length;
  G.cells.forEach((c, i) => {
    if (c.dist < 4) return;
    DOTS.push(i);
    LINES[i] = G.rays[i].filter(r => r.length && G.cells[r[0]].dist < 4).map(r => r.slice(0, -1));
  });
  const ROWS = G.lines.filter(l => G.cells[l[1]].dist < 4).map(l => l.slice(1, -1));
  const CORNERS = [[3, 0], [0, 3], [-3, 3], [-3, 0], [0, -3], [3, -3]].map(([q, r]) => G.cells.findIndex(c => c.q === q && c.r === r));
  const TAKE = 900, KEEP = 901;

  function start(opt) {
    const b = Array(N).fill('');
    CORNERS.forEach((i, k) => { const c = k % 2 ? 'b' : 'w'; b[i] = opt ? c.toUpperCase() : c; });
    return { b, res: { w: 12, b: 12 }, won: { w: 0, b: 0 }, turn: 'w', mover: 'w', phase: 'push', ask: [], opt: !!opt, over: false, winner: null, ply: 0 };
  }
  function rows(b, c) {
    const out = [];
    for (const l of ROWS) {
      let seg = [], run = 0, hit = false;
      const close = () => { if (hit) out.push(seg); seg = []; run = 0; hit = false; };
      for (const i of l) {
        if (!b[i]) { close(); continue; }
        seg.push(i);
        run = b[i].toLowerCase() === c ? run + 1 : 0;
        if (run === 4) hit = true;
      }
      close();
    }
    return out;
  }
  const open = (b, l) => l.some(i => !b[i]);
  function moves(s) {
    if (s.over) return [];
    if (s.phase === 'keep') return [[TAKE], [KEEP]];
    if (s.phase === 'row') return rows(s.b, s.turn).flatMap(r => [[r[0], r[r.length - 1]], [r[r.length - 1], r[0]]]);
    const out = [];
    for (const d of DOTS) for (const l of LINES[d]) if (open(s.b, l)) out.push([d, l[0]]);
    return out;
  }
  function take(n, i) {
    const p = n.b[i], c = p.toLowerCase(), v = p === c ? 1 : 2;
    if (c === n.turn) n.res[c] += v; else n.won[n.turn] += v;
    n.b[i] = '';
  }
  function settle(n) {
    n.phase = 'push';
    if (n.opt) {
      const lost = c => !n.b.includes(c.toUpperCase()), foe = other(n.mover);
      if (lost(foe) || lost(n.mover)) { n.over = true; n.winner = lost(foe) ? n.mover : foe; return n; }
    }
    for (const c of [n.mover, other(n.mover)]) if (rows(n.b, c).length) { n.turn = c; n.phase = 'row'; return n; }
    n.turn = other(n.mover);
    if (!n.res[n.turn]) { n.over = true; n.winner = n.mover; }
    n.mover = n.turn;
    return n;
  }
  function step(s, m) {
    const n = { ...s, b: s.b.slice(), res: { ...s.res }, won: { ...s.won }, ask: s.ask.slice(), ply: s.ply + 1 };
    if (s.phase === 'push') {
      const l = LINES[m[0]].find(x => x[0] === m[1]);
      let k = l.findIndex(i => !n.b[i]);
      for (; k > 0; k--) n.b[l[k]] = n.b[l[k - 1]];
      n.b[l[0]] = s.turn; n.res[s.turn]--;
    } else if (s.phase === 'row') {
      const r = rows(s.b, s.turn).find(x => x.includes(m[0]) && x.includes(m[1]));
      n.ask = r.filter(i => s.b[i] !== s.b[i].toLowerCase());
      for (const i of r) if (!n.ask.includes(i)) take(n, i);
      if (n.ask.length) { n.phase = 'keep'; return n; }
    } else {
      const i = n.ask.shift();
      if (m[0] === TAKE) take(n, i);
      if (n.ask.length) return n;
    }
    return settle(n);
  }
  return checked({ G, DOTS, LINES, ROWS, TAKE, KEEP, start, rows, open, moves, step });
})();
