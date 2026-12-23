// The posters in Explore. Each topic has its own picture in its own style, all drawn here as vector art.
// What makes them one family: the same 3:4 shape, a calm space at the top for the title, and one coral thing in every picture.
const W = 300,
  H = 400,
  CORAL = '#f0483e';
const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f = v => +v.toFixed(1),
  span = n => [...Array(n).keys()],
  rect = (x, y, w, h, fill, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${more}/>`,
  circ = (x, y, r, fill, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${more}/>`,
  path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`,
  grad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const page = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}"><defs>${defs}</defs>${body}</svg>`;
// a smooth line through points
const smooth = p => p.reduce((s, q, i) => (i ? `${s}Q${f(p[i - 1][0])} ${f(p[i - 1][1])} ${f((p[i - 1][0] + q[0]) / 2)} ${f((p[i - 1][1] + q[1]) / 2)}` : `M${f(q[0])} ${f(q[1])}`), '') + `L${f(p.at(-1)[0])} ${f(p.at(-1)[1])}`;

const ART = {
  // ---- 1980s neon: the skyline is the real income of each state, lowest to highest
  money({ incomes }) {
    const r = rng(4),
      y0 = 268,
      v = (incomes?.length ? incomes : span(30).map(i => 1 + i / 8)).slice().sort((a, b) => a - b),
      mx = v.at(-1),
      bw = W / v.length;
    // tallest in the middle, falling away to both sides, with a little unevenness
    const city = v.reverse().reduce((a, x, i) => (i % 2 ? [...a, x] : [x, ...a]), []);
    for (let i = 1; i < city.length - 1; i += 3) [city[i], city[i + 1]] = [city[i + 1], city[i]];
    const bars = city.map((x, i) => {
      const h = 16 + (x / mx) * 120,
        X = i * bw;
      return (
        rect(X + 0.6, y0 - h, bw - 1.2, h, 'url(#b)', 'stroke="#3df2ff" stroke-width=".7"') +
        span(Math.floor(h / 9)).map(k => (r() < 0.55 ? rect(X + 2.4, y0 - h + 5 + k * 9, bw - 4.8, 2.6, r() < 0.5 ? '#ff5fd2' : '#ffe27a', 'opacity=".9"') : '')).join('')
      );
    });
    const cuts = span(7).map(i => rect(50, 196 + i * 11.5, 200, 2 + i * 1.15, '#7a1f80'));
    return page(
      grad('s', [[0, '#160a3a'], [0.45, '#4a1570'], [0.68, '#c22c86'], [1, '#ff7a6b']]) + grad('o', [[0, '#ffe07a'], [0.45, '#ff8a4c'], [1, CORAL]]) + grad('b', [[0, '#2a1166'], [1, '#0d0526']]) + '<clipPath id="c"><circle cx="150" cy="196" r="82"/></clipPath><filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="gg" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>',
      rect(0, 0, W, H, 'url(#s)') +
        span(46).map(() => circ(r() * W, r() * 150, 0.5 + r() * 0.8, '#fff', `opacity="${f(0.4 + r() * 0.6)}"`)).join('') +
        circ(150, 196, 92, '#ff6a5e', 'filter="url(#gg)" opacity=".7"') +
        circ(150, 196, 82, 'url(#o)') +
        `<g clip-path="url(#c)">${cuts.join('')}</g>` +
        `<g filter="url(#g)" opacity=".75">${bars.join('')}</g>${bars.join('')}` +
        rect(0, y0, W, H - y0, '#0d0526') +
        `<g stroke="#ff4fd0" stroke-width="1.1" fill="none">${span(25).map(i => `<path d="M150 ${y0 - 26}L${-450 + i * 50} ${H + 10}" clip-path="url(#fl)"/>`).join('')}${span(11).map(i => `<path d="M0 ${f(y0 + Math.pow(i / 10, 2.1) * 132)}H300"/>`).join('')}</g>` +
        rect(0, y0 - 1, W, 2.4, '#ffd1f4') +
        rect(0, y0, W, 60, 'url(#s2)'),
    ).replace('</defs>', `<clipPath id="fl"><rect x="0" y="${y0}" width="300" height="140"/></clipPath>${grad('s2', [[0, '#ff4fd0', 0.35], [1, '#ff4fd0', 0]])}</defs>`);
  },

  // ---- cartoon: a happy crowd with thick outlines
  people() {
    const r = rng(12),
      INK = '#1f1a33',
      SK = ['#f3c59d', '#dba06d', '#bd7f4c', '#94602f', '#e7b488', '#a9713f'],
      HR = ['#1f1a33', '#3b2523', '#5a3522', '#1f1a33', '#c9c4bd'],
      SH = ['#2f9e8f', '#3c6fd1', '#ef8fb1', '#ffffff', '#7fb84a', '#8d5bc1', '#f3f0e6'];
    let n = 0;
    const one = (x, y, s, coral) => {
      const i = n++,
        sk = SK[(i * 5 + 1) % SK.length],
        hr = HR[(i * 3) % HR.length],
        st = i % 9,
        o = `stroke="${INK}" stroke-width="${3.4 / s}" stroke-linejoin="round" stroke-linecap="round"`,
        cloth = coral ? CORAL : SH[(i * 3 + 2) % SH.length];
      let back = '',
        front = '';
      if (st === 0) front = path('M-27 -8C-30 -36 28 -38 27 -8C20 -20 -8 -18 -27 -8Z', hr, o); // short
      if (st === 1) (back = path('M-29 0C-34 -44 34 -44 29 0C36 26 30 40 22 42H-22C-30 40 -36 26 -29 0Z', hr, o)), (front = path('M-26 -8C-20 -34 18 -36 26 -8C10 -12 4 -20 0 -26C-4 -18 -14 -10 -26 -8Z', hr, o)); // long
      if (st === 2) (back = circ(0, -36, 11, hr, o)), (front = path('M-27 -6C-28 -36 28 -36 27 -6C14 -22 -14 -22 -27 -6Z', hr, o)); // bun
      if (st === 3) front = path('M-30 -8C-34 -46 34 -46 30 -8C16 -20 4 -24 0 -30C-4 -24 -16 -20 -30 -8Z', ['#ffb52e', '#3c6fd1', '#2f9e8f'][i % 3], o) + path('M-22 -20C-8 -30 8 -34 20 -36M-26 -13C-10 -22 4 -28 12 -38', 'none', o); // turban
      if (st === 4) front = span(7).map(k => circ(-24 + k * 8, -20 - Math.sin((k / 6) * 3.14) * 12, 9, hr, o)).join('') + path('M-25 -14C-10 -24 10 -24 25 -14L20 -24H-20Z', hr); // curls
      if (st === 5) (back = path('M-33 6C-38 -46 38 -46 33 6C38 30 26 44 0 46C-26 44 -38 30 -33 6Z', ['#8d5bc1', '#ef8fb1', '#2f9e8f'][i % 3], o)), (front = path('M-27 -2C-28 -34 28 -34 27 -2C18 -20 -18 -20 -27 -2Z', ['#8d5bc1', '#ef8fb1', '#2f9e8f'][i % 3], o)); // headscarf
      if (st === 6) front = path('M-28 -12C-28 -40 28 -40 28 -12Z', '#3c6fd1', o) + path('M-30 -12H40C38 -6 34 -6 28 -6H-28Z', '#2b55a8', o); // cap
      if (st === 7) front = path('M-27 -10C-26 -36 -4 -40 8 -36C22 -34 30 -20 27 -8C18 -14 6 -18 2 -26C-6 -14 -16 -12 -27 -10Z', hr, o); // side parting
      if (st === 8) front = path('M-27 -4C-26 -14 -24 -18 -22 -20M27 -4C26 -14 24 -18 22 -20', 'none', o); // bald
      const eyes = i % 5 === 2 ? path('M-14 0Q-9 -5 -4 0M4 0Q9 -5 14 0', 'none', o) : circ(-9, 0, 2.7, INK) + circ(9, 0, 2.7, INK),
        specs = i % 6 === 4 ? `<g fill="none" ${o}><circle cx="-10" cy="0" r="8"/><circle cx="10" cy="0" r="8"/><path d="M-2 0H2"/></g>` : '',
        beard = st === 3 || i % 7 === 6 ? path('M-24 6C-22 34 22 34 24 6C14 12 8 10 0 10C-8 10 -14 12 -24 6Z', st === 3 ? HR[i % 4] : hr, o) : '',
        mouth = beard ? path('M-7 14Q0 20 7 14', '#fff', o) : i % 3 ? path('M-9 11Q0 20 9 11', 'none', o) : path('M-9 10H9Q7 20 0 20Q-7 20 -9 10Z', '#fff', o),
        bindi = st === 2 ? circ(0, -11, 2.2, '#b3263a') : '',
        cheeks = circ(-17, 9, 4, '#e0605a', 'opacity=".35"') + circ(17, 9, 4, '#e0605a', 'opacity=".35"');
      return `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">${back}${path('M-46 96C-48 48 -34 38 -12 34H12C34 38 48 48 46 96Z', cloth, o)}${path('M-9 20V36Q0 44 9 36V20Z', sk, o)}${path('M-27 -4C-28 -34 28 -34 27 -4C28 18 14 28 0 28C-14 28 -28 18 -27 -4Z', sk, o)}${cheeks}${eyes}${beard}${mouth}${specs}${front}${bindi}</g>`;
    };
    const rows = [[4, 152, 0.82, 38], [5, 206, 0.92, 0], [4, 270, 1.06, 40], [4, 346, 1.22, 2]];
    return page(
      '<pattern id="d" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.8" fill="#ffd96b"/></pattern>',
      rect(0, 0, W, H, '#ffc531') +
        rect(0, 0, W, H, 'url(#d)') +
        rows.map(([c, y, s, dx], j) => span(c).map(i => one(dx + (i * W) / (c - (dx ? 0.35 : 1)) + (r() - 0.5) * 8, y + (r() - 0.5) * 12, s, j === 2 && i === 1)).join('')).join(''),
    );
  },

  // ---- painted: a hillside of houses at night, some with the light on
  homes() {
    const r = rng(9),
      C = ['#e9c39b', '#d8876a', '#8fb3a8', '#f0dcb8', '#c5788a', '#7d9cc0', '#e6b35c', '#b9c08a'];
    let out = '';
    span(6).forEach(j => {
      const y = 208 + j * 40;
      let x = -20 - r() * 24;
      while (x < W) {
        const w = 40 + r() * 26,
          h = 50 + r() * 34 + (j ? 0 : 12),
          c = C[Math.floor(r() * C.length)],
          roof = r();
        out += `<g>${rect(x, y - h, w, h + 60, c)}${rect(x, y - h, w * 0.24, h + 60, '#1b2c48', 'opacity=".18"')}`;
        if (roof < 0.45) out += path(`M${f(x - 5)} ${f(y - h)}L${f(x + w / 2)} ${f(y - h - 20)}L${f(x + w + 5)} ${f(y - h)}Z`, ['#a34a3c', '#5b3f58', '#3f5a6d'][Math.floor(r() * 3)]);
        else out += rect(x - 3, y - h - 6, w + 6, 7, '#40506b') + (roof > 0.8 ? rect(x + w * 0.55, y - h - 22, 15, 16, '#22304a') : roof > 0.65 ? path(`M${f(x + 6)} ${f(y - h - 6)}V${f(y - h - 26)}M${f(x + 1)} ${f(y - h - 22)}H${f(x + 13)}`, 'none', 'stroke="#22304a" stroke-width="1.8"') : '');
        const cols = w > 52 ? 3 : 2;
        span(2).forEach(a => span(cols).forEach(b => {
          const on = r() < 0.62,
            wx = x + 7 + b * ((w - 8) / cols),
            wy = y - h + 11 + a * 22;
          out += rect(wx, wy, 9, 13, on ? '#ffd873' : '#2c3d5c') + (on ? circ(wx + 4.5, wy + 6, 11, '#ffd873', 'opacity=".16"') : '') + path(`M${f(wx + 4.5)} ${f(wy)}v13M${f(wx)} ${f(wy + 6)}h9`, 'none', `stroke="${on ? '#b8752a' : '#1b2943'}" stroke-width="1"`);
        }));
        out += '</g>';
        x += w - 2;
      }
    });
    // the one coral door
    out += rect(134, 334, 34, 66, '#f6e6c8') + rect(140, 344, 22, 56, CORAL) + circ(157, 374, 1.8, '#ffe9a8') + path('M140 344Q151 330 162 344Z', '#ffe08a');
    return page(
      grad('n', [[0, '#14264a'], [0.45, '#24507a'], [1, '#4d8a96']]) + '<filter id="p" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter><filter id="t"><feTurbulence type="fractalNoise" baseFrequency=".9 .25" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 -.2"/></filter>',
      rect(0, 0, W, H, 'url(#n)') +
        `<g filter="url(#p)">${span(5).map(i => path(`M-10 ${30 + i * 24}C80 ${10 + i * 26} 180 ${60 + i * 20} 320 ${20 + i * 26}`, 'none', `stroke="#6aa0b8" stroke-width="7" opacity=".12"`)).join('')}${span(26).map(() => circ(r() * W, r() * 130, 0.8 + r(), '#fff6d8')).join('')}${circ(238, 108, 21, '#fff0c4')}${circ(229, 102, 19, '#1b3a63')}${out}</g>` +
        rect(0, 0, W, H, '#fff', 'filter="url(#t)" opacity=".16"'),
    );
  },

  // ---- Art Deco travel poster: a train on a viaduct, sun rays, flat hills
  travel() {
    const sx = 212,
      sy = 176;
    const rays = span(26).map(i => {
      const a = (i / 26) * 6.2832;
      return path(`M${sx} ${sy}L${f(sx + Math.cos(a) * 460)} ${f(sy + Math.sin(a) * 460)}L${f(sx + Math.cos(a + 0.12) * 460)} ${f(sy + Math.sin(a + 0.12) * 460)}Z`, '#f6c77a', 'opacity=".62"');
    });
    const arches = span(6).map(i => path(`M${-24 + i * 62} 400V306a22 22 0 0 1 44 0V400Z`, '#1d5a63'));
    const car = (x, w, first) =>
      `<g>${path(first ? `M${x} 236H${x + w - 26}Q${x + w} 238 ${x + w + 4} 262H${x}Z` : `M${x} 236h${w}v26h${-w}z`, CORAL)}${rect(x, 254, w + (first ? 2 : 0), 3, '#fff3d8')}${span(first ? 3 : 5).map(k => rect(x + 7 + k * 13, 241, 8.5, 8, '#fff3d8', 'rx="1.500"')).join('')}${first ? path(`M${x + w - 22} 241h8q8 1 11 9h-19z`, '#fff3d8') : ''}${[10, w - 12].map(k => circ(x + k, 265, 3.6, '#10343c')).join('')}</g>`;
    return page(
      '',
      rect(0, 0, W, H, '#fbe6b8') +
        rays.join('') +
        circ(sx, sy, 40, '#fff6dc') +
        path('M0 236L46 168L84 210L128 132L176 206L214 172L262 226L300 190V400H0Z', '#7fb3a3') +
        path('M128 132L146 160L134 156L126 168L116 152Z M46 168L58 182L47 180L38 184Z', '#fff6dc') +
        path('M0 268L60 208L118 254L186 196L250 250L300 222V400H0Z', '#2f8580') +
        rect(0, 264, W, 14, '#f4d9a0') +
        rect(0, 276, W, 124, '#e9b765') +
        rect(0, 264, W, 3, '#fff3d8') +
        arches.join('') +
        path('M0 372Q80 344 160 366T300 352V400H0Z', '#17474f') +
        span(9).map(i => path(`M${-20 + i * 42} 400Q${20 + i * 34} 376 ${40 + i * 34} 362`, 'none', 'stroke="#2f8580" stroke-width="3"')).join('') +
        car(-22, 70) + car(52, 70) + car(126, 92, true) +
        // a small aeroplane
        `<g transform="translate(66 118) rotate(-14) scale(.9)">${path('M-30 0Q-26 -5 14 -5Q30 -4 36 1Q28 6 12 5L-24 5Z', '#17474f')}${path('M-4 1L-18 24H-10L14 2Z M-26 -2L-34 -14H-28L-16 -3Z', '#17474f')}</g>` +
        `<rect x="7" y="7" width="286" height="386" fill="none" stroke="#17474f" stroke-width="2.4"/>`,
    );
  },

  // ---- watercolour: ridge behind ridge in the morning mist
  land() {
    const r = rng(31),
      R = [
        ['#b9c7dd', 176, 46, 0.55],
        ['#94a9cc', 206, 44, 0.6],
        ['#8b8fbd', 238, 36, 0.62],
        ['#6b7fa8', 270, 32, 0.66],
        ['#5b8a86', 306, 24, 0.72],
        ['#7ba063', 344, 16, 0.78],
      ];
    const ridge = (y, a, n) => {
      const p = [[-20, y]];
      for (let i = 0; i <= n; i++) p.push([-10 + (i * 320) / n, y - a * (0.15 + Math.abs(Math.sin(i * 1.9 + y)) * 0.9) + r() * a * 0.35]);
      return p;
    };
    return page(
      R.map((q, i) => grad('r' + i, [[0, q[0], q[3] + 0.25], [0.35, q[0], q[3]], [1, q[0], 0.06]])).join('') + grad('sk', [[0, '#fdf3e4'], [0.32, '#fbdcc8'], [0.55, '#f7ece0'], [1, '#f3f0e4']]) + '<filter id="w" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="17"/></filter><filter id="bl" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".013 .02" numOctaves="4" seed="21"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 2.1 -.86"/></filter><filter id="gr"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .25 0 0 0 0 .2 0 0 0 .5 -.16"/></filter>',
      rect(0, 0, W, H, 'url(#sk)') +
        `<g filter="url(#w)">${circ(206, 126, 25, CORAL, 'opacity=".9"')}${circ(206, 126, 31, CORAL, 'opacity=".18"')}</g>` +
        R.map((q, i) => `<g filter="url(#w)" style="mix-blend-mode:multiply">${path(smooth(ridge(q[1], q[2], 13 - i)) + `L320 420L-20 420Z`, `url(#r${i})`)}</g>`).join('') +
        rect(0, 0, W, H, '#fff', 'filter="url(#bl)" opacity=".5"') +
        `<g stroke="#3f5a4a" stroke-width="1.300" opacity=".75" filter="url(#w)">${span(16).map(i => { const x = 12 + i * 18 + r() * 8, h = 12 + r() * 12, y = 374 + r() * 14; return path(`M${f(x)} ${f(y)}v${f(-h)}M${f(x - 4)} ${f(y - h * 0.3)}l4 -4l4 4M${f(x - 3)} ${f(y - h * 0.6)}l3 -4l3 4`, 'none'); }).join('')}</g>` +
        rect(0, 0, W, H, '#fff', 'filter="url(#gr)" opacity=".22"'),
    );
  },

  // ---- folk line painting: fish turning around a lotus, every shape filled with fine lines
  water() {
    const INK = '#1c1a2b',
      C = ['#1f4ea1', '#12918f', '#e09b16', '#5a8f3a', '#8a3b86'];
    const fish = (x, y, a, s, c, c2) => {
      const o = `stroke="${INK}" stroke-width="${1.9 / s}" stroke-linejoin="round"`;
      const id = 'k' + Math.round(x) + Math.round(y);
      return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><clipPath id="${id}"><path d="M-46 0C-30 -30 22 -30 48 0C22 30 -30 30 -46 0Z"/></clipPath>${path('M-42 0L-74 -24Q-64 0 -74 24Z', c2, o)}${span(5).map(k => path(`M-46 0L${-71 + Math.abs(k - 2) * 1} ${-16 + k * 8}`, 'none', `stroke="${INK}" stroke-width="1"`)).join('')}${path('M-10 -22Q4 -44 24 -36Q18 -26 22 -16Z M-10 22Q4 40 20 34Q14 26 18 17Z', c2, o)}${path('M-46 0C-30 -30 22 -30 48 0C22 30 -30 30 -46 0Z', c, o)}<g clip-path="url(#${id})">${span(9).map(q => span(9).map(k => `<path d="M${-46 + q * 8} ${-32 + k * 8 + (q % 2) * 4}q8 4 0 8" fill="none" stroke="#fff6df" stroke-width="1.400"/>`).join('')).join('')}${path('M20 -34Q10 0 20 34H60V-34Z', c2)}${path('M20 -34Q10 0 20 34M25 -34Q15 0 25 34', 'none', `stroke="${INK}" stroke-width="1.500"`)}</g>${path('M-46 0C-30 -30 22 -30 48 0C22 30 -30 30 -46 0Z', 'none', o)}${circ(33, -6, 6.500, '#fff6df', o)}${circ(34, -6, 2.800, INK)}${path('M40 8Q44 6 46 2', 'none', o)}</g>`;
    };
    const cx = 150,
      cy = 238,
      petal = (n, R, w, c, off) => span(n).map(i => `<path transform="translate(${cx} ${cy}) rotate(${(i * 360) / n + off})" d="M0 ${-R * 0.28}C${-w} ${-R * 0.6} ${-w * 0.5} ${-R * 0.9} 0 ${-R}C${w * 0.5} ${-R * 0.9} ${w} ${-R * 0.6} 0 ${-R * 0.28}Z" fill="${c}" stroke="${INK}" stroke-width="1.600"/>`).join('');
    const tri = (n, len, fn) => span(n).map(i => fn(i, len / n)).join('');
    return page(
      '',
      rect(0, 0, W, H, '#fbf0d6') +
        rect(8, 8, 284, 384, 'none', `stroke="${INK}" stroke-width="2"`) +
        tri(20, 284, (i, w) => path(`M${f(8 + i * w)} 392l${f(w / 2)} -11l${f(w / 2)} 11Z`, C[i % 3], `stroke="${INK}" stroke-width="1"`)) +
        tri(26, 384, (i, w) => path(`M8 ${f(8 + i * w)}l11 ${f(w / 2)}l-11 ${f(w / 2)}Z`, C[i % 3], `stroke="${INK}" stroke-width="1"`) + path(`M292 ${f(8 + i * w)}l-11 ${f(w / 2)}l11 ${f(w / 2)}Z`, C[(i + 1) % 3], `stroke="${INK}" stroke-width="1"`)) +
        rect(21, 21, 258, 358, 'none', `stroke="${INK}" stroke-width="1.200"`) +
        `<g fill="none" stroke="#1f4ea1" stroke-width="1.200" opacity=".5">${span(15).map(i => `<path d="M24 ${106 + i * 18.5}q10 -7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t12 0"/>`).join('')}</g>` +
        circ(cx, cy, 46, '#fbf0d6') + petal(12, 44, 13, '#f3b7c4', 0) + petal(8, 31, 12, '#e9839b', 22) + circ(cx, cy, 9, '#e09b16', `stroke="${INK}" stroke-width="1.600"`) + span(6).map(i => circ(cx + Math.cos(i) * 4.500, cy + Math.sin(i) * 4.500, 1, INK)).join('') +
        fish(150, 142, 8, 0.92, C[0], C[2]) + fish(232, 212, 82, 0.86, C[1], C[4]) + fish(204, 326, 166, 0.92, C[2], C[0]) + fish(92, 322, 214, 0.86, CORAL, C[2]) + fish(68, 214, 286, 0.86, C[3], C[1]),
    );
  },

  // ---- linocut: a lighthouse over carved waves, two inks and one coral
  coast() {
    const r = rng(17),
      N = '#123047',
      P = '#f4ead6';
    const wave = (y, s, c) =>
      span(Math.ceil(W / s) + 2).map(i => {
        const x = (i - 1) * s + ((y / s) % 2 > 1 ? s / 2 : 0);
        return `${circ(x, y, s * 0.62, c, `stroke="${N}" stroke-width="2.200"`)}${[0.44, 0.27, 0.11].map(q => circ(x, y, s * q, 'none', `stroke="${N}" stroke-width="1.900"`)).join('')}`;
      }).join('');
    return page(
      '<filter id="l" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.600"/></filter>',
      rect(0, 0, W, H, P) +
        `<g filter="url(#l)">` +
        // carved sky
        span(24).map(i => { const y = 96 + i * 7.500; return span(4).map(() => { const x = r() * 290, w = 14 + r() * 50; return path(`M${f(x)} ${f(y)}h${f(w)}`, 'none', 'stroke="#8fb7bf" stroke-width="2.200" stroke-linecap="round"'); }).join(''); }).join('') +
        path('M88 128L-20 88V152Z M112 128L320 74V160Z', '#f7d58c', 'opacity=".95"') +
        // lighthouse
        path('M78 292L86 142H114L122 292Z', '#fffaf0', `stroke="${N}" stroke-width="3"`) +
        path('M84.500 172L83 200H117L115.500 172Z M81.500 228L80 256H120L118.500 228Z', CORAL, `stroke="${N}" stroke-width="2.400"`) +
        rect(82, 118, 36, 22, '#ffe08a', `stroke="${N}" stroke-width="3"`) + path('M100 118V140M91 118V140M109 118V140', 'none', `stroke="${N}" stroke-width="1.800"`) +
        path('M78 118Q100 92 122 118Z', N) + rect(76, 140, 48, 6, N) + rect(94, 268, 12, 24, N) +
        // rock
        path('M22 330C30 292 60 286 80 290C104 284 140 288 158 306C178 312 190 326 196 344H10Z', N) +
        span(16).map(() => { const x = 34 + r() * 130, y = 302 + r() * 24; return path(`M${f(x)} ${f(y)}l${f(8 + r() * 10)} ${f(3 + r() * 4)}`, 'none', `stroke="${P}" stroke-width="1.700" stroke-linecap="round"`); }).join('') +
        [[214, 178, 1], [244, 200, 0.8], [196, 212, 0.65]].map(([x, y, s]) => path(`M${x} ${y}q${10 * s} ${-12 * s} ${18 * s} 0q${8 * s} ${-12 * s} ${18 * s} 0`, 'none', `stroke="${N}" stroke-width="2.800" stroke-linecap="round"`)).join('') +
        wave(338, 38, '#5fa3ad') + wave(357, 38, P) + wave(376, 38, '#2d7488') + wave(395, 38, P) + wave(414, 38, '#5fa3ad') +
        '</g>',
    );
  },

  // ---- airmail: stamps for India and its nine neighbours
  neighbours({ india }) {
    const perf = (w, h, n = 7) => {
      // a stamp with a scalloped edge
      const s = [];
      const edge = (x0, y0, x1, y1, k) => span(k).forEach(i => s.push(circ(x0 + ((x1 - x0) * (i + 0.5)) / k, y0 + ((y1 - y0) * (i + 0.5)) / k, Math.hypot(x1 - x0, y1 - y0) / k / 3.4, 'BG')));
      edge(0, 0, w, 0, n); edge(0, h, w, h, n);
      const m = Math.round((n * h) / w);
      edge(0, 0, 0, h, m); edge(w, 0, w, h, m);
      return s.join('');
    };
    const stamp = (x, y, w, h, a, c, art, bg = '#e4d6bd') => `<g transform="translate(${x} ${y}) rotate(${a})">${rect(2.500, 3.500, w, h, '#6b5a3c', 'opacity=".25"')}${rect(0, 0, w, h, '#fffdf6')}${perf(w, h).replaceAll('BG', bg)}${rect(5, 5, w - 10, h - 10, c)}${art}</g>`;
    const mt = (w, h) => path(`M6 ${h - 6}L${w * 0.4} ${h * 0.3}L${w * 0.56} ${h * 0.56}L${w * 0.68} ${h * 0.42}L${w - 6} ${h - 6}Z`, '#fff') + path(`M${w * 0.4} ${h * 0.3}l${w * 0.09} ${h * 0.16}l-${w * 0.09} -${h * 0.03}l-${w * 0.09} ${h * 0.05}Z`, '#a9c3e6'),
      boat = (w, h) => path(`M${w * 0.24} ${h * 0.62}H${w * 0.78}L${w * 0.68} ${h * 0.76}H${w * 0.34}Z M${w * 0.5} ${h * 0.24}V${h * 0.58}H${w * 0.74}Z`, '#fff') + path(`M7 ${h * 0.84}q6 -5 12 0t12 0t12 0`, 'none', 'stroke="#fff" stroke-width="1.800"'),
      palm = (w, h) => path(`M${w * 0.5} ${h * 0.82}Q${w * 0.46} ${h * 0.55} ${w * 0.54} ${h * 0.36}`, 'none', 'stroke="#fff" stroke-width="3"') + span(5).map(i => `<path transform="translate(${w * 0.54} ${h * 0.36}) rotate(${-170 + i * 40})" d="M0 0Q10 -7 20 2Q9 -1 0 0Z" fill="#fff"/>`).join(''),
      leaf = (w, h) => path(`M${w * 0.5} ${h * 0.18}Q${w * 0.86} ${h * 0.5} ${w * 0.5} ${h * 0.84}Q${w * 0.14} ${h * 0.5} ${w * 0.5} ${h * 0.18}Z`, '#fff') + path(`M${w * 0.5} ${h * 0.24}V${h * 0.9}`, 'none', 'stroke="#2f7d5b" stroke-width="1.500"'),
      star = (w, h) => span(8).map(i => `<path transform="translate(${w / 2} ${h / 2}) rotate(${i * 45})" d="M0 -4L4 -15L0 -22L-4 -15Z" fill="#fff"/>`).join('') + circ(w / 2, h / 2, 4, '#fff'),
      river = (w, h) => span(4).map(i => path(`M8 ${h * (0.26 + i * 0.16)}q${(w - 16) / 4} -9 ${(w - 16) / 2} 0t${(w - 16) / 2} 0`, 'none', 'stroke="#fff" stroke-width="3"')).join('');
    const arc = span(26).map(i => path(`M${-14 + i * 24} -6l12 0l-14 14l-12 0Z`, i % 2 ? '#2a4d8f' : '#b8433b'));
    return page(
      '',
      rect(0, 0, W, H, '#e4d6bd') +
        span(9).map(i => path(`M0 ${40 + i * 44}H300`, 'none', 'stroke="#d8c7a6" stroke-width="1"')).join('') +
        `<g transform="translate(0 ${H - 4})">${arc.join('')}</g>` +
        stamp(14, 112, 58, 70, -8, '#3c78c3', mt(58, 70)) + stamp(226, 106, 58, 70, 7, '#2f9a7f', leaf(58, 70)) + stamp(8, 204, 58, 70, 5, '#8a5bb0', star(58, 70)) + stamp(236, 194, 58, 70, -6, '#d79a21', river(58, 70)) + stamp(16, 296, 58, 70, -5, '#1f8d9c', boat(58, 70)) + stamp(230, 286, 58, 70, 8, '#c76a94', palm(58, 70)) + stamp(152, 316, 58, 70, -3, '#4d8a3f', leaf(58, 70)) + stamp(88, 322, 58, 70, 4, '#d0693c', mt(58, 70)) + stamp(120, 110, 58, 70, -3, '#34588f', star(58, 70)) +
        stamp(76, 156, 148, 176, -2, '#15506b', `<g transform="translate(15 22)">${path(india(118, 128), '#fff8e6', 'stroke="#fff8e6" stroke-width="1.2"')}</g>`) +
        // the postmark
        `<g transform="translate(196 304) rotate(-16)" fill="none" stroke="${CORAL}" stroke-width="2.600" opacity=".92"><circle r="33"/><circle r="23" stroke-width="1.600"/><path d="M-14 -5H14M-14 5H14" stroke-width="2"/>${span(4).map(i => `<path d="M34 ${-15 + i * 10}q8 -6 16 0t16 0t16 0"/>`).join('')}</g>`,
    );
  },

  // ---- 1970s screen print: palms, a lagoon and one coral sail
  islands() {
    const palm = (x, y, h, lean, s) => {
      const tx = x + lean,
        ty = y - h;
      return path(`M${x - 4 * s} ${y}Q${x + lean * 0.2} ${y - h * 0.55} ${tx - 1.6} ${ty}L${tx + 1.6} ${ty}Q${x + lean * 0.2 + 7 * s} ${y - h * 0.5} ${x + 5 * s} ${y}Z`, '#3a2348') + [-172, -140, -105, -70, -36, -6, 22].map((a, i) => `<path transform="translate(${tx} ${ty}) rotate(${a}) scale(${s})" d="M0 0Q24 -18 56 ${i % 2 ? 6 : 2}Q46 6 40 3Q34 10 28 3Q22 9 17 2Q8 6 0 0Z" fill="${i % 2 ? '#2b1a3a' : '#3a2348'}"/>`).join('') + circ(tx - 3, ty + 4, 3.4 * s, '#7a3f35') + circ(tx + 4, ty + 5, 3.4 * s, '#7a3f35');
    };
    return page(
      '',
      rect(0, 0, W, H, '#ffe3b0') +
        [[150, '#ffd294'], [122, '#ffbf7d'], [94, '#ffab74'], [66, '#fff0c9']].map(([r, c]) => circ(150, 214, r, c)).join('') +
        rect(0, 214, W, 186, '#1fa3a3') +
        [[222, '#fff0c9', 104], [232, '#ffd294', 88], [243, '#fff0c9', 70], [255, '#ffbf7d', 52], [268, '#fff0c9', 36]].map(([y, c, w]) => rect(150 - w / 2, y, w, 4.500, c, 'rx="2.200"')).join('') +
        path('M0 232Q60 224 96 238T190 236T300 230V400H0Z', '#148a93', 'opacity=".8"') +
        path('M0 288Q70 270 150 286T300 276V400H0Z', '#0f6f80') +
        // the boat
        `<g transform="translate(222 236)">${path('M-24 14H24L15 26H-14Z', '#3a2348')}${path('M-1 -44V10H-22Z', '#fff0c9')}${path('M2 -50V10H27Q24 -24 2 -50Z', CORAL)}${rect(-1, -52, 2.6, 66, '#3a2348')}</g>` +
        path('M196 268H252M206 276H240', 'none', 'stroke="#fff0c9" stroke-width="2.600" stroke-linecap="round" opacity=".7"') +
        path('M-20 400C10 330 70 312 122 320C176 328 212 362 236 400Z', '#f6cf8e') +
        path('M-20 400C20 352 70 338 116 344C160 350 186 376 200 400Z', '#e8a766') +
        palm(64, 344, 150, 30, 1.12) + palm(96, 340, 104, 38, 0.86) + palm(40, 352, 112, -22, 0.9) +
        [[250, 132], [268, 142], [238, 146]].map(([x, y]) => path(`M${x} ${y}q5 -6 9 0q4 -6 9 0`, 'none', 'stroke="#3a2348" stroke-width="2" stroke-linecap="round"')).join('') +
        span(5).map(i => path(`M${200 + i * 16} ${330 + (i % 2) * 14}h${26 - i * 3}`, 'none', 'stroke="#5fd0c4" stroke-width="2.600" stroke-linecap="round"')).join(''),
    );
  },

  // ---- blueprint: India as a drawing from an engineer's desk
  relief({ india }) {
    const d = india(210, 230),
      L = 9,
      iso = dy => `translate(150 ${262 - dy}) matrix(1 .1 -.3 .66 0 0) translate(-105 -115)`;
    return page(
      `<path id="in" d="${d}"/>` + '<pattern id="g1" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#fff" stroke-width=".4" opacity=".28"/></pattern><pattern id="g2" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#fff" stroke-width=".8" opacity=".34"/></pattern>',
      rect(0, 0, W, H, '#17479e') + rect(0, 0, W, H, 'url(#g1)') + rect(0, 0, W, H, 'url(#g2)') +
        path('M66 180L282 200L234 352L18 332Z', 'none', 'stroke="#fff" stroke-width=".9" stroke-dasharray="4 3" opacity=".7"') +
        span(L).map(i => `<use href="#in" transform="${iso(i * 3.4)}" fill="${i === L - 1 ? '#3f78d6' : '#1d50ad'}" stroke="#fff" stroke-width="${i === L - 1 ? 1.5 : 0.7}" stroke-linejoin="round" opacity="${i === L - 1 ? 1 : 0.95}"/>`).join('') +
        `<g fill="none" stroke="#fff" stroke-width="1.100"><path d="M14 346L230 366M14 340v12M230 360v12M246 358L290 208M240 356l12 4M284 206l12 4"/></g>` +
        `<g fill="none" stroke="#fff" stroke-width="1"><circle cx="52" cy="142" r="21"/><path d="M52 114v56M24 142h56"/><path d="M52 126l5 16l-5 16l-5 -16Z" fill="#fff"/></g>` +
        span(3).map(i => path(`M212 ${126 + i * 9}h${62 - i * 16}`, 'none', 'stroke="#fff" stroke-width="2" opacity=".75"')).join('') +
        // the pin
        `<g transform="translate(150 246)">${path('M0 0C-5 -12 -13 -17 -13 -28A13 13 0 0 1 13 -28C13 -17 5 -12 0 0Z', CORAL, 'stroke="#fff" stroke-width="1.800"')}${circ(0, -28, 4.6, '#fff')}</g>`,
    );
  },

  // ---- pop art: dots, a burst and two shapes in a fight about size
  truesize({ state }) {
    const INK = '#17131f',
      dots = (id, c, s, r) => `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="${c}"/></pattern>`,
      burst = (n, a, b) => 'M' + span(n * 2).map(i => { const q = (i * Math.PI) / n, R = i % 2 ? b : a * (0.9 + 0.18 * ((i * 7) % 5) / 4); return `${f(Math.cos(q) * R)} ${f(Math.sin(q) * R)}`; }).join('L') + 'Z';
    return page(
      dots('a', '#ff9d2e', 11, 3.4) + dots('b', '#0f7fb8', 8, 2.3) + dots('c', '#b81f2d', 8, 2.1),
      rect(0, 0, W, H, '#ffdf3a') + rect(0, 116, W, H - 116, 'url(#a)') +
        path('M0 400L300 230V400Z', '#5ec8ea') + path('M0 400L300 230V400Z', 'url(#b)') + path('M0 400L300 230', 'none', `stroke="${INK}" stroke-width="5"`) +
        `<g transform="translate(150 252)">${path(burst(15, 138, 96), INK, 'transform="translate(5 7)"')}${path(burst(15, 138, 96), '#fff', `stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"`)}</g>` +
        `<g transform="translate(62 168)">${path(state('Rajasthan', 176, 166), INK, 'transform="translate(5 6)"')}${path(state('Rajasthan', 176, 166), '#5ec8ea', `stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"`)}${path(state('Rajasthan', 176, 166), 'url(#b)')}</g>` +
        `<g transform="translate(134 194) rotate(8)">${path(state('Kerala', 62, 112), INK, 'transform="translate(5 6)"')}${path(state('Kerala', 62, 112), CORAL, `stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"`)}${path(state('Kerala', 62, 112), 'url(#c)', 'opacity=".55"')}</g>` +
        `<g stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M34 346l-14 16M54 362l-8 18M266 122l14 -14M248 108l6 -18"/></g>`,
    );
  },

  // ---- Swiss grid: the same map, twelve ways
  matrix({ india }) {
    const C = [['#0f4c5c', '#9ad1d4'], ['#ffd15c', '#8a4b00'], ['#e9e4f8', '#6a4fc9'], ['#93dba0', '#00493c'], ['#f7f3ea', '#c98a1b'], ['#4d1066', '#dfa8e6'], ['#bfe0ef', '#1767b4'], ['#fdeceb', CORAL], ['#1f1f24', '#ffffff'], ['#c05a00', '#fff0bd'], ['#d8ecfb', '#0b3568'], ['#00493c', '#93dba0']],
      d = india(64, 72);
    return page(`<path id="in" d="${d}"/>`, rect(0, 0, W, H, '#ffffff') + C.map(([a, b], i) => { const x = 14 + (i % 3) * 92, y = 106 + Math.floor(i / 3) * 72; return rect(x, y, 88, 68, a) + `<g transform="translate(${x + 14} ${y + 2.500}) scale(.9)"><use href="#in" fill="${b}" stroke="${b}" stroke-width="1.2"/></g>`; }).join(''));
  },

  // ---- court-painting window: a garden and a river seen through a carved arch
  story() {
    const G = '#c9962f',
      r = rng(5);
    const flower = (x, y, s, c) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">${span(5).map(i => `<ellipse transform="rotate(${i * 72})" cx="0" cy="-5" rx="3" ry="4.600" fill="${c}"/>`).join('')}${circ(0, 0, 2.2, G)}</g>`;
    const border = [];
    for (let x = 14; x <= 286; x += 22.6) border.push(flower(x, 14, 0.85, '#f2b8a6'), flower(x, 386, 0.85, '#f2b8a6'));
    for (let y = 37; y < 380; y += 23.2) border.push(flower(14, y, 0.85, '#f2b8a6'), flower(286, y, 0.85, '#f2b8a6'));
    const arch = 'M58 372V214C58 176 84 172 96 158C104 146 122 146 130 132C138 122 146 118 150 104C154 118 162 122 170 132C178 146 196 146 204 158C216 172 242 176 242 214V372Z';
    const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${path('M-2 0V-26H2V0Z', '#6b4a2b')}${circ(0, -40, 19, c)}${span(24).map(() => { const a = r() * 6.28, q = r() * 16; return circ(Math.cos(a) * q, -40 + Math.sin(a) * q, 2, r() < 0.5 ? '#9cc06a' : '#e8d27a'); }).join('')}</g>`,
      dome = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff4dc" stroke="${G}" stroke-width="1.200">${path('M-20 0V-22H20V0Z', '#fff4dc')}${path('M-15 -22C-20 -38 -4 -42 0 -54C4 -42 20 -38 15 -22Z', '#fff4dc')}${path('M-6 0V-10Q0 -18 6 -10V0Z', '#b8763f')}</g>`;
    return page(
      `<clipPath id="ar"><path d="${arch}"/></clipPath>` + grad('ns', [[0, '#1d3f73'], [0.5, '#4f86a8'], [1, '#f3cf9b']]),
      rect(0, 0, W, H, '#7c2f3e') + border.join('') +
        rect(27, 27, 246, 346, '#f7e7c6', `stroke="${G}" stroke-width="3"`) +
        span(120).map(() => { const x = 34 + r() * 232, y = 100 + r() * 170; return circ(x, y, 0.9, G, 'opacity=".55"'); }).join('') +
        `<g clip-path="url(#ar)">${rect(50, 96, 200, 170, 'url(#ns)')}${circ(178, 186, 14, CORAL)}${span(14).map(() => circ(70 + r() * 160, 130 + r() * 60, 0.9, '#fff')).join('')}${path('M50 262C70 226 96 240 112 226C134 206 150 236 170 228C196 214 214 236 250 224V300H50Z', '#5a8f74')}${path('M50 282C90 254 130 272 170 258C200 250 226 262 250 254V380H50Z', '#3f7a53')}${dome(104, 268, 0.95)}${dome(132, 272, 0.7)}${path('M150 262C186 274 116 292 150 312C190 334 110 344 132 380H206C176 350 230 332 188 310C158 292 208 276 168 262Z', '#7fc0cf', `stroke="${G}" stroke-width="1"`)}${span(5).map(i => path(`M${146 + (i % 2) * 14} ${288 + i * 19}q7 -4 14 0`, 'none', 'stroke="#fff" stroke-width="1.300"')).join('')}${tree(84, 326, 1, '#2f6b45')}${tree(224, 306, 0.86, '#3f8a4f')}${tree(68, 368, 1.1, '#3f8a4f')}${tree(230, 366, 1.15, '#2f6b45')}${span(34).map(() => flower(62 + r() * 60, 338 + r() * 34, 0.42, ['#fff', '#f2b8a6', '#f3d36b'][Math.floor(r() * 3)])).join('')}${span(24).map(() => flower(196 + r() * 44, 330 + r() * 40, 0.42, ['#fff', '#f2b8a6', '#f3d36b'][Math.floor(r() * 3)])).join('')}</g>` +
        `<path d="${arch}" fill="none" stroke="${G}" stroke-width="5"/><path d="${arch}" fill="none" stroke="#7c2f3e" stroke-width="1.400"/>`,
    );
  },
};
export const poster = (k, ctx) => 'data:image/svg+xml,' + encodeURIComponent(ART[k](ctx).replace(/(\.\d*?[1-9])0+(?=[^\d.])/g, '$1'));
export const has = k => !!ART[k];

// the outline of a place as a light path, fitted into w × h (points closer than one unit are dropped)
export function outlines(app) {
  const d3 = window.d3,
    memo = new Map(),
    make = (features, w, h) => {
      const o = { type: 'FeatureCollection', features },
        pr = d3.geoMercator().fitExtent([[0, 0], [w, h]], o);
      let s = '';
      for (const ft of features) {
        const g = ft.geometry,
          ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        for (const [ring] of ps) {
          const q = [];
          for (const c of ring) {
            const p = pr(c),
              l = q.at(-1);
            if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.1) q.push(p);
          }
          if (q.length > 3) s += 'M' + q.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
        }
      }
      return s;
    },
    get = (k, fn) => memo.get(k) || (memo.set(k, fn()), memo.get(k));
  return {
    india: (w, h) => get(`i${w}${h}`, () => make([...app.inspect.feat[0].values()], w, h)),
    state: (n, w, h) => get(n + w, () => make([app.inspect.feat[0].get(app.D.names.indexOf(n) + 1)], w, h)),
  };
}
