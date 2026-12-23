// Other ways to see the states, drawn as SVG over the map:
//   hex tiles  - every state and territory the same size, so small ones count as much as big ones
//   circles    - one circle per state, sized by a number, pushed apart so none overlap (a Dorling cartogram)
//   sketch     - the map drawn by hand, with rough.js
//   ridgelines - height profiles stacked from north to south
// Shapes morph from the real outlines with flubber. Both libraries load from jsDelivr only when a view is first opened.
import { fmt, esc } from '../core/stats.js';
import { rampFor } from '../core/palette.js';

export function createAltViews(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, geo } = app,
    $ = id => document.getElementById(id),
    root = $('insp');
  const NS = 'http://www.w3.org/2000/svg',
    PAPER = '#fdf8f7',
    INK = '#2a1a21';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svg = d3
    .select(root)
    .insert('svg', '.ibar')
    .attr('class', 'alt')
    .attr('id', 'altSvg')
    .attr('aria-label', 'Another view of the states')
    .style('display', 'none');
  const bg = svg.append('rect').attr('class', 'altbg').attr('fill', PAPER),
    gShapes = svg.append('g'),
    gLabels = svg.append('g').attr('class', 'altlabels'),
    gTop = svg.append('g');
  const bar = $('altBar');
  let fx = null,
    mode = 'map',
    metric = 'area',
    cur = new Map(),
    W = 0,
    H = 0,
    focus = null,
    regionSet = null;
  const FB = () =>
    focus
      ? d3.geoBounds(I.feat[0].get(focus))
      : [
          [68, 6.5],
          [97.5, 37.2],
        ]; // the area a view fits: all of India, or the state in the spotlight
  // flubber (shape morphing) and rough.js (hand-drawn lines), both MIT, from jsDelivr at pinned versions; loaded on first use
  const flubberJs = () =>
    window.flubber
      ? Promise.resolve(window.flubber)
      : new Promise((ok, no) => {
          const el = document.createElement('script');
          el.src = document.querySelector('meta[name=flubber-src]').content;
          el.onload = () => ok(window.flubber);
          el.onerror = no;
          document.head.appendChild(el);
        });
  const lib = () => fx || (fx = Promise.all([flubberJs(), import('roughjs')]).then(([flubber, r]) => ({ flubber, rough: r.default })));
  const CODE = {
    'Andhra Pradesh': 'AP',
    'Arunachal Pradesh': 'AR',
    Assam: 'AS',
    Bihar: 'BR',
    Chhattisgarh: 'CG',
    Goa: 'GA',
    Gujarat: 'GJ',
    Haryana: 'HR',
    'Himachal Pradesh': 'HP',
    Jharkhand: 'JH',
    Karnataka: 'KA',
    Kerala: 'KL',
    'Madhya Pradesh': 'MP',
    Maharashtra: 'MH',
    Manipur: 'MN',
    Meghalaya: 'ML',
    Mizoram: 'MZ',
    Nagaland: 'NL',
    Odisha: 'OD',
    Punjab: 'PB',
    Rajasthan: 'RJ',
    Sikkim: 'SK',
    'Tamil Nadu': 'TN',
    Telangana: 'TS',
    Tripura: 'TR',
    'Uttar Pradesh': 'UP',
    Uttarakhand: 'UK',
    'West Bengal': 'WB',
    'Andaman & Nicobar': 'AN',
    Chandigarh: 'CH',
    'Dadra and Nagar Haveli and Daman and Diu': 'DD',
    Delhi: 'DL',
    'Jammu & Kashmir': 'JK',
    Ladakh: 'LA',
    Lakshadweep: 'LD',
    Puducherry: 'PY',
  };
  const ids = () => [...I.feat[0].keys()];
  const nameOf = id => D.names[id - 1];

  // ---- screen geometry of each state at the "all of India" view
  function frame() {
    const r = root.getBoundingClientRect();
    W = r.width;
    H = r.height;
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    bg.attr('width', W).attr('height', H);
    const { top, bottom } = room(r);
    const lp = $('lp'),
      left = lp && !lp.hidden && lp.offsetWidth && lp.offsetWidth < W * 0.6 ? lp.getBoundingClientRect().right - r.left + 8 : 0;
    const [[ba, bb], [bc, bd]] = FB(),
      x0 = I.wx(ba),
      x1 = I.wx(bc),
      z0 = I.wz(bd),
      z1 = I.wz(bb),
      k = Math.min((W - left - 40) / (x1 - x0), (H - top - bottom) / (z1 - z0));
    return { k, x: left + (W - left) / 2 - (k * (x0 + x1)) / 2, y: top + (H - top - bottom) / 2 - (k * (z0 + z1)) / 2 };
  }
  // free room above and below: the top bar, and the view bar (at the bottom on wide screens, under the top bar on phones)
  function room(r) {
    const ib = root.querySelector('.ibar').getBoundingClientRect(),
      b = bar && !bar.hidden ? bar.getBoundingClientRect() : null;
    let top = ib.bottom - r.top + 10,
      bottom = 20;
    if (b) {
      if (b.top - r.top < r.height / 2) top = Math.max(top, b.bottom - r.top + 12);
      else bottom = r.bottom - b.top + 12;
    }
    for (const el of [$('lp'), $('rp')])
      if (el && !el.hidden && el.offsetWidth >= r.width * 0.6) bottom = Math.max(bottom, r.bottom - el.getBoundingClientRect().top + 10); // phone sheets
    return { top, bottom };
  }
  let T = null;
  const sx = lo => T.x + T.k * I.wx(lo),
    sy = la => T.y + T.k * I.wz(la);
  const ringPath = (r, maxPts = 140) => {
    const step = Math.max(1, Math.ceil(r.length / maxPts));
    const pts = r.filter((_, i) => i % step === 0);
    return 'M' + pts.map(([lo, la]) => `${sx(lo).toFixed(1)},${sy(la).toFixed(1)}`).join('L') + 'Z';
  };
  function mainRing(id) {
    const g = I.feat[0].get(id).geometry,
      polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return polys.reduce((a, b) =>
      d3.geoArea({ type: 'Polygon', coordinates: b }) > d3.geoArea({ type: 'Polygon', coordinates: a }) ? b : a,
    )[0];
  }
  const allRings = id => {
    const g = I.feat[0].get(id).geometry;
    return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]);
  };
  const centre = id => {
    const c = d3.geoCentroid(I.feat[0].get(id));
    return [sx(c[0]), sy(c[1])];
  };

  // ---- numbers to colour or size by
  const M = () => app.vfacts.metrics();
  const ramp = t => d3.piecewise(d3.interpolateRgb, rampFor(metric))(t); // the measure's topic colour
  function scaleOf(key) {
    const m = M()[key],
      vals = ids()
        .map(id => m.get(id))
        .filter(v => v > 0);
    const lo = d3.min(vals),
      hi = d3.max(vals);
    const s = m.log
      ? d3
          .scaleLog()
          .domain([Math.max(lo, 1), hi])
          .clamp(true)
      : d3.scaleLinear().domain([lo, hi]);
    return { m, s, lo, hi, color: id => ramp(0.08 + 0.92 * s(Math.max(m.get(id), m.log ? 1 : lo))) };
  }

  // ---- layouts
  function hexLayout() {
    const list = ids(),
      C = new Map(list.map(id => [id, centre(id)])),
      main = list.filter(id => !/Andaman|Lakshadweep/.test(nameOf(id))),
      xs = main.map(id => C.get(id)[0]),
      ys = main.map(id => C.get(id)[1]);
    const bw = d3.max(xs) - d3.min(xs),
      bh = d3.max(ys) - d3.min(ys),
      r = Math.max(14, Math.min(48, Math.sqrt((bw * bh * 0.78) / (list.length * 2.6)))),
      dx = r * Math.sqrt(3),
      dy = r * 1.5;
    const cells = [];
    for (let row = -2; row * dy < bh + 4 * r; row++)
      for (let col = -2; col * dx < bw + 4 * r; col++) cells.push([d3.min(xs) + col * dx + (row & 1 ? dx / 2 : 0), d3.min(ys) + row * dy]);
    const area = id => d3.geoArea(I.feat[0].get(id)),
      order = [...list].sort((a, b) => area(b) - area(a)),
      used = new Set(),
      out = new Map();
    for (const id of order) {
      const c = C.get(id);
      let best = -1,
        bd = 1e18;
      cells.forEach((q, i) => {
        if (used.has(i)) return;
        const d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      used.add(best);
      out.set(id, cells[best]);
    }
    const hex = ([x, y]) =>
      'M' +
      d3
        .range(6)
        .map(k => {
          const a = (Math.PI / 180) * (60 * k - 30);
          return `${(x + (r - 2) * Math.cos(a)).toFixed(1)},${(y + (r - 2) * Math.sin(a)).toFixed(1)}`;
        })
        .join('L') +
      'Z';
    return { r, at: out, path: id => hex(out.get(id)) };
  }
  function circleLayout(key) {
    const { m } = scaleOf(key),
      list = ids(),
      vmax = d3.max(list, id => m.get(id)) || 1,
      R = Math.min(W, H) * 0.085;
    const nodes = list.map(id => {
      const c = centre(id);
      return { id, x: c[0], y: c[1], cx: c[0], cy: c[1], r: Math.max(5, R * Math.sqrt(Math.max(0, m.get(id)) / vmax)) };
    });
    const sim = d3
      .forceSimulation(nodes)
      .force('x', d3.forceX(d => d.cx).strength(0.35))
      .force('y', d3.forceY(d => d.cy).strength(0.35))
      .force('c', d3.forceCollide(d => d.r + 1.5).iterations(3))
      .stop();
    const rm = room(root.getBoundingClientRect());
    for (let i = 0; i < 260; i++) {
      sim.tick();
      for (const n of nodes) {
        n.x = Math.max(n.r + 4, Math.min(W - n.r - 4, n.x));
        n.y = Math.max(rm.top + n.r, Math.min(H - rm.bottom - n.r, n.y));
      }
    }
    return new Map(nodes.map(n => [n.id, n]));
  }
  const circlePath = (x, y, r, n = 48) =>
    'M' +
    d3
      .range(n)
      .map(k => {
        const a = (k / n) * 2 * Math.PI;
        return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
      })
      .join('L') +
    'Z';

  // ---- drawing and morphing
  const tip = $('inspTip');
  function bindShapes(sel) {
    sel
      .on('pointermove', (e, id) => {
        const m = M()[metric];
        tip.textContent = `${nameOf(id)} · ${m.fmt(m.get(id))}`;
        tip.hidden = false;
        const r = root.getBoundingClientRect();
        tip.style.transform = `translate(${e.clientX - r.left + 14}px,${e.clientY - r.top + 12}px)`;
      })
      .on('pointerleave', () => {
        tip.hidden = true;
      })
      .on('click', (e, id) => {
        I.select({ lay: 0, id });
      });
  }
  async function morph(targets, colors, labels, dur = 1100) {
    const { flubber } = await lib();
    const list = ids();
    const sel = gShapes.selectAll('path.st').data(list, d => d),
      ent = sel
        .enter()
        .append('path')
        .attr('class', 'st')
        .attr('d', id => cur.get(id) || ringPath(mainRing(id)))
        .attr('fill', '#fbf8f2')
        .attr('stroke', INK)
        .attr('stroke-width', 0.8);
    bindShapes(ent);
    const all = ent.merge(sel);
    all
      .attr('tabindex', 0)
      .attr('role', 'img')
      .attr('aria-label', id => `${nameOf(id)}: ${M()[metric].fmt(M()[metric].get(id))}`);
    gLabels.selectAll('*').remove();
    await new Promise(done => {
      let n = list.length;
      all
        .transition()
        .duration(reduced ? 0 : dur)
        .ease(d3.easeCubicInOut)
        .attr('fill', id => colors(id))
        .attrTween('d', id => {
          const a = cur.get(id) || ringPath(mainRing(id)),
            b = targets.get(id);
          try {
            return flubber.interpolate(a, b, { maxSegmentLength: 8 });
          } catch (e) {
            return () => b;
          }
        })
        .on('end interrupt', () => {
          if (--n === 0) done();
        });
      if (reduced) done();
    });
    for (const id of list) cur.set(id, targets.get(id));
    all.attr('opacity', id => (regionSet && !regionSet.has(id) ? 0.25 : 1));
    if (labels)
      gLabels
        .selectAll('text')
        .data(list)
        .enter()
        .append('text')
        .attr('x', id => labels(id)[0])
        .attr('y', id => labels(id)[1])
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('font-size', id => labels(id)[2])
        .attr('fill', id => {
          const c = d3.lab(colors(id));
          return c.l < 55 ? '#fff' : INK;
        })
        .text(id => CODE[nameOf(id)] || '')
        .style('pointer-events', 'none');
  }
  function legendBar() {
    if (mode === 'sketch' || mode === 'ridge' || mode === 'raised') return '';
    const { m, lo, hi } = scaleOf(metric);
    return `<span class="ramp"><i style="background:linear-gradient(90deg,${ramp(0.08)},${ramp(0.5)},${ramp(1)})"></i><small>${m.fmt(lo)}</small><small>${m.fmt(hi)}</small></span>`;
  }
  function syncBar() {
    if (!bar) return;
    bar.hidden = mode === 'map';
    const ms = M();
    bar.innerHTML = `<b>${{ hex: 'Hex tiles', circles: 'Circles', sketch: 'Sketch', ridge: 'Ridgelines', raised: 'Raised' }[mode] || ''}</b>${
      mode === 'hex' || mode === 'circles'
        ? `<label class="sr" for="altMetric">${mode === 'hex' ? 'Colour by' : 'Size by'}</label><select id="altMetric">${Object.entries(ms)
            .map(([k, v]) => `<option value="${k}"${k === metric ? ' selected' : ''}>${esc(v.label)}</option>`)
            .join('')}</select>${legendBar()}`
        : ''
    }
      <span class="altnote">${{ hex: 'Every state and territory the same size.', circles: 'Circle area follows the number.', sketch: 'Neighbouring states never share a colour.', ridge: 'Height along lines of latitude, north at the back.', raised: 'Height bands stacked like a layered model.' }[mode] || ''}</span><button class="pill" id="altBack">Back to the map</button>`;
    $('altMetric') &&
      ($('altMetric').onchange = e => {
        metric = e.target.value;
        show(mode, true);
      });
    $('altBack').onclick = () => show('map');
  }

  const EXT = { prisms: () => app.prisms, relief: () => app.relief }; // views drawn by their own modules
  // a view needs the screen: close the sheets that would cover it (both on phones and for 3D; the place card for the rest)
  function makeRoom(m) {
    if (m === 'map') return;
    const phone = matchMedia('(max-width:700px)').matches,
      both = phone || EXT[m];
    for (const id of both ? ['lpX', 'rpX'] : ['rpX']) {
      const x = $(id),
        p = x?.closest('.panel');
      if (p && !p.hidden) x.click();
    }
  }
  async function show(m, again, f) {
    makeRoom(m);
    document.body.classList.toggle('altv', m !== 'map'); // the map's corner controls step aside
    if (EXT[m]) {
      if (mode === m && f == null) return;
      if (EXT[mode]) {
        EXT[mode]().close();
        mode = 'map';
      }
      if (mode !== 'map') await show('map');
      mode = m;
      for (const b of document.querySelectorAll('#viewSw button')) b.setAttribute('aria-pressed', b.dataset.view === m);
      return EXT[m]().open(f);
    }
    if (EXT[mode]) {
      EXT[mode]().close();
      mode = 'map';
      for (const b of document.querySelectorAll('#viewSw button')) b.setAttribute('aria-pressed', b.dataset.view === m);
      if (m === 'map') return;
    }
    if (m === mode && !again) return;
    const prev = mode;
    mode = m;
    focus = m === 'ridge' || m === 'raised' ? f || null : null;
    for (const b of document.querySelectorAll('#viewSw button')) b.setAttribute('aria-pressed', b.dataset.view === m);
    syncBar();
    if (m === 'map') {
      if (prev === 'hex' || prev === 'circles') {
        const tg = new Map(ids().map(id => [id, ringPath(mainRing(id))]));
        await morph(tg, () => '#fbf8f2', null, 900);
      }
      svg
        .transition()
        .duration(reduced ? 0 : 350)
        .style('opacity', 0)
        .on('end', () => {
          svg.style('display', 'none');
          gShapes.selectAll('*').remove();
          gTop.selectAll('*').remove();
          cur.clear();
        });
      root.classList.remove('altview');
      app.layoutChanged?.();
      return;
    }
    root.classList.add('altview');
    app.layoutChanged?.();
    T = frame();
    svg.classed('ghost', false);
    bg.attr('fill', m === 'raised' ? '#ebe4d6' : PAPER);
    svg
      .style('display', null)
      .style('opacity', 0)
      .transition()
      .duration(reduced ? 0 : 300)
      .style('opacity', 1);
    gTop.selectAll('*').remove();
    if (m === 'sketch' || m === 'ridge' || m === 'raised') {
      gShapes.selectAll('*').remove();
      gLabels.selectAll('*').remove();
      cur.clear();
      return m === 'sketch' ? sketch() : m === 'raised' ? raised() : ridgeScreen();
    }
    if (prev !== 'hex' && prev !== 'circles') {
      gShapes.selectAll('*').remove();
      cur.clear();
    }
    const sc = scaleOf(metric);
    if (m === 'hex') {
      const hx = hexLayout();
      await morph(new Map(ids().map(id => [id, hx.path(id)])), sc.color, id => [...hx.at.get(id), Math.max(9, hx.r * 0.52)]);
    } else {
      const c = circleLayout(metric);
      await morph(
        new Map(
          ids().map(id => {
            const n = c.get(id);
            return [id, circlePath(n.x, n.y, n.r)];
          }),
        ),
        sc.color,
        id => {
          const n = c.get(id);
          return [n.x, n.y, n.r > 13 ? Math.min(15, n.r * 0.6) : 0];
        },
      );
    }
  }

  // ---- sketch: rough.js hachures, coloured so no two neighbours match
  async function sketch() {
    const { rough } = await lib();
    const nbs = new Map(app.vfacts.compute().nbs.map(n => [n.n, n.s])),
      TONES = ['#f3d46e', '#9cc5ea', '#a8552c', '#2f5f9e'],
      col = new Map();
    for (const id of [...ids()].sort((a, b) => (nbs.get(nameOf(b))?.length || 0) - (nbs.get(nameOf(a))?.length || 0))) {
      const taken = new Set((nbs.get(nameOf(id)) || []).map(n => col.get(n)));
      col.set(nameOf(id), TONES.find(t => !taken.has(t)) || TONES[0]);
    }
    const rc = rough.svg(svg.node()),
      g = gShapes.node();
    for (const id of ids())
      for (const r of allRings(id)) {
        if (r.length < 8 && d3.geoArea({ type: 'Polygon', coordinates: [r] }) < 1e-7) continue;
        const node = rc.path(ringPath(r, 110), {
          roughness: 1.3,
          bowing: 1,
          stroke: INK,
          strokeWidth: 1.1,
          fill: col.get(nameOf(id)),
          fillStyle: 'hachure',
          hachureGap: 5.5,
          hachureAngle: -41,
          fillWeight: 1.1,
          seed: id,
        });
        node.style.cursor = 'pointer';
        node.addEventListener('click', () => I.select({ lay: 0, id }));
        g.appendChild(node);
      }
    for (const r of (D.rivers || []).filter(r => r.r <= 3 && r.p.length > 2)) {
      const pts = r.p.filter((_, i) => i % 2 === 0).map(([lo, la]) => [sx(lo), sy(la)]);
      g.appendChild(rc.curve(pts, { roughness: 0.8, stroke: '#2f6f9f', strokeWidth: 1.4 }));
    }
    gLabels.selectAll('*').remove();
    for (const id of ids()) {
      const p = app.X.statePts[id - 1];
      if (!p) continue;
      gLabels
        .append('text')
        .attr('x', sx(p[0]))
        .attr('y', sy(p[1]))
        .attr('text-anchor', 'middle')
        .attr('class', 'sklabel')
        .text(CODE[nameOf(id)] || '');
    }
  }

  // ---- ridgelines: one height profile every few kilometres, drawn north to south so the front ones hide the back
  function ridgeLines(W2, H2, top, bottom, left, right, fid = null) {
    const [[ba, bb], [bc, bd]] = fid
        ? d3.geoBounds(I.feat[0].get(fid))
        : [
            [67.8, 6.8],
            [97.6, 37.1],
          ],
      la0 = bd,
      la1 = bb,
      n = Math.round(Math.max(40, Math.min(110, (H2 - top - bottom) / 7))),
      gap = (H2 - top - bottom) / n,
      amp = (gap * 7) / (fid ? Math.max(1500, app.vfacts.helpers().stateStats().get(fid).max * 1.2) : 8000);
    const lo0 = ba,
      lo1 = bc,
      step = (lo1 - lo0) / 700,
      kx = (W2 - left - right) / ((lo1 - lo0) * geo.KX),
      x = lo => left + (lo - lo0) * geo.KX * kx,
      out = [];
    for (let i = 0; i <= n; i++) {
      const la = la0 - ((la0 - la1) * i) / n,
        y0 = top + i * gap;
      let pts = [],
        any = false;
      for (let lo = lo0; lo <= lo1; lo += step) {
        const id0 = app.sr.idAt(0, lo, la),
          inside = fid ? id0 === fid : id0 > 0,
          e = inside ? Math.max(0, geo.sampleE(lo, la)) : 0;
        if (inside) any = true;
        pts.push([x(lo), y0 - e * amp, inside]);
      }
      if (!any) continue;
      const keep = pts.map((p, i) => pts.slice(Math.max(0, i - 2), i + 3).some(q => q[2]));
      let run = [];
      pts.forEach((p, i) => {
        if (keep[i]) run.push(p);
        else if (run.length) {
          if (run.length > 3) out.push({ y0, pts: run });
          run = [];
        }
      });
      if (run.length > 3) out.push({ y0, pts: run });
    }
    return out;
  }
  function ridgeSVGBody(W2, H2, top, bottom, left, right, fid = null, bgc = PAPER) {
    const L = ridgeLines(W2, H2, top, bottom, left, right, fid),
      fillBg = bgc,
      ink = INK;
    return L.map(({ y0, pts }) => {
      const d = 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L');
      return `<path d="${d}L${pts.at(-1)[0].toFixed(1)},${(y0 + 2).toFixed(1)}L${pts[0][0].toFixed(1)},${(y0 + 2).toFixed(1)}Z" fill="${fillBg}" stroke="none"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round"/>`;
    }).join('');
  }
  async function ridgeScreen() {
    await app.sr.load(0);
    const r = root.getBoundingClientRect(),
      rm = room(r),
      top = rm.top + 70,
      bottom = rm.bottom + 10,
      [[ba, bb], [bc, bd]] = FB(),
      asp = ((bc - ba) * geo.KX) / (bd - bb),
      side = Math.max(20, (W - (H - top - bottom) * asp * 0.95) / 2);
    bg.attr('fill', PAPER);
    gShapes.html(ridgeSVGBody(W, H, top, bottom, side, side, focus));
    gLabels.html(
      `<text x="${W / 2}" y="${top - 64}" text-anchor="middle" class="ridget">${esc((focus ? nameOf(focus) : 'India').toUpperCase())}</text>`,
    );
  }
  function ridgeSVG(W2, H2, title = 'India', sub = '') {
    const s = W2 / 842;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}" height="${H2}" viewBox="0 0 ${W2} ${H2}"><rect width="${W2}" height="${H2}" fill="#f6f1e7"/>${ridgeSVGBody(W2, H2, H2 * 0.2, H2 * 0.08, W2 * 0.08, W2 * 0.08, null, '#f6f1e7')}
      <text x="${W2 / 2}" y="${H2 * 0.07}" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-weight="600" font-size="${56 * s}" letter-spacing="${14 * s}" fill="#2a1a21">${esc(title.toUpperCase())}</text>
      ${sub ? `<text x="${W2 / 2}" y="${H2 * 0.07 + 30 * s}" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-style="italic" font-size="${18 * s}" fill="#6a635a">${esc(sub)}</text>` : ''}
      <text x="${W2 / 2}" y="${H2 - H2 * 0.035}" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="${8 * s}" fill="#8f846f">Height along lines of latitude, inside India’s official outline. Heights: ~9 km grid. Made with Classic India.</text></svg>`;
  }

  // morph a state into a circle with the area of somewhere else (used by "How big is a state?")
  async function morphCompare(id, km2, label) {
    if (mode !== 'map' || reduced) return;
    const { flubber } = await lib();
    await new Promise(r0 => setTimeout(r0, 800));
    const t = I.t(),
      sxm = lo => t.x + t.k * I.wx(lo),
      sym = la => t.y + t.k * I.wz(la);
    const r = mainRing(id),
      step = Math.max(1, Math.ceil(r.length / 160)),
      a =
        'M' +
        r
          .filter((_, i) => i % step === 0)
          .map(([lo, la]) => `${sxm(lo).toFixed(1)},${sym(la).toFixed(1)}`)
          .join('L') +
        'Z';
    const c = d3.geoCentroid(I.feat[0].get(id)),
      rad = Math.sqrt(km2 / Math.PI) / (111.32 / t.k),
      b = circlePath(sxm(c[0]), sym(c[1]), rad, 64);
    const box = root.getBoundingClientRect();
    svg
      .attr('width', box.width)
      .attr('height', box.height)
      .attr('viewBox', `0 0 ${box.width} ${box.height}`)
      .style('display', null)
      .style('opacity', 1)
      .classed('ghost', true);
    bg.attr('fill', 'none');
    gShapes.selectAll('*').remove();
    gLabels.selectAll('*').remove();
    const p = gShapes.append('path').attr('d', a).attr('fill', 'rgba(194,24,91,.28)').attr('stroke', '#c2185b').attr('stroke-width', 2);
    await p
      .transition()
      .delay(250)
      .duration(1300)
      .ease(d3.easeCubicInOut)
      .attrTween('d', () => flubber.interpolate(a, b, { maxSegmentLength: 6 }))
      .end()
      .catch(() => {});
    gLabels.append('text').attr('x', sxm(c[0])).attr('y', sym(c[1])).attr('text-anchor', 'middle').attr('class', 'mlabel').text(label);
    await new Promise(r2 => setTimeout(r2, 1800));
    if (mode !== 'map') return;
    svg
      .transition()
      .duration(500)
      .style('opacity', 0)
      .on('end', () => {
        if (mode === 'map') {
          svg.style('display', 'none').classed('ghost', false);
          gShapes.selectAll('*').remove();
          gLabels.selectAll('*').remove();
          bg.attr('fill', PAPER);
        }
      });
  }
  // ---- raised: height bands stacked as terraces and tilted towards you, like a layered model seen from the south
  function raised() {
    const t = I.terrain.get(),
      B = t.bands(),
      r = root.getBoundingClientRect(),
      rm = room(r),
      sq = 0.58,
      cy = rm.top + (H - rm.top - rm.bottom) * 0.62,
      lift =
        ((H - rm.top - rm.bottom) * (focus ? 0.1 : 0.12)) /
        Math.max(1500, focus ? app.vfacts.helpers().stateStats().get(focus).max * 1.1 : 6000);
    const tr = v => `matrix(1,0,0,${sq},0,${(cy * (1 - sq) - v * lift).toFixed(1)})`,
      P = rings => rings.map(ring => 'M' + ring.map(([lo, la]) => `${sx(lo).toFixed(1)},${sy(la).toFixed(1)}`).join('L') + 'Z').join('');
    const fg = focus && I.feat[0].get(focus)?.geometry,
      border = P(fg ? (fg.type === 'Polygon' ? [fg.coordinates] : fg.coordinates).flat() : D.border),
      defs = `<defs><clipPath id="rclip"><path d="${border}" clip-rule="evenodd"/></clipPath></defs>`;
    let o = defs + `<path d="${border}" transform="${tr(0)}" fill="#cfc4b0" stroke="#2a1a21" stroke-width="1"/>`;
    let defs2 = '<defs>';
    const uses = [];
    B.forEach((b, i) => {
      const d = P(b.polys.flat()),
        prev = i ? B[i - 1].v : 0,
        th = Math.max(2.5, (b.v - prev) * lift),
        wall = d3.interpolateLab('#a8957a', '#6c5b48')(i / B.length),
        top = d3.rgb(t.tint(b.v + 1)).brighter(0.12);
      defs2 += `<path id="rb${i}" d="${d}" fill-rule="evenodd" clip-path="url(#rclip)"/>`;
      let u = `<g transform="${tr(b.v)}">`;
      for (let y = th; y > 0; y -= 1.2) u += `<use href="#rb${i}" fill="${wall}" transform="translate(0,${y.toFixed(1)})"/>`;
      u += `<use href="#rb${i}" fill="${top}" stroke="rgba(37,33,28,.4)" stroke-width=".5"/></g>`;
      uses.push(u);
    });
    o = o.replace('</defs>', defs2.slice(6) + '</defs>') + uses.join('');
    o += `<path d="${border}" transform="${tr(0)}" fill="none" stroke="#2a1a21" stroke-width="1.2"/>`;
    gShapes.html(o);
    gLabels.html(
      `<text x="28" y="${H - rm.bottom - 34}" class="rtitle">${esc(focus ? nameOf(focus) : 'India')}, raised</text><text x="28" y="${H - rm.bottom - 14}" class="rsub">Each step is a height band; heights exaggerated about ${Math.round((lift * 1000) / (T.k / 111.32))}×</text>`,
    );
  }

  // ---- transects: two cuts across India, north to south and along the Tropic of Cancer
  function transectSVG(W2, H2, title = 'India, in section', sub = 'Two cuts across the land') {
    const s = W2 / 842,
      m = { l: 70 * s, r: 40 * s };
    const cuts = [
      { n: 'North to south: Leh to Kanniyakumari', a: [77.58, 34.16], b: [77.54, 8.08] },
      { n: 'West to east along the Tropic of Cancer (23.44°N)', a: [68.75, 23.44], b: [93.3, 23.44] },
    ];
    const towns = (app.X.towns || []).filter(t => t[3] > 300000 || t[4]);
    let body = '';
    cuts.forEach((c, k) => {
      const top = H2 * (0.17 + k * 0.42),
        h = H2 * 0.27,
        n = 500,
        ip = d3.geoInterpolate(c.a, c.b),
        L = d3.geoDistance(c.a, c.b) * 6371;
      const pts = d3.range(n + 1).map(i => {
        const p = ip(i / n),
          inI = app.sr.idAt(0, p[0], p[1]) > 0;
        return { d: (L * i) / n, e: Math.max(0, geo.sampleE(p[0], p[1])), inI, st: inI ? app.sr.idAt(0, p[0], p[1]) : 0, p };
      });
      const emax = Math.max(
          1000,
          d3.max(pts, q => q.e),
        ),
        x = d3.scaleLinear([0, L], [m.l, W2 - m.r]),
        y = d3.scaleLinear([0, emax * 1.1], [top + h, top]).nice(),
        area = d3
          .area(
            q => x(q.d),
            top + h,
            q => y(q.e),
          )
          .curve(d3.curveMonotoneX);
      const gid = 'tg' + k,
        ym = y.domain()[1],
        stops = [7000, 5000, 3000, 1500, 800, 300, 0]
          .filter(v => v <= ym)
          .map(v => `<stop offset="${((1 - v / ym) * 100).toFixed(1)}%" stop-color="${I.terrain.get().tint(v)}"/>`)
          .join('');
      body += `<defs><linearGradient id="${gid}" x1="0" y1="${top}" x2="0" y2="${top + h}" gradientUnits="userSpaceOnUse">${stops}</linearGradient></defs>`;
      body += `<text x="${m.l}" y="${top - 16 * s}" font-family="EB Garamond,Georgia,serif" font-size="${17 * s}" font-weight="600" fill="#2a1a21">${esc(c.n)}</text>`;
      body += y
        .ticks(4)
        .map(
          v =>
            `<line x1="${m.l}" x2="${W2 - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e1d8" stroke-width="${0.7 * s}"/><text x="${m.l - 6 * s}" y="${y(v) + 3 * s}" text-anchor="end" font-family="Inter,Helvetica,sans-serif" font-size="${7.5 * s}" fill="#6a635a">${fmt(v)} m</text>`,
        )
        .join('');
      body += `<path d="${area(pts)}" fill="url(#${gid})" stroke="#2a1a21" stroke-width="${0.9 * s}"/>`;
      // outside India: hatched
      let run = null;
      pts.forEach((q, i) => {
        if (!q.inI && run == null) run = i;
        if ((q.inI || i === n) && run != null) {
          const x0 = x(pts[run].d),
            x1 = x(q.d);
          body += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${h}" fill="#fdf8f7" opacity=".82"/><text x="${(x0 + x1) / 2}" y="${top + h - 6 * s}" text-anchor="middle" font-family="Inter,sans-serif" font-size="${7 * s}" fill="#6a635a">outside India</text>`;
          run = null;
        }
      });
      // states under the profile
      let st = null,
        s0 = 0;
      const band = top + h + 6 * s;
      pts.forEach((q, i) => {
        if (q.st !== st || i === n) {
          if (st && i - s0 > 4) {
            const x0 = x(pts[s0].d),
              x1 = x(pts[i].d),
              nm = D.names[st - 1];
            body += `<rect x="${x0}" y="${band}" width="${x1 - x0}" height="${9 * s}" fill="${i % 2 ? '#e8dfcf' : '#ddd2bd'}"/>${x1 - x0 > nm.length * 4.2 * s ? `<text x="${(x0 + x1) / 2}" y="${band + 21 * s}" text-anchor="middle" font-family="Inter,sans-serif" font-size="${7 * s}" fill="#4a3c2e">${esc(nm)}</text>` : ''}`;
          }
          st = q.st;
          s0 = i;
        }
      });
      // towns near the line
      const placed = [];
      for (const t of [...towns].sort((p, q) => (q[3] || 0) - (p[3] || 0))) {
        let best = null;
        for (const q of pts) {
          const d = d3.geoDistance(q.p, [t[1], t[2]]) * 6371;
          if (d < 22 && (!best || d < best.dd)) best = { q, dd: d };
        }
        if (!best) continue;
        const X0 = x(best.q.d),
          Y0 = y(best.q.e),
          wl = t[0].length * 4.3 * s;
        if (X0 - wl / 2 < m.l || placed.some(([a, b]) => X0 + wl / 2 > a && X0 - wl / 2 < b)) continue;
        placed.push([X0 - wl / 2 - 4 * s, X0 + wl / 2 + 4 * s]);
        body += `<line x1="${X0}" x2="${X0}" y1="${Y0}" y2="${Y0 - 16 * s}" stroke="#2a1a21" stroke-width="${0.6 * s}"/><text x="${X0}" y="${Y0 - 19 * s}" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-style="italic" font-size="${8.5 * s}" fill="#2a1a21">${esc(t[0])}</text>`;
      }
      body += [0, 0.25, 0.5, 0.75, 1]
        .map(
          f =>
            `<text x="${x(L * f)}" y="${top + h + 34 * s}" text-anchor="middle" font-family="Inter,sans-serif" font-size="${7 * s}" fill="#6a635a">${fmt(Math.round((L * f) / 10) * 10)} km</text>`,
        )
        .join('');
      body += `<text x="${W2 - m.r}" y="${top - 16 * s}" text-anchor="end" font-family="Inter,sans-serif" font-size="${7.5 * s}" fill="#6a635a">${fmt(Math.round(L))} km · heights exaggerated about ${Math.round(L / (W2 - m.l - m.r) / (y.domain()[1] / 1000 / h))}×</text>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}" height="${H2}" viewBox="0 0 ${W2} ${H2}"><rect width="${W2}" height="${H2}" fill="#f6f1e7"/>
      <text x="${W2 / 2}" y="${H2 * 0.07}" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-weight="600" font-size="${44 * s}" fill="#2a1a21">${esc(title)}</text>
      <text x="${W2 / 2}" y="${H2 * 0.07 + 24 * s}" text-anchor="middle" font-family="EB Garamond,Georgia,serif" font-style="italic" font-size="${16 * s}" fill="#6a635a">${esc(sub)}</text>${body}
      <text x="${W2 / 2}" y="${H2 - H2 * 0.025}" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="${7.5 * s}" fill="#8f846f">Heights along straight lines, about 9 km averages, so peaks are lower than real. Towns within 22 km of each line. Made with Classic India.</text></svg>`;
  }

  // keep alt views in step with the window
  new ResizeObserver(() => {
    if (mode !== 'map') {
      const m = mode;
      mode = 'x';
      cur.clear();
      gShapes.selectAll('*').remove();
      show(m, true);
    }
  }).observe(root);
  bg.on('click', () => {
    if (mode === 'ridge') return;
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('#viewSw button[data-view]');
    if (b) {
      show(b.dataset.view);
      document.getElementById('layersPanel').hidden = true;
    }
  });
  addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && mode !== 'map' && !e.target.closest('input,select')) {
        show('map');
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  return {
    setRegion: s => {
      regionSet = s;
      gShapes.selectAll('path.st').attr('opacity', id => (s && !s.has(id) ? 0.25 : 1));
    },
    show,
    mode: () => mode,
    ridgeSVG,
    transectSVG,
    morphCompare,
    lib,
    setMetric: k => {
      metric = k;
    },
  };
}
