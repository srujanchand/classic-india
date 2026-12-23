// Sharp state and district maps (~1.5 km per pixel) with exact distance-to-border values, built from the official
// outlines (tools/build_states.py). They say which state or district a point is in, fast, for hover and taps.
//   states.png    R = state id, G = km to the nearest state or country border x 8, B = km to India's outer border x 8
//   districts.png R + 256 G = district id, B = km to the nearest district border x 8

async function pixels(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const bm = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = bm.width;
  c.height = bm.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bm, 0, 0);
  const px = x.getImageData(0, 0, bm.width, bm.height).data;
  bm.close?.();
  return { px, S: c.width };
}

export function createSR(app, base = 'data/') {
  const { D } = app,
    UP = 6,
    PPD = D.R * UP,
    lon0 = D.lon0,
    lat1 = D.lat1;
  const L = [{ ready: false }, { ready: false }]; // 0 = states, 1 = districts
  const ev = new EventTarget();
  async function load(k) {
    const o = L[k];
    if (o.ready || o.loading) return o.loading;
    o.loading = pixels(base + (k ? 'districts.png' : 'states.png')).then(({ px, S }) => {
      Object.assign(o, { px, S, ready: true, boxes: null });
      ev.dispatchEvent(new Event('ready' + k));
      return o;
    });
    return o.loading;
  }
  const P = (lo, la) => [(lo - lon0) * PPD - 0.5, (lat1 - la) * PPD - 0.5];
  const idOf = (o, k, i) => (k ? o.px[i * 4] + 256 * o.px[i * 4 + 1] : o.px[i * 4]);
  const dOf = (o, k, i) => (k ? o.px[i * 4 + 2] : o.px[i * 4 + 1]) / 8;
  function idAt(k, lo, la) {
    const o = L[k];
    if (!o.ready) return 0;
    const x = Math.round((lo - lon0) * PPD - 0.5),
      y = Math.round((lat1 - la) * PPD - 0.5);
    return x < 0 || y < 0 || x >= o.S || y >= o.S ? 0 : idOf(o, k, y * o.S + x);
  }
  // signed km to the edge of region `id` (positive inside), bilinear like the shader
  function sd(k, id, lo, la) {
    const o = L[k];
    if (!o.ready) return -1;
    const [px, py] = P(lo, la),
      x = Math.floor(px),
      y = Math.floor(py),
      tx = px - x,
      ty = py - y,
      S = o.S;
    const s = (xx, yy) => {
      xx = Math.max(0, Math.min(S - 1, xx));
      yy = Math.max(0, Math.min(S - 1, yy));
      const i = yy * S + xx;
      return idOf(o, k, i) === id ? dOf(o, k, i) : -dOf(o, k, i);
    };
    return (s(x, y) * (1 - tx) + s(x + 1, y) * tx) * (1 - ty) + (s(x, y + 1) * (1 - tx) + s(x + 1, y + 1) * tx) * ty;
  }
  // pixel bounds of every region, found in one pass
  function boxes(k) {
    const o = L[k];
    if (o.boxes) return o.boxes;
    const b = new Map(),
      S = o.S;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const id = idOf(o, k, y * S + x);
        if (!id) continue;
        let r = b.get(id);
        if (!r) b.set(id, (r = [x, y, x, y, 0]));
        if (x < r[0]) r[0] = x;
        if (y < r[1]) r[1] = y;
        if (x > r[2]) r[2] = x;
        if (y > r[3]) r[3] = y;
        r[4]++;
      }
    return (o.boxes = b);
  }
  const toLL = (x, y) => [lon0 + (x + 0.5) / PPD, lat1 - (y + 0.5) / PPD];
  function bounds(k, id) {
    const r = boxes(k).get(id);
    if (!r) return null;
    const [a, b] = toLL(r[0] - 1, r[3] + 1),
      [c, d] = toLL(r[2] + 1, r[1] - 1);
    return { lo0: a, la0: b, lo1: c, la1: d, px: r[4], box: r };
  }
  // smooth outline of a region: marching squares on its signed distance, so edges sit between pixels where the real border runs
  function contour(k, id) {
    const o = L[k],
      r = boxes(k).get(id);
    if (!r) return [];
    const x0 = Math.max(0, r[0] - 2),
      y0 = Math.max(0, r[1] - 2),
      x1 = Math.min(o.S - 1, r[2] + 2),
      y1 = Math.min(o.S - 1, r[3] + 2),
      w = x1 - x0 + 1,
      h = y1 - y0 + 1;
    const f = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y + y0) * o.S + x + x0;
        f[y * w + x] = idOf(o, k, i) === id ? Math.max(dOf(o, k, i), 0.06) : -Math.max(dOf(o, k, i), 0.06);
      }
    const pt = new Map(),
      adj = new Map();
    const edgePt = key => {
      let p = pt.get(key);
      if (p) return p;
      const hz = key % 2 === 0,
        c = key >> 1,
        cx = c % w,
        cy = (c / w) | 0;
      const a = f[cy * w + cx],
        b = hz ? f[cy * w + cx + 1] : f[(cy + 1) * w + cx],
        t = a / (a - b);
      p = toLL(x0 + cx + (hz ? t : 0), y0 + cy + (hz ? 0 : t));
      pt.set(key, p);
      return p;
    };
    const link = (a, b) => {
      (adj.get(a) || adj.set(a, []).get(a)).push(b);
      (adj.get(b) || adj.set(b, []).get(b)).push(a);
    };
    for (let y = 0; y < h - 1; y++)
      for (let x = 0; x < w - 1; x++) {
        const a = f[y * w + x] > 0,
          b = f[y * w + x + 1] > 0,
          c = f[(y + 1) * w + x + 1] > 0,
          d = f[(y + 1) * w + x] > 0,
          n = a | (b << 1) | (c << 2) | (d << 3);
        if (!n || n === 15) continue;
        const T = (y * w + x) * 2,
          B = ((y + 1) * w + x) * 2,
          Lf = (y * w + x) * 2 + 1,
          Rt = (y * w + x + 1) * 2 + 1; // top, bottom, left, right edges
        const E = {
          1: [[Lf, T]],
          2: [[T, Rt]],
          3: [[Lf, Rt]],
          4: [[Rt, B]],
          6: [[T, B]],
          7: [[Lf, B]],
          8: [[B, Lf]],
          9: [[B, T]],
          11: [[B, Rt]],
          12: [[Rt, Lf]],
          13: [[Rt, T]],
          14: [[T, Lf]],
        }[n];
        if (E) {
          for (const [p, q] of E) link(p, q);
          continue;
        }
        const mid = f[y * w + x] + f[y * w + x + 1] + f[(y + 1) * w + x + 1] + f[(y + 1) * w + x] > 0; // saddles
        if (n === 5) {
          if (mid) {
            link(Lf, B);
            link(T, Rt);
          } else {
            link(Lf, T);
            link(Rt, B);
          }
        } else {
          if (mid) {
            link(T, Lf);
            link(B, Rt);
          } else {
            link(T, Rt);
            link(B, Lf);
          }
        }
      }
    const rings = [],
      seen = new Set();
    for (const s of adj.keys()) {
      if (seen.has(s)) continue;
      const ring = [];
      let prev = -1,
        cur = s;
      while (cur != null && !seen.has(cur)) {
        seen.add(cur);
        ring.push(edgePt(cur));
        const nx = adj.get(cur).find(v => v !== prev && !seen.has(v));
        prev = cur;
        cur = nx;
      }
      if (ring.length > 3) rings.push(ring);
    }
    return rings;
  }
  // which other regions touch this one (for the faint neighbours)
  function neighbours(k, id) {
    const o = L[k],
      r = boxes(k).get(id),
      out = new Set();
    if (!r) return [];
    for (let y = Math.max(1, r[1] - 1); y <= Math.min(o.S - 2, r[3] + 1); y++)
      for (let x = Math.max(1, r[0] - 1); x <= Math.min(o.S - 2, r[2] + 1); x++) {
        const i = y * o.S + x;
        if (idOf(o, k, i) !== id) continue;
        for (const j of [i - 1, i + 1, i - o.S, i + o.S]) {
          const v = idOf(o, k, j);
          if (v && v !== id) out.add(v);
        }
      }
    return [...out];
  }
  return {
    L,
    load,
    idAt,
    sd,
    bounds,
    contour,
    neighbours,
    boxes,
    PPD,
    UP,
    on: (e, f) => ev.addEventListener(e, f),
    ready: k => L[k].ready,
  };
}
