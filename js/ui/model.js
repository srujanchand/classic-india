// The paper model: one state cut from sheets of paper, one sheet per step in height, with rivers, forests, towns and temples on top.
// It builds itself sheet by sheet, then you can turn it, move the sun through a day, change the season and visit places.
// The sheets are contour lines of the same heights the map uses (averages over about 9 km), with published summits put back in.
import { esc } from '../core/stats.js';
import { sunPos, snowLine } from '../core/sun.js';
import { MODELS, SEASONS } from '../core/models.js';
import { landmarks } from './landmarks.js';

const HOUSE = ['#c96a4a', '#b9573f', '#d98a5e', '#5f7f95', '#8a9a7a'],
  KIND = { temple: 'Temple', town: 'Town', peak: 'Mountain', park: 'National park', flowers: 'Meadow', dam: 'Dam', meet: 'Where two rivers meet', hills: 'Hill country', water: 'Backwaters', falls: 'Waterfall', beach: 'Beach', fort: 'Fort', monument: 'Monument', church: 'Church', lake: 'Lake', monastery: 'Monastery', pass: 'Mountain pass', palace: 'Palace', stupa: 'Stupa', bridge: 'Bridge', observatory: 'Observatory', garden: 'Garden', island: 'River island', festival: 'Festival', mosque: 'Shrine', gate: 'Gateway', railway: 'Railway', delta: 'Mangrove forest' },
  EXT = 100, // the longer side of the state, in scene units
  BASE = 2.4;
const GROUND = [
  [0, '#b9cf97'],
  [350, '#a3c388'],
  [900, '#8bb277'],
  [1700, '#7da673'],
  [2600, '#93af80'],
  [3300, '#c3c194'],
  [3900, '#d6c4a2'],
  [4700, '#c9b7a3'],
  [5500, '#b9aea6'],
];
const ICON = {
  back: '<path d="M14.5 5 7.5 12l7 7"/>',
  share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 12v7h14v-7"/>',
  again: '<path d="M12 4 3.5 8.5 12 13l8.5-4.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.7v.1"/>',
  spring: '<path d="M12 13.5V21M12 18c-2.8 0-4.6-1.2-5-3.4M12 19c2.6 0 4.2-1 4.8-3"/><g fill="#e0554d" stroke="none"><circle cx="12" cy="5.4" r="2.7"/><circle cx="8.8" cy="8" r="2.7"/><circle cx="15.2" cy="8" r="2.7"/><circle cx="10.2" cy="11.4" r="2.7"/><circle cx="13.8" cy="11.4" r="2.7"/></g><circle cx="12" cy="8.7" r="1.7" fill="#ffd9a0" stroke="none"/>',
  monsoon: '<path d="M7 14.5a4 4 0 0 1 .3-8 5.2 5.2 0 0 1 9.9 1.2 3.5 3.5 0 0 1-.2 6.8z" fill="#c9d6e3" stroke="#6f88a3"/><path d="M8.5 17.5 7.6 20M12.4 17.5l-.9 2.5M16.3 17.5l-.9 2.5" stroke="#3c86c4"/>',
  autumn: '<path d="M5 19C4 10 9 4.5 19.5 4.5 20 14.5 14.5 20 7 17.5" fill="#e29a3b" stroke="#a9641c"/><path d="M4 20.500C7.5 15 11 11.5 15 9" stroke="#a9641c"/>',
  winter: '<path d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9M9.7 4.7 12 7l2.3-2.300M9.7 19.3 12 17l2.3 2.3" stroke="#4a90c8"/>',
  sun: '<circle cx="12" cy="12" r="4.2" fill="#ffc83d" stroke="#d99a1c"/><path d="M12 2.8v2.600M12 18.600v2.600M2.800 12h2.600M18.600 12h2.600M5.500 5.500l1.800 1.800M16.700 16.700l1.800 1.800M18.500 5.500l-1.800 1.800M7.300 16.700l-1.800 1.800" stroke="#d99a1c"/>',
  bloom: '<g fill="#ffc21f" stroke="#d98f12" stroke-width="1"><circle cx="12" cy="6.500" r="3"/><circle cx="17.200" cy="10.300" r="3"/><circle cx="15.200" cy="16.400" r="3"/><circle cx="8.800" cy="16.400" r="3"/><circle cx="6.800" cy="10.300" r="3"/></g><circle cx="12" cy="12" r="2.700" fill="#e0554d" stroke="none"/>',
  mist: '<circle cx="12" cy="8.500" r="3.600" fill="#ffe3a1" stroke="#d9a94e"/><path d="M3.500 14.500h17M6 18h12M9 21.200h6" stroke="#7ba6c4"/>',
  sky: '<path d="M7 17.500a4 4 0 0 1 .3-8 5.2 5.2 0 0 1 9.9 1.2 3.5 3.5 0 0 1-.2 6.800z"/>',
};
const svg = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

export function createModel(app) {
  const d3 = window.d3,
    $ = id => document.getElementById(id),
    calm = matchMedia('(prefers-reduced-motion: reduce)');
  let T = null, // three.js
    R = null,
    M = null, // the model on screen
    L3 = null, // landmark shapes
    host = null,
    raf = 0,
    back = null;
  const o = { key: 'uttarakhand', time: 570, season: 'autumn', sky: true, place: null };
  const orb = { th: -24, ph: 40, d: 200, x: 0, y: 4, z: 0 },
    vel = { th: 0, ph: 0 };
  let lite = false,
    ratio = 1,
    glideT = null,
    dayT = null;

  // ---------- small helpers
  const rnd = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3),
    seasons = (key = o.key) => MODELS[key].seasons || SEASONS,
    rise = () => M?.cfg.rise || 21, // height of the tallest summit, in scene units
    smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));
  const segDist = (px, py, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
  };
  const idsOf = cfg => (cfg.states || [cfg.state]).map(n => app.D.names.indexOf(n) + 1);
  const breathe = () => new Promise(r => setTimeout(r, 0));
  function blur(src, w, h, r) {
    // three box blurs, close to a Gaussian
    let a = Float32Array.from(src),
      b = new Float32Array(src.length);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) {
        let s = 0;
        for (let x = -r; x <= r; x++) s += a[y * w + clamp(x, 0, w - 1)];
        for (let x = 0; x < w; x++) {
          b[y * w + x] = s / (2 * r + 1);
          s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x];
        for (let y = 0; y < h; y++) {
          a[y * w + x] = s / (2 * r + 1);
          s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
        }
      }
    }
    return a;
  }

  // ---------- the land: heights, sheets and what is painted on them
  async function shape(cfg, extra) {
    await app.sr.load(0);
    const RISE = cfg.rise || 21,
      SHEETS = cfg.sheets || 24,
      PW = cfg.power || 0.72,
      ids = idsOf(cfg),
      rings = ids.flatMap(id => {
        const g = app.inspect.feat[0].get(id).geometry;
        return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
      }),
      // several states together: only the outer line is cut, and the borders between them are drawn on top
      own = new Set(ids),
      has = g => own.has(g.properties.id),
      outer = ids.length > 1 ? app.topo.mesh('states', (a, b) => (a === b ? has(a) : has(a) !== has(b))) : rings,
      inner = ids.length > 1 ? app.topo.mesh('states', (a, b) => a !== b && has(a) && has(b)) : [],
      xs = rings.flat().map(p => p[0]),
      ys = rings.flat().map(p => p[1]),
      lo0 = d3.min(xs), lo1 = d3.max(xs), la0 = d3.min(ys), la1 = d3.max(ys),
      cl = (lo0 + lo1) / 2,
      cb = (la0 + la1) / 2,
      kx = Math.cos((cb * Math.PI) / 180),
      km = 111.32 * Math.max((lo1 - lo0) * kx, la1 - la0),
      S = EXT / km, // scene units per km
      X = lo => (lo - cl) * 111.32 * kx * S,
      Z = la => (cb - la) * 111.32 * S,
      hw = ((lo1 - lo0) / 2) * 111.32 * kx * S + 1.5,
      hh = ((la1 - la0) / 2) * 111.32 * S + 1.5,
      N = lite ? 300 : 420,
      cell = (2 * Math.max(hw, hh)) / N,
      W = Math.ceil((2 * hw) / cell),
      H = Math.ceil((2 * hh) / cell),
      px = x => (x + hw) / cell,
      pz = z => (z + hh) / cell,
      lon = i => cl + ((i + 0.5) * cell - hw) / (111.32 * kx * S),
      lat = j => cb - ((j + 0.5) * cell - hh) / (111.32 * S);
    // distance to the state outline, exact close to the line, so the paper is cut along the true border
    const sd = new Float32Array(W * H).fill(4),
      inside = new Uint8Array(W * H),
      cells = r => r.map(p => [px(X(p[0])), pz(Z(p[1]))]),
      R2 = rings.map(cells);
    for (const r of ids.length > 1 ? outer.map(cells) : R2)
      for (let i = 0; i + 1 < r.length; i++) {
        const a = r[i],
          b = r[i + 1];
        for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - 4)); y <= Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + 4)); y++)
          for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - 4)); x <= Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + 4)); x++) {
            const d = segDist(x + 0.5, y + 0.5, a, b);
            if (d < sd[y * W + x]) sd[y * W + x] = d;
          }
      }
    for (let y = 0; y < H; y++) {
      const c = [];
      for (const r of R2)
        for (let i = 0; i + 1 < r.length; i++) {
          const a = r[i],
            b = r[i + 1];
          if (a[1] > y + 0.5 !== b[1] > y + 0.5) c.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      c.sort((p, q) => p - q);
      for (let k = 0; k + 1 < c.length; k += 2) for (let x = Math.max(0, Math.ceil(c[k] - 0.5)); x <= Math.min(W - 1, c[k + 1] - 0.5); x++) inside[y * W + x] = 1;
    }
    for (let i = 0; i < W * H; i++) if (!inside[i]) sd[i] = -sd[i];
    await breathe();
    // heights: the map's own surface, softened a little, with the river valleys and the published summits put back
    let E = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) E[y * W + x] = Math.max(0, app.hires.sample(lon(x), lat(y)) || 0);
    E = blur(E, W, H, Math.max(1, Math.round((1.1 * S) / cell)));
    const lines = extra.rivers.map(r => ({ ...r, q: r.p.map(p => [px(X(p[0])), pz(Z(p[1]))]) })),
      near = (pts, rad, f) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i],
            b = pts[i + 1];
          for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - rad)); y <= Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + rad)); y++)
            for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - rad)); x <= Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + rad)); x++) f(y * W + x, segDist(x + 0.5, y + 0.5, a, b));
        }
      };
    const kmc = S / cell, // cells per km
      rd = new Float32Array(W * H).fill(99);
    for (const l of lines) near(l.q, 9 * kmc, (i, d) => (rd[i] = Math.min(rd[i], d / kmc)));
    for (let i = 0; i < W * H; i++) if (rd[i] < 9) E[i] -= Math.min(cfg.carve || 650, Math.max(0, E[i] - (cfg.carve ? 60 : 400)) * 0.36) * Math.exp(-((rd[i] / 3) ** 2));
    for (const [lo, la, h] of cfg.peaks) {
      const cx = px(X(lo)),
        cy = pz(Z(la)),
        r = (13 / Math.sqrt(cfg.slope || 1)) * kmc;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) {
          const an = cfg.ridges ? Math.atan2(y + 0.5 - cy, x + 0.5 - cx) : 0, // ridges, so that a summit is not a plain cone
            d = (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / kmc) * (cfg.ridges ? 1 + cfg.ridges * (Math.sin(an * 3 + h) + 0.55 * Math.sin(an * 5 + h * 0.7)) : 1),
            v = h - (60 * d + 300 * Math.pow(d, 0.85)) * (cfg.slope || 1);
          if (v > E[y * W + x]) E[y * W + x] = v;
        }
    }
    let mn = 1e9,
      mx = 0;
    for (let i = 0; i < W * H; i++) if (inside[i]) ((mn = Math.min(mn, E[i])), (mx = Math.max(mx, E[i])));
    if (cfg.floor) mn = Math.max(mn, cfg.floor); // the few valleys below this lie flat on the lowest sheet
    const fmax = Math.pow(mx - mn, PW),
      f = h => (Math.pow(Math.max(0, h - mn), PW) / fmax) * SHEETS, // height as a number of sheets
      metres = k => mn + Math.pow((k / SHEETS) * fmax, 1 / PW),
      F = E.map(f),
      K = new Int8Array(W * H).map((_, i) => (inside[i] ? clamp(Math.floor(F[i]), 0, SHEETS - 1) : -1)),
      step = RISE / SHEETS;
    await breathe();
    // sheet k covers everything at or above step k
    const sheets = [],
      con = d3.contours().size([W, H]).thresholds([0]),
      fld = new Float64Array(W * H);
    for (let k = 0; k < SHEETS; k++) {
      for (let i = 0; i < W * H; i++) fld[i] = k ? Math.min((F[i] - k) * 6, sd[i]) : sd[i];
      const polys = con(fld)[0]
        .coordinates.map(p => p.filter((r, i) => Math.abs(d3.polygonArea(r)) > (i ? 5 : 9)))
        .filter(p => p.length);
      if (polys.length) sheets.push({ k, polys, m: metres(k + 0.5) });
      if (k % 6 === 5) await breathe();
    }
    // painted layer: R soft shadow and paper grain, G rivers and lakes, B ice, A lamp glow around towns
    const lit = new Float32Array(W * H).map((_, i) => Math.max(0, K[i])),
      b1 = blur(lit, W, H, Math.max(1, Math.round(0.45 / cell))),
      b2 = blur(lit, W, H, Math.max(2, Math.round(1.5 / cell))),
      grain = rnd(7),
      tx = new Uint8Array(W * H * 4);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.lineCap = c.lineJoin = 'round';
    const curve = d3.line().curve(d3.curveCatmullRom).context(c);
    c.fillStyle = '#00f';
    for (const r of extra.glaciers) {
      c.beginPath();
      r.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](px(X(p[0])), pz(Z(p[1]))));
      c.fill();
    }
    // fields and tea: small patches in the third channel, each with its own strength; tea runs in rows
    const patchy = rnd(11);
    for (const [lo, la, km, crop] of cfg.fields || []) {
      const cx = px(X(lo)),
        cy = pz(Z(la)),
        rad = km * kmc,
        tea = crop === 'tea',
        q = Math.max(3, (tea ? 1.5 : 1.75) / cell);
      c.save();
      for (let y = -rad; y < rad; y += q)
        for (let x = -rad; x < rad; x += q) {
          const jx = x + (patchy() - 0.5) * q * 0.3,
            jy = y + (patchy() - 0.5) * q * 0.3,
            d = Math.hypot(jx, jy) / rad;
          if (d > 1 || patchy() < 0.06 + Math.pow(d, 4) * 0.8) continue;
          const v = patchy() < 0.5 && !tea ? 150 : 250; // two crops
          c.fillStyle = `rgb(0,0,${v})`;
          c.save();
          c.translate(cx + jx, cy + jy);
          c.rotate(tea ? 0.5 : 0.2);
          if (tea) for (let k = 0; k < 2; k++) c.fillRect(-q * 0.48, -q * 0.46 + (k * q) / 2, q * 0.96, q * 0.34);
          else c.fillRect(-q * 0.44, -q * 0.44, q * 0.88, q * 0.88);
          c.restore();
        }
      c.restore();
    }
    c.fillStyle = c.strokeStyle = '#0f0';
    for (const r of extra.lakes) {
      c.beginPath();
      r.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](px(X(p[0])), pz(Z(p[1]))));
      c.fill();
    }
    for (const l of lines) {
      c.lineWidth = (l.w * 0.62) / cell;
      c.beginPath();
      curve(l.q);
      c.stroke();
    }
    for (const [w, pts] of cfg.waters || []) {
      c.lineWidth = w / cell;
      c.beginPath();
      curve(pts.map(p => [px(X(p[0])), pz(Z(p[1]))]));
      c.stroke();
    }
    const meadow = !cfg.fields && cfg.blooms?.[0]?.at, // no ice painted on the flower meadow
      [mx0, mz0] = meadow ? [px(X(meadow[0])), pz(Z(meadow[1]))] : [-1e4, -1e4],
      im = c.getImageData(0, 0, W, H).data,
      glow = new Float32Array(W * H);
    for (const [, lo, la, n] of cfg.towns) {
      const cx = px(X(lo)),
        cy = pz(Z(la)),
        r = (1.1 + 0.36 * Math.sqrt(n)) / cell;
      for (let y = Math.max(0, Math.floor(cy - 3 * r)); y <= Math.min(H - 1, cy + 3 * r); y++)
        for (let x = Math.max(0, Math.floor(cx - 3 * r)); x <= Math.min(W - 1, cx + 3 * r); x++) glow[y * W + x] += Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)) * 0.9;
    }
    for (let i = 0; i < W * H; i++) {
      const v = 1 - clamp((b1[i] - lit[i]) * 0.17, 0, 0.26) - clamp((b2[i] - lit[i]) * 0.07, 0, 0.2) + clamp((lit[i] - b2[i]) * 0.02, 0, 0.05);
      tx[i * 4] = clamp((v * 0.93 + (grain() - 0.5) * 0.035) * 235, 0, 255);
      tx[i * 4 + 1] = im[i * 4 + 1];
      tx[i * 4 + 2] = im[i * 4 + 2] * clamp((Math.hypot((i % W) - mx0, ((i / W) | 0) - mz0) * cell - 2.2) / 0.8, 0, 1);
      tx[i * 4 + 3] = clamp(glow[i], 0, 1) * 255;
    }
    // the sea: how far west the coast is on every row
    const west = new Float32Array(H).fill(NaN);
    if (cfg.sea === true) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside[y * W + x]) { west[y] = x; break; }
    // or how far south it is in every column, between two longitudes
    const south = new Float32Array(W).fill(NaN);
    if (cfg.sea?.south) for (let x = 0; x < W; x++) if (lon(x) > cfg.sea.south[0] && lon(x) < cfg.sea.south[1]) for (let y = H - 1; y >= 0 && lat(y) < cfg.sea.south[2]; y--) if (inside[y * W + x]) { south[x] = y; break; }
    const at = (x, z) => clamp(Math.floor(pz(z)), 0, H - 1) * W + clamp(Math.floor(px(x)), 0, W - 1);
    return {
      cfg, inner, W, H, cell, hw, hh, X, Z, sheets, step, tx, mn, mx, cl, cb, west, south, px, pz, S,
      at,
      ll: (x, z) => ({ lo: cl + x / (111.32 * kx * S), la: cb - z / (111.32 * S) }),
      top: (x, z) => (Math.max(0, K[at(x, z)]) + 1) * step, // the paper surface under a point
      elev: (x, z) => E[at(x, z)],
      ok: (x, z, m = 0.6) => inside[at(x, z)] && sd[at(x, z)] * cell > m,
      wet: (x, z) => tx[at(x, z) * 4 + 1] > 40 || rd[at(x, z)] * S < 0.5,
      river: (x, z) => rd[at(x, z)], // km to the nearest river, up to 9
      ice: (x, z) => !cfg.fields && tx[at(x, z) * 4 + 2] > 100,
      field: (x, z) => !!cfg.fields && tx[at(x, z) * 4 + 2] > 60,
      // is the paper flat for r units around? then nothing stands half in the air
      flat: (x, z, r) => {
        const k = K[at(x, z)];
        return K[at(x + r, z)] === k && K[at(x - r, z)] === k && K[at(x, z + r)] === k && K[at(x, z - r)] === k;
      },
      toCell: p => [p[0] * cell - hw, p[1] * cell - hh],
    };
  }

  // ---------- geometry
  function sheetGeometry(P, polys, y0, y1) {
    const pos = [],
      nor = [],
      uv = [],
      top = [],
      idx = [];
    const put = (x, y, z, nx, ny, nz, t) => {
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
      uv.push((x + P.hw) / (P.W * P.cell), (z + P.hh) / (P.H * P.cell));
      top.push(t);
      return pos.length / 3 - 1;
    };
    for (const poly of polys) {
      const rs = poly.map(r => r.slice(0, -1).map(P.toCell)),
        v2 = rs.map(r => r.map(p => new T.Vector2(p[0], p[1]))),
        flat = rs.flat(),
        i0 = pos.length / 3;
      for (const p of flat) put(p[0], y1, p[1], 0, 1, 0, 1);
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(v2[0], v2.slice(1))) {
        // keep every triangle facing up
        const A = flat[a],
          B = flat[b],
          C = flat[c],
          s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        s > 0 ? idx.push(i0 + a, i0 + c, i0 + b) : idx.push(i0 + a, i0 + b, i0 + c);
      }
      rs.forEach((r, ri) => {
        const n = r.length,
          out = (d3.polygonArea(r) > 0 ? 1 : -1) * (ri ? -1 : 1),
          nm = r.map((p, i) => {
            const a = r[(i + n - 1) % n],
              b = r[(i + 1) % n],
              dx = b[0] - a[0],
              dy = b[1] - a[1],
              l = Math.hypot(dx, dy) || 1;
            return [(-dy / l) * out, (dx / l) * out];
          }),
          j0 = pos.length / 3;
        r.forEach((p, i) => {
          put(p[0], y1, p[1], nm[i][0], 0, nm[i][1], 0);
          put(p[0], y0, p[1], nm[i][0], 0, nm[i][1], 0);
        });
        for (let i = 0; i < n; i++) {
          const a = j0 + i * 2,
            b = j0 + ((i + 1) % n) * 2;
          out > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('aTop', new T.Float32BufferAttribute(top, 1));
    g.setIndex(idx);
    return g;
  }
  // joins simple shapes into one, each with its own colour
  function join(list) {
    const pos = [],
      nor = [],
      col = [];
    for (const [g0, colour, mat] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      if (mat) g.applyMatrix4(mat);
      g.computeVertexNormals();
      const c = new T.Color(colour);
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return g;
  }
  const mv = (x, y, z, s = 1, sy = s, sz = s, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(s, sy, sz));

  // ---------- the paper: one material per sheet, with shared settings for season, night and water
  const U = {};
  function paper(sheet) {
    const m = new T.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
    m.userData.m = sheet.m;
    const u = (m.userData.u = { uElev: { value: sheet.m } });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTop; varying float vTop; varying vec2 vP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTop = aTop; vP = uv;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uPaint; uniform float uElev, uSnow, uNight, uFlow, uIce, uFieldK, uSide; uniform vec3 uRiver, uField, uField2; varying float vTop; varying vec2 vP;
          float h21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec4 pt = texture2D(uPaint, vP);
          float n = vn(vP * 26.) * .65 + vn(vP * 70.) * .35;
          float snow = smoothstep(-.5, .5, (uElev - uSnow) / 700. + (n - .5) * 1.5);
          float ice = pt.b * step(2600., uElev) * uIce;
          vec3 topc = mix(diffuseColor.rgb, vec3(.955, .967, .98), max(snow, ice * .92));
          topc = mix(topc, mix(uField, uField2, smoothstep(.68, .74, pt.b)), smoothstep(.3, .5, pt.b) * uFieldK);
          float river = smoothstep(.25, .62, pt.g) * step(uFlow, uElev);
          topc = mix(topc, uRiver, river * (1. - snow * .35));
          topc *= pt.r / .86;
          vec3 side = mix(mix(diffuseColor.rgb, vec3(.98, .965, .93), uSide), vec3(.97, .975, .985), snow);
          diffuseColor.rgb = mix(side, topc, vTop);`,
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .60, .24) * pt.a * uNight * .55 * vTop;`);
    };
    m.customProgramCacheKey = () => 'paper-sheet';
    return m;
  }

  // ---------- trees, houses, temples, clouds
  function trees(P, random) {
    const kinds = P.cfg.trees,
      noise = blur(new Float32Array(P.W * P.H).map(() => random()), P.W, P.H, Math.max(2, Math.round(2.2 / P.cell))),
      want = lite ? 1300 : 3000,
      lists = kinds.map(() => []);
    let got = 0;
    for (let n = 0; n < want * (P.cfg.tries || 14) && got < want; n++) {
      const x = (random() * 2 - 1) * P.hw,
        z = (random() * 2 - 1) * P.hh;
      if (!P.ok(x, z, P.cfg.edge || 0.7) || P.wet(x, z) || P.ice(x, z) || busy(P, x, z) || P.tx[P.at(x, z) * 4 + 3] > 70 || !P.flat(x, z, P.cfg.flat || (P.cfg.sea ? 0.14 : 0.26))) continue;
      const e = P.elev(x, z) + (random() - 0.5) * 300,
        patch = smooth(0.485, 0.53, noise[P.at(x, z)]);
      if (P.field(x, z) && n % 6) continue; // fields stay open, with a few trees along the edges
      const c = P.ll(x, z);
      const near = P.river(x, z);
      if (random() > P.cfg.dens(e, patch, c, near)) continue;
      const pick = random();
      got++;
      lists[kinds.findIndex(k => k.pick(e, pick, c, near))].push({ x, z, y: P.top(x, z), e, s: (0.72 + random() * 0.6) * (P.cfg.grow || 1), r: random() * 6.28, q: random(), w: random() });
    }
    const make = (k, L) => {
      const m = new T.InstancedMesh(L3.tree(k.g), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: T.DoubleSide }), Math.max(1, L.length));
      m.castShadow = true;
      m.receiveShadow = !lite;
      m.userData.L = L;
      m.frustumCulled = false;
      return m;
    };
    return kinds.map((k, i) => make(k, lists[i]));
  }
  const snowAt = k => seasons()[k].snow || snowLine(M.P.cb, seasons()[k].month); // metres
  function treeColour(kind, t) {
    const s = o.season,
      pick = a => a[Math.floor(t.q * a.length)];
    if (snowAt(s) < t.e - 250) return pick(['#e8eef1', '#dfe8ea', '#cfdcd9']);
    if (kind.bloom?.season === s && t.e >= kind.bloom.from && t.w < kind.bloom.share) return pick(kind.bloom.col);
    return pick(kind.col[s]);
  }
  function houses(P, random) {
    const w = 0.42,
      d = 0.34,
      h = 0.26,
      roof = new T.BufferGeometry(),
      a = [-w / 2 - 0.05, h, -d / 2 - 0.04],
      b = [w / 2 + 0.05, h, -d / 2 - 0.04],
      c = [w / 2 + 0.05, h, d / 2 + 0.04],
      e = [-w / 2 - 0.05, h, d / 2 + 0.04],
      p = [-w / 2 - 0.05, h + 0.2, 0],
      q = [w / 2 + 0.05, h + 0.2, 0];
    roof.setAttribute('position', new T.Float32BufferAttribute([e, c, q, e, q, p, b, a, p, b, p, q, a, e, p, c, b, q].flat(), 3));
    const wall = new T.BoxGeometry(w, h, d).toNonIndexed();
    wall.translate(0, h / 2, 0);
    const win = join([-0.11, 0.09].flatMap(x => [1, -1].map(s => [new T.BoxGeometry(0.075, 0.1, 0.012), '#ffffff', mv(x, h * 0.52, (s * d) / 2)])));
    const L = [];
    for (const [, lo, la, n] of P.cfg.towns) {
      const x0 = P.X(lo),
        z0 = P.Z(la),
        r = 0.9 + 0.42 * Math.sqrt(n),
        mine = [];
      for (let t = 0; t < n * 40 && mine.length < (lite ? n * 0.7 : n); t++) {
        const an = random() * 6.283,
          rr = Math.sqrt(random()) * r * (1 + t / (n * 26)),
          x = x0 + Math.cos(an) * rr,
          z = z0 + Math.sin(an) * rr;
        if (!P.ok(x, z, 0.5) || P.wet(x, z) || P.elev(x, z) > (P.cfg.homes || 1e4) || busy(P, x, z) || !P.flat(x, z, 0.24) || mine.some(m => Math.hypot(m.x - x, m.z - z) < 0.56)) continue;
        mine.push({ x, z, y: P.top(x, z), s: 0.85 + random() * 0.5, r: Math.floor(random() * 4) * 1.5708 + (random() - 0.5) * 0.5, q: random(), e: P.elev(x, z) });
      }
      L.push(...mine);
    }
    const make = (g, m, shadow) => {
      const k = new T.InstancedMesh(g, m, L.length);
      k.castShadow = shadow;
      k.receiveShadow = shadow;
      k.userData.L = L;
      k.frustumCulled = false;
      return k;
    };
    roof.computeVertexNormals();
    const W = make(wall, new T.MeshStandardMaterial({ color: '#fbf6ec', roughness: 0.95 }), true),
      Rf = make(roof, new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true, side: T.DoubleSide }), true),
      Wi = make(win, new T.MeshStandardMaterial({ color: '#6f7d8c', emissive: '#ffbb55', emissiveIntensity: 0, roughness: 0.6 }), false),
      col = new T.Color();
    L.forEach((t, i) => Rf.setColorAt(i, col.set((P.cfg.roofs || HOUSE)[Math.floor(t.q * 5)])));
    return [W, Rf, Wi];
  }
  const artOf = p => p.art || (p.kind === 'falls' ? 'falls' : '');
  // where a place stands: a landmark near the edge moves the shortest way inland, until its whole base is on the paper
  function spot(P, p) {
    if (P.spots?.has(p.k)) return P.spots.get(p.k);
    const x0 = P.X(p.lo) + (p.off?.[0] || 0),
      z0 = P.Z(p.la) + (p.off?.[1] || 0),
      base = (P.cfg.art || 1.15) * 1.05,
      whole = (x, z) => [0, 1, 2, 3, 4, 5, 6, 7].every(i => P.ok(x + Math.cos(i * 0.785) * base, z + Math.sin(i * 0.785) * base, 0.05));
    let at = [x0, z0];
    if (P.cfg.art && artOf(p) && p.kind !== 'dam' && !whole(x0, z0))
      search: for (let r = 0.2; r < 5; r += 0.2)
        for (let a = 0; a < 6.28; a += 0.26)
          if (whole(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r)) {
            at = [x0 + Math.cos(a) * r, z0 + Math.sin(a) * r];
            break search;
          }
    if (P.cfg.art && p.kind === 'peak') {
      // a summit on the border: stand on the highest paper close by
      let best = P.ok(x0, z0, 0.3) ? P.top(x0, z0) : -1;
      for (let r = 0.3; r < 2.5; r += 0.3)
        for (let a = 0; a < 6.28; a += 0.4) {
          const x = x0 + Math.cos(a) * r,
            z = z0 + Math.sin(a) * r;
          if (P.ok(x, z, 0.3) && P.top(x, z) > best + 0.01) ((best = P.top(x, z)), (at = [x, z]));
        }
    }
    (P.spots ||= new Map()).set(p.k, at);
    return at;
  }
  // nothing else grows where a landmark or a flower tower stands
  function busy(P, x, z) {
    if (!P.cfg.art) return false;
    P.keep ||= [
      ...P.cfg.places.filter(artOf).map(p => {
        const [a, b] = spot(P, p),
          t = ((P.cfg.view.wide[0] + 17) * Math.PI) / 180; // a little more room in front
        return [a + Math.sin(t) * 0.5, b + Math.cos(t) * 0.5, 1.3 * P.cfg.art];
      }),
      ...(P.cfg.towers?.at || []).map(q => [P.X(q[0]), P.Z(q[1]), 1.1]),
    ];
    return P.keep.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2]);
  }
  function temples(P) {
    const g = new T.Group(),
      stone = (M.stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: T.DoubleSide, emissive: '#ffc07a', emissiveIntensity: 0 })),
      plain = stone.clone(),
      flagG = new T.BufferGeometry(),
      turn = ((P.cfg.view?.wide[0] ?? -22) * Math.PI) / 180, // landmarks face the first view
      made = {};
    flagG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.55, -0.14, 0, 0, -0.3, 0], 3));
    flagG.computeVertexNormals();
    const flagM = new T.MeshStandardMaterial({ color: '#f0483e', side: T.DoubleSide, roughness: 0.8 });
    for (const p of P.cfg.places) {
      const art = artOf(p);
      if (!art) continue;
      const t = new T.Group(),
        m = new T.Mesh((made[art] ||= L3.art(art)), p.kind === 'dam' || p.kind === 'falls' ? plain : stone),
        [x, z] = spot(P, p);
      m.castShadow = m.receiveShadow = true;
      t.add(m);
      if (art === 'shrine') {
        const f = new T.Mesh(flagG, flagM);
        f.position.set(0.11, 2.46, 0);
        t.add(f);
      }
      if (art === 'lighthouse') {
        // the lamp turns after dark
        const cone = new T.ConeGeometry(1.5, 13, 20, 6, true),
          far = cone.attributes.uv,
          fade = new Float32Array(far.count * 3).map((_, i) => Math.pow(far.getY((i / 3) | 0), 1.6)); // the light thins out with distance
        cone.setAttribute('color', new T.BufferAttribute(fade, 3));
        cone.translate(0, -6.5, 0).rotateZ(Math.PI / 2 + 0.03);
        const b = (M.beam = new T.Mesh(cone, new T.MeshBasicMaterial({ color: '#ffe6a3', vertexColors: true, blending: T.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })));
        b.position.y = 2.1;
        t.add(b);
      }
      t.position.set(x, P.top(x, z), z);
      t.rotation.y = art === 'shrine' ? 0.5 : turn + (p.turn ?? 0.3);
      t.userData.s = art === 'shrine' ? 1.05 : (p.size || 1) * (P.cfg.art || 1.15);
      t.scale.setScalar(t.userData.s);
      g.add(t);
    }
    return g;
  }
  // meadows and flower carpets, each for its own season
  function flowers(P, random) {
    return (P.cfg.blooms || []).map(b => {
      const x0 = P.X(b.at[0]),
        z0 = P.Z(b.at[1]),
        n = lite ? Math.round(b.n * 0.55) : b.n,
        m = new T.InstancedMesh(new T.IcosahedronGeometry(0.1, 0), new T.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), n),
        c = new T.Color(),
        y0 = P.top(x0, z0);
      m.userData = { L: [], season: b.season };
      for (let i = 0; i < n; i++) {
        const ring = b.ring && Math.floor(Math.sqrt(i / n) * b.col.length), // a pookalam: rings of one colour each
          a = b.ring ? i * 2.39996 : random() * 6.283,
          r = Math.sqrt(b.ring ? i / n : random()) * b.r,
          x = x0 + Math.cos(a) * r * (b.ring ? 1 : 1.3),
          z = z0 + Math.sin(a) * r;
        m.userData.L.push({ x, z, y: (b.ring ? y0 : P.top(x, z)) + 0.06, s: P.ok(x, z, 0.2) ? (b.ring ? 1.25 : 0.8 + random() * 0.8) : 0, r: 0, e: 9000 });
        m.setColorAt(i, c.set(b.col[b.ring ? ring : i % b.col.length]));
      }
      m.frustumCulled = false;
      return m;
    });
  }
  // the sea: three sheets of blue paper that follow the coast and rock slowly
  function sea(P) {
    const g = new T.Group();
    if (P.cfg.sea?.south) return southSea(P, g);
    if (!P.cfg.sea) return g;
    const rows = [...P.west].map((x, y) => [x, y]).filter(r => !Number.isNaN(r[0])),
      first = rows[0],
      end = rows.at(-1),
      soft = rows.map((r, i) => d3.mean(rows.slice(Math.max(0, i - 14), i + 15), q => q[0])),
      wave = rnd(5)() * 6;
    [[21, '#2f86ab', 0], [13.5, '#4fa6c4', 1], [6.5, '#86c9d6', 2], [1.5, '#f4e4bd', 3]].forEach(([w, colour, k]) => {
      const pts = [],
        cut = k * 5 - 8, // each sheet is a little shorter than the one below
        edge = i => soft[i] - (w * (0.93 + 0.07 * Math.sin(i / 19 + k)) + (Math.sin(i / 8 + wave + k * 2) * 0.55 + Math.sin(i / 23 + k) * 0.8) * Math.min(1, w / 6)) / P.cell;
      for (let i = 0; i < rows.length; i += 3) pts.push([edge(i), rows[i][1]]);
      const s0 = -cut / P.cell / 2,
        low = [];
      // round the southern tip
      for (let a = 0.15; a < 1.45; a += 0.1) low.push([end[0] + 3 / P.cell - (end[0] + 3 / P.cell - pts.at(-1)[0]) * Math.cos(a), end[1] + ((w * 0.42) / P.cell) * Math.sin(a) + s0 * 0]);
      const inner = [];
      for (let i = rows.length - 1; i >= 0; i -= 3) inner.push([Math.min(P.W - 3, rows[i][0] + 1.4 / P.cell), rows[i][1]]);
      const ring = [...pts, ...low, ...inner, [first[0] + 1.4 / P.cell, first[1] - 0.2]];
      if (d3.polygonArea(ring) < 0) ring.reverse();
      ring.push(ring[0]);
      const y1 = -BASE + 0.55 + k * 0.55 + (k > 2 ? 0.15 : 0),
        m = new T.Mesh(sheetGeometry(P, [[ring]], -BASE, y1), new T.MeshStandardMaterial({ color: colour, roughness: 0.75 }));
      m.receiveShadow = true;
      m.castShadow = true;
      m.userData = { k };
      g.add(m);
    });
    g.userData.y = -BASE + 0.55 * 3;
    return g;
  }
  // borders inside the model: small paper strips on the surface, white between states, red dashes for the lines of control
  function borders(P) {
    const L = [],
      walk = (l, dash) => {
        const q = l.map(p => [P.X(p[0]), P.Z(p[1])]),
          st = 0.3;
        let left = 0,
          n = 0;
        for (let i = 0; i + 1 < q.length; i++) {
          const [a, b] = [q[i], q[i + 1]],
            d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (; left < d; left += st, n++) {
            const x = a[0] + ((b[0] - a[0]) * left) / d,
              z = a[1] + ((b[1] - a[1]) * left) / d;
            if ((!dash || n % 5 < 3) && P.ok(x, z, 0.12)) L.push([x, P.top(x, z) + 0.02, z, -Math.atan2(b[1] - a[1], b[0] - a[0]), dash]);
          }
          left -= d;
        }
      };
    for (const l of P.inner) walk(l, 0);
    if (P.cfg.control) for (const [, g] of app.D.defacto) for (const l of typeof g[0][0] === 'number' ? [g] : g) walk(l, 1);
    const m = new T.InstancedMesh(new T.BoxGeometry(0.36, 0.05, 0.13), new T.MeshStandardMaterial({ roughness: 0.9 }), Math.max(1, L.length)),
      c = new T.Color();
    L.forEach(([x, y, z, ry, red], i) => {
      m.setMatrixAt(i, mv(x, y, z, 1, 1, 1, ry));
      m.setColorAt(i, c.set(red ? '#9a2e18' : '#fffdf4'));
    });
    m.count = L.length;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
  // the same paper sea along a southern coast
  function southSea(P, g) {
    const cols = [...P.south].map((y, x) => [x, y]).filter(r => !Number.isNaN(r[1])),
      soft = cols.map((r, i) => d3.max(cols.slice(Math.max(0, i - 10), i + 11), q => q[1])),
      n = cols.length,
      wave = rnd(5)() * 6;
    [[17, '#2f86ab', 0], [11, '#4fa6c4', 1], [5.6, '#86c9d6', 2], [1.1, '#e9dcb4', 3]].forEach(([w, colour, k]) => {
      const pts = [],
        wide = (w * 0.55) / P.cell;
      for (let i = 0; i < n; i += 3) {
        const t = i / (n - 1),
          bow = Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.45);
        pts.push([cols[i][0] + (t - 0.5) * 2 * wide, soft[i] + ((w * (0.35 + 0.65 * bow) + (Math.sin(i / 8 + wave + k * 2) * 0.5 + Math.sin(i / 21 + k) * 0.7) * Math.min(1, w / 6)) * 1) / P.cell]);
      }
      const inner = [];
      for (let i = n - 1; i >= 0; i -= 3) inner.push([cols[i][0], Math.max(3, cols[i][1] - 1.4 / P.cell)]);
      const ring = [...pts, ...inner];
      if (d3.polygonArea(ring) < 0) ring.reverse();
      ring.push(ring[0]);
      const m = new T.Mesh(sheetGeometry(P, [[ring]], -BASE, -BASE + 0.55 + k * 0.55 + (k > 2 ? 0.15 : 0)), new T.MeshStandardMaterial({ color: colour, roughness: 0.75 }));
      m.receiveShadow = m.castShadow = true;
      m.userData = { k };
      g.add(m);
    });
    return g;
  }
  // boats, elephants, boulders and flower towers
  function props(P, random) {
    const g = new T.Group(),
      cfg = P.cfg,
      mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: T.DoubleSide }),
      made = {},
      put = (k, x, y, z, ry, s, u = {}) => {
        const m = new T.Mesh((made[k] ||= L3.prop(k)), mat);
        m.castShadow = m.receiveShadow = true;
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.scale.setScalar(s);
        m.userData = { s, x, y, z, ph: random() * 6.28, ...u };
        g.add(m);
      };
    for (const [lo, la, ry] of cfg.houseboats || []) put('houseboat', P.X(lo), P.top(P.X(lo), P.Z(la)) + 0.02, P.Z(la), ry, 0.95, { float: 1 });
    for (const [lo, la, ry] of cfg.snakeboats?.at || []) put('snakeboat', P.X(lo), P.top(P.X(lo), P.Z(la)) + 0.02, P.Z(la), ry, 1.05, { float: 1, season: cfg.snakeboats.season });
    for (let i = 0; i < (cfg.sailboats || 0); i++) {
      const row = Math.round(P.H * (0.08 + (i / cfg.sailboats) * 0.88)),
        w = P.west[row],
        off = [9, 15, 5, 12, 17, 8, 13][i % 7];
      if (cfg.sea.south) {
        const cols = [...P.south].map((y, x) => [x, y]).filter(r => !Number.isNaN(r[1])),
          [x, y] = cols[Math.round(cols.length * (0.12 + (i / cfg.sailboats) * 0.8))],
          o2 = [7, 12, 4, 9, 13][i % 5];
        put('sail', x * P.cell - P.hw, -BASE + (o2 < 5 ? 1.65 : o2 < 10 ? 1.1 : 0.55) + 0.02, y * P.cell - P.hh + o2, 0.6 + random() * 1.4, 1.7, { float: 1, drift: 1 });
      } else if (!Number.isNaN(w)) put('sail', w * P.cell - P.hw - off, -BASE + (off < 6 ? 1.65 : off < 13 ? 1.1 : 0.55) + 0.02, row * P.cell - P.hh, 0.6 + random() * 1.4, 1.7, { float: 1, drift: 1 });
    }
    for (const [lo, la] of cfg.elephants || [])
      for (let i = 0; i < 3; i++) {
        const x = P.X(lo) + [0, 1.1, 0.45][i],
          z = P.Z(la) + [0, 0.25, 0.95][i];
        if (P.ok(x, z, 0.4)) put('elephant', x, P.top(x, z), z, 0.5 + random() * 0.9, [1.15, 1, 0.68][i]);
      }
    for (const [lo, la, km] of cfg.rocks || [])
      for (let i = 0, n = 0; i < 80 && n < 6; i++) {
        const a = random() * 6.283,
          r = Math.sqrt(random()) * km * P.S,
          x = P.X(lo) + Math.cos(a) * r,
          z = P.Z(la) + Math.sin(a) * r;
        if (!P.ok(x, z, 1) || P.wet(x, z) || P.field(x, z) || busy(P, x, z) || !P.flat(x, z, 0.45) || P.tx[P.at(x, z) * 4 + 3] > 60) continue;
        n++;
        put('rocks', x, P.top(x, z) - 0.02, z, random() * 6, 0.75 + random() * 0.6);
      }
    // anything else: [what, lon, lat, turn, size, { float, season }]; a herd is several entries
    for (const [k, lo, la, ry = 0, s = 1, u = {}] of cfg.things || []) {
      let x = P.X(lo) + (u.dx || 0),
        z = P.Z(la) + (u.dz || 0);
      if (!u.float && !P.flat(x, z, 0.4))
        near: for (let r = 0.2; r < 2.4; r += 0.2)
          for (let a = 0; a < 6.28; a += 0.4) {
            const x2 = x + Math.cos(a) * r,
              z2 = z + Math.sin(a) * r;
            if (P.ok(x2, z2, 0.4) && !P.wet(x2, z2) && P.flat(x2, z2, 0.4)) {
              ((x = x2), (z = z2));
              break near;
            }
          }
      if (P.ok(x, z, 0.2)) put(k, x, P.top(x, z) + (u.float ? 0.03 : 0), z, ry, s, u);
    }
    for (const [lo, la] of cfg.towers?.at || []) put('tower', P.X(lo), P.top(P.X(lo), P.Z(la)), P.Z(la), 0, 1.15, { season: cfg.towers.season });
    return g;
  }
  function clouds(random) {
    const g = new T.Group(),
      mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: 0.96 });
    for (let i = 0; i < 9; i++) {
      // a cloud is three or four stacked paper discs
      const parts = [];
      for (let k = 0; k < 4; k++) {
        const r = [2.7, 3.4, 2.4, 1.4][k] * (0.85 + random() * 0.3);
        for (let j = -1; j < 2; j++) parts.push([new T.CylinderGeometry(r * (j ? 0.62 : 1), r * (j ? 0.62 : 1), 0.32, 18), '#ffffff', mv(j * r * 1.05 + (random() - 0.5), k * 0.42, (random() - 0.5) * r * 0.5)]);
      }
      const m = new T.Mesh(join(parts), mat);
      m.userData = { x: (random() * 2 - 1) * M.P.hw, v: 0.5 + random() * 0.5, on: i };
      m.position.set(m.userData.x, rise() + 6 + (rise() < 15 ? 3 : 0) + random() * 5, (random() * 2 - 1) * M.P.hh * 0.85);
      m.rotation.y = (random() - 0.5) * 0.7;
      g.add(m);
    }
    return g;
  }
  function falling(random, snow) {
    const n = snow ? (lite ? 450 : 900) : lite ? 500 : 1100,
      top = rise() + 10,
      pos = [],
      sp = [],
      end = [];
    for (let i = 0; i < n; i++) {
      let x, z;
      do {
        x = (random() * 2 - 1) * M.P.hw;
        z = (random() * 2 - 1) * M.P.hh;
      } while (!M.P.ok(x, z, 0.3));
      const fl = M.P.top(x, z),
        ph = random(),
        v = snow ? 0.05 + random() * 0.04 : 0.9 + random() * 0.5;
      for (let k = 0; k < (snow ? 1 : 2); k++) {
        pos.push(x, fl, z);
        sp.push(ph, v);
        end.push(k);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aS', new T.Float32BufferAttribute(sp, 2));
    g.setAttribute('aE', new T.Float32BufferAttribute(end, 1));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: U.uT, uNight: U.uNight, uPx: { value: 1 } },
      vertexShader: `attribute vec2 aS; attribute float aE; uniform float uT, uPx; varying float vA;
        void main(){ float t = fract(aS.x + uT * aS.y); vec3 p = position; float top = ${top.toFixed(1)};
          p.y = mix(top, position.y, t) + aE * ${snow ? '0.' : '1.15'}; p.x += ${snow ? 'sin(uT * .9 + aS.x * 40.) * .7' : '(1. - t) * 1.6 + aE * .16'};
          vA = smoothstep(0., .08, t) * smoothstep(1., .93, t); vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_PointSize = uPx * 820. / -mv.z * (.7 + aS.x * .7); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNight; varying float vA; void main(){ ${snow ? 'float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(mix(vec3(1.), vec3(.8, .87, 1.), uNight), vA * .95 * smoothstep(.5, .3, d));' : 'gl_FragColor = vec4(mix(vec3(.36, .52, .68), vec3(.6, .72, .9), uNight), vA * .5);'} }`,
    });
    const k = snow ? new T.Points(g, m) : new T.LineSegments(g, m);
    k.frustumCulled = false;
    k.renderOrder = 5;
    return k;
  }

  // ---------- putting it together
  async function setup() {
    if (R) return;
    T = await import('three');
    L3 = landmarks(T, join, mv);
    const cv = document.createElement('canvas');
    cv.className = 'mdlc';
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    R.outputColorSpace = T.SRGBColorSpace;
    R.toneMapping = T.NoToneMapping;
    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFShadowMap;
    R.shadowMap.autoUpdate = false;
    lite = matchMedia('(pointer: coarse)').matches || innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4;
    ratio = Math.min(lite ? 1.75 : 2, devicePixelRatio || 1);
    Object.assign(U, {
      uPaint: { value: null },
      uSnow: { value: 4500 },
      uNight: { value: 0 },
      uFlow: { value: 0 },
      uIce: { value: 1 },
      uFieldK: { value: 0 },
      uSide: { value: 0.62 },
      uField2: { value: new T.Color('#c3d64e') },
      uField: { value: new T.Color('#c3d64e') },
      uT: { value: 0 },
      uRiver: { value: new T.Color('#4fa3cf') },
    });
    pointer(cv);
  }
  async function make(key) {
    const cfg = MODELS[key],
      got = cfg.data
        ? await fetch(cfg.data).then(r => {
            if (!r.ok) throw new Error('data');
            return r.json();
          })
        : {},
      extra = { glaciers: [], lakes: [], ...got, rivers: [...(got.rivers || []), ...(cfg.rivers || [])] },
      P = await shape(cfg, extra),
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(26, 1, 1, 2000),
      hemi = new T.HemisphereLight('#ffffff', '#cbbfae', 1.5),
      sun = new T.DirectionalLight('#fff1dc', 2.6),
      random = rnd(20),
      world = new T.Group();
    M = { key, cfg, P, scene, cam, hemi, sun, world };
    U.uIce.value = cfg.fields ? 0 : 1;
    scene.background = new T.Color('#eef1f4');
    sun.castShadow = true;
    sun.shadow.mapSize.set(lite ? 2048 : 4096, lite ? 2048 : 4096);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.06;
    sun.shadow.radius = 3;
    const sc = sun.shadow.camera,
      e = EXT * 0.72;
    sc.left = sc.bottom = -e;
    sc.right = sc.top = e;
    sc.near = 10;
    sc.far = 420;
    scene.add(hemi, sun, sun.target, world);
    M.floor = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShadowMaterial({ opacity: 0.16 }));
    M.floor.rotation.x = -Math.PI / 2;
    M.floor.position.y = -BASE - 0.02;
    M.floor.receiveShadow = true;
    scene.add(M.floor);
    const tex = new T.DataTexture(P.tx, P.W, P.H, T.RGBAFormat);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    U.uPaint.value = M.tex = tex;
    M.sheets = P.sheets.map(s => {
      const m = new T.Mesh(sheetGeometry(P, s.polys, s.k ? s.k * P.step : -BASE, (s.k + 1) * P.step), paper(s));
      m.castShadow = m.receiveShadow = true;
      m.userData.s = s;
      world.add(m);
      return m;
    });
    await breathe();
    M.trees = trees(P, random);
    M.houses = houses(P, random);
    M.temples = temples(P);
    M.flowers = flowers(P, random);
    M.sea = sea(P);
    M.lines = borders(P);
    M.props = props(P, random);
    M.clouds = clouds(random);
    M.rain = falling(random, false);
    M.snow = falling(random, true);
    // the pin over the chosen place
    M.pin = new T.Mesh(
      join([
        [new T.SphereGeometry(0.62, 18, 12), '#f0483e', mv(0, 2.35, 0)],
        [new T.ConeGeometry(0.5, 1.75, 18).rotateX(Math.PI), '#f0483e', mv(0, 1.05, 0)],
        [new T.SphereGeometry(0.25, 12, 8), '#ffffff', mv(0, 2.45, 0.42)],
      ]),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#f0483e', emissiveIntensity: 0.18 }),
    );
    M.pin.castShadow = true;
    M.pin.visible = false;
    world.add(...M.trees, ...M.houses, M.temples, ...M.flowers, M.sea, M.lines, M.props, M.clouds, M.rain, M.snow, M.pin);
    M.spots = cfg.places.map(p => {
      const [x, z] = spot(P, p),
        art = artOf(p);
      return { ...p, x, z, y: P.top(x, z) + (art ? L3.high(art) * (art === 'shrine' ? 1 : cfg.art || 1.15) : p.kind === 'water' ? 1.3 : 0.5) };
    });
  }
  function wipe() {
    if (!M) return;
    M.scene.traverse(x => {
      x.geometry?.dispose();
      x.material?.dispose?.();
      x.dispose?.();
    });
    M.tex?.dispose();
    M = null;
  }

  // ---------- season, sun and sky
  const mat4 = () => new T.Matrix4();
  function stand(mesh, f) {
    // place every tree or house, grown to f(item) of its size
    const m = mat4(),
      p = new T.Vector3(),
      q = new T.Quaternion(),
      s = new T.Vector3(),
      up = new T.Vector3(0, 1, 0);
    mesh.userData.L.forEach((t, i) => {
      const g = f(t) * t.s;
      m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r), s.setScalar(Math.max(1e-4, g)));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  const soil = cfg => d3.scaleLinear((cfg.ground || GROUND).map(g => g[0]), (cfg.ground || GROUND).map(g => g[1])).clamp(true);
  function season() {
    const s = seasons()[o.season],
      [tint, k] = s.tint,
      land = soil(M.cfg),
      c = new T.Color();
    U.uFieldK.value = s.patch?.[1] || 0;
    U.uSide.value = M.cfg.side || 0.62;
    if (s.patch) (U.uField.value.set(s.patch[0]), U.uField2.value.set(s.patch[2]));
    U.uSnow.value = snowAt(o.season);
    for (const m of M.sheets) {
      const e = m.userData.s.m,
        green = 1 - smooth(2700, 3700, e);
      m.material.color.set(d3.interpolateRgb(land(e), tint)(k * green));
    }
    for (const [i, mesh] of M.trees.entries()) {
      mesh.userData.L.forEach((t, j) => mesh.setColorAt(j, c.set(treeColour(M.cfg.trees[i], t))));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    U.uRiver.value.set(s.weather === 'rain' ? '#5b9dba' : '#4a9fce');
    for (const f of M.flowers) f.visible = f.userData.season === o.season;
    for (const p of M.props.children) p.visible = !p.userData.season || p.userData.season === o.season;
    sky();
    light();
  }
  function sky() {
    const on = o.sky && !M.growing,
      { weather, clouds: n } = seasons()[o.season];
    M.rain.visible = on && weather === 'rain';
    M.snow.visible = on && weather === 'snow';
    M.clouds.visible = on;
    M.clouds.children.forEach(c => (c.visible = c.userData.on < n));
    kick();
  }
  const dateAt = mins => Date.UTC(new Date().getFullYear(), seasons()[o.season].month - 1, 15, 0, mins - 330); // India time is UTC + 5:30
  const SKY = d3.scaleLinear([-10, -3, 2, 9, 24], ['#1b2740', '#4a4f73', '#f2c6a9', '#f3e5d8', '#eef1f4']).clamp(true),
    SUN = d3.scaleLinear([-4, 1, 8, 25], ['#a9bfe8', '#ff9d62', '#ffd9ac', '#fff4e4']).clamp(true);
  function light() {
    const p = sunPos(dateAt(o.time), M.P.cb, M.P.cl),
      n = 1 - clamp((p.alt + 7) / 9, 0, 1),
      // after sunset the light comes from a moon, high in the south-east
      alt = (n > 0.5 ? 48 : Math.max(21, p.alt)) * (Math.PI / 180),
      az = (n > 0.5 ? 140 : p.az) * (Math.PI / 180),
      grey = seasons()[o.season].weather === 'rain' && o.sky ? 0.72 : 1;
    M.sun.position.set(Math.sin(az) * Math.cos(alt) * 200, Math.sin(alt) * 200, -Math.cos(az) * Math.cos(alt) * 200);
    M.sun.color.set(SUN(p.alt));
    // the light fades out and back in while it changes from sun to moon
    M.sun.intensity = (n > 0.5 ? 0.95 * ((n - 0.5) * 2) : 2.6 * (1 - n * 2) * (1.02 - 0.02 * smooth(0, 18, p.alt))) * grey;
    M.hemi.color.set(d3.interpolateRgb(d3.interpolateRgb('#ffe9d8', '#ffffff')(smooth(2, 18, p.alt)), '#8fa6dc')(n));
    M.hemi.groundColor.set(d3.interpolateRgb('#d9cdbb', '#3a4668')(n));
    M.hemi.intensity = 1.42 - 0.62 * n + (grey < 1 ? 0.18 : 0) + 0.3 * (1 - smooth(4, 22, p.alt)) * (1 - n);
    U.uNight.value = n;
    M.houses[2].material.emissiveIntensity = n * 2.2;
    M.stone.emissiveIntensity = n * 0.13; // monuments are lit after dark
    if (M.beam) M.beam.material.opacity = n * 0.34;
    M.houses[2].material.color.set(d3.interpolateRgb('#6f7d8c', '#ffcf7d')(n));
    M.floor.material.opacity = 0.17 + 0.16 * n - 0.06 * (1 - smooth(6, 26, p.alt)) * (1 - n);
    const bg = d3.color(SKY(p.alt));
    M.scene.background.set(grey < 1 ? d3.interpolateRgb(bg, n > 0.5 ? '#1b2740' : '#dbe2e8')(0.55) : bg.formatHex());
    host.classList.toggle('night', n > 0.45);
    R.shadowMap.needsUpdate = true;
    $('mdT').style.setProperty('--at', (o.time / 1440) * 100 + '%');
    $('mdClock').textContent = clock(o.time);
    $('mdTime').setAttribute('aria-valuetext', clock(o.time) + ', India time');
    kick();
  }
  const clock = m => `${Math.floor(m / 60) % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')} ${m % 1440 < 720 ? 'am' : 'pm'}`;

  // ---------- it builds itself: sheets land, rivers run down, forests and towns stand up
  function grow() {
    glideT = null;
    pick(null);
    const still = calm.matches,
      t0 = performance.now();
    M.growing = still ? null : t0;
    host.classList.toggle('growing', !still);
    if (still) return grown();
    M.th0 = fit(null).th - 26;
    sky();
    step(0);
  }
  const G = { sheet: 78, fall: 620, river: 2100, tree: 2500, town: 3300, end: 4500 };
  function step(ms) {
    const P = M.P;
    M.sheets.forEach((m, i) => {
      const t = (ms - i * G.sheet) / G.fall,
        e = t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.pow(1 - t, 3) * Math.cos(t * 4.2);
      m.visible = t > 0;
      m.position.y = (1 - e) * 13;
      m.rotation.y = (1 - e) * 0.12 * (i % 2 ? 1 : -1);
    });
    U.uFlow.value = P.mx * 1.05 * (1 - smooth(G.river, G.river + 1300, ms));
    const pop = (from, span) => t => {
      const u = clamp((ms - from - (t.e / 4200) * span) / 420, 0, 1);
      return u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
    };
    for (const m of M.trees) stand(m, pop(G.tree, 900));
    for (const m of M.houses) stand(m, pop(G.town, 500));
    for (const m of M.flowers) stand(m, pop(G.town + 700, 0));
    M.temples.children.forEach((t, i) => t.scale.setScalar(Math.max(1e-4, t.userData.s * pop(G.town + 200 + i * 80, 0)({ e: 0 }))));
    M.props.children.forEach((t, i) => t.scale.setScalar(Math.max(1e-4, t.userData.s * pop(G.town + 100 + (i % 12) * 70, 0)({ e: 0 }))));
    M.lines.visible = ms > G.river;
    M.sea.children.forEach((m, i) => {
      const u = ease((ms - i * 160) / 900);
      m.position.x = (u - 1) * 22;
      m.visible = u > 0;
    });
    const u = ease(ms / G.end),
      f = fit(null);
    Object.assign(orb, { ...f, th: M.th0 + (f.th - M.th0) * u, d: f.d * (1.16 - 0.16 * u) });
    R.shadowMap.needsUpdate = true;
  }
  function grown() {
    step(1e6);
    Object.assign(orb, fit(null));
    M.growing = null;
    U.uFlow.value = 0;
    host.classList.remove('growing');
    sky();
    say(seasons()[o.season].note);
  }

  // ---------- camera
  const phone = () => innerWidth < 701;
  function fit(p) {
    const w = host.clientWidth || innerWidth,
      h = host.clientHeight || innerHeight,
      asp = w / Math.max(200, h - (phone() ? 230 : 150)),
      d = (EXT * 0.56) / Math.tan((13 * Math.PI) / 180) / Math.min(1.12, asp * (phone() ? 0.84 : 0.92));
    const v0 = home(d, w / h < 0.8);
    return p ? { th: clamp(orb.th, v0.th - 40, v0.th + 40), ph: 36, d: clamp(d * 0.42, 70, 150), x: p.x, y: rise() * 0.18 + Math.max(0, p.y - rise() * 0.3) * 0.8, z: p.z } : v0;
  }
  function home(d, tall) {
    const v = M.cfg.view?.[tall ? 'tall' : 'wide'];
    return v ? { th: v[0], ph: v[1], d: d * v[2], x: v[3] || 0, y: rise() * 0.18, z: v[4] || 0 } : { th: -22, ph: phone() ? 48 : 41, d, x: 0, y: rise() * 0.18, z: 0 };
  }
  function place() {
    const th = (orb.th * Math.PI) / 180,
      ph = (orb.ph * Math.PI) / 180,
      y = orb.y;
    M.cam.position.set(orb.x + Math.sin(th) * Math.cos(ph) * orb.d, y + Math.sin(ph) * orb.d, orb.z + Math.cos(th) * Math.cos(ph) * orb.d);
    M.cam.near = orb.d / 20;
    M.cam.far = orb.d * 6;
    M.cam.lookAt(orb.x, y, orb.z);
    M.cam.updateProjectionMatrix();
  }
  function glide(b, ms = 1300) {
    vel.th = vel.ph = 0;
    if (calm.matches) {
      Object.assign(orb, b);
      return kick();
    }
    glideT = { a: { ...orb }, b, t0: performance.now(), ms };
    kick();
  }
  function size() {
    if (!M || !host) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    R.setPixelRatio(ratio);
    R.setSize(w, h);
    M.cam.aspect = w / h;
    // the model stands in the middle of the part that is not covered by the controls
    const bar = $('mdBar').getBoundingClientRect(),
      card = $('mdCard'),
      wide = !card.hidden && !phone() ? card.offsetWidth + 20 : 0,
      low = !card.hidden && phone() ? card.offsetHeight + 8 : 0;
    M.cam.setViewOffset(w, h, -wide / 2, (h - bar.top + low - 64) / 2, w, h);
    M.snow.material.uniforms.uPx.value = ratio;
    kick();
  }

  // ---------- drawing: only when something moves
  let last = 0,
    slow = 0;
  const alive = () => M && (M.growing || glideT || dayT || Math.abs(vel.th) + Math.abs(vel.ph) > 0.01 || (!calm.matches && o.sky && !document.hidden));
  const kick = () => {
    if (!raf && host) raf = requestAnimationFrame(frame);
  };
  function frame(now) {
    raf = 0;
    if (!host || !M) return;
    const dt = Math.min(60, now - last || 16);
    if (alive() && now - last > 40 && now - last < 400) {
      if (++slow > 24 && ratio > 0.8) {
        // sharpness steps down on a device that cannot keep up, and stays there
        slow = 0;
        ratio = Math.max(0.8, ratio * 0.82);
        size();
      }
    } else slow = Math.max(0, slow - 1);
    last = now;
    if (M.growing) {
      const ms = now - M.growing;
      ms >= G.end ? grown() : step(ms);
    }
    if (glideT) {
      const t = clamp((now - glideT.t0) / glideT.ms, 0, 1),
        e = d3.easeCubicInOut(t);
      for (const k in glideT.b) orb[k] = glideT.a[k] + (glideT.b[k] - glideT.a[k]) * e;
      if (t === 1) glideT = null;
    }
    if (Math.abs(vel.th) + Math.abs(vel.ph) > 0.01) {
      orb.th += vel.th;
      orb.ph = clamp(orb.ph + vel.ph, 14, 86);
      vel.th *= 0.92;
      vel.ph *= 0.86;
    }
    if (dayT) {
      o.time = (dayT.from + (now - dayT.t0) / 9.5) % 1440;
      $('mdTime').value = o.time;
      light();
      if (now - dayT.t0 > 9.5 * 1440) playDay(false);
    }
    if (!calm.matches && o.sky) {
      U.uT.value = now / 1000;
      const lim = M.P.hw + 6;
      for (const c of M.clouds.children) {
        c.userData.x += c.userData.v * dt * 0.0011;
        if (c.userData.x > lim) c.userData.x = -lim;
        c.position.x = c.userData.x;
        c.userData.f = smooth(0, 12, lim - Math.abs(c.userData.x)) * 0.92 + 0.001;
      }
    }
    // clouds between you and the chosen place step aside
    if (M.clouds.visible) {
      const a = M.cam.position,
        d = [orb.x - a.x, orb.y - a.y, orb.z - a.z],
        l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      for (const c of M.clouds.children) {
        const p = c.position,
          t = clamp(((p.x - a.x) * d[0] + (p.y - a.y) * d[1] + (p.z - a.z) * d[2]) / l2, 0, 1),
          off = o.place ? smooth(7, 13, Math.hypot(p.x - a.x - d[0] * t, p.y - a.y - d[1] * t, p.z - a.z - d[2] * t)) : 1;
        c.scale.setScalar(Math.max(0.001, (c.userData.f ?? 0.92) * off));
      }
    }
    if (!calm.matches && !M.growing) {
      const s = now / 1000;
      if (M.beam?.material.opacity) M.beam.rotation.y = s * 0.7;
      if (o.sky) {
        M.sea.children.forEach((m, i) => (m.position.x = i > 2 ? 0 : Math.sin(s * 0.5 + i * 1.7) * 0.28));
        for (const b of M.props.children) {
          const u = b.userData;
          if (!u.float || !b.visible) continue;
          b.position.y = u.y + Math.sin(s * 1.3 + u.ph) * 0.035;
          b.rotation.z = Math.sin(s * 1.1 + u.ph) * 0.05;
          const d = u.drift ? 1.3 : u.season ? 0.55 : 0.3;
          b.position.x = u.x + Math.cos(b.rotation.y) * Math.sin(s * 0.12 + u.ph) * d;
          b.position.z = u.z - Math.sin(b.rotation.y) * Math.sin(s * 0.12 + u.ph) * d;
        }
      }
    }
    if (M.pin.visible) M.pin.position.y = M.pin.userData.y + (calm.matches ? 0 : Math.abs(Math.sin(now / 520)) * 0.5);
    place();
    R.render(M.scene, M.cam);
    tags();
    if (alive() && !raf) raf = requestAnimationFrame(frame);
  }

  // ---------- place names: buttons that follow the model
  function tags() {
    const box = $('mdTags');
    if (M.growing) return;
    const w = host.clientWidth,
      h = host.clientHeight,
      v = new T.Vector3(),
      used = [],
      low = $('mdBar').getBoundingClientRect().top,
      rank = { temple: 0, monument: 0, water: 0, peak: 0, flowers: 1, park: 1, fort: 1, hills: 1, town: 2, falls: 2, beach: 2, church: 2, dam: 3, meet: 3, lake: 0, monastery: 0, palace: 1, stupa: 1, pass: 1, bridge: 1, observatory: 1, garden: 1, island: 2, festival: 1, mosque: 1, gate: 1, railway: 1, delta: 1 },
      head = $('mdTop').getBoundingClientRect().bottom + 12,
      order = [...M.spots.keys()].sort((a, b) => (M.spots[b].k === o.place) - (M.spots[a].k === o.place) || rank[M.spots[a].kind] - rank[M.spots[b].kind]);
    for (const i of order) {
      const s = M.spots[i],
        el = box.children[i];
      v.set(s.x, s.k === o.place ? s.y + 3.3 : s.y, s.z).project(M.cam);
      const x = ((v.x + 1) / 2) * w,
        y = ((1 - v.y) / 2) * h,
        half = (el._w ||= el.firstChild.offsetWidth) / 2 + 3,
        hit = used.some(u => Math.abs(u[0] - x) < u[2] + half && Math.abs(u[1] - y) < 34),
        off = hit || v.z > 1 || x < half || x > w - half || y < head || y > low - 6;
      el.classList.toggle('off', off);
      el.tabIndex = off ? -1 : 0;
      if (off) continue;
      used.push([x, y, half]);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }
  function pick(k) {
    if (!M) return;
    const p = M.spots.find(s => s.k === k);
    o.place = p ? k : null;
    M.pin.visible = !!p;
    if (p) {
      M.pin.userData.y = p.y + 0.15;
      M.pin.position.set(p.x, p.y + 0.15, p.z);
    }
    [...$('mdTags').children].forEach(b => b.classList.toggle('on', b.dataset.p === k));
    const card = $('mdCard');
    card.hidden = !p;
    if (p) {
      const i = M.spots.indexOf(p);
      card.innerHTML = `<button class="x" data-a="shut" aria-label="Close">×</button><p class="mdk">${KIND[p.kind]}${p.in ? ` · ${p.in}` : ''}</p><h3>${esc(p.n)}</h3>${p.h ? `<p class="mdh">${esc(p.h)}</p>` : ''}<p>${esc(p.t)}</p>${p.best && o.season !== p.best ? `<button class="pill" data-a="best">See it ${seasons()[p.best].see || `in the ${seasons()[p.best].name.toLowerCase()}`}</button>` : ''}<div class="mdn"><button data-a="prev" aria-label="Previous place">${svg('back', 18)}</button><span>${i + 1} of ${M.spots.length}</span><button data-a="next" aria-label="Next place">${svg('back', 18)}</button></div>`;
      card.scrollTop = 0;
      glide(fit(p));
    }
    R.shadowMap.needsUpdate = true;
    link();
    size();
  }
  const link = () => app.share.set({ model: M.key, s: o.season, t: Math.round(o.time), ...(o.place ? { p: o.place } : {}) });

  // ---------- pointer and keys
  let turnKey = () => {};
  function pointer(cv) {
    const pts = new Map();
    let gap = 0,
      d0 = 1,
      moved = 0;
    const pan = (dx, dy) => {
        const th = (orb.th * Math.PI) / 180,
          k = orb.d / 900;
        orb.x = clamp(orb.x - (Math.cos(th) * dx + Math.sin(th) * dy) * k, -60, 60);
        orb.z = clamp(orb.z - (-Math.sin(th) * dx + Math.cos(th) * dy) * k, -60, 60);
      },
      zoom = d => (orb.d = clamp(d, 42, 520));
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      glideT = null;
      vel.th = vel.ph = 0;
      moved = 0;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
        d0 = orb.d;
      }
    });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p || !M || M.growing) return;
      const dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        zoom((d0 * gap) / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])));
        pan(dx / 2, dy / 2);
      } else if (e.shiftKey || e.buttons === 2) pan(dx, dy);
      else {
        orb.th -= dx * 0.28;
        orb.ph = clamp(orb.ph + dy * 0.22, 14, 86);
        vel.th = -dx * 0.12;
        vel.ph = dy * 0.08;
      }
      kick();
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (moved < 6) vel.th = vel.ph = 0;
      kick();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        glideT = null;
        zoom(orb.d * Math.exp(clamp(e.deltaY, -160, 160) * 0.0016));
        kick();
      },
      { passive: false },
    );
    turnKey = e => {
      const f = {
        ArrowLeft: () => (orb.th += 7),
        ArrowRight: () => (orb.th -= 7),
        ArrowUp: () => (orb.ph = clamp(orb.ph + 5, 14, 86)),
        ArrowDown: () => (orb.ph = clamp(orb.ph - 5, 14, 86)),
        '+': () => zoom(orb.d / 1.18),
        '=': () => zoom(orb.d / 1.18),
        '-': () => zoom(orb.d * 1.18),
        Home: () => glide(fit(null)),
      }[e.key];
      if (!f) return;
      e.preventDefault();
      glideT = null;
      f();
      kick();
    };
  }

  const nudge = k => glide({ d: clamp(orb.d * k, 42, 520) }, 260);

  // ---------- controls
  function page(cfg) {
    const el = document.createElement('section');
    el.className = 'mdl growing';
    el.id = 'mdl';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', `${cfg.state}, paper model`);
    const others = Object.entries(MODELS);
    el.innerHTML = `<div class="mdtags" id="mdTags"></div>
      <header class="mdtop" id="mdTop"><button class="mdb" id="mdBack" aria-label="Back to the map">${svg('back', 22)}</button><div class="mdname"><h2 class="sr">${esc(cfg.state)}</h2><nav class="mdst" aria-label="Paper models">${others.map(([k, m]) => `<button data-m="${k}"${m === cfg ? ' aria-current="true"' : ''}>${esc(m.state)}</button>`).join('')}</nav></div><span class="mdgap"></span><button class="mdb" id="mdInfo" aria-label="About this model" aria-expanded="false">${svg('info', 22)}</button><button class="mdb wide" id="mdShare" aria-label="Share" aria-expanded="false" aria-haspopup="true">${svg('share', 20)}<span>Share</span></button></header>
      <div class="mdpop" id="mdPop" hidden></div>
      <div class="mdzoom" role="group" aria-label="Zoom"><button id="mdIn" aria-label="Zoom in">+</button><button id="mdOut" aria-label="Zoom out">−</button><button id="mdAll" aria-label="Show the whole model"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button></div>
      <aside class="mdcard" id="mdCard" aria-live="polite" hidden></aside>
      <p class="mdsay" id="mdSay" role="status"></p>
      <div class="mdbar" id="mdBar">
        <div class="mdday"><button class="mdplay" id="mdPlay" aria-pressed="false" aria-label="Play a whole day">${svg('play', 18)}</button><label class="mdt" id="mdT"><span class="sr">Time of day</span><input type="range" id="mdTime" min="0" max="1439" step="5" value="${o.time}"></label><output id="mdClock" for="mdTime"></output></div>
        <div class="mdsea" role="group" aria-label="Season">${Object.entries(seasons()).map(([k, s]) => `<button data-s="${k}" aria-pressed="${k === o.season}">${svg(s.icon || k, 24)}<span>${s.name}</span></button>`).join('')}</div>
        <div class="mdmore"><button id="mdSky" aria-pressed="${o.sky}">${svg('sky', 24)}<span>Weather</span></button><button id="mdAgain">${svg('again', 24)}<span>Rebuild</span></button></div>
      </div>
      <div class="mdload" id="mdLoad" role="status"><i></i><i></i><i></i><i></i><p>Cutting the paper…</p></div>`;
    return el;
  }
  let sayT = 0;
  function say(t) {
    const el = $('mdSay');
    if (!el) return;
    el.textContent = t;
    el.classList.add('on');
    clearTimeout(sayT);
    sayT = setTimeout(() => el.classList.remove('on'), 5200);
  }
  function playDay(on) {
    dayT = on ? { t0: performance.now(), from: o.time } : null;
    const b = $('mdPlay');
    if (!b) return;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Pause' : 'Play a whole day');
    b.innerHTML = svg(on ? 'pause' : 'play', 18);
    if (!on && M) link();
    kick();
  }
  function setSeason(k) {
    if (!seasons()[k]) return;
    o.season = k;
    host.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === k)));
    season();
    say(seasons()[k].note);
    link();
  }
  function pop(kind) {
    const el = $('mdPop'),
      same = !el.hidden && el.dataset.k === kind;
    el.hidden = same || !kind;
    el.dataset.k = kind || '';
    $('mdInfo').setAttribute('aria-expanded', String(!el.hidden && kind === 'info'));
    $('mdShare').setAttribute('aria-expanded', String(!el.hidden && kind === 'share'));
    if (el.hidden) return;
    el.innerHTML =
      kind === 'share'
        ? `<button data-a="copy">Copy the link</button><button data-a="photo">Save a picture</button>`
        : `<h3>About this model</h3><p>${esc(M.cfg.intro)}</p><p>Each sheet is one step in height. Low steps are closer together than high ones, and heights are stretched so the land is easy to see.</p><p>The heights are averages over about 9 km, so you see the big shapes, not every ridge. Trees, houses, fields, boats, animals and clouds are decoration, and landmarks are drawn much larger than life.${M.cfg.fields && !M.cfg.snowy ? '' : ' The snow line is an estimate for each season.'}</p><p class="note">Heights: Mapzen terrain. Outline: Survey of India, from DataMeet. ${esc(M.cfg.credit)}</p>`;
  }
  async function photo(btn) {
    // a postcard: the model on paper, with its name below
    const was = { th: orb.th, ph: orb.ph, d: orb.d, x: orb.x, y: orb.y, z: orb.z },
      W = 1400,
      H = 1120,
      px = R.getPixelRatio();
    btn.textContent = 'Making it…';
    if (!o.place) Object.assign(orb, { x: M.cfg.view?.wide[3] || 0, y: rise() * 0.18, z: M.cfg.data ? 0 : M.cfg.view?.wide[4] || 0, d: ((EXT * 0.56) / Math.tan((13 * Math.PI) / 180) / 1.02) * (M.cfg.view?.wide[2] || 1) * (M.cfg.sea ? 1.12 : 1) });
    R.setPixelRatio(1);
    R.setSize(W, H, false);
    M.cam.clearViewOffset();
    M.cam.aspect = W / H;
    place();
    R.render(M.scene, M.cam);
    const c = document.createElement('canvas');
    c.width = 1520;
    c.height = 1420;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(R.domElement, 60, 60);
    const p = M.spots.find(s => s.k === o.place);
    g.fillStyle = '#111113';
    g.font = '700 62px Inter, Helvetica, Arial, sans-serif';
    g.fillText(p ? p.n : M.cfg.state, 60, 1274);
    g.fillStyle = '#63636b';
    g.font = '400 32px Inter, Helvetica, Arial, sans-serif';
    g.fillText(`${p ? M.cfg.state + ' · ' : ''}${seasons()[o.season].name}, ${clock(o.time)}`, 60, 1328);
    g.textAlign = 'right';
    g.fillStyle = '#111113';
    g.font = '600 46px "EB Garamond", Georgia, serif';
    g.fillText('Classic India', 1460, 1274);
    Object.assign(orb, was);
    R.setPixelRatio(px);
    size();
    c.toBlob(b => {
      app.inspect.save(b, `${M.key}-paper-model-${o.season}.png`);
      btn.textContent = 'Saved';
      setTimeout(() => pop(null), 900);
    }, 'image/png');
  }
  function bind() {
    $('mdBack').onclick = close;
    host.querySelector('.mdst').onclick = e => {
      const k = e.target.closest('[data-m]')?.dataset.m;
      if (!k || k === M.key) return;
      const was = back;
      close();
      open(k).then(() => host?.querySelector(`[data-m=${k}]`)?.focus({ preventScroll: true }));
      back = was;
    };
    $('mdInfo').onclick = () => pop('info');
    $('mdShare').onclick = () => pop('share');
    $('mdPop').onclick = e => {
      const b = e.target.closest('[data-a]');
      if (b?.dataset.a === 'copy') {
        app.share.copy({ model: M.key, s: o.season, t: Math.round(o.time), ...(o.place ? { p: o.place } : {}) }, b);
      } else if (b?.dataset.a === 'photo') photo(b);
    };
    $('mdIn').onclick = () => nudge(0.8);
    $('mdOut').onclick = () => nudge(1.25);
    $('mdAll').onclick = () => {
      pick(null);
      glide(fit(null));
    };
    $('mdPlay').onclick = () => playDay(!dayT);
    $('mdTime').oninput = e => {
      if (dayT) playDay(false);
      o.time = +e.target.value;
      light();
    };
    $('mdTime').onchange = link;
    $('mdSky').onclick = e => {
      o.sky = !o.sky;
      e.currentTarget.setAttribute('aria-pressed', String(o.sky));
      sky();
      light();
    };
    $('mdAgain').onclick = () => {
      if (dayT) playDay(false);
      grow();
    };
    host.querySelector('.mdsea').onclick = e => {
      const b = e.target.closest('[data-s]');
      b && setSeason(b.dataset.s);
    };
    $('mdTags').onclick = e => {
      const b = e.target.closest('[data-p]');
      b && pick(b.dataset.p);
    };
    $('mdCard').onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a,
        n = M.spots.length,
        i = M.spots.findIndex(s => s.k === o.place);
      if (a === 'shut') {
        pick(null);
        glide(fit(null));
      } else if (a === 'best') {
        setSeason(M.spots[i].best);
        pick(o.place);
      } else if (a) {
        pick(M.spots[(i + (a === 'next' ? 1 : n - 1)) % n].k);
        $('mdCard').querySelector(`[data-a=${a}]`).focus();
      }
    };
    host.addEventListener('pointerdown', e => !e.target.closest('#mdPop,#mdInfo,#mdShare') && pop(null));
  }
  function keys(e) {
    if (!host) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (!$('mdPop').hidden) pop(null);
      else if (o.place) {
        pick(null);
        glide(fit(null));
      } else close();
    } else if (e.key === 'Tab') {
      // keep the keyboard inside the model
      const f = [...host.querySelectorAll('button,input,canvas')].filter(x => x.tabIndex >= 0 && x.offsetParent),
        a = document.activeElement;
      if (e.shiftKey && a === f[0]) (e.preventDefault(), f.at(-1).focus());
      else if (!e.shiftKey && a === f.at(-1)) (e.preventDefault(), f[0].focus());
      else if (!host.contains(a)) (e.preventDefault(), f[0].focus());
    } else if (host.contains(e.target)) {
      e.stopPropagation();
      if (e.target === R?.domElement) turnKey(e);
    } // the map's own shortcuts rest while the model is open
  }

  async function open(key = 'uttarakhand', opt = {}) {
    if (!MODELS[key] || host) return;
    back = document.activeElement;
    o.key = key;
    const start = MODELS[key].start;
    o.season = seasons()[opt.season] ? opt.season : start.season;
    o.time = Number.isFinite(opt.time) ? clamp(opt.time, 0, 1439) : start.time;
    o.place = null;
    const el = (host = page(MODELS[key]));
    ($('app') || document.body).append(el);
    addEventListener('keydown', keys, true);
    try {
      await setup();
      await breathe();
      if (M?.key !== key) {
        wipe();
        await make(key);
      }
    } catch (e) {
      console.warn(e);
      if (host !== el) return;
      $('mdLoad').innerHTML = `<p>${T ? 'This device could not start 3D.' : 'The 3D part could not load. Check your connection and try again.'}</p><button class="pill dark" id="mdFail">Back to the map</button>`;
      $('mdFail').onclick = close;
      $('mdBack').onclick = close;
      return;
    }
    if (host !== el) return; // closed while loading
    R.domElement.setAttribute('aria-label', `Paper model of ${M.cfg.state}. Drag to turn it, scroll or pinch to zoom. Arrow keys turn it too.`);
    el.prepend(R.domElement);
    $('mdTags').innerHTML = M.spots.map(s => `<button class="mdtag" data-p="${s.k}"><span>${esc(s.n)}</span></button>`).join('');
    bind();
    season();
    size();
    addEventListener('resize', size);
    $('mdLoad').remove();
    $('mdBack').focus({ preventScroll: true });
    if (opt.place) {
      grown();
      pick(opt.place);
    } else grow();
    host.querySelector('.mdst [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    link();
    kick();
  }
  function close() {
    if (!host) return;
    playDay(false);
    glideT = null;
    cancelAnimationFrame(raf);
    raf = 0;
    removeEventListener('keydown', keys, true);
    removeEventListener('resize', size);
    host.remove();
    host = null;
    app.share.set(null);
    back?.isConnected && back.focus?.({ preventScroll: true });
  }
  // a small flat picture of the paper sheets, for menus and cards
  async function picture(cv, key) {
    const cfg = MODELS[key],
      w = cv.clientWidth,
      h = cv.clientHeight,
      dpr = Math.min(3, devicePixelRatio || 1);
    if (!cfg || !w) return;
    await app.sr.load(0);
    const g = { type: 'FeatureCollection', features: idsOf(cfg).map(id => app.inspect.feat[0].get(id)) },
      n = 90,
      pr = d3.geoMercator().fitExtent([[w * 0.09, h * 0.16], [w * 0.91, h * 0.86]], g),
      ctx = cv.getContext('2d'),
      F = new Float64Array(n * n);
    cv.width = w * dpr;
    cv.height = h * dpr;
    ctx.scale(dpr, dpr);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#dfeaf0');
    bg.addColorStop(1, '#f6efe6');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = app.hires.sample(...pr.invert([((i + 0.5) / n) * w, ((j + 0.5) / n) * h])) || 0;
    const levels = cfg.ground ? cfg.ground.map(g => g[0]) : [0, 450, 1000, 1700, 2400, 3100, 3900, 4700, 5500],
      cols = cfg.ground ? cfg.ground.map(g => g[1]) : ['#b9cf97', '#a3c388', '#8bb277', '#7da673', '#93af80', '#c9c6a0', '#dccdb4', '#eceae6', '#ffffff'],
      path = d3.geoPath(null, ctx),
      out = d3.geoPath(pr, ctx);
    levels.forEach((lv, k) => {
      const c = k && d3.contours().size([n, n]).contour(F, lv),
        up = k * h * 0.012;
      ctx.save();
      ctx.translate(0, -up);
      ctx.beginPath();
      out(g);
      if (k) ctx.clip();
      ctx.shadowColor = 'rgba(40,40,30,.38)';
      ctx.shadowBlur = 4 * dpr;
      ctx.shadowOffsetY = 1.6 * dpr;
      ctx.fillStyle = cols[k];
      if (k) {
        ctx.scale(w / n, h / n);
        ctx.beginPath();
        path(c);
      }
      ctx.fill();
      ctx.restore();
    });
  }
  document.addEventListener('visibilitychange', () => !document.hidden && kick());

  return {
    open,
    close,
    picture,
    all: () => Object.entries(MODELS).map(([k, m]) => [k, m.state]),
    has: name => Object.keys(MODELS).find(k => MODELS[k].state === name || MODELS[k].states?.includes(name)) || null,
    isOpen: () => !!host,
    // for tests: jump past the building, then draw one frame
    now: () => {
      if (M?.growing) grown();
      last = 0;
      if (M) frame(performance.now());
    },
    // for the poster pictures: look from one exact place
    aim: v => {
      glideT = null;
      Object.assign(orb, v);
      kick();
    },
    // for tests: hold the building at one moment
    hold: ms => {
      M.growing = performance.now();
      host.classList.add('growing');
      M.th0 = fit(null).th - 26;
      sky();
      step(ms);
      place();
      R.render(M.scene, M.cam);
      M.growing = null;
    },
    state: () => ({ ...o, orb: { ...orb }, trees: M?.trees.map(t => t.userData.L.length), houses: M?.houses[0].userData.L.length, sheets: M?.sheets.length, info: R?.info.render }),
  };
}
