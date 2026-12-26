const Brain = {
  noise: [224, 56, 14, 28, 3, 0, 4, 0, 2, 0],
  quiet: s => s.phase === 'push',
  // White's advantage: pieces still in the game, crested pieces, reserve, and pull towards the middle
  evaluate(s) {
    let v = (s.won.w - s.won.b) * 14 + (s.res.w - s.res.b) * 3 + (Math.min(s.res.w, 4) - Math.min(s.res.b, 4)) * 4;
    const crest = { w: 0, b: 0 };
    for (let i = 0; i < s.b.length; i++) {
      const p = s.b[i];
      if (!p) continue;
      const c = p.toLowerCase(), k = c === 'w' ? 1 : -1;
      v += k * (3 - Rules.G.cells[i].dist) * .5;
      if (p !== c) crest[c]++;
    }
    if (s.opt) v += (30 / (crest.b + .3) - 30 / (crest.w + .3)) + (crest.w - crest.b) * 8;
    return v;
  },
};
