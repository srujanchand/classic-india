// Terrain styles for the map, all from the same height grid (about 2 km cells, smoothed from the 9 km data):
//   soft     - the light grey hillshade (default)
//   tints    - height colours, green lowlands to white peaks, with the hillshade on top
//   swiss    - warm light, cool blue shadows and haze in the lowlands, after the Swiss atlas tradition
//   paper    - height bands cut from paper, each casting a soft shadow away from the light
//   tanaka   - illuminated contours: each contour lit on the side facing the light and dark on the other (Tanaka Kitirō, 1950)
//   slope    - how steep the ground is
//   aspect   - which way each slope faces, round the colour wheel
// The light can come from any direction; it is the "azimuth", 315° = from the north-west as on most maps.
export function createTerrain(app, { wx, wz }) {
  const d3 = window.d3,
    { D, geo } = app,
    HR = app.hires,
    { HE, HW, HH, RH } = HR,
    Fh = RH / D.R;
  const box = { lo0: D.lon0 + (-0.5 / Fh + 0.5) / D.R, la1: D.lat1 - (-0.5 / Fh + 0.5) / D.R, w: HW / Fh / D.R, h: HH / Fh / D.R };
  const STOPS = [
    [0, '#86b27a'],
    [150, '#a9c88d'],
    [400, '#d7d9a0'],
    [800, '#e5cf91'],
    [1500, '#cfa874'],
    [2500, '#b08560'],
    [3500, '#9a7458'],
    [4500, '#b8aca2'],
    [5500, '#ddd6d0'],
    [6500, '#f7f5f2'],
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
  const grad = (x, y) => {
    const i = y * HW + x,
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
        const ex = 4,
          dx = gx * ex,
          dy = gy * ex,
          n = 1 / Math.hypot(dx, dy, 1),
          s = (-dx * lx - dy * ly + lz) * n; // shading 0..1, heights stretched x4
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
              m = 0.62 + 0.5 * s;
            r = t.r * m;
            gg = t.g * m;
            b = t.b * m;
          } else if (kind === 'swiss') {
            const t = tint(e),
              lit = Math.max(0, s - 0.55) * 1.6,
              sh = Math.max(0, 0.62 - s) * 1.7,
              haze = Math.max(0, 1 - e / 1800) * 0.28;
            r = t.r * (1 - 0.25 * sh) + 255 * 0.1 * lit;
            gg = t.g * (1 - 0.18 * sh) + 245 * 0.08 * lit;
            b = t.b * (1 - 0.02 * sh) + 40 * sh + 150 * 0.02 * lit;
            r = r * (1 - haze) + 214 * haze;
            gg = gg * (1 - haze) + 224 * haze;
            b = b * (1 - haze) + 228 * haze;
          } else if (kind === 'slope') {
            const deg = (Math.atan(Math.hypot(gx, gy)) * 180) / Math.PI,
              t = Math.min(1, deg / 12),
              q = d3.rgb(d3.interpolateLab('#f6efe2', '#7a2a17')(Math.pow(t, 0.8)));
            r = q.r;
            gg = q.g;
            b = q.b;
          } else if (kind === 'aspect') {
            const deg = (Math.atan(Math.hypot(gx, gy)) * 180) / Math.PI,
              a = ((Math.atan2(gx, -gy) * 180) / Math.PI + 360) % 360,
              sat = Math.min(1, deg / 1.2),
              q = d3.rgb(d3.hsl(a, 0.62 * sat, 0.6 + 0.14 * (1 - sat)));
            const m = 0.8 + 0.25 * s;
            r = q.r * m;
            gg = q.g * m;
            b = q.b * m;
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
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) v[y * cw + x] = HE[Math.min(HH - 1, y * F) * HW + Math.min(HW - 1, x * F)];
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
  // Tanaka strokes: every contour segment sorted into 7 brightness steps by how squarely it faces the light
  const tanCache = new Map();
  function tanaka(az) {
    if (tanCache.has(az)) return tanCache.get(az);
    const [lx, ly] = lightOf(az),
      L2 = Math.hypot(lx, ly),
      v = gridV(),
      out = [];
    const at = (x, y) => v[Math.max(0, Math.min(ch - 1, Math.round(y))) * cw + Math.max(0, Math.min(cw - 1, Math.round(x)))];
    for (const b of bands()) {
      const buckets = Array.from({ length: 7 }, () => []);
      for (const pg of b.grid)
        for (const ring of pg) {
          // which side is higher? test a few segments
          let votes = 0;
          for (let i = 0; i < ring.length - 1; i += Math.max(1, (ring.length / 9) | 0)) {
            const [x0, y0] = ring[i],
              [x1, y1] = ring[i + 1],
              nx = -(y1 - y0),
              ny = x1 - x0,
              L = Math.hypot(nx, ny) || 1;
            votes += at((x0 + x1) / 2 + (nx / L) * 1.2, (y0 + y1) / 2 + (ny / L) * 1.2) >= b.v ? 1 : -1;
          }
          const sgn = votes >= 0 ? -1 : 1; // downhill normal = left normal times sgn
          for (let i = 0; i < ring.length - 1; i++) {
            const [x0, y0] = ring[i],
              [x1, y1] = ring[i + 1];
            const nx = -(y1 - y0) * sgn,
              ny = (x1 - x0) * sgn,
              L = Math.hypot(nx, ny);
            if (!L) continue;
            const dot = (nx * lx + ny * ly) / (L * L2),
              k = Math.max(0, Math.min(6, Math.round(((dot + 1) / 2) * 6)));
            buckets[k].push([
              [toLon(x0), toLat(y0)],
              [toLon(x1), toLat(y1)],
            ]);
          }
        }
      out.push({ v: b.v, buckets });
    }
    tanCache.set(az, out);
    return out;
  }
  const TAN = ['#2a2119', '#4a3d31', '#6f6253', '#9a8e80', '#cfc6ba', '#efeae2', '#ffffff'];
  const PAPER = d3.range(BANDS.length).map(i => d3.interpolateLab('#e7dcc6', '#fdfbf7')(i / (BANDS.length - 1)));
  const TANF = d3.range(BANDS.length).map(i => d3.interpolateLab('#d9d2c4', '#6f685e')(Math.pow(i / (BANDS.length - 1), 0.8)));
  // legend for each style (HTML)
  function legend(style) {
    const sw = (c, t) => `<span><i style="background:${c};height:9px;border-radius:2px"></i>${t}</span>`;
    if (style === 'tints' || style === 'swiss')
      return `<span class="tbar"><i style="background:linear-gradient(90deg,${STOPS.map(([e, c]) => `${c} ${Math.round(Math.sqrt(e / 6500) * 100)}%`).join(',')})"></i><small>0</small><small>500</small><small>1,500</small><small>3,500</small><small>6,500 m</small></span>`;
    if (style === 'slope')
      return `<span class="tbar"><i style="background:linear-gradient(90deg,#f6efe2,#c27a52,#7a2a17)"></i><small>flat</small><small></small><small>6°</small><small></small><small>12°+ (smoothed)</small></span>`;
    if (style === 'aspect') return ['N', 'E', 'S', 'W'].map((d, k) => sw(d3.hsl(k * 90, 0.55, 0.62) + '', `faces ${d}`)).join('');
    if (style === 'paper' || style === 'tanaka')
      return (
        BANDS.filter((_, i) => i % 2 === 0)
          .map((b, i) => sw((style === 'paper' ? PAPER : TANF)[i * 2], b === 1 ? 'sea level' : `${b.toLocaleString('en-IN')} m`))
          .join('') + '<span>bands at 200, 500, 1,000, 1,500 m, then every 1,000 m</span>'
      );
    return '';
  }
  return { raster, bands, tanaka, legend, lightOf, TAN, PAPER, TANF, BANDS, box, tint };
}
