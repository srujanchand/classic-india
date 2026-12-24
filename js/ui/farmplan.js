// More D3 pictures of My farm: a crop's year, the land a farmer's water can carry, two crops side by side, and the card to send.
import { SOILS, WATERS, art } from './farmart.js';
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const EARTH = { black: ['#4a4442', '#383331'], red: ['#b5533a', '#9a4430'], loam: ['#a08258', '#896d47'], sandy: ['#e0c287', '#cba969'], gravel: ['#b0694a', '#955539'], wet: ['#6b625c', '#57504b'] };

// a small field in the farmer's own soil, planted with the crop
export function scene(c, soil) {
  const [e, f] = EARTH[soil], row = (n, y, z, x0, dx) => [...Array(n)].map((_, i) => `<svg x="${x0 + i * dx - z / 2}" y="${y - z}" width="${z}" height="${z}" viewBox="0 0 40 40">${art(c).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`).join('');
  return `<svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="360" height="190" fill="#e6f1f9"/><circle cx="300" cy="42" r="17" fill="#f6cf6b"/><path d="M0 84q50-26 104-8t112-6 144 8v40H0Z" fill="#b9d3ad"/><path d="M0 98q90-16 180-4t180-4v100H0Z" fill="${e}"/><path d="${[-300, -190, -90, 0, 90, 190, 300].map(x => `M${180 + x * 0.42} 94Q${180 + x * 0.6} 130 ${180 + x * 1.25} 190`).join('')}" stroke="${f}" stroke-width="5" fill="none"/>${row(5, 122, 38, 68, 56)}${row(4, 178, 66, 48, 88)}</svg>`;
}

// one crop's year: rain hangs from the top, the crop stands on the ground, and the bar below says what to do
export function year(el, { cal, rain, months, today, label }) {
  const d3 = window.d3, W = Math.max(280, el.clientWidth), H = 184, g0 = 112, top = 4,
    from = Math.floor(cal.a) - 1, to = Math.max(from + 9, Math.ceil(cal.cut[1]) + 1),
    x = d3.scaleLinear([from, to], [0, W]), y = d3.scaleLinear([0, 1], [g0, 40]), r = d3.scaleLinear([0, Math.max(200, d3.max(rain || [0]))], [0, 62]),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', label), ms = d3.range(from, to), w = x(1) - x(0), md = m => ((m % 12) + 12) % 12;
  if (rain) svg.append('g').attr('class', 'rn').selectAll('rect').data(ms).join('rect').attr('x', m => x(m) + 1).attr('width', w - 2).attr('y', top).attr('height', m => r(rain[md(m)]));
  const [s0, s1, s2, s3, s4] = cal.grow, pts = [[s0, 0], [s1, 0.12], [s2, 0.92], [(s2 + s3) / 2, 1], [s3, 0.98], [s4, 0.72], [s4, 0]],
    area = k => d3.area().x(d => x(d[0])).y0(g0).y1(d => y(d[1] * k)).curve(d3.curveMonotoneX)(pts.slice(0, 6)),
    a = svg.append('path').attr('class', 'cr').attr('d', area(still() ? 1 : 0.02));
  if (!still()) a.transition().duration(900).ease(d3.easeCubicOut).attr('d', area(1));
  svg.append('path').attr('class', 'gd').attr('d', `M0 ${g0}H${W}`);
  const seg = (k, p, q) => svg.append('rect').attr('class', k).attr('x', x(p) + 1).attr('width', Math.max(4, x(q) - x(p) - 2)).attr('y', g0 + 8).attr('height', 22).attr('rx', 5);
  seg('ygw', cal.b, cal.cut[0]); seg('ysw', cal.a, cal.b); seg('yha', cal.cut[0], cal.cut[1]); seg('ydy', cal.dry[0], cal.dry[1]);
  const dn = Math.max(1, Math.floor((x(cal.dry[1]) - x(cal.dry[0])) / 26));
  svg.append('g').attr('class', 'dp').selectAll('path').data(d3.range(dn)).join('path').attr('d', 'M0-7q-5 7.500 0 10.500 5-3 0-10.500Z').attr('transform', i => `translate(${x(cal.dry[0]) + ((i + 0.5) / dn) * (x(cal.dry[1]) - x(cal.dry[0]))},${g0 + 21})`);
  svg.append('g').attr('class', 'ax').selectAll('text').data(ms).join('text').attr('x', m => x(m) + w / 2).attr('y', H - 22).text((m, i) => (w < 34 && i % 2 ? '' : months[md(m)]));
  // where the year stands now, if the crop is on the land or soon will be
  const t = [today, today + 12].find(v => v >= from && v < to);
  if (t != null) { const g = svg.append('g').attr('class', 'nw'), tx = x(t); g.append('path').attr('d', `M${tx} ${top}V${H - 34}`); g.append('text').attr('x', Math.max(24, Math.min(W - 24, tx))).attr('y', H - 5).text(el.dataset.now); }
  el.replaceChildren(svg.node());
}

// the farmer's land as one strip for each crop: the part their water can carry is green
export function strips(el, rows, land) {
  const d3 = window.d3, W = 300, H = 36, n = land <= 24 ? land : 0;
  d3.select(el).selectAll('.fmstrip').data(rows, d => d.c).join(e => {
    const s = e.append('svg').attr('class', 'fmstrip').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').attr('aria-hidden', 'true');
    s.append('rect').attr('class', 'dry').attr('width', W).attr('height', H);
    s.append('rect').attr('class', 'wet').attr('height', H).attr('width', 0);
    s.append('path').attr('class', 'fu').attr('d', d3.range(6, W, 6).map(v => `M${v} 0V${H}`).join(''));
    s.append('g').attr('class', 'pl');
    return s;
  }).each(function (d) {
    const s = d3.select(this), v = (W * d.ac) / land, r = s.select('.wet');
    (still() ? r : r.transition().duration(500).ease(d3.easeCubicOut)).attr('width', v);
    s.select('.pl').selectAll('path').data(n ? d3.range(1, n) : []).join('path').attr('d', i => `M${(W * i) / n} 0V${H}`);
  });
}

// the card a farmer can send: place, field and the first crops
export async function picture({ place, state, field, soil, water, head, rows, foot, font, url }) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = W; cv.height = H;
  await Promise.all([`700 40px ${font}`, `400 30px ${font}`, '600 90px "EB Garamond"'].map(f => document.fonts?.load?.(f, `${place}${head}${rows[0]?.n || ''}`).catch(() => {})));
  const img = s => new Promise(r => {
      const [, a, b] = s.match(/viewBox="0 0 (\d+) (\d+)"/), i = new Image();
      i.onload = () => r(i);
      i.onerror = () => r(null);
      i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a} ${b}" width="${a * 3}" height="${b * 3}">`))}`;
    }),
    fit = (t, w, z, wt = 700) => { do g.font = `${wt} ${z}px ${font}`; while (g.measureText(t).width > w && (z -= 2) > 20); g.fillText(t, ...at); };
  let at = [0, 0];
  const text = (t, x, y, w, z, c, wt) => { g.fillStyle = c; at = [x, y]; fit(t, w, z, wt); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const sc = await img(scene(rows[0]?.c || 'paddyK', field.soil));
  if (sc) g.drawImage(sc, 0, 0, W, 570);
  g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.roundRect(48, 48, Math.min(W - 96, 640), 190, 28); g.fill();
  text(place, 84, 138, 560, 74, '#111113', 700); text(state, 84, 200, 560, 38, '#54545c', 400);
  let y = 650;
  for (const [s, t, x] of [[SOILS[field.soil], soil, 60], [WATERS[field.water], water, 560]]) { const i = await img(s); if (i) g.drawImage(i, x, y - 56, 108, 84); text(t, x + 128, y, 320, 36, '#111113', 700); }
  text(head, 60, y + 112, W - 120, 46, '#111113', 700);
  y += 150;
  for (const q of rows) {
    g.fillStyle = '#f2f7f3'; g.beginPath(); g.roundRect(60, y, W - 120, 122, 24); g.fill();
    const i = await img(art(q.c)); if (i) g.drawImage(i, 84, y + 16, 90, 90);
    text(q.n, 200, y + 56, q.v ? 430 : 760, 42, '#111113', 700); text(q.s, 200, y + 98, q.v ? 430 : 760, 28, '#54545c', 400);
    if (q.v) { g.textAlign = 'right'; text(q.v, W - 88, y + 58, 340, 44, '#1a6b43', 700); text(q.u, W - 88, y + 98, 340, 26, '#54545c', 400); g.textAlign = 'left'; }
    y += 138;
  }
  text(foot, 60, H - 74, W - 120, 30, '#54545c', 400);
  g.fillStyle = '#111113'; g.font = '600 34px "EB Garamond"'; g.fillText(`Classic India${url ? `  ·  ${url}` : ''}`, 60, H - 30);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
