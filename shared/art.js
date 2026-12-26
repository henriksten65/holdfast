// Drawings used by all games: light from the upper left, flat shadows
const ART = (() => {
  const FACE = { w: '#fffaf0', b: '#24343f', r: '#ff5d47', g: '#9fb4bd' }, SIDE = { w: '#c9b993', b: '#0a141a', r: '#a92e22', g: '#66808b' };
  const MARK = {
    w: '<path d="M0 17V-17M0 17L-10-14M0 17L10-14M0 17L-18-5M0 17L18-5" stroke="#dccfb0" stroke-width="2.5" stroke-linecap="round" fill="none"/>',
    b: '<g fill="none" stroke="#4d6370" stroke-width="2.5"><circle r="17"/><circle r="10"/><circle r="3"/></g>',
    r: '<g stroke="#ffd9c4" stroke-width="5" stroke-linecap="round">' + [0, 60, 120, 180, 240, 300].map(a => `<path d="M0-8V-15" transform="rotate(${a})"/>`).join('') + '</g>',
  };
  const shade = '<ellipse cx="4" cy="7" rx="25" ry="23" fill="#7a5a2a" opacity=".45"/>';
  const layer = (c, y) => `<circle cy="${4 - y}" r="24" fill="${SIDE[c]}"/><circle cy="${1.5 - y}" r="24" fill="${FACE[c]}"/>`;
  const crown = '<g fill="#ff5d47" stroke="#fff6e0" stroke-width="2">' + [0, 72, 144, 216, 288].map(a => `<circle cy="-8" r="5.5" transform="rotate(${a})"/>`).join('') + '</g><circle r="4.5" fill="#ffd23f"/>';
  const RIM = { w: ['#fffaf0', '#c9b993', '#e3d6b6'], b: ['#24343f', '#08151c', '#5d7683'] };
  const ART = {
    FACE, MARK,
    // One piece, or a stack written bottom to top; crest adds an anemone on top
    stack(s, crest) {
      const n = s.length, step = n < 2 ? 0 : Math.min(5, 24 / (n - 1)), c = s[n - 1];
      let out = shade + [...s].map((x, k) => layer(x, k * step)).join('') + `<g transform="translate(0 ${-(n - 1) * step})">`;
      if (crest) out += crown;
      else if (n === 1) out += MARK[c];
      else out += `<text class="num" fill="${c === 'w' ? '#102a33' : '#fff'}">${n}</text>` +
        (s.includes('r') ? '<circle cx="15" cy="-13" r="7" fill="#ff5d47" stroke="#fff6e0" stroke-width="2.5"/>' : '');
      return out + '</g>';
    },
    pearl(c, r = 17) {
      const [a, b, hi] = { w: ['#fffdf6', '#d9c7b2', '#fff'], g: ['#93aab5', '#5b7480', '#dbe8ed'], b: ['#2b3c47', '#0a141a', '#8ba3af'] }[c];
      return `<ellipse cx="4" cy="6" rx="${r}" ry="${r - 1}" fill="#07303c" opacity=".35"/><circle r="${r}" fill="${b}"/><circle cx="-1.5" cy="-2" r="${r - 2.5}" fill="${a}"/>` +
        `<ellipse cx="${-r * .38}" cy="${-r * .45}" rx="${r * .27}" ry="${r * .17}" transform="rotate(-35 ${-r * .38} ${-r * .45})" fill="${hi}"/>`;
    },
    // A whirlpool ring seen from above
    ring(c) {
      const [a, b, l] = RIM[c];
      return `<circle cx="2" cy="4" r="16" fill="none" stroke="#04303d" stroke-width="8" opacity=".35"/><circle cy="1.5" r="16" fill="none" stroke="${b}" stroke-width="8"/><circle r="16" fill="none" stroke="${a}" stroke-width="7"/>` +
        `<g fill="none" stroke="${l}" stroke-width="2" stroke-linecap="round">${[0, 90, 180, 270].map(t => `<path d="M-15-3A16 16 0 0 1-5-14" transform="rotate(${t})"/>`).join('')}</g>`;
    },
    marker(c, r = 10) {
      return `<circle cx="1.5" cy="3" r="${r}" fill="#04303d" opacity=".35"/><circle cy="1.5" r="${r}" fill="${SIDE[c]}"/><circle r="${r}" fill="${FACE[c]}"/>` +
        `<g transform="scale(${r / 24})">${MARK[c]}</g>`;
    },
    line: ([a, b], [c, d], colour, w) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`,
    // An hourglass seen from above; left is the number of seconds in it, null if the sand isn't running
    glass(c, left, all) {
      const out = left === 0, ink = c === 'w' ? '#102a33' : '#fff', turn = 2 * Math.PI * 17;
      const body = `<circle cx="3" cy="6" r="21" fill="#7a5a2a" opacity=".45"/><circle cy="3" r="20" fill="${SIDE[c]}"/><circle r="20" fill="${FACE[c]}"/>`;
      if (left === null) return body + `<path d="M-8-11H8L-8 11H8Z" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/><path d="M-6 9.5L0 3L6 9.5Z" fill="#e0a83a"/>`;
      if (out) return `<g opacity=".7">${body}<path d="M-8-8L8 8M8-8L-8 8" stroke="#d8402c" stroke-width="4.5" stroke-linecap="round"/></g>`;
      return body + `<circle r="17" fill="none" stroke="${left <= 20 ? '#ff5d47' : '#e0a83a'}" stroke-width="4" stroke-dasharray="${(turn * left / all).toFixed(1)} 200" transform="rotate(-90)"/><text class="num" fill="${ink}" style="font-size:${left > 99 ? 15 : 17}px">${left}</text>`;
    },
    // Straight-edged slab with rounded corners through the given points, lying in shallow water
    slab(points, width) {
      const p = points.map(a => a.join()).join(' ');
      const rock = (colour, w, dy) => `<polygon points="${p}" transform="translate(0 ${dy})" fill="${colour}" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round"/>`;
      return rock('#5fc3c0', width + 40, 5) + rock('#a9e4d8', width + 24, 5) + rock('#a87b3d', width, 9) + rock('#f2dcae', width, 0);
    },
    lock: '<g class="lock" transform="translate(17 17)"><circle r="13" fill="#102a33" stroke="#fff6e0" stroke-width="2"/><path d="M-3.5-1V-4a3.5 3.5 0 0 1 7 0V-1" fill="none" stroke="#fff6e0" stroke-width="2.2"/><rect x="-6" y="-1.5" width="12" height="8" rx="1.5" fill="#fff6e0"/></g>',
    icon(id) {
      const wrap = x => `<svg viewBox="-32 -32 64 64" aria-hidden="true"><circle r="31" fill="#07475a"/>${x}</svg>`;
      return wrap({
        surj: `<path d="M-26 8H26" stroke="#5fc3c0" stroke-width="7" stroke-linecap="round"/><g transform="translate(-9 0) scale(.62)">${ART.stack('w')}</g><g transform="translate(14 0) scale(.62)">${ART.stack('ww', true)}</g>`,
        sholl: `<g fill="#f2dcae" stroke="#5fc3c0" stroke-width="3"><circle cx="-12" cy="-9" r="11"/><circle cx="12" cy="-9" r="11"/><circle cy="12" r="11"/></g><g transform="translate(-12 -9) scale(.5)">${ART.pearl('w')}</g><g transform="translate(12 -9) scale(.5)">${ART.pearl('b')}</g><g transform="translate(0 12) scale(.5)">${ART.pearl('g')}</g>`,
        dryft: `<g transform="translate(0 5) scale(.85)">${ART.stack('rbw')}</g>`,
        tyd: `<g fill="none" stroke="#d8402c" stroke-width="5"><path d="M-22-9A24 24 0 0 1 22-9M22 9A24 24 0 0 1-22 9"/></g><g transform="scale(.85)">${ART.glass('w', null)}</g>`,
        whyrl: `<g transform="scale(1.15)">${ART.ring('w')}</g>${ART.marker('b', 8)}`,
      }[id]);
    },
  };
  return ART;
})();
