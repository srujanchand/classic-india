// The D3 pictures of My farm. Each one answers a question:
//   indiaMap   which districts get the most from an acre, or give it the most land, in any year since 1997
//   swarm      where one district stands among all that grow the crop
//   harvest    did the harvest fail when the rain did
//   rainGrid   every month of rain since 2009
//   fields     what the land is used for, year by year
import { RAMPS } from '../core/palette.js';
import { createTopo } from '../core/topo.js';

const NONE = '#e2e2e7',
  still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const KIND = { paddy: '#008a17', wheat: '#f2a600', coarse: '#6a4ce2', pulses: '#ee7fac', oil: '#00a386', fibre: '#f47230', other: '#c4c4cc' };

// five steps with the same number of districts in each, at round numbers
export function steps(v) {
  const d3 = window.d3,
    s = v.filter(Number.isFinite).sort(d3.ascending);
  if (!s.length) return [];
  const span = s.at(-1) - s[0],
    r = span > 60 ? 10 : span > 25 ? 5 : span > 8 ? 1 : span > 2 ? 0.5 : 0.1,
    q = [0.2, 0.4, 0.6, 0.8].map(p => +(Math.round(d3.quantileSorted(s, p) / r) * r).toFixed(1));
  for (let i = 1; i < 4; i++) if (q[i] <= q[i - 1]) q[i] = +(q[i - 1] + r).toFixed(1);
  return q;
}

export function indiaMap(topology, stateOf, on) {
  const d3 = window.d3,
    W = 600,
    H = 660,
    topo = createTopo(topology),
    F = topo.features('d'),
    pr = d3.geoMercator().fitExtent([[4, 4], [W - 4, H - 4]], { type: 'FeatureCollection', features: F }),
    path = d3.geoPath(pr).digits?.(1) || d3.geoPath(pr),
    lines = keep => path({ type: 'MultiLineString', coordinates: topo.mesh('d', keep) }),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'fmmap').attr('role', 'group'),
    root = svg.append('g'),
    land = root.append('g').selectAll('path').data(F).join('path').attr('d', path).attr('fill', NONE).attr('data-i', f => f.properties.i),
    edge = root.append('path').attr('class', 'st').attr('d', lines((a, b) => a.properties.s !== b.properties.s) || ''),
    bub = root.append('g').attr('class', 'bub'),
    sel = root.append('path').attr('class', 'me'),
    lab = svg.append('g').attr('class', 'fmlab').attr('aria-hidden', 'true'),
    yr = svg.append('text').attr('class', 'yr').attr('x', 14).attr('y', H - 18),
    by = new Map(F.map((f, n) => [f.properties.i, n])),
    box = new Map(),
    mid = new Map();
  for (const f of F) {
    const i = f.properties.i;
    if (i < 0) continue;
    const b = path.bounds(f),
      s = stateOf(i),
      o = box.get(s);
    mid.set(i, path.centroid(f));
    box.set(s, o ? [[Math.min(o[0][0], b[0][0]), Math.min(o[0][1], b[0][1])], [Math.max(o[1][0], b[1][0]), Math.max(o[1][1], b[1][1])]] : b);
  }
  let k = 1, tx = 0, ty = 0, state = -1;
  const at = p => [p[0] * k + tx, p[1] * k + ty];
  land.on('click', (e, f) => f.properties.i >= 0 && on.pick(f.properties.i))
    .on('pointermove', (e, f) => (f.properties.i >= 0 && e.pointerType === 'mouse' ? on.tip(e, f.properties.i) : on.tip(null)))
    .on('pointerleave', () => on.tip(null));

  return {
    node: svg.node(),
    // the district that holds a point [lon, lat]
    find: q => { const p = pr(q), c = F.filter(f => f.properties.i >= 0 && d3.geoContains(f, q)); return p && c.length ? c[0].properties.i : null; },
    // colour the land, or lay circles on it
    paint({ value, area, cuts, year, max, quick }) {
      const R = RAMPS.land,
        L = quick || still() ? land : land.transition('fill').duration(500);
      L.attr('fill', f => { const v = f.properties.i < 0 || area ? NaN : value(f.properties.i); return Number.isFinite(v) ? R[d3.bisectRight(cuts, v)] : area ? '#ededf1' : NONE; });
      const r = d3.scaleSqrt([0, max || 1], [0, 15]),
        d = area ? [...mid.keys()].filter(i => area(i) > 0) : [];
      bub.selectAll('circle').data(d, i => i).join(e => e.append('circle').attr('cx', i => mid.get(i)[0]).attr('cy', i => mid.get(i)[1]).attr('r', 0), u => u, x => x.remove())
        .call(c => (quick || still() ? c : c.transition('r').duration(500)).attr('r', i => r(area(i)) / Math.sqrt(k)));
      yr.text(year || '');
    },
    // fly to a state, or back to all of India
    go(s, i, names, jump) {
      state = s;
      const b = box.get(s);
      if (b) { const w = b[1][0] - b[0][0], h = b[1][1] - b[0][1]; k = Math.min(14, 0.9 * Math.min(W / w, H / h)); tx = W / 2 - (k * (b[0][0] + b[1][0])) / 2; ty = H / 2 - (k * (b[0][1] + b[1][1])) / 2; }
      else [k, tx, ty] = [1, 0, 0];
      land.classed('off', f => s >= 0 && (f.properties.i < 0 || stateOf(f.properties.i) !== s));
      bub.classed('off', false);
      sel.attr('d', i >= 0 ? path(F[by.get(i)]) : null);
      lab.selectAll('*').remove();
      const end = () => {
        if (state !== s) return;
        // names, largest first; one that would sit on another is left out
        const put = [], wide = svg.node().clientWidth || 500, px = 600 / wide, fs = Math.max(12.5, 11.5 * px);
        const list = names(s).map(n => ({ ...n, p: at(n.at ? pr(n.at) : mid.get(n.i)) })).filter(n => n.p[0] > -20 && n.p[0] < W + 20 && n.p[1] > -10 && n.p[1] < H + 10);
        for (const n of list.sort((a, b2) => (b2.i === i) - (a.i === i) || b2.w - a.w)) {
          const me = n.i === i && i >= 0, z = me ? fs * 1.2 : fs, w = n.t.length * z * 0.56, x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, n.p[0])), q = [x - w / 2 - 2, n.p[1] - z * 0.75, x + w / 2 + 2, n.p[1] + z * 0.55];
          if (put.some(o => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) continue;
          put.push(q);
          lab.append('text').attr('x', x).attr('y', n.p[1]).attr('dy', '.3em').attr('font-size', z).attr('class', me ? 'on' : null).text(n.t);
        }
      };
      const T = `translate(${tx},${ty})scale(${k})`;
      bub.selectAll('circle').attr('stroke-width', 0.8 / k);
      if (jump || still()) { root.interrupt().attr('transform', T); end(); }
      else root.transition().duration(800).ease(d3.easeCubicInOut).attr('transform', T).on('end', end);
    },
  };
}

// one dot for each district: how much an acre gives from left to right, how much land as the size
export function swarm(el, { nodes, me, state, unit, label, tip, fmt }) {
  const d3 = window.d3,
    W = Math.max(300, el.clientWidth),
    x = d3.scaleLinear([0, d3.max(nodes, d => d.v)], [10, W - 14]).nice(),
    big = d3.max(nodes, d => d.a);
  let top = W < 600 ? 7 : 11, H = 0, put;
  // each dot goes as near the middle line as the ones already there allow; the dots shrink until the pile fits
  for (;;) {
    const r = d3.scaleSqrt([0, big], [1.6, top]);
    put = [];
    for (const n of nodes.map(d => ({ ...d, r: r(d.a), x: x(d.v), y: 0 })).sort((a, b) => b.r - a.r)) {
      const hit = put.filter(o => Math.abs(o.x - n.x) < o.r + n.r + 0.8),
        free = y => hit.every(o => Math.hypot(o.x - n.x, o.y - y) >= o.r + n.r + 0.7);
      if (!free(0)) {
        const c = hit.flatMap(o => { const q = Math.sqrt(Math.max(0, (o.r + n.r + 0.8) ** 2 - (o.x - n.x) ** 2)); return [o.y - q, o.y + q]; }).sort((a, b) => Math.abs(a) - Math.abs(b));
        n.y = c.find(free) ?? 0;
      }
      put.push(n);
    }
    H = 2 * d3.max(put, d => Math.abs(d.y) + d.r);
    if (H <= 230 || top < 3) break;
    top *= 0.88;
  }
  H = Math.max(80, H);
  const C = H / 2 + 34,
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H + 64}`).attr('width', W).attr('height', H + 64).attr('role', 'img').attr('aria-label', label),
    tk = x.ticks(W < 500 ? 5 : 9);
  svg.append('g').attr('class', 'ax').selectAll('g').data(tk).join('g').attr('transform', d => `translate(${x(d)},0)`).call(g => { g.append('line').attr('y1', 30).attr('y2', H + 40); g.append('text').attr('y', H + 57).text(d => fmt(d)); });
  svg.append('text').attr('class', 'un').attr('x', W - 2).attr('y', 14).attr('text-anchor', 'end').text(unit);
  svg.append('g').selectAll('circle').data(put.sort((a, b) => (a.i === me) - (b.i === me) || (a.s === state) - (b.s === state))).join('circle')
    .attr('cx', d => d.x).attr('cy', d => C + d.y).attr('r', d => (d.i === me ? Math.max(6, d.r) : d.r)).attr('class', d => (d.i === me ? 'me' : d.s === state ? 'st' : ''))
    .on('pointermove click', (e, d) => tip(e, d.i)).on('pointerleave', () => tip(null));
  const m = put.find(d => d.i === me);
  if (m) {
    const g = svg.append('g').attr('class', 'mk'), a = m.x > W * 0.66 ? 'end' : m.x < W * 0.33 ? 'start' : 'middle';
    g.append('line').attr('x1', m.x).attr('x2', m.x).attr('y1', 24).attr('y2', C + m.y - Math.max(6, m.r));
    g.append('text').attr('x', m.x).attr('y', 16).attr('text-anchor', a).text(`${m.n} ${fmt(m.v)}`);
    if (a === 'end') svg.select('.un').attr('x', 2).attr('text-anchor', 'start');
  }
  el.replaceChildren(svg.node());
}

// harvests stand on the ground, rain hangs from the sky, year above year
export function harvest(el, { h, bad, y0, rain, ry, label, tip }) {
  const d3 = window.d3,
    W = Math.max(280, el.clientWidth),
    top = rain ? 74 : 0,
    H = 150,
    x = d3.scaleBand(d3.range(h.length), [0, W]).paddingInner(0.22),
    y = d3.scaleLinear([0, d3.max(h)], [0, H]),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${top + H + 26}`).attr('width', W).attr('height', top + H + 26).attr('role', 'img').attr('aria-label', label);
  if (rain) {
    const q = d3.scaleLinear([0, d3.max(rain)], [0, 62]);
    svg.append('line').attr('class', 'sky').attr('x2', W).attr('y1', 0.5).attr('y2', 0.5);
    svg.append('g').selectAll('rect').data(h.map((_, i) => rain[i + y0 - ry]).map((v, i) => [v, i]).filter(d => d[0] != null)).join('rect').attr('class', 'rn').attr('x', d => x(d[1])).attr('width', x.bandwidth()).attr('y', 0).attr('height', still() ? d => q(d[0]) : 0)
      .call(s => still() || s.transition().delay(d => d[1] * 18).duration(400).attr('height', d => q(d[0])));
  }
  svg.append('g').selectAll('rect').data(h).join('rect').attr('class', (d, i) => (bad[i] ? 'bad' : 'ok')).attr('x', (d, i) => x(i)).attr('width', x.bandwidth()).attr('y', d => top + H - y(d || 0)).attr('height', d => y(d || 0)).attr('rx', 2);
  svg.append('line').attr('class', 'gr').attr('x2', W).attr('y1', top + H + 0.5).attr('y2', top + H + 0.5);
  svg.append('g').attr('class', 'ax').selectAll('text').data(d3.range(h.length).filter(i => (i + y0) % 5 === 0)).join('text').attr('x', i => x(i) + x.bandwidth() / 2).attr('y', top + H + 19).text(i => i + y0);
  svg.append('g').selectAll('rect').data(h).join('rect').attr('x', (d, i) => x(i) - 1).attr('width', x.step()).attr('height', top + H).attr('fill', 'transparent').on('pointermove click', function (e) { tip(e, [...this.parentNode.children].indexOf(this)); }).on('pointerleave', () => tip(null));
  el.replaceChildren(svg.node());
}

// fifteen years down, twelve months across, with the usual month as bars on top
export function rainGrid(el, { m, y0, months, season, label, tip, fmt }) {
  const d3 = window.d3,
    W = Math.max(280, el.clientWidth),
    L = 36,
    n = m.length / 12,
    x = d3.scaleBand(d3.range(12), [L, W]).padding(0.07),
    rh = 15,
    top = 104,
    R = RAMPS.water,
    cut = [10, 50, 100, 250],
    mid = d3.range(12).map(k => d3.median(d3.range(n), y => m[y * 12 + k])),
    y = d3.scaleLinear([0, d3.max(mid)], [0, 66]),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${top + n * rh + 4}`).attr('width', W).attr('height', top + n * rh + 4).attr('role', 'img').attr('aria-label', label),
    g = svg.append('g').selectAll('g').data(mid).join('g').attr('class', (d, k) => (season(k) ? 'on' : '')).attr('transform', (d, k) => `translate(${x(k)},0)`);
  g.append('rect').attr('class', 'rn').attr('width', x.bandwidth()).attr('y', d => 82 - y(d)).attr('height', d => y(d)).attr('rx', 2);
  g.append('text').attr('class', 'v').attr('x', x.bandwidth() / 2).attr('y', d => 77 - y(d)).text(d => (d >= 0.5 ? fmt(d) : ''));
  g.append('text').attr('class', 'mo').attr('x', x.bandwidth() / 2).attr('y', 97).text((d, k) => months[k]);
  svg.append('g').selectAll('rect').data(m).join('rect').attr('x', (d, i) => x(i % 12)).attr('y', (d, i) => top + Math.floor(i / 12) * rh).attr('width', x.bandwidth()).attr('height', rh - 1.5).attr('rx', 2)
    .attr('fill', d => (d < 1 ? '#f4f4f6' : R[d3.bisectRight(cut, d)])).on('pointermove click', function (e) { tip(e, [...this.parentNode.children].indexOf(this)); }).on('pointerleave', () => tip(null));
  svg.append('g').attr('class', 'yl').selectAll('text').data(d3.range(n).filter(i => i % 2 === 0)).join('text').attr('x', 0).attr('y', i => top + i * rh + 10.5).text(i => i + y0);
  el.replaceChildren(svg.node());
  return { cut, R };
}

// land under each kind of crop, stacked
export function fields(el, { rows, keys, names, y0, label, tip, unit }) {
  const d3 = window.d3,
    W = Math.max(300, el.clientWidth),
    H = W < 600 ? 260 : 320,
    n = rows[0].length,
    x = d3.scaleLinear([0, n - 1], [0, W - 1]),
    data = d3.range(n).map(i => Object.fromEntries(keys.map((k, j) => [k, rows[j][i]]))),
    st = d3.stack().keys(keys)(data),
    y = d3.scaleLinear([0, d3.max(st.at(-1), d => d[1])], [H, 18]).nice(4),
    ar = d3.area().x((d, i) => x(i)).y0(d => y(d[0])).y1(d => y(d[1])).curve(d3.curveMonotoneX),
    flat = d3.area().x((d, i) => x(i)).y0(H).y1(H).curve(d3.curveMonotoneX),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H + 24}`).attr('width', W).attr('height', H + 24).attr('role', 'img').attr('aria-label', label),
    p = svg.append('g').selectAll('path').data(st).join('path').attr('fill', d => KIND[d.key]).attr('class', 'ly');
  still() ? p.attr('d', ar) : p.attr('d', flat).transition().duration(700).ease(d3.easeCubicOut).attr('d', ar);
  svg.append('g').attr('class', 'ax over').selectAll('g').data(y.ticks(4).slice(1)).join('g').attr('transform', d => `translate(0,${y(d)})`).call(g => { g.append('line').attr('x2', W); g.append('text').attr('x', 4).attr('y', -5).attr('text-anchor', 'start').text(d => unit(d)); });
  svg.append('g').attr('class', 'ax').selectAll('text').data(d3.range(n).filter(i => (i + y0) % 4 === 2)).join('text').attr('x', i => x(i)).attr('y', H + 18).attr('text-anchor', i => (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle')).text(i => i + y0);
  // a name inside each band that is thick enough for it
  svg.append('g').attr('class', 'nm').selectAll('text').data(st.map(s => { const i = d3.maxIndex(d3.range(n), q => (q < 3 || q > n - 4 ? 0 : y(s[q][0]) - y(s[q][1]))); return { s, i, h: y(s[i][0]) - y(s[i][1]) }; }).filter(d => d.h > 19)).join('text')
    .attr('x', d => Math.max(names[d.s.key].length * 4 + 8, Math.min(W - names[d.s.key].length * 4 - 8, x(d.i)))).attr('y', d => (y(d.s[d.i][0]) + y(d.s[d.i][1])) / 2).attr('dy', '.35em').text(d => names[d.s.key]);
  const ln = svg.append('line').attr('class', 'cr').attr('y1', 0).attr('y2', H).style('display', 'none');
  svg.on('pointermove click', e => { const i = Math.max(0, Math.min(n - 1, Math.round(x.invert(d3.pointer(e)[0])))); ln.style('display', null).attr('x1', x(i)).attr('x2', x(i)); tip(e, i); }).on('pointerleave', () => { ln.style('display', 'none'); tip(null); });
  el.replaceChildren(svg.node());
}

// the ground cut open: each step is a well, and the blue is where its water stands. mine: the farmer's own well
export function aquifer(el, { wells, mine, unit, label, fmt, mineT, dry }) {
  const d3 = window.d3,
    W = Math.max(280, el.clientWidth),
    H = 210,
    top = 30,
    max = Math.max(d3.max(wells) * 1.18, mine ? mine * 1.08 : 0, 4),
    x = d3.scaleBand(d3.range(wells.length), [0, W]),
    y = d3.scaleLinear([0, max], [top, H]),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H + 4}`).attr('width', W).attr('height', H + 4).attr('role', 'img').attr('aria-label', label),
    step = d3.area().x((d, i) => (i === wells.length ? W : x(i))).y0(H).y1(d => y(d)).curve(d3.curveStepAfter),
    pts = [...wells, wells.at(-1)];
  svg.append('rect').attr('y', top).attr('width', W).attr('height', H - top).attr('class', 'so');
  svg.append('path').attr('class', 'wa').attr('d', still() ? step(pts) : step(pts.map(() => max))).call(p => still() || p.transition().duration(900).ease(d3.easeCubicOut).attr('d', step(pts)));
  svg.append('g').attr('class', 'pi').selectAll('line').data(wells).join('line').attr('x1', (d, i) => x(i) + x.bandwidth() / 2).attr('x2', (d, i) => x(i) + x.bandwidth() / 2).attr('y1', top - 5).attr('y2', d => y(d));
  svg.append('path').attr('class', 'gr').attr('d', `M0 ${top}H${W}`);
  svg.append('g').attr('class', 'ax dep').selectAll('g').data(y.ticks(4).slice(1)).join('g').attr('transform', d => `translate(0,${y(d)})`).call(g => { g.append('line').attr('x2', W); g.append('text').attr('x', 5).attr('y', -4).text(d => `${fmt(d)} ${unit}`); });
  const m = d3.median(wells), at = W / 2;
  if (mine) {
    const g = svg.append('g').attr('class', 'mine'), yy = y(mine);
    g.append('path').attr('d', `M${at - 7} ${top - 8}V${yy}H${at + 7}V${top - 8}`);
    if (mine > m) g.append('rect').attr('x', at - 5.500).attr('width', 11).attr('y', y(m)).attr('height', yy - y(m) - 1.500);
    g.append('text').attr('x', at + 14).attr('y', Math.min(H - 6, yy + 4)).text(`${mineT} ${fmt(mine)} ${unit}`);
  }
  el.replaceChildren(svg.node());
}

// how deep the water stood, season by season; down is deeper
export function level(el, { l, y0, label, fmt, unit, tip }) {
  const d3 = window.d3,
    W = Math.max(280, el.clientWidth),
    H = 120,
    p = l.map((v, i) => [i, v]).filter(d => d[1] != null),
    x = d3.scaleLinear([0, l.length - 1], [2, W - 2]),
    y = d3.scaleLinear([0, d3.max(p, d => d[1]) * 1.12], [8, H]),
    ln = d3.line().x(d => x(d[0])).y(d => y(d[1])).curve(d3.curveMonotoneX),
    svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H + 22}`).attr('width', W).attr('height', H + 22).attr('role', 'img').attr('aria-label', label);
  svg.append('path').attr('class', 'lv').attr('d', `${ln(p)}L${x(p.at(-1)[0])} ${H}L${x(p[0][0])} ${H}Z`);
  svg.append('path').attr('class', 'll').attr('d', ln(p));
  svg.append('g').attr('class', 'ax dep').selectAll('g').data(y.ticks(3).slice(1)).join('g').attr('transform', d => `translate(0,${y(d)})`).call(g => { g.append('line').attr('x2', W); g.append('text').attr('x', 2).attr('y', -4).text(d => `${fmt(d)} ${unit}`); });
  svg.append('g').attr('class', 'ax').selectAll('text').data(d3.range(l.length / 4)).join('text').attr('x', d => x(d * 4 + 1.5)).attr('y', H + 17).text(d => (W < 420 && d % 2 ? '' : d + y0));
  svg.on('pointermove click', e => { const i = d3.least(p, d => Math.abs(x(d[0]) - d3.pointer(e)[0]))[0]; tip(e, i); }).on('pointerleave', () => tip(null));
  el.replaceChildren(svg.node());
}
