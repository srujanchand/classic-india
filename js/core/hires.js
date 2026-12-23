// A finer display surface (4x the grid) made only from data we already have:
//  - the ~9 km heights, smoothly upsampled (bicubic, no overshoot)
//  - mapped rivers cut in as soft valleys, deeper where the land around is more rugged
//  - lakes made flat at their own level, and the coastline made crisp (land above the sea, sea below it)
//  - summits pinned to their published heights, and checked town heights blended in locally
// Every step is listed in "About the data", and "Measured only" switches back to the plain grid.
export function buildHiRes(D, geo, cfg, F) {
  const { W, H, R, lon0, lat1, SPAN } = D,
    { isO } = geo;
  const HW = (W - 1) * F + 1,
    HH = (H - 1) * F + 1,
    RH = R * F,
    N = HW * HH;
  const Er = Float32Array.from(D.ED, (v, i) => (isO(i) ? -Math.min(D.DEPTH[i], 4000) : v));
  const at = (x, y) => Er[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
  const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const out = new Float32Array(N),
    rel = new Float32Array(N);
  // local relief of the coarse grid (max - min over 3x3), used to decide how deep a river valley can be
  const RL = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let a = 1e9,
        b = -1e9;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const v = Math.max(at(x + i, y + j), 0);
          a = Math.min(a, v);
          b = Math.max(b, v);
        }
      RL[y * W + x] = b - a;
    }
  const r4 = new Float32Array(4);
  for (let hy = 0; hy < HH; hy++) {
    const fy = hy / F,
      y = Math.floor(fy),
      ty = fy - y;
    for (let hx = 0; hx < HW; hx++) {
      const fx = hx / F,
        x = Math.floor(fx),
        tx = fx - x;
      for (let j = -1; j < 3; j++) r4[j + 1] = cr(at(x - 1, y + j), at(x, y + j), at(x + 1, y + j), at(x + 2, y + j), tx);
      const a = at(x, y),
        b = at(x + 1, y),
        c = at(x, y + 1),
        d = at(x + 1, y + 1),
        v = cr(r4[0], r4[1], r4[2], r4[3], ty),
        k = hy * HW + hx;
      out[k] = Math.min(Math.max(v, Math.min(a, b, c, d)), Math.max(a, b, c, d));
      const x1 = Math.min(W - 1, x + 1),
        y1 = Math.min(H - 1, y + 1);
      rel[k] = (RL[y * W + x] * (1 - tx) + RL[y * W + x1] * tx) * (1 - ty) + (RL[y1 * W + x] * (1 - tx) + RL[y1 * W + x1] * tx) * ty;
    }
  }

  // ---- raster layers drawn at the fine resolution
  const cv = (w = HW, h = HH) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d', { willReadFrequently: true })];
  };
  const P = ([lo, la]) => [(lo - lon0) * RH, (lat1 - la) * RH];
  const path = (x, r, close) => {
    x.beginPath();
    r.forEach((p, j) => {
      const [X, Y] = P(p);
      j ? x.lineTo(X, Y) : x.moveTo(X, Y);
    });
    if (close) x.closePath();
  };
  const chan = (ctx, ch) => {
    const d = ctx.getImageData(0, 0, HW, HH).data,
      o = new Uint8Array(N);
    for (let i = 0; i < N; i++) o[i] = d[i * 4 + ch];
    return o;
  };
  // land: Natural Earth land plus India's official outline
  const [, lx] = cv();
  lx.fillStyle = '#000';
  lx.fillRect(0, 0, HW, HH);
  lx.fillStyle = '#fff';
  for (const r of D.land || []) {
    path(lx, r, true);
    lx.fill();
  }
  path(lx, [], false);
  lx.beginPath();
  for (const r of D.border) {
    r.forEach((p, j) => {
      const [X, Y] = P(p);
      j ? lx.lineTo(X, Y) : lx.moveTo(X, Y);
    });
    lx.closePath();
  }
  lx.fill('evenodd');
  const land = chan(lx, 0);
  // rivers: brighter = bigger river; a blur turns the line into a soft V-shaped valley profile
  const [rc, rx] = cv();
  rx.fillStyle = '#000';
  rx.fillRect(0, 0, HW, HH);
  rx.lineCap = rx.lineJoin = 'round';
  rx.globalCompositeOperation = 'lighten';
  for (const r of D.rivers || []) {
    const big = r.r <= 3,
      mid = r.r <= 6;
    rx.strokeStyle = big ? '#fff' : mid ? '#c8c8c8' : '#8c8c8c';
    rx.lineWidth = ((big ? 2.2 : mid ? 1.6 : 1.1) * F) / 4;
    path(rx, r.p, false);
    rx.stroke();
  }
  const [, bx] = cv();
  bx.filter = `blur(${((1.1 * F) / 4).toFixed(2)}px)`;
  bx.drawImage(rc, 0, 0);
  const riv = chan(bx, 0);

  // ---- 1. coastline: land never below the sea, sea never above it
  for (let i = 0; i < N; i++) {
    const L = land[i] > 127;
    if (L && out[i] < 3) out[i] = 3;
    else if (!L && out[i] > -2) out[i] = -2;
  }
  // ---- 2. river valleys, cut in proportion to the surrounding relief (gentle on plains, deep in mountains)
  let carved = 0;
  for (let i = 0; i < N; i++) {
    if (!riv[i] || land[i] < 128) continue;
    const p = riv[i] / 255,
      dep = Math.min(450, Math.max(10, rel[i] * 0.38)) * p;
    const v = Math.max(3, out[i] - dep);
    if (v < out[i]) {
      out[i] = v;
      carved++;
    }
  }
  // ---- 3. lakes: flat at their own level (the low end of the land around them), slightly below the shore
  const lakes = [];
  for (const r of D.lakes || []) {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const p of r) {
      const [X, Y] = P(p);
      x0 = Math.min(x0, X);
      y0 = Math.min(y0, Y);
      x1 = Math.max(x1, X);
      y1 = Math.max(y1, Y);
    }
    x0 = Math.max(0, Math.floor(x0) - 1);
    y0 = Math.max(0, Math.floor(y0) - 1);
    x1 = Math.min(HW - 1, Math.ceil(x1) + 1);
    y1 = Math.min(HH - 1, Math.ceil(y1) + 1);
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1;
    if (w < 1 || h < 1 || w * h > 4e6) continue;
    const [, cx] = cv(w, h);
    cx.translate(-x0, -y0);
    cx.fillStyle = '#fff';
    path(cx, r, true);
    cx.fill();
    const d = cx.getImageData(0, 0, w, h).data,
      ids = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4] > 127) ids.push((y0 + j) * HW + x0 + i);
    if (!ids.length) continue;
    const vals = ids.map(k => out[k]).sort((a, b) => a - b),
      lvl = vals[Math.floor(vals.length * 0.15)];
    if (lvl < 0) continue;
    for (const k of ids) out[k] = lvl - 3;
    lakes.push(ids.length);
  }
  // ---- 4. summits at their published heights (a rounded cone, ~150 m per km near the top, only where it rises above the surface)
  const dist = (lo, la, hx, hy) =>
    Math.hypot((hx / RH + lon0 - lo) * 111.32 * Math.cos((la * Math.PI) / 180), (lat1 - hy / RH - la) * 111.32);
  const around = (lo, la, km, f) => {
    const [X, Y] = P([lo, la]),
      rx_ = Math.ceil(km / (111.32 / RH) / Math.cos((la * Math.PI) / 180)) + 1,
      ry = Math.ceil(km / (111.32 / RH)) + 1;
    for (let y = Math.max(0, Math.round(Y) - ry); y <= Math.min(HH - 1, Math.round(Y) + ry); y++)
      for (let x = Math.max(0, Math.round(X) - rx_); x <= Math.min(HW - 1, Math.round(X) + rx_); x++) {
        const dk = dist(lo, la, x, y);
        if (dk <= km) f(y * HW + x, dk);
      }
  };
  const sample = (lo, la) => {
    const fx = (lo - lon0) * RH,
      fy = (lat1 - la) * RH,
      x = Math.max(0, Math.min(HW - 2, Math.floor(fx))),
      y = Math.max(0, Math.min(HH - 2, Math.floor(fy))),
      tx = fx - x,
      ty = fy - y,
      k = y * HW + x;
    return (out[k] * (1 - tx) + out[k + 1] * tx) * (1 - ty) + (out[k + HW] * (1 - tx) + out[k + HW + 1] * tx) * ty;
  };
  for (const [, lo, la, h] of cfg.peaks)
    around(lo, la, 40, (k, dk) => {
      const c = h - 150 * dk * (1 + dk / 40);
      if (c > out[k] && land[k] > 127) out[k] = out[k] + (c - out[k]) * Math.min(1, 1.4 - dk / 40);
    });
  // ---- 5. checked town heights, blended in over ~5 km where the grid is more than 40 m too low
  const towns = [];
  for (const [n, lo, la, h] of cfg.quizCities) {
    const now = sample(lo, la),
      dlt = h - now;
    if (dlt < 40) continue; // only raise: towns on ridges read low; lowering would dig pits
    around(lo, la, 14, (k, dk) => {
      if (land[k] > 127) out[k] = Math.max(3, out[k] + dlt * Math.exp(-0.5 * (dk / 5) ** 2));
    });
    towns.push([n, Math.round(dlt)]);
  }
  return { HE: out, HW, HH, RH, F, sample, carved, lakes: lakes.length, towns };
}
