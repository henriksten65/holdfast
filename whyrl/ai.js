const Brain = (() => {
  const FIVES = Rules.G.lines.flatMap(l => l.slice(4).map((_, k) => l.slice(k, k + 5)));
  const WORTH = [0, 1, 3, 9, 24, 70];
  return {
    noise: [480, 120, 30, 110, 18, 0, 60, 0, 8, 0],
    quiet: s => s.phase === 'move',
    // Matches showed that ring placement matters little, so a search isn't worth the wait
    place: (s, i) => -4 * Rules.G.cells[i].dist,
    evaluate(s) {
      let v = (s.out.w - s.out.b) * 300;
      if (s.phase === 'row') v += s.turn === 'w' ? 200 : -200;
      for (const f of FIVES) {
        let w = 0, b = 0;
        for (const i of f) if (s.m[i] === 'w') w++; else if (s.m[i] === 'b') b++;
        if (w && !b) v += WORTH[w]; else if (b && !w) v -= WORTH[b];
      }
      s.r.forEach((c, i) => {
        if (!c) return;
        let near = 0;
        for (const j of Rules.G.near[i]) if (j !== undefined && !s.r[j]) near++;
        v += (c === 'w' ? 1 : -1) * (near * .6 - Rules.G.cells[i].dist * .5);
      });
      return v;
    },
  };
})();
