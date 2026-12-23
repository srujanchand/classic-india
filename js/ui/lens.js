// Learn → Lens: strategic geography. Ten places that shape how exposed or protected India is, told as a story,
// plus overlays computed on this map's grid: distance from any border, low coastal land, land with no outlet to the sea,
// rivers that cross the border, people near the land border, a Western Ghats cross-section and an exposure index
// whose weights you set. Physical geography and public facts only; disputed areas follow the map's own outline.
import { fmt, esc } from '../core/stats.js';

export function createLens(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, geo } = app,
    W = D.W,
    H = D.H,
    R = D.R,
    $ = id => document.getElementById(id),
    V = app.vfacts,
    Hp = () => V.helpers();
  const india = i => geo.isI(i) && !geo.isO(i),
    nm = id => D.names[id - 1],
    r10 = v => fmt(Math.round(v / 10) * 10),
    r100 = v => fmt(Math.round(v / 100) * 100);
  const RAD = Math.PI / 180,
    hav = (a, b) => {
      const s =
        Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
      return 12742 * Math.asin(Math.sqrt(s));
    };
  const TERRA = ['#f6e7d4', '#ebc39c', '#d98f62', '#b4552f', '#7a2a17'],
    BLUE = ['#e6eef6', '#b9cfe6', '#7fa6d1', '#3f74b3', '#1d4e89'];
  const P = {
    delhi: [77.21, 28.61],
    portBlair: [92.73, 11.62],
    chennai: [80.27, 13.08],
    kolkata: [88.36, 22.57],
    guwahati: [91.74, 26.14],
    agartala: [91.28, 23.83],
    chumbi: [88.92, 27.47],
  };
  // Published pass heights (rounded; sources differ by tens of metres)
  const PASSES = [
    ['Zoji La', 75.47, 34.28, 3528],
    ['Khardung La', 77.6, 34.28, 5359],
    ['Bara-lacha la', 77.42, 32.76, 4850],
    ['Rohtang', 77.25, 32.37, 3978],
    ['Shipki La', 78.75, 31.82, 3930],
    ['Mana Pass', 79.42, 31.07, 5632],
    ['Nathu La', 88.83, 27.39, 4310],
    ['Se La', 92.1, 27.5, 4170],
  ];
  let panel = null,
    step = -1,
    over = null,
    saved = null,
    cache = {};

  // ---- grid tools
  const box = { lo0: D.lon0, la1: D.lat1, w: W / R, h: H / R };
  function chamfer(seed) {
    const d = new Float32Array(W * H).fill(1e9);
    for (const i of seed) d[i] = 0;
    const dy = 111.32 / R;
    const pass = (y0, y1, sy, x0, x1, sx) => {
      for (let y = y0; y !== y1; y += sy) {
        const dx = (111.32 * Math.cos(geo.latOf(y) * RAD)) / R,
          dd = Math.hypot(dx, dy);
        for (let x = x0; x !== x1; x += sx) {
          const i = y * W + x;
          let v = d[i];
          const px = x - sx,
            py = y - sy;
          if (px >= 0 && px < W) v = Math.min(v, d[y * W + px] + dx);
          if (py >= 0 && py < H) {
            v = Math.min(v, d[py * W + x] + dy);
            if (px >= 0 && px < W) v = Math.min(v, d[py * W + px] + dd);
            const qx = x + sx;
            if (qx >= 0 && qx < W) v = Math.min(v, d[py * W + qx] + dd);
          }
          d[i] = v;
        }
      }
    };
    pass(0, H, 1, 0, W, 1);
    pass(H - 1, -1, -1, W - 1, -1, -1);
    pass(0, H, 1, 0, W, 1);
    pass(H - 1, -1, -1, W - 1, -1, -1);
    return d;
  }
  function landSeeds() {
    const s = new Set();
    for (const n of Hp().F2?.neighbours || [])
      for (const l of n.lines)
        for (let k = 1; k < l.length; k++) {
          const [a, b] = [l[k - 1], l[k]],
            m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03));
          for (let j = 0; j <= m; j++) {
            const c = geo.cellAt(a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m);
            if (c >= 0) s.add(c);
          }
        }
    return s;
  }
  function coastSeeds() {
    const s = new Set();
    for (let i = 0; i < W * H; i++)
      if (india(i)) {
        const x = i % W,
          y = (i / W) | 0;
        for (const [ox, oy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = x + ox,
            Y = y + oy;
          if (X >= 0 && Y >= 0 && X < W && Y < H && geo.isO(Y * W + X)) {
            s.add(i);
            break;
          }
        }
      }
    return s;
  }
  const dLand = () => (cache.dl ??= chamfer(landSeeds())),
    dAny = () => (cache.da ??= chamfer(new Set([...landSeeds(), ...coastSeeds()])));
  function rasterOf(col) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d'),
      im = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      if (!india(i)) continue;
      const h = col(i);
      if (!h) continue;
      const q = d3.rgb(h);
      im.data.set([q.r, q.g, q.b, 255], i * 4);
    }
    g.putImageData(im, 0, 0);
    return { img: c, box };
  }
  const ll = i => [geo.lonOf(i % W), geo.latOf((i / W) | 0)],
    km2 = i => geo.cellKm((i / W) | 0);
  const fitB = (a, b, c, d) => I.fitBounds(a, b, c, d, 0.08);
  const borderPts = () => (cache.bp ??= (Hp().F2?.neighbours || []).flatMap(n => n.lines.flat().map(p => [...p, n.n])));
  function nearestOn(p, name) {
    let best = [1e9];
    for (const n of Hp().F2?.neighbours || []) {
      if (name && n.n !== name) continue;
      for (const l of n.lines)
        for (const q of l) {
          const d = hav(p, q);
          if (d < best[0]) best = [d, q, n.n];
        }
    }
    return best;
  }

  // ---- computed facts (each cached)
  function wall() {
    if (cache.wall) return cache.wall;
    let tot = 0,
      a3 = 0,
      a4 = 0;
    const hi = [],
      lo = [];
    for (const n of Hp().F2.neighbours.filter(n => ['China', 'Nepal', 'Bhutan'].includes(n.n)))
      for (const l of n.lines) {
        let run = [],
          up = null;
        for (let k = 1; k < l.length; k++) {
          const len = hav(l[k - 1], l[k]),
            e = geo.sampleE((l[k - 1][0] + l[k][0]) / 2, (l[k - 1][1] + l[k][1]) / 2);
          tot += len;
          if (e >= 3000) a3 += len;
          if (e >= 4000) a4 += len;
          const u = e >= 4000;
          if (u !== up && run.length) {
            (up ? hi : lo).push(run);
            run = [l[k - 1]];
          }
          if (!run.length) run.push(l[k - 1]);
          run.push(l[k]);
          up = u;
        }
        if (run.length > 1) (up ? hi : lo).push(run);
      }
    return (cache.wall = { tot, a3, a4, hi, lo });
  }
  const RIV = {
    Indus: 'Indus',
    Shiquan: 'Indus',
    Sutlej: 'Sutlej',
    Chenab: 'Chenab',
    Jhelum: 'Jhelum',
    Ravi: 'Ravi',
    Beas: 'Beas',
    Siang: 'Siang (Yarlung Tsangpo)',
    'Yarlung Tsangpo': 'Siang (Yarlung Tsangpo)',
    Luhit: 'Lohit',
    Brahmaputra: 'Brahmaputra',
    Ganga: 'Ganga',
    Tista: 'Teesta',
    Gandak: 'Gandak',
    Ghaghara: 'Ghaghara (Karnali)',
    Sapt: 'Kosi',
    Kaladan: 'Kaladan',
  };
  const downTo = (c, f) => {
    for (let k = 0; k < 10 && c >= 0; k++) {
      c = geo.recv(c);
      if (c < 0 || geo.isO(c)) return false;
      if (f(c)) return true;
    }
    return false;
  }; // follow the map's flow directions a few cells
  function crossings() {
    if (cache.cx) return cache.cx;
    const out = [],
      seen = new Set(),
      bp = borderPts();
    for (const r of D.rivers || []) {
      if (!RIV[r.n] || r.p.length < 2) continue;
      for (let k = 1; k < r.p.length; k++) {
        const a = r.p[k - 1],
          b = r.p[k],
          ia = app.sr.idAt(0, ...a) > 0,
          ib = app.sr.idAt(0, ...b) > 0;
        if (ia === ib) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let near = null,
          dn = 1e9;
        for (const q of bp) {
          const d = Math.abs(q[0] - m[0]) + Math.abs(q[1] - m[1]);
          if (d < dn) {
            dn = d;
            near = q;
          }
        }
        if (dn > 0.15) continue; // must be a land border, not the sea
        const out0 = ia ? b : a,
          in0 = ia ? a : b,
          co = geo.cellAt(...out0),
          ci = geo.cellAt(...in0),
          inW = downTo(co, india),
          outW = downTo(ci, c => !india(c));
        if (inW === outW) continue;
        const enters = inW;
        const key = RIV[r.n] + enters + Math.round(m[0] / 2);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ n: RIV[r.n], at: m, enters, c: near[2] });
      }
    }
    return (cache.cx = out);
  }
  function basinOut(name) {
    const b = D.basins.indexOf(name) + 1;
    let a = 0,
      inI = 0;
    for (let i = 0; i < W * H; i++)
      if (D.BAS[i] === b && !geo.isO(i)) {
        const k = km2(i);
        a += k;
        if (india(i)) inI += k;
      }
    return { a, inI };
  }
  function areaWhere(f) {
    let a = 0;
    const by = new Map();
    for (let i = 0; i < W * H; i++)
      if (india(i) && f(i)) {
        const k = km2(i);
        a += k;
        const s = D.ST[i];
        if (s) by.set(s, (by.get(s) || 0) + k);
      }
    return { a, by: [...by].sort((x, y) => y[1] - x[1]) };
  }
  async function borderPeople(km = 50) {
    if (cache.bpop) return cache.bpop;
    const h = Hp();
    await Promise.all([h.loadCensus(), app.sr.load(1)]);
    const C = await h.loadCensus();
    if (!C) return null;
    const d = dLand(),
      cnt = new Map();
    for (let i = 0; i < W * H; i++)
      if (india(i)) {
        const id = app.sr.idAt(1, ...ll(i));
        if (id) cnt.set(id, (cnt.get(id) || 0) + km2(i));
      }
    let near = 0;
    const by = new Map();
    for (let i = 0; i < W * H; i++)
      if (india(i) && d[i] <= km) {
        const id = app.sr.idAt(1, ...ll(i)),
          r = C.d.get(id);
        if (!r || !cnt.get(id)) continue;
        const p = (r.pop / cnt.get(id)) * km2(i);
        near += p;
        by.set(D.ST[i], (by.get(D.ST[i]) || 0) + p);
      }
    return (cache.bpop = { near, all: C.all.pop, by: [...by].sort((a, b) => b[1] - a[1]) });
  }

  // ---- the ten places
  const legendBands = (cols, labels) => cols.map((c, i) => [c, labels[i], 'area']);
  const PLACES = [
    {
      t: 'The Siliguri corridor',
      tag: 'Weak point',
      go() {
        const f = Hp().compute(),
          g = f.gap,
          mid = [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2],
          ch = hav(mid, P.chumbi);
        I.setMarks({
          gap: [g.a, g.b],
          circles: [
            { lo: mid[0], la: mid[1], km: 32.5, fill: 'none', stroke: '#2a64a8' },
            { lo: mid[0], la: mid[1], km: 6.5, fill: 'none', stroke: '#b07408' },
          ],
          pts: [P.chumbi],
          text: [
            [...g.a, `${Math.round(g.d)} km`, '#b4432a'],
            [...P.chumbi, 'Chumbi valley (Tibet)', '#2b2620'],
            [mid[0] + 0.45, mid[1] - 0.35, 'Suwałki Gap width', '#2a64a8'],
          ],
          legend: [
            ['#b4432a', 'Narrowest here', 'dash'],
            ['#2a64a8', 'Suwałki Gap width (~65 km)', 'dash'],
            ['#b07408', 'Wakhan width (~13 km)', 'dash'],
          ],
        });
        fitB(86.6, 25.2, 90.2, 28.2);
        return `<p>The only land link between the Northeast and the rest of India runs through West Bengal between Nepal and Bangladesh. It is usually described as 20–22 km wide at its narrowest; on this map’s simplified lines it measures about ${Math.round(g.d)} km.</p>
          <p>The Chumbi valley, a wedge of Tibet between Sikkim and Bhutan, ends about ${Math.round(ch / 10) * 10} km north of the narrowest point (straight line).</p>
          <div class="cbars">${[
            ['Wakhan corridor, Afghanistan (west end)', 13, '#b07408'],
            ['Siliguri corridor (narrowest)', 21, '#b4432a'],
            ['Suwałki Gap, Poland–Lithuania', 65, '#2a64a8'],
          ]
            .map(([n, v, c]) => `<div><span>${n}</span><s style="width:${(v / 65) * 100}%;background:${c}"></s><b>~${v} km</b></div>`)
            .join('')}</div>
          <p class="note">Same-scale circles on the map. Widths are commonly cited figures; each corridor is measured differently.</p>`;
      },
    },
    {
      t: 'The Northeast, almost an island',
      tag: 'Weak point',
      go() {
        const ids = app.regions.idsOf('northeast'),
          sx = app.regions.stats(ids),
          f = Hp().compute(),
          g = f.gap,
          mid = [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2];
        const straight = hav(P.kolkata, P.agartala),
          around = hav(P.kolkata, mid) + hav(mid, P.guwahati) + hav(P.guwahati, P.agartala);
        I.setMarks({
          fill: ids.map(id => [0, id]),
          paths: [
            { rings: [[P.kolkata, mid, P.guwahati, P.agartala]], color: '#b4432a', w: 2.6 },
            { rings: [[P.kolkata, P.agartala]], color: '#2a64a8', w: 2.6 },
          ],
          pts: [P.kolkata, P.agartala],
          text: [
            [...P.kolkata, 'Kolkata', '#2b2620'],
            [...P.agartala, 'Agartala', '#2b2620'],
          ],
          legend: [
            ['#b4432a', `Around through the corridor ~${r10(around)} km`],
            ['#2a64a8', `Straight across Bangladesh ~${r10(straight)} km`],
          ],
        });
        fitB(85.5, 21.5, 97.4, 29.5);
        return `<p>Eight states joined to the rest of India by the corridor alone; ${Math.round((sx.abroad / sx.total) * 100)}% of their outer border is with other countries on this map. From Kolkata to Agartala is about ${r10(straight)} km in a straight line across Bangladesh, but about ${r10(around)} km going around through the corridor and Guwahati (straight segments, not road distances).</p>`;
      },
    },
    {
      t: 'The high passes',
      tag: 'Weak point',
      go() {
        save();
        I.setLayer('defacto', true);
        const h = PASSES.map(([n, lo, la, m]) => [lo, la, `${n} ${fmt(m)} m`, '#2b2620']);
        I.setMarks({
          pts: PASSES.map(p => [p[1], p[2]]),
          text: h,
          legend: [
            ['#b4432a', 'Pass (published height)'],
            ['#6b6153', 'Line of actual control', 'dash'],
          ],
        });
        fitB(73.2, 26.5, 93.5, 36.2);
        return `<p>Roads into the high Himalaya cross a few passes, most above 4,000 m, and several close for months each winter. Each pass is a single route that weather or a landslide can cut.</p><div class="plist">${PASSES.map(([n, , , m]) => `<div><span>${n}</span><b>${fmt(m)} m</b></div>`).join('')}</div><p class="note">Published heights (checked against Wikipedia and other references, December 2026); sources differ by tens of metres.</p>`;
      },
    },
    {
      t: 'The Himalayan wall',
      tag: 'Strength',
      go() {
        const w = wall();
        I.setMarks({
          paths: [
            { rings: w.hi, color: '#7a2a17', w: 3.4 },
            { rings: w.lo, color: '#ebc39c', w: 3 },
          ],
          legend: [
            ['#7a2a17', 'Border above 4,000 m'],
            ['#ebc39c', 'Lower border'],
          ],
        });
        fitB(73, 26, 97.4, 37);
        return `<p>Along the borders with China, Nepal and Bhutan (${r100(w.tot)} km on this map), about ${Math.round((w.a3 / w.tot) * 100)}% runs above 3,000 m and ${Math.round((w.a4 / w.tot) * 100)}% above 4,000 m. High, cold ground is hard to cross in force; it shelters the plains behind it but also cuts off the people living in it.</p><p class="note">Heights are ~9 km averages, so true crest heights are higher.</p>`;
      },
    },
    {
      t: 'Delhi and the open plains',
      tag: 'Weak point',
      go() {
        const [dp, qp] = nearestOn(P.delhi, 'Pakistan'),
          [dc, qc, nc] = [...nearestOn(P.delhi, 'China')],
          [dn, qn] = nearestOn(P.delhi, 'Nepal');
        let mx = 0;
        for (let k = 0; k <= 60; k++) {
          const p = [P.delhi[0] + ((qp[0] - P.delhi[0]) * k) / 60, P.delhi[1] + ((qp[1] - P.delhi[1]) * k) / 60];
          mx = Math.max(mx, geo.sampleE(...p));
        }
        I.setMarks({
          paths: [
            { rings: [[P.delhi, qp]], color: '#b4432a', w: 2.6 },
            { rings: [[P.delhi, qn]], color: '#2a64a8', w: 2.2 },
            { rings: [[P.delhi, qc]], color: '#2e7d4f', w: 2.2 },
          ],
          pts: [P.delhi],
          text: [
            [...P.delhi, 'New Delhi', '#2b2620'],
            [(P.delhi[0] + qp[0]) / 2, (P.delhi[1] + qp[1]) / 2, `${r10(dp)} km`, '#b4432a'],
            [(P.delhi[0] + qn[0]) / 2, (P.delhi[1] + qn[1]) / 2, `${r10(dn)} km`, '#2a64a8'],
            [(P.delhi[0] + qc[0]) / 2, (P.delhi[1] + qc[1]) / 2, `${r10(dc)} km`, '#2e7d4f'],
          ],
          legend: [
            ['#b4432a', 'To Pakistan'],
            ['#2a64a8', 'To Nepal'],
            ['#2e7d4f', 'To China'],
          ],
        });
        fitB(70.5, 25.5, 82.5, 33.5);
        return `<p>The capital lies about ${r10(dp)} km from the border with Pakistan, ${r10(dn)} km from Nepal and ${r10(dc)} km from the border with China (straight lines). Towards Pakistan the ground never rises above about ${fmt(Math.round(mx / 10) * 10)} m: open plains with no mountain or wide sea between.</p>`;
      },
    },
    {
      t: 'Kutch and the Rann',
      tag: 'Weak point',
      go() {
        save();
        const lo = areaWhere(i => {
          const [x, y] = ll(i);
          return x < 71.8 && y > 22.9 && D.ST[i] === D.names.indexOf('Gujarat') + 1 && D.E[i] < 28;
        });
        const r = rasterOf(i => {
          const [x, y] = ll(i);
          return x < 71.8 && y > 22.9 && D.ST[i] === D.names.indexOf('Gujarat') + 1 && D.E[i] < 28 ? '#d98f62' : null;
        });
        I.setMarks({ raster: { ...r, alpha: 0.5 }, legend: [['#d98f62', 'Land under 28 m in Kutch', 'area']] });
        fitB(67.8, 22.3, 72.2, 25.2);
        return `<p>The Rann of Kutch is a flat salt marsh along the border with Pakistan: about ${r100(lo.a)} km² of land here lies in this map’s lowest height step (under ~28 m). It floods in the monsoon and dries to a hard crust, with no hills or rivers to make a natural line.</p>`;
      },
    },
    {
      t: 'The Andaman and Nicobar Islands',
      tag: 'Strength and stretch',
      go() {
        const isl = Hp().F2.islands,
          pb = P.portBlair;
        I.setMarks({
          circles: [500, 1000, 1500].map(km => ({ lo: pb[0], la: pb[1], km, fill: 'none', stroke: '#2a64a8' })),
          pts: [pb, P.chennai, P.kolkata],
          paths: [
            {
              rings: [
                [
                  [79.6, 5.9],
                  [86, 5.95],
                  [94.2, 6.15],
                  [98.5, 5.7],
                ],
              ],
              color: '#0a95a0',
              w: 2.6,
            },
          ],
          text: [
            [...pb, 'Port Blair', '#2b2620'],
            [...P.chennai, `Chennai ${r10(hav(pb, P.chennai))} km`, '#2b2620'],
            [...P.kolkata, `Kolkata ${r10(hav(pb, P.kolkata))} km`, '#2b2620'],
            [96.6, 5.35, 'to the Strait of Malacca', '#0a95a0'],
            [pb[0] + 4.6, pb[1] + 1.2, '500 km', '#2a64a8'],
          ],
          legend: [
            ['#2a64a8', 'Rings every 500 km from Port Blair', 'dash'],
            ['#0a95a0', 'Main east–west shipping lane (approx.)'],
          ],
        });
        fitB(79, 4.9, 99.5, 23.5);
        return `<p>The islands lie far from the mainland (Port Blair is ${r10(hav(pb, P.chennai))} km from Chennai) but close to other countries: about ${isl.Myanmar.km} km from Myanmar’s Coco Islands and ${isl.Indonesia.km} km from Indonesia at the southern tip. The busiest east–west shipping route between the Indian Ocean and the Pacific passes south of Great Nicobar on its way to the Strait of Malacca.</p>`;
      },
    },
    {
      t: 'The seas',
      tag: 'Strength',
      go() {
        const h = Hp(),
          F2 = h.F2,
          cs = [...I.feat[0].keys()]
            .map(id => [id, I.facts(0, id)?.coast || 0])
            .filter(c => c[1] > 5)
            .sort((a, b) => b[1] - a[1]),
          mx = cs[0][1];
        I.setMarks({
          polys: [{ polys: F2.eez.polys, fill: 'rgba(42,100,168,.16)', stroke: '#2a64a8', w: 1.2, clip: false }],
          legend: [['rgba(42,100,168,.35)', 'Exclusive economic zone (this map)', 'area']],
        });
        fitB(65.5, 4.9, 99.5, 30);
        return `<p>The peninsula puts the sea on three sides. India’s exclusive economic zone is about ${fmt(Math.round(F2.eez.km2 / 1e4) * 1e4)} km² on this map, ${Math.round((F2.eez.km2 / h.TOTAL) * 100)}% of its land area: fishing, seabed minerals and offshore oil and gas.</p>
          <p class="lbl">Coast by state (this map)</p><div class="bars">${cs.map(([id, v]) => `<div><span>${esc(nm(id))}</span><s style="width:${(v / mx) * 100}%;background:#3f74b3"></s><b>${r10(v)}</b></div>`).join('')}</div>`;
      },
    },
    {
      t: 'Rivers that start abroad',
      tag: 'Lifeline',
      go() {
        const cx = crossings(),
          gbm = basinOut('Ganga–Brahmaputra–Meghna'),
          ind = basinOut('Indus'),
          out7 = areaWhere(i => D.DSEA[i] === 7),
          h = Hp();
        I.setMarks({
          pts: cx.map(c => c.at),
          text: cx.map(c => [...c.at, `${c.n} ${c.enters ? '↘ in' : '↗ out'}`, c.enters ? '#1d4e89' : '#b4432a']),
          legend: [
            ['#1d4e89', 'Enters India'],
            ['#b4432a', 'Leaves India'],
          ],
        });
        fitB(66, 20, 98, 36.5);
        const ins = [...new Set(cx.filter(c => c.enters).map(c => c.n))],
          outs = [...new Set(cx.filter(c => !c.enters).map(c => c.n))];
        return `<p>Rivers entering India across the land border here: ${esc(ins.join(', ') || '—')}. Leaving: ${esc(outs.join(', ') || '—')}.</p>
          <p>Within this map’s frame, ${Math.round((1 - gbm.inI / gbm.a) * 100)}% of the Ganga–Brahmaputra–Meghna basin and ${Math.round((1 - ind.inI / ind.a) * 100)}% of the Indus basin lie outside India, upstream in Tibet and Nepal or downstream in Bangladesh and Pakistan. About ${r100(out7.a)} km² of India (${((out7.a / h.TOTAL) * 100).toFixed(1)}%) drains out of the frame through Pakistan, Tibet or Myanmar.</p>
          <p class="note">Crossings found where this map’s rivers cut the land border; direction from the height on each side. For how the Indus is shared, see the Indus Waters Treaty fact.</p>`;
      },
    },
    {
      t: 'The deep interior',
      tag: 'Strength',
      go() {
        const d = dAny();
        let best = -1,
          bi = 0;
        for (let i = 0; i < W * H; i++)
          if (india(i) && d[i] > best) {
            best = d[i];
            bi = i;
          }
        const p = ll(bi);
        const bands = [50, 100, 200, 300],
          r = rasterOf(i => BLUE[d3.bisect(bands, d[i])]);
        I.setMarks({
          raster: { ...r, alpha: 0.8 },
          pts: [p],
          text: [[...p, `Farthest point · ${r10(best)} km`, '#1d4e89']],
          legend: legendBands(BLUE, ['under 50 km', '50–100', '100–200', '200–300', '300 km or more']),
        });
        fitB(66, 6, 98, 37);
        return `<p>The Deccan and central India sit far from every edge. The point of India farthest from any land border or coast on this map is near ${p[0].toFixed(1)}°E ${p[1].toFixed(1)}°N, about ${r10(best)} km from the nearest edge. Distance is a buffer: more time to see and respond.</p>`;
      },
    },
  ];

  // ---- overlays
  const OVER = [
    [
      'dist',
      'Distance from land borders',
      async () => {
        const d = dLand(),
          bands = [25, 50, 100, 200],
          r = rasterOf(i => TERRA[4 - d3.bisect(bands, d[i])]);
        I.setMarks({
          raster: { ...r, alpha: 0.8 },
          legend: legendBands([...TERRA].reverse(), ['under 25 km', '25–50', '50–100', '100–200', '200 km or more']),
        });
        I.home();
        const a = areaWhere(i => d[i] <= 50).a;
        return `<p>${Math.round((a / Hp().TOTAL) * 100)}% of India’s land lies within 50 km of a land border with another country (sea coasts not counted).</p>`;
      },
    ],
    [
      'people',
      'People near the land border',
      async () => {
        const b = await borderPeople(50);
        if (!b) return '<p class="note">Census data did not load.</p>';
        const d = dLand(),
          r = rasterOf(i => (d[i] <= 50 ? '#b4552f' : null));
        I.setMarks({ raster: { ...r, alpha: 0.7 }, legend: [['#b4552f', 'Within 50 km of a land border', 'area']] });
        I.home();
        return `<p>About ${(b.near / 1e6).toFixed(0)} million people (${((b.near / b.all) * 100).toFixed(0)}% of India in 2011) lived within 50 km of a land border with another country.</p><div class="bars">${b.by
          .slice(0, 10)
          .map(
            ([id, v]) =>
              `<div><span>${esc(nm(id))}</span><s style="width:${(v / b.by[0][1]) * 100}%;background:#b4552f"></s><b>${(v / 1e6).toFixed(1)} m</b></div>`,
          )
          .join('')}</div><p class="note">Estimated: each district’s 2011 population spread evenly over its land on this map.</p>`;
      },
    ],
    [
      'low',
      'Low coastal land',
      async () => {
        const a = areaWhere(i => D.E[i] < 28),
          r = rasterOf(i => (D.E[i] < 28 ? '#3f74b3' : null));
        I.setMarks({ raster: { ...r, alpha: 0.75 }, legend: [['#3f74b3', 'Lowest height step (under ~28 m)', 'area']] });
        I.home();
        return `<p>About ${r100(a.a)} km² of India sits in this map’s lowest height step, under about 28 m: the Sundarbans and Ganga delta, the Rann of Kutch, the Kerala backwaters and the east coast deltas. Most exposed to storm surges and sea-level rise; the grid can’t show the first few metres.</p><div class="bars">${a.by
          .slice(0, 8)
          .map(
            ([id, v]) =>
              `<div><span>${esc(nm(id))}</span><s style="width:${(v / a.by[0][1]) * 100}%;background:#3f74b3"></s><b>${r100(v)}</b></div>`,
          )
          .join('')}</div><p class="lbl" style="margin-top:6px">Try Tools → Rising water for any level.</p>`;
      },
    ],
    [
      'dry',
      'Where the water goes',
      async () => {
        const a6 = areaWhere(i => D.DSEA[i] === 6),
          a7 = areaWhere(i => D.DSEA[i] === 7),
          r = rasterOf(i => (D.DSEA[i] === 6 ? '#b07408' : D.DSEA[i] === 7 ? '#8a4f9e' : null));
        I.setMarks({
          raster: { ...r, alpha: 0.75 },
          legend: [
            ['#b07408', 'Never reaches the sea', 'area'],
            ['#8a4f9e', 'Flows out across a land border', 'area'],
          ],
        });
        fitB(66, 24, 98, 37);
        return `<p>Rain on about ${r100(a6.a)} km² of India never reaches the sea: the high, cold lake basins of eastern Ladakh such as Pangong Tso, where water collects in salt lakes and evaporates.</p><p>Another ${r100(a7.a)} km² drains out of India across a land border, into Pakistan, Tibet or Myanmar, rather than to India's own coast.</p><p class="note">From this map's drainage model on its own outline; it shows where water flows, not how much rain falls.</p>`;
      },
    ],
    [
      'ghats',
      'Western Ghats rain wall',
      async () => {
        const la = 12.95,
          xs = d3.range(74.6, 80.31, 0.02),
          pr = xs.map(x => [x, Math.max(0, geo.sampleE(x, la))]),
          mx = d3.max(pr, p => p[1]),
          crest = pr.find(p => p[1] === mx);
        I.setMarks({
          paths: [
            {
              rings: [
                [
                  [74.6, la],
                  [80.3, la],
                ],
              ],
              color: '#b4432a',
              w: 2.4,
            },
          ],
          text: [
            [74.7, la + 0.15, 'West', '#b4432a'],
            [80.1, la + 0.15, 'East', '#b4432a'],
          ],
        });
        fitB(73.5, 10.5, 81, 15.5);
        const sx = d3.scaleLinear([74.6, 80.3], [8, 292]),
          sy = d3.scaleLinear([0, Math.max(1500, mx * 1.15)], [120, 10]);
        return `<svg class="xsec" viewBox="0 0 300 140" role="img" aria-label="Cross-section along ${la}°N"><path d="${d3.area(
          p => sx(p[0]),
          120,
          p => sy(p[1]),
        )(pr)}" fill="#e5cf91" stroke="#7a5634" stroke-width="1.2"/><line x1="8" x2="292" y1="120" y2="120" stroke="#2b2620"/>
          <text x="10" y="18" class="xl">← monsoon wind</text><text x="${sx(crest[0]) + 6}" y="${sy(mx) + 4}" class="xl">crest ${fmt(Math.round(mx / 10) * 10)} m</text><text x="10" y="136" class="xs">Mangaluru coast</text><text x="290" y="136" class="xs" text-anchor="end">Chennai side</text></svg>
        <p>A cut across the peninsula at ${la}°N. The south-west monsoon is forced up the Ghats, so the western slope gets heavy rain while the land beyond lies in a rain shadow; the big peninsular rivers rise near the crest and flow east.</p><p class="note">Heights from this map (~9 km averages).</p>`;
      },
    ],
    [
      'index',
      'Exposure score (a simple formula of my own)',
      async () => {
        I.home();
        return html_index();
      },
    ],
    [
      'all',
      'All ten places on one map',
      async () => {
        const at = [
          [88.4, 26.6],
          [92.5, 25.8],
          [77.6, 34.3],
          [84, 29.5],
          [77.2, 28.6],
          [70, 23.8],
          [92.7, 11.6],
          [72.5, 12],
          [91, 29.6],
          [79, 21.1],
        ];
        const SH = ['Siliguri', 'Northeast', 'Passes', 'Himalaya', 'Delhi', 'Kutch', 'Andamans', 'Seas', 'Rivers', 'Interior'];
        I.setMarks({ pts: at, text: at.map((p, k) => [...p, `${k + 1} ${SH[k]}`, '#2b2620']) });
        I.home();
        return `<p>Tap a number in the story to go to each place.</p>`;
      },
    ],
  ];
  let W3 = { a: 50, b: 30, c: 20 };
  function html_index() {
    const ids = [...I.feat[0].keys()].filter(id => I.facts(0, id)),
      cen = id => d3.geoCentroid(I.feat[0].get(id)),
      far = Math.max(...ids.map(id => hav(P.delhi, cen(id))));
    const rows = ids
      .map(id => {
        const F = I.facts(0, id),
          A = Hp().abroadKm(nm(id)) / F.total,
          B = (F.coast || 0) / F.total,
          C = hav(P.delhi, cen(id)) / far,
          s = ((W3.a * A + W3.b * B + W3.c * C) / Math.max(1, W3.a + W3.b + W3.c)) * 100;
        return [id, s, A, B, C];
      })
      .sort((a, b) => b[1] - a[1]);
    const q = d3.scaleQuantile(
        rows.map(r => r[1]),
        TERRA,
      ),
      th = q.quantiles();
    I.setMarks({
      choro: { lay: 0, vals: rows.map(r => [r[0], q(r[1])]) },
      legend: TERRA.map((c, i) => [
        c,
        i === 0 ? `under ${th[0].toFixed(0)}` : i === 4 ? `${th[3].toFixed(0)}+` : `${th[i - 1].toFixed(0)}–${th[i].toFixed(0)}`,
        'area',
      ]),
    });
    const sl = (k, t) =>
      `<label class="wrow"><span>${t}</span><input type="range" min="0" max="100" value="${W3[k]}" data-w="${k}" aria-label="Weight for ${t}"><b>${W3[k]}</b></label>`;
    return `<p>A simple index, not an official one: <b>score = (a × share of border with other countries + b × share that is coast + c × distance from Delhi) ÷ (a + b + c)</b>, each part from 0 to 1.</p>${sl('a', 'a · foreign border')}${sl('b', 'b · coast')}${sl('c', 'c · far from Delhi')}
      <div class="bars">${rows
        .slice(0, 12)
        .map(
          ([id, s]) =>
            `<div><span>${esc(nm(id))}</span><s style="width:${(s / rows[0][1]) * 100}%;background:${q(s)}"></s><b>${s.toFixed(0)}</b></div>`,
        )
        .join('')}</div><p class="note">Border and coast lengths measured on this map’s lines.</p>`;
  }

  // ---- panel
  function save() {
    saved ??= { ter: I.terrain.state.style, defacto: I.layers.defacto };
  }
  function restore() {
    if (!saved) return;
    if (I.layers.defacto !== saved.defacto) I.setLayer('defacto', saved.defacto);
    saved = null;
  }
  function html() {
    return `<p class="qtext">Ten places that shape how exposed or protected India is, plus overlays measured on this map.</p>
      <div class="lnums" role="group" aria-label="Places">${PLACES.map((p, k) => `<button data-s="${k}" aria-pressed="${k === step}" title="${esc(p.t)}">${k + 1}</button>`).join('')}</div>
      <div id="lensBody" aria-live="polite"></div><p class="lbl">Overlays</p><div class="lover">${OVER.map(([k, t]) => `<button class="pill" data-o="${k}" aria-pressed="${k === over}">${t}</button>`).join('')}</div>
      <p class="note">Physical geography and public facts; disputed areas follow this map’s outline. Lengths and areas are measured on simplified lines and a ~9 km grid.</p>`;
  }
  async function show(k) {
    restore();
    step = k;
    over = null;
    refreshBtns();
    const p = PLACES[k],
      body = $('lensBody');
    body.innerHTML = '<p class="note">Measuring…</p>';
    await new Promise(r => setTimeout(r, 20));
    body.innerHTML = `<div class="tour"><p class="sk">${k + 1} / ${PLACES.length} · ${esc(p.tag)}</p><h4>${esc(p.t)}</h4>${p.go()}<div class="row"><button class="pill" id="lPrev"${k ? '' : ' disabled'}>‹ Back</button><button class="pill dark" id="lNext">${k < PLACES.length - 1 ? 'Next ›' : 'Finish'}</button></div></div>`;
    $('lPrev').onclick = () => show(k - 1);
    $('lNext').onclick = () =>
      k < PLACES.length - 1 ? show(k + 1) : (restore(), (step = -1), refreshBtns(), I.setMarks(null), I.home(), (body.innerHTML = ''));
  }
  async function overlay(k) {
    restore();
    over = k;
    step = -1;
    refreshBtns();
    const body = $('lensBody'),
      o = OVER.find(x => x[0] === k);
    body.innerHTML = '<p class="note">Measuring…</p>';
    await new Promise(r => setTimeout(r, 20));
    body.innerHTML = `<div class="tour"><h4>${esc(o[1])}</h4>${await o[2]()}</div>`;
    if (k === 'index') bindIndex();
  }
  function bindIndex() {
    panel.querySelectorAll('[data-w]').forEach(
      r =>
        (r.oninput = () => {
          W3[r.dataset.w] = +r.value;
          r.nextElementSibling.textContent = r.value;
          clearTimeout(bindIndex.t);
          bindIndex.t = setTimeout(async () => {
            const keep = document.activeElement?.dataset?.w;
            $('lensBody').querySelector('.tour').innerHTML = `<h4>Exposure score (a simple formula of my own)</h4>${html_index()}`;
            bindIndex();
            if (keep) panel.querySelector(`[data-w=${keep}]`)?.focus();
          }, 120);
        }),
    );
  }
  function refreshBtns() {
    panel?.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === step));
    panel?.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === over));
  }
  return {
    mount(el) {
      panel = el;
      el.insertAdjacentHTML('beforeend', `<div class="lensbox">${html()}</div>`);
      el.querySelectorAll('[data-s]').forEach(b => (b.onclick = () => show(+b.dataset.s)));
      el.querySelectorAll('[data-o]').forEach(b => (b.onclick = () => overlay(b.dataset.o)));
      if (step >= 0) show(step);
      else if (over) overlay(over);
    },
    stop() {
      if (!panel) return;
      restore();
      panel = null;
    },
    show,
    overlay,
    places: PLACES.map(p => p.t),
  };
}
