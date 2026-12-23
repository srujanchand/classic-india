// Relief 3D: India, or any one state, as a raised relief model rendered with WebGL (three.js) — the one non-vector view.
// Styles: realistic, spectral (stretched to the area shown), strata (grey layers), data (2011 Census by district, painted on the land).
// Extras: edges snapped to the vector outline, sea floor and neighbouring land, rivers / borders / places draped on the surface,
// golden-hour light with soft valley shading, fly-through tours, rising water, two states side by side at one scale,
// and saving as PNG, transparent PNG, a poster or a 10-second turntable video.
import { fmt, esc } from '../core/stats.js';
import { rampFor } from '../core/palette.js';

export function createRelief(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, geo, cfg } = app,
    $ = id => document.getElementById(id),
    root = $('insp'),
    Hp = () => app.vfacts.helpers();
  const REAL = [
    [0, '#93bb86'],
    [150, '#adca94'],
    [350, '#cfdaa6'],
    [600, '#e6dfae'],
    [900, '#ecd3a0'],
    [1400, '#dab382'],
    [2200, '#c09672'],
    [3200, '#a8846e'],
    [4300, '#bbaea6'],
    [5000, '#e0dad5'],
    [5800, '#fbfaf7'],
  ];
  const BG = { white: ['#ffffff', 0.26], paper: ['#fdf8f7', 0.3], blue: ['#2e6aa6', 0.45], navy: ['#173e6b', 0.5] };
  const STY = { real: 'Realistic', spectral: 'Colourful', strata: 'Terraced', data: 'Data' };
  // Terraced looks. The style keeps its old key ('strata') so saved links still work.
  const LOOKS = { colour: 'Colours', clay: 'Clay', paper: 'Paper', wood: 'Wood' };
  const HYPSO = [
    [0, '#1f8a86'],
    [120, '#3fa597'],
    [300, '#9cc98f'],
    [600, '#e6dc8c'],
    [1100, '#f2c445'],
    [1900, '#e8902a'],
    [2900, '#cf5a26'],
    [3900, '#a63a22'],
    [4700, '#7e5a4a'],
    [5300, '#e6e1d8'],
    [8600, '#ffffff'],
  ];
  const DATA = {
    lit: ['Can read and write (%)', r => (r.literate / r.pop) * 100],
    sex: ['Women per 1,000 men', r => (r.female / r.male) * 1000],
    elec: ['Homes with electric light (%)', r => r.elec],
    toilet: ['Homes with a toilet (%)', r => r.toilet],
    tap: ['Homes with tap water (%)', r => r.tap],
    phone: ['Homes with a phone (%)', r => r.phone],
  };
  // Published summit heights (rounded); shown when they fall inside the area
  const PEAKS = [
    ['Kangchenjunga', 88.147, 27.703, 8586],
    ['Nanda Devi', 79.97, 30.376, 7816],
    ['Kamet', 79.592, 30.92, 7756],
    ['Saser Kangri', 77.752, 34.867, 7672],
    ['Saramati', 94.98, 25.74, 3841],
    ['Anamudi', 77.062, 10.17, 2695],
    ['Doddabetta', 76.736, 11.402, 2637],
    ['Guru Shikhar', 72.776, 24.654, 1722],
    ['Dhupgarh', 78.336, 22.448, 1350],
  ];
  const TOURS = {
    himalaya: [
      'Along the Himalaya',
      [
        [74.8, 34.0, 'The Kashmir valley, ringed by the Pir Panjal and the Great Himalaya.'],
        [77.6, 34.2, 'Ladakh: a high, cold desert behind the main range.'],
        [77.3, 31.9, 'Himachal Pradesh: ranges rise steeply from the plains.'],
        [79.9, 30.4, 'Nanda Devi, 7,816 m, in Uttarakhand.'],
        [88.2, 27.6, 'Kangchenjunga, 8,586 m, on the Sikkim–Nepal border: the third-highest mountain on Earth.'],
        [92.6, 27.8, 'Arunachal Pradesh, where the range bends south.'],
      ],
      1000,
      30,
      0,
    ],
    brahmaputra: [
      'Up the Brahmaputra',
      [
        [90.2, 25.9, 'The river turns south into Bangladesh near Dhubri.'],
        [92.3, 26.3, 'The middle Assam valley: wide, flat and flooded most monsoons.'],
        [94.4, 27.3, 'Upper Assam, between the Himalaya and the Patkai hills.'],
        [95.3, 28.0, 'The Siang comes out of the mountains from Tibet.'],
      ],
      750,
      34,
      -25,
    ],
    ghats: [
      'Down the Western Ghats',
      [
        [73.6, 20.0, 'The northern Sahyadri rise behind the Konkan coast.'],
        [73.7, 17.9, 'Mahabaleshwar and the source of the Krishna.'],
        [74.4, 14.9, 'The Goa–Karnataka ghats, thick with forest.'],
        [76.5, 11.6, 'The Nilgiris and Wayanad.'],
        [77.1, 10.1, 'Anamudi, 2,695 m, the highest point south of the Himalaya.'],
      ],
      650,
      30,
      -70,
    ],
  };
  let T = null,
    R = null,
    scene,
    cam,
    sun,
    hemi,
    ground,
    water,
    cv = null,
    open = false,
    raf = 0,
    failed = false,
    tourT = null,
    rec = null;
  const o = {
    safe: false,
    scope: 0,
    style: 'real',
    bg: 'paper',
    ex: null,
    az: 315,
    golden: false,
    sea: false,
    rivers: true,
    borders: true,
    places: true,
    level: 0,
    data: 'lit',
    cmp: 0,
    look: 'colour',
    layers: 24,
    reveal: null,
    sunT: null, // minutes after midnight, India time; null = the fixed light
    month: new Date().getMonth() + 1,
    snow: false,
    slice: null, // 0 (north edge) .. 1 (south edge); null = off
  };
  const orb = { th: 0, ph: 58, d: 1, tx: 0, tz: 0 },
    cache = new Map();
  let parts = [],
    over = [],
    labels = [],
    G0 = null;
  const realRamp = d3
      .scaleLinear(
        REAL.map(s => s[0]),
        REAL.map(s => s[1]),
      )
      .clamp(true),
    PW = 0.72;
  const hypso = d3
    .scaleLinear(
      HYPSO.map(s => s[0]),
      HYPSO.map(s => s[1]),
    )
    .clamp(true);
  const TER = () => o.style === 'strata';
  const specC = t => (o.safe ? d3.interpolateCividis(0.04 + 0.92 * t) : d3.interpolateSpectral(1 - 0.04 - 0.92 * t)); // cividis stays readable with colour-blindness
  const phone = () => matchMedia('(max-width:700px)').matches,
    fitK = () => {
      const r = root.getBoundingClientRect();
      return Math.max(1, (0.82 * r.height) / Math.max(120, r.height - covered().reduce((a, b) => a + b)), r.height / r.width);
    },
    // height taken by the header and by the control bar; the model stands in the middle of what is left
    covered = () => {
      const r = root.getBoundingClientRect(),
        top = root.querySelector('.ibar')?.getBoundingClientRect(),
        bar = $('rlBar')?.getBoundingClientRect();
      return [top?.height ? top.bottom - r.top : 0, bar?.height ? r.bottom - bar.top : 0];
    };

  // ---------- geometry for one area
  // a scope is all of India (0), a state (its id) or a district (minus its id)
  const featOf = s => (s > 0 ? I.feat[0].get(s) : I.feat[1]?.get(-s));
  const nameOf = s => {
    if (!s) return 'India';
    if (s > 0) return D.names[s - 1];
    const d = app.X.districts[-s - 1];
    return d ? app.compare.parts().dname(d[0], d[1]) : 'District';
  };
  const ringsOf = scope => (scope ? (g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat())(featOf(scope).geometry) : D.border);
  const breathe = () => new Promise(r => setTimeout(r, 0));

  // ---------- the real sun for a place, a date and a time (a standard low-precision solar formula, good to about a degree)
  function sunPos(ms, lat, lon) {
    const rad = Math.PI / 180,
      d = ms / 86400000 - 10957.5, // days from noon, 1 January 2000
      g = (357.529 + 0.98560028 * d) * rad,
      q = 280.459 + 0.98564736 * d,
      L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
      e = (23.439 - 0.00000036 * d) * rad,
      ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)),
      dec = Math.asin(Math.sin(e) * Math.sin(L)),
      gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24,
      H = (gmst * 15 + lon) * rad - ra,
      phi = lat * rad,
      alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)),
      az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
    return { alt: alt / rad, az: ((az / rad) % 360 + 360) % 360 };
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // a date in the chosen month (today, if it is this month), at a time given in India time (UTC + 5:30)
  const dateAt = mins => {
    const now = new Date(),
      day = o.month === now.getMonth() + 1 ? now.getDate() : 15;
    return Date.UTC(now.getFullYear(), o.month - 1, day, 0, mins - 330);
  };
  const centre = () => (G0 ? [G0.cl, G0.cb] : [80, 22]);
  const sunAt = mins => sunPos(dateAt(mins), centre()[1], centre()[0]);
  function dayLimits() {
    let rise = null,
      set = null,
      prev = sunAt(240).alt;
    for (let m = 245; m <= 1320; m += 5) {
      const a = sunAt(m).alt;
      if (prev < 0 && a >= 0 && rise == null) rise = m;
      if (prev >= 0 && a < 0) set = m;
      prev = a;
    }
    return [rise ?? 360, set ?? 1110];
  }
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  // where snow lies, roughly: lowest in late January, highest in late July, higher towards the equator (an estimate, not a survey)
  const snowLine = lat => 3750 - 1250 * Math.cos((2 * Math.PI * (o.month - 1.5)) / 12) + (32 - lat) * 120;
  const SNOW = d3.rgb('#f3f5f7');
  function snowMix(c, e, lat) {
    if (!o.snow) return c;
    const t = Math.max(0, Math.min(1, (e - snowLine(lat)) / 450 + 0.5));
    if (!t) return c;
    return d3.rgb(c.r + (SNOW.r - c.r) * t, c.g + (SNOW.g - c.g) * t, c.b + (SNOW.b - c.b) * t);
  }
  async function build(scope) {
    if (cache.has(scope)) return cache.get(scope);
    const R0 = D.R,
      rings = ringsOf(scope);
    let lo0, lo1, la0, la1, F;
    if (!scope) {
      lo0 = D.lon0;
      la1 = D.lat1;
      lo1 = lo0 + (D.W - 1) / R0;
      la0 = la1 - (D.H - 1) / R0;
      F = phone() ? 1 : 2;
    } else {
      const b = d3.geoBounds(featOf(scope)),
        pad = 0.06;
      lo0 = b[0][0] - pad;
      lo1 = b[1][0] + pad;
      la0 = b[0][1] - pad;
      la1 = b[1][1] + pad;
      F = Math.max(1, Math.min(10, Math.round(460 / (Math.max(lo1 - lo0, la1 - la0) * R0))));
    }
    const st = 1 / (R0 * F),
      W = Math.round((lo1 - lo0) / st) + 1,
      H = Math.round((la1 - la0) / st) + 1,
      LON = x => lo0 + x * st,
      LAT = y => la1 - y * st,
      IN = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      if (y % 60 === 59) await breathe();
      const la = LAT(y),
        xs = [];
      for (const r of rings)
        for (let i = 0, n = r.length; i < n; i++) {
          const a = r[i],
            b = r[(i + 1) % n];
          if (a[1] > la !== b[1] > la) xs.push(a[0] + ((la - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.max(0, Math.ceil((xs[k] - lo0) / st)),
          x1 = Math.min(W - 1, Math.floor((xs[k + 1] - lo0) / st));
        for (let x = x0; x <= x1; x++) IN[y * W + x] = 1;
      }
    }
    const vid = new Int32Array(W * H).fill(-1),
      lon = [],
      lat = [],
      gi = [],
      idx = [],
      edges = new Map();
    const V = i => {
      if (vid[i] >= 0) return vid[i];
      vid[i] = lon.length;
      lon.push(LON(i % W));
      lat.push(LAT((i / W) | 0));
      gi.push(i);
      return vid[i];
    };
    const E = (p, q) => {
      const k = p < q ? p * 4e6 + q : q * 4e6 + p;
      edges.has(k) ? edges.delete(k) : edges.set(k, [p, q]);
    };
    for (let y = 0; y < H - 1; y++) {
      if (y % 80 === 79) await breathe();
      for (let x = 0; x < W - 1; x++) {
        const i = y * W + x,
          j = i + 1,
          k = i + W,
          l = k + 1;
        if (IN[i] && IN[k] && IN[j]) {
          const a = V(i),
            b = V(k),
            c = V(j);
          idx.push(a, b, c);
          E(a, b);
          E(b, c);
          E(c, a);
        }
        if (IN[j] && IN[k] && IN[l]) {
          const a = V(j),
            b = V(k),
            c = V(l);
          idx.push(a, b, c);
          E(a, b);
          E(b, c);
          E(c, a);
        }
      }
    }
    // snap the outer vertices onto the vector outline, so the edge follows the real border instead of the grid's steps
    const hs = st,
      hash = new Map(),
      key = (x, y) => x * 100003 + y;
    for (const r of rings)
      for (let i = 0, n = r.length; i < n; i++) {
        const a = r[i],
          b = r[(i + 1) % n],
          m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (st / 3)));
        for (let t = 0; t < m; t++) {
          const p = [a[0] + ((b[0] - a[0]) * t) / m, a[1] + ((b[1] - a[1]) * t) / m],
            k = key(Math.floor(p[0] / hs), Math.floor(p[1] / hs));
          (hash.get(k) || hash.set(k, []).get(k)).push(p);
        }
      }
    const bset = new Set();
    for (const [p, q] of edges.values()) {
      bset.add(p);
      bset.add(q);
    }
    for (const v of bset) {
      const cx = Math.floor(lon[v] / hs),
        cy = Math.floor(lat[v] / hs);
      let best = null,
        bd = (2 * st) ** 2;
      for (let dx = -2; dx <= 2; dx++)
        for (let dy = -2; dy <= 2; dy++)
          for (const p of hash.get(key(cx + dx, cy + dy)) || []) {
            const d = (p[0] - lon[v]) ** 2 + (p[1] - lat[v]) ** 2;
            if (d < bd) {
              bd = d;
              best = p;
            }
          }
      if (best) {
        lon[v] = best[0];
        lat[v] = best[1];
      }
    }
    await breathe();
    const nTop = lon.length,
      ev = new Float32Array(nTop);
    let mn = 1e9,
      mx = -1e9;
    for (let v = 0; v < nTop; v++) {
      if (v % 60000 === 59999) await breathe();
      const e = Math.max(0, app.hires.sample(lon[v], lat[v]) || 0);
      ev[v] = e;
      if (e < mn) mn = e;
      if (e > mx) mx = e;
    }
    // soft valley shading: darker where the neighbours stand higher
    const ao = new Float32Array(nTop).fill(1),
      sc = Math.max(150, (mx - mn) / 10);
    for (let v = 0; v < nTop; v++) {
      const i = gi[v],
        x = i % W,
        y = (i / W) | 0;
      if (bset.has(v)) continue;
      let s = 0,
        c = 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        const j = (y + dy) * W + x + dx;
        if (vid[j] >= 0) {
          s += ev[vid[j]];
          c++;
        }
      }
      if (c) ao[v] = Math.max(0.62, Math.min(1.06, 1 - ((s / c - ev[v]) / sc) * 0.35));
    }
    const walls = [];
    for (const [p, q] of edges.values()) walls.push(p, q);
    const kx = Math.cos((((la0 + la1) / 2) * Math.PI) / 180),
      cl = (lo0 + lo1) / 2,
      cb = (la0 + la1) / 2;
    const B = {
      scope,
      W,
      H,
      st,
      lon,
      lat,
      ev,
      ao,
      gi,
      idx,
      walls,
      nTop,
      mn,
      mx,
      kx,
      cl,
      cb,
      X: lo => (lo - cl) * 111.32 * kx,
      Z: la => -(la - cb) * 111.32,
      half: ((lo1 - lo0) / 2) * 111.32 * kx,
      ext: Math.max((lo1 - lo0) * 111.32 * kx, (la1 - la0) * 111.32),
      lo0,
      lo1,
      la0,
      la1,
    };
    cache.set(scope, B);
    if (cache.size > 8) cache.delete(cache.keys().next().value);
    return B;
  }

  // ---------- heights
  const exOf = () =>
    o.ex ??
    (base => Math.max(3, Math.min(90, base / Math.pow(Math.max(400, Math.max(...parts.map(p => p.B.mx))) / 1000, PW))))(
      G0.ext * (o.scope ? 0.06 : 0.026) * (TER() ? 1.8 : 1),
    );
  // Terraced: equal steps in the stretched height (power 0.72), so the lowlands get more layers than the peaks.
  // f runs 0..layers over the highest point of everything on screen; each step rises over its last 22%.
  const topMx = () => Math.max(400, ...parts.map(p => p.B.mx));
  const layerF = e => Math.pow(Math.max(0, e) / topMx(), PW) * o.layers;
  const softStep = f => {
    const t = f - Math.floor(f);
    let s = Math.min(1, Math.max(0, (t - 0.78) / 0.22));
    s = s * s * (3 - 2 * s);
    return Math.floor(f) + s;
  };
  const lift = () => G0.ext * 0.004,
    base = () => -G0.ext * (TER() ? 0.05 : 0.012);
  const hTop = e => {
    if (TER()) {
      const full = exOf() * Math.pow(topMx() / 1000, PW);
      let y = (softStep(layerF(e)) / o.layers) * full;
      if (o.reveal != null) y = Math.min(y, o.reveal * full);
      return lift() + y;
    }
    return lift() + exOf() * Math.pow(Math.max(0, e) / 1000, PW);
  };
  // metres at the middle of layer k, for colours and the legend
  const layerMid = k => topMx() * Math.pow(Math.min(1, (k + 0.5) / o.layers), 1 / PW);
  const seaY = dep => -exOf() * 0.55 * Math.pow(dep / 1000, PW);
  function depthNear(lo, la) {
    let best = 0;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const c = geo.cellAt(lo + dx / D.R, la + dy / D.R);
        if (c >= 0 && geo.isO(c)) best = Math.max(best, D.DEPTH[c]);
      }
    return best;
  }

  // ---------- meshes
  const linC = h => {
    const q = d3.rgb(h),
      c = new T.Color().setRGB(q.r / 255, q.g / 255, q.b / 255, T.SRGBColorSpace);
    return c;
  };
  const sideTexs = {};
  function sideTex() {
    const look = o.look;
    if (sideTexs[look]) return sideTexs[look];
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d'),
      H = 1024,
      woodH = 70;
    const body = { colour: '#efe3c2', clay: '#efe7d6', paper: '#f4efe4', wood: '#d9b78c' }[look];
    g.fillStyle = body;
    g.fillRect(0, 0, 1024, H);
    if (look === 'wood') {
      // plywood: thin dark glue lines, evenly spaced
      for (let y = 18; y < H - woodH; y += 22) {
        g.fillStyle = 'rgba(90,58,30,.35)';
        g.fillRect(0, y, 1024, 2);
      }
    } else if (look === 'paper') {
      for (let y = 20; y < H - woodH; y += 26) {
        g.fillStyle = 'rgba(120,108,90,.22)';
        g.fillRect(0, y, 1024, 1.5);
      }
    } else {
      // soft wavy rock layers
      for (let k = 0; k < 26; k++) {
        const y0 = 20 + k * 36 + Math.sin(k * 7.1) * 8,
          a = 4 + (k % 3) * 3,
          ph = k * 1.7;
        if (y0 > H - woodH - 10) break;
        g.beginPath();
        for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y0 + Math.sin(x / 61 + ph) * a + Math.sin(x / 23 + ph * 2) * 2);
        g.strokeStyle = look === 'clay' ? 'rgba(150,135,110,.35)' : k % 3 ? 'rgba(160,122,82,.5)' : 'rgba(150,110,70,.75)';
        g.lineWidth = k % 3 ? 2 : 3.5;
        g.stroke();
      }
    }
    // wooden base strip at the bottom
    g.fillStyle = look === 'wood' ? '#6e4426' : '#a06c42';
    g.fillRect(0, H - woodH, 1024, woodH);
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = 'rgba(70,40,20,.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      const y0 = H - woodH + 6 + k * 7;
      for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y0 + Math.sin(x / 90 + k) * 2.5);
      g.stroke();
    }
    g.fillStyle = 'rgba(40,25,15,.5)';
    g.fillRect(0, H - woodH - 2, 1024, 2);
    const t = new T.CanvasTexture(c);
    t.wrapS = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return (sideTexs[look] = t);
  }
  function makePart(B, off) {
    const n = B.nTop + B.walls.length * 2,
      pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      idx = [...B.idx];
    for (let k = 0; k < B.walls.length; k += 2) {
      const a = B.nTop + k * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: T.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    m.position.x = off;
    scene.add(m);
    // texture copy of the top colours (the soft-light renderer reads textures, not vertex colours)
    const uv = new Float32Array(n * 2);
    for (let v = 0; v < B.nTop; v++) {
      const i = B.gi[v];
      uv[v * 2] = ((i % B.W) + 0.5) / B.W;
      uv[v * 2 + 1] = 1 - (((i / B.W) | 0) + 0.5) / B.H;
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const tex = new T.DataTexture(new Uint8Array(B.W * B.H * 4), B.W, B.H, T.RGBAFormat);
    tex.flipY = true;
    tex.colorSpace = T.SRGBColorSpace;
    tex.magFilter = tex.minFilter = T.LinearFilter;
    // Terraced sides: one quad per outline edge, textured with rock layers over a wooden base
    const nw = B.walls.length / 2,
      sp = new Float32Array(nw * 4 * 3),
      su = new Float32Array(nw * 4 * 2),
      si = [];
    for (let k = 0; k < nw; k++) si.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3);
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    sg.setAttribute('uv', new T.BufferAttribute(su, 2));
    sg.setIndex(si);
    const side = new T.Mesh(sg, new T.MeshStandardMaterial({ map: sideTex(), roughness: 0.9, side: T.DoubleSide }));
    side.castShadow = side.receiveShadow = true;
    side.position.x = off;
    side.visible = false;
    scene.add(side);
    const wb = new Float32Array(B.walls.length);
    for (let k = 0; k < B.walls.length; k++) {
      const v = B.walls[k];
      wb[k] = depthNear(B.lon[v], B.lat[v]);
    }
    return { B, m, off, wb, tex, side };
  }
  function heights() {
    const ex = exOf(),
      bs = base();
    for (const P of parts) {
      const { B, m, wb } = P,
        p = m.geometry.attributes.position.array;
      for (let v = 0; v < B.nTop; v++) {
        p[v * 3] = B.X(B.lon[v]);
        p[v * 3 + 1] = hTop(B.ev[v]);
        p[v * 3 + 2] = B.Z(B.lat[v]);
      }
      for (let k = 0; k < B.walls.length; k++) {
        const v = B.walls[k],
          a = B.nTop + (k >> 1) * 4 + (k & 1),
          x = B.X(B.lon[v]),
          z = B.Z(B.lat[v]),
          bottom = TER() ? hTop(B.ev[v]) : o.sea && !o.scope && wb[k] ? Math.min(bs, seaY(wb[k])) : bs;
        p[a * 3] = x;
        p[a * 3 + 1] = hTop(B.ev[v]);
        p[a * 3 + 2] = z;
        p[(a + 2) * 3] = x;
        p[(a + 2) * 3 + 1] = bottom;
        p[(a + 2) * 3 + 2] = z;
      }
      m.geometry.attributes.position.needsUpdate = true;
      m.geometry.computeVertexNormals();
      m.geometry.computeBoundingSphere();
      sides(P, bs);
    }
    ground.position.y = (o.sea && !o.scope ? seaY(5200) : bs) - 0.5;
    if (TER()) ground.position.y = bs - G0.ext * 0.0005;
    water.visible = o.level > 0 || (o.sea && !o.scope);
    water.position.y = o.level > 0 ? hTop(o.level) : lift() * 0.3;
    water.material.opacity = o.level > 0 ? 0.62 : 0.28;
    if (o.reveal == null) {
      surround();
      overlays();
    } else for (const x of over) x.visible = false;
    if (o.slice != null && o.reveal == null) slice();
    ptDirty = true;
    return ex;
  }
  // the Terraced block's sides: rock layers in world height, a wooden base at the bottom
  function sides(P, bs) {
    const { B, side } = P;
    side.visible = TER();
    if (!TER()) return;
    const p = side.geometry.attributes.position.array,
      u = side.geometry.attributes.uv.array,
      span = exOf() * Math.pow(topMx() / 1000, PW) + lift() - bs,
      k0 = 1 / Math.max(1, G0.ext * 0.35);
    for (let k = 0; k < B.walls.length; k += 2) {
      const q = (k / 2) * 4;
      for (let j = 0; j < 2; j++) {
        const v = B.walls[k + j],
          x = B.X(B.lon[v]),
          z = B.Z(B.lat[v]),
          y = hTop(B.ev[v]),
          uu = (x + 0.6 * z) * k0;
        p.set([x, y, z], (q + j) * 3);
        p.set([x, bs, z], (q + 2 + j) * 3);
        u.set([uu, (y - bs) / span], (q + j) * 2);
        u.set([uu, 0], (q + 2 + j) * 2);
      }
    }
    side.geometry.attributes.position.needsUpdate = true;
    side.geometry.attributes.uv.needsUpdate = true;
    side.geometry.computeVertexNormals();
    side.geometry.computeBoundingSphere();
    side.material.map = sideTex();
    side.material.needsUpdate = true;
  }
  // colour for one top vertex of the Terraced block, by look
  function terColour(e, steep, out) {
    const f = layerF(e),
      k = Math.min(o.layers - 1, Math.floor(f)),
      t = f - Math.floor(f),
      riser = t > 0.76 ? 1 : 0;
    let c;
    if (o.look === 'colour') c = d3.rgb(hypso(layerMid(k)));
    else if (o.look === 'clay') c = d3.rgb('#ece3cc');
    else if (o.look === 'paper') c = d3.rgb(d3.interpolateRgb('#f7f3ea', '#b3a68e')(k / Math.max(1, o.layers - 1)));
    else c = d3.rgb(k % 2 ? '#d8b383' : '#cfa676');
    let m = 1 - 0.38 * steep;
    if (o.look === 'wood' && riser) c = d3.rgb(d3.interpolateRgb(c, '#4a2c18')(0.35 + 0.6 * steep));
    else if (riser) m *= o.look === 'paper' ? 0.86 : 0.8;
    out.r = c.r * m;
    out.g = c.g * m;
    out.b = c.b * m;
  }
  async function colours() {
    const lo = Math.min(...parts.map(p => p.B.mn)),
      hi = Math.max(...parts.map(p => p.B.mx)),
      span = Math.max(1, hi - lo);
    let dataF = null,
      dataR = null;
    if (o.style === 'data') {
      const C = await Hp().loadCensus();
      await app.sr.load(1);
      const f = DATA[o.data][1],
        vals = [...C.d.values()]
          .map(f)
          .filter(Number.isFinite)
          .sort((a, b) => a - b);
      dataR = [d3.quantile(vals, 0.02), d3.quantile(vals, 0.98)];
      const sc = d3.scaleLinear(dataR, [0, 1]).clamp(true),
        rp = d3.piecewise(d3.interpolateRgb, rampFor(o.data));
      dataF = (lon, lat) => {
        const r = C.d.get(app.sr.idAt(1, lon, lat));
        const v = r && f(r);
        return Number.isFinite(v) ? rp(sc(v)) : '#d8d2c6';
      };
    }
    const top =
      o.style === 'real'
        ? e => realRamp(e)
        : o.style === 'spectral'
          ? e => specC(Math.min(1, (e - lo) / span))
          : null;
    const wallC = d3.rgb({ real: '#8f765f', spectral: '#3b3550', strata: '#8c8984', data: '#3e4a5a' }[o.style]);
    const tc = { r: 0, g: 0, b: 0 };
    for (const { B, m, tex } of parts) {
      const c = m.geometry.attributes.color.array,
        nrm = m.geometry.attributes.normal.array,
        img = tex.image.data;
      for (let v = 0; v < B.nTop; v++) {
        let h;
        if (TER()) {
          terColour(B.ev[v], Math.min(1, (1 - nrm[v * 3 + 1]) / 0.45), tc);
          const a = 0.55 + 0.45 * B.ao[v],
            sn = snowMix(d3.rgb(tc.r, tc.g, tc.b), B.ev[v], B.lat[v]);
          h = d3.rgb(sn.r * a, sn.g * a, sn.b * a);
          const i = B.gi[v] * 4;
          img[i] = h.r;
          img[i + 1] = h.g;
          img[i + 2] = h.b;
          img[i + 3] = 255;
        } else {
          const q0 = dataF ? d3.rgb(dataF(B.lon[v], B.lat[v])) : snowMix(d3.rgb(top(B.ev[v])), B.ev[v], B.lat[v]),
            a = B.ao[v];
          h = d3.rgb(q0.r * a, q0.g * a, q0.b * a);
        }
        const q = linC(h);
        c[v * 3] = q.r;
        c[v * 3 + 1] = q.g;
        c[v * 3 + 2] = q.b;
      }
      if (TER()) {
        // spread colours one texel past the edge, so filtering does not pull in black
        for (let pass = 0; pass < 2; pass++)
          for (let i = 0; i < B.W * B.H; i++) {
            if (img[i * 4 + 3]) continue;
            for (const d of [1, -1, B.W, -B.W]) {
              const j = i + d;
              if (j >= 0 && j < B.W * B.H && img[j * 4 + 3] === 255) {
                img.copyWithin(i * 4, j * 4, j * 4 + 3);
                img[i * 4 + 3] = 254;
                break;
              }
            }
          }
        tex.needsUpdate = true;
      }
      for (let k = B.nTop; k < B.nTop + B.walls.length * 2; k++) {
        const q = linC((k - B.nTop) % 4 >= 2 ? wallC.darker(1) : wallC);
        c[k * 3] = q.r;
        c[k * 3 + 1] = q.g;
        c[k * 3 + 2] = q.b;
      }
      m.geometry.attributes.color.needsUpdate = true;
      m.material.flatShading = false;
      m.material.vertexColors = !TER();
      m.material.map = TER() ? tex : null;
      m.material.roughness = TER() ? 0.85 : 0.93;
      m.material.needsUpdate = true;
    }
    legend(lo, hi, dataR);
    ptDirty = true;
    kick();
  }

  // sea floor and neighbouring land around India (coarse grid)
  let around = null;
  function surround() {
    if (around) {
      around.geometry.dispose();
      scene.remove(around);
      around = null;
    }
    if (!o.sea || o.scope) return;
    const W = D.W,
      H = D.H,
      ex = exOf(),
      pos = new Float32Array(W * H * 3),
      col = new Float32Array(W * H * 3),
      idx = [],
      B = G0;
    const deep = d3.scaleLinear([0, 150, 1500, 4000], ['#a7cbe0', '#7fb0d3', '#3f74b3', '#1d3f6e']).clamp(true),
      land = d3.scaleLinear([0, 1000, 5000], ['#d8d2c6', '#bdb5a8', '#ece9e4']).clamp(true),
      isIn = i => geo.isI(i) && !geo.isO(i);
    for (let i = 0; i < W * H; i++) {
      const lo = geo.lonOf(i % W),
        la = geo.latOf((i / W) | 0),
        oc = geo.isO(i);
      let y, h;
      if (oc) {
        y = seaY(D.DEPTH[i]);
        h = deep(D.DEPTH[i]);
      } else if (isIn(i)) {
        y = -lift();
        h = '#d8d2c6';
      } else {
        y = lift() * 0.6 + ex * Math.pow(Math.max(0, D.E[i]) / 1000, PW) * 0.97;
        h = land(D.E[i]);
      }
      pos[i * 3] = B.X(lo);
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = B.Z(la);
      const q = linC(h);
      col[i * 3] = q.r;
      col[i * 3 + 1] = q.g;
      col[i * 3 + 2] = q.b;
    }
    for (let y = 0; y < H - 1; y++)
      for (let x = 0; x < W - 1; x++) {
        const i = y * W + x;
        if (isIn(i) && isIn(i + 1) && isIn(i + W) && isIn(i + W + 1)) continue;
        idx.push(i, i + W, i + 1, i + 1, i + W, i + W + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    around = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    around.receiveShadow = true;
    scene.add(around);
  }

  // rivers, borders and places draped on the surface
  function insideScope(lo, la) {
    if (!o.scope) {
      const c = geo.cellAt(lo, la);
      return c >= 0 && geo.isI(c) && !geo.isO(c);
    }
    return o.scope > 0 ? app.sr.idAt(0, lo, la) === o.scope : app.sr.idAt(1, lo, la) === -o.scope;
  }
  function ribbon(lines, w, color) {
    const pos = [],
      idx = [],
      B = G0,
      eps = G0.ext * 0.0012;
    for (const l of lines) {
      let run = [];
      const flush = () => {
        if (run.length > 1) {
          for (let k = 0; k < run.length; k++) {
            const a = run[Math.max(0, k - 1)],
              b = run[Math.min(run.length - 1, k + 1)],
              dx = B.X(b[0]) - B.X(a[0]),
              dz = B.Z(b[1]) - B.Z(a[1]),
              L = Math.hypot(dx, dz) || 1,
              nx = ((-dz / L) * w) / 2,
              nz = ((dx / L) * w) / 2,
              x = B.X(run[k][0]),
              z = B.Z(run[k][1]),
              y = hTop(Math.max(0, app.hires.sample(...run[k]) || 0)) + eps,
              n = pos.length / 3;
            pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
            if (k) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
          }
        }
        run = [];
      };
      for (const p of l) {
        if (insideScope(p[0], p[1])) run.push(p);
        else flush();
      }
      flush();
    }
    if (!pos.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    scene.add(m);
    return m;
  }
  function overlays() {
    for (const m of over) {
      m.geometry.dispose();
      scene.remove(m);
    }
    over = [];
    const w = G0.ext * (o.scope ? 0.0028 : 0.0016);
    if (o.rivers) {
      const rs = (D.rivers || []).filter(r => r.r <= (o.scope ? 7 : 4)).map(r => r.p);
      const m = ribbon(rs, w, o.style === 'spectral' || o.style === 'data' ? '#ffffff' : '#2f6f9f');
      if (m) over.push(m);
    }
    if (o.borders) {
      const ls = o.scope ? I.Gm.districts || [] : D.states;
      const m = ribbon(ls, w * 0.7, o.bg === 'navy' || o.bg === 'blue' ? '#f4efe6' : '#3b332b');
      if (m) over.push(m);
    }
    labels = [];
    if (o.places) {
      const h = Hp(),
        cities = (cfg.labels || []).filter(l => !l[4] && l[3] <= (o.scope ? 3 : 2)).map(l => [l[0], l[1], l[2], 'city']);
      if (o.scope) {
        const cap = o.scope > 0 && h.CAP[D.names[o.scope - 1]];
        if (cap && !cities.some(c => c[0] === cap[0])) cities.push([cap[0], cap[1], cap[2], 'city']);
      }
      const T0 = (app.X.towns || [])
        .filter(t => (o.scope ? t[3] >= 250000 : t[3] >= 4000000) && insideScope(t[1], t[2]))
        .sort((a, b) => b[3] - a[3])
        .slice(0, o.scope ? 10 : 12);
      for (const t of T0)
        if (!cities.some(c => c[0] === t[0] || Math.hypot(c[1] - t[1], c[2] - t[2]) < 0.15)) cities.push([t[0], t[1], t[2], 'city']);
      for (const [n, lo, la, kind] of [...cities, ...PEAKS.map(p => [`${p[0]} ${fmt(p[3])} m`, p[1], p[2], 'peak'])])
        if (insideScope(lo, la)) labels.push({ n, lo, la, kind });
    }
    clipSync();
    drawLabels();
  }
  // ---------- slice: a knife across the block, west to east, moved north to south; its face and its profile
  let sliceM = null,
    sliceL = null;
  const CLIP = [];
  // the land south of the cut is cut away, so the face shows
  function clipSync() {
    if (!R) return;
    R.localClippingEnabled = CLIP.length > 0;
    for (const mat of [...parts.flatMap(P => [P.m.material, P.side.material]), ...over.map(m => m.material)])
      if (mat && mat.clippingPlanes !== (CLIP.length ? CLIP : null)) {
        mat.clippingPlanes = CLIP.length ? CLIP : null;
        mat.clipShadows = true;
        mat.needsUpdate = true;
      }
  }
  function slice() {
    for (const m of [sliceM, sliceL]) if (m) (m.geometry.dispose(), scene.remove(m));
    sliceM = sliceL = null;
    const box = $('rlProf');
    if (o.slice == null || !G0) {
      CLIP.length = 0;
      clipSync();
      drawLabels();
      if (box) box.hidden = true;
      return;
    }
    {
      const la = G0.la1 - o.slice * (G0.la1 - G0.la0);
      CLIP[0] = new T.Plane(new T.Vector3(0, 0, -1), G0.Z(la) + G0.ext * 0.0005);
      clipSync();
      drawLabels();
    }
    const B = G0,
      la = B.la1 - o.slice * (B.la1 - B.la0),
      N = 260,
      bs = base(),
      eps = G0.ext * 0.0015,
      pos = [],
      idx = [],
      line = [],
      prof = [];
    let prev = false;
    for (let i = 0; i <= N; i++) {
      const lo = B.lo0 + ((B.lo1 - B.lo0) * i) / N,
        inside = insideScope(lo, la),
        e = inside ? Math.max(0, app.hires.sample(lo, la) || 0) : null;
      prof.push([(lo - B.lo0) * 111.32 * B.kx, e, lo]);
      if (inside) {
        const x = B.X(lo),
          z = B.Z(la),
          y = hTop(e) + eps,
          n = pos.length / 3;
        pos.push(x, y, z, x, bs, z);
        line.push(x, y + eps, z);
        if (prev) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
      } else if (prev) line.push(NaN, NaN, NaN);
      prev = inside;
    }
    if (pos.length > 6) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      sliceM = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#c2185b', roughness: 0.92, side: T.DoubleSide, transparent: true, opacity: 0.9 }));
      scene.add(sliceM);
      const segs = [];
      for (let k = 0; k + 5 < line.length; k += 3) if (Number.isFinite(line[k]) && Number.isFinite(line[k + 3])) segs.push(...line.slice(k, k + 6));
      const lg = new T.BufferGeometry();
      lg.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
      sliceL = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#2a1a21' }));
      scene.add(sliceL);
    }
    profile(prof, la);
    ptDirty = true;
  }
  function profile(prof, la) {
    const box = $('rlProf');
    if (!box) return;
    box.hidden = false;
    const w = 340,
      h = 130,
      m = { l: 54, r: 10, t: 14, b: 22 },
      ins = prof.filter(p => p[1] != null),
      mx = Math.max(100, d3.max(ins, p => p[1]) || 0),
      x = d3.scaleLinear([0, prof[prof.length - 1][0]], [m.l, w - m.r]),
      y = d3.scaleLinear([0, mx * 1.08], [h - m.b, m.t]),
      area = d3
        .area()
        .defined(p => p[1] != null)
        .x(p => x(p[0]))
        .y0(h - m.b)
        .y1(p => y(p[1])),
      top = ins.reduce((b, p) => (p[1] > b[1] ? p : b), ins[0] || [0, 0, 0]);
    $('rlProfT').textContent = `Slice at ${la.toFixed(2)}° N, west to east`;
    $('rlProfS').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Height along the slice: highest ${fmt(Math.round(top[1]))} metres, ${fmt(Math.round(top[0]))} km from the west edge."><line x1="${m.l}" x2="${w - m.r}" y1="${h - m.b}" y2="${h - m.b}" stroke="#cfc6b4"/><path d="${area(prof)}" fill="#c2185b" fill-opacity=".85"/><path d="${area.lineY1()(prof)}" fill="none" stroke="#2a1a21" stroke-width="1.4"/><text x="${m.l - 6}" y="${y(mx) + 4}" text-anchor="end" font-size="10.5" fill="#6a635a">${fmt(Math.round(mx / 10) * 10)} m</text><text x="${m.l - 6}" y="${h - m.b + 4}" text-anchor="end" font-size="10.5" fill="#6a635a">0 m</text><text x="${m.l}" y="${h - 6}" font-size="10.5" fill="#6a635a">west</text><text x="${w - m.r}" y="${h - 6}" text-anchor="end" font-size="10.5" fill="#6a635a">east · ${fmt(Math.round(prof[prof.length - 1][0]))} km</text>${
      ins.length ? `<circle cx="${x(top[0])}" cy="${y(top[1])}" r="3.5" fill="#2a1a21"/><text x="${Math.min(w - 60, x(top[0]) + 6)}" y="${y(top[1]) - 4}" font-size="11" font-weight="600" fill="#2a1a21">${fmt(Math.round(top[1]))} m</text>` : ''
    }</svg>`;
  }
  const vec = () => new T.Vector3();
  function drawLabels() {
    const box = $('rlLabels');
    if (!box) return;
    if (!labels.length) {
      box.innerHTML = '';
      return;
    }
    const r = cv.getBoundingClientRect(),
      v = vec(),
      B = G0,
      used = [];
    const cut = o.slice != null ? B.la1 - o.slice * (B.la1 - B.la0) : -90;
    box.innerHTML = labels
      .filter(L => L.la >= cut)
      .map(L => {
        v.set(B.X(L.lo), hTop(Math.max(0, app.hires.sample(L.lo, L.la) || 0)) + G0.ext * 0.004, B.Z(L.la)).project(cam);
        if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return '';
        const x = ((v.x + 1) / 2) * r.width,
          y = ((1 - v.y) / 2) * r.height;
        if (used.some(([a, b]) => Math.abs(a - x) < 70 && Math.abs(b - y) < 16)) return '';
        used.push([x, y]);
        return `<span class="rl ${L.kind}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px)">${esc(L.n)}</span>`;
      })
      .join('');
  }

  // ---------- scene, light, camera
  function light() {
    let azd = o.az,
      altd = o.golden ? 17 : 38;
    const real = o.sunT != null && G0;
    if (real) {
      const sp = sunAt(o.sunT);
      azd = sp.az;
      altd = sp.alt;
    }
    const a = (azd * Math.PI) / 180,
      alt = (Math.max(real ? 11 : 3, altd) * Math.PI) / 180,
      d = G0.ext * 1.8;
    sun.position.set(orb.tx + Math.sin(a) * Math.cos(alt) * d, Math.sin(alt) * d, orb.tz - Math.cos(a) * Math.cos(alt) * d);
    sun.target.position.set(orb.tx, 0, orb.tz);
    if (real) {
      // low sun: warm and long shadows; after sunset: a dim blue night
      const night = Math.max(0, Math.min(1, -altd / 6)),
        t = Math.max(0, Math.min(1, altd / 30));
      // night is moonlight: cool and dim, but the shapes still read
      sun.color.set(d3.interpolateRgb(d3.interpolateRgb('#ff9a5a', '#fff3e0')(Math.sqrt(t)), '#a9bce0')(night));
      sun.intensity = (1.7 + 1.5 * Math.sin(Math.max(0, (altd * Math.PI) / 180))) * (1 - night * 0.55);
      hemi.color.set(d3.interpolateRgb(d3.interpolateRgb('#ffe2cc', '#ffffff')(t), '#8796b8')(night));
      hemi.intensity = (0.5 + 0.15 * t) * (1 - 0.2 * night) * (TER() ? 1.6 : 1);
      if (scene.background) scene.background.set(d3.interpolateRgb(BG[o.bg][0], '#2a3650')(night * 0.8));
    } else {
      sun.color.set(o.golden ? '#ffd2a1' : '#fff3e0');
      sun.intensity = o.golden ? 3.3 : 3.0;
      hemi.color.set(o.golden ? '#fff0e0' : '#ffffff');
      hemi.intensity = (o.golden ? 0.5 : 0.62) * (TER() ? 1.6 : 1);
      if (scene.background) scene.background.set(BG[o.bg][0]);
    }
    const s = sun.shadow.camera,
      e = G0.ext * (o.cmp ? 1.3 : 0.8);
    s.left = s.bottom = -e;
    s.right = s.top = e;
    s.far = d * 3;
    s.updateProjectionMatrix();
    ptDirty = true;
  }
  function background(trans) {
    const [c, sh] = BG[o.bg];
    scene.background = trans ? null : new T.Color(c);
    scene.fog = trans ? null : new T.Fog(c, orb.d * 1.6, orb.d * 4.5);
    ground.material.dispose();
    ground.material =
      TER()
        ? new T.MeshStandardMaterial({
            color: o.bg === 'navy' || o.bg === 'blue' ? d3.color(c).brighter(0.6).formatHex() : o.bg === 'white' ? '#ffffff' : '#fbf7ef',
            roughness: 0.95,
          })
        : new T.ShadowMaterial({ opacity: sh });
  }
  function place() {
    const th = (orb.th * Math.PI) / 180,
      ph = (orb.ph * Math.PI) / 180;
    cam.position.set(orb.tx + Math.sin(th) * Math.cos(ph) * orb.d, Math.sin(ph) * orb.d, orb.tz + Math.cos(th) * Math.cos(ph) * orb.d);
    cam.near = orb.d / 60;
    cam.far = orb.d * 8;
    cam.updateProjectionMatrix();
    cam.lookAt(orb.tx, 0, orb.tz);
    if (scene.fog) {
      scene.fog.near = orb.d * 1.6;
      scene.fog.far = orb.d * 4.5;
    }
  }
  function frame() {
    raf = 0;
    if (!open || !R) return;
    place();
    if (ptOn) {
      if (ptDirty) {
        placeSoft();
        PTr.setScene(scene, cam);
        ptDirty = false;
      } else PTr.updateCamera();
      drawLabels();
      if (!ptRaf) ptRaf = requestAnimationFrame(ptLoop);
      return;
    }
    R.render(scene, cam);
    drawLabels();
  }

  // ---------- Build it up: layers rise one after another
  let riseRaf = 0;
  function rise() {
    if (!TER() || !G0) return;
    if (ptOn) softOff();
    cancelAnimationFrame(riseRaf);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now(),
      dur = 2800,
      step = async () => {
        const t = Math.min(1, (performance.now() - t0) / dur);
        o.reveal = t < 1 ? 1 - Math.pow(1 - t, 1.6) : null;
        heights();
        frame();
        if (t < 1) riseRaf = requestAnimationFrame(step);
        else {
          riseRaf = 0;
          await colours();
        }
      };
    step();
  }

  // ---------- Soft light: a path tracer (light simulated ray by ray, like Blender), Terraced only
  let PTr = null,
    ptOn = false,
    ptL = null,
    ptEnv = null,
    ptRaf = 0,
    ptDirty = true;
  const PT_N = 200;
  function placeSoft() {
    const a = (o.az * Math.PI) / 180,
      alt = ((o.golden ? 22 : 42) * Math.PI) / 180,
      d = G0.ext * 2.9;
    ptL.position.set(orb.tx + Math.sin(a) * Math.cos(alt) * d, Math.sin(alt) * d, orb.tz - Math.cos(a) * Math.cos(alt) * d);
    ptL.width = ptL.height = G0.ext * 1.85;
    ptL.color.set(o.golden ? '#ffd9b0' : '#fff6ea');
    ptL.lookAt(orb.tx, 0, orb.tz);
  }
  async function softOn() {
    const btn = $('rlSoft');
    if (!btn || !TER()) return;
    cancelAnimationFrame(riseRaf);
    if (o.reveal != null) {
      o.reveal = null;
      heights();
    }
    btn.setAttribute('aria-pressed', 'true');
    btn.textContent = 'Starting…';
    try {
      if (!PTr) {
        const { WebGLPathTracer } = await import('three-gpu-pathtracer');
        const W = 64,
          H = 32,
          d = new Float32Array(W * H * 4);
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) {
            const up = 1 - j / (H - 1),
              v = 0.35 + 0.65 * up * up;
            d.set([0.84 * v, 0.86 * v, 0.9 * v, 1], (j * W + i) * 4);
          }
        ptEnv = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType);
        ptEnv.mapping = T.EquirectangularReflectionMapping;
        ptEnv.needsUpdate = true;
        ptL = new T.RectAreaLight('#fff6ea', 9, 1, 1);
        PTr = new WebGLPathTracer(R);
        PTr.tiles.set(2, 2);
        PTr.bounces = 5;
        PTr.minSamples = 1;
      }
      scene.remove(sun, hemi);
      scene.add(ptL);
      scene.environment = ptEnv;
      scene.environmentIntensity = 0.75;
      scene.fog = null;
      ptOn = true;
      ptDirty = true;
      kick();
    } catch (e) {
      console.error(e);
      softOff();
      btn.textContent = 'Soft light unavailable here';
    }
  }
  function softOff() {
    ptOn = false;
    cancelAnimationFrame(ptRaf);
    ptRaf = 0;
    if (ptL) scene.remove(ptL);
    if (!sun.parent) scene.add(sun, hemi);
    scene.environment = null;
    background();
    const btn = $('rlSoft');
    if (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = 'Soft light';
    }
    kick();
  }
  function ptLoop() {
    ptRaf = 0;
    if (!ptOn || !open) return;
    const n = Math.floor(PTr.samples),
      btn = $('rlSoft');
    if (n < PT_N) {
      PTr.renderSample();
      ptRaf = requestAnimationFrame(ptLoop);
    }
    if (btn) btn.textContent = n < PT_N ? `Soft light ${Math.round((n / PT_N) * 100)}%` : 'Soft light ✓';
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  function size() {
    if (!R) return;
    const r = root.getBoundingClientRect();
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.setSize(r.width, r.height);
    cam.aspect = r.width / r.height;
    const [top, bar] = covered();
    cam.setViewOffset(r.width, r.height, 0, (bar - top) / 2, r.width, r.height);
    cam.updateProjectionMatrix();
    kick();
  }
  async function init() {
    if (R || failed) return !failed;
    try {
      T = await import('three');
    } catch (e) {
      failed = 'load';
      return false;
    }
    try {
      cv = document.createElement('canvas');
      cv.className = 'reliefc';
      cv.tabIndex = 0;
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', '3D relief map: drag to turn and tilt, arrow keys too');
      R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (e) {
      failed = 'webgl';
      return false;
    }
    root.insertBefore(cv, root.querySelector('.ibar'));
    R.outputColorSpace = T.SRGBColorSpace;
    R.toneMapping = T.NeutralToneMapping;
    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(30, 1, 1, 10000);
    hemi = new T.HemisphereLight('#ffffff', '#8a7a68', 0.62);
    scene.add(hemi);
    sun = new T.DirectionalLight('#fff3e0', 3.0);
    sun.castShadow = true;
    const ms = phone() ? 2048 : 4096;
    sun.shadow.mapSize.set(ms, ms);
    sun.shadow.bias = -0.0004;
    scene.add(sun, sun.target);
    ground = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.3 }));
    ground.scale.set(60000, 60000, 1);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    water = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshStandardMaterial({ color: '#3f86c8', transparent: true, opacity: 0.6, roughness: 0.25, depthWrite: false }),
    );
    water.scale.set(60000, 60000, 1);
    water.rotation.x = -Math.PI / 2;
    water.visible = false;
    scene.add(water);
    pointer();
    addEventListener('resize', () => open && size());
    return true;
  }

  async function rebuild() {
    stopTour();
    if (ptOn) softOff();
    o.reveal = null;
    const busy = $('rlBusy');
    if (busy) busy.hidden = false;
    await new Promise(r => setTimeout(r, 30));
    await app.sr.load(0);
    if (o.scope < 0) await Promise.all([I.districts(), app.sr.load(1)]);
    if (o.scope && o.borders) await I.districts();
    for (const P of parts) {
      P.m.geometry.dispose();
      P.m.material.dispose();
      scene.remove(P.m);
      P.side.geometry.dispose();
      P.side.material.dispose();
      scene.remove(P.side);
      P.tex.dispose();
    }
    parts = [];
    G0 = await build(o.scope);
    parts.push(makePart(G0, 0));
    size();
    if (o.cmp && o.scope && o.cmp !== o.scope) {
      const B2 = await build(o.cmp);
      parts.push(makePart(B2, G0.half + B2.half + G0.ext * 0.12));
    }
    o.ex = null;
    const ex = heights();
    await colours();
    background();
    orb.th = 0;
    orb.ph = o.scope ? 55 : 58;
    orb.tz = 0;
    orb.tx = parts.length > 1 ? parts[1].off / 2 : 0;
    orb.d = (parts.length > 1 ? parts[1].off + parts[1].B.half + G0.half : G0.ext) * (o.scope ? 2.05 : 2.25) * fitK();
    light();
    syncUI(ex);
    slice();
    if (busy) busy.hidden = true;
    kick();
  }

  // ---------- pointer
  function pointer() {
    const pts = new Map();
    let pinch = 0,
      d0 = 1;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      stopTour();
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
        d0 = orb.d;
      }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const p0 = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const lim = d => Math.max(G0.ext * 0.2, Math.min(G0.ext * 5, d));
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        orb.d = lim((d0 * pinch) / Math.hypot(a[0] - b[0], a[1] - b[1]));
        kick();
        return;
      }
      const dx = e.clientX - p0[0],
        dy = e.clientY - p0[1];
      if (e.shiftKey || e.buttons === 2) {
        const th = (orb.th * Math.PI) / 180,
          k = orb.d / 900;
        orb.tx -= (Math.cos(th) * dx - Math.sin(th) * dy) * k;
        orb.tz -= (-Math.sin(th) * dx - Math.cos(th) * dy) * k;
        light();
      } else {
        orb.th -= dx * 0.3;
        orb.ph = Math.max(12, Math.min(89, orb.ph + dy * 0.25));
      }
      kick();
    });
    const up = e => pts.delete(e.pointerId);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        orb.d = Math.max(G0.ext * 0.2, Math.min(G0.ext * 5, orb.d * Math.exp(e.deltaY * 0.0012)));
        kick();
      },
      { passive: false },
    );
    cv.addEventListener('keydown', e => {
      const f = {
        ArrowLeft: () => (orb.th += 6),
        ArrowRight: () => (orb.th -= 6),
        ArrowUp: () => (orb.ph = Math.min(89, orb.ph + 4)),
        ArrowDown: () => (orb.ph = Math.max(12, orb.ph - 4)),
        '+': () => (orb.d /= 1.15),
        '-': () => (orb.d *= 1.15),
      }[e.key];
      if (f) {
        e.preventDefault();
        f();
        kick();
      }
    });
  }

  // ---------- camera moves and tours
  const KM = (lo, la) => [G0.X(lo), G0.Z(la)];
  const VIEWS = {
    all: null,
    himalaya: [80.5, 30.6, 2600, 30, 8],
    northeast: [93.0, 25.9, 1700, 36, -20],
    ghats: [75.6, 13.0, 1700, 32, 65],
    deccan: [77.5, 17.5, 2400, 48, 0],
  };
  function glide(b, ms) {
    const a = { ...orb },
      t0 = performance.now();
    return new Promise(res => {
      const go = () => {
        const t = Math.min(1, (performance.now() - t0) / ms),
          e = d3.easeCubicInOut(t);
        for (const q of ['th', 'ph', 'd', 'tx', 'tz']) orb[q] = a[q] + (b[q] - a[q]) * e;
        light();
        frame();
        if (t < 1 && open && !b.cancel) requestAnimationFrame(go);
        else res();
      };
      go();
    });
  }
  function fly(k) {
    const v = VIEWS[k];
    if (!v) return glide({ th: 0, ph: 58, d: G0.ext * 2.25 * fitK(), tx: 0, tz: 0 }, 1200);
    const [x, z] = KM(v[0], v[1]);
    return glide({ th: v[4], ph: v[3], d: v[2], tx: x, tz: z }, 1200);
  }
  async function tour(k) {
    stopTour();
    const [title, stops, d, ph, th] = TOURS[k],
      me = {};
    tourT = me;
    if (!o.sea) {
      o.sea = true;
      o._tourSea = true;
      $('rlSeaBtn')?.setAttribute('aria-pressed', true);
      heights();
      background();
    }
    const cap = $('rlCap');
    $('rlTourBtns')
      ?.querySelectorAll('button')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.tour === k));
    for (let i = 0; i < stops.length && tourT === me; i++) {
      const [lo, la, text] = stops[i],
        [x, z] = KM(lo, la);
      cap.hidden = false;
      cap.innerHTML = `<span>${esc(title)} · ${i + 1} / ${stops.length}</span>${esc(text)}`;
      await glide(
        {
          th,
          ph,
          d,
          tx: x,
          tz: z,
          get cancel() {
            return tourT !== me;
          },
        },
        i ? 2600 : 1800,
      );
      await new Promise(r => setTimeout(r, 2200));
    }
    if (tourT === me) {
      cap.hidden = true;
      stopTour();
      $('rlTourBtns')
        ?.querySelectorAll('button')
        .forEach(b => b.setAttribute('aria-pressed', false));
    }
  }
  function stopTour() {
    tourT = null;
    if (o._tourSea) {
      o._tourSea = false;
      o.sea = false;
      $('rlSeaBtn')?.setAttribute('aria-pressed', false);
      if (G0) {
        heights();
        background();
        kick();
      }
    }
    const c = $('rlCap');
    if (c) c.hidden = true;
    $('rlTourBtns')
      ?.querySelectorAll('button')
      .forEach(b => b.setAttribute('aria-pressed', false));
  }

  // ---------- rising water
  function waterStats() {
    if (!o.level) return '';
    let a = 0,
      tot = 0;
    for (let i = 0; i < D.W * D.H; i++) {
      if (!(geo.isI(i) && !geo.isO(i))) continue;
      if (o.scope && D.ST[i] !== o.scope) continue;
      const k = geo.cellKm((i / D.W) | 0);
      tot += k;
      if (D.E[i] < o.level) a += k;
    }
    return `${fmt(Math.round(a / 1000) * 1000)} km² below ${fmt(o.level)} m (${Math.round((a / tot) * 100)}%)`;
  }

  // ---------- UI
  function barHTML() {
    const states = [...I.feat[0].keys()].map(id => [id, D.names[id - 1]]).sort((a, b) => a[1].localeCompare(b[1])),
      opt = sel => states.map(([id, n]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(n)}</option>`).join('');
    return `<div class="pbar rbar" id="rlBar"><label class="vh" for="rlScope">Area</label><select id="rlScope"><option value="0">All of India</option>${o.scope < 0 ? `<option value="${o.scope}" selected>${esc(nameOf(o.scope))}</option>` : ''}${opt(o.scope)}</select>
      <div class="seg" role="group" aria-label="Style">${Object.entries(STY)
        .map(([k, t]) => `<button data-st="${k}" aria-pressed="${k === o.style}">${t}</button>`)
        .join('')}</div>
      <div class="rtime"><label class="prx">Time<input type="range" id="rlTime" min="300" max="1260" step="5" value="${o.sunT ?? 720}" aria-label="Time of day, India time" aria-valuetext="${o.sunT == null ? 'off' : hhmm(o.sunT)}"></label><output id="rlTimeV" for="rlTime">${o.sunT == null ? 'Sunlight off' : hhmm(o.sunT)}</output><button class="pill" id="rlDay" aria-pressed="false">Play the day</button></div>
      <button class="pill" id="rlSliceB" aria-pressed="${o.slice != null}" aria-controls="rlProf">Slice</button>
      <button class="pill" id="rlOptBtn" aria-expanded="false" aria-controls="rlOpt">Options</button>
      <button class="pill" id="rlSave">Save</button>
      <button class="pill dark" id="rlBack">Back to the map</button></div>
      <div class="ropt" id="rlOpt" hidden>
        <p class="poph">Look</p><div class="rter" id="rlTer"${TER() ? '' : ' hidden'}><div class="seg" role="group" aria-label="Look">${Object.entries(LOOKS)
        .map(([k, t]) => `<button data-lk="${k}" aria-pressed="${k === o.look}">${t}</button>`)
        .join('')}</div><label class="prx">Layers<input type="range" id="rlLayers" min="6" max="60" step="1" value="${o.layers}" aria-label="Number of layers"></label><button class="pill" id="rlRise">Build it up</button><button class="pill" id="rlSoft" aria-pressed="false">Soft light</button></div><div class="rlook"><label class="prx">Hills<input type="range" id="rlEx" min="1" max="100" value="30" aria-label="Height exaggeration"></label><label class="prx rsun">Light from<input type="range" id="rlAz" min="0" max="359" value="${o.az}" aria-label="Sun direction"></label><div class="prx">Background<div class="bgs" role="group" aria-label="Background">${Object.entries(BG)
        .map(
          ([k, [c]]) =>
            `<button data-bg="${k}" aria-pressed="${k === o.bg}" style="background:${c}" aria-label="${k} background" title="${k}"></button>`,
        )
        .join('')}</div></div><label class="prx rsave" for="rlSaveAs">Save as<select id="rlSaveAs"><option value="png">Picture</option><option value="clear">Picture, no background</option><option value="poster">Poster, A4</option><option value="video">Spinning video, 10 s</option></select></label></div>
        <p class="poph">Time and season</p><div class="row"><label class="tlbl" for="rlMonth">Month</label><select id="rlMonth">${MONTHS.map((n, i) => `<option value="${i + 1}"${i + 1 === o.month ? ' selected' : ''}>${n}</option>`).join('')}</select><button class="pill" data-tg="snow" aria-pressed="${o.snow}">Snow by season</button></div><p class="note" id="rlSunN">The real sun follows the month and the place. Snow is an estimate from height, latitude and month.</p>
        <p class="poph">Show on the land</p><div class="row"><button class="pill" data-tg="rivers" aria-pressed="${o.rivers}">Rivers</button><button class="pill" data-tg="borders" aria-pressed="${o.borders}">Borders</button><button class="pill" data-tg="places" aria-pressed="${o.places}">Places and peaks</button></div>
        <div class="row"><button class="pill" data-tg="golden" aria-pressed="${o.golden}">Golden hour</button><button class="pill" data-tg="safe" aria-pressed="${o.safe}">Colour-blind safe</button><button class="pill" data-tg="sea" aria-pressed="${o.sea}" id="rlSeaBtn">Sea floor and neighbours</button></div>
        <label class="tlbl" for="rlLevel">Raise the sea: <b id="rlLevelV">${o.level ? '+' + fmt(o.level) + ' m' : 'off'}</b></label><input type="range" id="rlLevel" min="0" max="1000" step="10" value="${o.level}"><p class="note" id="rlLevelN">${waterStats()}</p>
        <div id="rlDataBox"${o.style === 'data' ? '' : ' hidden'}><label class="tlbl" for="rlData">Painted on the land (2011, by district)</label><select id="rlData">${Object.entries(
          DATA,
        )
          .map(([k, [t]]) => `<option value="${k}"${k === o.data ? ' selected' : ''}>${esc(t)}</option>`)
          .join('')}</select></div>
        <div id="rlCmpBox"><label class="tlbl" for="rlCmp">Side by side, same scale</label><select id="rlCmp"><option value="0">No second state</option>${opt(o.cmp)}</select></div>
        <div class="phoneonly"><label class="tlbl" for="rlAz2">Sun direction</label><input type="range" id="rlAz2" min="0" max="359" value="${o.az}"><div class="row" id="rlViews2">${Object.keys(
          VIEWS,
        )
          .map(
            k =>
              `<button class="pill" data-vw="${k}">${{ all: 'All of India', himalaya: 'Himalaya', northeast: 'Northeast', ghats: 'Ghats', deccan: 'Deccan' }[k]}</button>`,
          )
          .join('')}</div>
          <div class="row"><select id="rlSaveAs2" aria-label="Save as"><option value="png">Picture</option><option value="clear">Picture, no background</option><option value="poster">Poster</option><option value="video">Spinning video</option></select><button class="pill" id="rlSave2">Save</button></div></div>
        <div id="rlTourBox"><p class="poph">Fly-through</p><div class="row" id="rlTourBtns">${Object.entries(TOURS)
          .map(([k, t]) => `<button class="pill" data-tour="${k}" aria-pressed="false">${esc(t[0])}</button>`)
          .join('')}</div></div>
      </div>
      <div class="rviews" id="rlViews">${Object.keys(VIEWS)
        .map(
          k =>
            `<button class="pill" data-vw="${k}">${{ all: 'All of India', himalaya: 'Himalaya', northeast: 'Northeast', ghats: 'Western Ghats', deccan: 'Deccan' }[k]}</button>`,
        )
        .join('')}</div>
      <div class="rlabels" id="rlLabels" aria-hidden="true"></div><div class="ptour" id="rlCap" hidden></div>
      <div class="rprof" id="rlProf" hidden><div class="rprofh"><b id="rlProfT">Slice</b><button class="ib" id="rlProfX" aria-label="Close the slice">×</button></div><label class="tlbl" for="rlSlice">Move the cut, north to south</label><input type="range" id="rlSlice" min="0" max="100" value="${Math.round((o.slice ?? 0.5) * 100)}"><div id="rlProfS"></div></div>
      <div class="rtitle" id="rlTitle"></div><div class="pleg rleg" id="rlLeg"></div><p class="rbusy" id="rlBusy" hidden>Building the relief…</p><p class="phint">Drag to turn and tilt · scroll or pinch to zoom · shift-drag to move</p>`;
  }
  const exToSlider = ex => Math.round((Math.log(ex) / Math.log(120)) * 100),
    sliderToEx = v => Math.pow(120, v / 100);
  function syncUI(ex) {
    $('rlEx') && ($('rlEx').value = exToSlider(ex));
    const name = nameOf(o.scope),
      two = parts.length > 1 ? ` and ${D.names[o.cmp - 1]}` : '';
    $('rlTitle').innerHTML =
      `<b>${esc(name + two)}</b><span>${STY[o.style]} relief · heights ×${Math.round(ex)}${two ? ' · same scale' : ''}</span>`;
    $('rlViews').hidden = !!o.scope;
    $('rlViews2') && ($('rlViews2').hidden = !!o.scope);
    $('rlTourBox').hidden = !!o.scope;
    $('rlCmpBox').hidden = !o.scope;
    $('rlSeaBtn').hidden = !!o.scope;
    $('rlDataBox').hidden = o.style !== 'data';
    $('rlTer') && ($('rlTer').hidden = !TER());
  }
  function legend(lo, hi, dataR) {
    const el = $('rlLeg');
    if (!el) return;
    let stops,
      a,
      b,
      title = 'Height',
      note = '';
    if (o.style === 'data') {
      stops = rampFor(o.data);
      title = DATA[o.data][0];
      a = Math.round(dataR[0]);
      b = Math.round(dataR[1]);
      note = 'Census 2011, by district · ';
    } else {
      stops =
        o.style === 'real'
          ? REAL.filter(s => s[0] <= Math.max(600, hi)).map(s => s[1])
          : o.style === 'spectral'
            ? d3.range(0, 1.01, 0.2).map(specC)
            : o.look === 'colour'
              ? HYPSO.filter(s => s[0] <= Math.max(600, hi)).map(s => s[1])
              : o.look === 'clay'
                ? ['#ece3cc', '#ece3cc']
                : o.look === 'paper'
                  ? ['#f7f3ea', '#b3a68e']
                  : ['#cfa676', '#d8b383', '#4a2c18'];
      a = fmt(Math.round(lo / 10) * 10) + ' m';
      b = fmt(Math.round(hi / 10) * 10) + ' m';
      note =
        o.style === 'spectral'
          ? (o.safe
              ? 'Colour-blind safe colours · '
              : 'Rainbow colours are hard to read with colour-blindness: try Options → Colour-blind safe · ') +
            'stretched over this area’s own range · '
          : TER()
            ? `${o.layers} layers, closer together low down · ${LOOKS[o.look]} · `
            : '';
    }
    if (o.snow && o.style !== 'data') note = `Snowline about ${fmt(Math.round(snowLine(centre()[1]) / 50) * 50)} m in ${MONTHS[o.month - 1]} (an estimate) · ` + note;
    el.innerHTML = `<b>${esc(title)}</b><span class="lg" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span class="lr"><span>${a}</span><span>${b}</span></span><small>${note}~9 km height grid${o.scope && G0.ext < 250 ? ', so a small area looks soft' : ''}</small>`;
  }
  function bind() {
    $('rlScope').onchange = e => {
      o.scope = +e.target.value;
      o.cmp = 0;
      $('rlCmp').value = 0;
      rebuild();
    };
    document.querySelectorAll('#rlBar [data-st]').forEach(
      b =>
        (b.onclick = async () => {
          if (ptOn && b.dataset.st !== 'strata') softOff();
          if (b.dataset.st === 'strata' && !bind.terLit) {
            bind.terLit = true;
            o.az = 225;
            $('rlAz').value = $('rlAz2').value = o.az;
          }
          o.style = b.dataset.st;
          o.ex = null;
          document.querySelectorAll('#rlBar [data-st]').forEach(x => x.setAttribute('aria-pressed', x === b));
          syncUI(heights());
          background();
          light();
          await colours();
        }),
    );
    document.querySelectorAll('#rlOpt [data-bg]').forEach(
      b =>
        (b.onclick = () => {
          o.bg = b.dataset.bg;
          document.querySelectorAll('#rlOpt [data-bg]').forEach(x => x.setAttribute('aria-pressed', x === b));
          background();
          overlays();
          kick();
        }),
    );
    document.querySelectorAll('#rlOpt [data-lk]').forEach(
      b =>
        (b.onclick = async () => {
          o.look = b.dataset.lk;
          document.querySelectorAll('#rlOpt [data-lk]').forEach(x => x.setAttribute('aria-pressed', x === b));
          heights();
          await colours();
        }),
    );
    $('rlLayers').oninput = e => {
      o.layers = +e.target.value;
      clearTimeout(bind.l);
      bind.l = setTimeout(async () => {
        heights();
        await colours();
      }, 60);
    };
    $('rlRise').onclick = () => rise();
    $('rlSoft').onclick = () => (ptOn ? softOff() : softOn());
    $('rlEx').oninput = e => {
      o.ex = sliderToEx(+e.target.value);
      clearTimeout(bind.t);
      bind.t = setTimeout(() => {
        syncUI(heights());
        kick();
      }, 60);
    };
    $('rlAz').oninput = $('rlAz2').oninput = e => {
      o.az = +e.target.value;
      if (o.sunT != null) setTime(null);
      light();
      kick();
    };
    // time of day: the real sun for this place and month
    const setTime = v => {
      o.sunT = v;
      $('rlTime').setAttribute('aria-valuetext', v == null ? 'off' : hhmm(v));
      $('rlTimeV').textContent = v == null ? 'Sunlight off' : `${hhmm(v)} India time${(() => {
        const a = sunAt(v).alt;
        return a < -6 ? ' · night' : a < 0 ? ' · twilight' : a < 8 ? ' · low sun' : '';
      })()}`;
      light();
      kick();
    };
    setTime.stop = () => {
      cancelAnimationFrame(setTime.raf);
      setTime.raf = 0;
      if (!$('rlDay')) return;
      $('rlDay').setAttribute('aria-pressed', 'false');
      $('rlDay').textContent = 'Play the day';
    };
    $('rlTime').oninput = e => {
      setTime.stop();
      setTime(+e.target.value);
    };
    $('rlDay').onclick = () => {
      if (setTime.raf) return setTime.stop();
      const [rise, set] = dayLimits(),
        a = rise - 30,
        b = set + 40,
        dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 16000,
        t0 = performance.now();
      $('rlDay').setAttribute('aria-pressed', 'true');
      $('rlDay').textContent = 'Stop';
      const step = () => {
        if (!open || !$('rlTime')) return;
        const t = Math.min(1, (performance.now() - t0) / dur),
          v = Math.round(a + (b - a) * t);
        $('rlTime').value = v;
        setTime(v);
        if (t < 1 && open) setTime.raf = requestAnimationFrame(step);
        else setTime.stop();
      };
      step();
    };
    $('rlMonth').onchange = async e => {
      o.month = +e.target.value;
      if (o.sunT != null) setTime(o.sunT);
      if (o.snow) await colours();
    };
    // slice
    const setSlice = v => {
      o.slice = v;
      $('rlSliceB').setAttribute('aria-pressed', String(v != null));
      slice();
      kick();
    };
    $('rlSliceB').onclick = () => {
      const on = o.slice == null;
      setSlice(on ? +$('rlSlice').value / 100 : null);
      if (!on || !G0) return;
      // swing round to look at the cut face from the south, a little lower
      const a = { ...orb },
        b = { th: 0, ph: Math.min(a.ph, 34), tz: G0.Z(G0.la1 - o.slice * (G0.la1 - G0.la0)) * 0.6 - (innerWidth < 700 ? G0.ext * 0.32 : 0) }, // on a phone the profile sits on top, so the block sits lower
        dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700,
        t0 = performance.now(),
        dth = ((((b.th - a.th) % 360) + 540) % 360) - 180;
      const go = () => {
        const k = Math.min(1, (performance.now() - t0) / dur),
          e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        orb.th = a.th + dth * e;
        orb.ph = a.ph + (b.ph - a.ph) * e;
        orb.tz = a.tz + (b.tz - a.tz) * e;
        place();
        kick();
        if (k < 1 && open) requestAnimationFrame(go);
      };
      go();
    };
    $('rlProfX').onclick = () => setSlice(null);
    $('rlSlice').oninput = e => {
      o.slice = +e.target.value / 100;
      clearTimeout(bind.sl);
      bind.sl = setTimeout(() => (slice(), kick()), 16);
    };
    $('rlSave2').onclick = () => save($('rlSaveAs2').value);
    $('rlOptBtn').onclick = () => {
      const p = $('rlOpt');
      p.hidden = !p.hidden;
      $('rlOptBtn').setAttribute('aria-expanded', !p.hidden);
    };
    document.querySelectorAll('#rlOpt [data-tg]').forEach(
      b =>
        (b.onclick = async () => {
          const k = b.dataset.tg;
          o[k] = !o[k];
          b.setAttribute('aria-pressed', o[k]);
          if (k === 'borders' && o.borders && o.scope) await I.districts();
          if (k === 'snow') await colours();
          else if (k === 'golden') light();
          else if (k === 'sea') {
            heights();
            background();
          } else if (k === 'safe') await colours();
          else overlays();
          kick();
        }),
    );
    $('rlLevel').oninput = e => {
      o.level = +e.target.value;
      $('rlLevelV').textContent = o.level ? '+' + fmt(o.level) + ' m' : 'off';
      heights();
      $('rlLevelN').textContent = waterStats();
      kick();
    };
    $('rlData').onchange = e => {
      o.data = e.target.value;
      colours();
    };
    $('rlCmp').onchange = e => {
      o.cmp = +e.target.value;
      rebuild();
    };
    document.querySelectorAll('#rlTourBtns [data-tour]').forEach(b => (b.onclick = () => (tourT ? stopTour() : tour(b.dataset.tour))));
    $('rlBack').onclick = () => app.alt.show('map');
    $('rlSave').onclick = () => save($('rlSaveAs').value);
    document.querySelectorAll('#rlViews [data-vw], #rlViews2 [data-vw]').forEach(
      b =>
        (b.onclick = () => {
          stopTour();
          fly(b.dataset.vw);
        }),
    );
  }

  // ---------- saving
  const fileBase = () =>
    (nameOf(o.scope) + (parts.length > 1 ? '-and-' + D.names[o.cmp - 1] : ''))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-') +
    '-relief-' +
    o.style;
  function renderAt(w, h, trans) {
    if (ptOn) {
      const c = document.createElement('canvas'),
        k = Math.min(w / cv.width, h / cv.height);
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (!trans) {
        g.fillStyle = BG[o.bg][0];
        g.fillRect(0, 0, w, h);
      }
      g.drawImage(cv, (w - cv.width * k) / 2, (h - cv.height * k) / 2, cv.width * k, cv.height * k);
      return c;
    }
    R.setPixelRatio(1);
    R.setSize(w, h, false);
    cam.clearViewOffset();
    cam.aspect = w / h;
    if (trans) {
      background(true);
      ground.visible = true;
    }
    place();
    R.render(scene, cam);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(R.domElement, 0, 0);
    if (trans) background();
    size();
    return c;
  }
  async function save(kind) {
    const btn = $('rlSave'),
      r = root.getBoundingClientRect();
    btn.textContent = 'Saving…';
    const done = () => {
        btn.textContent = 'Save';
        $('rlSave2') && ($('rlSave2').textContent = 'Save');
      },
      blob = (c, name) =>
        c.toBlob(b => {
          I.save(b, name);
          done();
        }, 'image/png');
    if (kind === 'png' || kind === 'clear') {
      const k = ptOn ? cv.width / r.width : Math.max(2, 3600 / r.width);
      blob(
        renderAt(Math.round(r.width * k), Math.round(r.height * k), kind === 'clear'),
        fileBase() + (kind === 'clear' ? '-transparent' : '') + '.png',
      );
      return;
    }
    if (kind === 'poster') {
      const W = 2480,
        H = 3508,
        top = 420,
        bottom = 520,
        map = renderAt(W, H - top - bottom),
        c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d'),
        [bg] = BG[o.bg],
        dark = o.bg === 'navy' || o.bg === 'blue',
        ink = dark ? '#f6f1e7' : '#2a1a21',
        mute = dark ? 'rgba(246,241,231,.75)' : '#6a635a';
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.drawImage(map, 0, top);
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.font = '600 150px "EB Garamond", Georgia, serif';
      g.fillText(nameOf(o.scope) + (parts.length > 1 ? ' & ' + D.names[o.cmp - 1] : ''), W / 2, 230);
      g.fillStyle = mute;
      g.font = 'italic 64px "EB Garamond", Georgia, serif';
      g.fillText(`${STY[o.style]} relief · heights exaggerated ×${Math.round(exOf())}`, W / 2, 330);
      const leg = $('rlLeg'),
        lg = leg.querySelector('.lg'),
        stops = lg.style.background.match(/rgb\([^)]*\)|#[0-9a-f]{3,6}/gi) || [],
        gx = W / 2 - 600,
        gy = H - bottom + 120,
        grad = g.createLinearGradient(gx, 0, gx + 1200, 0);
      stops.forEach((s, i) => grad.addColorStop(i / Math.max(1, stops.length - 1), s));
      g.fillStyle = grad;
      g.fillRect(gx, gy, 1200, 34);
      g.fillStyle = ink;
      g.font = '600 44px Inter, Helvetica, Arial, sans-serif';
      g.fillText(leg.querySelector('b').textContent, W / 2, gy - 30);
      const [lo, hi] = [...leg.querySelectorAll('.lr span')].map(s => s.textContent);
      g.textAlign = 'left';
      g.font = '38px Inter, Helvetica, Arial, sans-serif';
      g.fillText(lo, gx, gy + 90);
      g.textAlign = 'right';
      g.fillText(hi, gx + 1200, gy + 90);
      g.textAlign = 'center';
      g.fillStyle = mute;
      g.font = '32px Inter, Helvetica, Arial, sans-serif';
      g.fillText(
        'Heights: ~9 km grid (pvlib / Mapzen terrain). Outline: Survey of India via DataMeet. ' +
          (o.style === 'data' ? 'People: Census of India 2011. ' : '') +
          'Made with Classic India.',
        W / 2,
        H - 90,
      );
      blob(c, fileBase() + '-poster.png');
      return;
    }
    if (kind === 'video') {
      if (ptOn) softOff();
      if (!window.MediaRecorder || !cv.captureStream) {
        btn.textContent = 'Video not supported here';
        setTimeout(done, 2500);
        return;
      }
      const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t =>
          MediaRecorder.isTypeSupported(t),
        ),
        chunks = [];
      rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        I.save(new Blob(chunks, { type }), fileBase() + '-turntable.' + (type.includes('mp4') ? 'mp4' : 'webm'));
        rec = null;
        done();
      };
      rec.start();
      btn.textContent = 'Recording…';
      const th0 = orb.th,
        t0 = performance.now(),
        spin = () => {
          const t = (performance.now() - t0) / 10000;
          orb.th = th0 + 360 * Math.min(1, t);
          frame();
          if (t < 1 && open) requestAnimationFrame(spin);
          else rec?.stop();
        };
      spin();
    }
  }

  return {
    async open(scope) {
      if (!(await init())) {
        root.insertAdjacentHTML(
          'beforeend',
          `<div class="prwrap"><div class="pbar"><span>${failed === 'load' ? 'The 3D library couldn’t load: 3D needs an internet connection.' : '3D needs WebGL, which this browser has turned off.'}</span><button class="pill dark" id="rlBack">Back to the map</button></div></div>`,
        );
        $('rlBack').onclick = () => app.alt.show('map');
        return;
      }
      open = true;
      cv.hidden = false;
      root.classList.add('prisms');
      if (scope != null) {
        o.scope = scope;
        o.cmp = 0;
      }
      root.querySelector('.prwrap')?.remove();
      root.insertAdjacentHTML('beforeend', `<div class="prwrap">${barHTML()}</div>`);
      bind();
      size();
      await rebuild();
    },
    close() {
      if (ptOn) softOff();
      o.sunT = null;
      cancelAnimationFrame(riseRaf);
      o.reveal = null;
      open = false;
      stopTour();
      rec?.stop();
      cancelAnimationFrame(raf);
      raf = 0;
      if (cv) cv.hidden = true;
      root.classList.remove('prisms');
      root.querySelector('.prwrap')?.remove();
    },
    isOpen: () => open,
    set: async p => {
      Object.assign(o, p);
      if ('scope' in p || 'cmp' in p) await rebuild();
      else {
        syncUI(heights());
        background();
        light();
        await colours();
      }
    },
    fly,
    tour,
    stopTour,
    orb,
    render: frame,
    canvas: () => cv,
    save,
    opts: o,
  };
}
