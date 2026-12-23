// Islands and Union Territories: a full page of small maps, one per Union Territory or island,
// side by side in a grid. Each is drawn on its own canvas, either fitted to its card or all at one scale.
import { fmt, esc } from '../core/stats.js';
import { MAP } from '../core/palette.js';

export function createUTs(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D } = app,
    $ = id => document.getElementById(id),
    R = 6371;
  // named islands, found by the polygon that contains each point
  const ISLANDS = [
    ['North Andaman', 92.95, 13.15, 'Andaman & Nicobar'],
    ['Middle Andaman', 92.85, 12.55, 'Andaman & Nicobar'],
    ['South Andaman', 92.68, 11.65, 'Andaman & Nicobar'],
    ['Baratang', 92.75, 12.1, 'Andaman & Nicobar'],
    ['Little Andaman', 92.5, 10.65, 'Andaman & Nicobar'],
    ['Swaraj Dweep (Havelock)', 93.0, 11.98, 'Andaman & Nicobar'],
    ['Rutland', 92.62, 11.43, 'Andaman & Nicobar'],
    ['Car Nicobar', 92.82, 9.17, 'Andaman & Nicobar'],
    ['Kamorta', 93.55, 8.05, 'Andaman & Nicobar'],
    ['Great Nicobar', 93.85, 7.0, 'Andaman & Nicobar'],
    ['Little Nicobar', 93.68, 7.33, 'Andaman & Nicobar'],
    ['Diu', 70.98, 20.72, 'Dadra and Nagar Haveli and Daman and Diu'],
    ['Salsette (Mumbai)', 72.88, 19.1, 'Maharashtra'],
    ['Pamban (Rameswaram)', 79.3, 9.28, 'Tamil Nadu'],
    ['Sagar', 88.1, 21.72, 'West Bengal'],
    ['Kavaratti', 72.64, 10.56, 'Lakshadweep'],
    ['Agatti', 72.18, 10.85, 'Lakshadweep'],
    ['Androth', 73.67, 10.81, 'Lakshadweep'],
  ];
  const polysOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
  const km2 = f => d3.geoArea(f) * R * R;
  let items = null;
  function build() {
    const H = app.vfacts.helpers(),
      byName = new Map(D.names.map((n, i) => [n, I.feat[0].get(i + 1)]));
    const uts = H.UTS.map(n => {
      const id = D.names.indexOf(n) + 1,
        f = byName.get(n),
        cen = H.CEN?.s.get(id),
        ec = app.econ?.ready() ? app.econ.stat(n) : null,
        cap = H.CAP?.[n];
      if (!f) return null;
      const area = I.facts(0, id)?.area || km2(f);
      return {
        kind: 'ut',
        name: n === 'Dadra and Nagar Haveli and Daman and Diu' ? 'Dadra & Nagar Haveli and Daman & Diu' : n,
        id,
        f,
        area,
        rows: [
          ['Land', `${fmt(Math.round(area / (area < 2000 ? 10 : 100)) * (area < 2000 ? 10 : 100))} km²`],
          cen ? ['People, 2011', cen.pop >= 1e6 ? (cen.pop / 1e6).toFixed(cen.pop < 1e7 ? 2 : 1) + ' million' : fmt(Math.round(cen.pop / 1000) * 1000)] : null,
          cap ? ['Capital', cap[0]] : null,
          ec ? ['Income per person', app.econ.rs(ec.pc)] : null,
          piecesText(f) ? ['Made of', piecesText(f)] : null,
        ].filter(Boolean),
        cap,
      };
    }).filter(Boolean);
    // islands: the polygon part under each named point
    const parts = [];
    for (const [i, f] of I.feat[0]) for (const p of polysOf(f.geometry)) parts.push({ st: i, g: { type: 'Polygon', coordinates: p } });
    const seen = new Map(),
      isl = [];
    for (const [n, lo, la, owner] of ISLANDS) {
      const hit = parts.find(q => d3.geoContains(q.g, [lo, la]));
      if (!hit) continue;
      // islands joined by narrow creeks are one shape on this map: give it every name it holds
      if (seen.has(hit)) {
        const it = seen.get(hit);
        it.names.push(n);
        it.name = it.names.every(x => /Andaman|Baratang|Rutland/.test(x)) && it.names.length > 2 ? 'Great Andaman' : it.names.join(' and ');
        it.rows[2] = ['Includes', it.names.join(', ')];
        continue;
      }
      const a = km2(hit.g);
      if (a > 20000) continue; // joined to the mainland on this map
      const rec = {
        kind: 'island',
        name: n,
        id: hit.st,
        f: { type: 'Feature', geometry: hit.g },
        area: a,
        rows: [
          ['Land', `${a < 10 ? a.toFixed(1) : fmt(Math.round(a / (a < 1000 ? 1 : 10)) * (a < 1000 ? 1 : 10))} km²`],
          ['Part of', owner],
        ],
        names: [n],
      };
      seen.set(hit, rec);
      isl.push(rec);
    }
    isl.sort((a, b) => b.area - a.area);
    return { uts, isl };
  }
  function piecesText(f) {
    const n = polysOf(f.geometry).filter(p => d3.geoArea({ type: 'Polygon', coordinates: p }) * R * R > 0.5).length;
    return n > 1 ? `${n} pieces of land` : '';
  }

  // ---------- drawing one card
  const niceKm = v => {
    const p = Math.pow(10, Math.floor(Math.log10(v))),
      m = v / p;
    return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
  };
  function paint(cv, it) {
    const dpr = Math.min(2, devicePixelRatio || 1),
      W = cv.clientWidth || 260,
      H = cv.clientHeight || 200;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = d3.geoCentroid(it.f),
      pr = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).translate([W / 2, H / 2]);
    // the shape fills its card, leaving the top-right corner for the locator
    pr.fitExtent(
        [
          [16, 16],
          [W - 60, H - 30],
        ],
        it.f,
      );
    // tiny islands are coarse on a simplified outline: never zoom past ~16 px per km, so they stay honest
    if (pr.scale() / R > 16) pr.scale(16 * R);
    const path = d3.geoPath(pr, g),
      sea = it.kind === 'island' || /Andaman|Lakshadweep|Puducherry|Daman/.test(it.name);
    g.fillStyle = sea ? MAP.sea : MAP.land;
    g.fillRect(0, 0, W, H);
    // the neighbours, faint, for context
    g.lineWidth = 0.8;
    for (const [id, f] of I.feat[0]) {
      if (it.kind === 'ut' && id === it.id) continue;
      g.beginPath();
      path(f);
      g.fillStyle = MAP.neighbour;
      g.fill();
      g.strokeStyle = '#ffffff';
      g.stroke();
    }
    g.beginPath();
    path(it.f);
    g.fillStyle = '#bf4a26';
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = '#7a2a17';
    g.stroke();
    // too small to see at this scale: ring it
    const [[x0, y0], [x1, y1]] = path.bounds(it.f);
    if (Math.max(x1 - x0, y1 - y0) < 8) {
      g.beginPath();
      g.arc((x0 + x1) / 2, (y0 + y1) / 2, 9, 0, Math.PI * 2);
      g.lineWidth = 1.6;
      g.strokeStyle = '#7a2a17';
      g.stroke();
    }
    if (it.cap) {
      const p = pr([it.cap[1], it.cap[2]]);
      if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) {
        g.beginPath();
        g.arc(p[0], p[1], 3.5, 0, Math.PI * 2);
        g.fillStyle = '#fff';
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = '#25211c';
        g.stroke();
      }
    }
    // where it is: a small India in the corner
    const lw = 44,
      lh = 48,
      lx = W - lw - 8,
      ly = 8,
      lp = d3.geoMercator().fitExtent(
        [
          [lx + 3, ly + 3],
          [lx + lw - 3, ly + lh - 3],
        ],
        { type: 'FeatureCollection', features: [...I.feat[0].values()] },
      ),
      lpath = d3.geoPath(lp, g);
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.beginPath();
    g.roundRect ? g.roundRect(lx, ly, lw, lh, 6) : g.rect(lx, ly, lw, lh);
    g.fill();
    g.beginPath();
    for (const f of I.feat[0].values()) lpath(f);
    g.fillStyle = '#d9cfbd';
    g.fill();
    const lc = lp(c);
    g.beginPath();
    g.arc(lc[0], lc[1], 3.2, 0, Math.PI * 2);
    g.fillStyle = '#bf4a26';
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = '#fff';
    g.stroke();
    // scale bar
    const ppk = pr.scale() / R,
      km = niceKm(Math.max(0.1, (W * 0.28) / ppk)),
      L = km * ppk;
    g.fillStyle = '#25211c';
    g.fillRect(12, H - 14, L, 2.5);
    g.font = '600 11px Inter, system-ui, sans-serif';
    g.fillText(`${km >= 1 ? fmt(km) : km} km`, 16 + L, H - 10);
  }

  // ---------- the page
  // one page, two sections: Union Territories, then islands grouped by where they are. No switches:
  // each card's map is fitted to it, and a bar under the name compares sizes within the section.
  let page = null;
  const groupOf = it =>
    /Lakshadweep/.test(it.rows.find(r => r[0] === 'Part of')?.[1] || '')
      ? 'Lakshadweep'
      : /Nicobar|Kamorta/.test(it.name) && !/Andaman/.test(it.name)
        ? 'Nicobar Islands'
        : /Andaman|Baratang|Havelock|Rutland/.test(it.name)
          ? 'Andaman Islands'
          : 'Near the mainland';
  const ISG = ['Andaman Islands', 'Nicobar Islands', 'Lakshadweep', 'Near the mainland'];
  async function open(which = 'ut') {
    await Promise.all([app.vfacts.preload?.(), app.sr.load(0), app.vfacts.helpers().loadCensus?.(), app.econ?.load()]);
    items = build();
    close(true);
    const U = items.uts,
      big = U.reduce((a, b) => (b.area > a.area ? b : a)),
      small = U.reduce((a, b) => (b.area < a.area ? b : a)),
      isl = items.isl,
      ib = isl[0],
      card = (it, max, ref) =>
        `<button class="utcard" data-k="${esc(it.name)}"><canvas role="img" aria-label="Map of ${esc(it.name)}"></canvas><span class="utn">${esc(it.name)}</span>
          <span class="utsz" title="Size compared with ${esc(ref)}"><s style="width:${Math.max(1.2, (it.area / max) * 100)}%"></s></span>
          <dl>${it.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></button>`,
      groups = ISG.map(g => [g, isl.filter(it => groupOf(it) === g)]).filter(q => q[1].length);
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="studio utpage" id="utPage" role="dialog" aria-modal="true" aria-label="Islands and Union Territories"><div class="stin">
        <header class="sttop"><button class="pill" id="utBack"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>Back<span class="stlong"> to the map</span></button><span class="stsp"></span>
          <nav class="utjump" aria-label="Sections"><a href="#utSecUT">Union Territories</a><a href="#utSecIsl">Islands</a></nav></header>
        <div class="mxhead"><p class="mxkick">Islands and Union Territories</p><h1>Union Territories and islands, side by side</h1><p class="mxsub">${U.length} Union Territories and the ${isl.length} largest islands. Each map is fitted to its card, with a scale bar and a small India showing where it is; the bar under each name compares sizes.</p></div>
        <section class="utsec" id="utSecUT"><div class="utsech"><h2>Union Territories</h2><p>${esc(big.name)} is ${fmt(Math.round(big.area / small.area))} times the size of ${esc(small.name)}. Bars compare each with ${esc(big.name)}.</p></div>
          <div class="utgrid">${U.map(it => card(it, big.area, big.name)).join('')}</div></section>
        <section class="utsec" id="utSecIsl"><div class="utsech"><h2>Islands</h2><p>The ${isl.length} largest named islands on this map. ${esc(ib.name)} is the biggest at ${fmt(Math.round(ib.area))} km². Bars compare each with ${esc(ib.name)}.</p></div>
          ${groups.map(([g, list]) => `<h3 class="utgh">${esc(g)} <small>${list.length}</small></h3><div class="utgrid">${list.map(it => card(it, ib.area, ib.name)).join('')}</div>`).join('')}</section>
        <footer class="mxfoot"><p>Outlines: Survey of India boundaries via DataMeet, simplified, so islands joined by narrow creeks show as one shape; areas measured on this map. People: Census of India 2011. Income: RBI Handbook of Statistics 2025-26 (2024-25). Tap a card to see it on the map.</p></footer>
      </div></div>`,
    );
    page = $('utPage');
    $('utBack').onclick = () => close();
    page.addEventListener('keydown', e => e.key === 'Escape' && close());
    page.querySelectorAll('.utjump a').forEach(
      a =>
        (a.onclick = e => {
          e.preventDefault();
          $(a.getAttribute('href').slice(1))?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        }),
    );
    const all = [...U, ...isl],
      cards = [...page.querySelectorAll('.utcard')];
    // paint cards as they come into view
    const io = new IntersectionObserver(
      es =>
        es.forEach(e => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          const it = all.find(x => x.name === e.target.dataset.k);
          if (it) paint(e.target.querySelector('canvas'), it);
        }),
      { root: page, rootMargin: '200px' },
    );
    cards.forEach(c => io.observe(c));
    cards.forEach(
      c =>
        (c.onclick = () => {
          const it = all.find(x => x.name === c.dataset.k);
          close();
          if (it.kind === 'ut') {
            I.select({ lay: 0, id: it.id });
            I.zoomFeat(it.f);
          } else {
            const [[a, b], [cc, d]] = d3.geoBounds(it.f);
            I.fitBounds(a, b, cc, d, 0.35);
            I.setMarks({ title: it.name, paths: [{ rings: polysOf(it.f.geometry).map(p => p[0]), color: '#bf4a26', w: 2.5 }], legend: [['#bf4a26', it.name]] });
          }
        }),
    );
    if (which === 'islands') requestAnimationFrame(() => $('utSecIsl')?.scrollIntoView({ block: 'start' }));
    $('utBack').focus();
    app.share?.set({ uts: which === 'islands' ? 'islands' : 'ut' });
  }
  function close(quiet) {
    $('utPage')?.remove();
    page = null;
    if (!quiet) app.share?.set(null);
  }
  return { open, close };
}
