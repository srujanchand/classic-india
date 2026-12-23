// Compare anything side by side: states, zones, districts and cities, up to four, on the same points.
// Items: a state (its id), a zone ('g:<key>'), a district ('d:<id>', 2011 boundaries) or a city ('c:<index into towns>').
// Zones add up their states (census shares from summed counts, heights weighted by area, border = outer edge).
// Districts use their own 2011 Census row; land figures are measured on this map's grid.
// Cities have their own 2011 population and location; census rates for a city are those of the district it sits in, and say so.
import { fmt, esc, people } from '../core/stats.js';
import { PLACE_RAMPS, DIVERGING } from '../core/palette.js';

export function createCompare(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, X } = app,
    $ = id => document.getElementById(id),
    H = () => app.vfacts.helpers();
  const COL = ['#6a4fc9', '#d17d05', '#0a949c', '#8a3a2a']; // validated: every pair stays apart, colour-blind included, on the paper background
  const nm = id => D.names[id - 1],
    r10 = v => fmt(Math.round(v / 10) * 10),
    pct = v => v.toFixed(0) + '%',
    ord = n => n + (['st', 'nd', 'rd'][((((n + 90) % 100) - 10) % 10) - 1] || 'th'),
    km = (a, b) => d3.geoDistance(a, b) * 6371;
  const SUM = ['pop', 'male', 'female', 'literate', 'litM', 'litF', 'hh'],
    HH = ['elec', 'toilet', 'lpg', 'tap', 'phone'];
  const TOWNS = () => app.X.towns || [];
  const TYPE = { state: 'State', zone: 'Zone', district: 'District', city: 'City', area: 'Your area', radius: 'Around a city' };
  const AREAL = { area: 1, radius: 1 }; // hand-drawn areas and circles around cities: measured cell by cell
  const enc = pts => 'a:' + pts.map(p => p[0].toFixed(2) + '_' + p[1].toFixed(2)).join('~');
  // high peaks for "nearest high peak" (heights checked against published surveys)
  const PEAKS = [
    ['Kangchenjunga', 88.147, 27.703, 8586],
    ['Nanda Devi', 79.971, 30.376, 7816],
    ['Kamet', 79.592, 30.92, 7756],
    ['Saser Kangri', 77.752, 34.867, 7672],
    ['Saramati', 95.013, 25.741, 3841],
    ['Anamudi', 77.0615, 10.1696, 2695],
    ['Doddabetta', 76.7337, 11.4021, 2637],
    ['Guru Shikhar', 72.7792, 24.6533, 1722],
    ['Dhupgarh', 78.4263, 22.4582, 1350],
  ];

  // ---- districts: names that need their state to be clear
  const dup = (() => {
    const c = new Map();
    X.districts.forEach(d => d && c.set(d[0], (c.get(d[0]) || 0) + 1));
    return c;
  })();
  const dname = (n, st) =>
    /^(north|south|east|west|central|new delhi|north west|north east|south west|south east|shahdara)$/i.test(n) || dup.get(n) > 1
      ? `${n} (${nm(st)})`
      : n;

  // ---- items
  const memo = new Map();
  function item(k) {
    if (!k) return null;
    if (memo.has(k)) return memo.get(k);
    let it = null;
    const s = String(k);
    if (typeof k === 'number' || /^\d+$/.test(s)) {
      const id = +k;
      if (nm(id)) it = { k: id, type: 'state', name: nm(id), ids: [id], group: false };
    } else if (s.startsWith('g:')) {
      const key = s.slice(2),
        g = app.regions.groups.find(x => x.key === key);
      if (g) it = { k, type: 'zone', name: g.n, ids: app.regions.idsOf(key), group: true, sub: g.sub };
    } else if (/^d:\d+$/.test(s)) {
      const id = +s.slice(2),
        d = X.districts[id - 1];
      if (d) it = { k, type: 'district', id, st: d[1], name: dname(d[0], d[1]), short: d[0], lo: d[2], la: d[3], ids: [] };
    } else if (/^a:/.test(s)) {
      const poly = s
        .slice(2)
        .split('~')
        .map(q => q.split('_').map(Number))
        .filter(q => q.length === 2 && q.every(Number.isFinite));
      if (poly.length >= 3) {
        const ins = TOWNS().filter(t => d3.polygonContains(poly, [t[1], t[2]])).sort((a, b) => b[3] - a[3]),
          [cx, cy] = d3.polygonCentroid(poly),
          near = !ins.length && TOWNS().reduce((m, t) => (Math.hypot(t[1] - cx, t[2] - cy) < Math.hypot(m[1] - cx, m[2] - cy) ? t : m), TOWNS()[0]);
        it = { k, type: 'area', poly, name: ins.length ? `Area around ${ins[0][0]}` : near ? `Area near ${near[0]}` : 'Your area', lo: cx, la: cy, ids: [] };
      }
    } else if (/^r:\d+:\d+$/.test(s)) {
      const [, i, r] = s.split(':').map(Number),
        t = TOWNS()[i];
      if (t && r > 0 && r <= 500)
        it = { k, type: 'radius', i, km: r, name: `${t[0]} + ${r} km`, lo: t[1], la: t[2], poly: d3.geoCircle().center([t[1], t[2]]).radius(r / 111.32).precision(4)().coordinates[0], ids: [] };
    } else if (/^c:\d+$/.test(s)) {
      const i = +s.slice(2),
        t = TOWNS()[i];
      if (t) it = { k, type: 'city', i, name: t[0], lo: t[1], la: t[2], cpop: t[3], st: t[5], ids: [] };
    }
    if (it) memo.set(k, it);
    return it;
  }
  const areal = it => it.type === 'state' || it.type === 'zone';
  const needsDistricts = its => its.some(it => it.type === 'district' || it.type === 'city' || AREAL[it.type]);
  // ---- a drawn area or a circle round a city, measured cell by cell; people and homes shared out from each
  // district by the part of its land inside (people assumed spread evenly within a district)
  function areaStats(it) {
    if (it.as) return it.as;
    if (!ready) return null;
    const { geo } = app,
      C = H().CEN,
      inside = it.type === 'radius' ? (lo, la) => km([lo, la], [it.lo, it.la]) <= it.km : (lo, la) => d3.polygonContains(it.poly, [lo, la]),
      [lo0, lo1] = d3.extent(it.poly, p => p[0]),
      [la0, la1] = d3.extent(it.poly, p => p[1]),
      R = 1 / (geo.lonOf(1) - geo.lonOf(0)),
      x0 = Math.max(0, Math.floor((lo0 - geo.lonOf(0)) * R) - 1),
      x1 = Math.min(D.W - 1, Math.ceil((lo1 - geo.lonOf(0)) * R) + 1),
      y0 = Math.max(0, Math.floor((geo.latOf(0) - la1) * R) - 1),
      y1 = Math.min(D.H - 1, Math.ceil((geo.latOf(0) - la0) * R) + 1);
    let area = 0,
      se = 0,
      max = 0,
      low = 0;
    const dk = new Map(),
      sts = new Map();
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * D.W + x;
        if (!geo.isI(i) || geo.isO(i)) continue;
        const lo = geo.lonOf(x),
          la = geo.latOf(y);
        if (!inside(lo, la)) continue;
        const a = geo.cellKm(y),
          e = Math.max(0, D.E[i]);
        area += a;
        se += e * a;
        max = Math.max(max, e);
        if (e < 300) low += a;
        const d = app.sr.idAt(1, lo, la),
          st = app.sr.idAt(0, lo, la);
        if (d) dk.set(d, (dk.get(d) || 0) + a);
        if (st) sts.set(st, (sts.get(st) || 0) + a);
      }
    const cen = {};
    for (const f of SUM) cen[f] = 0;
    let hh = 0;
    const acc = {};
    for (const f of HH) acc[f] = 0;
    let nd = 0;
    for (const [d, a] of dk) {
      const r = C?.d.get(d),
        q = dLand.get(d);
      if (!r || !q) continue;
      const sh = Math.min(1, a / q.area);
      if (sh >= 0.1) nd++;
      for (const f of SUM) cen[f] += r[f] * sh;
      hh += r.hh * sh;
      for (const f of HH) acc[f] += r[f] * r.hh * sh;
    }
    for (const f of HH) cen[f] = hh ? acc[f] / hh : NaN;
    const towns = TOWNS().filter(t => inside(t[1], t[2])).sort((a, b) => b[3] - a[3]);
    return (it.as = {
      area,
      mean: area ? se / area : NaN,
      max,
      low: area ? (low / area) * 100 : NaN,
      cen: area && cen.pop ? cen : null,
      nd,
      states: [...sts].sort((a, b) => b[1] - a[1]).map(q => nm(q[0])),
      towns,
    });
  }

  // ---- district land figures and the district each city sits in (measured once, on this map's grid)
  let ready = false,
    preparing = null;
  const dLand = new Map();
  function prep() {
    if (ready) return Promise.resolve();
    return (preparing ??= (async () => {
      await H().loadCensus();
      await I.districts();
      await app.sr.load(1);
      const { geo } = app;
      for (let i = 0; i < D.W * D.H; i++)
        if (geo.isI(i) && !geo.isO(i)) {
          const x = i % D.W,
            y = (i / D.W) | 0,
            id = app.sr.idAt(1, geo.lonOf(x), geo.latOf(y));
          if (!id) continue;
          const a = geo.cellKm(y),
            e = Math.max(0, D.E[i]);
          let q = dLand.get(id);
          if (!q) dLand.set(id, (q = { area: 0, se: 0, max: 0, low: 0 }));
          q.area += a;
          q.se += e * a;
          q.max = Math.max(q.max, e);
          if (e < 300) q.low += a;
        }
      // districts too small for the ~9 km grid (city districts): area from their outline, height at their centre
      X.districts.forEach((d, k) => {
        if (!d || dLand.has(k + 1)) return;
        const a = I.facts(1, k + 1)?.area;
        if (!a) return;
        const e = Math.max(0, app.geo.sampleE(d[2], d[3]) || 0);
        dLand.set(k + 1, { area: a, se: e * a, max: e, low: e < 300 ? a : 0 });
      });
      ready = true;
    })());
  }
  const cityDistrict = it => (it.cd ??= app.sr.ready(1) ? app.sr.idAt(1, it.lo, it.la) || 0 : 0);
  const info = it => (it.pi ??= H().pointInfo(it.lo, it.la));

  function census(it) {
    const C = H().CEN;
    if (!C) return null;
    if (it.type === 'state') return C.s.get(it.ids[0]);
    if (it.type === 'district') return C.d.get(it.id);
    if (it.type === 'city') return cityDistrict(it) ? C.d.get(cityDistrict(it)) : null;
    if (AREAL[it.type]) return areaStats(it)?.cen || null;
    const rows = it.ids.map(id => C.s.get(id)).filter(Boolean);
    if (!rows.length) return null;
    const o = {};
    for (const f of SUM) o[f] = d3.sum(rows, r => r[f]);
    for (const f of HH) o[f] = d3.sum(rows, r => r[f] * r.hh) / o.hh;
    return o;
  }
  function land(it) {
    if (it.type === 'district') {
      const q = dLand.get(it.id);
      return q ? { area: q.area, mean: q.se / q.area, max: q.max, low: (q.low / q.area) * 100 } : { area: NaN, mean: NaN, max: NaN, low: NaN };
    }
    if (it.type === 'city') return { area: NaN, mean: NaN, max: NaN, low: NaN };
    if (AREAL[it.type]) {
      const a = areaStats(it);
      return a ? { area: a.area, mean: a.mean, max: a.max, low: a.low } : { area: NaN, mean: NaN, max: NaN, low: NaN };
    }
    const ss = H().stateStats(),
      s = it.ids.map(id => ss.get(id)),
      area = d3.sum(s, q => q.area);
    if (!s.some(q => Number.isFinite(q.max))) return { area, mean: NaN, max: NaN, low: NaN }; // islands too small for the height data
    return {
      area,
      mean: d3.sum(s, q => q.mean * q.area) / area,
      max: d3.max(s, q => q.max),
      low: (d3.sum(s, q => q.low300 * q.area) / area) * 100,
    };
  }
  function edges(it) {
    const h = H();
    if (it.type === 'state') {
      const F = I.facts(0, it.ids[0]);
      return { total: F?.total, coast: F?.coast > 1 ? F.coast : 0, nb: F?.share.length || 0 };
    }
    if (it.type !== 'zone') return { total: NaN, coast: NaN, nb: NaN };
    const st = app.regions.stats(it.ids),
      names = new Set(it.ids.map(nm)),
      nb = new Set();
    for (const n of h.compute().nbs) if (names.has(n.n)) for (const o of n.s) if (!names.has(o)) nb.add(o);
    return { total: st.total, coast: st.coast > 1 ? st.coast : 0, nb: nb.size };
  }
  const abroad = it => (areal(it) ? d3.sum(it.ids, id => H().abroadKm(nm(id))) : NaN);
  const countries = it =>
    areal(it) ? [...new Set(it.ids.flatMap(id => (H().F2?.stateCountries?.[nm(id)] || []).map(q => q[0])))].join(', ') || '—' : '';
  const where = it => (it.type === 'city' || it.type === 'district' ? [it.lo, it.la] : null);
  function nearestPeak(it) {
    const p = where(it);
    if (!p) return '';
    const best = PEAKS.map(q => [q, km(p, [q[1], q[2]])]).sort((a, b) => a[1] - b[1])[0];
    return `${best[0][0]} (${fmt(best[0][3])} m), ${r10(best[1])} km`;
  }

  // ---- points: [key, group, label, value(item), format, india value, text-only, extensive, note(item)]
  function points() {
    const h = H(),
      R = h.RATE,
      all = h.CEN?.all,
      c = census,
      viaDistrict = it => (it.type === 'city' ? 'its district' : AREAL[it.type] ? 'estimate' : ''),
      est = it => (AREAL[it.type] ? 'estimate' : '');
    return [
      ['area', 'Land', 'Area', it => land(it).area, v => fmt(v < 1000 ? Math.round(v) : Math.round(v / 100) * 100) + ' km²', h.TOTAL, false, true],
      ['mean', 'Land', 'Average height', it => land(it).mean, v => fmt(Math.round(v)) + ' m', null],
      ['here', 'Land', 'Height at the city', it => (it.type === 'city' ? info(it).e : NaN), v => fmt(Math.round(v / 10) * 10) + ' m', null],
      ['max', 'Land', 'Highest ground (9 km average)', it => land(it).max, v => r10(v) + ' m', null],
      ['low', 'Land', 'Land below 300 m', it => land(it).low, pct, null],
      [
        'dist',
        'Land',
        'Districts (2011 boundaries on this map)',
        it => (areal(it) ? X.districts.filter(d => d && it.ids.includes(d[1])).length : AREAL[it.type] ? areaStats(it)?.nd ?? NaN : NaN),
        v => String(v),
        X.districts.filter(Boolean).length,
        false,
        true,
        it => (AREAL[it.type] ? 'with 10%+ of their land inside' : ''),
      ],
      ['pop', 'People, 2011', 'People', it => (it.type === 'city' ? it.cpop : c(it)?.pop), people, all?.pop, false, true, est],
      ['dens', 'People, 2011', 'People per km²', it => (c(it) && !(it.type === 'city') ? c(it).pop / land(it).area : NaN), v => fmt(Math.round(v)), all ? all.pop / h.TOTAL : null, false, false, est],
      ['lit', 'People, 2011', 'Can read and write (all ages)', it => c(it) && R.lit(c(it)), pct, all && R.lit(all), false, false, viaDistrict],
      ['gap', 'People, 2011', 'Reading gap, men minus women (points)', it => c(it) && R.gap(c(it)), v => v.toFixed(0), all && R.gap(all), false, false, viaDistrict],
      ['sex', 'People, 2011', 'Women per 1,000 men', it => c(it) && R.sex(c(it)), v => String(Math.round(v)), all && R.sex(all), false, false, viaDistrict],
      ['elec', 'Homes, 2011', 'Electric light', it => c(it)?.elec, pct, all?.elec, false, false, viaDistrict],
      ['toilet', 'Homes, 2011', 'Toilet at home', it => c(it)?.toilet, pct, all?.toilet, false, false, viaDistrict],
      ['lpg', 'Homes, 2011', 'Cooking gas (LPG)', it => c(it)?.lpg, pct, all?.lpg, false, false, viaDistrict],
      ['tap', 'Homes, 2011', 'Tap water', it => c(it)?.tap, pct, all?.tap, false, false, viaDistrict],
      ['phone', 'Homes, 2011', 'Any phone', it => c(it)?.phone, pct, all?.phone, false, false, viaDistrict],
      ['sea', 'Place', 'To the sea', it => (where(it) ? info(it).dist : NaN), v => fmt(v) + ' km', null],
      ['rain', 'Place', 'Rain here goes to', it => (where(it) ? [info(it).sea, info(it).basin].filter(Boolean).join(' · ') || '—' : ''), v => esc(v), null, true],
      ['sun', 'Place', 'Sun today (IST)', it => (where(it) ? info(it).sun || '—' : ''), v => esc(v), null, true],
      ['peak', 'Place', 'Nearest high peak', nearestPeak, v => esc(v), null, true],
      ['inside', 'Place', 'Biggest cities inside', it => (AREAL[it.type] ? areaStats(it)?.towns.slice(0, 3).map(t => t[0]).join(', ') || 'none of the mapped cities' : ''), v => esc(v), null, true],
      ['sts', 'Place', 'States it takes in', it => (AREAL[it.type] ? areaStats(it)?.states.slice(0, 4).join(', ') || '—' : ''), v => esc(v), null, true],
      ['inst', 'Place', 'State', it => (it.type === 'city' || it.type === 'district' ? nm(it.st) || '—' : ''), v => esc(v), null, true],
      ['total', 'Borders and water', 'Border all round (outer edge)', it => edges(it).total, v => r10(v) + ' km', null],
      ['coast', 'Borders and water', 'Coastline', it => edges(it).coast, v => (v ? r10(v) + ' km' : 'none'), null],
      ['abroad', 'Borders and water', 'Border with other countries', abroad, v => (v ? r10(v) + ' km' : 'none'), null],
      ['nb', 'Borders and water', 'Neighbouring states and UTs (outside it)', it => edges(it).nb, v => String(v), null],
      ['ctry', 'Borders and water', 'Countries it touches', countries, v => esc(v), null, true],
      [
        'cap',
        'Borders and water',
        'Capital, or states in the group',
        it => (it.type === 'zone' ? `${it.ids.length} states and UTs` : it.type === 'state' ? h.CAP[it.name]?.[0] || '—' : ''),
        v => esc(v),
        null,
        true,
      ],
    ];
  }

  // ---- ranks: states among 36, districts in their state and in India, cities among all mapped cities
  const rankMemo = new Map();
  function ranked(P, type) {
    const key = P[0] + ':' + type;
    if (rankMemo.has(key)) return rankMemo.get(key);
    let list = [];
    if (type === 'state') list = [...I.feat[0].keys()].map(id => [id, P[3](item(id))]);
    else if (type === 'district') list = X.districts.map((d, k) => (d ? ['d:' + (k + 1), P[3](item('d:' + (k + 1)))] : null)).filter(Boolean);
    else if (type === 'city') list = TOWNS().map((t, i) => ['c:' + i, P[3](item('c:' + i))]);
    list = list.filter(q => Number.isFinite(q[1])).sort((a, b) => b[1] - a[1]);
    rankMemo.set(key, list);
    return list;
  }
  function context(P, it, v) {
    if (v === 0 || !Number.isFinite(v)) return '&nbsp;';
    if (AREAL[it.type] && P[8]?.(it)) return P[8](it);
    if (it.type === 'zone' || AREAL[it.type]) return P[7] && P[5] ? `${((v / P[5]) * 100).toFixed(v / P[5] < 0.1 ? 1 : 0)}% of India` : '&nbsp;';
    if (it.type === 'city' && P[8]?.(it)) return P[8](it);
    if (it.type === 'city' && !['pop', 'here', 'sea'].includes(P[0])) return '&nbsp;';
    if (it.type === 'district' && !ready) return '&nbsp;';
    const list = ranked(P, it.type),
      r = list.findIndex(q => q[0] === it.k) + 1;
    if (!r) return '&nbsp;';
    if (it.type === 'state') return ord(r) + ' of 36';
    if (it.type === 'city') return `${ord(r)} of ${list.length} cities`;
    const inSt = list.filter(q => item(q[0])?.st === it.st),
      rs = inSt.findIndex(q => q[0] === it.k) + 1;
    return `${ord(rs)} of ${inSt.length} in state · ${ord(r)} in India`;
  }

  // ---- same-scale shapes (a zone is its member states in one colour; a city is a dot)
  function ringsOf(it) {
    if (AREAL[it.type]) return [it.poly];
    if (it.type === 'district') {
      const f = I.feat[1]?.get(it.id);
      return f ? (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]) : [];
    }
    return it.ids.flatMap(id => {
      const g = I.feat[0].get(id).geometry;
      return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]);
    });
  }
  function shapes(its, W) {
    const kx = Math.cos((22 * Math.PI) / 180),
      polys = its
        .map((it, ci) => {
          if (it.type === 'city') return null;
          const rings = ringsOf(it);
          if (!rings.length) return null;
          const b = d3.geoBounds({ type: 'Polygon', coordinates: [rings.flat()] }),
            all = rings.flat(),
            x0 = d3.min(all, q => q[0]),
            y0 = d3.min(all, q => q[1]);
          void b;
          return { it, ci, rings, x0, y0, w: (d3.max(all, q => q[0]) - x0) * 111.32 * kx, h: (d3.max(all, q => q[1]) - y0) * 111.32 };
        })
        .filter(Boolean);
    if (!polys.length) return '';
    const gap = 14,
      k = Math.min((W - gap * (polys.length + 1)) / d3.sum(polys, p => p.w), 160 / d3.max(polys, p => p.h)),
      Hh = d3.max(polys, p => p.h) * k + 52;
    let x = gap,
      end = -1e9,
      up = false;
    const body = polys
      .map(p => {
        const ox = x;
        x += p.w * k + gap;
        const P = rr =>
          rr
            .map(r => {
              const st = Math.max(1, Math.ceil(r.length / 240));
              return (
                'M' +
                r
                  .filter((_, j) => j % st === 0)
                  .map(([lo, la]) => `${(ox + (lo - p.x0) * 111.32 * kx * k).toFixed(1)},${(Hh - 36 - (la - p.y0) * 111.32 * k).toFixed(1)}`)
                  .join('L') +
                'Z'
              );
            })
            .join('');
        const lab = p.it.type === 'district' ? p.it.short : p.it.name,
          cx = ox + (p.w * k) / 2,
          lw = Math.min(18, lab.length) * 6.3;
        up = cx - lw / 2 < end + 4 && !up;
        end = Math.max(end, cx + lw / 2);
        return `<path d="${P(p.rings)}" fill="${COL[p.ci]}" fill-opacity=".85" stroke="#ffffff" stroke-width=".5"/><text x="${Math.max(lw / 2, Math.min(W - lw / 2, cx))}" y="${Hh - (up ? 4 : 18)}" text-anchor="middle" class="cmplab">${esc(lab.length > 18 ? lab.slice(0, 17) + '…' : lab)}</text>`;
      })
      .join('');
    return `<p class="lbl cmpcap">Same scale</p><svg class="cmpshapes" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Outlines at the same scale">${body}</svg>`;
  }
  // a name on one line, or on two when the space is narrow
  function nameLines(n, w, x) {
    if (n.length * 6.4 <= w) return esc(n);
    const ws = n.split(' ');
    if (ws.length < 2) return esc(n);
    const cut = d3.minIndex(d3.range(1, ws.length), k => Math.abs(ws.slice(0, k).join(' ').length - n.length / 2)) + 1,
      m = Math.max(4, Math.floor(w / 6.4)),
      sh = t => esc(t.length > m + 3 ? t.slice(0, m + 1) + '…' : t);
    return `<tspan x="${x.toFixed(1)}">${sh(ws.slice(0, cut).join(' '))}</tspan><tspan x="${x.toFixed(1)}" dy="13">${sh(ws.slice(cut).join(' '))}</tspan>`;
  }
  // people as circles: area stands for people
  function circles(its, W) {
    const v = its.map((it, i) => [it, i, it.type === 'city' ? it.cpop : census(it)?.pop]).filter(q => Number.isFinite(q[2]) && q[2] > 0);
    if (v.length < 2) return '';
    const mx = d3.max(v, q => q[2]),
      R = Math.min(56, (W - 20) / (v.length * 2.3)),
      r = p => Math.max(3, R * Math.sqrt(p / mx)),
      step = W / v.length,
      Hh = R * 2 + (v.some(q => q[0].name.length * 6.4 > step) ? 58 : 44);
    const body = v
      .map(
        ([it, i, p], j) =>
          `<circle class="grow" cx="${(step * (j + 0.5)).toFixed(1)}" cy="${R + 8}" r="${r(p).toFixed(1)}" fill="${COL[i]}" fill-opacity=".85"><title>${esc(it.name)}: ${people(p)}</title></circle><text x="${(step * (j + 0.5)).toFixed(1)}" y="${R * 2 + 24}" text-anchor="middle" class="cmplab">${nameLines(it.name, step, step * (j + 0.5))}</text><text x="${(step * (j + 0.5)).toFixed(1)}" y="${Hh - 6}" text-anchor="middle" class="sxt">${people(p)}</text>`,
      )
      .join('');
    return `<p class="lbl cmpcap">People, 2011 (circle area)</p><svg class="cmpcircles" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="People as circles">${body}</svg>`;
  }
  // between places: distances, and the ground along the line between the first two
  function between(its, W) {
    const pl = its.map((it, i) => [it, i]).filter(([it]) => where(it));
    if (pl.length < 2) return '';
    const pairs = [];
    for (let a = 0; a < pl.length; a++) for (let b = a + 1; b < pl.length; b++) pairs.push([pl[a], pl[b]]);
    const list = pairs
      .map(([[a, i], [b, j]]) => {
        const d = km(where(a), where(b));
        return `<li><i style="background:${COL[i]}"></i><i style="background:${COL[j]}"></i>${esc(a.name)} – ${esc(b.name)}: <b>${r10(d)} km</b> <small>straight line; by road roughly ${r10(d * 1.3)} km</small></li>`;
      })
      .join('');
    const [[a, i], [b, j]] = pairs[0],
      ip = d3.geoInterpolate(where(a), where(b)),
      n = 120,
      hs = d3.range(n + 1).map(t => Math.max(0, app.hires.sample(...ip(t / n)) || 0)),
      mx = Math.max(200, d3.max(hs)),
      Hh = 90,
      x = t => 8 + (t / n) * (W - 16),
      y = v => Hh - 18 - (v / mx) * (Hh - 34),
      line = hs.map((v, t) => `${t ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(''),
      d = km(where(a), where(b));
    const prof = `<svg class="cmpprof" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Ground between ${esc(a.name)} and ${esc(b.name)}"><path d="${line}L${x(n)},${Hh - 18}L${x(0)},${Hh - 18}Z" fill="#e6e8ec"/><path d="${line}" fill="none" stroke="#8a6a44" stroke-width="1.4"/><circle cx="${x(0)}" cy="${y(hs[0])}" r="4" fill="${COL[i]}"/><circle cx="${x(n)}" cy="${y(hs[n])}" r="4" fill="${COL[j]}"/><text x="${x(0)}" y="${Hh - 4}" class="sxt">${esc(a.name)}</text><text x="${x(n)}" y="${Hh - 4}" text-anchor="end" class="sxt">${esc(b.name)}</text><text x="${W / 2}" y="12" text-anchor="middle" class="sxt">highest ${r10(d3.max(hs))} m along ${r10(d)} km</text></svg>`;
    return `<p class="lbl cmpcap">Between them</p><ul class="cmppairs">${list}</ul>${prof}<p class="note" style="margin-top:2px">The ground along the straight line between the first two, from heights averaged over about 2 km.</p>`;
  }

  // ---- the story: the biggest differences in plain words (three shown, the rest folded)
  function sentences(its, P) {
    const v = k => its.map(it => [it, P.find(p => p[0] === k)[3](it)]).filter(q => Number.isFinite(q[1])),
      out = [],
      add = (sc, t) => out.push([sc, t]),
      dnote = (a, b) => (a[0].type === 'city' || b[0].type === 'city' ? ' (for a city, the figure of its district)' : ''),
      top = a => a.reduce((m, q) => (q[1] > m[1] ? q : m)),
      low = a => a.reduce((m, q) => (q[1] < m[1] ? q : m)),
      x = r => r.toFixed(r < 10 ? 1 : 0);
    const po = v('pop');
    if (po.length > 1) {
      const [a, b] = [top(po), low(po)];
      add(Math.log(a[1] / b[1]), `${a[0].name} had ${x(a[1] / b[1])} times as many people as ${b[0].name} in 2011.`);
    }
    // the biggest city or district beside the states: more people than how many of them
    const sp = ranked(
      P.find(p => p[0] === 'pop'),
      'state',
    );
    const small = po.filter(([it]) => it.type === 'city' || it.type === 'district').sort((a, b) => b[1] - a[1])[0];
    if (small) {
      const n = sp.filter(q => q[1] < small[1]).length;
      if (n >= 3) add(0.9 + n / 36, `${small[0].name} alone had more people than ${n} of the 36 states and UTs.`);
    }
    const ar = v('area');
    if (ar.length > 1) {
      const [a, b] = [top(ar), low(ar)];
      add(Math.log(a[1] / b[1]) * 0.8, `${a[0].name} could hold ${b[0].name} ${x(a[1] / b[1])} times over.`);
    }
    const li = v('lit');
    if (li.length > 1) {
      const [a, b] = [top(li), low(li)];
      if (a[1] - b[1] >= 2)
        add((a[1] - b[1]) / 12, `Reading and writing: ${a[0].name} ${a[1].toFixed(0)}%, ${b[0].name} ${b[1].toFixed(0)}%, a gap of ${(a[1] - b[1]).toFixed(0)} points${dnote(a, b)}.`);
    }
    const to = v('toilet');
    if (to.length > 1) {
      const [a, b] = [top(to), low(to)];
      if (a[1] - b[1] >= 10) add((a[1] - b[1]) / 18, `Toilets at home: ${a[1].toFixed(0)}% in ${a[0].name} against ${b[1].toFixed(0)}% in ${b[0].name}${dnote(a, b)}.`);
    }
    const de = v('dens');
    if (de.length > 1) {
      const [a, b] = [top(de), low(de)];
      add(Math.log(a[1] / b[1]) * 0.9, `Most crowded: ${a[0].name}, ${fmt(Math.round(a[1]))} people per km² against ${fmt(Math.round(b[1]))} in ${b[0].name}.`);
    }
    const ht = its.map(it => [it, it.type === 'city' ? info(it).e : land(it).mean]).filter(q => Number.isFinite(q[1]));
    if (ht.length > 1) {
      const [a, b] = [top(ht), low(ht)];
      if (a[1] - b[1] > 100) add((a[1] - b[1]) / 700, `${a[0].name} sits about ${fmt(Math.round((a[1] - b[1]) / 10) * 10)} m higher than ${b[0].name}.`);
    }
    const ci = its.filter(where);
    if (ci.length >= 2) add(0.7, `${ci[0].name} and ${ci[1].name} are ${r10(km(where(ci[0]), where(ci[1])))} km apart in a straight line.`);
    if (ar.length) {
      const PL = H().PLACES,
        near = v => PL.reduce((m, q) => (Math.abs(Math.log(q[1] / v)) < Math.abs(Math.log(m[1] / v)) ? q : m));
      const sz = ar.slice(0, 2).map(([it, a]) => {
        const q = near(a),
          r = a / q[1];
        return `${it.name} is ${r > 1.08 ? r.toFixed(1) + ' times' : r < 0.92 ? Math.round(r * 100) + '% of' : 'about'} the size of ${q[0]}`;
      });
      add(0.3, sz.join('; ') + '.');
    }
    const co = v('coast'),
      no = co.filter(q => !q[1]);
    if (no.length && no.length < co.length) {
      const n = no.map(q => q[0].name);
      add(0.4, `${n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0]} ${n.length > 1 ? 'have' : 'has'} no coast.`);
    }
    out.sort((a, b) => b[0] - a[0]);
    out.forEach((q, i) => (out[i] = q[1]));
    const li3 = out.slice(0, 3).map(s => `<li>${esc(s)}</li>`).join(''),
      rest = out.slice(3);
    return `<p class="lbl cmpcap">In short</p><ul class="cmps">${li3}</ul>${rest.length ? `<details class="cmpmore"><summary>${rest.length} more difference${rest.length > 1 ? 's' : ''}</summary><ul class="cmps">${rest.map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>` : ''}`;
  }

  // ---- the table: growing bars, highest and lowest marked, ranks under each value, India beside the label
  function rowsHTML(its) {
    let grp = '',
      out = '';
    for (const p of points()) {
      const vals = its.map(it => p[3](it));
      if (p[6] ? vals.every(v => !v) : !vals.some(Number.isFinite)) continue;
      if (p[1] !== grp) {
        grp = p[1];
        out += `<h3 class="crg">${esc(grp)}</h3>`;
      }
      const nums = vals.filter(Number.isFinite),
        mx = Math.max(...nums, 1e-9),
        hi = Math.max(...nums);
      out += `<div class="crm"><h4>${esc(p[2])}${!p[6] && p[5] != null ? `<small>India ${p[4](p[5])}</small>` : ''}</h4>${vals
        .map((v, i) => {
          const n = `<span><i style="background:${COL[i]}"></i>${esc(its[i].type === 'district' ? its[i].short : its[i].name)}</span>`;
          if (p[6]) return `<div class="crt">${n}<b>${v ? p[4](v) : '—'}</b></div>`;
          if (!Number.isFinite(v)) return `<div class="crr">${n}<s></s><b>—</b></div>`;
          const c = context(p, its[i], v);
          return `<div class="crr${v === hi && nums.length > 1 ? ' top' : ''}">${n}<s><u style="width:${Math.max(2, (v / mx) * 100)}%;background:${COL[i]}"></u></s><b>${p[4](v)}${c && c !== '&nbsp;' ? `<small>${c}</small>` : ''}</b></div>`;
        })
        .join('')}</div>`;
    }
    return `<div class="crows">${out}</div>`;
  }
  function table(its, big) {
    if (!big && its.length > 2) return rowsHTML(its);
    const P = points();
    let grp = '',
      rows = '';
    for (const p of P) {
      const vals = its.map(it => p[3](it));
      if (p[6] ? vals.every(v => !v) : !vals.some(Number.isFinite)) continue;
      if (p[1] !== grp) {
        grp = p[1];
        rows += `<tr class="cg"><th colspan="${its.length + 1 + (big ? 1 : 0)}">${esc(grp)}</th></tr>`;
      }
      if (p[6]) {
        rows += `<tr><th>${esc(p[2])}</th>${vals.map(v => `<td class="tx">${v ? p[4](v) : '—'}</td>`).join('')}${big ? '<td></td>' : ''}</tr>`;
        continue;
      }
      const nums = vals.filter(Number.isFinite),
        mx = Math.max(...nums, 1e-9),
        hi = Math.max(...nums),
        lo = Math.min(...nums),
        mark = nums.length > 1 && hi !== lo,
        india = p[5] != null && !big ? `<small class="ind">India ${p[4](p[5])}</small>` : '';
      rows += `<tr><th>${esc(p[2])}${india}</th>${vals
        .map((v, i) =>
          Number.isFinite(v)
            ? `<td${mark && v === hi ? ' class="hi"' : ''}><b>${p[4](v)}${mark && v === hi ? '<em class="wb up" title="Highest of these">▲<span class="sr"> highest</span></em>' : mark && v === lo ? '<em class="wb dn" title="Lowest of these">▼<span class="sr"> lowest</span></em>' : ''}</b><s style="width:${Math.max(2, (v / mx) * 100)}%;background:${COL[i]}"></s><small>${context(p, its[i], v)}</small></td>`
            : '<td>—</td>',
        )
        .join('')}${big ? `<td class="in">${p[5] != null ? p[4](p[5]) : '—'}</td>` : ''}</tr>`;
    }
    const head = `<tr><th></th>${its
      .map(
        (it, i) =>
          `<th class="sh"><i style="background:${COL[i]}"></i>${esc(it.name)}<small class="gs">${it.type === 'zone' ? `${it.ids.length} states and UTs` : it.type === 'city' || it.type === 'district' ? `${TYPE[it.type]} · ${esc(nm(it.st) || '')}` : AREAL[it.type] ? TYPE[it.type] : 'State'}</small></th>`,
      )
      .join('')}${big ? '<th class="sh in">India</th>' : ''}</tr>`;
    return `<table class="cmpx${big ? ' big' : ''}">${head}${rows}</table>`;
  }

  // ---- districts most like one: closest on reading, women per men, homes and crowding (each measure scaled to its spread)
  const TW = ['lit', 'sex', 'elec', 'toilet', 'lpg', 'tap', 'phone'];
  let twinZ = null;
  function twins(it, n = 3) {
    if (!ready || it.type !== 'district') return [];
    const C = H().CEN,
      R = H().RATE;
    if (!twinZ) {
      const rows = [];
      X.districts.forEach((d, k) => {
        const r = d && C.d.get(k + 1),
          q = dLand.get(k + 1);
        if (!r || !q) return;
        rows.push([k + 1, [R.lit(r), R.sex(r), r.elec, r.toilet, r.lpg, r.tap, r.phone, Math.log10(r.pop / q.area)]]);
      });
      const m = d3.range(TW.length + 1).map(j => d3.mean(rows, q => q[1][j])),
        s = d3.range(TW.length + 1).map(j => d3.deviation(rows, q => q[1][j]) || 1);
      twinZ = new Map(rows.map(([id, v]) => [id, v.map((x, j) => (x - m[j]) / s[j])]));
    }
    const me = twinZ.get(it.id);
    if (!me) return [];
    return [...twinZ]
      .filter(([id]) => id !== it.id)
      .map(([id, v]) => [id, d3.sum(v, (x, j) => (x - me[j]) ** 2)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, n)
      .map(q => 'd:' + q[0]);
  }

  // ---- presets: zones, districts at the extremes, cities
  const townIdx = name => TOWNS().findIndex(t => t[0].toLowerCase() === name.toLowerCase());
  function extremes(f) {
    const C = H().CEN,
      list = [];
    X.districts.forEach((d, k) => {
      const r = d && C?.d.get(k + 1),
        q = dLand.get(k + 1);
      if (r && q) {
        const v = f(r, q);
        if (Number.isFinite(v)) list.push([k + 1, v]);
      }
    });
    list.sort((a, b) => b[1] - a[1]);
    return list.length ? ['d:' + list[0][0], 'd:' + list.at(-1)[0]] : [];
  }
  // states by an economy measure (RBI handbook); big states only for "richest and poorest" so tiny territories don't win
  const SMALL = ['Delhi', 'Chandigarh', 'Puducherry', 'Andaman & Nicobar', 'Goa', 'Sikkim'];
  const econSorted = k =>
    app.econ?.ready()
      ? [...app.econ.values(k)].filter(([id]) => k !== 'epc' || !SMALL.includes(nm(id))).sort((a, b) => b[1] - a[1])
      : [];
  const econPair = k => {
    const v = econSorted(k);
    return v.length ? [v[0][0], v.at(-1)[0]] : [];
  };
  const econTop = (k, n) => econSorted(k).slice(0, n).map(q => q[0]);
  const PRESETS = [
    ['Zones', 'North and South zones', () => ['g:zone-north', 'g:zone-south']],
    ['Zones', 'Four zones', () => ['g:zone-north', 'g:zone-central', 'g:zone-east', 'g:zone-south']],
    ['Zones', 'Seven Sisters and South India', () => ['g:seven-sisters', 'g:south']],
    ['Zones', 'Himalaya and Western Ghats states', () => ['g:himalayan', 'g:ghats']],
    ['Economy', 'Richest and poorest per person', () => econPair('epc')],
    ['Economy', 'Fastest and slowest growing', () => econPair('egr')],
    ['Economy', 'Biggest economies', () => econTop('esdp', 4)],
    ['Economy', 'Most farming, most industry', () => [...econTop('eagri', 1), ...econTop('eind', 1)]],
    ['Districts', 'Most and least literate', () => extremes(r => H().RATE.lit(r))],
    ['Districts', 'Most and least crowded', () => extremes((r, q) => r.pop / q.area)],
    ['Districts', 'Best and worst for toilets', () => extremes(r => r.toilet)],
    ['Cities', 'Four metros', () => ['Mumbai', 'Delhi', 'Kolkata', 'Chennai'].map(townIdx).filter(i => i >= 0).map(i => 'c:' + i)],
    ['Cities', 'Mumbai and Delhi', () => ['Mumbai', 'Delhi'].map(townIdx).filter(i => i >= 0).map(i => 'c:' + i)],
    [
      'Cities',
      'Highest big cities',
      () =>
        TOWNS()
          .map((t, i) => [i, H().pointInfo(t[1], t[2]).e])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(q => 'c:' + q[0]),
    ],
    [
      'Cities',
      'Biggest coastal cities',
      () =>
        TOWNS()
          .map((t, i) => [i, t[3], H().pointInfo(t[1], t[2]).dist])
          .filter(q => q[2] <= 25)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(q => 'c:' + q[0]),
    ],
  ];
  // a pair worth comparing, picked at random
  function surprise() {
    const C = H().CEN,
      R = H().RATE,
      pick = a => a[Math.floor(Math.random() * a.length)],
      kinds = ready ? ['state-extremes', 'cities', 'districts', 'states'] : ['cities', 'states'];
    const kind = pick(kinds);
    if (kind === 'state-extremes') {
      const st = pick([...I.feat[0].keys()].filter(id => X.districts.filter(d => d && d[1] === id).length >= 6)),
        ds = X.districts
          .map((d, k) => (d && d[1] === st && C.d.get(k + 1) ? [k + 1, R.lit(C.d.get(k + 1))] : null))
          .filter(Boolean)
          .sort((a, b) => b[1] - a[1]);
      return { items: ['d:' + ds[0][0], 'd:' + ds.at(-1)[0]], why: `Same state, far apart: the most and least literate districts of ${nm(st)}.` };
    }
    if (kind === 'cities') {
      const T = TOWNS(),
        a = pick(T.map((t, i) => i).filter(i => T[i][3] > 5e5)),
        cand = T.map((t, i) => [i, Math.abs(Math.log(t[3] / T[a][3])), Math.abs(H().pointInfo(t[1], t[2]).e - H().pointInfo(T[a][1], T[a][2]).e)])
          .filter(q => q[0] !== a && q[1] < 0.15)
          .sort((p, q) => q[2] - p[2]);
      if (cand.length) return { items: ['c:' + a, 'c:' + cand[0][0]], why: 'About as many people, very different ground.' };
    }
    if (kind === 'districts') {
      const rows = X.districts.map((d, k) => (d && C.d.get(k + 1) ? [k + 1, C.d.get(k + 1)] : null)).filter(Boolean),
        a = pick(rows),
        cand = rows.filter(q => q[0] !== a[0] && Math.abs(Math.log(q[1].pop / a[1].pop)) < 0.1).sort((p, q) => Math.abs(q[1].toilet - a[1].toilet) - Math.abs(p[1].toilet - a[1].toilet));
      if (cand.length) return { items: ['d:' + a[0], 'd:' + cand[0][0]], why: 'As many people, very different homes.' };
    }
    const ss = H().stateStats(),
      ids = [...I.feat[0].keys()],
      a = pick(ids),
      cand = ids
        .filter(id => id !== a && Math.abs(Math.log(ss.get(id).area / ss.get(a).area)) < 0.35 && C?.s.get(id) && C.s.get(a))
        .sort((p, q) => Math.abs(Math.log(C.s.get(q).pop / C.s.get(a).pop)) - Math.abs(Math.log(C.s.get(p).pop / C.s.get(a).pop)));
    return { items: [a, cand[0] || ids.find(id => id !== a)], why: 'Similar size, very different numbers of people.' };
  }

  // ================= inside: every district of the chosen states or zones on one measure =================
  const DM = {
    toilet: ['Homes with a toilet', r => r.toilet, pct],
    elec: ['Homes with electric light', r => r.elec, pct],
    lpg: ['Homes cooking with gas (LPG)', r => r.lpg, pct],
    tap: ['Homes with tap water', r => r.tap, pct],
    phone: ['Homes with a phone', r => r.phone, pct],
    lit: ['Can read and write (all ages)', r => (r.literate / r.pop) * 100, pct],
    gap: ['Reading gap, men minus women (points)', r => (r.litM / r.male - r.litF / r.female) * 100, v => v.toFixed(0)],
    sex: ['Women per 1,000 men', r => (r.female / r.male) * 1000, v => String(Math.round(v))],
    pop: ['People', r => r.pop, people],
    dens: ['People per km²', (r, id, area) => r.pop / area, v => fmt(Math.round(v))],
  };
  let mode = 'side',
    dm = 'toilet',
    why = '',
    rad = 100;
  const dval = (id, r) => {
    const f = DM[dm][1];
    if (dm === 'dens') return dLand.get(id) ? f(r, id, dLand.get(id).area) : NaN;
    return f(r);
  };
  function districtsOf(it) {
    const C = H().CEN,
      out = [];
    X.districts.forEach((d, k) => {
      if (!d || !it.ids.includes(d[1])) return;
      const id = k + 1,
        r = C.d.get(id);
      if (!r) return;
      const v = dval(id, r);
      if (Number.isFinite(v)) out.push({ id, n: dname(d[0], d[1]), st: d[1], v });
    });
    return out.sort((a, b) => b.v - a.v);
  }
  function itemValue(it) {
    const r = census(it);
    if (!r) return NaN;
    return dm === 'dens' ? r.pop / land(it).area : DM[dm][1](r);
  }
  function indiaValue() {
    const a = H().CEN?.all;
    return !a ? NaN : dm === 'dens' ? a.pop / H().TOTAL : dm === 'pop' ? NaN : DM[dm][1](a);
  }
  function strip(its, groups, W) {
    const all = groups.flat().map(d => d.v),
      iv = indiaValue(),
      dom = d3.extent([...all, ...(Number.isFinite(iv) ? [iv] : [])]),
      L = W < 500 ? 84 : 150,
      lg = dm === 'dens' || dm === 'pop',
      x = (lg ? d3.scaleLog([Math.max(1, dom[0]), dom[1]], [L, W - 30]) : d3.scaleLinear(dom, [L, W - 30])).nice(),
      rowH = 38,
      Hh = its.length * rowH + 34,
      f = DM[dm][2];
    const ticks = (lg ? x.ticks().filter(t => [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8].includes(t)) : x.ticks(W < 500 ? 4 : 7))
      .map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="18" y2="${Hh - 14}" stroke="#ebedf0"/><text x="${x(t)}" y="${Hh - 2}" text-anchor="middle" class="sxt">${f(t)}</text>`)
      .join('');
    const rows = its
      .map((it, i) => {
        const y0 = 22 + i * rowH,
          ds = groups[i],
          sv = itemValue(it);
        return (
          `<text x="4" y="${y0 + rowH / 2}" class="sxn">${esc(it.name.length > (W < 500 ? 12 : 22) ? it.name.slice(0, W < 500 ? 11 : 21) + '…' : it.name)}</text>` +
          ds
            .map(
              (d, k) =>
                `<circle cx="${x(d.v).toFixed(1)}" cy="${(y0 + rowH / 2 + (((k * 7919) % 17) - 8) * 0.9).toFixed(1)}" r="${W < 500 ? 3.2 : 4}" fill="${COL[i]}" fill-opacity=".72" stroke="#ffffff" stroke-width=".6"><title>${esc(d.n)} (${esc(nm(d.st))}): ${f(d.v)}</title></circle>`,
            )
            .join('') +
          (Number.isFinite(sv) ? `<line x1="${x(sv)}" x2="${x(sv)}" y1="${y0 + 4}" y2="${y0 + rowH - 4}" stroke="#18181b" stroke-width="2.4"/>` : '')
        );
      })
      .join('');
    const ind = Number.isFinite(iv)
      ? `<line x1="${x(iv)}" x2="${x(iv)}" y1="14" y2="${Hh - 14}" stroke="#63636b" stroke-dasharray="4 3"/><text x="${x(iv)}" y="11" text-anchor="middle" class="sxt">India ${f(iv)}</text>`
      : '';
    return `<svg class="cmpstrip" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Every district as a dot, one row per item">${ticks}${ind}${rows}</svg><p class="note" style="margin-top:2px">${lg ? 'Log scale: each step is ten times the last. ' : ''}Each dot is a district; the black tick is the ${its.some(i => i.group) ? 'state or zone' : 'state'} figure${Number.isFinite(iv) ? '; the dashed line is India' : ''}.</p>`;
  }
  function insideSentences(its, groups) {
    const f = DM[dm][2],
      out = [],
      iv = indiaValue();
    its.forEach((it, i) => {
      const ds = groups[i];
      if (ds.length < 2) return;
      const hi = ds[0],
        lo = ds.at(-1);
      out.push(`${it.name}: from ${f(lo.v)} in ${lo.n} to ${f(hi.v)} in ${hi.n} (${ds.length} districts).`);
      if (Number.isFinite(iv) && its.length === 1) {
        const b = ds.filter(d => d.v < iv).length;
        out.push(`${b} of ${ds.length} districts are below the India figure of ${f(iv)}.`);
      }
    });
    if (its.length > 1) {
      const sv = its
          .map((it, i) => [it, itemValue(it), groups[i]])
          .filter(q => Number.isFinite(q[1]) && q[2].length)
          .sort((a, b) => b[1] - a[1]),
        top = sv[0],
        bot = sv.at(-1);
      if (top && bot && top !== bot) {
        const tl = top[2].at(-1),
          bh = bot[2][0];
        if (tl.v > bh.v) out.push(`No overlap: ${top[0].name}'s lowest district (${tl.n}, ${f(tl.v)}) is above ${bot[0].name}'s highest (${bh.n}, ${f(bh.v)}).`);
        else {
          const n = bot[2].filter(d => d.v > tl.v).length;
          out.push(`They overlap: ${n} of ${bot[0].name}'s ${bot[2].length} districts are above ${top[0].name}'s lowest (${tl.n}, ${f(tl.v)}).`);
        }
      }
    }
    return out.map(s => `<li>${esc(s)}</li>`).join('');
  }
  // one key for all: a row of tints per place, the same steps for everyone
  function placeKey(ar) {
    const th = d3.scaleQuantile(ar.flatMap(districtsOf).map(d => d.v), [0, 1, 2, 3, 4]).quantiles(),
      f = DM[dm][2],
      cuts = [`under ${f(th[0])}`, ...[1, 2, 3].map(k => `${f(th[k - 1])}–${f(th[k])}`), `${f(th[3])}+`];
    return `<span class="mkey" style="--n:5"><b>${esc(DM[dm][0])}</b>${cuts.map(c => `<small>${c}</small>`).join('')}${ar.map((it, i) => `<b>${esc(it.name)}</b>${PLACE_RAMPS[i].map(c => `<i style="background:${c}"></i>`).join('')}`).join('')}</span>`;
  }
  function insideHTML(its, W, bigV) {
    const groups = its.map(districtsOf),
      f = DM[dm][2],
      sel = `<label class="tlbl" for="cmpDm">Measure, by district (2011)</label><select id="cmpDm" class="cmpdm">${Object.entries(DM)
        .map(([k, [t]]) => `<option value="${k}"${k === dm ? ' selected' : ''}>${esc(t)}</option>`)
        .join('')}</select>`;
    let list = '';
    if (its.length === 1) {
      const ds = groups[0],
        mx = d3.max(ds, d => d.v) || 1;
      list = `<div class="bars dbars">${ds.map((d, k) => `<div><span>${k + 1}. ${esc(d.n)}</span><s style="width:${Math.max(2, (d.v / mx) * 100)}%;background:${COL[0]}"></s><b>${f(d.v)}</b></div>`).join('')}</div>`;
    } else {
      const all = groups.flatMap((ds, i) => ds.map(d => ({ ...d, i }))).sort((a, b) => b.v - a.v),
        row = d => `<div><i style="background:${COL[d.i]}"></i><span>${esc(d.n)}</span><b>${f(d.v)}</b></div>`,
        n = bigV ? 10 : 6;
      list = `<div class="dtops"><div><p class="lbl">Highest ${n}</p>${all.slice(0, n).map(row).join('')}</div><div><p class="lbl">Lowest ${n}</p>${all.slice(-n).reverse().map(row).join('')}</div></div>`;
    }
    return `${bigV ? '' : sel + `<div class="mkeybox">${placeKey(its)}</div>`}<ul class="cmps">${insideSentences(its, groups)}</ul>${strip(its, groups, W)}${list}`;
  }

  // ================= difference map: every district against one place, on one measure =================
  const DBANDS = { pct: [15, 5, 'points'], gap: [8, 3, 'points'], sex: [60, 20, 'per 1,000'] };
  const DCOL = DIVERGING;
  const ratioM = () => dm === 'pop' || dm === 'dens';
  function refValue(it) {
    const r = census(it);
    if (!r) return NaN;
    if (dm === 'dens')
      return it.type === 'city' ? (cityDistrict(it) && dLand.get(cityDistrict(it)) ? r.pop / dLand.get(cityDistrict(it)).area : NaN) : r.pop / land(it).area;
    return DM[dm][1](r);
  }
  function diffData(it) {
    const ref = refValue(it),
      C = H().CEN,
      [far, nearB, unit] = DBANDS[dm === 'gap' ? 'gap' : dm === 'sex' ? 'sex' : 'pct'],
      band = v => {
        if (ratioM()) {
          const q = v / ref;
          return q < 0.5 ? 0 : q < 0.9 ? 1 : q <= 1.1 ? 2 : q <= 2 ? 3 : 4;
        }
        const d = v - ref;
        return d < -far ? 0 : d < -nearB ? 1 : d <= nearB ? 2 : d <= far ? 3 : 4;
      };
    const ds = [];
    X.districts.forEach((d, k) => {
      const r = d && C.d.get(k + 1);
      if (!r) return;
      const v = dval(k + 1, r);
      if (Number.isFinite(v)) ds.push({ id: k + 1, n: dname(d[0], d[1]), st: d[1], v, b: band(v) });
    });
    const labs = ratioM()
      ? ['under half', 'lower', 'about the same (±10%)', 'higher', 'over twice']
      : [`${far}+ ${unit} lower`, `${nearB}–${far} lower`, `within ±${nearB}`, `${nearB}–${far} higher`, `${far}+ ${unit} higher`];
    return { ref, ds, f: DM[dm][2], labs };
  }
  function diffHTML(it) {
    const { ref, ds, f, labs } = diffData(it);
    const sel = `<label class="tlbl" for="cmpDm">Measure, by district (2011)</label><select id="cmpDm" class="cmpdm">${Object.entries(DM)
      .map(([k, [t]]) => `<option value="${k}"${k === dm ? ' selected' : ''}>${esc(t)}</option>`)
      .join('')}</select>`;
    if (!Number.isFinite(ref)) return sel + `<p class="note">No ${esc(DM[dm][0].toLowerCase())} figure for ${esc(it.name)}. Try another measure or place.</p>`;
    const cnt = [0, 1, 2, 3, 4].map(k => ds.filter(d => d.b === k).length),
      mx = Math.max(...cnt, 1),
      hi = ds.filter(d => d.v > ref).length,
      lo = ds.filter(d => d.v < ref).length,
      near = [...ds]
        .sort((a, b) => Math.abs(a.v - ref) - Math.abs(b.v - ref))
        .filter(d => !(it.type === 'district' && d.id === it.id))
        .slice(0, 6),
      bars = cnt
        .map((c, k) => `<div><span><i style="background:${DCOL[k]}"></i>${esc(labs[k])}</span><s style="width:${Math.max(1.5, (c / mx) * 100)}%;background:${DCOL[k]}"></s><b>${c}</b></div>`)
        .join('');
    const note = it.type === 'city' ? ` (the figure of the district ${esc(it.name)} sits in)` : AREAL[it.type] ? ' (estimated from the districts it covers)' : '';
    return (
      sel +
      `<p class="cmpref">Every district against <b>${esc(it.name)}</b>: ${f(ref)}${note}</p>` +
      `<ul class="cmps"><li>Of ${ds.length} districts, ${hi} are higher and ${lo} lower than ${esc(it.name)}.</li><li>${cnt[2]} are about the same; ${cnt[0] + cnt[4]} are far off one way or the other.</li></ul>` +
      `<div class="bars dbars dbands">${bars}</div>` +
      `<p class="lbl cmpcap">Closest to ${esc(it.name)}</p><div class="cmpnear">${near.map(d => `<button class="pill" data-add="d:${d.id}">${esc(d.n)} <small>${f(d.v)}</small></button>`).join('')}</div>` +
      `<div class="row"><button class="pill" id="cmpLink">Share</button></div><p class="note">Districts on 2011 boundaries, Census of India 2011. Colours show how far each district is from ${esc(it.name)}, not whether higher is better.${ratioM() ? ' People and crowding compare as ratios.' : ''} Tap a district above to add it to the comparison. Only the first item is used here.</p>`
    );
  }

  // ---- tapping the map while Compare is open: a city if one is under the finger, else a district (when shown), else a state
  function mapPick(cmp, p) {
    if (I.drawing?.()) return false;
    const k = I.k(),
      KX = app.geo.KX;
    let best = -1,
      bd = Infinity;
    // only cities the map is showing at this zoom (same rule as its labels)
    const kmPx = 111.32 / k;
    TOWNS().forEach((t, i) => {
      if (kmPx >= 2.2 || (kmPx > 1.2 && t[3] < 1e6 && !t[4])) return;
      const d = Math.hypot((t[1] - p.lo) * KX, t[2] - p.la) * k;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0 && bd < 12) add(cmp, 'c:' + best);
    else if (p.id && p.lay === 1) add(cmp, 'd:' + p.id);
    else if (p.id) add(cmp, p.id);
    else return false;
    why = '';
    return true;
  }

  // ================= the panel =================
  const listOf = cmp => cmp.map(item).filter(Boolean);
  // one search box for every kind of item
  let index = null;
  const norm = s =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .trim();
  function buildIndex() {
    index = [
      ...[...I.feat[0].keys()].map(id => ({ k: id, n: nm(id), t: 'State', sub: '' })),
      ...app.regions.groups.map(g => ({ k: 'g:' + g.key, n: g.n, t: 'Zone', sub: g.sub || '' })),
      ...X.districts.map((d, k) => (d ? { k: 'd:' + (k + 1), n: d[0], t: 'District', sub: nm(d[1]) || '' } : null)).filter(Boolean),
      ...TOWNS().map((t, i) => ({ k: 'c:' + i, n: t[0], t: 'City', sub: nm(t[5]) || '' })),
    ].map(x => ({ ...x, q: norm(x.n), qs: norm(x.n + ' ' + x.sub) }));
  }
  function find(q) {
    index ?? buildIndex();
    const s = norm(q);
    if (!s) return [];
    const rank = { City: 0, State: 1, District: 2, Zone: 3 };
    return index
      .map(x => [x, x.q === s ? 0 : x.q.startsWith(s) ? 1 : x.q.includes(' ' + s) ? 2 : x.qs.includes(s) ? 3 : 9])
      .filter(q => q[1] < 9)
      .sort((a, b) => a[1] - b[1] || rank[a[0].t] - rank[b[0].t] || a[0].n.localeCompare(b[0].n))
      .slice(0, 9)
      .map(q => q[0]);
  }
  function picker(cmp) {
    const its = cmp.map(item),
      n = its.filter(Boolean).length;
    const chips = its
      .map((it, k) =>
        it
          ? `<span class="chip"><i style="background:${COL[k]}"></i><span>${esc(it.name)}<small>${TYPE[it.type]}</small></span><button data-rm="${k}" aria-label="Remove ${esc(it.name)}">✕</button></span>`
          : '',
      )
      .join('');
    const cities = its.filter(it => it && it.type === 'city'),
      tools = `<div class="cmptools"><button class="link" id="cmpDraw"${n >= 4 ? ' disabled' : ''}>Draw an area</button>${
        cities.length && n < 4
          ? `<span class="arnd">Area around ${cities.map(c => `<button class="pill" data-around="${c.i}">${esc(c.name)}</button>`).join('')}<select id="cmpRad" aria-label="Distance around the city">${[25, 50, 100, 200].map(r => `<option value="${r}"${r === rad ? ' selected' : ''}>${r} km</option>`).join('')}</select></span>`
          : ''
      }</div>`;
    return `<div class="cmppick">${chips ? `<div class="cmpchips">${chips}</div>` : ''}<div class="cmpadd"><input id="cmpQ" type="search" role="combobox" aria-expanded="false" aria-controls="cmpList" aria-autocomplete="list" autocomplete="off" aria-label="Add a state, zone, district or city" placeholder="${n >= 4 ? 'Remove one to add another' : n ? 'Add another, or tap the map' : 'Type a place, or tap the map'}"${n >= 4 ? ' disabled' : ''}><ul id="cmpList" role="listbox" aria-label="Matches" hidden></ul></div>${tools}</div>`;
  }
  // the chosen state's land neighbours, longest shared border first (up to three)
  function neighboursOf(id) {
    return (I.facts(0, id)?.share || [])
      .map(([n]) => D.names.indexOf(n) + 1)
      .filter(k => k > 0 && I.feat[0].get(k) && (I.facts(0, k)?.area || 0) > 3000) // leave out tiny enclaves such as Mahe
      .slice(0, 3);
  }
  function presetsHTML(its = []) {
    const g = d3.group(
        PRESETS.map((p, i) => [p, i]),
        q => q[0][0],
      ),
      st = its.find(it => it.type === 'state'),
      nb = st ? neighboursOf(st.ids[0]) : [],
      mine = st && nb.length ? `<div class="cpg"><p class="cpgh">For ${esc(st.name)}</p><div class="cpgb"><button class="pill" data-nb="${[st.ids[0], ...nb].join(',')}">${esc(st.name)} and its neighbours</button></div></div>` : '';
    return `<div class="cmppre"><p class="cmpqh">Quick picks</p>${mine}${[...g]
      .map(([grp, ps]) => `<div class="cpg"><p class="cpgh">${esc(grp)}</p><div class="cpgb">${ps.map(([p, i]) => `<button class="pill" data-pre="${i}">${esc(p[1])}</button>`).join('')}</div></div>`)
      .join('')}<div class="cpg"><div class="cpgb"><button class="pill surp" data-surprise>Surprise me</button></div></div></div>`;
  }
  function html(cmp) {
    const its = listOf(cmp);
    const seg = `<p class="cmpqh">How to compare</p><div class="seg cmpmode" role="group" aria-label="How to compare"><button data-cm="side" aria-pressed="${mode === 'side'}">Side by side</button><button data-cm="inside" aria-pressed="${mode === 'inside'}">Its districts</button><button data-cm="diff" aria-pressed="${mode === 'diff'}">Difference</button></div>`;
    const fold = `<details class="cmpqp"><summary>Quick picks</summary>${presetsHTML(its)}</details>`,
      studio = `<button class="stentry" id="cmpTwo"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="5" width="8" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13" y="5" width="8" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/></svg><span><b>See the full comparison</b><small>${its.length >= 2 ? esc(its[0].name + ' and ' + its[1].name) + ' on a full page, side by side' : 'Two places on a full page: maps side by side, true size and insights'}</small></span><i aria-hidden="true">›</i></button>`,
      // first the places, then how to compare them (once there is something to compare), then the full-page studio
      top =
        `<p class="cmpintro">Pick two to four places: states, zones, districts or cities. Or tap them on the map.</p>` +
        picker(cmp) +
        (why ? `<p class="cmpwhy">${esc(why)}</p>` : '') +
        (its.length ? seg : '') +
        (its.length >= 2 ? studio : `<button class="pill" id="cmpTwo">Compare on a full page</button>`);
    if (mode === 'diff') {
      if (!its.length) return top + presetsHTML(its) + '<p class="note">Choose a place to measure every district against: a state, zone, district, city or an area you draw.</p>';
      if (!ready) return top + '<p class="note">Loading districts…</p>';
      return top + diffHTML(its[0]);
    }
    if (mode === 'inside') {
      const ar = its.filter(areal);
      if (!ar.length) return top + presetsHTML(its) + '<p class="note">Choose one state or zone to compare its districts, or several to compare their districts together.</p>';
      if (!ready) return top + '<p class="note">Loading districts…</p>';
      return (
        top +
        fold +
        (ar.length < its.length ? '<p class="note">Cities and single districts are left out here: this view spreads out every district of a state or zone.</p>' : '') +
        insideHTML(ar, 340) +
        `<div class="row"><button class="pill dark" id="cmpBig">Open large</button><button class="pill" id="cmpLink">Share</button></div><p class="note">Districts on 2011 boundaries, Census of India 2011.${dm === 'dens' ? ' District areas are measured on this map’s ~9 km grid, so figures for small city districts are rough.' : ''}</p>`
      );
    }
    if (its.length < 2)
      return (
        top +
        presetsHTML(its) +
        `${its.length === 1 && its[0].type === 'district' && ready ? twinHTML(its[0]) : ''}`
      );
    if (needsDistricts(its) && !ready) return top + '<p class="note">Loading districts and cities…</p>';
    const tw = its.find(it => it.type === 'district');
    return (
      top +
      fold +
      sentences(its, points()) +
      shapes(its, 340) +
      circles(its, 340) +
      between(its, 340) +
      table(its, false) +
      (tw ? twinHTML(tw) : '') +
      `<div class="row"><button class="pill" id="cmpBig">Open large</button><button class="pill" id="cmpCard">Save as a picture</button><button class="pill" id="cmpLink">Share</button><button class="pill" data-surprise>Surprise me</button></div><p class="note">▲ highest and ▼ lowest of these. Under each value: rank among the 36 states and UTs, a district's rank in its state and in India, a city's rank among the ${TOWNS().length} cities on this map, or a zone's share of India. City rows marked “its district” use the census figures of the district the city sits in. Land and border numbers are measured on this map; people and homes from the 2011 Census.</p>`
    );
  }
  function twinHTML(it) {
    const tw = twins(it);
    return tw.length
      ? `<div class="cmptwins"><p class="lbl">Districts most like ${esc(it.short || it.name)}</p>${tw.map(k => `<button class="pill" data-add="${k}">${esc(item(k).name)} <small>${esc(nm(item(k).st))}</small></button>`).join('')}<p class="note" style="margin:4px 0 0">Closest on reading, women per 1,000 men, the five home measures and crowding, each scaled to how much it varies.</p></div>`
      : '';
  }
  function big(cmp) {
    const its = listOf(cmp);
    document.querySelector('.cmpbigwrap')?.remove();
    const ar = its.filter(areal);
    document.body.insertAdjacentHTML(
      'beforeend',
      mode === 'inside'
        ? `<div class="cmpbigwrap" role="dialog" aria-modal="true" aria-label="District comparison"><div class="cmpbig"><button class="pill dark cmpclose" id="cmpClose">Close</button><h2>${esc(DM[dm][0])}, by district</h2><p class="note" style="margin-top:0">${esc(ar.map(it => it.name).join(' · '))} · Census 2011</p>${insideHTML(ar, 900, true)}</div></div>`
        : `<div class="cmpbigwrap" role="dialog" aria-modal="true" aria-label="Comparison"><div class="cmpbig"><button class="pill dark cmpclose" id="cmpClose">Close</button><h2>${esc(its.map(it => it.name).join(' · '))}</h2>${sentences(its, points())}${shapes(its, 900)}${circles(its, 900)}${between(its, 900)}${table(its, true)}<p class="note">▲ highest and ▼ lowest of these. The India column shows the national figure where there is one.</p></div></div>`,
    );
    const close = () => document.querySelector('.cmpbigwrap')?.remove();
    $('cmpClose').onclick = close;
    $('cmpClose').focus();
    document.querySelector('.cmpbigwrap').onclick = e => {
      if (e.target.classList.contains('cmpbigwrap')) close();
    };
    addEventListener('keydown', function k(e) {
      if (e.key === 'Escape') {
        close();
        removeEventListener('keydown', k);
      }
    });
  }

  // ---- a shareable picture of the comparison
  function card(cmp) {
    const its = listOf(cmp),
      P = points(),
      keys = ['pop', 'area', 'dens', 'mean', 'here', 'lit', 'toilet', 'elec', 'sex', 'sea'],
      rows = keys
        .map(k => P.find(p => p[0] === k))
        .map(p => [p, its.map(it => p[3](it))])
        .filter(([, v]) => v.filter(Number.isFinite).length >= 2)
        .slice(0, 7),
      W = 1200,
      Hc = 330 + rows.length * 62,
      c = document.createElement('canvas');
    c.width = W;
    c.height = Hc;
    const g = c.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, system-ui, sans-serif',
      colW = (W - 360 - 60) / its.length;
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, W, Hc);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(30, 30, W - 60, Hc - 60, 24);
    g.fill();
    g.fillStyle = '#f0483e';
    g.font = `600 22px ${sans}`;
    g.fillText('COMPARE', 70, 92);
    g.fillStyle = '#18181b';
    g.font = `600 44px ${serif}`;
    let t = its.map(it => it.name).join(' · ');
    while (g.measureText(t).width > W - 140 && t.length > 10) t = t.slice(0, -2);
    g.fillText(t === its.map(it => it.name).join(' · ') ? t : t + '…', 70, 146);
    its.forEach((it, i) => {
      const x = 360 + i * colW;
      g.fillStyle = COL[i];
      g.beginPath();
      g.arc(x + 9, 196, 9, 0, 7);
      g.fill();
      g.fillStyle = '#18181b';
      g.font = `600 20px ${sans}`;
      let n = it.name;
      while (g.measureText(n).width > colW - 34 && n.length > 4) n = n.slice(0, -2);
      g.fillText(n === it.name ? n : n + '…', x + 26, 203);
      g.fillStyle = '#63636b';
      g.font = `15px ${sans}`;
      g.fillText(TYPE[it.type], x + 26, 224);
    });
    rows.forEach(([p, vals], r) => {
      const y = 262 + r * 62,
        nums = vals.filter(Number.isFinite),
        mx = Math.max(...nums, 1e-9),
        hi = Math.max(...nums);
      g.fillStyle = '#e6e6ea';
      g.fillRect(70, y - 30, W - 140, 1);
      g.fillStyle = '#3f3f46';
      g.font = `600 19px ${sans}`;
      g.fillText(p[2].replace(' (all ages)', ''), 70, y + 2);
      vals.forEach((v, i) => {
        const x = 360 + i * colW;
        if (!Number.isFinite(v)) return;
        g.fillStyle = '#18181b';
        g.font = `${v === hi && nums.length > 1 ? 700 : 500} 21px ${sans}`;
        g.fillText(p[4](v).replace(/&nbsp;/g, ' '), x, y);
        g.fillStyle = COL[i];
        g.beginPath();
        g.roundRect(x, y + 10, Math.max(4, (v / mx) * (colW - 30)), 8, 4);
        g.fill();
      });
    });
    g.fillStyle = '#63636b';
    g.font = `15px ${sans}`;
    g.fillText('Classic India · people and homes: Census of India 2011 · land: measured on the map', 70, Hc - 76);
    if (its.some(it => it.type === 'city')) g.fillText('A city’s population is its own; its reading, homes and women-per-men figures are those of the district it sits in.', 70, Hc - 52);
    c.toBlob(b => b && I.save(b, 'compare-' + its.map(it => it.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-vs-').slice(0, 80) + '.png'), 'image/png');
  }

  function bind(cmp, changed) {
    const go = () => {
      why = '';
      changed();
    };
    document.querySelectorAll('[data-cm]').forEach(
      b =>
        (b.onclick = async () => {
          mode = b.dataset.cm;
          changed();
          if (mode !== 'side' && !ready) {
            await prep();
            changed();
          }
        }),
    );
    $('cmpDm') &&
      ($('cmpDm').onchange = e => {
        dm = e.target.value;
        changed();
      });
    const its = listOf(cmp);
    if (!ready && (mode !== 'side' || needsDistricts(its))) prep().then(changed);
    $('cmpRad') && ($('cmpRad').onchange = e => (rad = +e.target.value));
    document.querySelectorAll('[data-around]').forEach(b => (b.onclick = () => (add(cmp, `r:${b.dataset.around}:${rad}`), go())));
    $('cmpDraw') &&
      ($('cmpDraw').onclick = () => {
        const b = $('cmpDraw');
        b.textContent = 'Drawing… (Esc cancels)';
        b.setAttribute('aria-pressed', 'true');
        // phones: the sheet steps aside while you draw, with a Cancel button on the map
        const phone = innerWidth <= 700;
        if (phone) {
          document.body.classList.add('cmpdrawing');
          document.body.insertAdjacentHTML('beforeend', '<div class="drawbar" role="status"><span>Draw around an area with your finger</span><button class="pill dark" id="drawCancel">Cancel</button></div>');
          $('drawCancel').onclick = () => I.cancelLasso();
        }
        I.lasso(pts => {
          document.body.classList.remove('cmpdrawing');
          document.querySelector('.drawbar')?.remove();
          if (pts) {
            add(cmp, enc(pts));
            if (!ready) prep().then(changed);
          }
          go();
        });
      });
    // the search box
    const q = $('cmpQ'),
      ul = $('cmpList');
    let hits = [],
      cur = -1;
    const show = () => {
      ul.innerHTML = hits
        .map(
          (x, i) =>
            `<li role="option" id="cmpo${i}" aria-selected="${i === cur}" data-i="${i}"><span class="qt k${x.t}">${x.t}</span><b>${esc(x.n)}</b><small>${esc(x.sub)}</small></li>`,
        )
        .join('');
      ul.hidden = !hits.length;
      q.setAttribute('aria-expanded', String(!!hits.length));
      if (cur >= 0) q.setAttribute('aria-activedescendant', 'cmpo' + cur);
      else q.removeAttribute('aria-activedescendant');
    };
    const choose = x => {
      if (!x) return;
      add(cmp, x.k);
      go();
      if (needsDistricts(listOf(cmp)) && !ready) prep().then(changed);
      setTimeout(() => $('cmpQ')?.focus(), 0);
    };
    if (q) {
      q.oninput = () => {
        hits = find(q.value);
        cur = hits.length ? 0 : -1;
        show();
      };
      q.onkeydown = e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!hits.length) return;
          cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
          show();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          choose(hits[cur]);
        } else if (e.key === 'Escape') {
          hits = [];
          show();
        }
      };
      ul.onpointerdown = e => {
        const li = e.target.closest('li[data-i]');
        if (li) {
          e.preventDefault();
          choose(hits[+li.dataset.i]);
        }
      };
      q.onblur = () =>
        setTimeout(() => {
          hits = [];
          if ($('cmpList')) show();
        }, 150);
    }
    document.querySelectorAll('[data-rm]').forEach(
      b =>
        (b.onclick = () => {
          cmp[+b.dataset.rm] = 0;
          const rest = cmp.filter(Boolean);
          for (let k = 0; k < 4; k++) cmp[k] = rest[k] || 0;
          go();
        }),
    );
    document.querySelectorAll('[data-add]').forEach(b => (b.onclick = () => (add(cmp, b.dataset.add), go())));
    document.querySelectorAll('[data-nb]').forEach(
      b =>
        (b.onclick = () => {
          const list = b.dataset.nb.split(',').map(Number);
          mode = 'side';
          for (let k = 0; k < 4; k++) cmp[k] = list[k] || 0;
          go();
        }),
    );
    document.querySelectorAll('[data-pre]').forEach(
      b =>
        (b.onclick = async () => {
          const p = PRESETS[+b.dataset.pre];
          if (p[0] !== 'Zones' && !ready) {
            b.textContent = 'Loading…';
            await prep();
          }
          const list = p[2]();
          if (p[0] !== 'Zones') mode = 'side';
          for (let k = 0; k < 4; k++) cmp[k] = list[k] || 0;
          go();
        }),
    );
    document.querySelectorAll('[data-surprise]').forEach(
      sb =>
        (sb.onclick = async () => {
        if (!ready) {
          sb.textContent = 'Picking…';
          await prep();
        }
        const s = surprise();
        mode = 'side';
        for (let k = 0; k < 4; k++) cmp[k] = s.items[k] || 0;
        why = s.why;
        changed();
      }),
    );
    $('cmpBig') && ($('cmpBig').onclick = () => big(cmp));
    $('cmpMatrix') && ($('cmpMatrix').onclick = () => app.matrix?.open('homes'));
    $('cmpTwo') && ($('cmpTwo').onclick = () => app.studio?.open(listOf(cmp).map(it => it.k), 'lit'));
    $('cmpCard') && ($('cmpCard').onclick = () => card(cmp));
    $('cmpLink') &&
      ($('cmpLink').onclick = () =>
        app.share.copy(
          mode === 'inside' ? { cmp: cmp.filter(Boolean).join(','), in: dm } : mode === 'diff' ? { cmp: cmp.filter(Boolean).join(','), diff: dm } : { cmp: cmp.filter(Boolean).join(',') },
          $('cmpLink'),
        ));
  }

  // ---- the map: each item in its colour; cities as dots with a line between the first two
  function draw(cmp) {
    const its = listOf(cmp);
    if (!its.length) {
      I.setMarks(null);
      return;
    }
    if (mode === 'diff') {
      if (!ready) return;
      const ref = its[0],
        { ds, labs } = diffData(ref),
        ring = ref.type === 'city' ? null : ref.type === 'zone' || ref.type === 'state' ? app.regions.stats(ref.ids).outline : [[...ringsOf(ref)[0], ringsOf(ref)[0][0]]];
      I.setMarks({
        choro: { lay: 1, vals: ds.map(d => [d.id, DCOL[d.b]]) },
        paths: ring ? [{ rings: ring, color: '#18181b', w: 2.6 }] : [],
        dots: ref.type === 'city' ? [{ lo: ref.lo, la: ref.la, color: '#18181b' }] : undefined,
        text: ref.type === 'city' ? [[ref.lo, ref.la, ref.name, '#18181b']] : undefined,
        legend: DCOL.map((c, k) => [c, labs[k], 'area']),
      });
      I.fitBounds(68, 7, 97.5, 36, 0.04);
      return;
    }
    if (mode === 'inside') {
      const ar = its.filter(areal);
      if (!ready || !ar.length) return;
      const ds = ar.flatMap(districtsOf),
        q = d3.scaleQuantile(
          ds.map(d => d.v),
          [0, 1, 2, 3, 4],
        );
      // each place keeps its own colour; light to dark means the same amount in all of them
      I.setMarks({
        choro: { lay: 1, vals: ar.flatMap((it, i) => districtsOf(it).map(d => [d.id, PLACE_RAMPS[i][q(d.v)]])) },
        paths: ar.map((it, i) => ({ rings: app.regions.stats(it.ids).outline, color: PLACE_RAMPS[i][4], w: 2.2 })),
        legendHTML: placeKey(ar),
      });
      const b = d3.geoBounds({ type: 'FeatureCollection', features: ar.flatMap(it => it.ids).map(id => I.feat[0].get(id)) });
      I.fitBounds(b[0][0], b[0][1] - (b[1][1] - b[0][1]) * 0.18, b[1][0], b[1][1], 0.08); // room for the key below
      return;
    }
    const fill = c => {
        const q = d3.rgb(c);
        return `rgba(${q.r},${q.g},${q.b},.28)`;
      },
      pts = [],
      city = its.map((it, i) => [it, i]).filter(([it]) => it.type === 'city');
    const polys = its
      .map((it, i) =>
        it.type === 'city'
          ? null
          : { polys: it.type === 'district' || AREAL[it.type] ? [ringsOf(it)] : it.ids.map(id => ringsOf(item(id))), fill: fill(COL[i]), stroke: it.type === 'zone' || AREAL[it.type] ? null : COL[i], w: 2.2 },
      )
      .filter(Boolean);
    for (const it of its) {
      if (it.type === 'city') pts.push([it.lo, it.la]);
      else for (const r of ringsOf(it)) for (const p of r) pts.push(p);
    }
    I.setMarks({
      polys,
      paths: [
        ...its.filter(it => it.type === 'zone').map(it => ({ rings: app.regions.stats(it.ids).outline, color: COL[its.indexOf(it)], w: 2.6 })),
        ...its.filter(it => AREAL[it.type]).map(it => ({ rings: [[...it.poly, it.poly[0]]], color: COL[its.indexOf(it)], w: 2.4 })),
      ],
      lines: city.length >= 2 ? [{ rings: [[[city[0][0].lo, city[0][0].la], [city[1][0].lo, city[1][0].la]]], color: '#18181b', dash: [6, 4] }] : undefined,
      dots: city.map(([it, i]) => ({ lo: it.lo, la: it.la, color: COL[i] })),
      text: city.map(([it, i]) => [it.lo, it.la, it.name, COL[i]]),
      legend: its.map((it, i) => [COL[i], it.name, it.type === 'city' ? 'point' : 'area']),
    });
    if (pts.length) {
      const lo = d3.extent(pts, p => p[0]),
        la = d3.extent(pts, p => p[1]),
        pad = Math.max(0.6, (lo[1] - lo[0]) * 0.08);
      I.fitBounds(lo[0] - pad, la[0] - pad, lo[1] + pad, la[1] + pad, 0.1);
    }
  }
  function add(cmp, k) {
    const s = /^\d+$/.test(String(k)) ? +k : k;
    if (cmp.includes(s)) return;
    const i = cmp.findIndex(v => !v);
    if (i >= 0 && i < 4) cmp[i] = s;
    else cmp[3] = s;
  }
  return {
    html,
    bind,
    draw,
    add,
    big,
    item,
    colours: COL,
    mapPick,
    districtLand: async () => (await prep(), dLand),
    // pieces the two-map view reuses
    parts: () => ({ item, census, land, ringsOf, DM, dLand, prep, cityDistrict, areaStats, dname, COL, TYPE, AREAL, listOf, points, find, info, where }),

    setMode: async (m, d) => {
      mode = m;
      if (d && DM[d]) dm = d;
      if (m !== 'side') await prep();
    },
  };
}
