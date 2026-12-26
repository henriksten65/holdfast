const Game = (() => {
  const { G, CAP } = Rules, NAME = SIDES, TAU = 2 * Math.PI;
  const pos = i => [G.cells[i].x * 68 + 275, G.cells[i].y * 68 + 226];
  // Seconds of sand left in the glass on this space, or null if it isn't running
  const rest = (s, i, t = view.clock) => s.timed && s.d[i] ? Math.max(0, Math.ceil((s.d[i] - t) / 1000)) : null;
  // The rim has one piece for every ring the space can hold; a closed rim is a full space
  const rim = (cap, n) => Array.from({ length: cap }, (_, k) => {
    const gap = cap > 1 ? .13 : 0, a = k * TAU / cap - TAU / 4 + gap, b = (k + 1) * TAU / cap - TAU / 4 - gap, p = t => `${(28 * Math.cos(t)).toFixed(1)} ${(28 * Math.sin(t)).toFixed(1)}`;
    const line = cap === 1 ? '<circle r="28"' : `<path d="M${p(a)}A28 28 0 0 1 ${p(b)}"`;
    return `${line} fill="none" stroke="${k < n ? '#d8402c' : '#b98f4e'}" stroke-width="${k < n ? 7 : 2}"${k < n ? '' : ' stroke-dasharray="3 4"'}/>`;
  }).join('');
  const glass = (s, i) => ART.glass(s.h[i], rest(s, i), s.sand / 1000);
  const view = {
    id: 'tyd', name: 'TYD', original: 'TAMSK', players: NAME, r: 31, clock: 0,
    opt: {
      label: 'Speed', list: [['2', 'Calm'], ['1', 'Normal'], ['3', 'Fast'], ['0', 'Without time']],
      notes: { 2: 'An hourglass runs for 6 minutes, and a turn is 30 seconds.', 1: 'An hourglass runs for 3 minutes, and a turn is 15 seconds.', 3: 'An hourglass runs for 2 minutes, and a turn is 10 seconds.', 0: 'No clock, so take all the time you need.' },
    },
    ids: G.cells.map((_, i) => i), pos: i => pos(i), size: () => [550, 452],
    back: () => '',
    base: (s, i) => `<circle cy="4" r="33" fill="#5fc3c0"/><circle r="32" fill="${s.n[i] < CAP[i] ? '#f2dcae' : '#a9824a'}"/>${s.n[i] < CAP[i] ? '<circle class="pit" r="15"/>' : ''}${rim(CAP[i], s.n[i])}`,
    piece: (s, i) => s.h[i] ? glass(s, i) : '',
    eager: s => s.phase === 'extra',
    label(s, i) {
      const left = rest(s, i), full = s.n[i] >= CAP[i];
      return `${s.n[i]} of ${count(CAP[i], 'ring')}${full ? ', full' : ''}` + (s.h[i] ? `, ${NAME[s.h[i]]} hourglass${left === null ? '' : left ? `, ${left > 30 ? Math.ceil(left / 30) * 30 : 30} seconds or less` : ', run out'}` : '');
    },
    stuck(s, i, me) {
      if (s.phase !== 'move' || s.h[i] !== me) return null;
      if (rest(s, i) === 0) return 'This hourglass has run out, so it can’t move any more.';
      return Rules.open(s, i).length ? 'Start your other hourglasses first: each of them has to make its first move.' : 'This one can’t move: every space next to it is full or taken.';
    },
    about: (s, i, n) => `This hourglass can go to ${count(n, 'space')}.` + (rest(s, i) === null ? '' : ` If you turn it now, it gets ${s.sand / 1000 - rest(s, i)} seconds.`),
    note: (s, i) => s.phase === 'move' && s.n[i] >= CAP[i] && !s.h[i] ? 'This space is full of rings, so nobody can go there.' : '',
    hint: s => s.phase === 'extra' ? 'Your opponent missed a turn: drop an extra ring on any space that isn’t full.' : 'Point at or tap one of your hourglasses to see where it can go.',
    preview: () => ({}),
    effect(s, m) {
      const i = m[m.length - 1], fills = s.n[i] + 1 === CAP[i], left = m.length > 1 ? rest(s, m[0]) : null;
      return `Your ring ${fills ? 'fills this space' : `leaves room for ${CAP[i] - s.n[i] - 1} more here`}.` + (left === null ? '' : ` The hourglass gets ${s.sand / 1000 - left} seconds.`);
    },
    anim: (s, m) => m[0] !== Rules.TICK && s.phase === 'move' ? { fly: [{ from: m[0], to: m[1], svg: glass(s, m[0]) }] } : {},
    card: (s, c) => `${s.left[c]}<small>rings left</small>`,
    result(s) {
      const { w, b } = s.left, low = Math.min(w, b), high = Math.max(w, b);
      return w === b ? `${w} rings left each${s.winner ? ', but the last hourglass to run belongs to the winner' : ''}` : `${low} against ${high} rings left`;
    },
  };
  return view;
})();
