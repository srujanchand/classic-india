// Loads a heightfield dataset and wraps it with geography helpers.
// Dataset schema: W,H grid at `res` cells per degree from (lon0, lat1) going east/south, base64 typed arrays.
async function readAll(res, onProgress) {
  const total = +res.headers.get('content-length') || 3.4e6,
    rd = res.body.getReader();
  let got = 0;
  const parts = [];
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress?.(got / total);
  }
  return new Blob(parts);
}
export async function loadDataset(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load ' + url);
  const raw = JSON.parse(await (await readAll(res, onProgress)).text());
  const dec = (b, T) => {
    const s = atob(b),
      u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new T(u.buffer);
  };
  const { W, H, res: R, lon0, lat1 } = raw,
    N = W * H;
  const E = new Float32Array(N),
    F = new Float32Array(N);
  {
    const e = dec(raw.elev, Uint16Array),
      f = dec(raw.flood, Uint16Array);
    for (let i = 0; i < N; i++) {
      E[i] = e[i] - 500;
      F[i] = f[i] - 500;
    }
  }
  const D = {
    W,
    H,
    R,
    N,
    lon0,
    lat1,
    SPAN: W / R,
    names: raw.names,
    basins: raw.basins,
    meta: raw.meta,
    rivers: raw.rivers,
    lakes: raw.lakes,
    land: raw.land,
    E,
    F,
    ST: dec(raw.state, Uint8Array),
    FL: dec(raw.flags, Uint8Array),
    DIR: dec(raw.dir, Uint8Array),
    BAS: dec(raw.basin, Uint8Array),
    DEPTH: dec(raw.depth, Uint16Array),
    DSEA: dec(raw.dsea, Uint8Array),
    DIST: dec(raw.dist, Uint16Array),
  };
  // display heights (staircase removed within each data step); the raw E stays for all numbers
  D.ED = raw.elevd ? Float32Array.from(dec(raw.elevd, Uint16Array), v => v - 500) : E;
  return D;
}

const N8 = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function makeGeo(D, cfg) {
  const { W, H, R, lon0, lat1, E, FL, DIR } = D;
  const KX = Math.cos((cfg.center.kxLat * Math.PI) / 180),
    CL = cfg.center.lon,
    CT = cfg.center.lat,
    M = 111000;
  const isO = i => FL[i] & 1,
    isI = i => (FL[i] >> 1) & 1,
    isCap = i => (FL[i] >> 2) & 1,
    isSink = i => (FL[i] >> 3) & 1;
  const lonOf = x => lon0 + x / R,
    latOf = y => lat1 - y / R;
  const cellAt = (lo, la) => {
    const x = Math.round((lo - lon0) * R),
      y = Math.round((lat1 - la) * R);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  const recv = i => {
    const d = DIR[i];
    if (d === 255) return -1;
    return (((i / W) | 0) + N8[d][0]) * W + (i % W) + N8[d][1];
  };
  const bil = (A, fx, fy) => {
    fx = Math.max(0, Math.min(W - 1.001, fx));
    fy = Math.max(0, Math.min(H - 1.001, fy));
    const x = Math.floor(fx),
      y = Math.floor(fy),
      tx = fx - x,
      ty = fy - y,
      i = y * W + x;
    return (A[i] * (1 - tx) + A[i + 1] * tx) * (1 - ty) + (A[i + W] * (1 - tx) + A[i + W + 1] * tx) * ty;
  };
  const sampleE = (lo, la) => bil(E, (lo - lon0) * R, (lat1 - la) * R);
  const cellKm = y => {
    const k = 111.32 / R;
    return k * k * Math.cos((latOf(y) * Math.PI) / 180);
  };
  const hav = (a, b) => {
    const r = Math.PI / 180,
      dla = (b.lat - a.lat) * r,
      dlo = (b.lon - a.lon) * r,
      s = Math.sin(dla / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dlo / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(s));
  };
  // focus mask: India = 1, softly falling to 0 over ~4 cells so the border has no cliff
  return { KX, CL, CT, M, isO, isI, isCap, isSink, lonOf, latOf, cellAt, recv, bil, sampleE, cellKm, hav };
}
