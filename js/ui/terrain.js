// Terrain styles for the map, all from the same height grid (about 2 km cells, smoothed from the 9 km data):
//   soft     - the light grey hillshade (default; drawn in inspect.js)
//   tints    - height colours: sage lowlands, sand uplands, white peaks, with the hillshade on top
//   paper    - height bands cut from paper, each casting a soft shadow
export function createTerrain(app, { wx, wz }) {
  const d3 = window.d3,
    { D, geo } = app,
    HR = app.hires,
    { HE, HW, HH, RH } = HR,
    Fh = RH / D.R;
  const box = { lo0: D.lon0 + (-0.5 / Fh + 0.5) / D.R, la1: D.lat1 - (-0.5 / Fh + 0.5) / D.R, w: HW / Fh / D.R, h: HH / Fh / D.R };
  const STOPS = [
    [0, '#a9c9a0'],
    [150, '#c3d8ac'],
    [400, '#e3e4b9'],
    [800, '#efdcac'],
    [1500, '#dfbd8c'],
    [2500, '#c69c76'],
    [3500, '#ae8975'],
    [4500, '#c6b9b2'],
    [5500, '#e8e3df'],
    [6500, '#fcfbf9'],
  ];
  const tint = (() => {
    const s = d3
      .scaleLinear(
        STOPS.map(x => x[0]),
        STOPS.map(x => x[1]),
      )
      .interpolate(d3.interpolateLab)
      .clamp(true);
    return e => d3.rgb(s(e));
  })();
  const BANDS = [1, 200, 500, 1000, 1500, 2000, 3000, 4000, 5000, 6000];
  const cm = 111320 / RH;
  // slope parts at a cell (metres per metre), x east, y south
  // The heights are ~9 km averages on a ~2 km grid, so a plain hillshade shows the squares. Slopes come from a softened copy.
  let HS = null;
  function smooth() {
    if (HS) return HS;
    let a = Float32Array.from(HE);
    const R = 2,
      n = 2 * R + 1;
    for (let pass = 0; pass < 3; pass++) {
      const b = new Float32Array(a.length),
        c = new Float32Array(a.length);
      for (let y = 0; y < HH; y++) {
        const o = y * HW;
        let s = 0;
        for (let k = -R; k <= R; k++) s += a[o + Math.max(0, Math.min(HW - 1, k))];
        for (let x = 0; x < HW; x++) {
          b[o + x] = s / n;
          s += a[o + Math.min(HW - 1, x + R + 1)] - a[o + Math.max(0, x - R)];
        }
      }
      for (let x = 0; x < HW; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) s += b[Math.max(0, Math.min(HH - 1, k)) * HW + x];
        for (let y = 0; y < HH; y++) {
          c[y * HW + x] = s / n;
          s += b[Math.min(HH - 1, y + R + 1) * HW + x] - b[Math.max(0, y - R) * HW + x];
        }
      }
      a = c;
    }
    return (HS = a);
  }
  const grad = (x, y) => {
    const HE = smooth(),
      i = y * HW + x,
      l = HE[y * HW + Math.max(0, x - 1)],
      r = HE[y * HW + Math.min(HW - 1, x + 1)],
      u = HE[Math.max(0, y - 1) * HW + x],
      d = HE[Math.min(HH - 1, y + 1) * HW + x];
    return [(r - l) / (2 * cm * geo.KX), (d - u) / (2 * cm), HE[i]];
  };
  const lightOf = az => {
    const a = (az * Math.PI) / 180;
    return [Math.sin(a) * 0.7071, -Math.cos(a) * 0.7071, 0.7071];
  };
  const cache = new Map();
  function raster(kind, az = 315, step = 1) {
    const key = kind + ':' + az + ':' + step;
    if (cache.has(key)) return cache.get(key);
    const w = Math.ceil(HW / step),
      h = Math.ceil(HH / step),
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d'),
      im = g.createImageData(w, h),
      px = im.data,
      [lx, ly, lz] = lightOf(az);
    for (let yy = 0; yy < h; yy++)
      for (let xx = 0; xx < w; xx++) {
        const x = Math.min(HW - 1, xx * step),
          y = Math.min(HH - 1, yy * step),
          [gx, gy, e] = grad(x, y),
          k = (yy * w + xx) * 4;
        const ex = 6,
          dx = gx * ex,
          dy = gy * ex,
          n = 1 / Math.hypot(dx, dy, 1),
          s = (-dx * lx - dy * ly + lz) * n; // shading 0..1, heights stretched x6
        let r = 255,
          gg = 255,
          b = 255;
        if (e > 0) {
          if (kind === 'shade') {
            r = gg = b = Math.round(255 * Math.min(1, 0.56 + 0.5 * s));
            gg = Math.round(gg * 0.985);
            b = Math.round(b * 0.955);
          } else if (kind === 'tints') {
            const t = tint(e),
              m = 0.66 + 0.5 * s;
            r = t.r * m;
            gg = t.g * m;
            b = t.b * m;
          }
        }
        px[k] = Math.min(255, r);
        px[k + 1] = Math.min(255, gg);
        px[k + 2] = Math.min(255, b);
        px[k + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    const out = { img: c, box };
    if (step === 1) cache.set(key, out);
    return out;
  }

  // ---- height bands as closed polygons (lon/lat), shared by the paper and Tanaka styles and the raised view
  let BD = null;
  const F = 2,
    cw = Math.ceil(HW / F),
    ch = Math.ceil(HH / F);
  const toLon = x => D.lon0 + (((x - 0.5) * F) / Fh + 0.5) / D.R,
    toLat = y => D.lat1 - (((y - 0.5) * F) / Fh + 0.5) / D.R;
  let grid = null;
  const gridV = () =>
    grid ||
    (grid = (() => {
      const v = new Float64Array(cw * ch);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) v[y * cw + x] = smooth()[Math.min(HH - 1, y * F) * HW + Math.min(HW - 1, x * F)];
      return v;
    })());
  function bands() {
    if (BD) return BD;
    const v = gridV();
    BD = d3
      .contours()
      .size([cw, ch])
      .smooth(true)
      .thresholds(BANDS)(v)
      .map(m => ({
        v: m.value,
        grid: m.coordinates,
        polys: m.coordinates.map(pg => pg.map(r => r.map(([x, y]) => [toLon(x), toLat(y)]))),
      }));
    return BD;
  }
  const PAPER = d3.range(BANDS.length).map(i => d3.interpolateLab('#ecdcc1', '#fffefb')(i / (BANDS.length - 1)));
  // legend for each style (HTML)
  function legend(style) {
    const sw = (c, t) => `<span><i style="background:${c};height:9px;border-radius:2px"></i>${t}</span>`;
    if (style === 'tints')
      return `<span class="tbar"><i style="background:linear-gradient(90deg,${STOPS.map(([e, c]) => `${c} ${Math.round(Math.sqrt(e / 6500) * 100)}%`).join(',')})"></i><small>0</small><small>500</small><small>1,500</small><small>3,500</small><small>6,500 m</small></span>`;
    if (style === 'paper')
      return (
        BANDS.filter((_, i) => i % 2 === 0)
          .map((b, i) => sw(PAPER[i * 2], b === 1 ? 'sea level' : `${b.toLocaleString('en-IN')} m`))
          .join('')
      );
    return '';
  }
  return { smooth, raster, bands, legend, lightOf, PAPER, BANDS, box, tint };
}
