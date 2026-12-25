const Brain = {
  levels: { easy: { depth: 1, noise: 25, ms: 400 }, medium: { depth: 2, noise: 2, ms: 1000 }, hard: { depth: 20, noise: 0, ms: 2500 } },
  // Forced captures are always played out before judging a position
  quiet: s => s.phase === 'place' && !Rules.hops(s.b).length,
  evaluate(s) {
    const g = s.goal, worth = p => {
      const near = [p.w / g.w, p.g / g.g, p.b / g.b, (Math.min(p.w, g.each) + Math.min(p.g, g.each) + Math.min(p.b, g.each)) / (3 * g.each)];
      return p.w * 10 + p.g * 8 + p.b * 6.5 + near.reduce((t, x) => t + x * x * x * 25, 0);
    };
    return worth(s.won.w) - worth(s.won.b);
  },
};
