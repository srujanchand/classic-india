// Facts from the vectors: border records worth knowing, each one shown on the map when tapped; a five-question quiz
// built from the same numbers; and a data check that finds slivers, crumbs and places where two coastlines disagree.
// Every number is measured on this map's simplified borders, and says so.
import { fmt, esc } from '../core/stats.js';
import { RAMPS, rampFor } from '../core/palette.js';

export function createVecFacts(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, topo, geo, X } = app,
    $ = id => document.getElementById(id),
    RE = 6371.0088,
    info = $('lpBody'),
    panel = $('lp');
  const km = v => (v < 10 ? v.toFixed(1) : fmt(Math.round(v / (v > 200 ? 10 : 1)) * (v > 200 ? 10 : 1)));
  const hav = (a, b) => d3.geoDistance(a, b) * RE;
  let F = null,
    tab = 'facts',
    quiz = null,
    isOpen = false;
  const bounds = list => {
    const b = d3.geoBounds({ type: 'FeatureCollection', features: list });
    return b;
  };
  const fitF = list => {
    const [[a, b], [c, d]] = bounds(list);
    I.fitBounds(a, b, c, d);
  };
  const fitPts = (pts, pad = 0.3) => {
    const lo = pts.map(p => p[0]),
      la = pts.map(p => p[1]);
    I.fitBounds(Math.min(...lo) - pad, Math.min(...la) - pad, Math.max(...lo) + pad, Math.max(...la) + pad, 0.25);
  };

  function compute() {
    if (F) return F;
    const U = topo.users('states'),
      A = topo.A,
      G = topo.objects.states.geometries,
      byN = new Map(G.map(g => [g.properties.n, g]));
    const pair = new Map(),
      nb = new Map(),
      st = new Map(G.map(g => [g.properties.n, { g, coast: 0, abroad: 0, total: 0 }]));
    for (const [k, gs] of U) {
      const len = I.geoLen(A[k]);
      const names = [...new Set(gs.map(g => g.properties.n))];
      for (const n of names) st.get(n).total += len;
      if (names.length >= 2) {
        const key = names.slice(0, 2).sort().join('|');
        const p = pair.get(key) || { a: names[0], b: names[1], km: 0, arcs: [] };
        p.km += len;
        p.arcs.push(A[k]);
        pair.set(key, p);
        for (const n of names) {
          nb.get(n) || nb.set(n, new Set()).get(n);
        }
        nb.get(names[0]).add(names[1]);
        nb.get(names[1]).add(names[0]);
      } else {
        const s = I.seaShare(A[k]),
          o = st.get(names[0]);
        o.coast += len * s;
        o.abroad += len * (1 - s);
      }
    }
    for (const o of st.values()) {
      const t = o.coast + o.abroad;
      if (o.abroad < 0.05 * t) {
        o.coast += o.abroad;
        o.abroad = 0;
      } else if (o.coast < 0.05 * t) {
        o.abroad += o.coast;
        o.coast = 0;
      }
    }
    const feat = n => I.feat[0].get(byN.get(n).properties.id),
      area = f => {
        let a = d3.geoArea(f) * RE * RE;
        return a > 2 * Math.PI * RE * RE ? 4 * Math.PI * RE * RE - a : a;
      };
    // where three or more states meet
    const ends = new Map();
    for (const [k, gs] of U)
      for (const p of [A[k][0], A[k].at(-1)]) {
        const key = p[0].toFixed(3) + ',' + p[1].toFixed(3);
        const s = ends.get(key) || ends.set(key, { p, s: new Set() }).get(key);
        gs.forEach(g => s.s.add(g.properties.n));
      }
    const tri = [...ends.values()].filter(e => e.s.size >= 3).map(e => e.p);
    const pieces = G.map(g => ({ n: g.properties.n, c: g.type === 'MultiPolygon' ? g.arcs.length : 1 })).sort((a, b) => b.c - a.c);
    // shape: 1 for a circle, smaller for long or ragged shapes (4πA / P²)
    const shape = [...st.entries()]
      .map(([n, o]) => {
        const f = feat(n),
          a = area(f);
        return { n, a, c: (4 * Math.PI * a) / o.total ** 2 };
      })
      .filter(s => s.a > 2000)
      .sort((a, b) => b.c - a.c);
    // India's outline: extreme points, and the narrowest stretch between Nepal and Bangladesh
    const OU = topo.users('outline'),
      opts = [...OU.keys()].flatMap(k => A[k]);
    const ext = {
      N: opts.reduce((m, p) => (p[1] > m[1] ? p : m)),
      S: opts.reduce((m, p) => (p[1] < m[1] ? p : m)),
      W: opts.reduce((m, p) => (p[0] < m[0] ? p : m)),
      E: opts.reduce((m, p) => (p[0] > m[0] ? p : m)),
    };
    const box = opts.filter(p => p[0] > 87.9 && p[0] < 88.9 && p[1] > 26.1 && p[1] < 27),
      sA = box.filter(p => p[0] < 88.2 && p[1] > 26.35),
      sB = box.filter(p => p[0] >= 88.25 && p[1] > 26.25 && p[1] < 26.7);
    let gap = { d: 1e9 };
    for (const a of sA)
      for (const b of sB) {
        const d = hav(a, b);
        if (d < gap.d) gap = { d, a, b };
      }
    const pairs = [...pair.values()].sort((a, b) => b.km - a.km),
      nbs = [...nb.entries()].map(([n, s]) => ({ n, c: s.size, s: [...s] })).sort((a, b) => b.c - a.c);
    const coast = [...st.entries()].map(([n, o]) => ({ n, km: o.coast })).sort((a, b) => b.km - a.km),
      abroad = [...st.entries()].map(([n, o]) => ({ n, km: o.abroad })).sort((a, b) => b.km - a.km);
    const landlocked = coast.filter(c => c.km < 1).length;
    // ---- data check: very short shared borders, crumbs of land, and coastlines that disagree
    const tiny = pairs.filter(p => p.km < 5);
    const crumbs = [];
    for (const g of G) {
      const f = feat(g.properties.n);
      const parts = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
      for (const pg of parts) {
        const a = area({ type: 'Feature', geometry: { type: 'Polygon', coordinates: pg } });
        if (a < 1) crumbs.push({ n: g.properties.n, a, p: pg[0][0] });
      }
    }
    const coastDiff = (() => {
      const cell = 0.05,
        grid = new Map();
      for (const r of D.land || [])
        for (const p of r) {
          const k = Math.floor(p[0] / cell) + ',' + Math.floor(p[1] / cell);
          (grid.get(k) || grid.set(k, []).get(k)).push(p);
        }
      const near = p => {
        let best = 1e9;
        const cx = Math.floor(p[0] / cell),
          cy = Math.floor(p[1] / cell);
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            for (const q of grid.get(cx + i + ',' + (cy + j)) || []) {
              const d = Math.hypot((q[0] - p[0]) * geo.KX, q[1] - p[1]) * 111;
              if (d < best) best = d;
            }
        return best;
      };
      const runs = [];
      let total = 0,
        off = 0;
      for (const k of OU.keys()) {
        const a = A[k];
        if (I.seaShare(a) < 0.5) continue;
        let run = null;
        for (let j = 0; j < a.length - 1; j++) {
          const seg = hav(a[j], a[j + 1]);
          total += seg;
          const far = near(a[j]) > 1 && near(a[j + 1]) > 1;
          if (far) {
            off += seg;
            (run || (run = [a[j]])).push(a[j + 1]);
          } else if (run) {
            runs.push(run);
            run = null;
          }
        }
        if (run) runs.push(run);
      }
      return { runs, total, off };
    })();
    return (F = { pairs, nbs, coast, abroad, landlocked, tri, pieces, shape, ext, gap, tiny, crumbs, coastDiff, feat, st });
  }

  // ---- grid helpers: any yes/no map of cells becomes smooth vector polygons
  const cfg = app.cfg,
    W = D.W,
    H = D.H,
    india = i => geo.isI(i) && !geo.isO(i);
  const llOf = i => [geo.lonOf(i % W), geo.latOf((i / W) | 0)];
  const cellKm2 = i => geo.cellKm((i / W) | 0);
  // d3.contours treats value v[x,y] as the square [x,x+1]; shift by half a cell to match cell centres
  const polysOf = test => {
    const v = new Float64Array(W * H);
    for (let i = 0; i < v.length; i++) v[i] = test(i) ? 1 : 0;
    const c = d3.contours().size([W, H]).smooth(true).thresholds([0.5])(v)[0];
    return c.coordinates.map(pg => pg.map(r => r.map(([x, y]) => [D.lon0 + (x - 0.5) / D.R, D.lat1 - (y - 0.5) / D.R])));
  };
  const polyCache = new Map(),
    polys = (key, test) => polyCache.get(key) || polyCache.set(key, polysOf(test)).get(key);
  const areaOf = test => {
    let a = 0;
    for (let i = 0; i < W * H; i++) if (india(i) && test(i)) a += cellKm2(i);
    return a;
  };
  let TOTAL = 0;
  for (let i = 0; i < W * H; i++) if (india(i)) TOTAL += cellKm2(i);
  const pct = a => Math.round((a / TOTAL) * 100),
    STEP = D.meta?.step || 28,
    ALL = () => I.fitBounds(68, 6.5, 97.5, 37.2);
  // sunrise and sunset (NOAA's simplified solar equations), minutes after midnight, India Standard Time (UTC+5:30)
  function sun(lat, lon, date = new Date()) {
    const y0 = Date.UTC(date.getUTCFullYear(), 0, 1),
      doy = Math.floor((date - y0) / 864e5) + 1,
      g = ((2 * Math.PI) / 365) * (doy - 1),
      r = Math.PI / 180;
    const eq =
      229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dc =
      0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g);
    const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dc)) - Math.tan(lat * r) * Math.tan(dc)) / r;
    return { rise: 720 - 4 * (lon + ha) - eq + 330, set: 720 - 4 * (lon - ha) - eq + 330 };
  }
  // where on the map the sun is rising at one moment: solve rise(lat, lon) = t for lon, row by row
  function sunriseLine(t) {
    const out = [];
    for (let la = 6; la <= 37.5; la += 0.5) {
      let lon = 82;
      for (let k = 0; k < 4; k++) lon += (sun(la, lon).rise - t) / 4;
      out.push([lon, la]);
    }
    return out;
  }
  const hm = m => {
    m = Math.round(((m % 1440) + 1440) % 1440);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  };
  let coastPts = null;
  const coastP = () =>
    coastPts || (coastPts = [...topo.users('outline').keys()].filter(k => I.seaShare(topo.A[k]) > 0.5).flatMap(k => topo.A[k]));
  const nearestCoast = p => {
    let b = { d: 1e9 };
    for (const q of coastP()) {
      const d = hav(p, q);
      if (d < b.d) b = { d, q };
    }
    return b;
  };
  // a raindrop's way to the sea, cell by cell down the flow directions
  function rainPath(lo, la) {
    const s0 = geo.cellAt(lo, la);
    if (s0 < 0 || !india(s0)) return null;
    let i = s0,
      prev = [lo, la],
      km2 = 0;
    const pts = [prev],
      seen = new Set(),
      cnt = new Map();
    while (i >= 0 && !seen.has(i) && pts.length < 6000) {
      seen.add(i);
      const sn = D.ST[i] && D.names[D.ST[i] - 1];
      if (sn) cnt.set(sn, (cnt.get(sn) || 0) + 1);
      const j = geo.recv(i);
      if (j < 0) break;
      const q = llOf(j);
      km2 += hav(prev, q);
      pts.push(q);
      prev = q;
      if (geo.isO(j)) break;
      i = j;
    }
    return {
      pts,
      km: km2,
      sea: cfg.seaNames[D.DSEA[s0]] || 'the sea',
      inland: D.DSEA[s0] >= 6,
      basin: D.BAS[s0] ? D.basins[D.BAS[s0] - 1] : '',
      states: [...cnt].filter(([n, c], k) => k === 0 || c >= 3).map(([n]) => n),
    };
  } // skip states the path only grazes along a border
  // areas of well-known places, rounded (total area as widely published)
  const PLACES = [
    ['Singapore', 735],
    ['Bhutan', 38400],
    ['Switzerland', 41300],
    ['the Netherlands', 41900],
    ['Denmark', 43000],
    ['Sri Lanka', 65600],
    ['Ireland', 70300],
    ['Austria', 83900],
    ['Portugal', 92200],
    ['South Korea', 100400],
    ['England', 130300],
    ['Greece', 132000],
    ['Nepal', 147500],
    ['Bangladesh', 148500],
    ['the United Kingdom', 243600],
    ['New Zealand', 268000],
    ['Italy', 302000],
    ['Malaysia', 330800],
    ['Vietnam', 331200],
    ['Germany', 357600],
    ['Japan', 378000],
    ['California', 424000],
    ['Spain', 506000],
    ['France (mainland)', 551700],
    ['Texas', 695700],
  ];

  // ---- the facts, each with a way to show it
  function factList() {
    const f = compute(),
      [p0, p1] = f.pairs,
      one = f.nbs.filter(n => n.c === 1),
      mark = m => I.setMarks(m),
      lines = (arcs, color) => ({ rings: arcs, color });
    const ns = hav(f.ext.N, f.ext.S),
      ew = hav(f.ext.W, f.ext.E),
      feats = ns_ => ns_.map(f.feat);
    const { ctr, low, high, c100, far, hiS, loS, bay, arab, BAY, ARAB, GBM, gbm, basins, lowA, lowBy, lowC, sunE, sunW } = more();
    return regroup([
      { h: 'Borders' },
      {
        t: 'The Chicken’s Neck',
        v: `${km(f.gap.d)} km`,
        d: 'The narrowest stretch of the Siliguri Corridor, between Nepal and Bangladesh. Every road and railway to the Northeast passes through it.',
        go: () => {
          mark({ gap: [f.gap.a, f.gap.b], text: [[...f.gap.b, `${km(f.gap.d)} km`]] });
          fitPts([f.gap.a, f.gap.b], 0.5);
        },
      },
      {
        t: 'North to south',
        v: `${km(ns)} km`,
        d: `From the northern tip of the official outline (${f.ext.N[1].toFixed(2)}°N) to Indira Point on Great Nicobar (${f.ext.S[1].toFixed(2)}°N), in a straight line over the Earth.`,
        go: () => {
          mark({ gap: [f.ext.N, f.ext.S], pts: [f.ext.N, f.ext.S] });
          fitPts([f.ext.N, f.ext.S], 1);
        },
      },
      {
        t: 'West to east',
        v: `${km(ew)} km`,
        d: `From Kutch in Gujarat (${f.ext.W[0].toFixed(2)}°E) to the eastern tip of Arunachal Pradesh (${f.ext.E[0].toFixed(2)}°E): about two hours of clock time across one time zone.`,
        go: () => {
          mark({ gap: [f.ext.W, f.ext.E], pts: [f.ext.W, f.ext.E] });
          fitPts([f.ext.W, f.ext.E], 1);
        },
      },
      {
        t: 'Longest border between two states',
        v: `${km(p0.km)} km`,
        d: `${p0.a} and ${p0.b}, then ${p1.a} and ${p1.b} (${km(p1.km)} km). Borders that follow rivers wind a lot, which makes them long.`,
        go: () => {
          mark({
            fill: [
              [0, f.feat(p0.a).properties.id],
              [0, f.feat(p0.b).properties.id],
            ],
            lines: [lines(p0.arcs)],
          });
          fitF(feats([p0.a, p0.b]));
        },
      },
      {
        t: 'Most neighbours',
        v: `${f.nbs[0].c}`,
        d: `${f.nbs[0].n} touches ${f.nbs[0].c} states and territories: ${f.nbs[0].s.sort().join(', ')}.`,
        go: () => {
          mark({ fill: [[0, f.feat(f.nbs[0].n).properties.id]] });
          fitF(feats([f.nbs[0].n, ...f.nbs[0].s]));
        },
      },
      {
        t: 'Only one neighbour',
        v: `${one.length}`,
        d: `${one.map(o => `${o.n} (only ${o.s[0]})`).join(' and ')}. Everything else they touch is another country.`,
        go: () => {
          mark({ fill: one.map(o => [0, f.feat(o.n).properties.id]) });
          fitF(feats(one.map(o => o.n)));
        },
      },
      {
        t: 'Where three states meet',
        v: `${f.tri.length}`,
        d: 'Points where the borders of three states or territories come together.',
        go: () => {
          mark({ pts: f.tri });
          I.fitBounds(68, 7, 97.5, 37);
        },
      },
      {
        t: 'Longest coastline',
        v: `${km(f.coast[0].km)} km`,
        d: `${f.coast[0].n}, then ${f.coast[1].n} (${km(f.coast[1].km)} km) and ${f.coast[2].n} (${km(f.coast[2].km)} km). ${f.landlocked} states and territories have no coast at all.`,
        go: () => {
          mark({ fill: [[0, f.feat(f.coast[0].n).properties.id]] });
          fitF(feats([f.coast[0].n]));
        },
      },
      {
        t: 'Longest border with other countries',
        v: `${km(f.abroad[0].km)} km`,
        d: `${f.abroad[0].n}, then ${f.abroad[1].n} (${km(f.abroad[1].km)} km) and ${f.abroad[2].n} (${km(f.abroad[2].km)} km).`,
        go: () => {
          mark({ fill: [[0, f.feat(f.abroad[0].n).properties.id]] });
          fitF(feats([f.abroad[0].n]));
        },
      },
      {
        t: 'Most separate pieces',
        v: `${f.pieces[0].c}`,
        d: `${f.pieces[0].n} is drawn as ${f.pieces[0].c} pieces of land, ${f.pieces[1].n} as ${f.pieces[1].c} (the Sundarbans islands) and ${f.pieces[2].n} as ${f.pieces[2].c}.`,
        go: () => {
          mark({ fill: [[0, f.feat(f.pieces[1].n).properties.id]] });
          fitF(feats([f.pieces[1].n]));
        },
      },
      { h: 'Land' },
      {
        t: 'India’s area on this map',
        v: `${(TOTAL / 1e6).toFixed(2)} million km²`,
        d: `The official figure is ${fmt(3287263)} km²; this map comes within ${Math.abs((TOTAL / 3287263) * 100 - 100).toFixed(1)}%, counting all land inside the official outline.`,
        go: () => {
          mark({ lines: [lines(D.border, '#bf4a26')] });
          ALL();
        },
      },
      {
        t: 'The middle of India',
        v: `${ctr[1].toFixed(1)}°N ${ctr[0].toFixed(1)}°E`,
        d: 'The balance point of the official outline (its centroid), just west of Jabalpur in Madhya Pradesh.',
        go: () => {
          mark({ pts: [ctr], text: [[...ctr, 'Centre of India', '#bf4a26']] });
          fitPts([ctr], 4);
        },
      },
      {
        t: 'Low land and high land',
        v: `${pct(low)}% · ${pct(high)}%`,
        d: `${pct(low)}% of India lies below 300 m (green). ${pct(high)}% is above 3,000 m (grey), almost all of it in the Himalaya and Ladakh.`,
        go: () => {
          mark({
            polys: [
              { polys: polys('lo', i => india(i) && D.E[i] < 300), fill: 'rgba(96,150,80,.32)' },
              { polys: polys('hi', i => india(i) && D.E[i] >= 3000), fill: 'rgba(80,80,92,.34)', stroke: '#50505c', w: 0.8 },
            ],
            legend: [
              ['rgba(96,150,80,.6)', 'Below 300 m', 'area'],
              ['rgba(80,80,92,.6)', 'Above 3,000 m', 'area'],
            ],
          });
          ALL();
        },
      },
      {
        t: 'Within 100 km of the sea',
        v: `${pct(c100)}%`,
        d: 'Only about a seventh of India is this close to the coast (shaded). Most of the country is far inland.',
        go: () => {
          mark({
            polys: [{ polys: polys('c100', i => india(i) && D.DIST[i] <= 100), fill: 'rgba(47,120,168,.30)', stroke: '#2f78a8', w: 0.8 }],
          });
          ALL();
        },
      },
      {
        t: 'Farthest from the sea',
        v: `${km(far.d)} km`,
        d: `The point in India farthest from any ocean is in eastern Ladakh (${far.p[1].toFixed(1)}°N, ${far.p[0].toFixed(1)}°E). The line runs to the nearest open sea, across the Himalaya.`,
        go: () => {
          mark({ gap: [far.p, far.q], pts: [far.p], text: [[...far.p, `${km(far.d)} km to the sea`]] });
          fitPts([far.p, far.q], 1);
        },
      },
      {
        t: 'Highest and lowest states',
        v: `${fmt(hiS[0][1])} m`,
        d: `Average height: ${hiS.map(([n, v]) => `${n} ${fmt(v)} m`).join(', ')} (brown). Lowest: ${loS.map(([n, v]) => `${n} ${fmt(v)} m`).join(', ')} (blue).`,
        go: () => {
          mark({
            fill: hiS.map(([n]) => [0, f.feat(n).properties.id]),
            lines: loS.map(([n]) => ({
              rings: (f.feat(n).geometry.type === 'Polygon' ? [f.feat(n).geometry.coordinates] : f.feat(n).geometry.coordinates).flat(),
              color: '#1d4e89',
            })),
          });
          ALL();
        },
      },
      { h: 'Water' },
      {
        t: 'Where India’s rain goes',
        v: `${pct(bay)}% · ${pct(arab)}%`,
        d: `${pct(bay)}% of the land drains to the Bay of Bengal (blue) and ${pct(arab)}% to the Arabian Sea (green); the line between them is the great divide. Shares are by land area, not by amount of rain.`,
        go: () => {
          mark({
            polys: [
              { polys: polys('bay', i => india(i) && D.DSEA[i] === BAY), fill: 'rgba(47,120,168,.28)' },
              { polys: polys('arab', i => india(i) && D.DSEA[i] === ARAB), fill: 'rgba(70,150,110,.28)', stroke: '#1d4e89', w: 1.8 },
            ],
            legend: [
              ['rgba(47,120,168,.5)', 'To the Bay of Bengal', 'area'],
              ['rgba(70,150,110,.5)', 'To the Arabian Sea', 'area'],
              ['#1d4e89', 'The divide'],
            ],
          });
          ALL();
        },
      },
      {
        t: 'The biggest river family',
        v: `${pct(gbm)}%`,
        d: `A third of India drains into the ${basins[0][0]} system. Next come ${basins
          .slice(1, 4)
          .map(([n, v]) => `the ${n} ${pct(v)}%`)
          .join(', ')}.`,
        go: () => {
          mark({
            polys: [{ polys: polys('gbm', i => india(i) && D.BAS[i] === GBM), fill: 'rgba(47,120,168,.30)', stroke: '#1d4e89', w: 1.2 }],
          });
          ALL();
        },
      },
      {
        t: 'Land in the lowest height step',
        v: `~${fmt(Math.round(lowA / 1000) * 1000)} km²`,
        d: `About ${((lowA / TOTAL) * 100).toFixed(1)}% of India has an average height below about ${STEP / 2} m (red), mostly in ${lowBy.join(', ')}. Heights on this map come in ${STEP} m steps, so it cannot tell land 1 m above the sea from land 10 m above it.`,
        go: () => {
          mark({ polys: [{ polys: polys('low', i => india(i) && D.F[i] < 1), fill: 'rgba(194,24,91,.38)', stroke: '#c2185b', w: 0.8 }] });
          ALL();
        },
      },
      {
        t: 'The lowest big cities',
        v: `${lowC[0][3]} m`,
        d: `${lowC.map(c => `${c[0]} ${c[3]} m`).join(', ')} above the sea (published heights). Each sits on a coast or a delta.`,
        go: () => {
          mark({ pts: lowC.map(c => [c[1], c[2]]), text: lowC.map(c => [c[1], c[2], `${c[0]} ${c[3]} m`, '#c2185b']) });
          I.fitBounds(70, 9, 91, 25);
        },
      },
      { h: 'Sun and time' },
      {
        t: 'One clock, two sunrises',
        v: `${Math.round(sunW.rise - sunE.rise)} min`,
        d: `Today the sun rises at ${hm(sunE.rise)} at India’s eastern tip and ${hm(sunW.rise)} at its western tip, both on India Standard Time. The lines show where the sun is rising at each moment.`,
        go: () => {
          mark({
            paths: [
              { rings: [sunriseLine(sunE.rise)], color: '#d9822b' },
              { rings: [sunriseLine(sunW.rise)], color: '#bf4a26', dash: [8, 5] },
            ],
            pts: [f.ext.E, f.ext.W],
            text: [
              [...f.ext.E, `sunrise ${hm(sunE.rise)}`, '#b46a1e'],
              [...f.ext.W, `sunrise ${hm(sunW.rise)}`, '#bf4a26'],
            ],
            legend: [
              ['#d9822b', 'Where the sun rises first'],
              ['#bf4a26', 'Where it rises last', 'dash'],
            ],
          });
          I.fitBounds(66, 6.5, 99, 37.2);
        },
      },
      ...facts2(),
      ...censusFacts(),
      ...econFacts(),
      { h: 'Shape' },
      {
        t: 'Roundest and most ragged',
        v: `${f.shape[0].n}`,
        d: `${f.shape[0].n} is the most compact shape; ${f.shape.at(-1).n} the most stretched or ragged (area against border length).`,
        go: () => {
          mark({
            fill: [
              [0, f.feat(f.shape[0].n).properties.id],
              [0, f.feat(f.shape.at(-1).n).properties.id],
            ],
          });
          fitF(feats([f.shape[0].n, f.shape.at(-1).n]));
        },
      },
    ]);
  }
  // ---- facts that need other countries' outlines and a few reference lists (data/facts2.json, loaded when the facts open)
  let F2 = null;
  const loadF2 = () =>
    F2
      ? Promise.resolve(F2)
      : fetch('data/facts2.json')
          .then(r => r.json())
          .then(j => (F2 = j))
          .catch(() => null);
  const CAP = {
    'Andhra Pradesh': ['Amaravati', 80.52, 16.51],
    'Arunachal Pradesh': ['Itanagar', 93.62, 27.1],
    Assam: ['Dispur', 91.79, 26.14],
    Bihar: ['Patna', 85.14, 25.59],
    Chhattisgarh: ['Raipur', 81.63, 21.25],
    Goa: ['Panaji', 73.83, 15.49],
    Gujarat: ['Gandhinagar', 72.64, 23.22],
    Haryana: ['Chandigarh', 76.78, 30.73],
    'Himachal Pradesh': ['Shimla', 77.17, 31.1],
    Jharkhand: ['Ranchi', 85.33, 23.34],
    Karnataka: ['Bengaluru', 77.59, 12.97],
    Kerala: ['Thiruvananthapuram', 76.94, 8.52],
    'Madhya Pradesh': ['Bhopal', 77.41, 23.26],
    Maharashtra: ['Mumbai', 72.88, 19.08],
    Manipur: ['Imphal', 93.94, 24.82],
    Meghalaya: ['Shillong', 91.89, 25.58],
    Mizoram: ['Aizawl', 92.72, 23.73],
    Nagaland: ['Kohima', 94.11, 25.67],
    Odisha: ['Bhubaneswar', 85.82, 20.3],
    Punjab: ['Chandigarh', 76.78, 30.73],
    Rajasthan: ['Jaipur', 75.79, 26.91],
    Sikkim: ['Gangtok', 88.61, 27.33],
    'Tamil Nadu': ['Chennai', 80.27, 13.08],
    Telangana: ['Hyderabad', 78.47, 17.39],
    Tripura: ['Agartala', 91.28, 23.83],
    'Uttar Pradesh': ['Lucknow', 80.95, 26.85],
    Uttarakhand: ['Dehradun', 78.03, 30.32],
    'West Bengal': ['Kolkata', 88.36, 22.57],
    'Andaman & Nicobar': ['Sri Vijaya Puram (Port Blair)', 92.73, 11.62],
    Chandigarh: ['Chandigarh', 76.78, 30.73],
    'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 72.83, 20.4],
    Delhi: ['New Delhi', 77.21, 28.61],
    'Jammu & Kashmir': ['Srinagar', 74.8, 34.08],
    Ladakh: ['Leh', 77.58, 34.15],
    Lakshadweep: ['Kavaratti', 72.64, 10.57],
    Puducherry: ['Puducherry', 79.81, 11.93],
  };
  const UTS = [
    'Andaman & Nicobar',
    'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Jammu & Kashmir',
    'Ladakh',
    'Lakshadweep',
    'Puducherry',
  ];
  const ABROAD = [
    ['Islamabad', 73.05, 33.68],
    ['Kathmandu', 85.32, 27.71],
    ['Kabul', 69.17, 34.53],
    ['Thimphu', 89.64, 27.47],
    ['Dhaka', 90.41, 23.81],
  ];
  const PAL = ['#bf4a26', '#2a64a8', '#2e7d4f', '#8a4f9e', '#b07408', '#0a95a0', '#c2185b']; // checked for colour-blind separation and contrast on the paper
  const RIV = {
    Brahmaputra: ['Yarlung Tsangpo', 'Siang', 'Brahmaputra'],
    Indus: ['Indus'],
    Sutlej: ['Sutlej'],
    Ganga: ['Ganga'],
    Jhelum: ['Jhelum'],
    Chenab: ['Chenab'],
    Ravi: ['Ravi'],
    Beas: ['Beas'],
    Tista: ['Tista'],
    Gandak: ['Gandak'],
    Ghaghara: ['Ghaghara'],
    Kaveri: ['Kaveri'],
    Krishna: ['Krishna'],
  };
  const rivLines = n => (D.rivers || []).filter(r => RIV[n].includes(r.n)).map(r => r.p);
  const inIndia = (lo, la) => app.sr.idAt(0, lo, la) > 0;
  const stPoly = n => {
    const g = f0().feat(n)?.geometry;
    return !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  };
  const f0 = () => compute(),
    idOf = n => f0().feat(n)?.properties.id;
  const midOf = l => l[Math.floor(l.length / 2)];
  function riversAcross() {
    const from = [],
      out = [];
    for (const n of Object.keys(RIV)) {
      const P = rivLines(n).flat();
      if (P.length < 4) continue;
      let hi = null,
        lo = null,
        inside = 0;
      for (const p of P) {
        const e = geo.sampleE(p[0], p[1]);
        if (!hi || e > hi.e) hi = { p, e };
        if (!lo || e < lo.e) lo = { p, e };
        if (inIndia(...p)) inside++;
      }
      if (!inside || inside === P.length) continue;
      if (!inIndia(...hi.p)) from.push(n);
      if (!inIndia(...lo.p)) out.push(n);
    }
    // Natural Earth's Indus line starts just inside the border (the river rises in Tibet near Mount Kailash), and its Ganga line stops
    // short of Bangladesh: add what the line data misses
    for (const [k, n] of [
      [from, 'Indus'],
      [out, 'Ganga'],
    ])
      if (!k.includes(n)) k.push(n);
    return { from, out };
  }
  function basinStates(b) {
    const m = {};
    let tot = 0;
    for (let i = 0; i < W * H; i++)
      if (india(i) && D.BAS[i] === b && D.ST[i]) {
        const n = D.names[D.ST[i] - 1],
          k = cellKm2(i);
        m[n] = (m[n] || 0) + k;
        tot += k;
      }
    return Object.entries(m)
      .filter(([, v]) => v > 400)
      .sort((a, b) => b[1] - a[1])
      .map(([n, v]) => [n, v / tot]);
  }
  function facts2() {
    if (!F2) return [];
    const mark = m => I.setMarks(m),
      lines = (arcs, color) => ({ rings: arcs, color }),
      f = f0(),
      O = F2.official.land,
      N = F2.neighbours;
    const three = Object.entries(F2.stateCountries).filter(([, c]) => c.length >= 3),
      withAbroad = Object.keys(F2.stateCountries),
      utN = withAbroad.filter(n => UTS.includes(n)).length;
    const nLines = (n, color, w = 2.6) => ({ rings: N.find(x => x.n === n)?.lines || [], color, w });
    const isl = F2.islands,
      cl = F2.claim,
      clTot = cl.Pakistan.km2 + cl.China.km2,
      ra = riversAcross();
    const kav = D.basins.indexOf('Kaveri') + 1,
      kri = D.basins.indexOf('Krishna') + 1,
      bs = D.basins
        .map((n, k) => [n, basinStates(k + 1)])
        .filter(([n]) => !/No outlet/.test(n))
        .sort((a, b) => b[1].length - a[1].length);
    const gbm = D.basins.indexOf('Ganga–Brahmaputra–Meghna') + 1,
      plain = areaOf(i => D.BAS[i] === gbm && D.E[i] < 110);
    const caps = Object.entries(CAP)
      .filter(
        ([n]) =>
          f.feat(n) &&
          !['Chandigarh', 'Delhi', 'Lakshadweep', 'Puducherry', 'Andaman & Nicobar', 'Dadra and Nagar Haveli and Daman and Diu'].includes(
            n,
          ),
      )
      .map(([n, c]) => {
        const m = d3.geoCentroid(f.feat(n));
        return { n, c, m, d: hav([c[1], c[2]], m) };
      })
      .sort((a, b) => b.d - a.d);
    const del = [77.21, 28.61],
      uniq = [...new Map(Object.values(CAP).map(c => [c[0], c])).values()]
        .filter(c => c[0] !== 'New Delhi')
        .map(c => ({ c, d: hav(del, [c[1], c[2]]) }))
        .sort((a, b) => b.d - a.d);
    const ab = ABROAD.map(c => ({ c, d: hav(del, [c[1], c[2]]) })).sort((a, b) => a.d - b.d),
      che = hav(del, [80.27, 13.08]);
    const agt = [91.28, 23.83],
      kol = [88.36, 22.57],
      sil = [88.43, 26.71],
      direct = hav(agt, kol),
      via = hav(agt, sil) + hav(sil, kol);
    const tel = ['Telangana', 'Andhra Pradesh'],
      jk = ['Jammu & Kashmir', 'Ladakh'],
      dn = ['Dadra and Nagar Haveli and Daman and Diu'],
      sp = n => X.statePts[idOf(n) - 1];
    const measured = Object.fromEntries(N.map(x => [x.n, x.km]));
    return [
      { h: 'Neighbours' },
      {
        t: 'Seven land neighbours',
        v: `${fmt(Object.values(O).reduce((a, b) => a + b, 0))} km`,
        d: `Official land border lengths: ${Object.entries(O)
          .map(([n, v]) => `${n} ${fmt(v)} km`)
          .join(', ')}. Each country’s border is drawn in its own colour.`,
        go: () => {
          mark({
            paths: N.map((x, k) => nLines(x.n, PAL[k])),
            text: N.map((x, k) => {
              const l = x.lines.reduce((a, b) => (b.length > a.length ? b : a));
              return [...midOf(l), x.n, PAL[k]];
            }),
            legend: N.map((x, k) => [PAL[k], x.n]),
          });
          ALL();
        },
      },
      {
        t: 'States touching three countries',
        v: `${three.length}`,
        d: `${three.map(([n, c]) => `${n} (${c.map(x => x[0]).join(', ')})`).join('; ')}. In all, ${withAbroad.length - utN} states and ${utN} Union Territories have a land border with another country.`,
        go: () => {
          mark({ fill: three.map(([n]) => [0, idOf(n)]), paths: N.map((x, k) => nLines(x.n, PAL[k], 2)) });
          I.fitBounds(72, 20, 98, 37.2);
        },
      },
      (() => {
        const nb = near50();
        return nb
          ? {
              t: 'Within 50 km of another country',
              v: `${Math.round((nb.a / TOTAL) * 100)}%`,
              d: `About ${fmt(Math.round(nb.a / 1000) * 1000)} km² of India lies within 50 km of a land border, most of it in ${nb.by
                .slice(0, 3)
                .map(([n]) => n)
                .join(', ')}. Measured to the land borders only, not the coast.`,
              go: () => {
                mark({
                  polys: [{ polys: polys('nb50', i => nb.hit[i] === 1), fill: 'rgba(138,79,158,.30)', stroke: '#8a4f9e', w: 0.8 }],
                  legend: [['rgba(138,79,158,.5)', 'Within 50 km of a land border', 'area']],
                });
                ALL();
              },
            }
          : null;
      })(),
      {
        t: 'Land India claims, others hold',
        v: `~${fmt(Math.round(clTot / 1000) * 1000)} km²`,
        d: `India’s official map includes about ${fmt(cl.Pakistan.km2)} km² administered by Pakistan (Pakistan-administered Kashmir and Gilgit-Baltistan, red) and about ${fmt(cl.China.km2)} km² administered by China (Aksai Chin and the Shaksgam valley, orange). The dashed lines are the Line of Control and the Line of Actual Control. Areas are approximate, measured against Natural Earth’s lines.`,
        go: () => {
          mark({
            polys: [
              { polys: cl.Pakistan.polys, fill: 'rgba(191,74,38,.30)', clip: false },
              { polys: cl.China.polys, fill: 'rgba(201,132,20,.32)', clip: false },
            ],
            paths: [{ rings: D.defacto.map(l => l[1]), color: '#9a2e18', w: 1.8, dash: [7, 5] }],
            legend: [
              ['rgba(191,74,38,.5)', 'Administered by Pakistan', 'area'],
              ['rgba(201,132,20,.55)', 'Administered by China', 'area'],
              ['#9a2e18', 'Line of Control / Line of Actual Control', 'dash'],
            ],
          });
          I.fitBounds(72.5, 31.5, 81, 37.2);
        },
      },
      {
        t: 'Islands nearer other countries',
        v: `${isl.Myanmar.km} km`,
        d: `The northern Andamans are about ${isl.Myanmar.km} km from Myanmar’s Coco Islands, and the southern tip of Great Nicobar about ${isl.Indonesia.km} km from Indonesia. The nearest point of mainland India is about ${fmt(Math.round(isl.mainland.km / 10) * 10)} km away.`,
        go: () => {
          mark({
            paths: [
              ['Myanmar', '#1d4e89'],
              ['Indonesia', '#2e7d4f'],
              ['mainland', '#bf4a26'],
            ].map(([k, c]) => ({ rings: [[isl[k].a, isl[k].b]], color: c, w: 2.2, dash: [6, 4] })),
            text: [
              ['Myanmar', '#1d4e89'],
              ['Indonesia', '#2e7d4f'],
              ['mainland', '#bf4a26'],
            ].map(([k, c]) => [...isl[k].b, `${k === 'mainland' ? 'mainland India' : k} ${fmt(isl[k].km)} km`, c]),
          });
          I.fitBounds(87, 5.2, 98.5, 22.5);
        },
      },
      {
        t: 'India’s sea zone',
        v: `~${(F2.eez.km2 / 1e6).toFixed(1)} million km²`,
        d: `Sea within 200 nautical miles (370 km) of India’s coasts and islands, cut where a neighbour is nearer: the exclusive economic zone, where India alone may fish and mine the seabed. This is a simple drawing; the real limits are set by treaties and tribunals, so the official zone is somewhat smaller.`,
        go: () => {
          mark({
            polys: [{ polys: F2.eez.polys, fill: 'rgba(47,120,168,.24)', stroke: '#1d4e89', w: 1.2, clip: false }],
            legend: [['rgba(47,120,168,.5)', 'Approximate sea zone (EEZ)', 'area']],
          });
          I.fitBounds(62, 4.6, 99.5, 26, 0.04);
        },
      },
      { h: 'Rivers across borders' },
      {
        t: 'Rivers that come from abroad',
        v: `${ra.from.length}`,
        d: `${ra.from.join(', ')} start outside India (in Tibet or Nepal) and flow in. Their upper courses are drawn in orange.`,
        go: () => {
          mark({
            paths: ra.from.map(n => ({ rings: rivLines(n), color: '#c08414', w: 3 })),
            text: ra.from.map(n => {
              const l = rivLines(n).flat();
              return [...l[Math.floor(l.length / 3)], n, '#9a6a10'];
            }),
            legend: [['#c08414', 'Flows in from abroad']],
          });
          ALL();
        },
      },
      {
        t: 'Rivers that leave India',
        v: `${ra.out.length}`,
        d: `${ra.out.join(', ')} cross into Pakistan or Bangladesh on their way to the sea (blue).`,
        go: () => {
          mark({
            paths: ra.out.map(n => ({ rings: rivLines(n), color: '#1d4e89', w: 3 })),
            text: ra.out.map(n => {
              const l = rivLines(n).flat();
              return [...l[Math.floor(l.length * 0.7)], n, '#1d4e89'];
            }),
            legend: [['#1d4e89', 'Flows out of India']],
          });
          ALL();
        },
      },
      {
        t: 'The Indus Waters Treaty',
        v: '6 rivers',
        d: 'Under the 1960 treaty the three eastern rivers (Ravi, Beas, Sutlej, orange) went to India and the three western rivers (Indus, Jhelum, Chenab, blue) mainly to Pakistan. India put the treaty in abeyance in April 2025; in August 2026 a court of arbitration ruled that it is still in force, a ruling India rejects.',
        go: () => {
          mark({
            paths: [
              ...['Ravi', 'Beas', 'Sutlej'].map(n => ({ rings: rivLines(n), color: '#c08414', w: 3 })),
              ...['Indus', 'Jhelum', 'Chenab'].map(n => ({ rings: rivLines(n), color: '#1d4e89', w: 3 })),
            ],
            text: ['Ravi', 'Beas', 'Sutlej', 'Indus', 'Jhelum', 'Chenab']
              .map((n, k) => {
                const l = rivLines(n).flat();
                return l.length ? [...l[Math.floor(l.length / 2)], n, k < 3 ? '#9a6a10' : '#1d4e89'] : null;
              })
              .filter(Boolean),
            legend: [
              ['#c08414', 'Eastern rivers: India'],
              ['#1d4e89', 'Western rivers: mainly Pakistan'],
            ],
          });
          I.fitBounds(70, 28.5, 80.5, 37);
        },
      },
      {
        t: 'Rivers that states share',
        v: `${basinStates(kav).length} · ${basinStates(kri).length}`,
        d: `The Kaveri basin spreads over ${basinStates(kav)
          .map(([n]) => n)
          .join(', ')}; the Krishna basin over ${basinStates(kri)
          .map(([n]) => n)
          .join(', ')}. How to share their water has been argued over for decades and settled by tribunals and the courts.`,
        go: () => {
          mark({
            polys: [
              { polys: polys('kav', i => india(i) && D.BAS[i] === kav), fill: 'rgba(46,125,79,.26)', stroke: '#2e7d4f', w: 1 },
              { polys: polys('kri', i => india(i) && D.BAS[i] === kri), fill: 'rgba(29,78,137,.22)', stroke: '#1d4e89', w: 1 },
            ],
            paths: [
              { rings: rivLines('Kaveri'), color: '#2e7d4f', w: 2.6 },
              { rings: rivLines('Krishna'), color: '#1d4e89', w: 2.6 },
            ],
            legend: [
              ['rgba(46,125,79,.5)', 'Kaveri basin', 'area'],
              ['rgba(29,78,137,.45)', 'Krishna basin', 'area'],
            ],
          });
          I.fitBounds(72.5, 8, 83, 21);
        },
      },
      {
        t: 'The river that crosses most states',
        v: `${bs[0][1].length}`,
        d: `The ${bs[0][0]} basin covers parts of ${bs[0][1].length} states and territories: ${bs[0][1].map(([n]) => n).join(', ')}.`,
        go: () => {
          const b = D.basins.indexOf(bs[0][0]) + 1;
          mark({
            polys: [{ polys: polys('b' + b, i => india(i) && D.BAS[i] === b), fill: 'rgba(47,120,168,.24)', stroke: '#1d4e89', w: 1 }],
          });
          ALL();
        },
      },
      { h: 'Risk' },
      {
        t: 'The great flood plains',
        v: `~${fmt(Math.round(plain / 1000) * 1000)} km²`,
        d: 'Land below about 110 m in the Ganga and Brahmaputra basins: flat, low ground where the rivers spread out in the monsoon. Much of Bihar, eastern Uttar Pradesh, West Bengal and the Assam valley floods in most years.',
        go: () => {
          mark({
            polys: [
              {
                polys: polys('plain', i => india(i) && D.BAS[i] === gbm && D.E[i] < 110),
                fill: 'rgba(29,78,137,.30)',
                stroke: '#1d4e89',
                w: 0.8,
              },
            ],
            legend: [['rgba(29,78,137,.5)', 'Below about 110 m', 'area']],
          });
          I.fitBounds(77, 21, 96.5, 29.5);
        },
      },
      { h: 'How India is organised' },
      {
        t: 'States and Union Territories',
        v: `${D.names.length - UTS.length} + ${UTS.length}`,
        d: `${D.names.length - UTS.length} states have their own elected governments. The ${UTS.length} Union Territories (shaded) are run more directly by the central government: ${UTS.join(', ')}.`,
        go: () => {
          mark({ fill: UTS.map(n => [0, idOf(n)]).filter(x => x[1]) });
          ALL();
        },
      },
      {
        t: 'The newest changes',
        v: '2014–2020',
        d: 'Telangana was carved out of Andhra Pradesh in 2014. Jammu & Kashmir became two Union Territories, Jammu & Kashmir and Ladakh, in 2019. Dadra and Nagar Haveli merged with Daman and Diu in 2020.',
        go: () => {
          mark({
            fill: [...tel, ...jk, ...dn].map(n => [0, idOf(n)]),
            text: [
              ['Telangana', '2014'],
              ['Ladakh', '2019'],
              ['Jammu & Kashmir', '2019'],
              [dn[0], '2020'],
            ]
              .filter(([n]) => sp(n))
              .map(([n, y]) => [...sp(n), y, '#bf4a26']),
          });
          ALL();
        },
      },
      {
        t: 'Capitals far from the middle',
        v: `${km(caps[0].d)} km`,
        d: `${caps
          .slice(0, 3)
          .map(x => `${x.c[0]} is ${km(x.d)} km from the middle of ${x.n}`)
          .join('; ')}. Coastal and old trading cities often became capitals.`,
        go: () => {
          mark({
            paths: caps.slice(0, 3).map(x => ({ rings: [[[x.c[1], x.c[2]], x.m]], color: '#bf4a26', w: 2, dash: [6, 4] })),
            pts: caps.slice(0, 3).flatMap(x => [[x.c[1], x.c[2]], x.m]),
            text: caps.slice(0, 3).map(x => [x.c[1], x.c[2], x.c[0], '#bf4a26']),
          });
          I.fitBounds(70, 8, 90, 26);
        },
      },
      {
        t: 'Districts on this map',
        v: '641',
        d: 'The districts here are from the 2011 Census, the last full count. States have created many more districts since; the next Census counts people in February 2027.',
        go: () => {
          I.setLayer('districts', true);
          mark(null);
          ALL();
        },
      },
      timelineFact(),
      { h: 'Distances' },
      {
        t: 'Agartala to Kolkata',
        v: `${km(direct)} km`,
        d: `Straight across Bangladesh the two cities are about ${km(direct)} km apart. Staying inside India means going round through the Siliguri corridor: at least ${km(via)} km even in straight lines.`,
        go: () => {
          mark({
            paths: [
              { rings: [[agt, kol]], color: '#8a4f9e', w: 2.2, dash: [6, 4] },
              { rings: [[agt, sil, kol]], color: '#bf4a26', w: 2.6 },
            ],
            pts: [agt, kol, sil],
            text: [
              [...agt, 'Agartala', '#bf4a26'],
              [...kol, 'Kolkata', '#bf4a26'],
            ],
            legend: [
              ['#8a4f9e', 'Straight across Bangladesh', 'dash'],
              ['#bf4a26', 'Through the Siliguri corridor'],
            ],
          });
          I.fitBounds(85.5, 21, 93.5, 27.6);
        },
      },
      {
        t: 'Neighbours’ capitals are close',
        v: `${km(ab[0].d)} km`,
        d: `From Delhi: ${ab.map(x => `${x.c[0]} ${km(x.d)} km`).join(', ')}. Chennai is ${km(che)} km away.`,
        go: () => {
          mark({
            paths: [
              ...ab.map(x => ({ rings: [[del, [x.c[1], x.c[2]]]], color: '#8a4f9e', w: 2 })),
              { rings: [[del, [80.27, 13.08]]], color: '#bf4a26', w: 2, dash: [6, 4] },
            ],
            pts: [del, ...ab.map(x => [x.c[1], x.c[2]])],
            text: [
              ...ab.map(x => [x.c[1], x.c[2], `${x.c[0]} ${km(x.d)} km`, '#6e3b80']),
              [80.27, 13.08, `Chennai ${km(che)} km`, '#bf4a26'],
            ],
            legend: [
              ['#8a4f9e', 'Neighbours’ capitals'],
              ['#bf4a26', 'Chennai', 'dash'],
            ],
          });
          I.fitBounds(67, 12, 92, 36);
        },
      },
      {
        t: 'Farthest capital from Delhi',
        v: `${km(uniq[0].d)} km`,
        d: `${uniq[0].c[0]} is the farthest state or territory capital from New Delhi. On the mainland it is ${uniq.find(x => x.c[2] > 8.3 && x.c[1] < 92).c[0]} (${km(uniq.find(x => x.c[2] > 8.3 && x.c[1] < 92).d)} km); the nearest is ${uniq.at(-1).c[0]} (${km(uniq.at(-1).d)} km).`,
        go: () => {
          mark({
            paths: uniq.map((x, k) => ({
              rings: [[del, [x.c[1], x.c[2]]]],
              color: k === 0 ? '#bf4a26' : 'rgba(29,78,137,.45)',
              w: k === 0 ? 2.4 : 1,
            })),
            pts: uniq.map(x => [x.c[1], x.c[2]]),
            text: [[uniq[0].c[1], uniq[0].c[2], uniq[0].c[0].split(' (')[0], '#bf4a26']],
          });
          ALL();
        },
      },
      { h: 'Map truths' },
      {
        t: 'How long is the coast?',
        v: `${fmt(Math.round(F2.coastKm / 100) * 100)} km`,
        d: `The official length was ${fmt(F2.official.coastOld)} km from the 1970s until it was re-measured on more detailed maps at ${fmt(F2.official.coastNew)} km, with no new land. This map, with a point every 300 m on every island, measures about ${fmt(Math.round(F2.coastKm / 100) * 100)} km. The closer you look, the longer a coast gets. Land borders shrink the opposite way on a simplified map: here the Bangladesh border measures ${fmt(measured.Bangladesh)} km against the official ${fmt(O.Bangladesh)} km, because smoothing its winding rivers cuts the length.`,
        go: () => {
          mark({ lines: [lines(D.border, '#1d4e89')] });
          ALL();
        },
      },
      {
        t: 'Why borders measure shorter here',
        v: `${fmt(measured.Bangladesh)} km`,
        d: `Along this map’s simplified line the Bangladesh border measures ${fmt(measured.Bangladesh)} km, against the official ${fmt(O.Bangladesh)} km: it follows winding rivers, and smoothing a line cuts its length. China: ${fmt(measured.China)} km here, ${fmt(O.China)} official.`,
        go: () => {
          mark({ paths: [nLines('Bangladesh', '#1d4e89', 3)] });
          I.fitBounds(87.5, 21.5, 93, 26.6);
        },
      },
    ];
  }

  // ---- topics: eight groups, each fact in one place only. Facts told by the story (rain, rivers, floods) or by
  // Frontiers (the corridor, islands, the sea) are left out here so nothing is said twice.
  const GROUPS = ['Size & shape', 'Land & height', 'Coasts & low land', 'Water & rivers', 'Borders & neighbours', 'People (2011)', 'States & cities', 'Economy'];
  const PLAN = [
    [0, 'India’s area on this map', 'India’s area'],
    [0, 'North to south'],
    [0, 'West to east'],
    [0, 'The middle of India'],
    [0, 'One clock, two sunrises'],
    [1, 'Low land and high land'],
    [1, 'Highest and lowest states'],
    [1, 'Farthest from the sea'],
    [2, 'Within 100 km of the sea'],
    [2, 'How long is the coast?'],
    [2, 'Land in the lowest height step', 'Land barely above the sea'],
    [2, 'The lowest big cities'],
    [3, 'The river that crosses most states', 'The basin that spans most states'],
    [3, 'Rivers that leave India'],
    [3, 'Rivers that states share'],
    [3, 'The Indus Waters Treaty'],
    [4, 'Seven land neighbours'],
    [4, 'States touching three countries'],
    [4, 'Land India claims, others hold'],
    [4, 'Most neighbours'],
    [4, 'Only one neighbour'],
    [5, 'Where Indians live'],
    [5, 'How crowded is India?'],
    [5, 'Reading and writing'],
    [5, 'The literacy gap'],
    [5, 'Women per 1,000 men'],
    [5, 'A toilet at home (2011)', 'Homes in 2011'],
    [6, 'States and Union Territories'],
    [6, 'The newest changes'],
    [6, 'States made since 1960'],
    [6, 'Neighbours’ capitals are close'],
    [6, 'Farthest capital from Delhi'],
    [7, 'Richest and poorest, per person'],
    [7, 'India’s income per person'],
    [7, 'Fastest growing, per person'],
    [7, 'The three biggest economies'],
    [7, 'Where farming matters most'],
    [7, 'Where services earn half or more'],
  ];
  let factsRaw = [];
  const slug = s =>
    s
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  function regroup(list) {
    const byT = new Map();
    factsRaw = [];
    for (const x of list) {
      if (!x || x.h) continue;
      x.id = slug(x.t);
      factsRaw.push(x);
      byT.set(x.t, x);
    }
    // one "Homes in 2011" fact instead of five
    const home = ['Homes with electric light (2011)', 'A phone at home (2011)', 'A toilet at home (2011)', 'Treated tap water (2011)', 'Cooking with gas (2011)']
      .map(t => byT.get(t))
      .filter(Boolean);
    const B = GROUPS.map(() => []);
    for (const [g, t, rename] of PLAN) {
      const x = byT.get(t);
      if (!x) continue;
      const y = rename ? { ...x, t: rename, id: slug(rename) } : x;
      if (t === 'A toilet at home (2011)' && home.length > 1) {
        y.v = x.v.replace('about ', '') + ' toilets';
        y.d = `In 2011: ${home.map(h => `${h.t.replace(' (2011)', '').replace('Homes with ', '').replace('A ', 'a ').toLowerCase()} ${h.v.replace('about ', '')}`).join(', ')}. The map shows toilets by district. All five have grown fast since; this is the 2011 starting point.`;
      }
      B[g].push(y);
    }
    return B.flatMap((xs, k) => (xs.length ? [{ h: GROUPS[k] }, ...xs] : []));
  }
  // states made since 1960, by decade, drawn with today's shapes
  const BORN = [
    ['Gujarat', 1960],
    ['Maharashtra', 1960],
    ['Nagaland', 1963],
    ['Haryana', 1966],
    ['Himachal Pradesh', 1971],
    ['Manipur', 1972],
    ['Tripura', 1972],
    ['Meghalaya', 1972],
    ['Sikkim', 1975],
    ['Mizoram', 1987],
    ['Arunachal Pradesh', 1987],
    ['Goa', 1987],
    ['Chhattisgarh', 2000],
    ['Uttarakhand', 2000],
    ['Jharkhand', 2000],
    ['Telangana', 2014],
  ];
  const ERA = [
      [1960, '1960s', '#c08414'],
      [1970, '1970s', '#2e7d4f'],
      [1980, '1980s', '#1d4e89'],
      [2000, '2000', '#8a4f9e'],
      [2010, '2014', '#bf4a26'],
    ],
    eraOf = y => [...ERA].reverse().find(e => y >= e[0]);
  function timelineFact() {
    return {
      t: 'States made since 1960',
      v: `${BORN.length}`,
      d: 'Coloured by when each became a state: Gujarat and Maharashtra split from Bombay State (1960); Nagaland (1963); Haryana (1966); Himachal Pradesh (1971); Manipur, Tripura and Meghalaya (1972); Sikkim joined India (1975); Mizoram, Arunachal Pradesh and Goa (1987); Chhattisgarh, Uttarakhand and Jharkhand (2000); Telangana (2014). Shapes are today’s.',
      go: () =>
        I.setMarks({
          polys: BORN.map(([n, y]) => ({ polys: stPoly(n), fill: eraOf(y)[2] + '55', stroke: eraOf(y)[2], w: 1 })),
          text: BORN.filter(([n]) => X.statePts[idOf(n) - 1]).map(([n, y]) => [...X.statePts[idOf(n) - 1], String(y), eraOf(y)[2]]),
          legend: ERA.map(([, t, c]) => [c + '88', t, 'area']),
        }) || ALL(),
    };
  }

  // ---- per-state numbers for the state card and for comparing two states
  let SS = null;
  function stateStats() {
    if (SS) return SS;
    const n = D.names.length + 1,
      A = new Float64Array(n),
      S = new Float64Array(n),
      MX = new Float64Array(n).fill(-1e9),
      L3 = new Float64Array(n),
      FA = new Float64Array(n),
      FB = new Float64Array(n),
      BS = Array.from({ length: n }, () => new Map()),
      DS = Array.from({ length: n }, () => new Map());
    for (let i = 0; i < W * H; i++) {
      if (!india(i) || !D.ST[i]) continue;
      const s = D.ST[i],
        k = cellKm2(i),
        e = Math.max(0, D.E[i]);
      A[s] += k;
      S[s] += e * k;
      if (e > MX[s]) MX[s] = e;
      if (e < 300) L3[s] += k;
      if (D.F[i] < 10) FA[s] += k;
      if (D.F[i] < 10 + STEP) FB[s] += k;
      if (D.BAS[i]) BS[s].set(D.BAS[i], (BS[s].get(D.BAS[i]) || 0) + k);
      if (D.DSEA[i]) DS[s].set(D.DSEA[i], (DS[s].get(D.DSEA[i]) || 0) + k);
    }
    const area = id => {
      const f = I.feat[0].get(id);
      if (!f) return 0;
      let a = d3.geoArea(f) * RE * RE;
      return a > 2 * Math.PI * RE * RE ? 4 * Math.PI * RE * RE - a : a;
    };
    const ids = [...I.feat[0].keys()],
      ar = new Map(ids.map(id => [id, area(id)])),
      byA = [...ids].sort((a, b) => ar.get(b) - ar.get(a)),
      mean = id => (A[id] ? S[id] / A[id] : 0),
      byH = [...ids].sort((a, b) => mean(b) - mean(a));
    return (SS = {
      get: id => ({
        area: ar.get(id),
        rankA: byA.indexOf(id) + 1,
        mean: mean(id),
        rankH: byH.indexOf(id) + 1,
        max: MX[id],
        low300: L3[id] / (A[id] || 1),
        fa: FA[id],
        fb: FB[id],
        cells: A[id],
        seas: [...DS[id]]
          .sort((a, b) => b[1] - a[1])
          .filter(([, v]) => v / A[id] > 0.02)
          .map(([q, v]) => [cfg.seaNames[q], v / A[id]]),
        basins: [...BS[id]]
          .sort((a, b) => b[1] - a[1])
          .filter(([, v]) => v / A[id] > 0.04)
          .slice(0, 3)
          .map(([b, v]) => [D.basins[b - 1], v / A[id]]),
      }),
      n: ids.length,
    });
  }
  const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  // ---- numbers per state for the hex and circle views
  const FC = new Map(),
    fcOf = id => FC.get(id) || FC.set(id, I.facts(0, id)).get(id);
  function metrics() {
    const S = id => stateStats().get(id);
    return {
      area: {
        label: 'Area',
        get: id => S(id).area,
        fmt: v => fmt(v < 1000 ? Math.round(v) : Math.round(v / 100) * 100) + ' km²',
        log: true,
      },
      mean: { label: 'Average height', get: id => S(id).mean, fmt: v => fmt(Math.round(v)) + ' m' },
      low300: { label: 'Land below 300 m', get: id => S(id).low300 * 100, fmt: v => Math.round(v) + '%' },
      coast: { label: 'Coastline', get: id => fcOf(id)?.coast || 0, fmt: v => fmt(Math.round(v / 10) * 10) + ' km' },
      border: { label: 'Border all round', get: id => fcOf(id)?.total || 0, fmt: v => fmt(Math.round(v / 10) * 10) + ' km', log: true },
      nb: { label: 'Neighbouring states', get: id => fcOf(id)?.share.length || 0, fmt: v => String(Math.round(v)) },
      ...(CEN
        ? {
            pop: {
              label: 'People (2011)',
              get: id => CEN.s.get(id)?.pop || 0,
              fmt: v => (v >= 1e6 ? (v / 1e6).toFixed(1) + ' million' : fmt(Math.round(v / 1000) * 1000)),
              log: true,
            },
            density: {
              label: 'People per km² (2011)',
              get: id => (CEN.s.get(id)?.pop || 0) / (S(id).area || 1),
              fmt: v => fmt(Math.round(v)),
              log: true,
            },
            lit: {
              label: 'Can read and write (2011)',
              get: id => (CEN.s.get(id) ? RATE.lit(CEN.s.get(id)) : 0),
              fmt: v => Math.round(v) + '%',
            },
            sex: {
              label: 'Women per 1,000 men (2011)',
              get: id => (CEN.s.get(id) ? RATE.sex(CEN.s.get(id)) : 0),
              fmt: v => String(Math.round(v)),
            },
          }
        : {}),
      sea10: {
        label: 'Land a 10 m sea rise might cover',
        get: id => {
          const s = S(id);
          return ((s.fa + s.fb) / 2 / (s.cells || 1)) * 100;
        },
        fmt: v => v.toFixed(1) + '%',
      },
    };
  }
  // ---- land within 50 km of another country (measured to the land borders, not the coast)
  let NB50 = null;
  function near50() {
    if (NB50 || !F2) return NB50;
    const pts = F2.neighbours.flatMap(n => n.lines.flatMap(l => l.filter((_, i) => i % 3 === 0))),
      B = new Map(),
      cs = 0.5;
    for (const p of pts) {
      const k = Math.floor(p[0] / cs) + ',' + Math.floor(p[1] / cs);
      (B.get(k) || B.set(k, []).get(k)).push(p);
    }
    const near = i => {
      const p = llOf(i),
        cx = Math.floor(p[0] / cs),
        cy = Math.floor(p[1] / cs);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) for (const q of B.get(cx + a + ',' + (cy + b)) || []) if (hav(p, q) <= 50) return true;
      return false;
    };
    const hit = new Uint8Array(W * H),
      by = {};
    let a = 0;
    for (let i = 0; i < W * H; i++)
      if (india(i) && near(i)) {
        hit[i] = 1;
        const k = cellKm2(i);
        a += k;
        const n = D.names[D.ST[i] - 1];
        if (n) by[n] = (by[n] || 0) + k;
      }
    return (NB50 = { a, hit, by: Object.entries(by).sort((x, y) => y[1] - x[1]) });
  }
  // ---- a scrolling story: where India's rain goes
  function storySteps() {
    regroupAll();
    const all = factsRaw,
      byId = id => {
        const x = all.find(y => y.id === id);
        return x ? { d: x.d, go: x.go } : { d: '', go: () => {} };
      };
    const drop = (lo, la, name) => {
      const r = rainPath(lo, la);
      return {
        r,
        go: () => {
          if (!r) return;
          I.setMarks({
            paths: [{ rings: [r.pts], color: '#2f78a8', w: 3 }],
            pts: [r.pts[0], r.pts.at(-1)],
            text: [
              [lo, la, name, '#bf4a26'],
              [...r.pts.at(-1), r.sea, '#1d4e89'],
            ],
            legend: [['#2f78a8', 'The raindrop’s way']],
          });
          fitPts([...r.pts.filter((_, i) => i % 15 === 0), r.pts.at(-1)], 0.8);
        },
      };
    };
    const g1 = drop(78.94, 30.99, 'Gangotri'),
      g2 = drop(73.89, 17.95, 'Wai'),
      c2 = geo.cellAt(73.89, 17.95);
    return [
      {
        h: 'A raindrop’s journey',
        d: 'Most of India’s rain falls in the four monsoon months. Scroll down to follow it from the mountains to the sea; the map changes as you go.',
        go: () => {
          I.setMarks(null);
          I.home();
        },
      },
      { h: 'The great divide', ...byId('where-indias-rain-goes') },
      { h: 'One family of rivers', ...byId('the-biggest-river-family') },
      {
        h: 'From the Himalaya',
        d: g1.r
          ? `A drop that falls near Gangotri runs about ${km(g1.r.km)} km, through ${g1.r.states.join(', ')}, before it reaches the ${g1.r.sea}.`
          : '',
        go: g1.go,
      },
      {
        h: 'The surprise in the Western Ghats',
        d: g2.r
          ? /Bay/.test(g2.r.sea)
            ? `Wai, just below the Western Ghats near Mahabaleshwar, is only about ${fmt(Math.round(D.DIST[c2] / 10) * 10)} km from the Arabian Sea. Yet rain falling there runs about ${km(g2.r.km)} km east with the Krishna to the ${g2.r.sea}: the Deccan tilts towards the east.`
            : `Rain at Wai runs about ${km(g2.r.km)} km to the ${g2.r.sea}.`
          : '',
        go: g2.go,
      },
      { h: 'Where the rivers spread out', ...byId('the-great-flood-plains') },
      {
        h: 'Water on the move',
        d: 'Every dot is water on its way downstream. Turn this off any time under Map style → Fine-tune → Flowing rivers.',
        go: () => {
          I.setMarks(null);
          I.setLayer('flow', true);
          I.home();
        },
      },
    ];
  }
  let storyObs = null;
  function bindStory(steps) {
    storyObs?.disconnect();
    const secs = [...info.querySelectorAll('.step')];
    let on = -1,
      raf = 0;
    // the active step is the last one whose top has passed a line a third of the way down the panel
    const pick = () => {
      raf = 0;
      const top = info.getBoundingClientRect().top + info.clientHeight * 0.33;
      let k = 0;
      secs.forEach((sc, i) => {
        if (sc.getBoundingClientRect().top <= top) k = i;
      });
      if (info.scrollTop + info.clientHeight >= info.scrollHeight - 4) k = Math.max(k, secs.length - 1);
      if (k === on) return;
      on = k;
      secs.forEach(sc => sc.classList.toggle('on', +sc.dataset.k === k));
      steps[k].go();
      if ($('stBar')) {
        $('stBar').style.width = ((k + 1) / steps.length) * 100 + '%';
        $('stNum').textContent = `${k + 1} / ${steps.length}`;
        $('stPrev').disabled = k === 0;
        $('stNext').disabled = k === steps.length - 1;
      }
    };
    const onScroll = () => (raf ||= requestAnimationFrame(pick));
    info.addEventListener('scroll', onScroll, { passive: true });
    storyObs = { disconnect: () => info.removeEventListener('scroll', onScroll) };
    pick();
    const nav = info.querySelector('.stnav'),
      go = d => {
        const t = secs[Math.max(0, Math.min(secs.length - 1, on + d))];
        if (!t) return;
        info.scrollTo({ top: info.scrollTop + t.getBoundingClientRect().top - info.getBoundingClientRect().top - (nav?.offsetHeight || 0) - 4, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      };
    $('stPrev') && ($('stPrev').onclick = () => go(-1));
    $('stNext') && ($('stNext').onclick = () => go(1));
  }

  // ---- Census 2011: people, reading and writing, women per 1,000 men, and homes (data/census2011.json)
  let CEN = null;
  const loadCensus = () =>
    CEN
      ? Promise.resolve(CEN)
      : fetch('data/census2011.json')
          .then(r => r.json())
          .then(j => {
            const row = v => Object.fromEntries(j.fields.map((k, i) => [k, v[i]]));
            CEN = {
              src: j.source,
              d: new Map(Object.entries(j.districts).map(([k, v]) => [+k, row(v)])),
              s: new Map(Object.entries(j.states).map(([k, v]) => [+k, row(v)])),
              all: row(j.india),
            };
            return CEN;
          })
          .catch(() => null);
  const dKm2 = id => X.districts[id - 1]?.[4] || 0,
    dName = id => X.districts[id - 1]?.[0] || '',
    dState = id => D.names[(X.districts[id - 1]?.[1] || 1) - 1];
  const RATE = {
    lit: r => (r.literate / r.pop) * 100,
    gap: r => (r.litM / r.male - r.litF / r.female) * 100,
    sex: r => (r.female / r.male) * 1000,
    elec: r => r.elec,
    toilet: r => r.toilet,
    lpg: r => r.lpg,
    tap: r => r.tap,
    phone: r => r.phone,
  }; // home rates are already percentages of households
  const SEXC = ['#a33a22', '#d98a6a', '#efd9c8', '#cfdcea', '#2a64a8'],
    SEXT = [850, 900, 950, 1000];
  // a coloured district map in five steps; each step holds about a fifth of the districts (sex ratio: fixed steps around 1,000)
  async function choro(key, opt = {}) {
    await I.districts();
    const C = await loadCensus();
    if (!C) return;
    const fn = key === 'density' ? (r, id) => (dKm2(id) ? r.pop / dKm2(id) : NaN) : RATE[key];
    const vals = [...C.d]
        .filter(([id]) => !opt.state || X.districts[id - 1]?.[1] === opt.state)
        .map(([id, r]) => [id, fn(r, id)])
        .filter(([, v]) => Number.isFinite(v)),
      f1 = opt.fmt || (v => Math.round(v) + '%');
    let col, legend;
    if (key === 'sex') {
      const q = d3.scaleThreshold(SEXT, SEXC);
      col = q;
      legend = SEXC.map((c, i) => [c, i === 0 ? `under ${SEXT[0]}` : i === 4 ? `${SEXT[3]} or more` : `${SEXT[i - 1]}–${SEXT[i]}`, 'area']);
    } else {
      const R = rampFor(key),
        q = d3.scaleQuantile(
          vals.map(v => v[1]),
          R,
        ),
        th = q.quantiles();
      col = q;
      legend = R.map((c, i) => [
        c,
        i === 0 ? `under ${f1(th[0])}` : i === 4 ? `${f1(th[3])} or more` : `${f1(th[i - 1])}–${f1(th[i])}`,
        'area',
      ]);
    }
    I.setMarks({ choro: { lay: 1, vals: vals.map(([id, v]) => [id, col(v)]) }, legend: [['#0000', opt.title || '', 'area'], ...legend] });
    if (opt.state) fitF([I.feat[0].get(opt.state)]);
    else ALL();
    return { vals, col, f1 };
  }
  function spikes() {
    if (!CEN) return;
    const mx = d3.max([...CEN.d.values()], r => r.pop);
    I.setMarks({
      spikes: [...CEN.d]
        .filter(([id]) => X.districts[id - 1]?.[2])
        .map(([id, r]) => [X.districts[id - 1][2], X.districts[id - 1][3], 6 + (84 * r.pop) / mx]),
      legend: [['rgba(191,74,38,.6)', 'Spike height: people in each district, 2011']],
    });
    ALL();
  }
  // ---- economy facts (RBI Handbook 2025-26); each shades the map by its measure
  function econFacts() {
    const ec = app.econ;
    if (!ec?.ready()) return [];
    const y = ec.fy(ec.Y),
      nm = id => D.names[id - 1],
      sorted = k => [...ec.values(k)].sort((a, b) => b[1] - a[1]),
      shade = k => () => {
        I.setMarks(null);
        app.mapplus?.set(k);
        ALL();
      },
      pc = sorted('epc'),
      gr = sorted('egr'),
      sz = sorted('esdp'),
      fa = sorted('eagri'),
      ind = sorted('eind'),
      sv = sorted('esvc'),
      big = pc.filter(([id]) => !['Delhi', 'Chandigarh', 'Puducherry', 'Andaman & Nicobar', 'Goa', 'Sikkim'].includes(nm(id))),
      tot = sz.reduce((a, b) => a + b[1], 0),
      top3 = sz.slice(0, 3),
      svc50 = sv.filter(q => q[1] >= 50).length,
      iv = ec.india(ec.Y),
      i0 = ec.india(2012);
    return [
      { h: 'Economy' },
      {
        t: 'Richest and poorest, per person',
        v: `${(pc[0][1] / pc[pc.length - 1][1]).toFixed(1)}×`,
        d: `In ${y}, income per person was ${ec.rs(pc[0][1])} in ${nm(pc[0][0])} and ${ec.rs(pc[pc.length - 1][1])} in ${nm(pc[pc.length - 1][0])}. Among the big states, ${nm(big[0][0])} leads with ${ec.rs(big[0][1])}. Income here is Net State Domestic Product divided by people.`,
        go: shade('epc'),
      },
      {
        t: 'India’s income per person',
        v: ec.rs(iv),
        d: `National income per person in ${y}, up from ${ec.rs(i0)} in 2011-12 in rupees of each year. After inflation it grew about ${ec.indiaG5(ec.Y).toFixed(1)}% a year over the last five years.`,
        go: shade('epc'),
      },
      {
        t: 'Fastest growing, per person',
        v: `${gr[0][1].toFixed(1)}%`,
        d: `A year after inflation, ${ec.fy(ec.Y - 5)} to ${y}: ${gr
          .slice(0, 3)
          .map(([id, v]) => `${nm(id)} ${v.toFixed(1)}%`)
          .join(', ')}. Slowest: ${gr
          .slice(-2)
          .map(([id, v]) => `${nm(id)} ${v.toFixed(1)}%`)
          .join(', ')}. The five years include the 2020-21 slump.`,
        go: shade('egr'),
      },
      {
        t: 'The three biggest economies',
        v: `${Math.round((top3.reduce((a, b) => a + b[1], 0) / tot) * 100)}%`,
        d: `${top3.map(([id, v]) => `${nm(id)} ${ec.crore(v)}`).join(', ')}: together this share of all the states’ income in ${y}.`,
        go: shade('esdp'),
      },
      {
        t: 'Where farming matters most',
        v: `${Math.round(fa[0][1])}%`,
        d: `Farming, forests and fishing give ${nm(fa[0][0])} ${Math.round(fa[0][1])}% of its income, then ${fa
          .slice(1, 3)
          .map(([id, v]) => `${nm(id)} ${Math.round(v)}%`)
          .join(' and ')}. In ${nm(fa[fa.length - 1][0])} it is ${fa[fa.length - 1][1].toFixed(1)}%.`,
        go: shade('eagri'),
      },
      {
        t: 'Industry states',
        v: `${Math.round(ind[0][1])}%`,
        d: `Mining, factories, power and building make up ${Math.round(ind[0][1])}% of ${nm(ind[0][0])}’s income, then ${ind
          .slice(1, 3)
          .map(([id, v]) => `${nm(id)} ${Math.round(v)}%`)
          .join(' and ')}.`,
        go: shade('eind'),
      },
      {
        t: 'Where services earn half or more',
        v: `${svc50} of ${sv.length}`,
        d: `States and union territories where services earn half or more of the income, ${y}. Highest: ${nm(sv[0][0])} ${Math.round(sv[0][1])}%.`,
        go: shade('esvc'),
      },
    ];
  }
  function censusFacts() {
    if (!CEN) return [];
    const C = CEN,
      A = C.all,
      pc = (a, b) => (a / b) * 100,
      byS = [...C.s].filter(([k]) => k).sort((a, b) => b[1].pop - a[1].pop),
      top4 = byS.slice(0, 4);
    const ds = [...C.d]
      .filter(([id]) => dKm2(id) > 0)
      .map(([id, r]) => ({ id, r, den: r.pop / dKm2(id) }))
      .sort((a, b) => b.den - a.den);
    const sx = [...C.d].map(([id, r]) => ({ id, v: RATE.sex(r) })).sort((a, b) => a.v - b.v),
      gp = [...C.d].map(([id, r]) => ({ id, v: RATE.gap(r) })).sort((a, b) => b.v - a.v);
    const bil = (A.pop / 1e9).toFixed(2),
      nm = x => `${dName(x.id)} (${dState(x.id)})`;
    return [
      { h: 'People (Census 2011)' },
      {
        t: 'Where Indians live',
        v: `${Math.round(
          pc(
            top4.reduce((a, b) => a + b[1].pop, 0),
            A.pop,
          ),
        )}%`,
        d: `Of ${bil} billion people counted in 2011, ${top4.map(([k, r]) => `${D.names[k - 1]} ${Math.round(pc(r.pop, A.pop))}%`).join(', ')}. Each spike is one district. The next census counts people in February 2027.`,
        go: spikes,
      },
      {
        t: 'How crowded is India?',
        v: '382 /km²',
        d: 'People per square kilometre in 2011, by district. The most crowded are big-city districts in Delhi, Kolkata, Chennai and Mumbai, with tens of thousands of people per km²; the emptiest are in Ladakh and Arunachal Pradesh. District areas here come from simplified outlines, so the smallest city districts are approximate.',
        go: () =>
          choro('density', {
            title: 'People per km², 2011',
            fmt: v => fmt(v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100),
          }),
      },
      {
        t: 'Reading and writing',
        v: `${Math.round(RATE.lit(A))}%`,
        d: `In 2011, ${Math.round(RATE.lit(A))}% of all people could read and write: ${Math.round((A.litM / A.male) * 100)}% of men and boys, ${Math.round((A.litF / A.female) * 100)}% of women and girls. The official rate, which counts only people aged 7 and over, was 74%.`,
        go: () => choro('lit', { title: 'Can read and write, all ages, 2011' }),
      },
      {
        t: 'The literacy gap',
        v: `${Math.round(RATE.gap(A))} points`,
        d: `How many more men than women (in percentage points) could read and write in 2011. The widest gaps: ${gp
          .slice(0, 3)
          .map(x => `${nm(x)} ${Math.round(x.v)}`)
          .join(', ')}.`,
        go: () => choro('gap', { title: 'Men minus women who can read, points, 2011', fmt: v => Math.round(v) + ' pts' }),
      },
      {
        t: 'Women per 1,000 men',
        v: `${Math.round(RATE.sex(A))}`,
        d: `India counted ${Math.round(RATE.sex(A))} women for every 1,000 men in 2011. Lowest: ${sx
          .slice(0, 2)
          .map(x => `${nm(x)} ${Math.round(x.v)}`)
          .join(', ')}; highest: ${sx
          .slice(-2)
          .reverse()
          .map(x => `${nm(x)} ${Math.round(x.v)}`)
          .join(', ')}.`,
        go: () => choro('sex', { title: 'Women per 1,000 men, 2011' }),
      },
      {
        t: 'Homes with electric light (2011)',
        v: `about ${Math.round(A.elec)}%`,
        d: 'Households whose main light came from electricity in 2011; most others used kerosene. Far more homes are connected today: this is the 2011 starting point.',
        go: () => choro('elec', { title: 'Electric light at home, 2011' }),
      },
      {
        t: 'A toilet at home (2011)',
        v: `about ${Math.round(A.toilet)}%`,
        d: 'Households with a toilet inside the home or its compound in 2011. Toilet building has grown fast since, so this shows where the gap was largest.',
        go: () => choro('toilet', { title: 'Toilet at home, 2011' }),
      },
      {
        t: 'Cooking with gas (2011)',
        v: `about ${Math.round(A.lpg)}%`,
        d: 'Households that cooked with LPG or piped gas in 2011; most others used firewood, crop waste or dung cakes. Gas connections have grown a lot since.',
        go: () => choro('lpg', { title: 'Cooking with LPG or piped gas, 2011' }),
      },
      {
        t: 'Treated tap water (2011)',
        v: `about ${Math.round(A.tap)}%`,
        d: 'Households whose main drinking water was tap water from a treated source in 2011; others relied on hand pumps, wells, tube wells and other sources.',
        go: () => choro('tap', { title: 'Treated tap water, 2011' }),
      },
      {
        t: 'A phone at home (2011)',
        v: `about ${Math.round(A.phone)}%`,
        d: 'Households with a landline, a mobile phone or both in 2011, just before mobile phones reached almost every home.',
        go: () => choro('phone', { title: 'Any phone at home, 2011' }),
      },
    ];
  }
  // ---- Issues: each one with the ways it can be shown, and what still needs data
  const goFact = id => () =>
    regroupAll()
      .find(x => x.id === id)
      ?.go();
  const altGo = (view, key) => async () => {
    await loadCensus();
    I.setMarks(null);
    app.alt.setMetric(key);
    app.alt.show(view, true);
  };
  function issues() {
    return [
      [
        'Population and crowding',
        'Census 2011',
        [
          ['Spikes by district', goFact('where-indians-live')],
          ['Circles sized by people', altGo('circles', 'pop')],
          ['Crowding by district', goFact('how-crowded-is-india')],
        ],
      ],
      [
        'Reading and writing',
        'Census 2011',
        [
          ['By district', goFact('reading-and-writing')],
          ['Gap between men and women', goFact('the-literacy-gap')],
          ['Hex tiles by state', altGo('hex', 'lit')],
        ],
      ],
      [
        'Women per 1,000 men',
        'Census 2011',
        [
          ['By district', goFact('women-per-1-000-men')],
          ['Hex tiles by state', altGo('hex', 'sex')],
        ],
      ],
      [
        'Homes and services',
        'Census 2011',
        [
          ['Electric light', goFact('homes-with-electric-light-2011')],
          ['Toilet at home', goFact('a-toilet-at-home-2011')],
          ['Cooking gas', goFact('cooking-with-gas-2011')],
          ['Tap water', goFact('treated-tap-water-2011')],
          ['Phone', goFact('a-phone-at-home-2011')],
        ],
      ],
      [
        'Borders and disputed land',
        'Official outline, Natural Earth',
        [
          ['Claimed and held', goFact('land-india-claims-others-hold')],
          ['Within 50 km of a border', goFact('within-50-km-of-another-country')],
        ],
      ],
      [
        'Water between states and countries',
        'Rivers, basins',
        [
          ['Indus Waters Treaty', goFact('the-indus-waters-treaty')],
          ['Rivers states share', goFact('rivers-that-states-share')],
          ['Rivers from abroad', goFact('rivers-that-come-from-abroad')],
        ],
      ],
      [
        'Floods and the sea',
        'Heights (28 m steps)',
        [
          ['Flood plains', goFact('the-great-flood-plains')],
          ['Lowest land', goFact('land-in-the-lowest-height-step')],
          [
            'Sea-rise slider',
            () => {
              tab = 'tools';
              tool = 'sea';
              render().then(() => drawSea());
            },
          ],
        ],
      ],
    ];
  }
  const NEEDS = [
    ['Air pollution', 'PM2.5 by district (for example the Urban Emissions or CREA files)'],
    ['Groundwater', 'stage of extraction by district or block (CGWB)'],
    ['Heat', 'hot days by district (IMD)'],
    ['Earthquakes', 'seismic zones and past earthquakes (BIS zones, USGS or ISC lists)'],
    ['Cyclones', 'storm tracks for the north Indian Ocean (IBTrACS)'],
    ['Forests', 'forest cover by district and year (Forest Survey of India)'],
    ['Migration', 'where people moved between states (Census D-series)'],
  ];
  function issuesHTML() {
    return `<p class="note" style="margin-top:0">Each issue can be drawn in more than one way. Numbers and years are shown with every map.</p><div class="issues">${issues()
      .map(
        ([t, src, ways], i) =>
          `<section class="issue"><h3>${esc(t)}</h3><p class="src">${esc(src)}</p><div class="ways">${ways.map(([w], k) => `<button class="pill" data-is="${i}:${k}">${esc(w)}</button>`).join('')}</div></section>`,
      )
      .join('')}</div>
    <p class="lbl">Not on the map yet: needs a data file</p><ul class="needs">${NEEDS.map(([t, d]) => `<li><b>${esc(t)}</b>: ${esc(d)}</li>`).join('')}</ul><p class="note">Attach or link one of these (CSV or GeoJSON by state or district) and it can be added the same way.</p>`;
  }
  function bindIssues() {
    const L = issues();
    info.querySelectorAll('[data-is]').forEach(
      b =>
        (b.onclick = () => {
          const [i, k] = b.dataset.is.split(':').map(Number);
          info.querySelectorAll('[data-is]').forEach(x => x.classList.toggle('on', x === b));
          if (phone()) {
            panel.classList.add('dragging');
            panel.style.height = Math.min(170, innerHeight * 0.26) + 'px';
            panel.offsetHeight;
            panel.classList.remove('dragging');
          }
          if (app.alt.mode() !== 'map' && !/hex|circles/i.test(L[i][2][k][0])) app.alt.show('map');
          L[i][2][k][1]();
        }),
    );
  }

  // ---- rising water: the sea climbs to any height and floods the land that is connected to it (the map's spill levels)
  let riseLv = 0,
    riseRaf = 0;
  const riseCv = document.createElement('canvas');
  riseCv.width = W;
  riseCv.height = H;
  const RBOX = { lo0: D.lon0 - 0.5 / D.R, la1: D.lat1 + 0.5 / D.R, w: W / D.R, h: H / D.R };
  function drawRise(lv) {
    const g = riseCv.getContext('2d'),
      im = g.createImageData(W, H),
      px = im.data,
      shallow = d3.rgb('#a9cbe3'),
      deep = d3.rgb('#174a86');
    let a = 0,
      dry = new Set();
    for (let i = 0; i < W * H; i++) {
      if (!india(i)) continue;
      if (D.F[i] < lv) {
        const t = Math.min(1, (lv - Math.max(0, D.E[i])) / 2500),
          k = i * 4;
        px[k] = shallow.r + (deep.r - shallow.r) * t;
        px[k + 1] = shallow.g + (deep.g - shallow.g) * t;
        px[k + 2] = shallow.b + (deep.b - shallow.b) * t;
        px[k + 3] = 235;
        a += cellKm2(i);
      } else if (D.ST[i]) dry.add(D.ST[i]);
    }
    g.putImageData(im, 0, 0);
    I.setMarks({
      anim: false,
      raster: { img: riseCv, box: RBOX, alpha: 0.9 },
      legend: [
        ['#a9cbe3', 'Shallow', 'area'],
        ['#174a86', 'Deep', 'area'],
      ],
    });
    return { a, dry: [...dry] };
  }
  function riseOut() {
    const r = drawRise(riseLv),
      pc = (r.a / TOTAL) * 100,
      last = r.dry.length <= 4 ? r.dry.map(id => D.names[id - 1]).join(', ') : '';
    return `<label class="tlbl" for="riseR">The sea rises by <b>${fmt(riseLv)} m</b></label><input type="range" id="riseR" min="0" max="1000" step="1" value="${Math.round(Math.sqrt(riseLv / 7000) * 1000)}" aria-valuetext="${fmt(riseLv)} metres"><div class="row"><button class="pill dark" id="riseGo">${riseRaf ? 'Pause' : '▶ Play'}</button><button class="pill" id="riseReset">Back to 0</button></div>
      <p class="big2">${pc < 1 ? pc.toFixed(1) : Math.round(pc)}% under water</p><p class="note">${fmt(Math.round(r.a / 1000) * 1000)} km² of India.${last ? ` Still above water: ${esc(last)}.` : ''} Water only reaches land connected to the sea, so closed basins stay dry until it spills over. Heights come in 28 m steps.</p>`;
  }
  function bindRise() {
    const r = $('riseR'),
      go = $('riseGo'),
      redo = () => {
        $('toolOut').innerHTML = riseOut();
        bindRise();
      };
    if (r)
      r.oninput = () => {
        riseLv = Math.round((7000 * (r.value / 1000) ** 2) / 10) * 10;
        cancelAnimationFrame(riseRaf);
        riseRaf = 0;
        const v = r.value;
        redo();
        $('riseR').focus();
      };
    if (go)
      go.onclick = () => {
        if (riseRaf) {
          cancelAnimationFrame(riseRaf);
          riseRaf = 0;
          redo();
          return;
        }
        if (riseLv >= 7000) riseLv = 0;
        const t0 = performance.now() - Math.sqrt(riseLv / 7000) * 14000;
        const tick = t => {
          const p = Math.min(1, (t - t0) / 14000);
          riseLv = Math.round((7000 * p * p) / 10) * 10;
          if (p >= 1 || tool !== 'rise') {
            riseRaf = 0;
            if (tool === 'rise') redo();
            return;
          }
          riseRaf = requestAnimationFrame(tick);
          const o = $('toolOut');
          if (o) {
            o.innerHTML = riseOut();
            bindRise();
          }
        };
        riseRaf = requestAnimationFrame(tick);
        redo();
      };
    $('riseReset') &&
      ($('riseReset').onclick = () => {
        cancelAnimationFrame(riseRaf);
        riseRaf = 0;
        riseLv = 0;
        redo();
      });
  }
  // ---- height curve: how much of a region lies above each height (a hypsometric curve), for India or two states
  let curveSel = [0, 0];
  function hypso(id) {
    const cells = [];
    for (let i = 0; i < W * H; i++) if (india(i) && (!id || D.ST[i] === id)) cells.push([Math.max(0, D.E[i]), cellKm2(i)]);
    cells.sort((a, b) => b[0] - a[0]);
    const tot = d3.sum(cells, c => c[1]);
    let acc = 0;
    return cells.map(([e, k]) => {
      acc += k;
      return [(acc / tot) * 100, e];
    });
  }
  function curveHTML() {
    const opts = sel =>
      `<option value="0"${!sel ? ' selected' : ''}>All of India</option>${D.names
        .map((n, k) => [n, k + 1])
        .filter(([, id]) => I.feat[0].get(id))
        .sort()
        .map(([n, id]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(n)}</option>`)
        .join('')}`;
    const A = hypso(curveSel[0]),
      B = curveSel[1] ? hypso(curveSel[1]) : null,
      Wc = 300,
      Hc = 200,
      m = { l: 40, r: 8, t: 10, b: 30 },
      ymax = d3.max([...A, ...(B || [])], d => d[1]) || 100;
    const x = d3.scaleLinear([0, 100], [m.l, Wc - m.r]),
      y = d3.scaleLinear([0, ymax * 1.05], [Hc - m.b, m.t]).nice(),
      ln = d3.line(
        d => x(d[0]),
        d => y(d[1]),
      ),
      thin = a => a.filter((_, i) => i % Math.max(1, (a.length / 400) | 0) === 0 || i === a.length - 1);
    const nA = curveSel[0] ? D.names[curveSel[0] - 1] : 'All of India',
      nB = curveSel[1] ? D.names[curveSel[1] - 1] : '';
    return `<div class="cmpsel"><select id="curA" aria-label="First area">${opts(curveSel[0])}</select><select id="curB" aria-label="Second area"><option value="0">Compare with…</option>${opts(curveSel[1]).replace('<option value="0">All of India</option>', '').replace('<option value="0" selected>All of India</option>', '')}</select></div>
      <svg class="curve" viewBox="0 0 ${Wc} ${Hc}" role="img" aria-label="Height curve of ${esc(nA)}${nB ? ' and ' + esc(nB) : ''}">
        ${y
          .ticks(4)
          .map(
            v =>
              `<line x1="${m.l}" x2="${Wc - m.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${m.l - 5}" y="${y(v) + 3}" text-anchor="end">${fmt(v)}</text>`,
          )
          .join('')}
        ${[0, 25, 50, 75, 100].map(v => `<text x="${x(v)}" y="${Hc - m.b + 14}" text-anchor="middle">${v}%</text>`).join('')}<text x="${(m.l + Wc - m.r) / 2}" y="${Hc - 3}" text-anchor="middle" class="ax">share of the land higher than this</text>
        <text x="4" y="${m.t + 2}" class="ax" transform="rotate(-90 4 ${m.t + 2})" text-anchor="end">metres</text>
        <path d="${ln(thin(A))}" fill="none" stroke="#bf4a26" stroke-width="2"/>${B ? `<path d="${ln(thin(B))}" fill="none" stroke="#2a64a8" stroke-width="2"/>` : ''}
        <line id="cvX" class="xh" y1="${m.t}" y2="${Hc - m.b}" visibility="hidden"/><rect x="${m.l}" y="${m.t}" width="${Wc - m.l - m.r}" height="${Hc - m.t - m.b}" fill="transparent" id="cvHit"/></svg>
      <p class="note" id="cvRead">${esc(nA)}: half the land is above ${fmt(Math.round(d3.quantile(A.map(d => d[1]).reverse(), 0.5) / 10) * 10)} m${B ? `; ${esc(nB)}: above ${fmt(Math.round(d3.quantile(B.map(d => d[1]).reverse(), 0.5) / 10) * 10)} m` : ''}. Move along the curve to read it. Heights are 9 km averages.</p>`;
  }
  function bindCurve() {
    ['curA', 'curB'].forEach((k, n) => {
      const el = $(k);
      if (el)
        el.onchange = () => {
          curveSel[n] = +el.value;
          $('toolOut').innerHTML = curveHTML();
          bindCurve();
          drawCurveMap();
        };
    });
    const hit = $('cvHit');
    if (!hit) return;
    const A = hypso(curveSel[0]),
      B = curveSel[1] ? hypso(curveSel[1]) : null,
      svgEl = hit.ownerSVGElement,
      at = (arr, p) => arr[Math.min(arr.length - 1, d3.bisector(d => d[0]).left(arr, p))][1];
    hit.onpointermove = e => {
      const r = svgEl.getBoundingClientRect(),
        vx = ((e.clientX - r.left) / r.width) * 300,
        p = Math.max(0, Math.min(100, ((vx - 40) / (300 - 48)) * 100));
      const xl = $('cvX');
      xl.setAttribute('x1', vx);
      xl.setAttribute('x2', vx);
      xl.setAttribute('visibility', 'visible');
      $('cvRead').textContent =
        `${Math.round(p)}% of ${curveSel[0] ? D.names[curveSel[0] - 1] : 'India'} is higher than ${fmt(Math.round(at(A, p) / 10) * 10)} m${B ? `; of ${D.names[curveSel[1] - 1]}, higher than ${fmt(Math.round(at(B, p) / 10) * 10)} m` : ''}.`;
    };
    hit.onpointerleave = () => $('cvX').setAttribute('visibility', 'hidden');
  }
  function drawCurveMap() {
    const ids = curveSel.filter(Boolean);
    if (!ids.length) {
      I.setMarks(null);
      ALL();
      return;
    }
    I.setMarks({
      polys: ids.map(id => ({
        polys: stPoly(D.names[id - 1]),
        fill: id === curveSel[0] ? 'rgba(191,74,38,.2)' : 'rgba(42,100,168,.2)',
        stroke: id === curveSel[0] ? '#bf4a26' : '#2a64a8',
        w: 2,
      })),
    });
    fitF(ids.map(id => I.feat[0].get(id)));
  }

  // ---- the place card: what's at the point you tapped, and the state or district it is in
  let placeTab = 'overview',
    locD = null;
  const SEAS = cfg.seaNames;
  function locator(id) {
    const xs = [],
      zs = [];
    for (const r of D.border)
      for (const p of r) {
        xs.push(I.wx(p[0]));
        zs.push(I.wz(p[1]));
      }
    const x0 = Math.min(...xs),
      z0 = Math.min(...zs),
      w = Math.max(...xs) - x0,
      h = Math.max(...zs) - z0;
    const path = (rings, step = 1) =>
      rings
        .map(
          r =>
            'M' +
            r
              .filter((_, i) => i % step === 0 || i === r.length - 1)
              .map(([lo, la]) => `${(I.wx(lo) - x0).toFixed(2)},${(I.wz(la) - z0).toFixed(2)}`)
              .join('L') +
            'Z',
        )
        .join('');
    locD ||= path(D.border, 6);
    const f = I.feat[0].get(id),
      g = f?.geometry,
      rings = !g ? [] : g.type === 'Polygon' ? g.coordinates : g.coordinates.flat();
    return `<svg class="loc" viewBox="-.5 -.5 ${(w + 1).toFixed(1)} ${(h + 1).toFixed(1)}" aria-hidden="true"><path d="${locD}" fill="#ece5d6" stroke="#8a7d6c" stroke-width=".35"/><path d="${path(rings, 2)}" fill="#bf4a26" stroke="#bf4a26" stroke-width=".3"/></svg>`;
  }
  function hereHTML(pt) {
    const [lo, la] = pt,
      i = geo.cellAt(lo, la),
      inI = i >= 0 && india(i),
      sea = i >= 0 && geo.isO(i),
      s = sun(la, lo),
      e = Math.round(geo.sampleE(lo, la) / 10) * 10;
    const rows = [
      sea
        ? `<dt>Sea depth</dt><dd>about ${fmt(Math.round((D.DEPTH[i] || 0) / 10) * 10)} m</dd>`
        : `<dt>Height</dt><dd>about ${fmt(Math.max(0, e))} m <small>(9 km average)</small></dd>`,
    ];
    if (inI) {
      rows.push(`<dt>To the sea</dt><dd>${fmt(Math.max(1, Math.round(D.DIST[i])))} km</dd>`);
      const r = SEAS[D.DSEA[i]];
      if (r)
        rows.push(
          `<dt>Rain here goes to</dt><dd>${esc(r)}${D.BAS[i] ? ` <small>(${esc(D.basins[D.BAS[i] - 1])})</small>` : ''} <button class="link" id="hereRain">Show the way</button></dd>`,
        );
    }
    if (!Number.isNaN(s.rise)) rows.push(`<dt>Sun today</dt><dd>${hm(s.rise)} – ${hm(s.set)} <small>IST</small></dd>`);
    rows.push(`<dt>Distances</dt><dd><button class="link" id="hereRings">Draw rings from here</button></dd>`);
    return `<div class="here"><p class="sub">Where you tapped <small>${la.toFixed(2)}°N ${lo.toFixed(2)}°E</small></p><dl>${rows.join('')}</dl></div>`;
  }
  // People tab: 2011 Census figures with ranks (states among 36; districts in their state and in India)
  const PEOPLE = [['People', r => r.pop, v => (v >= 1e6 ? (v / 1e6).toFixed(v < 1e7 ? 2 : 1) + ' million' : fmt(Math.round(v / 1000) * 1000))], ['People per km²', (r, a) => r.pop / a, v => fmt(Math.round(v))],
    ['Can read and write (all ages)', r => (r.literate / r.pop) * 100, v => v.toFixed(0) + '%'], ['Women per 1,000 men', r => (r.female / r.male) * 1000, v => String(Math.round(v))],
    ['Homes with electric light', r => r.elec, v => v.toFixed(0) + '%'], ['Homes with a toilet', r => r.toilet, v => v.toFixed(0) + '%'], ['Cooking gas (LPG)', r => r.lpg, v => v.toFixed(0) + '%'], ['Tap water', r => r.tap, v => v.toFixed(0) + '%'], ['Any phone', r => r.phone, v => v.toFixed(0) + '%']];
  const rankCache = new Map();
  function ranksOf(lay, k) { const key = lay + ':' + k; if (rankCache.has(key)) return rankCache.get(key); const f = PEOPLE[k][1], rows = [...(lay ? CEN.d : CEN.s)].map(([id, r]) => [id, f(r, I.facts(lay, id)?.area || NaN)]).filter(q => Number.isFinite(q[1])).sort((a, b) => b[1] - a[1]); rankCache.set(key, rows); return rows; }
  function peopleHTML(sel, F) { if (!CEN) { loadCensus().then(() => { if (I.selected?.()?.id === sel.id) I.select(sel); }); return '<p class="note">Loading the 2011 Census…</p>'; }
    const r = (sel.lay ? CEN.d : CEN.s).get(sel.id); if (!r) return '<p class="note">No 2011 Census figures for this area.</p>';
    const stateId = sel.lay ? X.districts[sel.id - 1]?.[1] : 0, rows = PEOPLE.map(([n, f, fm], k) => { const v = f(r, F.area); if (!Number.isFinite(v)) return ''; const all = ranksOf(sel.lay, k), ri = all.findIndex(q => q[0] === sel.id) + 1;
      let ctx = ''; if (!sel.lay) ctx = `${ord(ri)} of ${all.length}`; else { const inSt = all.filter(q => X.districts[q[0] - 1]?.[1] === stateId), rs = inSt.findIndex(q => q[0] === sel.id) + 1; ctx = `${ord(rs)} of ${inSt.length} in ${esc(D.names[stateId - 1] || '')} · ${ord(ri)} of ${all.length} in India`; }
      return `<dt>${n}</dt><dd>${fm(v)} <small>(${ctx})</small></dd>`; }).join('');
    return `<dl class="pdl">${rows}</dl><p class="note">Census of India 2011${sel.lay ? ', on 2011 district boundaries' : ''}. Ranks: 1st = highest. Reading counts every age, babies included, so it runs below the official literacy rate (age 7 and over). Density uses the area measured on this map.</p>`; }
  // a district's cities (mapped cities whose point falls inside it)
  function citiesIn(id) {
    const f = I.feat[1]?.get(id);
    if (!f) return '';
    const T = (X.towns || []).filter(t => d3.geoContains(f, [t[1], t[2]])).sort((a, b) => b[3] - a[3]);
    if (!T.length) return '';
    const pp = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + ' m' : fmt(Math.round(v / 1000)) + 'k');
    return `<dl><dt>Cities in it</dt><dd>${T.slice(0, 4)
      .map(t => `${esc(t[0])} <small>${pp(t[3])}</small>`)
      .join(', ')}${T.length > 4 ? ` <small>and ${T.length - 4} more</small>` : ''}</dd></dl>`;
  }
  // the district and its surroundings shaded by people per km², each neighbour labelled with its figure
  async function densityAround(id, lay = 1) {
    await loadCensus();
    if (!lay) return densityState(id);
    const area = await app.compare.districtLand(),
      dens = new Map();
    X.districts.forEach((d, k) => {
      const r = d && CEN.d.get(k + 1),
        a = area.get(k + 1);
      if (r && a) dens.set(k + 1, r.pop / a.area);
    });
    const BIN = [200, 400, 800, 2000],
      RAMP = RAMPS.people,
      col = v => RAMP[BIN.filter(b => v >= b).length],
      me = X.districts[id - 1],
      F = I.facts(1, id),
      nbIds = (F?.share || [])
        .map(([n]) => {
          const c = X.districts.map((d, k) => (d && d[0] === n ? k + 1 : 0)).filter(Boolean);
          return c.sort((a, b) => Math.hypot(X.districts[a - 1][2] - me[2], X.districts[a - 1][3] - me[3]) - Math.hypot(X.districts[b - 1][2] - me[2], X.districts[b - 1][3] - me[3]))[0];
        })
        .filter(Boolean),
      lab = k => `${X.districts[k - 1][0]} ${fmt(Math.round(dens.get(k) || 0))}/km²`;
    I.setMarksKeep?.({
      title: `${me[0]} and its neighbours: people per km²`,
      choro: { lay: 1, vals: [...dens].map(([k, v]) => [k, col(v)]) },
      text: [id, ...nbIds].filter(k => dens.has(k)).map(k => [X.districts[k - 1][2], X.districts[k - 1][3], lab(k), k === id ? '#7a2a17' : '#25211c']),
      legend: RAMP.map((c, i) => [c, i === 0 ? 'under 200 per km²' : i === 4 ? '2,000 or more' : `${fmt(BIN[i - 1])}–${fmt(BIN[i])}`, 'area']),
    });
    const xs = [id, ...nbIds].map(k => X.districts[k - 1]);
    I.fitBounds(Math.min(...xs.map(d => d[2])) - 0.4, Math.min(...xs.map(d => d[3])) - 0.4, Math.max(...xs.map(d => d[2])) + 0.4, Math.max(...xs.map(d => d[3])) + 0.4, 0.12);
    I.announce?.(`${me[0]}: ${fmt(Math.round(dens.get(id) || 0))} people per km², with its neighbours shaded`);
  }
  // a state's districts shaded by people per km² (same colours as "Density around")
  async function densityState(id) {
    const area = await app.compare.districtLand(),
      BIN = [200, 400, 800, 2000],
      RAMP = RAMPS.people,
      vals = [];
    X.districts.forEach((d, k) => {
      const r = d && CEN.d.get(k + 1),
        a = area.get(k + 1);
      if (r && a && d[1] === id) vals.push([k + 1, RAMP[BIN.filter(b => r.pop / a.area >= b).length]]);
    });
    I.setMarksKeep?.({
      title: `${D.names[id - 1]}: districts by people per km²`,
      choro: { lay: 1, vals },
      legend: RAMP.map((c, i) => [c, i === 0 ? 'under 200 per km²' : i === 4 ? '2,000 or more' : `${fmt(BIN[i - 1])}–${fmt(BIN[i])}`, 'area']),
    });
    I.announce?.(`${D.names[id - 1]}: districts shaded by people per km²`);
  }
  // Summary: the three numbers people ask first, then one line per topic that opens its tab
  function summaryHTML(sel, F, s, nm, st, pt) {
    const r = v => fmt(Math.round(v / 100) * 100),
      r5 = v => fmt(Math.round(v / 5) * 5),
      ec = st && app.econ?.ready() ? app.econ.stat(nm) : null,
      cr = CEN ? (sel.lay ? CEN.d : CEN.s).get(sel.id) : null;
    if (!CEN) loadCensus().then(() => I.selected?.()?.id === sel.id && I.select(sel));
    const ppl = v => (v >= 1e7 ? (v / 1e6).toFixed(v < 1e8 ? 1 : 0) + ' m' : v >= 1e6 ? (v / 1e6).toFixed(2) + ' m' : fmt(Math.round(v / 1000)) + 'k'),
      rk = k => {
        const all = ranksOf(sel.lay, k),
          i = all.findIndex(q => q[0] === sel.id) + 1;
        return i ? [i, all.length] : null;
      },
      dens = cr ? cr.pop / F.area : NaN,
      kpi = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`,
      kpis = [
        kpi(cr ? ppl(cr.pop) : '…', 'people (2011)'),
        st ? kpi(ec ? app.econ.rs(ec.pc) : '–', 'income per person') : kpi(Number.isFinite(dens) ? fmt(Math.round(dens)) : '…', 'people per km²'),
        kpi(r(F.area), 'km² of land'),
      ].join('');
    const line = (tab, h, body) => `<button class="sumln" data-go="${tab}"><span>${h}</span><em>${body}</em><i aria-hidden="true">›</i></button>`,
      lines = [];
    if (cr) {
      const rp = rk(0),
        rd = rk(1),
        rl = rk(2);
      const rli = !st && rl ? (() => {
        const sid = X.districts[sel.id - 1]?.[1],
          inS = ranksOf(1, 2).filter(q => X.districts[q[0] - 1]?.[1] === sid);
        return [inS.findIndex(q => q[0] === sel.id) + 1, inS.length];
      })() : null;
      lines.push(line('people', 'People', st ? `${rp ? `${ord(rp[0])} most of ${rp[1]} · ` : ''}${fmt(Math.round(dens))} per km²${rl ? ` · ${ord(rl[0])} for reading` : ''}` : `${rl ? `${ord(rli[0])} of ${rli[1]} in its state for reading · ${ord(rl[0])} of ${rl[1]} in India` : 'Census 2011'}`));
    }
    if (ec) {
      const rp = app.econ.rank('epc', nm);
      lines.push(line('money', 'Money', `${ord(rp[0])} of ${rp[1]} per person · ${Math.round(ec.svc)}% from services${Number.isFinite(ec.gp5) ? ` · growing ${ec.gp5.toFixed(1)}% a year` : ''}`));
    }
    if (st) lines.push(line('land', 'Land & water', `${fmt(Math.round(s.mean))} m average height · ${ord(s.rankA)} largest · ${s.seas[0] ? `${Math.round(s.seas[0][1] * 100)}% drains to the ${esc(s.seas[0][0])}` : ''}`));
    const ab = st ? abroadKm(nm) : F.outside;
    lines.push(line('borders', 'Borders', `${F.share.length} ${F.share.length === 1 ? 'neighbour' : 'neighbours'}${F.coast > 1 ? ` · ${r5(F.coast)} km of coast` : ''}${ab > 1 ? ` · ${r5(ab)} km with other countries` : ''}`));
    return `<div class="kpis sumk">${kpis}</div><div class="sumls">${lines.join('')}</div>${st ? '' : citiesIn(sel.id)}${pt ? hereHTML(pt) : ''}
      <p class="cconc" id="cConc" hidden></p>${st && I.spot() === sel.id ? app.regions?.spotHTML(sel.id) || '' : ''}
      <div class="row acts2"><button class="pill dark" id="${st ? 'iCmp' : 'iDCmp'}">Compare</button><button class="pill" id="i3d">See in 3D</button></div>
      <p class="actl">${st ? `<button class="link" id="iSpot">${I.spot() === sel.id ? 'End spotlight' : 'Spotlight'}</button> · ` : ''}<button class="link" id="iDens">${st ? 'Districts by crowding' : 'Crowding around'}</button> · <button class="link" id="iLink">Copy link</button><button id="iGeo" hidden>Save GeoJSON</button></p>`;
  }
  function placeCard(sel, F) {
    const pt = sel.pt;
    if (!F)
      return `<p class="where">${pt && geo.isO(geo.cellAt(...pt)) ? 'Sea' : 'Outside India’s official outline'}</p><h3>This spot</h3>${pt ? hereHTML(pt) : ''}`;
    const nm = F.f.properties.n,
      r5 = v => fmt(Math.round(v / 5) * 5),
      st = !sel.lay,
      s = st ? stateStats().get(sel.id) : null,
      cap = st ? CAP[nm] : null,
      ctry = st ? F2?.stateCountries?.[nm] : null,
      r = v => fmt(Math.round(v / 100) * 100),
      pc = v => (v * 100).toFixed(v < 0.1 ? 1 : 0);
    const tabs = st
      ? [
          ['overview', 'Summary'],
          ['people', 'People'],
          ['money', 'Money'],
          ['land', 'Land & water'],
          ['borders', 'Borders'],
        ]
      : [
          ['overview', 'Summary'],
          ['people', 'People'],
          ['borders', 'Borders'],
        ];
    if (!tabs.some(t => t[0] === placeTab)) placeTab = 'overview';
    const sec = (k, html) => `<section data-pt="${k}"${placeTab === k ? '' : ' hidden'}>${html}</section>`;
    return `<div class="phead">${st ? locator(sel.id) : ''}<div><p class="where">${sel.lay ? `District of ${esc(D.names[F.st - 1] || '')} · 2011 census` : UTS.includes(nm) ? 'Union Territory' : 'State'}</p><h3>${esc(nm)}</h3>${cap ? `<p class="capl">Capital: ${esc(cap[0])}</p>` : ''}</div><button class="ib zoomto" id="iZoom" aria-label="Zoom to ${esc(nm)}" title="Zoom to ${esc(nm)}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>
      <div class="seg ptabs" role="group">${tabs.map(([k, n]) => `<button data-pt="${k}" aria-pressed="${placeTab === k}">${n}</button>`).join('')}</div>
      ${sec('overview', summaryHTML(sel, F, s, nm, st, pt))}
      ${sec('people', peopleHTML(sel, F))}
      ${st ? sec('money', app.econ ? app.econ.cardHTML(nm) : '') : ''}
      ${sec(
        'borders',
        `<dl>${F.coast > 1 ? `<dt>Coast</dt><dd>${r5(F.coast)} km</dd>` : ''}${(st ? abroadKm(nm) : F.outside) > 1 ? `<dt>With other countries</dt><dd>${r5(st ? abroadKm(nm) : F.outside)} km</dd>` : ''}${ctry?.length ? `<dt>Countries</dt><dd>${ctry.map(([c]) => esc(c)).join(', ')}</dd>` : ''}</dl>
        ${F.share.length ? `<p class="sub">Shares a border with</p><div class="shares">${F.share.map(([n, km]) => `<div><span>${esc(n)}</span><b>${r5(km)} km</b><s style="width:${Math.max(4, (km / F.share[0][1]) * 100)}%"></s></div>`).join('')}</div>` : ''}
        <p class="note">Measured on simplified borders (points every 300–500 m) along the curve of the Earth.</p>`,
      )}
      ${
        st
          ? sec(
              'land',
              `<dl><dt>Average height</dt><dd>${fmt(Math.round(s.mean))} m <small>(${ord(s.rankH)} of ${stateStats().n})</small></dd><dt>Highest ground</dt><dd>${fmt(Math.round(s.max / 10) * 10)} m <small>(9 km average)</small></dd><dt>Below 300 m</dt><dd>${pc(s.low300)}%</dd>
        <dt>If the sea rose 10 m</dt><dd>${s.fb < 50 ? 'almost none' : `${r(s.fa)}–${r(s.fb)} km² <small>(${pc(s.fa / s.cells)}–${pc(s.fb / s.cells)}%)</small>`}</dd></dl><p class="note">Heights come in 28 m steps, so sea-level answers are ranges.</p>
        <p class="sub">Where the rain goes</p><dl>${s.seas.map(([n, v]) => `<dt>Rain to ${esc(n)}</dt><dd>${Math.round(v * 100)}%</dd>`).join('')}${s.basins.length ? `<dt>River families</dt><dd>${s.basins.map(([b, v]) => `${esc(b)} ${Math.round(v * 100)}%`).join(', ')}</dd>` : ''}${F.coast > 1 ? `<dt>Coast</dt><dd>${r5(F.coast)} km</dd>` : ''}</dl><p class="note">Shares are of the state’s land, not of the amount of rain.</p>`,
            )
          : ''
      }`;
  }
  function bindPlace(sel, F) {
    const root = I.info;
    root.querySelectorAll('.sumln').forEach(
      b => (b.onclick = () => root.querySelector(`.ptabs button[data-pt="${b.dataset.go}"]`)?.click()),
    );
    root.querySelectorAll('.ptabs button').forEach(
      b =>
        (b.onclick = () => {
          placeTab = b.dataset.pt;
          root.querySelectorAll('.ptabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
          root.querySelectorAll('section[data-pt]').forEach(x => (x.hidden = x.dataset.pt !== placeTab));
        }),
    );
    $('hereRain') &&
      ($('hereRain').onclick = () => {
        const r = rainPath(...sel.pt);
        if (!r) return;
        I.setMarksKeep({
          paths: [{ rings: [r.pts], color: '#2f78a8', w: 3 }],
          pts: [r.pts[0], r.pts.at(-1)],
          text: [[...r.pts.at(-1), `${r.sea}, ${km(r.km)} km`, '#1d4e89']],
          legend: [['#2f78a8', 'Where rain from this spot flows']],
        });
      });
    $('hereRings') &&
      ($('hereRings').onclick = () => {
        const [lo, la] = sel.pt,
          KM = [100, 250, 500, 1000],
          col = ['#bf4a26', '#b07408', '#2e7d4f', '#2a64a8'];
        I.setMarksKeep({
          circles: KM.map((k, i) => ({ lo, la, km: k, fill: 'none', stroke: col[i] })),
          pts: [[lo, la]],
          text: KM.map((k, i) => [lo, la + k / 111.32, `${k} km`, col[i]]),
          legend: KM.map((k, i) => [col[i], `${k} km`, 'dash']),
        });
        I.fitBounds(lo - 10.5, la - 9.5, lo + 10.5, la + 9.5, 0.02);
      });
    if (!F) return;
    $('iSpot') && ($('iSpot').onclick = () => app.regions.spotlight(sel.id));
    $('iDens') && ($('iDens').onclick = () => densityAround(sel.id, sel.lay));
    $('i3d') && ($('i3d').onclick = () => app.alt.show('relief', true, sel.lay ? -sel.id : sel.id));
    if ($('cConc') && app.city) {
      const fill = () => {
        const el = $('cConc');
        if (!el) return;
        const it = app.compare.parts().item(sel.lay ? 'd:' + sel.id : sel.id),
          c = it ? app.city.concentration(it) : NaN;
        if (!Number.isFinite(c)) return;
        el.innerHTML = `<b>${Math.round(c)}%</b> of the people live on the most crowded tenth of the land <small>(10% if spread evenly; estimated from districts, towns and built-up land)</small>`;
        el.hidden = false;
      };
      if (app.city.ready()) fill();
      else (window.requestIdleCallback || setTimeout)(() => app.city.build().then(fill), { timeout: 4000 });
    }
    $('iDCmp') && ($('iDCmp').onclick = () => compareWith('d:' + sel.id));
    if (I.spot() === sel.id) app.regions?.bindSpot(sel.id);
    $('iZoom') && ($('iZoom').onclick = () => I.zoomFeat(F.f));
    $('iCmp') && ($('iCmp').onclick = () => compareWith(sel.id));
    $('iLink') && ($('iLink').onclick = () => app.share?.copy(sel.lay ? { dist: sel.id } : { state: sel.id }, $('iLink')));
    $('iGeo') &&
      ($('iGeo').onclick = () =>
        I.save(JSON.stringify(F.f), F.f.properties.n.replace(/[^\w]+/g, '-') + '.geojson', 'application/geo+json'));
  }

  // compare two states: numbers side by side, both drawn on the map
  let cmp = [0, 0, 0, 0];
  function compareHTML() {
    return app.compare.html(cmp);
  }
  function drawCompare() {
    app.compare.draw(cmp);
  }
  function compareWith(id, more) {
    if (more) cmp = [...more, 0, 0, 0, 0].slice(0, 4);
    else app.compare.add(cmp, id);
    tab = 'compare';
    tool = 'compare';
    isOpen = true;
    I.deselect?.();
    drawCompare();
    render();
  }

  // ---- a quiz from all the facts: pick the right number
  const parseV = v => {
    const m = String(v).match(/^(~?)\s*([\d,]+(?:\.\d+)?)(\s*)(.*)$/);
    if (!m || /[·+–]/.test(v)) return null;
    const n = +m[2].replace(/,/g, '');
    return n > 0 ? { n, t: m[1], dec: (m[2].split('.')[1] || '').length, comma: m[2].includes(','), sp: m[3], u: m[4] } : null;
  };
  const fmtV = (n, P) => P.t + (P.dec ? n.toFixed(P.dec) : P.comma || n >= 10000 ? fmt(n) : String(Math.round(n))) + P.sp + P.u;
  const round2 = n => {
    if (n < 10) return Math.round(n);
    const p = 10 ** (Math.floor(Math.log10(n)) - 1);
    return Math.round(n / p) * p;
  };
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  function makeQuiz(topic) {
    const all = regroupAll(),
      pool = [];
    let g = '';
    for (const x of all) {
      if (x.h) {
        g = x.h;
        continue;
      }
      if (topic !== 'All' && g !== topic) continue;
      const P = parseV(x.v);
      if (P) pool.push({ x, P });
    }
    return shuffle(pool)
      .slice(0, 8)
      .map(({ x, P }) => {
        const right = x.v,
          opts = new Set([right]);
        const same = shuffle(
          regroupAll()
            .filter(y => !y.h && y !== x)
            .map(y => ({ y, Q: parseV(y.v) }))
            .filter(o => o.Q && o.Q.u === P.u && Math.abs(o.Q.n / P.n - 1) > 0.2),
        );
        for (const o of same) {
          if (opts.size >= 4) break;
          opts.add(fmtV(o.Q.n, P));
        }
        for (const f of shuffle([0.45, 0.65, 1.5, 2.2, 0.3, 3])) {
          if (opts.size >= 4) break;
          const n = P.dec ? +(P.n * f).toFixed(P.dec) : round2(P.n * f);
          if (n > 0) opts.add(fmtV(n, P));
        }
        return { text: x.t, right, opts: shuffle([...opts]), fact: x };
      });
  }
  let allCache = null;
  const regroupAll = () => allCache || (allCache = factList());

  let M2 = null;
  function more() {
    if (M2) return M2;
    const f = compute(),
      ctr = d3.geoCentroid(topo.features('outline')[0]);
    const low = areaOf(i => D.E[i] < 300),
      high = areaOf(i => D.E[i] >= 3000),
      c100 = areaOf(i => D.DIST[i] <= 100);
    let fi = -1,
      fd = -1;
    for (let i = 0; i < W * H; i++)
      if (india(i) && D.DIST[i] > fd) {
        fd = D.DIST[i];
        fi = i;
      }
    const fp = llOf(fi);
    let best = { d: 1e9 };
    for (let i = 0; i < W * H; i++)
      if (geo.isO(i) && D.DEPTH?.[i] > 0) {
        const q = llOf(i),
          d = hav(fp, q);
        if (d < best.d) best = { d, q };
      }
    if (!best.q)
      for (let i = 0; i < W * H; i++)
        if (geo.isO(i)) {
          const q = llOf(i),
            d = hav(fp, q);
          if (d < best.d) best = { d, q };
        }
    const st = {};
    for (let i = 0; i < W * H; i++)
      if (india(i) && D.ST[i]) {
        const n = D.names[D.ST[i] - 1],
          o = st[n] || (st[n] = { a: 0, s: 0 }),
          k = cellKm2(i);
        o.a += k;
        o.s += Math.max(0, D.E[i]) * k;
      }
    const means = Object.entries(st)
      .filter(([, o]) => o.a > 3000)
      .map(([n, o]) => [n, Math.round(o.s / o.a)])
      .sort((a, b) => a[1] - b[1]);
    const BAY = cfg.seaNames.indexOf('Bay of Bengal'),
      ARAB = cfg.seaNames.indexOf('Arabian Sea'),
      bay = areaOf(i => D.DSEA[i] === BAY),
      arab = areaOf(i => D.DSEA[i] === ARAB);
    const bas = new Map();
    for (let i = 0; i < W * H; i++) if (india(i) && D.BAS[i]) bas.set(D.BAS[i], (bas.get(D.BAS[i]) || 0) + cellKm2(i));
    const bs = [...bas].filter(([k]) => !/small|coastal|other/i.test(D.basins[k - 1] || '')).sort((a, b) => b[1] - a[1]),
      GBM = bs[0][0];
    const lowA = areaOf(i => D.F[i] < 1),
      lb = {};
    for (let i = 0; i < W * H; i++)
      if (india(i) && D.F[i] < 1 && D.ST[i]) {
        const n = D.names[D.ST[i] - 1];
        lb[n] = (lb[n] || 0) + cellKm2(i);
      }
    const lowC = cfg.quizCities
      .filter(c => c[3] < 20)
      .sort((a, b) => a[3] - b[3])
      .slice(0, 3);
    return (M2 = {
      ctr,
      low,
      high,
      c100,
      far: { d: hav(fp, best.q), p: fp, q: best.q },
      hiS: means.slice(-3).reverse(),
      loS: means.slice(0, 3),
      bay,
      arab,
      BAY,
      ARAB,
      GBM,
      gbm: bs[0][1],
      basins: bs.map(([k, v]) => [D.basins[k - 1], v]),
      lowA,
      lowBy: Object.entries(lb)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([n]) => n),
      lowC,
      sunE: sun(f.ext.E[1], f.ext.E[0]),
      sunW: sun(f.ext.W[1], f.ext.W[0]),
    });
  }

  // ---- tools: each answers one question and draws its answer on the map
  let tool = null,
    seaLv = 10,
    sizeId = 0,
    out = '';
  // [key, name, hint, group]; keys in OPEN open their own page or view instead of drawing on the map
  const TOOLS = [
    ['trip', 'Distance and climb', 'Tap two places on the map', 'Measure'],
    ['curve', 'Height curve', 'India or two states', 'Measure'],
    ['rise', 'Sea level', 'Raise it, or press play', 'What if'],
    ['3d', 'See in 3D', 'The selected state, or India', 'See it differently'],
    ['truesize', 'True size', 'Drag a state over the world', 'See it differently'],
    ['matrix', 'India matrix', 'Many small maps: homes, people, economy', 'See it differently'],
    ['uts', 'Islands and UTs', 'Every Union Territory and island, side by side', 'See it differently'],
    ['hex', 'Hex tiles', 'Every state the same size', 'See it differently'],
    ['circles', 'Circles', 'Sized by people or other numbers', 'See it differently'],
    ['sketch', 'Sketch', 'Hand-drawn, no two neighbours alike', 'See it differently'],
    ['ridge', 'Ridgelines', 'Height as lines across India', 'See it differently'],
    ['prisms', '3D blocks', 'States raised by a number', 'See it differently'],
    ['poster', 'Make a poster', 'PDF, SVG or PNG to print', 'Make'],
    ['saveview', 'Save this view', 'A picture with title and key', 'Make'],
  ];
  const OPEN = {
    '3d': () => {
      const s = I.selected?.();
      app.alt.show('relief', true, s?.id ? (s.lay ? -s.id : s.id) : 0);
    },
    truesize: () => app.truesize?.open(),
    matrix: () => app.matrix?.open('homes'),
    uts: () => app.uts?.open('ut'),
    hex: () => app.alt.show('hex'),
    circles: () => app.alt.show('circles'),
    sketch: () => app.alt.show('sketch'),
    ridge: () => app.alt.show('ridge'),
    prisms: () => app.alt.show('prisms'),
    poster: () => $('iPoster').click(),
    saveview: () => app.mapplus?.saveView(),
  };
  // the answer of the active tool sits right under its group; with none active, a hint at the end
  const ICON = {
    trip: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 17h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7',
    curve: 'M3 20h18M4 17c4 0 4-10 8-10s3 6 8 7',
    rise: 'M3 14c2 0 2-1.5 4.500-1.500S10 14 12 14s2.500-1.500 4.500-1.500S19 14 21 14M3 19c2 0 2-1.500 4.500-1.500S10 19 12 19s2.500-1.500 4.500-1.500S19 19 21 19M12 10V3m0 0L9 6m3-3 3 3',
    '3d': 'M2.500 19 9 7l4 7 2.500-4L21.500 19ZM9 7l-1.500 6',
    truesize: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    matrix: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    uts: 'M7 11c2-1 4 0 4 2s-1 4-3 4-4-1-4-3 1-2 3-3ZM16 5c2 0 3 1 3 2s-1 3-2.500 3S14 9 14 7.500 15 5 16 5ZM18 16l1 1',
    hex: 'M12 3l7 4v8l-7 4-7-4V7zM12 11v8M12 11l7-4M12 11 5 7',
    circles: 'M9 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM17.500 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    sketch: 'M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3',
    ridge: 'M3 9c4 0 4-4 7-4s3 4 11 4M3 14c5 0 5-4 9-4s4 4 9 4M3 19c4 0 6-3 9-3s5 3 9 3',
    prisms: 'M5 20V12h4v8zM10 20V6h4v14zM15 20v-10h4v10z',
    poster: 'M6 3h12v18H6zM9 15l2.500-4 2 2.500L15 11l1 4M9 18h6',
    saveview: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  };
  const icon = k => (ICON[k] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k].replace(/\.500/g, '.5')}"/></svg>` : '');
  const toolsHTML = () => {
    const gs = [...new Set(TOOLS.map(t => t[3]))],
      at = TOOLS.find(t => t[0] === tool)?.[3] || gs[gs.length - 1],
      out = `<div id="toolOut" aria-live="polite">${toolOut()}</div>`;
    return gs
      .map(
        g =>
          `<p class="poph tgh">${esc(g)}</p><div class="tools2">${TOOLS.filter(t => t[3] === g)
            .map(([k, n, h]) => `<button class="tool" data-k="${k}"${OPEN[k] ? '' : ` aria-pressed="${tool === k}"`}>${icon(k)}<b>${n}</b><small>${h}</small></button>`)
            .join('')}</div>${g === at ? out : ''}`,
      )
      .join('');
  };
  function toolOut() {
    if (tool === 'sea') {
      const lv = seaLv,
        a = areaOf(i => D.F[i] < lv),
        hi = areaOf(i => D.F[i] < lv + STEP),
        cities = cfg.quizCities.filter(c => c[3] < lv).sort((x, y) => x[3] - y[3]),
        r = v => fmt(Math.round(v / 1000) * 1000);
      return `<label class="tlbl" for="seaR">The sea rises by <b>${lv} m</b></label><input type="range" id="seaR" min="1" max="120" value="${lv}"><p class="big2">${r(a)}–${r(hi)} km²</p><p class="note">of India could be under water (${((a / TOTAL) * 100).toFixed(1)}–${((hi / TOTAL) * 100).toFixed(1)}%): dark blue for sure, light blue possibly, because heights on this map come in ${STEP} m steps.${cities.length ? ` Cities lower than ${lv} m (published heights): ${cities.map(c => `${c[0]} ${c[3]} m`).join(', ')}.` : ''} Sea walls, tides and storms are not included.</p>`;
    }
    if (tool === 'compare') return compareHTML();
    if (tool === 'rise') return riseOut();
    if (tool === 'curve') return curveHTML();
    if (tool === 'size')
      return `<select id="sizeSel" aria-label="State"><option value="0">Choose a state…</option>${D.names
        .map((n, k) => [n, k + 1])
        .filter(([, id]) => I.feat[0].get(id))
        .sort()
        .map(([n, id]) => `<option value="${id}"${id === sizeId ? ' selected' : ''}>${esc(n)}</option>`)
        .join('')}</select>${out}`;
    return (
      out ||
      (tool
        ? `<p class="note">${TOOLS.find(t => t[0] === tool)[2]}.</p>`
        : '<p class="note">Pick a tool. The answer is drawn on the map.</p>')
    );
  }
  function bindTools() {
    info.querySelectorAll('.tool').forEach(b => (b.onclick = () => (OPEN[b.dataset.k] ? OPEN[b.dataset.k]() : setTool(b.dataset.k))));
    const sr = $('seaR');
    if (sr)
      sr.oninput = () => {
        seaLv = +sr.value;
        drawSea();
        $('toolOut').innerHTML = toolOut();
        bindTools();
        $('seaR').focus();
      };
    const ss = $('sizeSel');
    if (ss)
      ss.onchange = () => {
        sizeId = +ss.value;
        if (sizeId) sizeOf(sizeId);
      };
    if (tool === 'rise') bindRise();
    if (tool === 'curve') bindCurve();
    if (tool === 'compare')
      app.compare.bind(cmp, () => {
        drawCompare();
        $('toolOut').innerHTML = toolOut();
        bindTools();
      });
  }
  function stopTool() {
    cancelAnimationFrame(riseRaf);
    riseRaf = 0;
    if (!tool) return;
    tool = null;
    out = '';
    I.setMeasure(false);
    I.setCursor('');
  }
  function setTool(k) {
    const was = tool;
    stopTool();
    I.setMarks(null);
    if (was !== k) {
      tool = k;
      if (k === 'trip' || k === 'sun') I.setMeasure(true);
      else if (!['sea', 'size', 'compare', 'rise', 'curve'].includes(k)) I.setCursor('crosshair');
      if (k === 'rise') ALL();
      if (k === 'curve') drawCurveMap();
      if (k === 'sea') {
        drawSea();
        ALL();
      }
      if (k === 'compare') drawCompare();
    }
    render();
  }
  function drawSea() {
    I.setMarks({
      anim: false,
      polys: [
        { polys: polysOf(i => india(i) && D.F[i] < seaLv + STEP), fill: 'rgba(47,120,168,.28)' },
        { polys: polysOf(i => india(i) && D.F[i] < seaLv), fill: 'rgba(29,78,137,.6)', stroke: '#1d4e89', w: 0.7 },
      ],
      legend: [
        ['rgba(29,78,137,.75)', 'Floods for sure', 'area'],
        ['rgba(47,120,168,.45)', 'Might flood', 'area'],
      ],
      pts: cfg.quizCities.filter(c => c[3] < seaLv).map(c => [c[1], c[2]]),
      text: cfg.quizCities.filter(c => c[3] < seaLv).map(c => [c[1], c[2], c[0], '#c2185b']),
    });
  }
  function onMeasure(m) {
    const a = m.a,
      b = m.b;
    if (tool === 'trip') {
      const n = 160,
        ip = d3.geoInterpolate(a, b),
        hs = Array.from({ length: n + 1 }, (_, i) => Math.max(0, geo.sampleE(...ip(i / n)) || 0));
      let up = 0,
        dn = 0;
      for (let i = 1; i < hs.length; i++) {
        const d = hs[i] - hs[i - 1];
        if (d > 0) up += d;
        else dn -= d;
      }
      const d = hav(a, b),
        mx = Math.max(...hs, 1),
        r10 = v => fmt(Math.round(v / 10) * 10);
      const pts = hs.map((h, i) => `${((i / n) * 300).toFixed(1)},${(66 - (h / mx) * 58).toFixed(1)}`).join(' ');
      out = `<p class="big2">${km(d)} km</p><p class="note">in a straight line over the Earth. Roads are usually about a third longer (≈${km(d * 1.3)} km), roughly ${Math.max(1, Math.round((d * 1.3) / 50))} h at an average 50 km/h. Along the straight line the ground climbs about ${r10(up)} m and drops ${r10(dn)} m; the highest point is about ${r10(mx)} m (9 km averages, so peaks are lower than real).</p>
        <svg class="prof" viewBox="0 0 300 70" role="img" aria-label="Height along the line"><polygon points="0,70 ${pts} 300,70" fill="#eadcc4"/><polyline points="${pts}" fill="none" stroke="#7a5634" stroke-width="1.5"/><text x="2" y="9">${r10(mx)} m</text></svg>`;
      render();
    }
    if (tool === 'sun') {
      const A = sun(a[1], a[0]),
        B = sun(b[1], b[0]),
        dl = A.set - A.rise - (B.set - B.rise),
        dr = Math.round(A.rise - B.rise);
      out = `<table class="suntab"><tr><th></th><th>First place</th><th>Second place</th></tr><tr><th>Sunrise</th><td>${hm(A.rise)}</td><td>${hm(B.rise)}</td></tr><tr><th>Sunset</th><td>${hm(A.set)}</td><td>${hm(B.set)}</td></tr><tr><th>Daylight</th><td>${hm(A.set - A.rise)} h</td><td>${hm(B.set - B.rise)} h</td></tr></table>
        <p class="note">Today, India Standard Time. ${dr === 0 ? 'The sun rises at the same minute at both places' : `The sun rises ${Math.abs(dr)} minutes ${dr < 0 ? 'earlier' : 'later'} at the first place`}${Math.abs(dl) >= 2 ? `, which gets ${Math.abs(Math.round(dl))} minutes ${dl > 0 ? 'more' : 'less'} daylight` : ''}. The lines show where the sun is rising at those two moments.</p>`;
      I.setMarks({
        paths: [
          { rings: [sunriseLine(A.rise)], color: '#d9822b' },
          { rings: [sunriseLine(B.rise)], color: '#bf4a26', dash: [8, 5] },
        ],
        text: [
          [...a, `sunrise ${hm(A.rise)}`, '#b46a1e'],
          [...b, `sunrise ${hm(B.rise)}`, '#bf4a26'],
        ],
      });
      render();
    }
  }
  function mapClick(p) {
    if (tool === 'compare') {
      if (!app.compare.mapPick(cmp, p)) return true;
      drawCompare();
      render();
      return true;
    }
    if (tool === 'rain') {
      const r = rainPath(p.lo, p.la);
      if (!r) {
        out = '<p class="note">Tap on land inside India.</p>';
        render();
        return true;
      }
      const end = r.pts.at(-1);
      I.setMarks({
        paths: [{ rings: [r.pts], color: '#2f78a8', w: 3 }],
        pts: [r.pts[0], end],
        text: [[...end, r.inland ? 'leaves the map here' : r.sea, '#1d4e89']],
      });
      out = `<p class="big2">${esc(r.inland ? r.sea : r.sea)}</p><p class="note">Rain falling here runs about ${km(r.km)} km${r.basin ? ` through the ${esc(r.basin)} family` : ''}${r.inland ? '' : ' before it reaches the sea'}, passing through ${esc(r.states.join(' → ') || 'no state')}. The route follows the map’s 9 km flow directions; real rivers wind more, so the true length is longer.</p>`;
      render();
      return true;
    }
    if (tool === 'coast') {
      const b = nearestCoast([p.lo, p.la]);
      I.setMarks({ gap: [[p.lo, p.la], b.q], pts: [[p.lo, p.la]], text: [[...b.q, `${km(b.d)} km`]] });
      out = `<p class="big2">${km(b.d)} km</p><p class="note">to the nearest point of India’s own coastline, in a straight line.</p>`;
      render();
      return true;
    }
    return false;
  }
  function sizeOf(id) {
    const ft = I.feat[0].get(id);
    if (!ft) return;
    let a = d3.geoArea(ft) * RE * RE;
    if (a > 2 * Math.PI * RE * RE) a = 4 * Math.PI * RE * RE - a;
    const n = ft.properties.n;
    const best = PLACES.reduce((m, q) => (Math.abs(Math.log(q[1] / a)) < Math.abs(Math.log(m[1] / a)) ? q : m)),
      r = a / best[1],
      ker = a / 38863,
      rad = Math.sqrt(best[1] / Math.PI);
    const c = d3.geoCentroid(ft);
    I.setMarks({ fill: [[0, id]], circles: [{ lo: c[0], la: c[1], km: rad }], text: [[c[0], c[1] + rad / 111, `${best[0]} (same area)`]] });
    fitF([ft]);
    app.alt?.morphCompare?.(id, best[1], best[0]);
    out = `<p class="big2">${fmt(Math.round(a / 100) * 100)} km²</p><p class="note">${esc(n)} is ${r > 0.92 && r < 1.08 ? 'about the size of' : r > 1 ? `about ${r.toFixed(1)}× the size of` : `about ${Math.round(r * 100)}% of the size of`} ${best[0]} (about ${fmt(best[1])} km²), ${n === 'Kerala' ? '' : ker >= 1 ? `${ker.toFixed(1)}× Kerala, ` : `${Math.round(ker * 100)}% of Kerala, `}and ${((a / TOTAL) * 100).toFixed(1)}% of India. The dashed circle has ${best[0]}’s area. Measured on this map’s simplified border.</p>`;
    render();
  }

  async function districtFacts() {
    const dt = await I.districts();
    const U = dt.users('districts'),
      G = dt.objects.districts.geometries.filter(g => !/not available/i.test(g.properties.n)),
      nb = new Map();
    for (const gs of U.values())
      if (gs.length >= 2) {
        const [a, b] = gs;
        if (a === b) continue;
        (nb.get(a) || nb.set(a, new Set()).get(a)).add(b);
        (nb.get(b) || nb.set(b, new Set()).get(b)).add(a);
      }
    const ar = G.map(g => {
      const f = I.feat[1].get(g.properties.id);
      let a = d3.geoArea(f) * RE * RE;
      if (a > 2 * Math.PI * RE * RE) a = 4 * Math.PI * RE * RE - a;
      return { g, f, a, nb: nb.get(g)?.size || 0 };
    });
    const big = ar.reduce((m, x) => (x.a > m.a ? x : m)),
      small = ar.filter(x => x.a > 5).reduce((m, x) => (x.a < m.a ? x : m)),
      most = ar.reduce((m, x) => (x.nb > m.nb ? x : m)),
      sn = x => D.names[x.g.properties.st - 1] || '';
    return [
      {
        t: 'Largest district',
        v: `${fmt(Math.round(big.a / 100) * 100)} km²`,
        d: `${big.g.properties.n} (${sn(big)}), on the 2011 census map.`,
        go: () => {
          I.setMarks({ fill: [[1, big.g.properties.id]] });
          fitF([big.f]);
        },
      },
      {
        t: 'Smallest district',
        v: `${fmt(Math.round(small.a))} km²`,
        d: `${small.g.properties.n} (${sn(small)}).`,
        go: () => {
          I.setMarks({ fill: [[1, small.g.properties.id]] });
          fitF([small.f]);
        },
      },
      {
        t: 'District with most neighbours',
        v: `${most.nb}`,
        d: `${most.g.properties.n} (${sn(most)}) touches ${most.nb} other districts.`,
        go: () => {
          I.setMarks({ fill: [[1, most.g.properties.id]] });
          fitF([most.f]);
        },
      },
    ];
  }

  // ---- data check
  function checkList() {
    const f = compute(),
      cd = f.coastDiff;
    return [
      {
        t: 'Very short shared borders',
        v: `${f.tiny.length}`,
        d: f.tiny.length
          ? f.tiny.map(p => `${p.a} – ${p.b}: ${km(p.km)} km`).join('; ') +
            '. A few kilometres can be real (an enclave), but a border between states that are not neighbours is a sliver in the source outlines: Himachal Pradesh and Uttar Pradesh, for example, have Uttarakhand between them.'
          : 'None found.',
        go: () => {
          I.setMarks({ lines: f.tiny.map(p => ({ rings: p.arcs, color: '#c2185b' })) });
          if (f.tiny[0]) fitPts(f.tiny[0].arcs.flat(), 0.4);
        },
      },
      {
        t: 'Crumbs of land',
        v: `${f.crumbs.length}`,
        d: `Pieces smaller than 1 km² (usually tiny islands or slivers left by the outline). Most are in ${[...new Set(f.crumbs.map(c => c.n))].slice(0, 3).join(', ') || 'none'}.`,
        go: () => {
          I.setMarks({ pts: f.crumbs.map(c => c.p) });
          I.fitBounds(68, 7, 97.5, 37);
        },
      },
      {
        t: 'Where the two coastlines disagree',
        v: `${km(cd.off)} km`,
        d: `Of ${km(cd.total)} km of official coastline, this much lies more than 1 km from the Natural Earth coast. Deltas, creeks and reclaimed land move coastlines; so do different survey dates.`,
        go: () => {
          app.inspect.setLayer('compare', true);
          I.setMarks({ lines: cd.runs.map(r => ({ rings: [r], color: '#c2185b' })) });
          I.fitBounds(68, 7, 97.5, 25);
        },
      },
    ];
  }

  // ---- the card
  const NOTE =
    '<p class="note">Measured on this map’s simplified borders (points every 300–500 m) along the curve of the Earth, so lengths can differ from official figures.</p>';
  let grp = 'All';
  // a one-line hint under each fact: its first sentence, cut short
  const subOf = d => {
    const t = String(d || '').split(/(?<=[.!?])\s/)[0].replace(/[.:]$/, '');
    return t.length > 78 ? t.slice(0, 76).replace(/\s+\S*$/, '') + '…' : t;
  };
  // five to begin with, across the topics
  const START = ['one-clock-two-sunrises', 'low-land-and-high-land', 'the-lowest-big-cities', 'where-indians-live', 'richest-and-poorest-per-person'];
  function card(items) {
    let g = '';
    const groups = items.filter(x => x.h).map(x => x.h);
    const chips =
      groups.length > 2
        ? `<div class="fchips" role="group" aria-label="Topics">${['All', ...groups].map(n => `<button data-g="${esc(n)}" aria-pressed="${grp === n}">${esc(n)}</button>`).join('')}<button id="iSurprise" class="surp">Surprise me</button></div>`
        : '';
    const btn = (x, i, gg, cls = '') =>
      `<button class="fact${cls}" data-i="${i}" data-g="${esc(gg)}"${grp !== 'All' && grp !== gg ? ' hidden' : ''}><span>${esc(x.t)}</span><b>${esc(x.v)}</b><em class="fsub">${esc(subOf(x.d))}</em><small>${esc(x.d)}</small></button>`;
    const starts = groups.length > 2 ? START.map(id => items.findIndex(x => x.id === id)).filter(i => i >= 0) : [];
    const startHTML = starts.length ? `<p class="fgroup fstart" data-g="__start"${grp !== 'All' ? ' hidden' : ''}>Start with these</p>${starts.map(i => btn(items[i], i, '__start', ' start')).join('')}` : '';
    return (
      chips +
      `<div class="vfacts" data-grp="${esc(grp)}">${startHTML}${items.map((x, i) => (x.h ? ((g = x.h), `<p class="fgroup" data-g="${esc(g)}"${grp !== 'All' && grp !== g ? ' hidden' : ''}>${esc(x.h)}</p>`) : btn(x, i, g))).join('')}</div>`
    );
  }
  let items = [];
  const ABOUT = `<p>An interactive atlas of India, drawn in vector from open data. Heights are averages over about 9 km, so numbers measured on the map are close estimates.</p><p class="lbl">Sources</p><ul class="src">
    <li>Heights: Mapzen terrain tiles, via the <a href="https://github.com/pvlib/pvlib-python" target="_blank" rel="noopener">pvlib</a> altitude grid (1/12°, in 28 m steps)</li>
    <li>Sea floor: <a href="https://www.ncei.noaa.gov/products/etopo-global-relief-model" target="_blank" rel="noopener">ETOPO</a> global relief</li>
    <li>India’s outline, states and 2011 districts: Survey of India boundaries via <a href="https://github.com/datameet/maps" target="_blank" rel="noopener">DataMeet</a></li>
    <li>Rivers, lakes, the comparison coast and who controls disputed ground: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a></li>
    <li>People and homes: <a href="https://censusindia.gov.in" target="_blank" rel="noopener">Census of India 2011</a> (district totals and household tables)</li>
    <li>Official border and coast lengths: Ministry of Home Affairs, and the 2025 coastline re-measurement</li></ul>
    <p class="note">Lengths and areas are measured on simplified lines along the curve of the Earth. Disputed areas follow the official outline; who controls them is shown as drawn by Natural Earth.</p>`;
  const phone = () => matchMedia('(max-width:700px)').matches;
  const visible = () => [...info.querySelectorAll('.fact:not(.start)')].filter(b => !b.hidden);
  function pickFact(b) {
    const x = items[+b.dataset.i];
    info.querySelectorAll('.fact').forEach(y => {
      y.classList.toggle('on', y === b);
      y.setAttribute('aria-expanded', y === b);
    });
    if (tab === 'facts') {
      info.classList.toggle('mini', phone());
      selBar(b);
      if (x.id) app.share?.set({ fact: x.id });
    }
    app.layoutChanged?.();
    x.go();
  }
  function selBar(b) {
    const x = items[+b.dataset.i],
      vis = visible(),
      k = vis.indexOf(b);
    let bar = info.querySelector('.fsel');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'fsel';
      info.querySelector('.lhead').after(bar);
    }
    bar.innerHTML = `<button class="pill" id="fBack">‹ All facts</button><button class="pill ib2" id="fPrev" aria-label="Previous fact"${k <= 0 ? ' disabled' : ''}>‹</button><span class="fpos">${k + 1} of ${vis.length}</span><button class="pill ib2" id="fNext" aria-label="Next fact"${k >= vis.length - 1 ? ' disabled' : ''}>›</button>${x.id ? '<button class="pill" id="fLink">Copy link</button>' : ''}`;
    $('fBack').onclick = () => {
      info.classList.remove('mini');
      app.layoutChanged?.();
      b.scrollIntoView({ block: 'nearest' });
    };
    $('fPrev').onclick = () => {
      const v = visible()[k - 1];
      if (v) {
        pickFact(v);
        v.scrollIntoView({ block: 'nearest' });
      }
    };
    $('fNext').onclick = () => {
      const v = visible()[k + 1];
      if (v) {
        pickFact(v);
        v.scrollIntoView({ block: 'nearest' });
      }
    };
    $('fLink') && ($('fLink').onclick = () => app.share?.copy({ fact: x.id }, $('fLink')));
  }
  function clearSel() {
    info.querySelectorAll('.fact.on').forEach(y => {
      y.classList.remove('on');
      y.setAttribute('aria-expanded', false);
    });
    info.querySelector('.fsel')?.remove();
    info.classList.remove('mini');
    app.share?.set(null);
    if (tool) {
      out = '';
      if (tool === 'trip') I.setMeasure(true);
      const o = $('toolOut');
      if (o) {
        o.innerHTML = toolOut();
        bindTools();
      }
    }
    app.layoutChanged?.();
  }
  async function render() {
    if (!isOpen) return;
    if (phone() && I.sel()) I.deselect();
    panel.hidden = false;
    info.classList.remove('mini');
    app.onMode?.(tab === 'tools' ? 'tools' : tab === 'compare' ? 'compare' : tab === 'about' ? 'about' : 'learn');
    const learn = tab === 'facts' || tab === 'quiz' || tab === 'story' || tab === 'issues' || tab === 'play' || tab === 'lens';
    if (tab !== 'lens') app.lens?.stop();
    storyObs?.disconnect();
    const head = learn
      ? (() => { const grp = { facts: 'facts', issues: 'facts', story: 'story', lens: 'lens', play: 'play', quiz: 'play' }[tab], sub = it => `<div class="ftabs seg subseg" role="group" aria-label="Show">${it.map(([k, n]) => `<button data-t="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>`;
          return `<div class="lhead"><div class="ftabs seg" role="group" aria-label="Learn">${[['facts', 'Facts'], ['story', 'Story'], ['lens', 'Frontiers']].map(([k, n]) => `<button data-t="${k}" aria-pressed="${grp === k}">${n}</button>`).join('')}</div></div>`; })()
      : `<div class="lhead"><h2 class="ph">${tab === 'tools' ? 'Tools' : tab === 'compare' ? 'Compare' : 'About this map'}</h2></div>`;
    if (!F2) {
      info.innerHTML = head + '<p class="note">Loading…</p>';
      await Promise.all([loadF2(), app.sr.load(0), loadCensus()]);
      if (!isOpen) return;
    }
    if (tab === 'facts') {
      items = factList();
      allCache = items;
      info.innerHTML = head + card(items) + NOTE;
      if (I.layers.districts) {
        const dfx = await districtFacts();
        if (!isOpen || tab !== 'facts') return;
        items = [...items, { h: 'Districts' }, ...dfx];
        info.querySelector('.fchips')?.remove();
        info.querySelector('.vfacts').outerHTML = card(items);
      }
    } else if (tab === 'lens') {
      info.innerHTML = head;
      app.lens.mount(info);
    } else if (tab === 'issues') {
      allCache = factList();
      info.innerHTML = head + `<div class="fchips" role="group" aria-label="Topics">${['All', ...allCache.filter(x => x.h).map(x => x.h)].map(n => `<button data-tt="facts" data-gg="${esc(n)}" aria-pressed="false">${esc(n)}</button>`).join('')}<button aria-pressed="true">Big issues</button></div>` + issuesHTML();
      bindIssues();
    } else if (tab === 'story') {
      const st = storySteps();
      info.innerHTML =
        head +
        `<div class="stnav" role="group" aria-label="Story"><button class="pill" id="stPrev" aria-label="Previous step">‹ Back</button><div class="stprog" aria-hidden="true"><i id="stBar"></i></div><span id="stNum" aria-live="polite">1 / ${st.length}</span><button class="pill dark" id="stNext" aria-label="Next step">Next ›</button></div><div class="story">${st.map((x, k) => `<section class="step" data-k="${k}"><p class="sk">${k + 1} / ${st.length}</p><h3>${esc(x.h)}</h3><p>${esc(x.d)}</p></section>`).join('')}</div>`;
      info.scrollTop = 0;
      requestAnimationFrame(() => bindStory(st));
    } else if (tab === 'compare') {
      // Compare is its own section: the compare panel without the tool tiles
      tool = 'compare';
      drawCompare();
      info.innerHTML = head + `<div id="toolOut" aria-live="polite">${toolOut()}</div>`;
      bindTools();
    } else if (tab === 'tools') {
      if (tool === 'compare') {
        tool = null;
        I.setMarks(null);
      }
      info.innerHTML =
        head +
        toolsHTML() +
        '<p class="note">Measured on this map: heights are 9 km averages in 28 m steps; travel times are rough. Tap any spot on the map for its height, sunrise and where its rain goes.</p>';
      bindTools();
    } else if (tab === 'about') {
      items = checkList();
      info.innerHTML =
        head +
        '<div class="about">' +
        ABOUT +
        '<p class="lbl">For map nerds</p><button class="pill" data-v="points" aria-pressed="' +
        !!I.layers.points +
        '">Show the points each border is drawn through</button><p class="note">A data check: places where the outlines need a second look. Tap one to see it.</p></div>' +
        card(items);
    } else if (!quiz) {
      const topics = ['All', ...GROUPS];
      info.innerHTML =
        head +
        `<p class="qtext">Eight questions from the facts. Pick the right number each time; the answer is drawn on the map.</p><p class="lbl">Topic</p><div class="fchips qtopics">${topics.map(t => `<button data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
      info.querySelectorAll('[data-q]').forEach(
        b =>
          (b.onclick = () => {
            const qs = makeQuiz(b.dataset.q);
            quiz = { topic: b.dataset.q, qs, i: 0, score: 0, ans: null };
            render();
          }),
      );
    } else {
      const z = quiz,
        q = z.qs[z.i];
      info.innerHTML =
        head +
        (q
          ? `<p class="qnum">Question ${z.i + 1} of ${z.qs.length}</p><p class="qtext">${esc(q.text)}</p><p class="note" style="margin-top:0">Which number is right?</p><div class="qopts">${q.opts.map(o => `<button class="pill${z.ans ? (o === q.right ? ' right' : o === z.ans ? ' wrong' : '') : ''}" data-o="${esc(o)}"${z.ans ? ' disabled' : ''}>${esc(o)}</button>`).join('')}</div>
        ${z.ans ? `<p class="qres">${z.ans === q.right ? 'Right.' : `Not quite: it’s ${esc(q.right)}.`} ${esc(q.fact.d)}</p><button class="pill dark" id="qNext">${z.i + 1 < z.qs.length ? 'Next question' : 'See my score'}</button>` : ''}`
          : `<p class="qnum">${z.score} out of ${z.qs.length}</p><p class="qtext">${z.score === z.qs.length ? 'Perfect.' : z.score >= z.qs.length * 0.6 ? 'Well done.' : 'Now you know a few more things about India.'}</p><div class="row"><button class="pill dark" id="qAgain">Play again</button><button class="pill" id="qTopic">Change topic</button></div>`);
      info.querySelectorAll('[data-o]').forEach(
        b =>
          (b.onclick = () => {
            z.ans = b.dataset.o;
            if (z.ans === q.right) z.score++;
            q.fact.go();
            render();
          }),
      );
      $('qNext') &&
        ($('qNext').onclick = () => {
          z.i++;
          z.ans = null;
          I.setMarks(null);
          render();
        });
      $('qAgain') &&
        ($('qAgain').onclick = () => {
          quiz = { ...z, qs: makeQuiz(z.topic), i: 0, score: 0, ans: null };
          I.setMarks(null);
          render();
        });
      $('qTopic') &&
        ($('qTopic').onclick = () => {
          quiz = null;
          render();
        });
    }
    info.querySelectorAll('.ftabs button').forEach(
      b =>
        (b.onclick = () => {
          tab = b.dataset.t;
          I.setMarks(null);
          app.share?.set(null);
          render();
        }),
    );
    info.querySelectorAll('[data-tt]').forEach(
      b =>
        (b.onclick = () => {
          tab = b.dataset.tt;
          grp = b.dataset.gg || 'All';
          I.setMarks(null);
          app.share?.set(null);
          render();
        }),
    );
    $('iSurprise') && ($('iSurprise').onclick = () => showFact(null));
    bind();
    app.layoutChanged?.();
  }
  function bind() {
    info
      .querySelectorAll('.fact')
      .forEach(
        b =>
          (b.onclick = () => {
            // a "start with these" card opens the same fact in its own topic
            if (b.classList.contains('start')) {
              const real = info.querySelector(`.fact:not(.start)[data-i="${b.dataset.i}"]`);
              if (real) {
                pickFact(real);
                real.scrollIntoView({ block: 'nearest' });
              }
              return;
            }
            b.classList.contains('on') && !info.classList.contains('mini') ? clearSel() || I.setMarks(null) : pickFact(b);
          }),
      );
    info.querySelectorAll('.fchips:not(.qtopics) button[data-g]').forEach(
      b =>
        (b.onclick = () => {
          grp = b.dataset.g;
          info.querySelectorAll('.fchips button[data-g]').forEach(x => x.setAttribute('aria-pressed', x === b));
          info.querySelectorAll('.vfacts [data-g]').forEach(x => (x.hidden = grp !== 'All' && x.dataset.g !== grp));
          info.querySelector('.vfacts').scrollIntoView?.({ block: 'nearest' });
        }),
    );
  }
  // what the map is showing, for the bar above it
  app.mapLabel = () => {
    if (tab === 'facts' || tab === 'issues') {
      const b = info.querySelector('.fact.on:not(.start)');
      return b ? items[+b.dataset.i]?.t || '' : '';
    }
    if (tab === 'compare' && tool === 'compare') {
      const its = cmp.filter(Boolean).map(k => app.compare.parts().item(k)?.name).filter(Boolean);
      return its.length ? 'Comparing ' + its.join(', ') : '';
    }
    if (tool) return TOOLS.find(t => t[0] === tool)?.[1] || '';
    if (tab === 'story') return 'A raindrop’s journey';
    return '';
  };
  function openTab(t) {
    // Compare starts from the place you were looking at
    const sl = I.selected?.();
    if (t === 'compare' && sl?.id && cmp.every(x => !x)) app.compare.add(cmp, sl.lay ? 'd:' + sl.id : sl.id);
    if (t === 'compare' && sl?.id) I.deselect?.();
    if ((tab === 'tools' || tab === 'compare') && t !== tab) stopTool();
    tab = t;
    isOpen = true;
    I.setMarks(null);
    return render();
  }
  function closeF() {
    app.lens?.stop();
    stopTool();
    isOpen = false;
    panel.hidden = true;
    info.classList.remove('mini');
    I.setMarks(null);
    app.share?.set(null);
    app.onMode?.('explore');
    app.layoutChanged?.();
  }
  $('lpX')?.addEventListener('click', () => closeF());
  // open a fact by its id (from a link or search) or at random
  async function showFact(id) {
    tab = 'facts';
    grp = 'All';
    isOpen = true;
    await render();
    const k = id ? items.findIndex(x => x.id === id) : -1;
    if (id && k < 0) return;
    const pool = items.map((x, i) => [x, i]).filter(([x]) => !x.h && x.id),
      i = k >= 0 ? k : pool[(Math.random() * pool.length) | 0][1],
      b = info.querySelector(`.fact[data-i="${i}"]`);
    if (b) {
      pickFact(b);
      b.scrollIntoView({ block: 'nearest' });
    }
  }
  const factIndex = () =>
    F2 && CEN && app.sr.ready(0)
      ? regroupAll()
          .filter(x => !x.h && x.id)
          .map(x => ({ t: x.t, id: x.id, d: x.d }))
      : [];
  // border with other countries, from the measured lengths per country (the outline's sea/land split is noisy near creeks and deltas)
  function abroadKm(n) {
    return (F2?.stateCountries?.[n] || []).reduce((s, q) => s + q[1], 0);
  }
  // facts about one point, for cities in Compare: height, distance to the sea, where rain goes, sunrise and sunset
  function pointInfo(lo, la) {
    const i = geo.cellAt(lo, la),
      inI = i >= 0 && india(i),
      su = sun(la, lo);
    return {
      e: Math.max(0, app.hires?.sample?.(lo, la) ?? geo.sampleE(lo, la)),
      dist: inI ? Math.max(1, Math.round(D.DIST[i])) : NaN,
      sea: inI ? SEAS[D.DSEA[i]] || '' : '',
      basin: inI && D.BAS[i] ? D.basins[D.BAS[i] - 1] : '',
      sun: Number.isNaN(su.rise) ? '' : `${hm(su.rise)} – ${hm(su.set)}`,
    };
  }
  const helpers = () => ({
    pointInfo,
    abroadKm,
    F2,
    CEN,
    CAP,
    UTS,
    PLACES,
    stateStats,
    hypso,
    compute,
    RATE,
    loadF2,
    loadCensus,
    polysOf,
    cellKm2,
    india,
    rainPath,
    choro,
    km,
    ALL,
    fitF,
    ord,
    TOTAL,
  });
  return {
    helpers,
    setTab: t => {
      tab = t;
    },
    isOpen: () => isOpen,
    mapClick: p => (isOpen && (tab === 'tools' || tab === 'compare') ? mapClick(p) : false),
    onMeasure: m => {
      if (isOpen && tab === 'tools') onMeasure(m);
    },
    open: () => openTab('facts'),
    openTab,
    close: closeF,
    compute,
    placeCard,
    bindPlace,
    metrics,
    compareWith,
    showFact,
    clearSel,
    stopTools: () => {
      if (tool && tool !== 'compare') {
        stopTool();
        if (tab === 'tools' && isOpen) render();
      }
    },
    factIndex,
    preload: () => Promise.all([loadF2(), loadCensus()]),
    onLayer: k => {
      if (k === 'districts' && isOpen && tab === 'facts') render();
    },
  };
}
