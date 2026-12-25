const Brain = (() => {
  const FIVES = Rules.G.lines.flatMap(l => l.slice(4).map((_, k) => l.slice(k, k + 5)));
  const WORTH = [0, 1, 3, 9, 24, 70];
  return {
    levels: { easy: { depth: 1, noise: 30, ms: 400 }, medium: { depth: 2, noise: 3, ms: 1200 }, hard: { depth: 20, noise: 0, ms: 2500 } },
    quiet: s => s.phase === 'move' || s.phase === 'set',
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
