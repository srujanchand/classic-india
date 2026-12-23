// Compare studio: a page of its own for comparing two places of any kind (state, zone, district, city, drawn area).
// Four tabs:
//   Overview   six scores on a spider chart, who is ahead where (with the measures behind each score),
//              the biggest differences in words, people within reach, and places like each one
//   Maps       two live maps on one colour scale, or the second laid over the first at true size
//   Scorecard  every measure side by side, with India marked
//   Districts  every district of both places on one strip, and ranked lists
// Link: #studio=a,b&m=lit&v=side&t=overview
import { fmt, esc } from '../core/stats.js';
import { DIMS, fmtOf } from './citylens.js';
import { niceScale, legendItems, SETS, SHORT } from './matrix.js';
import { RAMPS } from '../core/palette.js';

export function createStudio(app) {
  const d3 = window.d3,
    I = app.inspect,
    { X } = app,
    $ = id => document.getElementById(id),
    BLUE = RAMPS.neutral, // here colour belongs to the two places, so the data itself is neutral
    A_COL = '#8a4f9e',
    B_COL = '#b07408', // the first two validated categorical colours
    INK = '#25211c',
    MUTE = '#6a635a',
    HAIR = '#e6e1d8',
    SURF = '#ffffff',
    MEAS = [
      ['none', 'Just the map'],
      ['lit', 'Reading'],
      ['toilet', 'Toilets'],
      ['elec', 'Electricity'],
      ['lpg', 'Cooking gas'],
      ['tap', 'Tap water'],
      ['phone', 'Phones'],
      ['sex', 'Women per 1,000 men'],
      ['gap', 'Reading gap'],
      ['dens', 'Crowding'],
      ['pop', 'People'],
    ],
    TABS = [
      ['overview', 'Overview'],
      ['maps', 'Maps'],
      ['matrix', 'Matrix'],
      ['score', 'Scorecard'],
      ['districts', 'Districts'],
    ],
    KIND = { cities: 'cities', districts: 'districts', states: 'states and union territories' };
  let S = null;
  const KX = () => app.geo.KX;
  const col = i => (i ? B_COL : A_COL);
  const rk = p => (!Number.isFinite(p) ? '–' : p >= 50 ? `top ${Math.max(1, Math.round(100 - p))}%` : `bottom ${Math.max(1, Math.round(p))}%`);
  const ppl = v => (v >= 1e7 ? (v / 1e6).toFixed(0) + ' m' : v >= 1e6 ? (v / 1e6).toFixed(1) + ' m' : fmt(Math.round(v / 1000)) + 'k');
  const svgIcon = (d, s = 16) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // ---------- geometry
  function boxOf(it) {
    if (it.type === 'city') return [it.lo - 0.45, it.la - 0.35, it.lo + 0.45, it.la + 0.35];
    const pts = S.C.ringsOf(it).flat();
    return pts.length
      ? [d3.min(pts, p => p[0]), d3.min(pts, p => p[1]), d3.max(pts, p => p[0]), d3.max(pts, p => p[1])]
      : [it.lo - 0.5, it.la - 0.5, it.lo + 0.5, it.la + 0.5];
  }
  const fitK = (b, W, H) => Math.min(W / Math.max(0.05, (b[2] - b[0]) * KX()), H / Math.max(0.05, b[3] - b[1])) * 0.86;
  const baseT = (b, k, W, H) => ({ k, x: W / 2 - k * I.wx((b[0] + b[2]) / 2), y: H / 2 - k * I.wz((b[1] + b[3]) / 2) });
  const effT = i => {
    const b = S.base[i],
      z = S.zt[i];
    return { k: b.k * z.k, x: z.x + z.k * b.x, y: z.y + z.k * b.y };
  };
  const centre = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  // the second place's outline, moved to a new centre at its true size (east-west distances rescaled for latitude)
  function moved(rings, from, to) {
    const k = Math.cos((from[1] * Math.PI) / 180) / Math.cos((to[1] * Math.PI) / 180);
    return rings.map(r => r.map(([lo, la]) => [to[0] + (lo - from[0]) * k, to[1] + (la - from[1])]));
  }
  const outline = it => (it.type === 'city' ? null : it.type === 'state' || it.type === 'zone' ? app.regions.stats(it.ids).outline : S.C.ringsOf(it).map(r => [...r, r[0]]));
  const pointOf = it => (it.type === 'district' ? (X.districts[it.id - 1] ? [X.districts[it.id - 1][2], X.districts[it.id - 1][3]] : [it.lo, it.la]) : [it.lo, it.la]);
  // the shape that lights a place up: its outline, or a 20 km circle round a city
  const spotCache = new Map();
  function spotRings(it) {
    if (spotCache.has(it.k)) return spotCache.get(it.k);
    let rings;
    if (it.type === 'city' || !outline(it)) {
      const k = Math.cos((it.la * Math.PI) / 180),
        r = 20 / 111.32;
      rings = [d3.range(49).map(i => [it.lo + (Math.cos((i / 48) * 2 * Math.PI) * r) / k, it.la + Math.sin((i / 48) * 2 * Math.PI) * r])];
    } else if (it.type === 'state' || it.type === 'zone') {
      // states: their own polygons (the outline helper gives border lines, which can't be filled)
      rings = it.ids.flatMap(id => {
        const g = I.feat[0]?.get(id)?.geometry;
        return !g ? [] : g.type === 'Polygon' ? g.coordinates : g.coordinates.flat();
      });
    } else rings = outline(it);
    spotCache.set(it.k, rings);
    return rings;
  }
  const pointy = it => it.type === 'city' || it.type === 'district' || it.type === 'radius';

  // ---------- district data for the maps and the strip
  function districtVals() {
    const m = S.m === 'none' ? 'lit' : S.m,
      H = app.vfacts.helpers(),
      out = new Map();
    X.districts.forEach((d, k) => {
      const r = d && H.CEN?.d.get(k + 1);
      if (!r) return;
      const a = S.C.dLand.get(k + 1),
        v = m === 'dens' ? (a ? r.pop / a.area : NaN) : S.C.DM[m][1](r);
      if (Number.isFinite(v)) out.set(k + 1, v);
    });
    return out;
  }
  function districtsOf(it, b) {
    const ids = [],
      C = S.C;
    X.districts.forEach((d, k) => {
      if (!d) return;
      const id = k + 1;
      if (it.type === 'state' || it.type === 'zone') {
        if (it.ids.includes(d[1])) ids.push(id);
      } else if (it.type === 'district') {
        if (id === it.id) ids.push(id);
      } else if (it.type === 'city') {
        if (d[2] >= b[0] && d[2] <= b[2] && d[3] >= b[1] && d[3] <= b[3]) ids.push(id);
      } else if (C.AREAL[it.type]) {
        if (it.type === 'radius' ? d3.geoDistance([d[2], d[3]], [it.lo, it.la]) * 6371 <= it.km : d3.polygonContains(it.poly, [d[2], d[3]])) ids.push(id);
      }
    });
    if (it.type === 'city' && !ids.length && C.cityDistrict(it)) ids.push(C.cityDistrict(it));
    return ids;
  }
  const dm = () => (S.m === 'none' ? 'lit' : S.m);
  function prepData() {
    S.box = S.its.map(boxOf);
    S.vals = districtVals();
    const local = S.its.flatMap((it, i) => districtsOf(it, S.box[i])).map(id => S.vals.get(id)).filter(Number.isFinite),
      pool = local.length >= 5 ? local : [...S.vals.values()];
    S.q = niceScale(pool.length ? pool : [...S.vals.values()]);
    S.prof = app.city.ready() ? S.its.map(it => app.city.profile(it)) : null;
  }

  // ---------- maps
  function marksFor(i, view = S.view) {
    const it = S.its[i],
      ring = outline(it),
      m = { anim: false, paths: [], polys: [], dots: [], text: [], circles: [] };
    if (S.m !== 'none' && S.vals.size) m.choro = { lay: 1, vals: [...S.vals].map(([id, v]) => [id, S.q(v)]) };
    if (S.ports && app.city.L) for (const p of app.city.L.ports) {
      m.dots.push({ lo: p[1], la: p[2], color: '#1d4e89', r: p[3] ? 5 : 3.5 });
      if (p[3]) m.text.push([p[1], p[2], '⚓ ' + p[0].replace(/ \(.*\)$/, ''), '#1d4e89']);
    }
    const rings = (j, at) => S.rings && pointy(S.its[j]) && [50, 100].forEach(km => m.circles.push({ lo: at[0], la: at[1], km, fill: 'none', stroke: col(j) }));
    if (view === 'overlay') {
      const rb = outline(S.its[1]);
      if (ring) {
        if (!m.choro) m.polys.push({ polys: [ring.map(r => r.slice(0, -1))], fill: 'rgba(138,79,158,.14)', w: 0 });
        m.paths.push({ rings: ring, color: A_COL, w: 3 });
      }
      if (rb) {
        const rr = moved(rb, centre(S.box[1]), S.at);
        m.polys.push({ polys: [rr.map(r => r.slice(0, -1))], fill: 'rgba(176,116,8,.18)', w: 0, clip: false });
        m.paths.push({ rings: rr, color: B_COL, w: 3, dash: [7, 4] });
        if (S.spot) m.spot = [{ rings: spotRings(S.its[0]), color: A_COL }, { rings: rr, color: B_COL }];
      } else if (S.spot && ring) m.spot = [{ rings: spotRings(S.its[0]), color: A_COL }];
      return m;
    }
    if (ring) {
      if (!m.choro) m.polys.push({ polys: [ring.map(r => r.slice(0, -1))], fill: i ? 'rgba(176,116,8,.1)' : 'rgba(138,79,158,.1)', w: 0 });
      m.paths.push({ rings: ring, color: col(i), w: 3 });
    }
    rings(i, pointOf(it));
    if (it.type === 'city') m.dots.push({ lo: it.lo, la: it.la, color: col(i) });
    if (S.spot) m.spot = [{ rings: spotRings(it), color: col(i) }];
    const h = S.hover[i],
      f = h && I.feat[1]?.get(h);
    if (f) m.paths.push({ rings: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]), color: INK, w: 2 });
    return m;
  }
  function paint(i) {
    const c = S.cv[i];
    if (!c || !c.isConnected || c.offsetParent === null) return;
    const g = c.getContext('2d'),
      dpr = devicePixelRatio || 1,
      W = c.clientWidth,
      H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    I.renderWith(g, effT(i), W, H, { s: dpr }, marksFor(i));
  }
  let raf = 0;
  const redraw = () =>
    raf ||
    (raf = requestAnimationFrame(() => {
      raf = 0;
      if (!S || S.tab !== 'maps' || !S.cv.length) return;
      paint(0);
      if (S.view === 'side') paint(1);
    }));
  function frame() {
    if (!S.cv.length) return;
    const W = S.cv[0].clientWidth || 600,
      H = S.cv[0].clientHeight || 400;
    if (S.view === 'overlay') {
      S.at = S.at || centre(S.box[0]);
      const rb = outline(S.its[1]),
        bb = rb ? rb.flat() : [],
        mv = rb ? moved([bb], centre(S.box[1]), S.at)[0] : [],
        all = [[S.box[0][0], S.box[0][1]], [S.box[0][2], S.box[0][3]], ...mv],
        b = [d3.min(all, p => p[0]), d3.min(all, p => p[1]), d3.max(all, p => p[0]), d3.max(all, p => p[1])];
      S.base = [baseT(b, fitK(b, W, H), W, H), null];
    } else {
      const ks = S.box.map(b => fitK(b, W, H)),
        k = Math.min(...ks);
      S.base = S.box.map((b, i) => baseT(b, S.same ? k : ks[i], W, H));
    }
    S.zt = [d3.zoomIdentity, d3.zoomIdentity];
    S.sync = true;
    S.cv.forEach(c => c && d3.select(c).call(S.zoom.transform, d3.zoomIdentity));
    S.sync = false;
  }

  // ---------- scorecard rows: map measurements, census, and the lens measures
  const RATIO = { area: 1, pop: 1, dens: 1, dist: 1, reach: 1, rail: 1, road: 1, epc: 1, esdp: 1 },
    METRES = { mean: 1, here: 1, max: 1 },
    PTS = { egr: 2.5, eagri: 10, eind: 10, esvc: 10, lit: 12, toilet: 15, elec: 15, lpg: 15, tap: 15, phone: 15, low: 20, gap: 5, sex: 50, flat: 25, urban: 8, litF: 12 },
    KMS = { air: 120, port: 300, sea: 400 },
    LENS_ROWS = [
      ['Connections and reach', ['air', 'Nearest airport'], ['port', 'Nearest sea port'], ['rail', 'Railway per 1,000 km²'], ['road', 'Main road per 1,000 km²'], ['reach', 'People within 100 km'], ['big', 'Million-plus cities within 250 km']],
      ['Ground and building', ['flat', 'Flat land'], ['slope', 'Average slope'], ['urban', 'Built-up land'], ['lowc', 'Low land near the coast']],
    ];
  function scoreOf(key, a, b) {
    if (RATIO[key]) return Math.min(a, b) > 0 ? Math.log(Math.max(a, b) / Math.min(a, b)) / Math.log(3) : Math.max(a, b) > 0 ? 1 : 0;
    if (METRES[key]) return Math.abs(a - b) / 600;
    if (KMS[key]) return Math.abs(a - b) / KMS[key];
    if (key === 'big') return Math.abs(a - b) / 3;
    if (key === 'slope') return Math.abs(a - b) / 15;
    if (key === 'lowc') return Math.abs(a - b) / 10;
    return Math.abs(a - b) / (PTS[key] || 1e9);
  }
  function scorecard() {
    const rows = [];
    if (S.prof?.every(Boolean)) {
      const L = app.city.L;
      for (const [grp, ...rs] of LENS_ROWS)
        for (const [key, label] of rs) {
          const a = S.prof[0].m[key],
            b = S.prof[1].m[key];
          if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
          rows.push({ key, label, grp, a, b, india: L.india[key], f: fmtOf(key), score: scoreOf(key, a, b), lens: 1 });
        }
    }
    const P = S.C.points().filter(p => !p[6] && (RATIO[p[0]] || METRES[p[0]] || PTS[p[0]] || p[0] === 'sea'));
    for (const p of P) {
      const a = p[3](S.its[0]),
        b = p[3](S.its[1]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      rows.push({ key: p[0], label: p[2], grp: p[1] === 'Land' ? 'Size and height' : p[1], a, b, india: p[5], f: p[4], score: scoreOf(p[0], a, b) });
    }
    // two states: their economies (RBI handbook, 2024-25)
    const ec = app.econ;
    if (ec?.ready() && S.its.every(it => it.type === 'state')) {
      const st = S.its.map(it => ec.stat(it.name));
      if (st.every(Boolean))
        for (const [key, label, f, fm, iv] of ec.MEAS) {
          const a = f(st[0]),
            b = f(st[1]);
          if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
          rows.push({ key, label, grp: 'Economy', a, b, india: key === 'egr' ? ec.indiaG5(ec.Y) : iv(), f: fm, score: scoreOf(key, a, b) });
        }
    }
    return rows;
  }
  function sentence(r) {
    const [A, B] = S.its,
      hi = r.a >= r.b ? A : B,
      lo = hi === A ? B : A,
      vh = Math.max(r.a, r.b),
      vl = Math.min(r.a, r.b),
      x = v => (v < 10 ? v.toFixed(1) : fmt(Math.round(v))),
      m = v => fmt(Math.round(v / 10) * 10);
    switch (r.key) {
      case 'area':
        return `${hi.name} is ${x(vh / vl)} times the size of ${lo.name}.`;
      case 'pop':
        return `${hi.name} had ${x(vh / vl)} times as many people as ${lo.name} in 2011.`;
      case 'dens':
        return `${hi.name} is ${x(vh / vl)} times as crowded: ${fmt(Math.round(vh))} people per km² against ${fmt(Math.round(vl))}.`;
      case 'dist':
        return `${hi.name} has ${vh} districts, ${lo.name} ${vl}.`;
      case 'mean':
      case 'here':
        return `${hi.name} sits about ${m(vh - vl)} m higher than ${lo.name}.`;
      case 'epc':
        return `Income per person in ${hi.name} is ${x(vh / vl)} times ${lo.name}'s: ${r.f(vh)} against ${r.f(vl)} a year.`;
      case 'esdp':
        return `${hi.name}'s economy is ${x(vh / vl)} times the size of ${lo.name}'s.`;
      case 'egr':
        return `Income per person grew faster in ${hi.name} after inflation: ${vh.toFixed(1)}% a year over five years, against ${vl.toFixed(1)}%.`;
      case 'eagri':
        return `Farming is ${Math.round(vh)}% of ${hi.name}'s income, ${Math.round(vl)}% of ${lo.name}'s.`;
      case 'eind':
        return `Industry is ${Math.round(vh)}% of ${hi.name}'s income, ${Math.round(vl)}% of ${lo.name}'s.`;
      case 'esvc':
        return `Services are ${Math.round(vh)}% of ${hi.name}'s income, ${Math.round(vl)}% of ${lo.name}'s.`;
      case 'max':
        return `${hi.name}'s highest ground is about ${m(vh - vl)} m higher.`;
      case 'sea':
        return `${lo.name} is ${fmt(Math.round(vh - vl))} km closer to the sea.`;
      case 'sex':
        return `Women per 1,000 men: ${hi.name} ${Math.round(vh)}, ${lo.name} ${Math.round(vl)}.`;
      case 'gap':
        return `The gap between men and women who read is ${Math.round(vh - vl)} points wider in ${hi.name}.`;
      case 'air':
        return `An airport is closer to ${lo.name}: ${r.f(vl)} on average, against ${r.f(vh)}.`;
      case 'port':
        return `A sea port is ${r.f(vl)} from ${lo.name} on average, ${r.f(vh)} from ${hi.name}.`;
      case 'rail':
        return vl > 0.5 ? `${hi.name} has ${x(vh / vl)} times as much railway for its size.` : `${hi.name} has railways; ${lo.name} has almost none.`;
      case 'road':
        return vl > 0.5 ? `${hi.name} has ${x(vh / vl)} times as much main road for its size.` : `${hi.name} has main roads; ${lo.name} has almost none.`;
      case 'reach':
        return `${ppl(vh)} people live within 100 km of ${hi.name}, ${x(vh / vl)} times as many as around ${lo.name}.`;
      case 'big':
        return `${hi.name} has ${x(vh)} million-plus cities within 250 km; ${lo.name} has ${x(vl)}.`;
      case 'flat':
        return `${Math.round(vh)}% of ${hi.name}'s land is flat, against ${Math.round(vl)}% of ${lo.name}'s.`;
      case 'slope':
        return `${lo.name} has gentler ground: slopes average ${r.f(vl)}, against ${r.f(vh)}.`;
      case 'urban':
        return `${hi.name} is more built up: ${r.f(vh)} of its land, against ${r.f(vl)}.`;
      case 'lowc':
        return `${r.f(vh)} of ${hi.name}'s land is low ground near the coast, against ${r.f(vl)}.`;
      default:
        return `${r.label.replace(/ \(.*\)$/, '')}: ${hi.name} ${Math.round(vh)}%, ${lo.name} ${Math.round(vl)}% (${Math.round(vh - vl)} points apart).`;
    }
  }
  function dumbbell(a, b, india, log, w = 160, extent) {
    const vs = [a, b, ...(india != null && Number.isFinite(india) ? [india] : [])],
      lg = log && Math.min(...vs) > 0,
      lo = extent ? extent[0] : Math.min(...vs),
      hi = extent ? extent[1] : Math.max(...vs),
      sc = lg ? d3.scaleLog([lo, hi > lo ? hi : lo * 1.1], [4, 96]) : d3.scaleLinear([lo === hi ? lo - 1 : lo, hi === lo ? hi + 1 : hi], [4, 96]),
      xa = sc(a),
      xb = sc(b);
    return `<span class="stdb" aria-hidden="true"><i class="tr"></i><i class="rg" style="left:${Math.min(xa, xb)}%;width:${Math.abs(xa - xb)}%"></i>${india != null && Number.isFinite(india) ? `<i class="in" style="left:${sc(india)}%"></i>` : ''}<i class="d" style="left:${xa}%;background:${A_COL}"></i><i class="d" style="left:${xb}%;background:${B_COL}"></i></span>`;
  }
  // ---------- floating tip for the charts
  function tip(e, html) {
    const t = $('stTip');
    if (!t) return;
    t.innerHTML = html;
    t.hidden = false;
    const r = t.getBoundingClientRect(),
      x = Math.min(innerWidth - r.width - 8, e.clientX + 14),
      y = e.clientY + 16 + r.height > innerHeight ? e.clientY - r.height - 12 : e.clientY + 16;
    t.style.transform = `translate(${Math.max(8, x)}px,${y}px)`;
  }
  const untip = () => $('stTip') && ($('stTip').hidden = true);

  // ---------- Overview pieces
  function verdict() {
    if (!S.prof?.every(Boolean)) return '';
    const [pa, pb] = S.prof,
      [A, B] = S.its;
    let a = 0,
      b = 0,
      lv = 0;
    pa.dims.forEach((d, i) => {
      const x = d.score,
        y = pb.dims[i].score;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      Math.abs(x - y) < 8 ? lv++ : x > y ? a++ : b++;
    });
    const same = pa.peer === pb.peer,
      kinds = same ? `Both are ranked among India's ${pa.n} ${KIND[pa.peer]}.` : `Each is ranked among its own kind: ${A.name} among ${pa.n} ${KIND[pa.peer]}, ${B.name} among ${pb.n} ${KIND[pb.peer]}.`;
    const num = q => ['none', 'one', 'two', 'three', 'four', 'five', 'six'][q],
      lead = a === b ? `${A.name} and ${B.name} are each further up the ranks on ${num(a)} of the six scores` : `${a > b ? A.name : B.name} is further up the ranks on ${num(Math.max(a, b))} of the six scores, ${a > b ? B.name : A.name} on ${num(Math.min(a, b))}`;
    return `${lead}${lv ? `; ${num(lv)} ${lv === 1 ? 'is' : 'are'} about level` : ''}. ${kinds}`;
  }
  function spiderSVG(w = 500, h = 400, forImage = false) {
    const [pa, pb] = S.prof,
      cx = w / 2,
      cy = h / 2 + 2,
      small = w < 420,
      r = Math.min(h / 2 - 50, w / 2 - (small ? 92 : 118)),
      n = DIMS.length,
      ang = i => -Math.PI / 2 + (i * 2 * Math.PI) / n,
      pt = (i, v) => [cx + Math.cos(ang(i)) * r * (v / 100), cy + Math.sin(ang(i)) * r * (v / 100)],
      font = 'Inter, system-ui, sans-serif',
      svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('xmlns', 'http://www.w3.org/2000/svg').attr('role', 'img').attr('class', 'stspider');
    svg.attr('aria-label', `Six scores, 0 to 100, where 50 is the middle of its kind. ${DIMS.map((d, i) => `${d.n}: ${S.its[0].name} ${Math.round(pa.dims[i].score)}, ${S.its[1].name} ${Math.round(pb.dims[i].score)}`).join('; ')}.`);
    if (forImage) svg.append('rect').attr('width', w).attr('height', h).attr('fill', SURF);
    for (const v of [25, 50, 75, 100])
      svg
        .append('polygon')
        .attr('points', d3.range(n).map(i => pt(i, v).join(',')).join(' '))
        .attr('fill', v === 100 ? '#faf6ee' : 'none')
        .attr('stroke', v === 50 ? '#b9ad9a' : HAIR)
        .attr('stroke-width', v === 50 ? 1.4 : 1)
        .attr('stroke-dasharray', v === 50 ? '4 3' : null);
    DIMS.forEach((d, i) => {
      const [x, y] = pt(i, 100);
      svg.append('line').attr('x1', cx).attr('y1', cy).attr('x2', x).attr('y2', y).attr('stroke', HAIR);
      const [lx, ly] = pt(i, 100 + ((small ? 14 : 20) / r) * 100),
        c = Math.cos(ang(i)),
        anchor = Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end',
        g = svg.append('g').attr('class', 'stax').attr('data-dim', d.k);
      g.append('text').attr('x', lx).attr('y', ly - 2).attr('text-anchor', anchor).attr('font-family', font).attr('font-size', small ? 11.5 : 12.5).attr('font-weight', 600).attr('fill', INK).text(d.n);
      g.append('text')
        .attr('x', lx)
        .attr('y', ly + 13)
        .attr('text-anchor', anchor)
        .attr('font-family', font)
        .attr('font-size', 11)
        .attr('fill', MUTE)
        .text(`${Math.round(pa.dims[i].score)} · ${Math.round(pb.dims[i].score)}`);
    });
    [pa, pb].forEach((p, j) => {
      const pts = p.dims.map((d, i) => pt(i, Number.isFinite(d.score) ? d.score : 0));
      svg.append('polygon').attr('points', pts.map(q => q.join(',')).join(' ')).attr('fill', col(j)).attr('fill-opacity', 0.15).attr('stroke', col(j)).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round');
    });
    [pa, pb].forEach((p, j) =>
      p.dims.forEach((d, i) => {
        const [x, y] = pt(i, Number.isFinite(d.score) ? d.score : 0);
        svg.append('circle').attr('cx', x).attr('cy', y).attr('r', 5).attr('fill', col(j)).attr('stroke', SURF).attr('stroke-width', 2);
      }),
    );
    if (!forImage)
      DIMS.forEach((d, i) => {
        const a0 = ang(i) - Math.PI / n,
          a1 = ang(i) + Math.PI / n,
          R2 = r + 40;
        svg
          .append('path')
          .attr('d', `M${cx},${cy}L${cx + Math.cos(a0) * R2},${cy + Math.sin(a0) * R2}A${R2},${R2} 0 0 1 ${cx + Math.cos(a1) * R2},${cy + Math.sin(a1) * R2}Z`)
          .attr('fill', 'transparent')
          .attr('class', 'sthit')
          .attr('data-dim', d.k);
      });
    return svg.node();
  }
  function leadsHTML() {
    const [pa, pb] = S.prof,
      [A, B] = S.its;
    return DIMS.map((d, i) => {
      const x = pa.dims[i].score,
        y = pb.dims[i].score,
        who = !Number.isFinite(x) || !Number.isFinite(y) ? '' : Math.abs(x - y) < 8 ? 'About level' : `${x > y ? A.name : B.name} ahead`,
        open = S.open === d.k;
      const subs = pa.dims[i].subs
        .map((s, k) => {
          const t = pb.dims[i].subs[k];
          return `<tr><th scope="row">${esc(s.label)}</th><td><b class="sta">${Number.isFinite(s.v) ? esc(s.f(s.v)) : '–'}</b><small>${rk(s.pct)}</small></td><td><b class="stb">${Number.isFinite(t.v) ? esc(t.f(t.v)) : '–'}</b><small>${rk(t.pct)}</small></td></tr>`;
        })
        .join('');
      return `<div class="stlead${open ? ' open' : ''}" data-dim="${d.k}"><button class="stlh" aria-expanded="${open}" aria-controls="stld_${d.k}"><span class="stln"><b>${esc(d.n)}</b><small>${esc(d.d)}</small></span>${dumbbell(Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0, 50, false, 160, [0, 100])}<span class="stlw">${esc(who)}</span><i aria-hidden="true">${svgIcon('M6 9l6 6 6-6', 14)}</i></button><div class="stld" id="stld_${d.k}"${open ? '' : ' hidden'}><table><thead><tr><th scope="col"><span class="sr">Measure</span></th><th scope="col"><i style="background:${A_COL}"></i>${esc(A.name)}</th><th scope="col"><i style="background:${B_COL}"></i>${esc(B.name)}</th></tr></thead><tbody>${subs}</tbody></table></div></div>`;
    }).join('');
  }
  function headlines() {
    const rows = scorecard(),
      by = [...rows].sort((a, b) => b.score - a.score),
      big = by.filter(r => r.score >= 0.3),
      top = (big.some(r => r.key === 'port') ? big.filter(r => r.key !== 'sea') : big).slice(0, 5),
      alike = by.filter(r => r.score < 0.12 && !RATIO[r.key] && !r.lens).map(r => r.label.replace(/ \(.*\)$/, '').toLowerCase());
    return { top, alike };
  }
  function catchSVG(w = 720, h = 300) {
    const [A, B] = S.its,
      ca = app.city.catchment(...pointOf(A)),
      cb = app.city.catchment(...pointOf(B)),
      m = { t: 14, r: w < 500 ? 78 : 92, b: 34, l: 48 },
      x = d3.scaleLinear([0, 300], [m.l, w - m.r]),
      y = d3.scaleLinear([0, d3.max([...ca, ...cb], q => q[1]) * 1.05 || 1], [h - m.b, m.t]).nice(),
      font = 'Inter, system-ui, sans-serif',
      svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('class', 'stcatch'),
      at = k => [ca, cb].map(c => c.find(q => q[0] === k)?.[1] || 0);
    svg.attr('aria-label', `People living within a distance. Within 50 km: ${A.name} ${ppl(at(50)[0])}, ${B.name} ${ppl(at(50)[1])}. Within 100 km: ${ppl(at(100)[0])} and ${ppl(at(100)[1])}. Within 300 km: ${ppl(at(300)[0])} and ${ppl(at(300)[1])}.`);
    const gy = svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(w - m.l - m.r)).tickFormat(v => (v ? (v / 1e6).toFixed(0) + ' m' : '0')));
    gy.select('.domain').remove();
    gy.selectAll('line').attr('stroke', '#eee8dc');
    gy.selectAll('text').attr('fill', MUTE).attr('font-family', font).attr('font-size', 11);
    const gx = svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(w < 500 ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300]).tickFormat(v => v + ' km'));
    gx.select('.domain').attr('stroke', '#cfc6b4');
    gx.selectAll('line').attr('stroke', '#cfc6b4');
    gx.selectAll('text').attr('fill', MUTE).attr('font-family', font).attr('font-size', 11);
    const line = d3.line(q => x(q[0]), q => y(q[1])).curve(d3.curveMonotoneX);
    [ca, cb].forEach((c, j) => svg.append('path').attr('d', line(c)).attr('fill', 'none').attr('stroke', col(j)).attr('stroke-width', 2.5));
    // direct labels at the line ends, nudged apart
    const ends = [ca, cb].map((c, j) => ({ j, y: y(c[c.length - 1][1]) }));
    if (Math.abs(ends[0].y - ends[1].y) < 16) {
      const mid = (ends[0].y + ends[1].y) / 2,
        up = ends[0].y <= ends[1].y ? 0 : 1;
      ends[up].y = mid - 8;
      ends[1 - up].y = mid + 8;
    }
    ends.forEach(({ j, y: yy }) =>
      svg
        .append('text')
        .attr('x', w - m.r + 6)
        .attr('y', yy + 4)
        .attr('font-family', font)
        .attr('font-size', 12)
        .attr('font-weight', 600)
        .attr('fill', INK)
        .text(S.its[j].name.length > 13 ? S.its[j].name.slice(0, 12) + '…' : S.its[j].name),
    );
    const cross = svg.append('g').attr('class', 'stx').style('display', 'none');
    cross.append('line').attr('y1', m.t).attr('y2', h - m.b).attr('stroke', '#9a8f7c').attr('stroke-dasharray', '3 3');
    const dots = [0, 1].map(j => cross.append('circle').attr('r', 5).attr('fill', col(j)).attr('stroke', SURF).attr('stroke-width', 2));
    svg
      .append('rect')
      .attr('x', m.l)
      .attr('y', m.t)
      .attr('width', w - m.l - m.r)
      .attr('height', h - m.t - m.b)
      .attr('fill', 'transparent')
      .on('pointermove', function (e) {
        const [px] = d3.pointer(e, this),
          k = Math.max(10, Math.min(300, Math.round(x.invert(px) / 10) * 10)),
          v = at(k);
        cross.style('display', null).attr('transform', `translate(${x(k)},0)`);
        dots.forEach((d, j) => d.attr('cy', y(v[j])));
        tip(e, `<b>Within ${k} km</b><span><i style="background:${A_COL}"></i>${esc(A.name)}<b>${ppl(v[0])}</b></span><span><i style="background:${B_COL}"></i>${esc(B.name)}<b>${ppl(v[1])}</b></span>`);
      })
      .on('pointerleave', () => {
        cross.style('display', 'none');
        untip();
      });
    return { node: svg.node(), at };
  }
  function likeHTML(i) {
    const it = S.its[i],
      p = S.prof[i],
      list = app.city.like(it, p, 4, S.its.map(o => o.k));
    if (!list.length) return '';
    return `<div class="stlike"><p class="stlk"><i style="background:${col(i)}"></i>Most like ${esc(it.name)}</p><div class="stchips">${list.map(q => `<button class="pill" data-like="${esc(String(q.k))}" data-into="${1 - i}">${esc(q.name)}</button>`).join('')}</div><p class="note">Closest on all six scores, among ${KIND[p.peer]}. Tap one to compare it with ${esc(it.name)}.</p></div>`;
  }
  function overviewHTML() {
    if (!S.prof)
      return `<div class="stload" role="status"><span class="spin" aria-hidden="true"></span>Working out the ranks for every city, district and state… <small>This takes a moment the first time.</small></div>`;
    if (!S.prof.every(Boolean)) return `<p class="note">Scores aren't available for one of these places.</p>`;
    const { top, alike } = headlines(),
      [A, B] = S.its,
      cityNote = S.its.some(it => it.type === 'city') ? '<p class="note">A city’s scores cover the land within 50 km of it; its reading and homes figures are those of its district.</p>' : '',
      areaNote = S.its.some(it => S.C.AREAL[it.type]) ? '<p class="note">People and homes for drawn areas and circles are estimates from the districts they cover.</p>' : '',
      both = S.its.every(pointy);
    return `<div class="stgrid">
      <section class="stbox stspiderbox"><div class="stbh"><h2>Six scores</h2><p class="stkey"><span><i style="background:${A_COL}"></i>${esc(A.name)}</span><span><i style="background:${B_COL}"></i>${esc(B.name)}</span></p></div><div class="stspwrap" id="stSpider"></div><p class="note">Each score is a rank from 0 to 100 among places of the same kind. 50, the dashed ring, is the middle.</p></section>
      <section class="stbox stleadsbox"><div class="stbh"><h2>Who’s ahead where</h2><p class="stkey"><span><i style="background:${A_COL}"></i>${esc(A.name)}</span><span><i style="background:${B_COL}"></i>${esc(B.name)}</span><span><i class="ind"></i>Middle</span></p></div><div class="stleads">${leadsHTML()}</div><p class="note">Open a score to see the measures behind it and each place's rank.</p></section>
      <section class="stbox"><h2>Biggest differences</h2>${top.length ? `<ul class="sthead">${top.map(r => `<li>${esc(sentence(r))}</li>`).join('')}</ul>` : '<p class="note">These two are close on most measures.</p>'}${alike.length ? `<p class="stalike"><b>Alike on</b> ${esc(alike.slice(0, 4).join(', '))}</p>` : ''}${concHTML()}${cityNote}${areaNote}</section>
      <section class="stbox stcatchbox"><div class="stbh"><h2>${both ? 'People within reach' : 'Size and people'}</h2>${both ? `<p class="stkey"><span><i style="background:${A_COL}"></i>${esc(A.name)}</span><span><i style="background:${B_COL}"></i>${esc(B.name)}</span></p>` : ''}</div>${both ? '<div id="stCatch"></div><p class="stcsum" id="stCsum"></p>' : sizeHTML()}</section>
      <section class="stbox stlikebox"><h2>Places like these</h2><div class="stlikes">${likeHTML(0)}${likeHTML(1)}</div></section>
    </div>`;
  }
  function concHTML() {
    const cs = S.its.map(it => app.city.concentration(it));
    if (!cs.every(Number.isFinite)) return '';
    S.conc = cs;
    const lab = it => (it.type === 'city' ? `the land within 50 km of ${it.name}` : `${it.name}'s land`);
    return `<div class="stconc"><p class="stgrp">Where the people are</p><p class="stcq">How many of the people live on the most crowded tenth of the land</p>${S.its
      .map((it, i) => `<div class="stsz"><span>${esc(it.name)}</span><s style="width:${Math.max(1.5, cs[i])}%;background:${col(i)}"></s><b>${Math.round(cs[i])}%</b></div>`)
      .join('')}<p class="note">If people were spread evenly, it would be 10%. On ${esc(lab(S.its[cs[0] >= cs[1] ? 0 : 1]))}, ${Math.round(Math.max(...cs))}% of people live on a tenth of it. Estimated from district counts, big towns and built-up land.</p></div>`;
  }
  function sizeHTML() {
    const rows = scorecard().filter(r => ['area', 'pop', 'reach'].includes(r.key));
    return (
      rows
        .map(r => {
          const mx = Math.max(r.a, r.b) || 1;
          return `<div class="stsize"><p>${esc(r.label)}</p>${[r.a, r.b].map((v, j) => `<div class="stsz"><span>${esc(S.its[j].name)}</span><s style="width:${Math.max(1.5, (v / mx) * 100)}%;background:${col(j)}"></s><b>${esc(r.f(v))}</b></div>`).join('')}</div>`;
        })
        .join('') + '<p class="note">Bars share one scale in each pair.</p>'
    );
  }

  // ---------- Scorecard tab
  function scoreHTML() {
    const rows = scorecard(),
      groups = d3.groups(rows, r => r.grp),
      [A, B] = S.its;
    return `<section class="stbox stscore"><div class="stbh"><h2>Scorecard</h2><p class="stkey"><span><i style="background:${A_COL}"></i>${esc(A.name)}</span><span><i style="background:${B_COL}"></i>${esc(B.name)}</span><span><i class="ind"></i>India</span></p></div>
      <div class="stcols">${groups
        .map(
          ([g, rs]) =>
            `<div class="stcol"><p class="stgrp">${esc(g)}</p>${rs
              .map(r => {
                const clickable = S.C.DM[r.key];
                return `<${clickable ? `button class="strow${S.m === r.key ? ' on' : ''}" data-m="${r.key}" title="See it on the maps"` : 'div class="strow"'}><span class="stl">${esc(r.label.replace(' (all ages)', '').replace(' (9 km average)', ''))}</span><b class="sta">${esc(r.f(r.a))}</b>${dumbbell(r.a, r.b, r.india, RATIO[r.key])}<b class="stb">${esc(r.f(r.b))}</b></${clickable ? 'button' : 'div'}>`;
              })
              .join('')}</div>`,
        )
        .join('')}</div><p class="note">The line on each row is India as a whole. Tap a census row to see it on the maps. Connections, reach and ground come from Natural Earth and the map's height grid; people and homes from the 2011 census${S.its.every(it => it.type === 'state') ? '; economy from the RBI Handbook of Statistics 2025-26 (2024-25 figures)' : ''}.</p></section>`;
  }

  // ---------- Districts tab
  function stripSVG(w = 900) {
    const m = dm(),
      f = S.C.DM[m][2],
      sets = S.its.map((it, i) => districtsOf(it, S.box[i]).map(id => [id, S.vals.get(id)]).filter(q => Number.isFinite(q[1]))),
      allv = sets.flat().map(q => q[1]),
      india = m === 'dens' || m === 'pop' ? null : (() => {
        const all = app.vfacts.helpers().CEN?.all;
        return all ? S.C.DM[m][1](all) : null;
      })(),
      ext = d3.extent([...allv, ...(india != null ? [india] : [])]),
      log = (m === 'pop' || m === 'dens') && ext[0] > 0,
      ml = w < 500 ? 84 : 120,
      mr = 18,
      rowH = 70,
      h = 34 + rowH * 2,
      x = (log ? d3.scaleLog(ext, [ml, w - mr]) : d3.scaleLinear(ext, [ml, w - mr])).nice(),
      font = 'Inter, system-ui, sans-serif',
      svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('class', 'ststrip');
    svg.attr('aria-label', `${S.C.DM[m][0]} for each district. ${S.its.map((it, i) => `${it.name}: ${sets[i].length} districts, from ${sets[i].length ? f(d3.min(sets[i], q => q[1])) : '–'} to ${sets[i].length ? f(d3.max(sets[i], q => q[1])) : '–'}`).join('. ')}.`);
    const gx = svg.append('g').attr('transform', `translate(0,${h - 26})`).call(d3.axisBottom(x).ticks(6, log ? '~s' : undefined).tickFormat(log ? d3.format('~s') : v => f(v)));
    gx.select('.domain').attr('stroke', '#cfc6b4');
    gx.selectAll('line').attr('stroke', '#cfc6b4');
    gx.selectAll('text').attr('fill', MUTE).attr('font-family', font).attr('font-size', 11);
    if (india != null) {
      svg.append('line').attr('x1', x(india)).attr('x2', x(india)).attr('y1', 6).attr('y2', h - 26).attr('stroke', MUTE).attr('stroke-dasharray', '3 3');
      svg.append('text').attr('x', x(india) + 4).attr('y', 14).attr('font-family', font).attr('font-size', 11).attr('fill', MUTE).text('India ' + f(india));
    }
    sets.forEach((set, i) => {
      const cy = 22 + rowH * i + rowH / 2;
      svg.append('line').attr('x1', ml).attr('x2', w - mr).attr('y1', cy).attr('y2', cy).attr('stroke', '#efe9de');
      svg.append('text').attr('x', 0).attr('y', cy + 4).attr('font-family', font).attr('font-size', 13).attr('font-weight', 600).attr('fill', INK).text(S.its[i].name.length > (w < 500 ? 10 : 15) ? S.its[i].name.slice(0, w < 500 ? 9 : 14) + '…' : S.its[i].name);
      // a simple beeswarm: dots that would overlap move up or down
      const placed = [];
      const pts = [...set].sort((a, b) => a[1] - b[1]).map(([id, v]) => {
        const px = x(v);
        let dy = 0;
        for (let k = 0; k < 14; k++) {
          dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9;
          if (!placed.some(q => Math.hypot(q[0] - px, q[1] - dy) < 9.5)) break;
        }
        placed.push([px, dy]);
        return { id, v, px, py: cy + Math.max(-30, Math.min(30, dy)) };
      });
      if (set.length > 1) {
        const md = d3.median(set, q => q[1]);
        svg.append('line').attr('x1', x(md)).attr('x2', x(md)).attr('y1', cy - 26).attr('y2', cy + 26).attr('stroke', col(i)).attr('stroke-width', 2.5).attr('opacity', 0.55);
      }
      svg
        .append('g')
        .selectAll('circle')
        .data(pts)
        .join('circle')
        .attr('cx', d => d.px)
        .attr('cy', d => d.py)
        .attr('r', 4.6)
        .attr('fill', col(i))
        .attr('stroke', SURF)
        .attr('stroke-width', 1.5)
        .on('pointerenter pointermove', (e, d) => tip(e, `<b>${esc(S.C.dname(X.districts[d.id - 1][0], X.districts[d.id - 1][1]))}</b><span>${esc(S.C.DM[m][0])}<b>${esc(f(d.v))}</b></span>`))
        .on('pointerleave', untip);
    });
    return svg.node();
  }
  function distList(i) {
    const it = S.its[i],
      f = S.C.DM[dm()][2],
      ds = districtsOf(it, S.box[i])
        .map(id => [id, S.vals.get(id)])
        .filter(q => Number.isFinite(q[1]))
        .sort((a, b) => b[1] - a[1]);
    if (!ds.length) return `<div><p class="stdl"><i style="background:${col(i)}"></i>${esc(it.name)}</p><p class="note">No district figures.</p></div>`;
    const mx = d3.max(ds, q => q[1]) || 1,
      row = ([id, v]) => `<div><span>${esc(S.C.dname(X.districts[id - 1][0], X.districts[id - 1][1]))}</span><s style="width:${Math.max(2, (v / mx) * 100)}%;background:${S.q(v)}"></s><b>${f(v)}</b></div>`,
      list = ds.length <= 12 ? ds.map(row).join('') : ds.slice(0, 6).map(row).join('') + `<p class="tmgap">… ${ds.length - 12} more …</p>` + ds.slice(-6).map(row).join('');
    return `<div><p class="stdl"><i style="background:${col(i)}"></i>${esc(it.name)}${it.type === 'city' ? ' and around' : ''} <small>${ds.length} district${ds.length > 1 ? 's' : ''}</small></p><div class="bars dbars tmlist">${list}</div></div>`;
  }
  const measHTML = (noNone) =>
    `<div class="stmeas" role="group" aria-label="${noNone ? 'Measure' : 'Colour districts by'}">${MEAS.filter(q => !noNone || q[0] !== 'none')
      .map(([k, n]) => `<button data-m="${k}" aria-pressed="${(noNone ? dm() : S.m) === k}">${esc(n)}</button>`)
      .join('')}</div>`;
  function districtsHTML() {
    return `<div class="stctl">${measHTML(true)}</div><section class="stbox"><div class="stbh"><h2>${esc(S.C.DM[dm()][0])}, every district</h2><p class="stkey"><span><i style="background:${A_COL}"></i>${esc(S.its[0].name)}</span><span><i style="background:${B_COL}"></i>${esc(S.its[1].name)}</span><span><i class="ind"></i>Middle district</span></p></div><div id="stStrip" class="ststripw"></div><p class="note">Each dot is a district (2011 boundaries). Hover or tap a dot for its name.</p></section><section class="stbox"><h2>Ranked</h2><div class="stdcols">${distList(0)}${distList(1)}</div></section>`;
  }

  // ---------- Matrix tab: one column per measure, one panel per place, each column on one scale
  function matrixHTML() {
    const keys = SETS[S.mset].keys,
      P = S.C.points();
    S.mx = keys.map(k => {
      const vals = new Map(),
        all = districtValsFor(k),
        ids = S.its.flatMap((it, i) => districtsOf(it, S.box[i]));
      ids.forEach(id => all.has(id) && vals.set(id, all.get(id)));
      const pool = [...vals.values()],
        scale = niceScale(pool.length >= 5 ? pool : [...all.values()]),
        pr = P.find(q => q[0] === k);
      return { k, all, scale, f: S.C.DM[k][2], v: S.its.map(it => (pr ? pr[3](it) : NaN)), fv: pr ? pr[4] : S.C.DM[k][2] };
    });
    return `<div class="stctl"><div class="seg" role="group" aria-label="Measures">${Object.entries(SETS).filter(([, s]) => s.lay !== 0)
      .map(([k, q]) => `<button data-mset="${k}" aria-pressed="${S.mset === k}">${q.n}</button>`)
      .join('')}</div><span class="stsp"></span><p class="stkey"><span><i style="background:${A_COL}"></i>${esc(S.its[0].name)}</span><span><i style="background:${B_COL}"></i>${esc(S.its[1].name)}</span></p></div>
      <div class="mxcols">${S.mx
        .map(
          (c, j) => `<section class="mxcol"><h3>${esc(SHORT[c.k])}</h3><div class="mxpair">${S.its
            .map(
              (it, i) =>
                `<figure class="mxcell" style="--c:${col(i)};--t:${i ? '#7a5205' : '#6b3a7c'}"><figcaption><b>${esc(it.name)}</b>${Number.isFinite(c.v[i]) ? `<span>${esc(c.fv(c.v[i]))}</span>` : ''}</figcaption><div class="mxmap"><canvas id="smx_${j}_${i}" role="img" aria-label="${esc(it.name)}: ${esc(S.C.DM[c.k][0])} by district${Number.isFinite(c.v[i]) ? ', ' + esc(c.fv(c.v[i])) + ' overall' : ''}"></canvas></div></figure>`,
            )
            .join('')}</div><div class="mxleg">${legendItems(c.scale, c.f)
            .map(([cc, t]) => `<span><i style="background:${cc}"></i>${esc(t)}</span>`)
            .join('')}</div></section>`,
        )
        .join('')}</div>
      <p class="note">Each column shares one colour scale, so the two places can be compared panel by panel. Breaks are rounded from five even groups of the districts shown. The three biggest towns in each view are named. Hover or tap a district for its figure.</p>`;
  }
  const dvCache = new Map();
  function districtValsFor(k) {
    if (dvCache.has(k)) return dvCache.get(k);
    const H = app.vfacts.helpers(),
      out = new Map();
    X.districts.forEach((d, i) => {
      const r = d && H.CEN?.d.get(i + 1);
      if (!r) return;
      const a = S.C.dLand.get(i + 1),
        v = k === 'dens' ? (a ? r.pop / a.area : NaN) : S.C.DM[k][1](r);
      if (Number.isFinite(v)) out.set(i + 1, v);
    });
    dvCache.set(k, out);
    return out;
  }
  function paintMatrix() {
    const list = [];
    S.mx.forEach((c, j) =>
      S.its.forEach((it, i) => {
        const cv = $(`smx_${j}_${i}`);
        if (!cv) return;
        const box = S.box[i],
          inside = it.type === 'state' || it.type === 'zone' ? t => it.ids.includes(t[5]) : null,
          p = {
            C: S.C,
            box: it.type === 'city' ? [it.lo - 0.6, it.la - 0.45, it.lo + 0.6, it.la + 0.45] : box,
            vals: c.all,
            scale: c.scale,
            f: c.f,
            ring: outline(it),
            color: col(i),
            city: it.type === 'city' ? [it.lo, it.la] : null,
            towns: app.matrix.townsIn(it.type === 'city' ? [it.lo - 0.6, it.la - 0.45, it.lo + 0.6, it.la + 0.45] : box, 3, inside).filter(t => !(it.type === 'city' && t[0] === it.name)),
          };
        app.matrix.bindHover(cv, p, $('stTip'), SHORT[c.k]);
        list.push([cv, p]);
      }),
    );
    S.mxList = list;
    app.matrix.paintAll(list);
  }

  // ---------- Maps tab
  function legendHTML() {
    if (S.m === 'none') return '';
    return legendItems(S.q, S.C.DM[S.m][2])
      .map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`)
      .join('');
  }
  function mapsHTML() {
    const ov = S.its.every(it => it.type !== 'city'),
      pts = S.its.some(pointy);
    return `<div class="stctl">${measHTML(false)}</div>
      <div class="stctl stctl2"><div class="seg stview" role="group" aria-label="View"><button data-v="side" aria-pressed="${S.view === 'side'}">Side by side</button><button data-v="overlay" aria-pressed="${S.view === 'overlay'}"${ov ? '' : ' disabled title="Cities have no outline to lay over"'}>True size</button></div>
        ${S.view === 'side' ? `<label class="stsame"><input type="checkbox" id="stSame"${S.same ? ' checked' : ''}><span>Same scale</span></label>` : ''}
        ${pts ? `<label class="stsame"><input type="checkbox" id="stRings"${S.rings ? ' checked' : ''}><span>50 and 100 km rings</span></label>` : ''}
        <label class="stsame"><input type="checkbox" id="stSpot"${S.spot ? ' checked' : ''}><span>Spotlight the places</span></label>
        <label class="stsame"><input type="checkbox" id="stPorts"${S.ports ? ' checked' : ''}><span>Sea ports</span></label>
        <span class="stsp"></span><div class="stleg" aria-label="Colour key">${legendHTML()}</div></div>
      <div class="stmaps ${S.view}">${[0, 1]
        .map(
          i =>
            `<section class="stpane" id="stp${i}"><header class="sth">${
              S.view === 'overlay' && !i
                ? `<i style="background:${A_COL}"></i><b>${esc(S.its[0].name)}</b><small>with</small><i style="background:${B_COL}"></i><b>${esc(S.its[1].name)}</b><small>laid over at true size · drag it</small>`
                : `<i style="background:${col(i)}"></i><b>${esc(S.its[i].name)}</b><small>${esc(S.C.TYPE[S.its[i].type])}</small>`
            }</header><div class="stmap"><canvas id="stc${i}" aria-label="Map of ${esc(S.its[i].name)}: drag to move, scroll or pinch to zoom"></canvas><div class="itip" id="stt${i}" hidden></div></div></section>`,
        )
        .join('')}</div>`;
  }

  // ---------- page
  function pickerHTML(i) {
    const it = S.its[i],
      p = S.prof?.[i],
      P = S.C.points(),
      v = k => {
        const q = P.find(r => r[0] === k);
        const x = q ? q[3](it) : NaN;
        return Number.isFinite(x) ? q[4](x) : null;
      },
      facts = [
        ['People', v('pop')],
        ['Area', v('area')],
        ['Ranked among', p ? `${p.n} ${p.peer}` : null],
      ].filter(f => f[1]);
    return `<div class="stpick" style="--c:${col(i)}"><div class="stpn"><span class="stty">${esc(S.C.TYPE[it.type])}${it.st ? ' · ' + esc(app.D.names[it.st - 1] || '') : ''}</span><b>${esc(it.name)}</b><dl>${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl></div><div class="stfind"><input id="stq${i}" type="search" role="combobox" aria-expanded="false" aria-controls="stl${i}" aria-autocomplete="list" autocomplete="off" aria-label="Change ${i ? 'second' : 'first'} place" placeholder="Change place…"><ul id="stl${i}" role="listbox" aria-label="Matches" hidden></ul></div></div>`;
  }
  function render() {
    const P = $('studio');
    P.querySelector('.stmatch').innerHTML = `${pickerHTML(0)}<div class="stvs"><span aria-hidden="true">vs</span><button class="stswap" id="stSwap" aria-label="Swap the two places" title="Swap">${svgIcon('M7 7h12l-3-3M17 17H5l3 3', 18)}</button></div>${pickerHTML(1)}`;
    $('stVerdict').textContent = verdict();
    $('stVerdict').hidden = !$('stVerdict').textContent;
    P.querySelectorAll('.sttabs [role=tab]').forEach(t => {
      const on = t.dataset.t === S.tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    renderPanel();
    bindPickers();
    $('stSwap').onclick = () => {
      S.its.reverse();
      S.prof?.reverse();
      S.at = null;
      refresh(true);
    };
    app.share.set({ studio: S.its.map(it => it.k).join(','), m: S.m, v: S.view, t: S.tab });
  }
  function renderPanel() {
    const panel = $('stPanel');
    untip();
    S.ro?.disconnect();
    S.cv = [];
    panel.setAttribute('aria-labelledby', 'sttab_' + S.tab);
    panel.className = 'stpanel st-' + S.tab;
    if (S.tab === 'overview') {
      panel.innerHTML = overviewHTML();
      if (S.prof?.every(Boolean)) {
        const sw = Math.max(300, Math.min(540, $('stSpider').clientWidth || 500));
        $('stSpider').append(spiderSVG(sw, Math.round(sw < 420 ? sw * 0.92 : sw * 0.8)));
        if ($('stCatch')) {
          const cw = Math.max(300, $('stCatch').clientWidth || 720),
            c = catchSVG(cw, cw < 500 ? 240 : 300);
          $('stCatch').append(c.node);
          const v = c.at(100);
          $('stCsum').innerHTML = `Within 100 km: <b class="sta">${esc(S.its[0].name)} ${ppl(v[0])}</b> · <b class="stb">${esc(S.its[1].name)} ${ppl(v[1])}</b>`;
        }
        bindOverview();
      }
    } else if (S.tab === 'score') {
      panel.innerHTML = scoreHTML();
      panel.querySelectorAll('.strow[data-m]').forEach(
        b =>
          (b.onclick = () => {
            S.m = b.dataset.m;
            setTab('maps');
          }),
      );
    } else if (S.tab === 'matrix') {
      panel.innerHTML = matrixHTML();
      panel.querySelectorAll('[data-mset]').forEach(
        b =>
          (b.onclick = () => {
            S.mset = b.dataset.mset;
            renderPanel();
          }),
      );
      paintMatrix();
      S.ro = new ResizeObserver(() => {
        clearTimeout(S.mrt);
        S.mrt = setTimeout(() => S && S.tab === 'matrix' && S.mxList && app.matrix.paintAll(S.mxList), 160);
      });
      S.ro.observe(panel.querySelector('.mxcols'));
    } else if (S.tab === 'districts') {
      panel.innerHTML = districtsHTML();
      $('stStrip').append(stripSVG(Math.max(320, $('stStrip').clientWidth || 900)));
      bindMeasures();
    } else {
      panel.innerHTML = mapsHTML();
      S.cv = [$('stc0'), $('stc1')];
      bindMaps();
      bindMeasures();
      panel.querySelectorAll('.stview [data-v]').forEach(
        b =>
          (b.onclick = () => {
            S.view = b.dataset.v;
            S.at = null;
            refresh(true);
          }),
      );
      const chk = (id, key, re) => $(id) && ($(id).onchange = e => ((S[key] = e.target.checked), re ? refresh(true) : redraw()));
      chk('stSame', 'same', true);
      chk('stRings', 'rings');
      chk('stPorts', 'ports');
      chk('stSpot', 'spot');
      S.ro = new ResizeObserver(() => S && S.cv.length && (frame(), redraw()));
      S.ro.observe(panel.querySelector('.stmaps'));
      requestAnimationFrame(() => S && S.cv.length && (frame(), redraw()));
    }
  }
  function bindMeasures() {
    $('stPanel').querySelectorAll('.stmeas [data-m]').forEach(
      b =>
        (b.onclick = () => {
          S.m = b.dataset.m;
          if (S.tab !== 'maps') return refresh(false);
          // on the maps, keep the zoom: just recolour
          prepData();
          $('stPanel').querySelectorAll('.stmeas [data-m]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === S.m)));
          $('stPanel').querySelector('.stleg').innerHTML = legendHTML();
          redraw();
          app.share.set({ studio: S.its.map(it => it.k).join(','), m: S.m, v: S.view, t: S.tab });
        }),
    );
  }
  function bindOverview() {
    const P = $('stPanel'),
      toggle = k => {
        S.open = S.open === k ? null : k;
        P.querySelectorAll('.stlead').forEach(el => {
          const on = el.dataset.dim === S.open;
          el.classList.toggle('open', on);
          el.querySelector('.stlh').setAttribute('aria-expanded', String(on));
          el.querySelector('.stld').hidden = !on;
        });
      };
    P.querySelectorAll('.stlh').forEach(b => (b.onclick = () => toggle(b.parentElement.dataset.dim)));
    P.querySelectorAll('.stspider .sthit').forEach(el => {
      const i = DIMS.findIndex(d => d.k === el.dataset.dim),
        [pa, pb] = S.prof;
      el.addEventListener('pointermove', e =>
        tip(e, `<b>${esc(DIMS[i].n)}</b><span><i style="background:${A_COL}"></i>${esc(S.its[0].name)}<b>${Math.round(pa.dims[i].score)} · ${rk(pa.dims[i].score)}</b></span><span><i style="background:${B_COL}"></i>${esc(S.its[1].name)}<b>${Math.round(pb.dims[i].score)} · ${rk(pb.dims[i].score)}</b></span>`),
      );
      el.addEventListener('pointerleave', untip);
      el.addEventListener('click', () => {
        if (S.open !== el.dataset.dim) toggle(el.dataset.dim);
        P.querySelector(`.stlead[data-dim="${el.dataset.dim}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
    P.querySelectorAll('[data-like]').forEach(
      b =>
        (b.onclick = () => {
          const k = /^\d+$/.test(b.dataset.like) ? +b.dataset.like : b.dataset.like,
            it = S.C.item(k);
          if (!it) return;
          S.its[+b.dataset.into] = it;
          S.at = null;
          refresh(true);
        }),
    );
  }
  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => S && (S.tab === 'overview' || S.tab === 'districts') && renderPanel(), 200);
  });
  function setTab(t) {
    if (!S || !TABS.some(q => q[0] === t)) return;
    S.tab = t;
    refresh(true);
  }
  function refresh(reframe = true) {
    if (!S) return;
    prepData();
    render();

  }
  function bindPickers() {
    [0, 1].forEach(i => {
      const q = $('stq' + i),
        ul = $('stl' + i);
      let hits = [],
        cur = -1;
      const show = () => {
        ul.innerHTML = hits.map((x, j) => `<li role="option" id="sto${i}_${j}" aria-selected="${j === cur}" data-j="${j}"><span class="qt k${x.t}">${x.t}</span><b>${esc(x.n)}</b><small>${esc(x.sub)}</small></li>`).join('');
        ul.hidden = !hits.length;
        q.setAttribute('aria-expanded', String(!!hits.length));
        cur >= 0 ? q.setAttribute('aria-activedescendant', `sto${i}_${cur}`) : q.removeAttribute('aria-activedescendant');
      };
      const choose = x => {
        if (!x) return;
        const it = S.C.item(x.k);
        if (!it) return;
        S.its[i] = it;
        S.at = null;
        refresh(true);
      };
      q.oninput = () => {
        hits = S.C.find(q.value);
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
    });
  }
  function bindMaps() {
    S.zoom = d3
      .zoom()
      .scaleExtent([0.25, 40])
      .filter(e => (S.view !== 'overlay' || e.type === 'wheel' || e.type === 'dblclick') && !e.button && (!e.ctrlKey || e.type === 'wheel'))
      .on('zoom', function (e) {
        const k = S.cv.indexOf(this);
        if (k < 0) return;
        const prev = S.zt[k];
        S.zt[k] = e.transform;
        redraw();
        if (S.view === 'side' && S.same && !S.sync && prev.k !== e.transform.k) {
          const o = 1 - k,
            c = S.cv[o],
            W = c.clientWidth,
            H = c.clientHeight,
            T = effT(o),
            cx = (W / 2 - T.x) / T.k,
            cy = (H / 2 - T.y) / T.k,
            kz = e.transform.k * (S.base[k].k / S.base[o].k),
            b = S.base[o];
          S.sync = true;
          d3.select(c).call(S.zoom.transform, d3.zoomIdentity.translate(W / 2 - b.k * kz * cx - kz * b.x, H / 2 - b.k * kz * cy - kz * b.y).scale(kz));
          S.sync = false;
        }
      });
    S.cv.forEach((c, i) => {
      d3.select(c).call(S.zoom).on('dblclick.zoom', null);
      let drag = null;
      c.addEventListener('pointerdown', e => {
        if (S.view !== 'overlay' || i) return;
        drag = { x: e.clientX, y: e.clientY };
        c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointerup', () => (drag = null));
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(),
          T = effT(i);
        if (drag) {
          S.at = [S.at[0] + (e.clientX - drag.x) / (T.k * KX()), S.at[1] - (e.clientY - drag.y) / T.k];
          drag = { x: e.clientX, y: e.clientY };
          return redraw();
        }
        const x = e.clientX - r.left,
          y = e.clientY - r.top,
          [lo, la] = I.llAt(x, y, T),
          id = app.sr.ready(1) ? app.sr.idAt(1, lo, la) : 0,
          tp = $('stt' + i);
        if (id !== S.hover[i]) {
          S.hover[i] = id;
          redraw();
        }
        if (!id) return (tp.hidden = true);
        const d = X.districts[id - 1],
          v = S.vals.get(id);
        tp.textContent = `${S.C.dname(d[0], d[1])}${S.m !== 'none' && Number.isFinite(v) ? ' · ' + S.C.DM[S.m][2](v) : ''}`;
        tp.hidden = false;
        tp.style.transform = `translate(${Math.min(x + 12, r.width - 170)}px,${y + 14}px)`;
      });
      c.addEventListener('pointerleave', () => {
        S.hover[i] = 0;
        $('stt' + i).hidden = true;
        redraw();
      });
    });
  }

  // ---------- a picture of the comparison: names, scores, differences and both maps
  function mapImage(i, w, h) {
    const c = document.createElement('canvas'),
      s = 2;
    c.width = w * s;
    c.height = h * s;
    const b = S.box,
      ks = b.map(q => fitK(q, w, h)),
      k = Math.min(...ks),
      T = baseT(b[i], S.same ? k : ks[i], w, h);
    I.renderWith(c.getContext('2d'), T, w, h, { s }, marksFor(i, 'side'));
    return c;
  }
  async function saveImage() {
    const Wd = 1600,
      g0 = S.prof?.every(Boolean),
      rows = headlines().top.slice(1, 5),
      mh = 560,
      Hc = 330 + (g0 ? 460 : 0) + mh + 40 + rows.length * 34 + 90,
      c = document.createElement('canvas');
    c.width = Wd;
    c.height = Hc;
    const g = c.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, system-ui, sans-serif';
    g.fillStyle = '#faf7f2';
    g.fillRect(0, 0, Wd, Hc);
    // a title that states the finding, a subtitle with the numbers, the names as the kicker
    if (app.city.ready()) S.conc = S.its.map(it => app.city.concentration(it));
    if (S.conc && !S.conc.every(Number.isFinite)) S.conc = null;
    const lead = headlines().top[0],
      title = lead ? sentence(lead) : `${S.its[0].name} and ${S.its[1].name}, side by side`,
      sub = [verdict().split('. ')[0] + '.', S.conc ? `The most crowded tenth of the land holds ${Math.round(S.conc[0])}% of ${S.its[0].name}'s people and ${Math.round(S.conc[1])}% of ${S.its[1].name}'s.` : ''].filter(q => q.length > 1).join(' ');
    g.font = `600 20px ${sans}`;
    g.fillStyle = A_COL;
    g.fillText(S.its[0].name.toUpperCase(), 48, 58);
    let kx = 48 + g.measureText(S.its[0].name.toUpperCase()).width;
    g.fillStyle = MUTE;
    g.fillText('  VS  ', kx, 58);
    kx += g.measureText('  VS  ').width;
    g.fillStyle = B_COL;
    g.fillText(S.its[1].name.toUpperCase(), kx, 58);
    g.font = `600 44px ${serif}`;
    g.fillStyle = INK;
    let y = wrapText(g, title, 48, 108, Wd - 96, 50) + 36;
    g.font = `21px ${sans}`;
    g.fillStyle = '#46403a';
    y = wrapText(g, sub, 48, y, Wd - 96, 30) + 28;
    if (g0) {
      const svg = spiderSVG(480, 420, true),
        url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)),
        img = await new Promise(r => {
          const im = new Image();
          im.onload = () => r(im);
          im.onerror = () => r(null);
          im.src = url;
        });
      g.fillStyle = SURF;
      g.fillRect(48, y, Wd - 96, 440);
      if (img) g.drawImage(img, 56, y + 10, 480, 420);
      g.font = `600 22px ${sans}`;
      g.fillStyle = INK;
      g.fillText('Six scores (rank among places of the same kind, 0–100)', 560, y + 44);
      S.prof[0].dims.forEach((d, i) => {
        const yy = y + 92 + i * 52,
          a = S.prof[0].dims[i].score,
          b = S.prof[1].dims[i].score;
        g.font = `600 20px ${sans}`;
        g.fillStyle = INK;
        g.fillText(d.n, 560, yy);
        const x0 = 800,
          x1 = 1480,
          sx = v => x0 + ((x1 - x0) * v) / 100;
        g.strokeStyle = HAIR;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x0, yy - 7);
        g.lineTo(x1, yy - 7);
        g.stroke();
        g.strokeStyle = MUTE;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(sx(50), yy - 17);
        g.lineTo(sx(50), yy + 3);
        g.stroke();
        [a, b].forEach((v, j) => {
          if (!Number.isFinite(v)) return;
          g.beginPath();
          g.arc(sx(v), yy - 7, 9, 0, 7);
          g.fillStyle = col(j);
          g.fill();
          g.strokeStyle = SURF;
          g.lineWidth = 2.5;
          g.stroke();
        });
      });
      y += 460;
    }
    const w = (Wd - 96 - 24) / 2;
    [0, 1].forEach(i => {
      const x = 48 + i * (w + 24),
        m = mapImage(i, Math.round(w), mh);
      g.drawImage(m, x, y, w, mh);
      g.strokeStyle = col(i);
      g.lineWidth = 4;
      g.strokeRect(x, y, w, mh);
    });
    y += mh + 52;
    g.font = `500 22px ${sans}`;
    g.fillStyle = INK;
    rows.forEach((r, i) => g.fillText('• ' + sentence(r), 48, y + i * 34));
    g.fillStyle = MUTE;
    g.font = `15px ${sans}`;
    g.fillText(`${S.m === 'none' ? '' : 'Map colours: ' + S.C.DM[S.m][0] + ' by district, one scale for both. '}Scores rank each place among places of its kind (0–100).`, 48, Hc - 52);
    g.fillText('Sources: Census of India 2011; roads, railways, airports, ports and built-up areas from Natural Earth; heights from the map’s elevation grid.', 48, Hc - 28);
    g.font = `600 15px ${sans}`;
    g.fillStyle = INK;
    const stamp = `Classic India · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    g.fillText(stamp, Wd - 48 - g.measureText(stamp).width, Hc - 28);
    c.toBlob(b => b && I.save(b, `compare-${S.its.map(it => it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-vs-')}.png`), 'image/png');
  }

  function wrapText(g, text, x, y, w, lh) {
    let line = '';
    for (const wd of text.split(' ')) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > w && line) {
        g.fillText(line, x, y);
        line = wd;
        y += lh;
      } else line = t;
    }
    g.fillText(line, x, y);
    return y;
  }
  // ---------- both places lit on the main map, everything else faded, zoomed to fit
  async function spotOnMap(keys) {
    const C = app.compare.parts(),
      its = keys.map(k => C.item(k)).filter(Boolean).slice(0, 2);
    if (!its.length) return;
    await Promise.all([C.prep(), I.districts()]);
    const temp = !S;
    if (temp) S = { C, its };
    const shapes = its.map((it, i) => ({ rings: spotRings(it), color: col(i) })),
      boxes = its.map(boxOf),
      b = [d3.min(boxes, q => q[0]), d3.min(boxes, q => q[1]), d3.max(boxes, q => q[2]), d3.max(boxes, q => q[3])];
    if (temp) S = null;
    else close(true);
    app.setMode?.('explore');
    I.setMarks?.(null);
    I.setSpotMany({ shapes, keys: its.map(it => it.k) });
    I.fitBounds(b[0], b[1], b[2], b[3], 0.18);
    const root = $('insp') || document.body;
    $('spotBar')?.remove();
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="spotbar" id="spotBar" role="status"><span class="sbn">${its.map((it, i) => `<i style="background:${col(i)}"></i><b>${esc(it.name)}</b>`).join('<em>and</em>')}</span><button class="pill" id="sbBack">Open in Compare studio</button><button class="pill" id="sbX" aria-label="Clear the spotlight">Clear</button></div>`,
    );
    const clear = () => {
      I.setSpotMany(null);
      $('spotBar')?.remove();
      removeEventListener('keydown', esc1);
      app.share.set(null);
    };
    const esc1 = e => e.key === 'Escape' && !document.querySelector('.studio') && clear();
    addEventListener('keydown', esc1);
    $('sbX').onclick = clear;
    $('sbBack').onclick = () => {
      clear();
      open(its.map(it => it.k));
    };
    app.share.set({ spot: its.map(it => it.k).join(',') });
  }
  async function open(keys, m = 'lit', view = 'side', tab = 'overview') {
    const C = app.compare.parts(),
      its = keys.map(k => C.item(k)).filter(Boolean).slice(0, 2);
    if (its.length < 2) {
      // Fill the gap so the studio always opens: the place picked on the map first, then Mumbai and Delhi.
      const sel = app.inspect.selected?.(),
        T = app.X?.towns || [];
      const extra = [sel?.id ? (sel.lay ? 'd:' + sel.id : sel.id) : null, ...['Mumbai', 'Delhi'].map(n => T.findIndex(t => t[0] === n)).filter(i => i >= 0).map(i => 'c:' + i)];
      for (const k of extra) {
        if (its.length >= 2 || k == null) continue;
        const it = C.item(k);
        if (it && !its.some(o => o.k === it.k)) its.push(it);
      }
      if (its.length < 2) return;
    }
    await Promise.all([C.prep(), I.districts(), app.sr.load(1), app.vfacts.helpers().loadCensus()]);
    close(true);
    S = {
      C,
      its,
      m: MEAS.some(q => q[0] === m) ? m : 'lit',
      view: view === 'overlay' && its.every(it => it.type !== 'city') ? 'overlay' : 'side',
      tab: TABS.some(q => q[0] === tab) ? tab : 'overview',
      same: true,
      rings: false,
      ports: true,
      spot: true,
      mset: 'homes',
      open: null,
      hover: [0, 0],
      zt: [d3.zoomIdentity, d3.zoomIdentity],
      at: null,
      cv: [],
    };
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="studio" id="studio" role="dialog" aria-modal="true" aria-label="Compare studio">
        <div class="stin">
        <header class="sttop"><button class="pill" id="stBack">${svgIcon('M15 5l-7 7 7 7')}Back<span class="stlong"> to the map</span></button><h1>Compare studio</h1><span class="stsp"></span><button class="pill" id="stSpotMap" aria-label="Spotlight these places on the main map">${svgIcon('M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8')}<span class="stlong">Spotlight on map</span></button><button class="pill" id="stWorld" aria-label="See both places on the world map at true size">${svgIcon('M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18')}<span class="stlong">On the world</span></button><button class="pill" id="stLink" aria-label="Copy link">${svgIcon('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1')}<span class="stlong">Copy link</span></button><button class="pill dark" id="stSave">${svgIcon('M12 4v11m0 0l-4-4m4 4l4-4M5 19h14')}Save<span class="stlong"> as image</span></button></header>
        <section class="stmatch" aria-label="The two places"></section>
        <p class="stverdict" id="stVerdict" hidden></p>
        <div class="sttabs" role="tablist" aria-label="Compare views">${TABS.map(([k, n]) => `<button role="tab" id="sttab_${k}" data-t="${k}" aria-controls="stPanel" aria-selected="false" tabindex="-1">${n}</button>`).join('')}</div>
        <div class="stpanel" id="stPanel" role="tabpanel" tabindex="0"></div>
        </div>
        <div class="sttip" id="stTip" role="tooltip" hidden></div>
      </div>`,
    );
    const P = $('studio');
    $('stBack').onclick = () => close();
    $('stLink').onclick = () => app.share.copy({ studio: S.its.map(it => it.k).join(','), m: S.m, v: S.view, t: S.tab }, $('stLink'));
    $('stSave').onclick = saveImage;
    $('stSpotMap').onclick = () => spotOnMap(S.its.map(it => it.k));
    $('stWorld').onclick = () => {
      const ks = S.its.filter(it => it.type !== 'city').map(it => it.k);
      close(true);
      app.truesize.open(ks.join('|') || '');
    };
    const tabs = [...P.querySelectorAll('.sttabs [role=tab]')];
    tabs.forEach((t, i) => {
      t.onclick = () => setTab(t.dataset.t);
      t.onkeydown = e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        setTab(n.dataset.t);
        $('sttab_' + n.dataset.t).focus();
      };
    });
    S.key = e => e.key === 'Escape' && !e.target.closest?.('input') && close();
    addEventListener('keydown', S.key);
    document.body.classList.add('studio-open');
    refresh(true);
    $('stBack').focus();
    // scores: worked out once, then the page fills in
    if (!app.city.ready())
      app.city.build().then(() => {
        if (S) refresh(false);
      });
  }
  function close(silent) {
    if (!S) return;
    removeEventListener('keydown', S.key);
    S.ro?.disconnect();
    $('studio')?.remove();
    document.body.classList.remove('studio-open');
    S = null;
    if (!silent) app.share.set(null);
  }
  return { open, close, isOpen: () => !!S, spotOnMap };
}
