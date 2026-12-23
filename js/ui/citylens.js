// City lens: six scores for any place, each a rank among places of its own kind
// (cities among the 213 cities, districts among districts, states among states).
// Everything is worked out once, in the browser, from the map's own ~9 km grid:
//   - airports, sea ports, railways and main roads (Natural Earth, data/infra.json)
//   - people: each district's 2011 census count spread over its land, with the big towns placed where they are
//   - height and slope from the elevation grid, distance to the sea from the coastline
//   - built-up land from Natural Earth's urban areas
// A city's "place" is the land within 50 km of it; a district, state or zone is its own land.
import { fmt } from '../core/stats.js';

const pct0 = v => Math.round(v) + '%';
const kmF = v => fmt(Math.round(v)) + ' km';
const ppl = v => (v >= 1e7 ? (v / 1e6).toFixed(0) + ' m' : v >= 1e6 ? (v / 1e6).toFixed(1) + ' m' : fmt(Math.round(v / 1000)) + 'k');

// [key, label, direction (+1 more is higher on the scale), format, short label]
export const DIMS = [
  {
    k: 'conn',
    n: 'Connections',
    d: 'Airports, sea ports, railways and main roads close by',
    subs: [
      ['air', 'Nearest airport', -1, kmF, 'airport'],
      ['port', 'Nearest sea port', -1, kmF, 'sea port'],
      ['rail', 'Railway per 1,000 km²', 1, v => fmt(Math.round(v)) + ' km', 'railways'],
      ['road', 'Main road per 1,000 km²', 1, v => fmt(Math.round(v)) + ' km', 'main roads'],
    ],
  },
  {
    k: 'reach',
    n: 'Market reach',
    d: 'How many people live within reach',
    subs: [
      ['reach', 'People within 100 km', 1, ppl, 'people within 100 km'],
      ['big', 'Million-plus cities within 250 km', 1, v => (v < 10 ? v.toFixed(1) : String(Math.round(v))), 'big cities nearby'],
    ],
  },
  {
    k: 'land',
    n: 'Easy land',
    d: 'Flat, gentle ground that is easy to build on',
    subs: [
      ['flat', 'Flat land', 1, pct0, 'flat land'],
      ['slope', 'Average slope', -1, v => v.toFixed(0) + ' m per km', 'gentle slopes'],
    ],
  },
  {
    k: 'learn',
    n: 'Learning',
    d: 'Reading and writing, for everyone and for women',
    subs: [
      ['lit', 'Can read and write', 1, pct0, 'reading'],
      ['litF', 'Women who read', 1, pct0, 'women reading'],
      ['gap', 'Reading gap, men minus women', -1, v => v.toFixed(0) + ' pts', 'a small reading gap'],
    ],
  },
  {
    k: 'homes',
    n: 'Homes',
    d: 'Electricity, toilets, cooking gas, tap water and phones',
    subs: [
      ['elec', 'Electric light', 1, pct0, 'electricity'],
      ['toilet', 'Toilet at home', 1, pct0, 'toilets'],
      ['lpg', 'Cooking gas', 1, pct0, 'cooking gas'],
      ['tap', 'Tap water', 1, pct0, 'tap water'],
      ['phone', 'Phone', 1, pct0, 'phones'],
    ],
  },
  {
    k: 'urban',
    n: 'Built up',
    d: 'How much land is built on, and how crowded it is',
    subs: [
      ['urban', 'Built-up land', 1, v => (v < 0.05 ? '0' : v < 10 ? v.toFixed(1) : Math.round(v)) + '%', 'built-up land'],
      ['dens', 'People per km²', 1, v => fmt(Math.round(v)), 'crowding'],
    ],
  },
];
// Measured but not scored (shown in the scorecard and the land notes).
export const EXTRA = [
  ['coast', 'To the sea', kmF],
  ['elev', 'Average height', v => fmt(Math.round(v / 10) * 10) + ' m'],
  ['lowc', 'Low land near the coast', v => (v < 0.05 ? '0' : v < 10 ? v.toFixed(1) : Math.round(v)) + '%'],
];
const FMT = Object.fromEntries([...DIMS.flatMap(d => d.subs.map(s => [s[0], s[3]])), ...EXTRA.map(e => [e[0], e[2]])]);
export const fmtOf = k => FMT[k] || (v => String(v));
export const PEER = { city: 'cities', district: 'districts', state: 'states', zone: 'states', area: 'districts', radius: 'districts' };

// accumulator slots
const A = 0, AIR = 1, PORT = 2, COAST = 3, RAIL = 4, ROAD = 5, REACH = 6, BIG = 7, FLAT = 8, SLOPE = 9, ELEV = 10, URB = 11, LOWC = 12, POP = 13, NS = 14;

export function createCityLens(app) {
  const d3 = window.d3,
    { geo, D, X } = app;
  let L = null,
    building = null;

  function build() {
    if (L) return Promise.resolve(L);
    if (building) return building;
    building = (async () => {
      const C = app.compare.parts(),
        H = app.vfacts.helpers();
      const [inf, CEN] = await Promise.all([fetch('data/infra.json').then(r => r.json()), H.loadCensus(), app.sr.load(1), C.prep(), app.inspect.districts()]);
      await new Promise(r => setTimeout(r, 0));
      L = compute(inf, CEN || H.CEN, C);
      return L;
    })();
    return building;
  }

  function compute(inf, CEN, C) {
    const { W, H: GH, R, lon0, lat1, E } = D,
      N = W * GH,
      sy = 111.32 / R,
      sxOf = y => sy * Math.cos(((lat1 - y / R) * Math.PI) / 180),
      cells = [];
    for (let i = 0; i < N; i++) if (geo.isI(i)) cells.push(i);
    const n = cells.length,
      idx = new Int32Array(N).fill(-1);
    cells.forEach((i, j) => (idx[i] = j));
    const lo = new Float32Array(n),
      la = new Float32Array(n),
      area = new Float32Array(n);
    cells.forEach((i, j) => {
      const x = i % W,
        y = (i / W) | 0;
      lo[j] = lon0 + x / R;
      la[j] = lat1 - y / R;
      area[j] = sy * sxOf(y);
    });
    const km = (lo1, la1, lo2, la2) => {
      const k = Math.cos((((la1 + la2) / 2) * Math.PI) / 180);
      return 111.32 * Math.hypot((lo1 - lo2) * k, la1 - la2);
    };
    // nearest airport and sea port
    const airs = inf.airports.map(a => [a[2], a[3]]),
      ports = (inf.ports || []).map(p => [p[1], p[2]]),
      near = (j, P) => {
        let m = Infinity;
        for (const p of P) {
          const d = km(lo[j], la[j], p[0], p[1]);
          if (d < m) m = d;
        }
        return m;
      };
    const air = new Float32Array(n),
      port = new Float32Array(n);
    for (let j = 0; j < n; j++) {
      air[j] = near(j, airs);
      port[j] = ports.length ? near(j, ports) : NaN;
    }
    // distance to the sea: two-pass chamfer over the whole grid from ocean cells
    const dist = new Float32Array(N).fill(1e9);
    for (let i = 0; i < N; i++) if (geo.isO(i)) dist[i] = 0;
    for (let pass = 0; pass < 2; pass++) {
      const s = pass ? -1 : 1;
      for (let y = pass ? GH - 1 : 0; pass ? y >= 0 : y < GH; y += s)
        for (let x = pass ? W - 1 : 0; pass ? x >= 0 : x < W; x += s) {
          const i = y * W + x,
            sx = sxOf(y),
            dg = Math.hypot(sx, sy);
          let v = dist[i];
          const yy = y - s;
          if (x - s >= 0 && x - s < W) v = Math.min(v, dist[i - s] + sx);
          if (yy >= 0 && yy < GH) {
            v = Math.min(v, dist[i - s * W] + sy);
            if (x - s >= 0 && x - s < W) v = Math.min(v, dist[i - s * W - s] + dg);
            if (x + s >= 0 && x + s < W) v = Math.min(v, dist[i - s * W + s] + dg);
          }
          dist[i] = v;
        }
    }
    // slope (m per km) from the four neighbours
    const slope = new Float32Array(n),
      elev = new Float32Array(n);
    cells.forEach((i, j) => {
      const x = i % W,
        y = (i / W) | 0,
        e = E[i],
        sx = sxOf(y);
      elev[j] = Math.max(0, e);
      let m = 0;
      if (x > 0) m = Math.max(m, Math.abs(e - E[i - 1]) / sx);
      if (x < W - 1) m = Math.max(m, Math.abs(e - E[i + 1]) / sx);
      if (y > 0) m = Math.max(m, Math.abs(e - E[i - W]) / sy);
      if (y < GH - 1) m = Math.max(m, Math.abs(e - E[i + W]) / sy);
      slope[j] = m;
    });
    // railway and main-road length per cell
    const rail = new Float32Array(n),
      road = new Float32Array(n),
      addLine = (pts, arr) => {
        for (let k = 1; k < pts.length; k++) {
          const [a0, b0] = pts[k - 1],
            [a1, b1] = pts[k],
            L = km(a0, b0, a1, b1),
            parts = Math.max(1, Math.ceil(L / 4));
          for (let p = 0; p < parts; p++) {
            const t = (p + 0.5) / parts,
              c = geo.cellAt(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t),
              j = c >= 0 ? idx[c] : -1;
            if (j >= 0) arr[j] += L / parts;
          }
        }
      };
    for (const r of inf.rail) addLine(r[1], rail);
    for (const r of inf.roads) addLine(r[2], road);
    // built-up share per cell, by drawing the urban areas onto a grid-sized canvas
    const urb = new Float32Array(n);
    try {
      const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, GH) : Object.assign(document.createElement('canvas'), { width: W, height: GH }),
        g = cv.getContext('2d');
      g.translate(0.5, 0.5);
      g.fillStyle = '#000';
      g.beginPath();
      for (const u of inf.urban)
        for (const ring of u[2]) {
          ring.forEach(([a, b], k) => (k ? g.lineTo : g.moveTo).call(g, (a - lon0) * R, (lat1 - b) * R));
          g.closePath();
        }
      g.fill('nonzero');
      const px = g.getImageData(0, 0, W, GH).data;
      cells.forEach((i, j) => (urb[j] = px[i * 4 + 3] / 255));
    } catch (e) {}
    // which district each cell is in
    const did = new Int16Array(n),
      nd = X.districts.length;
    for (let j = 0; j < n; j++) did[j] = app.sr.idAt(1, lo[j], la[j]) || 0;
    // people per cell: big towns where they are, the rest of each district spread over its land
    const dArea = new Float64Array(nd + 2),
      pop = new Float32Array(n),
      townPop = new Float64Array(nd + 2),
      townAt = [];
    // people lean towards built-up land: a fully built-up cell gets 16 times the share of an empty one
    const wA = new Float32Array(n);
    for (let j = 0; j < n; j++) wA[j] = area[j] * (1 + 15 * urb[j]);
    for (let j = 0; j < n; j++) dArea[did[j]] += wA[j];
    X.towns.forEach(t => {
      const c = geo.cellAt(t[1], t[2]),
        j = c >= 0 ? idx[c] : -1,
        dd = j >= 0 ? did[j] : app.sr.idAt(1, t[1], t[2]) || 0;
      townAt.push([j, dd, t[3] || 0]);
      townPop[dd] += t[3] || 0;
    });
    const dPop = id => CEN?.d.get(id)?.pop || 0,
      scaleT = new Float64Array(nd + 2).fill(1);
    for (let id = 1; id <= nd; id++) if (townPop[id] > dPop(id) && townPop[id] > 0) scaleT[id] = dPop(id) / townPop[id];
    townAt.forEach(([j, dd, p]) => j >= 0 && dd && (pop[j] += p * scaleT[dd]));
    const orphan = [];
    for (let id = 1; id <= nd; id++) {
      const rest = Math.max(0, dPop(id) - townPop[id] * scaleT[id]);
      if (!dArea[id] && rest) orphan.push(id);
    }
    for (let j = 0; j < n; j++) {
      const id = did[j];
      if (id && dArea[id]) pop[j] += (Math.max(0, dPop(id) - townPop[id] * scaleT[id]) * wA[j]) / dArea[id];
    }
    // districts too small for the grid: their people go to the cell at their centre
    const tinyCell = new Map();
    for (const id of [...orphan, ...X.districts.map((d, k) => k + 1).filter(id => d3 && !dArea[id])]) {
      const d = X.districts[id - 1];
      if (!d) continue;
      const c = geo.cellAt(d[2], d[3]),
        j = c >= 0 ? idx[c] : -1;
      if (j < 0) continue;
      tinyCell.set(id, j);
      if (orphan.includes(id)) pop[j] += dPop(id);
    }
    // people within 100 km of every cell, with row prefix sums
    const pg = new Float64Array(N);
    for (let j = 0; j < n; j++) pg[cells[j]] = pop[j];
    const pre = new Float64Array(GH * (W + 1));
    for (let y = 0; y < GH; y++) for (let x = 0; x < W; x++) pre[y * (W + 1) + x + 1] = pre[y * (W + 1) + x] + pg[y * W + x];
    const diskSum = (x, y, rk) => {
      let s = 0;
      const r = Math.ceil(rk / sy);
      for (let dy = -r; dy <= r; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= GH) continue;
        const h = Math.sqrt(Math.max(0, rk * rk - (dy * sy) ** 2)) / sxOf(yy),
          x0 = Math.max(0, Math.ceil(x - h)),
          x1 = Math.min(W - 1, Math.floor(x + h));
        if (x1 >= x0) s += pre[yy * (W + 1) + x1 + 1] - pre[yy * (W + 1) + x0];
      }
      return s;
    };
    const reach = new Float32Array(n);
    cells.forEach((i, j) => (reach[j] = diskSum(i % W, (i / W) | 0, 100)));
    const bigs = X.towns.filter(t => t[3] >= 1e6).map(t => [t[1], t[2]]),
      big = new Float32Array(n);
    for (let j = 0; j < n; j++) {
      let c = 0;
      for (const b of bigs) if (Math.abs(b[1] - la[j]) < 2.4 && km(lo[j], la[j], b[0], b[1]) <= 250) c++;
      big[j] = c;
    }
    const coast = new Float32Array(n);
    cells.forEach((i, j) => (coast[j] = dist[i]));

    // ---- footprints and their sums
    const addCell = (acc, j, w = 1) => {
      const a = area[j] * w;
      acc[A] += a;
      acc[AIR] += air[j] * a;
      acc[PORT] += port[j] * a;
      acc[COAST] += coast[j] * a;
      acc[RAIL] += rail[j] * w;
      acc[ROAD] += road[j] * w;
      acc[REACH] += reach[j] * a;
      acc[BIG] += big[j] * a;
      if (slope[j] < 12) acc[FLAT] += a;
      acc[SLOPE] += slope[j] * a;
      acc[ELEV] += elev[j] * a;
      acc[URB] += urb[j] * a;
      if (elev[j] < 10 && coast[j] < 30) acc[LOWC] += a;
      acc[POP] += pop[j] * w;
    };
    const dAcc = Array.from({ length: nd + 2 }, () => new Float64Array(NS));
    for (let j = 0; j < n; j++) if (did[j]) addCell(dAcc[did[j]], j);
    for (const [id, j] of tinyCell) if (!dAcc[id][A]) addCell(dAcc[id], j);
    const all = new Float64Array(NS);
    for (let j = 0; j < n; j++) addCell(all, j);
    const sumAcc = list => {
      const o = new Float64Array(NS);
      for (const a of list) for (let k = 0; k < NS; k++) o[k] += a[k];
      return o;
    };
    const stateAcc = new Map();
    X.districts.forEach((d, k) => {
      if (!d) return;
      const s = d[1];
      if (!stateAcc.has(s)) stateAcc.set(s, new Float64Array(NS));
      const o = stateAcc.get(s),
        a = dAcc[k + 1];
      for (let q = 0; q < NS; q++) o[q] += a[q];
    });
    const diskAcc = (plo, pla, rk) => {
      const o = new Float64Array(NS),
        x = Math.round((plo - lon0) * R),
        y = Math.round((lat1 - pla) * R),
        r = Math.ceil(rk / sy);
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r * 2; dx <= r * 2; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= GH) continue;
          const j = idx[yy * W + xx];
          if (j < 0 || km(plo, pla, lo[j], la[j]) > rk) continue;
          addCell(o, j);
        }
      return o;
    };
    const polyAcc = poly => {
      const o = new Float64Array(NS),
        b = [d3.min(poly, p => p[0]), d3.min(poly, p => p[1]), d3.max(poly, p => p[0]), d3.max(poly, p => p[1])];
      for (let j = 0; j < n; j++) if (lo[j] >= b[0] && lo[j] <= b[2] && la[j] >= b[1] && la[j] <= b[3] && d3.polygonContains(poly, [lo[j], la[j]])) addCell(o, j);
      if (!o[A]) {
        const c = geo.cellAt(d3.mean(poly, p => p[0]), d3.mean(poly, p => p[1])),
          j = c >= 0 ? idx[c] : -1;
        if (j >= 0) addCell(o, j);
      }
      return o;
    };
    const metricsOf = (acc, cen) => {
      const a = acc[A] || NaN,
        m = {
          air: acc[AIR] / a,
          port: acc[PORT] / a,
          coast: acc[COAST] / a,
          rail: (acc[RAIL] / a) * 1000,
          road: (acc[ROAD] / a) * 1000,
          reach: acc[REACH] / a,
          big: acc[BIG] / a,
          flat: (acc[FLAT] / a) * 100,
          slope: acc[SLOPE] / a,
          elev: acc[ELEV] / a,
          urban: (acc[URB] / a) * 100,
          lowc: (acc[LOWC] / a) * 100,
          dens: acc[POP] / a,
        };
      if (cen) {
        m.lit = (cen.literate / cen.pop) * 100;
        m.litF = (cen.litF / cen.female) * 100;
        m.gap = (cen.litM / cen.male - cen.litF / cen.female) * 100;
        for (const k of ['elec', 'toilet', 'lpg', 'tap', 'phone']) m[k] = cen[k];
      }
      return m;
    };
    // ---- peers
    const peers = { cities: [], districts: [], states: [] };
    X.towns.forEach((t, i) => {
      const it = C.item('c:' + i);
      peers.cities.push({ k: 'c:' + i, name: t[0], at: [t[1], t[2]], m: metricsOf(diskAcc(t[1], t[2], 50), it ? C.census(it) : null) });
    });
    X.districts.forEach((d, k) => {
      if (!d || !CEN?.d.get(k + 1) || !dAcc[k + 1][A]) return;
      peers.districts.push({ k: 'd:' + (k + 1), name: C.dname(d[0], d[1]), at: [d[2], d[3]], m: metricsOf(dAcc[k + 1], CEN.d.get(k + 1)) });
    });
    for (const [s, acc] of stateAcc) if (CEN?.s.get(s) && acc[A]) peers.states.push({ k: s, name: app.D.names[s - 1], m: metricsOf(acc, CEN.s.get(s)) });
    const keys = DIMS.flatMap(d => d.subs.map(s => s[0])),
      sorted = {};
    for (const [p, list] of Object.entries(peers)) {
      sorted[p] = {};
      for (const k of keys) sorted[p][k] = Float64Array.from(list.map(q => q.m[k]).filter(Number.isFinite)).sort();
    }
    const india = metricsOf(all, CEN?.all);
    const ctx = { cells, n, lo, la, pop, area, did, km, idx, W, GH, R, lon0, lat1, sy, sxOf, tinyCell };
    const out = { peers, sorted, india, dAcc, stateAcc, diskAcc, polyAcc, metricsOf, ctx, sumAcc, C, CEN, ports: inf.ports || [] };
    // dimension scores for every peer (for "places like this")
    for (const [p, list] of Object.entries(peers)) for (const q of list) q.dims = dimScores(out, p, q.m).map(d => d.score);
    return out;
  }

  const rankIn = (arr, v, dir) => {
    if (!arr?.length || !Number.isFinite(v)) return NaN;
    const lt = d3.bisectLeft(arr, v),
      le = d3.bisectRight(arr, v),
      p = ((lt + (le - lt) / 2) / arr.length) * 100;
    return dir > 0 ? p : 100 - p;
  };
  function dimScores(Lx, peer, m) {
    return DIMS.map(d => {
      const subs = d.subs.map(([k, label, dir, f, short]) => ({ k, label, dir, f, short, v: m[k], pct: rankIn(Lx.sorted[peer][k], m[k], dir) })),
        ok = subs.filter(s => Number.isFinite(s.pct));
      return { k: d.k, n: d.n, d: d.d, subs, score: ok.length ? d3.mean(ok, s => s.pct) : NaN };
    });
  }
  function accOf(it) {
    const Lx = L;
    if (it.type === 'city') return Lx.diskAcc(it.lo, it.la, 50);
    if (it.type === 'district') return Lx.dAcc[it.id];
    if (it.type === 'state') return Lx.stateAcc.get(it.ids[0]);
    if (it.type === 'zone') return Lx.sumAcc(it.ids.map(s => Lx.stateAcc.get(s)).filter(Boolean));
    if (it.type === 'radius') return Lx.diskAcc(it.lo, it.la, it.km);
    if (it.type === 'area') return Lx.polyAcc(it.poly);
    return null;
  }
  function profile(it) {
    if (!L || !it) return null;
    const acc = accOf(it);
    if (!acc || !acc[A]) return null;
    const peer = PEER[it.type] || 'districts',
      m = L.metricsOf(acc, L.C.census(it)),
      dims = dimScores(L, peer, m);
    return { it, peer, n: L.peers[peer].length, m, dims, own: it.type === 'city' || it.type === 'district' || it.type === 'state' };
  }
  // the places of the same kind whose six scores are closest
  function like(it, prof, k = 4, skip = []) {
    if (!L || !prof) return [];
    const v = prof.dims.map(d => d.score),
      list = L.peers[prof.peer];
    return list
      .filter(q => q.k !== it.k && !skip.includes(q.k) && q.dims.every(Number.isFinite) && !(q.at && Number.isFinite(it.lo) && L.ctx.km(q.at[0], q.at[1], it.lo, it.la) < 80))
      .map(q => [q, Math.hypot(...q.dims.map((x, i) => (Number.isFinite(v[i]) ? x - v[i] : 0)))])
      .sort((a, b) => a[1] - b[1])
      .slice(0, k)
      .map(([q, dd]) => ({ k: q.k, name: q.name, d: dd }));
  }
  // the grid cells that make up a place
  function cellsOf(it) {
    const { n, did, lo, la, km, idx, W, GH, R, lon0, lat1, sy, tinyCell } = L.ctx,
      out = [];
    const disk = (plo, pla, rk) => {
      const x = Math.round((plo - lon0) * R),
        y = Math.round((lat1 - pla) * R),
        r = Math.ceil(rk / sy);
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r * 2; dx <= r * 2; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= GH) continue;
          const j = idx[yy * W + xx];
          if (j >= 0 && km(plo, pla, lo[j], la[j]) <= rk) out.push(j);
        }
    };
    if (it.type === 'city') disk(it.lo, it.la, 50);
    else if (it.type === 'radius') disk(it.lo, it.la, it.km);
    else if (it.type === 'area') {
      for (let j = 0; j < n; j++) if (d3.polygonContains(it.poly, [lo[j], la[j]])) out.push(j);
    } else {
      const want = it.type === 'district' ? new Set([it.id]) : new Set(X.districts.map((d, k) => (d && it.ids.includes(d[1]) ? k + 1 : 0)).filter(Boolean));
      for (let j = 0; j < n; j++) if (want.has(did[j])) out.push(j);
      if (!out.length && it.type === 'district' && tinyCell.has(it.id)) out.push(tinyCell.get(it.id));
    }
    return out;
  }
  // how bunched up the people are: the share of people on the most crowded tenth of the land
  function concentration(it, frac = 0.1) {
    if (!L || !it) return NaN;
    const { pop, area } = L.ctx,
      js = cellsOf(it);
    if (js.length < 10) return NaN;
    const tot = js.reduce((s, j) => s + area[j], 0),
      ptot = js.reduce((s, j) => s + pop[j], 0);
    if (!ptot) return NaN;
    js.sort((a, b) => pop[b] / area[b] - pop[a] / area[a]);
    let a = 0,
      p = 0;
    for (const j of js) {
      if (a >= tot * frac) break;
      const take = Math.min(1, (tot * frac - a) / area[j]);
      a += area[j] * take;
      p += pop[j] * take;
    }
    return (p / ptot) * 100;
  }
  // people living within each distance (0–300 km) of a point
  function catchment(plo, pla, maxKm = 300, step = 10) {
    const { idx, W, GH, R, lon0, lat1, sy, km, lo, la, pop } = L.ctx,
      bins = new Float64Array(Math.ceil(maxKm / step) + 1),
      x = Math.round((plo - lon0) * R),
      y = Math.round((lat1 - pla) * R),
      r = Math.ceil(maxKm / sy);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r * 2; dx <= r * 2; dx++) {
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= GH) continue;
        const j = idx[yy * W + xx];
        if (j < 0) continue;
        const d = km(plo, pla, lo[j], la[j]);
        if (d <= maxKm) bins[Math.ceil(d / step)] += pop[j];
      }
    let s = 0;
    return Array.from(bins, (b, i) => [i * step, (s += b)]);
  }
  return { build, profile, like, catchment, concentration, ready: () => !!L, get L() { return L; }, DIMS, EXTRA };
}
