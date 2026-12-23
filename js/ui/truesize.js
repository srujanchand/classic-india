// True size: drag any Indian place (or a country) across a world map and see its real size wherever it goes.
// Shapes move by turning them round the globe, so they keep their true area; on the Mercator view they swell
// towards the poles exactly as flat world maps do, on the equal-area view they stay honest everywhere.
// Countries: Natural Earth via world-atlas (data/world.topo.json, de facto boundaries); India: its official outline.
// Link: #truesize=key@lon,lat|key@lon,lat&v=merc|equal
import { fmt, esc } from '../core/stats.js';
import { MAP } from '../core/palette.js';
import { createTopo } from '../core/topo.js';

export function createTrueSize(app) {
  const d3 = window.d3,
    I = app.inspect,
    { X } = app,
    $ = id => document.getElementById(id),
    R2 = 6371.0088 ** 2,
    COL = ['#6a4fc9', '#d17d05', '#0a949c', '#8a3a2a'], // validated categorical order
    TXT = ['#4f38a3', '#8a5200', '#066b71', '#6e2c1f'], // darker text versions of the same hues
    NICE = {
      'United States of America': 'United States',
      'Dem. Rep. Congo': 'DR Congo',
      'Central African Rep.': 'Central African Republic',
      'Bosnia and Herz.': 'Bosnia and Herzegovina',
      'Dominican Rep.': 'Dominican Republic',
      'Eq. Guinea': 'Equatorial Guinea',
      'S. Sudan': 'South Sudan',
      'Solomon Is.': 'Solomon Islands',
      'Falkland Is.': 'Falkland Islands',
      'Fr. S. Antarctic Lands': 'French Southern Lands',
      'N. Cyprus': 'Northern Cyprus',
      'W. Sahara': 'Western Sahara',
      eSwatini: 'Eswatini',
      Macedonia: 'North Macedonia',
      'Faeroe Is.': 'Faroe Islands',
      'Cayman Is.': 'Cayman Islands',
      'Marshall Is.': 'Marshall Islands',
      'Cook Is.': 'Cook Islands',
      'St. Vin. and Gren.': 'St Vincent and the Grenadines',
      'Antigua and Barb.': 'Antigua and Barbuda',
      'Br. Indian Ocean Ter.': 'British Indian Ocean Territory',
      'Heard I. and McDonald Is.': 'Heard and McDonald Islands',
      'S. Geo. and the Is.': 'South Georgia',
      'Turks and Caicos Is.': 'Turks and Caicos',
      'U.S. Virgin Is.': 'US Virgin Islands',
      'British Virgin Is.': 'British Virgin Islands',
      'N. Mariana Is.': 'Northern Mariana Islands',
      'Wallis and Futuna Is.': 'Wallis and Futuna',
      'Fr. Polynesia': 'French Polynesia',
      'St. Pierre and Miquelon': 'St Pierre and Miquelon',
      'São Tomé and Principe': 'São Tomé and Príncipe',
      'Ashmore and Cartier Is.': 'Ashmore and Cartier Islands',
      'Indian Ocean Ter.': 'Australian Indian Ocean Territories',
      'Siachen Glacier': null, // left out: drawn inside India's official outline
    };
  let W = null, // world data, loaded on first open
    T = null; // the page's state

  // round an area sensibly for its size: 1,480 · 38,900 · 343,000
  const kmr = a => fmt(a < 10000 ? Math.round(a / 10) * 10 : a < 100000 ? Math.round(a / 100) * 100 : Math.round(a / 1000) * 1000);
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // d3 wants outer rings clockwise; flip any shape that would otherwise cover the rest of the globe
  function fix(f) {
    if (d3.geoArea(f) > 2 * Math.PI) {
      const g = f.geometry;
      if (g.type === 'Polygon') g.coordinates = g.coordinates.map(r => r.slice().reverse());
      else g.coordinates = g.coordinates.map(p => p.map(r => r.slice().reverse()));
    }
    return f;
  }
  // state borders inside India, each drawn once (from the map's own TopoJSON)
  function topoStates() {
    const tp = app.topo;
    if (tp?.mesh) {
      try {
        return tp.mesh('states', (a, b) => a !== b);
      } catch (e) {}
    }
    return [];
  }
  async function load() {
    if (W) return W;
    const C = app.compare.parts();
    const [t] = await Promise.all([fetch('data/world.topo.json').then(r => r.json()), C.prep(), I.districts()]);
    const topo = createTopo(t),
      countries = topo
        .features('countries')
        .filter(f => f.geometry && NICE[f.properties.n] !== null)
        .map(f => {
          const n = NICE[f.properties.n] || f.properties.n;
          const ff = fix({ type: 'Feature', properties: { n }, geometry: f.geometry });
          return { k: 'w:' + slug(n), n, f: ff, area: d3.geoArea(ff) * R2, c: d3.geoCentroid(ff), bb: d3.geoBounds(ff) };
        });
    // India from its official outline: every state's polygons together, and the outer border as lines
    const ids = app.D.names.map((_, i) => i + 1).filter(id => I.feat[0]?.get(id)),
      polys = ids.flatMap(id => {
        const g = I.feat[0].get(id).geometry;
        return g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      }),
      india = fix({ type: 'Feature', properties: { n: 'India' }, geometry: { type: 'MultiPolygon', coordinates: polys } }),
      border = { type: 'MultiLineString', coordinates: app.regions.stats(ids).outline };
    const inner = { type: 'MultiLineString', coordinates: topoStates() },
      states = ids.map(id => ({ id, n: app.D.names[id - 1], f: I.feat[0].get(id), area: I.facts(0, id)?.area || 0 })).map(st => ({ ...st, c: d3.geoCentroid(st.f) }));
    W = { countries, byKey: new Map(countries.map(c => [c.k, c])), india, border, inner, states, indiaArea: ids.reduce((s, id) => s + (I.facts(0, id)?.area || 0), 0), labels: countries.filter(c => c.area > 60000).sort((a, b) => b.area - a.area) };
    return W;
  }

  // ---------- the things you can drag
  function shapeOf(k) {
    const C = app.compare.parts();
    if (k === 'in') return { k, n: 'India', f: W.india, edge: W.border.coordinates, area: W.indiaArea, kind: 'Country' };
    if (String(k).startsWith('w:')) {
      const c = W.byKey.get(k);
      return c && { k, n: c.n, f: c.f, area: c.area, kind: 'Country' };
    }
    const it = C.item(k);
    if (!it || it.type === 'city') return null;
    let coords;
    if (it.type === 'state' || it.type === 'zone')
      coords = it.ids.flatMap(id => {
        const g = I.feat[0]?.get(id)?.geometry;
        return !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      });
    else if (it.type === 'district') {
      const g = I.feat[1]?.get(it.id)?.geometry;
      coords = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    } else if (it.type === 'radius') {
      const c = d3.geoCircle().center([it.lo, it.la]).radius(it.km / 111.32)();
      coords = [c.coordinates];
    } else if (it.type === 'area') coords = [[[...it.poly, it.poly[0]]]];
    if (!coords?.length) return null;
    const f = fix({ type: 'Feature', properties: { n: it.name }, geometry: { type: 'MultiPolygon', coordinates: coords } }),
      area = it.type === 'state' && it.ids.length === 1 ? I.facts(0, it.ids[0])?.area : it.type === 'district' ? I.facts(1, it.id)?.area : null;
    const edge = it.type === 'zone' || (it.type === 'state' && it.ids.length > 1) ? app.regions.stats(it.ids).outline : null;
    return { k, n: it.name, f, edge, area: area || d3.geoArea(f) * R2, kind: C.TYPE[it.type] || 'Place' };
  }
  // move a shape so its centre goes from `from` to `to`, by turning it round the globe (area stays true)
  function movedFeature(sh) {
    if (sh._at && sh._at[0] === sh.at[0] && sh._at[1] === sh.at[1]) return sh._m;
    const ra = d3.geoRotation([-sh.home[0], -sh.home[1]]),
      rb = d3.geoRotation([-sh.at[0], -sh.at[1]]),
      tf = p => rb.invert(ra(p)),
      g = sh.f.geometry,
      c = g.type === 'Polygon' ? g.coordinates.map(r => r.map(tf)) : g.coordinates.map(p => p.map(r => r.map(tf)));
    sh._at = [...sh.at];
    sh._m = { type: 'Feature', properties: {}, geometry: { type: g.type, coordinates: c } };
    sh._e = sh.edge ? { type: 'MultiLineString', coordinates: sh.edge.map(l => l.map(tf)) } : null;
    return sh._m;
  }
  function add(k, at) {
    if (T.shapes.length >= 4) T.shapes.shift();
    if (T.shapes.some(s => s.k === k)) T.shapes = T.shapes.filter(s => s.k !== k);
    const sh = shapeOf(k);
    if (!sh) return null;
    sh.home = d3.geoCentroid(sh.f);
    sh.at = at ? [...at] : [...sh.home];
    T.shapes.push(sh);
    recolour();
    return sh;
  }
  const recolour = () => T.shapes.forEach((s, i) => ((s.col = COL[i]), (s.txt = TXT[i])));

  // ---------- reading: how big, like which country, over which country
  const FAMILIAR = new Set(['United Kingdom', 'Germany', 'France', 'Italy', 'Spain', 'Portugal', 'Netherlands', 'Belgium', 'Switzerland', 'Austria', 'Ireland', 'Greece', 'Denmark', 'Sweden', 'Norway', 'Finland', 'Poland', 'Japan', 'South Korea', 'China', 'Russia', 'United States', 'Canada', 'Mexico', 'Brazil', 'Argentina', 'Australia', 'New Zealand', 'Pakistan', 'Bangladesh', 'Nepal', 'Sri Lanka', 'Bhutan', 'Myanmar', 'Afghanistan', 'Iran', 'Turkey', 'Saudi Arabia', 'Egypt', 'Kenya', 'South Africa', 'Nigeria', 'Indonesia', 'Malaysia', 'Thailand', 'Vietnam', 'Philippines', 'Israel', 'Ukraine', 'Kazakhstan', 'Mongolia']);
  const the = n => (/^(United |Netherlands|Philippines|Bahamas|Gambia|DR Congo|Central African|Dominican|Maldives|Czech Republic|.* Islands$)/.test(n) ? 'the ' + n : n);
  // quick test before the exact one; boxes that cross the date line wrap round
  const inBox = (bb, p) => p[1] >= bb[0][1] - 0.5 && p[1] <= bb[1][1] + 0.5 && (bb[0][0] <= bb[1][0] ? p[0] >= bb[0][0] - 0.5 && p[0] <= bb[1][0] + 0.5 : p[0] >= bb[0][0] - 0.5 || p[0] <= bb[1][0] + 0.5);
  const closest = (list, a) => list.reduce((b, c) => (Math.abs(Math.log(c.area / a)) < Math.abs(Math.log(b.area / a)) ? c : b));
  function readout(sh) {
    const own = String(sh.k).startsWith('w:') ? sh.k : null,
      pool = W.countries.filter(c => c.k !== own),
      fam = closest(pool.filter(c => FAMILIAR.has(c.n)), sh.area),
      like = Math.abs(Math.log(fam.area / sh.area)) < Math.log(1.25) ? fam : closest(pool, sh.area),
      at = sh.at,
      atHome = Math.abs(at[0] - sh.home[0]) < 0.3 && Math.abs(at[1] - sh.home[1]) < 0.3,
      stI = d3.geoContains(W.india, at) && app.sr.ready(0) ? app.sr.idAt(0, at[0], at[1]) : 0,
      over = d3.geoContains(W.india, at) ? (stI && I.facts(0, stI)?.area ? { n: app.D.names[stI - 1], area: I.facts(0, stI).area } : { n: 'India', area: W.indiaArea }) : W.countries.find(c => inBox(c.bb, at) && d3.geoContains(c.f, at)),
      r = over ? sh.area / over.area : 0;
    const x = v => (v < 10 ? v.toFixed(1) : fmt(Math.round(v)));
    let where = atHome ? 'At its real place.' : !over ? 'Now over the sea.' : over.n === sh.n ? `Over ${the(over.n)}.` : r >= 1 ? `Now over ${the(over.n)}: ${x(r)} times its size.` : `Now over ${the(over.n)}: ${Math.round(r * 100)}% of its size, so it fits about ${x(1 / r)} times.`;
    const look = T.view === 'merc' && !atHome ? (Math.cos((sh.home[1] * Math.PI) / 180) / Math.cos((at[1] * Math.PI) / 180)) ** 2 : 1,
      stretch = Math.abs(look - 1) < 0.04 ? '' : look > 1 ? `On this map it looks ${look < 10 ? look.toFixed(1) : Math.round(look)}× bigger than at its real place (Mercator stretch); its true size hasn't changed.` : `On this map it looks ${Math.round((1 - look) * 100)}% smaller than at its real place (Mercator stretch); its true size hasn't changed.`,
      short = !over || atHome ? '' : over.n === sh.n ? '' : r >= 1 ? `${x(r)}× ${over.n}` : `${Math.round(r * 100)}% of ${over.n}`;
    return { stretch, short, area: `${kmr(sh.area)} km²`, like: `About the size of ${the(like.n)} (${kmr(like.area)} km²)`, where };
  }

  // ---------- drawing
  function fitBase() {
    const w = T.cv.clientWidth,
      h = T.cv.clientHeight;
    const p = T.view === 'merc' ? d3.geoMercator() : d3.geoEqualEarth();
    if (T.view === 'merc') p.fitExtent([[8, 8], [w - 8, h - 8]], { type: 'MultiPoint', coordinates: [[-170, -56], [170, 78]] });
    else p.fitExtent([[8, 8], [w - 8, h - 8]], { type: 'Sphere' });
    T.base = { s: p.scale(), t: p.translate() };
    T.proj = p;
    applyZoom();
  }
  function applyZoom() {
    const z = T.z || d3.zoomIdentity;
    T.proj.scale(T.base.s * z.k).translate([z.x + T.base.t[0] * z.k, z.y + T.base.t[1] * z.k]);
    if (T.view === 'merc') T.proj.clipExtent(null);
    T.bg = null;
  }
  function background(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d'),
      path = d3.geoPath(T.proj, g);
    g.scale(dpr, dpr);
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = MAP.sea;
    if (T.view === 'merc') g.fillRect(0, 0, w, h);
    else {
      g.beginPath();
      path({ type: 'Sphere' });
      g.fill();
    }
    g.beginPath();
    path(d3.geoGraticule10());
    g.strokeStyle = 'rgba(29,78,137,.12)';
    g.lineWidth = 0.6;
    g.stroke();
    g.beginPath();
    for (const c2 of W.countries) path(c2.f);
    g.fillStyle = MAP.neighbour;
    g.fill();
    g.strokeStyle = '#cfd2d8';
    g.lineWidth = 0.6;
    g.stroke();
    g.beginPath();
    path(W.india);
    g.fillStyle = MAP.land;
    g.fill();
    const zk = T.z?.k || 1;
    if (W.inner.coordinates.length) {
      g.beginPath();
      path(W.inner);
      g.strokeStyle = zk > 2.2 ? 'rgba(110,114,124,.75)' : 'rgba(110,114,124,.35)';
      g.lineWidth = zk > 2.2 ? 0.8 : 0.5;
      g.stroke();
    }
    g.beginPath();
    path(W.border);
    g.strokeStyle = MAP.ink;
    g.lineWidth = 0.9;
    g.stroke();
    // country names where there's room
    const taken = [];
    g.font = '500 11px Inter,system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const c2 of [...W.labels, ...(zk > 2.2 ? W.states : [])]) {
      const p = T.proj(c2.c);
      if (!p || p[0] < 0 || p[1] < 0 || p[0] > w || p[1] > h) continue;
      const pa = c2.f ? path.area(c2.f) : 1e9;
      const tw = g.measureText(c2.n).width;
      if (pa < tw * 40) continue;
      const box = [p[0] - tw / 2 - 3, p[1] - 8, p[0] + tw / 2 + 3, p[1] + 8];
      if (taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      taken.push(box);
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,255,.9)';
      g.strokeText(c2.n, p[0], p[1]);
      g.fillStyle = '#63636b';
      g.fillText(c2.n, p[0], p[1]);
    }
    return c;
  }
  function paint() {
    if (!T) return;
    const cv = T.cv,
      w = cv.clientWidth,
      h = cv.clientHeight,
      dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      T.bg = null;
    }
    T.bg ??= background(w, h, dpr);
    const g = cv.getContext('2d'),
      path = d3.geoPath(T.proj, g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(T.bg, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const sh of T.shapes) {
      // where it really is: a dashed ghost
      if (Math.abs(sh.at[0] - sh.home[0]) > 0.3 || Math.abs(sh.at[1] - sh.home[1]) > 0.3) {
        g.beginPath();
        path(sh.edge ? { type: 'MultiLineString', coordinates: sh.edge } : sh.f);
        g.setLineDash([4, 3]);
        g.strokeStyle = sh.col;
        g.lineWidth = 1.2;
        g.stroke();
        g.setLineDash([]);
      }
      const m = movedFeature(sh);
      g.beginPath();
      path(m);
      g.globalAlpha = 0.38;
      g.fillStyle = sh.col;
      g.fill('evenodd');
      g.globalAlpha = 1;
      if (sh._e) {
        g.beginPath();
        path(sh._e);
      }
      g.lineWidth = T.drag === sh ? 3 : 2;
      g.strokeStyle = sh.col;
      g.stroke();
    }
    // names on the shapes
    g.font = '600 12.5px Inter,system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const used = [];
    for (const sh of T.shapes) {
      const p = T.proj(sh.at);
      if (!p) continue;
      const tw = g.measureText(sh.n).width;
      let y = p[1];
      // names of shapes sitting on top of each other go one under the other
      while (used.some(b => Math.abs(b[1] - y) < 16 && Math.abs(b[0] - p[0]) < (b[2] + tw) / 2 + 4)) y += 17;
      used.push([p[0], y, tw]);
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(255,255,255,.92)';
      g.strokeText(sh.n, p[0], y);
      g.fillStyle = sh.txt;
      g.fillText(sh.n, p[0], y);
      if (T.drag === sh) {
        const t2 = readout(sh).short;
        if (t2) {
          g.font = '600 12px Inter,system-ui,sans-serif';
          const w2 = g.measureText(t2).width + 14;
          g.fillStyle = 'rgba(24,24,27,.88)';
          g.beginPath();
          g.roundRect(p[0] - w2 / 2, y + 10, w2, 20, 10);
          g.fill();
          g.fillStyle = '#fff';
          g.fillText(t2, p[0], y + 20);
          used.push([p[0], y + 20, w2]);
          g.font = '600 12.5px Inter,system-ui,sans-serif';
        }
      }
    }
  }
  let raf = 0;
  const draw = () => raf || (raf = requestAnimationFrame(() => ((raf = 0), paint())));

  // ---------- panel
  function chipsHTML() {
    if (!T.shapes.length) return '<p class="note">Add a place or a country, then drag it on the map.</p>';
    return T.shapes
      .map((sh, i) => {
        const r = readout(sh);
        return `<div class="tsc" style="--c:${sh.col};--t:${sh.txt}" tabindex="0" data-i="${i}" aria-label="${esc(sh.n)}. ${esc(r.area)}. ${esc(r.like)}. ${esc(r.where)} Use the arrow keys to move it."><div class="tsch"><i></i><b>${esc(sh.n)}</b><small>${esc(sh.kind)}</small><button class="ib" data-home="${i}" aria-label="Send ${esc(sh.n)} back to its real place" title="Back to its real place">⟲</button><button class="ib" data-del="${i}" aria-label="Remove ${esc(sh.n)}" title="Remove">×</button></div><p class="tsa">${esc(r.area)}</p><p>${esc(r.like)}</p><p class="tsw">${esc(r.where)}</p>${r.stretch ? `<p class="tss">${esc(r.stretch)}</p>` : ''}</div>`;
      })
      .join('');
  }
  const IPICKS = [
    ['Kerala in Rajasthan', () => [[stateKey('Rajasthan')], [stateKey('Kerala'), T.home(stateKey('Rajasthan'))]]],
    ['Goa on Delhi', () => [[stateKey('Delhi')], [stateKey('Goa'), T.home(stateKey('Delhi'))]]],
    ['Uttar Pradesh on Tamil Nadu', () => [[stateKey('Tamil Nadu')], [stateKey('Uttar Pradesh'), T.home(stateKey('Tamil Nadu'))]]],
    ['Bihar in Madhya Pradesh', () => [[stateKey('Madhya Pradesh')], [stateKey('Bihar'), T.home(stateKey('Madhya Pradesh'))]]],
    ['Sikkim on Kerala', () => [[stateKey('Kerala')], [stateKey('Sikkim'), T.home(stateKey('Kerala'))]]],
  ];
  const PICKS = [
    ['India over Europe', () => [['in', [15, 51]]]],
    ['India over the USA', () => [['in', [-98, 39]]]],
    ['Greenland meets India', () => [['in'], ['w:greenland', [80, 21]]]],
    ['Rajasthan on Germany', () => [[stateKey('Rajasthan'), W.byKey.get('w:germany')?.c]]],
    ['The UK on Uttar Pradesh', () => [[stateKey('Uttar Pradesh')], ['w:united-kingdom', T.home(stateKey('Uttar Pradesh'))]]],
    ['Kerala on the Netherlands', () => [[stateKey('Kerala'), W.byKey.get('w:netherlands')?.c]]],
    ['Maharashtra in France', () => [[stateKey('Maharashtra'), [2.4, 46.6]]]],
  ];
  const stateKey = n => app.D.names.indexOf(n) + 1 || null;
  function panelHTML() {
    return `<div class="tsadd"><label for="tsq">Add a place or a country</label><div class="stfind"><input id="tsq" type="search" role="combobox" aria-expanded="false" aria-controls="tsl" aria-autocomplete="list" autocomplete="off" placeholder="e.g. Rajasthan, Pune, Japan"><ul id="tsl" role="listbox" aria-label="Matches" hidden></ul></div></div>
      <div class="tschips" id="tsChips" aria-live="polite">${chipsHTML()}</div>
      <div class="tspicks"><p class="stgrp">Within India</p><div class="stchips">${IPICKS.map((p, i) => `<button class="pill" data-ipick="${i}">${esc(p[0])}</button>`).join('')}<button class="pill" id="tsSurpriseIn">Surprise me</button></div></div>
      <div class="tspicks"><p class="stgrp">Around the world</p><div class="stchips">${PICKS.map((p, i) => `<button class="pill" data-pick="${i}">${esc(p[0])}</button>`).join('')}<button class="pill" id="tsSurprise">Surprise me</button></div></div>
      <p class="note">Shapes move by turning round the globe, so their size stays true. On the Mercator view (the usual web map), land near the poles is drawn far too big: watch a shape swell as you drag it north. The equal-area view keeps every size honest. Countries: Natural Earth (de facto borders). India: its official outline.</p>`;
  }
  function renderPanel() {
    $('tsChips').innerHTML = chipsHTML();
    $('tsChips')
      .querySelectorAll('[data-del]')
      .forEach(b => (b.onclick = e => (e.stopPropagation(), T.shapes.splice(+b.dataset.del, 1), recolour(), changed())));
    $('tsChips')
      .querySelectorAll('[data-home]')
      .forEach(b => (b.onclick = e => {
        e.stopPropagation();
        const sh = T.shapes[+b.dataset.home];
        sh.at = [...sh.home];
        changed();
      }));
    $('tsChips')
      .querySelectorAll('.tsc')
      .forEach(el =>
        el.addEventListener('keydown', e => {
          const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] }[e.key];
          if (!d) return;
          e.preventDefault();
          const sh = T.shapes[+el.dataset.i];
          sh.at = [((sh.at[0] + d[0] + 540) % 360) - 180, Math.max(-75, Math.min(80, sh.at[1] + d[1]))];
          changed(el.dataset.i);
        }),
      );
  }
  let rt = 0,
    lastPanel = 0;
  function changed(focusI) {
    draw();
    const run = () => {
      rt = 0;
      if (!T) return;
      lastPanel = performance.now();
      renderPanel();
      if (focusI != null) $('tsChips').querySelector(`.tsc[data-i="${focusI}"]`)?.focus();
      if (!T.drag) app.share.set(linkState());
    };
    if (!T.drag) {
      clearTimeout(rt);
      return run();
    }
    // while dragging: refresh the readout about ten times a second, without waiting for the drag to stop
    if (!rt) rt = setTimeout(run, Math.max(0, 100 - (performance.now() - lastPanel)));
  }
  const linkState = () => ({ truesize: T.shapes.map(s => `${s.k}@${s.at[0].toFixed(2)},${s.at[1].toFixed(2)}`).join('|') || '-', v: T.view });

  function bindSearch() {
    const q = $('tsq'),
      ul = $('tsl'),
      C = app.compare.parts();
    let hits = [],
      cur = -1;
    const find = s => {
      const t = s.trim().toLowerCase();
      if (!t) return [];
      const ind = 'india'.startsWith(t) ? [{ k: 'in', n: 'India', sub: 'Official outline', t: 'Country' }] : [];
      const ours = C.find(s).filter(x => x.t !== 'City');
      const cs = W.countries
        .filter(c => c.n.toLowerCase().includes(t))
        .sort((a, b) => a.n.toLowerCase().indexOf(t) - b.n.toLowerCase().indexOf(t) || b.area - a.area)
        .slice(0, 6)
        .map(c => ({ k: c.k, n: c.n, sub: `${kmr(c.area)} km²`, t: 'Country' }));
      return [...ind, ...ours.slice(0, 7), ...cs].slice(0, 12);
    };
    const show = () => {
      if (!hits.length) cur = -1;
      ul.innerHTML = hits.map((x, j) => `<li role="option" id="tso${j}" aria-selected="${j === cur}" data-j="${j}"><span class="qt k${esc(x.t)}">${esc(x.t)}</span><b>${esc(x.n)}</b><small>${esc(x.sub || '')}</small></li>`).join('');
      ul.hidden = !hits.length;
      q.setAttribute('aria-expanded', String(!!hits.length));
      cur >= 0 ? q.setAttribute('aria-activedescendant', 'tso' + cur) : q.removeAttribute('aria-activedescendant');
    };
    const choose = x => {
      if (!x) return;
      const sh = add(x.k);
      if (!sh) return;
      q.value = '';
      hits = [];
      show();
      focusOn(sh);
      changed();
    };
    q.oninput = () => {
      hits = find(q.value);
      cur = hits.length ? 0 : -1;
      show();
    };
    q.onkeydown = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (hits.length) cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
        show();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        choose(hits[cur]);
      } else if (e.key === 'Escape') {
        hits = [];
        show();
        e.stopPropagation();
      }
    };
    ul.onpointerdown = e => {
      const li = e.target.closest('li[data-j]');
      if (li) {
        e.preventDefault();
        choose(hits[+li.dataset.j]);
      }
    };
    q.onblur = () => setTimeout(() => ul.isConnected && ((hits = []), show()), 150);
  }
  // keep a newly added shape in view
  function focusOn(sh) {
    const p = T.proj(sh.at),
      w = T.cv.clientWidth,
      h = T.cv.clientHeight;
    if (p && p[0] > 40 && p[1] > 40 && p[0] < w - 40 && p[1] < h - 40) return;
    resetView();
  }
  function resetView() {
    T.z = d3.zoomIdentity;
    d3.select(T.cv).call(T.zoom.transform, d3.zoomIdentity);
  }
  // zoom so every shape, where it is now and where it really is, fits on screen
  function fitShapes() {
    if (!T.shapes.length) return resetView();
    const w = T.cv.clientWidth,
      h = T.cv.clientHeight,
      p0 = d3.geoPath(T.proj.scale(T.base.s).translate(T.base.t)),
      ok = b => b.flat().every(Number.isFinite),
      box = list => [d3.min(list, b => b[0][0]), d3.min(list, b => b[0][1]), d3.max(list, b => b[1][0]), d3.max(list, b => b[1][1])],
      areaOf = b => Math.max(1, (b[2] - b[0]) * (b[3] - b[1])),
      now = box(T.shapes.map(sh => p0.bounds(movedFeature(sh))).filter(ok)),
      all = box(T.shapes.flatMap(sh => [p0.bounds(movedFeature(sh)), p0.bounds(sh.f)]).filter(ok)),
      // include where shapes really are only if that doesn't make the view far bigger than the shapes themselves
      use = areaOf(all) <= 12 * areaOf(now) ? all : now,
      bs = [[[use[0], use[1]], [use[2], use[3]]]],
      x0 = d3.min(bs, b => b[0][0]),
      y0 = d3.min(bs, b => b[0][1]),
      x1 = d3.max(bs, b => b[1][0]),
      y1 = d3.max(bs, b => b[1][1]),
      k = Math.max(1, Math.min(55, 0.82 * Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0)))),
      t = d3.zoomIdentity.translate(w / 2 - (k * (x0 + x1)) / 2, h / 2 - (k * (y0 + y1)) / 2).scale(k);
    T.z = t;
    d3.select(T.cv).call(T.zoom.transform, t);
  }
  function scene(list) {
    T.shapes = [];
    for (const [k, at] of list) if (k != null) add(k, at || undefined);
    fitShapes();
    changed();
  }
  function surpriseIn() {
    const st = W.states.filter(x => x.area > 3000),
      a = st[Math.floor(Math.random() * st.length)],
      bigger = st.filter(x => x.area > a.area * 1.5),
      b = bigger.length ? bigger[Math.floor(Math.random() * bigger.length)] : st.find(x => x !== a);
    scene([[b.id], [a.id, b.c]]);
  }
  function fitIndia() {
    const w = T.cv.clientWidth,
      h = T.cv.clientHeight,
      p0 = d3.geoPath(T.proj.scale(T.base.s).translate(T.base.t)),
      [[x0, y0], [x1, y1]] = p0.bounds(W.india),
      k = Math.max(1, Math.min(12, 0.9 * Math.min(w / (x1 - x0), h / (y1 - y0)))),
      t = d3.zoomIdentity.translate(w / 2 - (k * (x0 + x1)) / 2, h / 2 - (k * (y0 + y1)) / 2).scale(k);
    T.z = t;
    d3.select(T.cv).call(T.zoom.transform, t);
  }
  function surprise() {
    const ids = app.D.names.map((_, i) => i + 1).filter(id => (I.facts(0, id)?.area || 0) > 20000),
      id = ids[Math.floor(Math.random() * ids.length)],
      a = I.facts(0, id).area,
      near = W.countries
        .filter(c => c.area > a * 0.6 && c.area < a * 1.6 && Math.abs(c.c[1]) < 65)
        .sort(() => Math.random() - 0.5)[0] || W.countries.reduce((b, c) => (Math.abs(Math.log(c.area / a)) < Math.abs(Math.log(b.area / a)) ? c : b));
    scene([[id, near.c]]);
  }

  // ---------- dragging
  function hit(e) {
    const r = T.cv.getBoundingClientRect(),
      ll = T.proj.invert([e.clientX - r.left, e.clientY - r.top]);
    if (!ll) return null;
    for (let i = T.shapes.length - 1; i >= 0; i--) if (d3.geoContains(movedFeature(T.shapes[i]), ll)) return { sh: T.shapes[i], ll };
    return null;
  }
  function bindMap() {
    const cv = T.cv;
    T.zoom = d3
      .zoom()
      .scaleExtent([0.7, 60])
      .filter(e => (e.type === 'wheel' || e.type === 'dblclick' || !hit(e)) && !e.button && !(e.ctrlKey && e.type !== 'wheel'))
      .on('zoom', e => {
        T.z = e.transform;
        applyZoom();
        draw();
      });
    d3.select(cv).call(T.zoom).on('dblclick.zoom', null);
    cv.addEventListener('pointerdown', e => {
      const h = hit(e);
      if (!h) return;
      T.drag = h.sh;
      T.grab = { ll: h.ll, at: [...h.sh.at] };
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = 'grabbing';
      // bring it to the front
      T.shapes = [...T.shapes.filter(s => s !== h.sh), h.sh];
      recolour();
      draw();
    });
    cv.addEventListener('pointermove', e => {
      if (!T.drag) {
        cv.style.cursor = hit(e) ? 'grab' : '';
        return;
      }
      const r = cv.getBoundingClientRect(),
        ll = T.proj.invert([e.clientX - r.left, e.clientY - r.top]);
      if (!ll) return;
      const sh = T.drag;
      sh.at = [((T.grab.at[0] + (ll[0] - T.grab.ll[0]) + 540) % 360) - 180, Math.max(-75, Math.min(80, T.grab.at[1] + (ll[1] - T.grab.ll[1])))];
      changed();
    });
    const up = () => {
      if (!T?.drag) return;
      T.drag = null;
      cv.style.cursor = '';
      changed();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    T.ro = new ResizeObserver(() => T && (fitBase(), draw()));
    T.ro.observe(cv.parentElement);
  }

  // ---------- picture
  function saveImage() {
    paint();
    const src = T.cv,
      w = src.width,
      h = src.height,
      u = w / src.clientWidth, // device pixels per CSS pixel
      head = 120 * u,
      foot = (64 + T.shapes.length * 26) * u,
      c = document.createElement('canvas');
    c.width = w;
    c.height = Math.round(h + head + foot);
    const g = c.getContext('2d'),
      sans = 'Inter, system-ui, sans-serif';
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, 0, head);
    g.scale(u, u);
    const W0 = w / u,
      s0 = T.shapes[T.shapes.length - 1];
    g.fillStyle = '#f0483e';
    g.font = `600 13px ${sans}`;
    g.fillText('CLASSIC INDIA · TRUE SIZE', 24, 34);
    g.fillStyle = '#18181b';
    g.font = `600 30px "EB Garamond", Georgia, serif`;
    g.fillText(s0 ? `${s0.n} is ${readout(s0).like.replace('About ', 'about ')}` : 'True size', 24, 76, W0 - 48);
    g.font = `14px ${sans}`;
    g.fillStyle = '#3f3f46';
    g.fillText(T.view === 'merc' ? 'Mercator view: land near the poles is drawn too big. Moved shapes keep their true size.' : 'Equal Earth view: every size on the map is true.', 24, 102, W0 - 48);
    let y = (head + h) / u + 30;
    g.font = `14px ${sans}`;
    for (const sh of T.shapes) {
      const r = readout(sh);
      g.fillStyle = sh.col;
      g.fillRect(24, y - 11, 12, 12);
      g.fillStyle = '#18181b';
      g.fillText(`${sh.n} · ${r.area} · ${r.where}`, 44, y, W0 - 70);
      y += 26;
    }
    g.fillStyle = '#63636b';
    g.font = `12px ${sans}`;
    g.fillText('Countries: Natural Earth, de facto borders. India: official outline. Areas measured on the globe.', 24, c.height / u - 18, W0 - 220);
    const stamp = `Classic India · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    g.font = `600 12px ${sans}`;
    g.fillText(stamp, W0 - 24 - g.measureText(stamp).width, c.height / u - 18);
    c.toBlob(b => b && I.save(b, `true-size-${T.shapes.map(sh => slug(sh.n)).join('-') || 'world'}.png`), 'image/png');
  }

  // ---------- page
  async function open(spec, view = 'merc') {
    await load();
    close(true);
    T = { shapes: [], view: view === 'equal' ? 'equal' : 'merc', z: d3.zoomIdentity, home: k => shapeOf(k) && d3.geoCentroid(shapeOf(k).f) };
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="studio tspage" id="tsPage" role="dialog" aria-modal="true" aria-label="True size">
        <div class="stin">
          <header class="sttop"><button class="pill" id="tsBack"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>Back<span class="stlong"> to the map</span></button><h1>True size</h1><span class="stsp"></span>
            <div class="seg" role="group" aria-label="World map view"><button data-v="merc" aria-pressed="${T.view === 'merc'}">Mercator</button><button data-v="equal" aria-pressed="${T.view === 'equal'}">Equal area</button></div>
            <button class="pill" id="tsLink" >Share</button><button class="pill dark" id="tsSave">Save<span class="stlong"> as a picture</span></button></header>
          <div class="tsmain"><div class="tsmap"><canvas id="tsCv" role="img" aria-label="World map. Drag a coloured shape to move it; the list beside the map says how big it is and what it is over."></canvas><div class="tszoom"><button id="tsIn" aria-label="Zoom in">+</button><button id="tsOut" aria-label="Zoom out">−</button><button id="tsIndia" aria-label="Zoom to India" title="India"><svg viewBox="0 0 306 330" width="20" height="22" aria-hidden="true"><use href="#indP" fill="currentColor"/></svg></button><button id="tsAll" aria-label="Whole world" title="Whole world"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3.5 3.5 3.5 14.5 0 18M12 3c-3.5 3.5-3.5 14.5 0 18"/></svg></button></div></div><aside class="tspanel">${panelHTML()}</aside></div>
        </div>
      </div>`,
    );
    T.cv = $('tsCv');
    bindMap();
    fitBase();
    bindSearch();
    $('tsBack').onclick = () => close();
    $('tsSave').onclick = saveImage;
    $('tsLink').onclick = () => app.share.copy(linkState(), $('tsLink'));
    $('tsPage').querySelectorAll('[data-v]').forEach(
      b =>
        (b.onclick = () => {
          T.view = b.dataset.v;
          $('tsPage').querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          T.z = d3.zoomIdentity;
          d3.select(T.cv).call(T.zoom.transform, d3.zoomIdentity);
          fitBase();
          changed();
        }),
    );
    $('tsPage').querySelectorAll('[data-pick]').forEach(b => (b.onclick = () => scene(PICKS[+b.dataset.pick][1]())));
    $('tsSurprise').onclick = surprise;
    $('tsSurpriseIn').onclick = surpriseIn;
    $('tsPage').querySelectorAll('[data-ipick]').forEach(b => (b.onclick = () => scene(IPICKS[+b.dataset.ipick][1]())));
    $('tsIndia').onclick = fitIndia;
    $('tsIn').onclick = () => d3.select(T.cv).transition().duration(250).call(T.zoom.scaleBy, 1.6);
    $('tsOut').onclick = () => d3.select(T.cv).transition().duration(250).call(T.zoom.scaleBy, 1 / 1.6);
    $('tsAll').onclick = resetView;
    T.key = e => e.key === 'Escape' && !e.target.closest?.('input') && close();
    addEventListener('keydown', T.key);
    document.body.classList.add('studio-open');
    // what to show first
    const list = (spec || '')
      .split('|')
      .filter(x => x && x !== '-')
      .map(x => {
        const [k, p] = x.split('@'),
          at = p ? p.split(',').map(Number) : null;
        return [/^\d+$/.test(k) ? +k : k, at && at.every(Number.isFinite) ? at : null];
      });
    if (list.length) for (const [k, at] of list) add(k, at);
    else for (const [k, at] of PICKS[0][1]()) add(k, at);
    fitShapes();
    changed();
    $('tsBack').focus({ focusVisible: false });
  }
  function close(silent) {
    if (!T) return;
    removeEventListener('keydown', T.key);
    T.ro?.disconnect();
    $('tsPage')?.remove();
    document.body.classList.remove('studio-open');
    T = null;
    if (!silent) app.share.set(null);
  }
  return { open, close, isOpen: () => !!T };
}
