// Computer opponent: rules of thumb for placement, then iterative-deepening alpha-beta.
const Brain = (() => {
  const { RAYS, NEAR, CELLS } = Rules;
  const WIN = 100000;
  const dist = (a, b) => {
    const dx = Math.abs(CELLS[a].x - CELLS[b].x), dy = Math.abs(CELLS[a].y - CELLS[b].y);
    return dy + Math.max(0, (dx - dy) / 2);
  };

  // Close to an anchor and next to the opponent; matches showed that this beats spreading out along the edge
  function place(s, i) {
    const reds = s.stacks.flatMap((x, j) => x === 'r' ? [dist(i, j)] : []);
    if (s.ply < 3) return -2 * reds.reduce((t, d) => t + Math.min(d, 5), 0);
    return -4 * Math.min(...reds) + 1.5 * NEAR[i].filter(j => s.stacks[j] === other(s.turn)).length;
  }

  function convert(s) {
    const p = { h: new Int8Array(49), t: new Int8Array(49), r: new Uint8Array(49) };
    s.stacks.forEach((x, i) => {
      if (!x) return;
      const c = Rules.top(x);
      p.h[i] = x.length; p.t[i] = c === 'w' ? 1 : c === 'b' ? -1 : 2; p.r[i] = x.includes('r') ? 1 : 0;
    });
    return p;
  }
  function gen(p, side) {
    const out = [], { h, t } = p;
    for (let i = 0; i < 49; i++) {
      if (t[i] !== side) continue;
      const nb = NEAR[i];
      if (nb.length === 6 && h[nb[0]] && h[nb[1]] && h[nb[2]] && h[nb[3]] && h[nb[4]] && h[nb[5]]) continue;
      for (let d = 0; d < 6; d++) {
        const j = RAYS[i][d][h[i] - 1];
        if (j !== undefined && h[j]) out.push(i * 49 + j);
      }
    }
    return out;
  }
  const seen = new Uint8Array(49), todo = new Int8Array(49);
  function play(p, m) {
    const h = p.h.slice(), t = p.t.slice(), r = p.r.slice(), a = Math.floor(m / 49), b = m % 49;
    h[b] += h[a]; t[b] = t[a]; r[b] |= r[a]; h[a] = t[a] = r[a] = 0;
    seen.fill(0);
    let n = 0;
    for (let i = 0; i < 49; i++) if (r[i]) { seen[i] = 1; todo[n++] = i; }
    while (n) for (const j of NEAR[todo[--n]]) if (h[j] && !seen[j]) { seen[j] = 1; todo[n++] = j; }
    for (let i = 0; i < 49; i++) if (h[i] && !seen[i]) h[i] = t[i] = 0;
    return { h, t, r };
  }
  function material(p, side) {
    let v = 0;
    for (let i = 0; i < 49; i++) if (p.t[i] === side) v += p.h[i]; else if (p.t[i] === -side) v -= p.h[i];
    return v;
  }
  function evaluate(p, side) {
    let full = 0, red = 0;
    for (let i = 0; i < 49; i++) if (p.h[i]) { full++; if (p.r[i] && p.t[i] !== 2) red += p.t[i] === side ? 1 : -1; }
    // freedom matters early, the piece count takes over as the board empties
    return material(p, side) * (3 + 9 * (1 - full / 49)) + (gen(p, side).length - gen(p, -side).length) * 4 + red * 5;
  }

  let stop = 0, nodes = 0;
  function order(p, moves, side) {
    const val = m => { const j = m % 49; return p.h[j] * (p.t[j] === -side ? 3 : p.t[j] === 2 ? 4 : 0); };
    return moves.sort((a, b) => val(b) - val(a));
  }
  function search(p, side, depth, alpha, beta) {
    if ((++nodes & 255) === 0 && Date.now() > stop) throw stop;
    const moves = gen(p, side);
    if (!moves.length && !gen(p, -side).length) return material(p, side) * WIN / 49;
    if (depth <= 0) return evaluate(p, side);
    if (!moves.length) return -search(p, -side, depth - 1, -beta, -alpha);
    if (depth > 1) order(p, moves, side);
    let best = -Infinity;
    for (const m of moves) {
      const v = -search(play(p, m), -side, depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  function choose(s, cfg, ms) {
    const side = s.turn === 'w' ? 1 : -1, p = convert(s);
    let moves = order(p, gen(p, side), side), best = moves[0];
    stop = Date.now() + (ms || cfg.ms);
    try {
      for (let d = 1; d <= cfg.depth; d++) {
        const list = [];
        let alpha = -Infinity;
        for (const m of moves) {
          const v = -search(play(p, m), -side, d - 1, -Infinity, cfg.noise - alpha) + Math.random() * cfg.noise;
          list.push([v, m]);
          if (v > alpha) { alpha = v; if (d > 1) best = m; }
        }
        list.sort((a, b) => b[0] - a[0]);
        moves = list.map(x => x[1]); best = moves[0];
        if (moves.length < 2) break;
      }
    } catch (e) { if (e !== stop) throw e; }
    return [Math.floor(best / 49), best % 49];
  }
  return { noise: [720, 180, 60, 110, 45, 0, 32, 0, 12, 0], place, choose };
})();
