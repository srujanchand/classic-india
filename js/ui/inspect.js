// The map: India's borders drawn as crisp vectors (D3 zoom, canvas on screen, SVG/PDF for print). Layers: soft relief, contours every 100–1,000 m, sea-depth lines, rivers by size, states, districts,
// lines of actual control, the Natural Earth coast for comparison, and the points each border is drawn through.
// One renderer draws the screen and the poster PNG; one SVG writer makes the SVG and the PDF.
import { createTerrain } from './terrain.js';
import { fmt, esc } from '../core/stats.js';
import { MAP, QUIET } from '../core/palette.js';
import { createTopo } from '../core/topo.js';

export function createInspector(app) {
  const d3 = window.d3,
    { D, cfg, geo, topo, sr, X } = app,
    $ = id => document.getElementById(id);
  const root = $('insp'),
    cv = $('inspC'),
    ctx = cv.getContext('2d'),
    info = $('inspInfo'),
    stageEl = $('stage'),
    RE = 6371.0088;
  const L = {
    relief: true,
    contours: true,
    rivers: true,
    states: true,
    districts: false,
    defacto: false,
    compare: false,
    points: false,
    peaks: false,
    roads: true,
    rail: true,
    urban: true,
    lakes: true,
    airports: false,
    ports: false,
  };
  // ---- roads, railways, built-up areas, lakes and airports (Natural Earth 10m), loaded the first time you zoom in
  let INF = null,
    infLoading = false;
  const bbOf = pts => {
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (const [x, y] of pts) {
      if (x < a) a = x;
      if (y < b) b = y;
      if (x > c) c = x;
      if (y > d) d = y;
    }
    return [a, b, c, d];
  };
  async function loadInfra() {
    if (INF || infLoading) return;
    infLoading = true;
    try {
      const j = await (await fetch('data/infra.json')).json();
      const lineP = pts => {
          const p = new Path2D();
          pts.forEach(([lo, la], i) => (i ? p.lineTo(wx(lo), wz(la)) : p.moveTo(wx(lo), wz(la))));
          return p;
        },
        polyP = rings => {
          const p = new Path2D();
          for (const r of rings) {
            r.forEach(([lo, la], i) => (i ? p.lineTo(wx(lo), wz(la)) : p.moveTo(wx(lo), wz(la))));
            p.closePath();
          }
          return p;
        };
      INF = {
        roads: j.roads.map(([sr, ex, pts]) => ({ sr, ex, pts, p: lineP(pts), bb: bbOf(pts) })).sort((a, b) => b.sr - a.sr),
        rail: j.rail.map(([sr, pts]) => ({ sr, pts, p: lineP(pts), bb: bbOf(pts) })),
        urban: j.urban.map(([sr, km2, rings]) => ({ sr, km2, rings, p: polyP(rings), bb: bbOf(rings[0]) })),
        lakes: j.lakes.map(([n, sr, cla, rings]) => ({ n, sr, cla, rings, p: polyP(rings), bb: bbOf(rings[0]), c: d3.polygonCentroid(rings[0]) })),
        airports: j.airports.map(([n, iata, lo, la, type, sr]) => ({ n, iata, lo, la, type, sr })),
        ports: (j.ports || []).map(([n, lo, la, big]) => ({ n: n.replace(/ \(.*\)$/, ''), lo, la, big })),
      };
      draw();
    } catch (e) {
      console.warn('map layers could not load', e);
    }
    infLoading = false;
  }
  // which features are worth drawing at this zoom, and inside the view
  function infraView(T, W, H) {
    const lo0 = -T.x / T.k / geo.KX + geo.CL,
      lo1 = (W - T.x) / T.k / geo.KX + geo.CL,
      la1 = geo.CT + T.y / T.k,
      la0 = geo.CT - (H - T.y) / T.k,
      vis = bb => bb[2] >= lo0 && bb[0] <= lo1 && bb[3] >= la0 && bb[1] <= la1;
    return { vis, kmPx: 111 / T.k };
  }
  const TS = { style: 'soft', az: 315, drag: null };
  let selLast = '';
  // note when the selection changes (on the live map only), so the lift can ease in
  const selKey = o => {
    if (o.s !== dpr) return;
    const k = sel ? sel.lay + ':' + sel.id : '';
    if (k !== selLast) {
      selLast = k;
      selT = { t: now() };
    }
  };
  let selT = null, // when the selection last changed, for the lift animation
    spotMany = null, // several places lit together: { shapes: [{ rings, color }] }
    spot = null,
    region = null; // spotlight: one state as its own canvas; region: a group of states drawn together   // terrain style and the direction the light comes from
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
    now = () => performance.now(),
    ease = p => 1 - (1 - p) ** 3;
  const lenOf = rings => {
    let n = 0;
    for (const r of rings) for (let i = 1; i < r.length; i++) n += Math.hypot(wx(r[i][0]) - wx(r[i - 1][0]), wz(r[i][1]) - wz(r[i - 1][1]));
    return n;
  };
  let intro = null,
    BL = null; // the outline draws itself once when the map opens
  let measure = null,
    hover = null,
    sel = null,
    t = d3.zoomIdentity,
    dpr = 1,
    open = false,
    marks = null,
    shade = null, // districts coloured by one measure: { vals: [[id, colour]], raw: Map id → value, f, label }
    lastZoom = 0,
    homeK = 0;
  const autoD = T => !L.districts && P.districts && 111 / T.k < 1.4; // district lines appear by themselves when zoomed in
  // ---- map coordinates: x east (shrunk by cos 22° so shapes look right), z south
  const wx = lon => (lon - geo.CL) * geo.KX,
    wz = lat => geo.CT - lat,
    toLL = (Xp, Yp, T = t) => {
      const x = (Xp - T.x) / T.k,
        z = (Yp - T.y) / T.k;
      return [x / geo.KX + geo.CL, geo.CT - z];
    };
  const pathOf = (rings, close) => {
    const p = new Path2D();
    for (const r of rings) {
      r.forEach(([lo, la], j) => (j ? p.lineTo(wx(lo), wz(la)) : p.moveTo(wx(lo), wz(la))));
      if (close) p.closePath();
    }
    return p;
  };
  // light up several shapes at once: everything else fades. Drawn on a separate layer so that overlapping
  // shapes (a state and one of its districts) stay lit together.
  let dimCv = null;
  function dimOutside(g, T, W, H, o, shapes) {
    const ps = shapes.map(sh => (sh.p ??= pathOf(sh.rings, true)));
    dimCv ??= document.createElement('canvas');
    const w = Math.round(W * o.s),
      h = Math.round(H * o.s);
    if (dimCv.width !== w || dimCv.height !== h) {
      dimCv.width = w;
      dimCv.height = h;
    }
    const d = dimCv.getContext('2d');
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, w, h);
    d.fillStyle = 'rgba(247,247,248,.84)';
    d.fillRect(0, 0, w, h);
    d.setTransform(o.s * T.k, 0, 0, o.s * T.k, o.s * T.x, o.s * T.y);
    d.globalCompositeOperation = 'destination-out';
    for (const p of ps) d.fill(p, 'evenodd');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(dimCv, 0, 0);
    g.setTransform(o.s * T.k, 0, 0, o.s * T.k, o.s * T.x, o.s * T.y);
    g.shadowColor = 'rgba(24,24,27,.3)';
    g.shadowBlur = 14 * o.s;
    g.shadowOffsetY = 4 * o.s;
    g.setLineDash([]);
    shapes.forEach((sh, i) => {
      g.lineWidth = 2.4 / T.k;
      g.strokeStyle = sh.color || INK;
      g.stroke(ps[i]);
    });
    g.restore();
  }
  const polys = g =>
    !g
      ? []
      : g.type === 'Polygon'
        ? g.coordinates
        : g.type === 'MultiPolygon'
          ? g.coordinates.flat()
          : g.type === 'LineString'
            ? [g.coordinates]
            : g.type === 'MultiLineString'
              ? g.coordinates
              : [];

  // ---- geometry, kept as lon/lat rings so the same data feeds the screen, the SVG and the PDF
  const rivers = (D.rivers || []).filter(r => r.p?.length > 1);
  const Gm = {
    border: D.border,
    land: D.land || [],
    states: D.states,
    defacto: D.defacto.map(l => l[1]),
    contours: [],
    isobaths: [],
    districts: null,
  };
  const P = {
    border: pathOf(Gm.border, true),
    land: pathOf(Gm.land, true),
    states: pathOf(Gm.states, false),
    defacto: pathOf(Gm.defacto, false),
    rivers: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(r =>
      pathOf(
        rivers.filter(x => x.r === r).map(x => x.p),
        false,
      ),
    ),
  };
  const S = topo.features('states'),
    feat = { 0: new Map(S.map(f => [f.properties.id, f])), 1: new Map() },
    fpath = new Map();
  let dt = null, // district topology, loaded on first use
    dLoading = false;
  async function districts() {
    if (dt) return dt;
    const r = await fetch('data/districts.topo.json');
    dt = createTopo(await r.json());
    Gm.districts = dt.mesh('districts', (a, b) => a !== b);
    P.districts = pathOf(Gm.districts, false);
    for (const f of dt.features('districts')) feat[1].set(f.properties.id, f);
    return dt;
  }
  const fp = (lay, id) => {
    const k = lay + ':' + id;
    if (!fpath.has(k)) {
      const f = feat[lay].get(id);
      fpath.set(k, f ? pathOf(polys(f.geometry), true) : null);
    }
    return fpath.get(k);
  };

  // ---- relief from the detailed heights: a soft hillshade image, contour lines, and sea-depth lines (built once)
  const HR = app.hires,
    LV = [100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000],
    BV = [200, 1000, 2000, 3000, 4000];
  let relief = null;
  function buildRelief() {
    if (relief) return relief;
    const { HE, HW, HH, RH } = HR,
      HS = ter().smooth(),
      Fh = RH / D.R;
    // hillshade: light from the north-west, heights stretched x7 so the 9 km data still reads as relief
    const c = document.createElement('canvas');
    c.width = HW;
    c.height = HH;
    const g = c.getContext('2d'),
      im = g.createImageData(HW, HH),
      px = im.data;
    const cm = 111320 / RH,
      lx = -0.5,
      ly = -0.5,
      lz = 0.7071;
    for (let y = 0; y < HH; y++)
      for (let x = 0; x < HW; x++) {
        const i = y * HW + x,
          e = HE[i];
        const l = HS[y * HW + Math.max(0, x - 1)],
          r = HS[y * HW + Math.min(HW - 1, x + 1)],
          u = HS[Math.max(0, y - 1) * HW + x],
          d = HS[Math.min(HH - 1, y + 1) * HW + x];
        const dx = ((r - l) / (2 * cm * geo.KX)) * 7,
          dy = ((d - u) / (2 * cm)) * 7,
          n = 1 / Math.hypot(dx, dy, 1),
          s = (-dx * lx - dy * ly + lz) * n; // y grows south
        const v = e <= 0 ? 255 : Math.round(255 * Math.min(1, 0.44 + 0.79 * s));
        const k = i * 4;
        px[k] = v;
        // shadows lean warm, flat ground stays the paper's own colour
        px[k + 1] = Math.round(v);
        px[k + 2] = Math.round(v + (255 - v) * 0.06);
        px[k + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    const box = { lo0: D.lon0 + (-0.5 / Fh + 0.5) / D.R, la1: D.lat1 - (-0.5 / Fh + 0.5) / D.R, w: HW / Fh / D.R, h: HH / Fh / D.R };
    // contours on every second sample of the detailed grid, smoothed
    const F = 2,
      cw = Math.ceil(HW / F),
      ch = Math.ceil(HH / F),
      v = new Float64Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) v[y * cw + x] = HE[Math.min(HH - 1, y * F) * HW + Math.min(HW - 1, x * F)];
    const toLon = x => D.lon0 + (((x - 0.5) * F) / Fh + 0.5) / D.R,
      toLat = y => D.lat1 - (((y - 0.5) * F) / Fh + 0.5) / D.R;
    // contour rings close along the edge of the grid; drop those edge runs so no frame is drawn
    const open = (rings, w, h, f) => {
      const out = [];
      for (const r of rings) {
        let run = [];
        for (const [x, y] of r) {
          const edge = x <= 0.5 || y <= 0.5 || x >= w - 0.5 || y >= h - 0.5;
          if (edge) {
            if (run.length > 1) out.push(run);
            run = [];
          } else run.push(f(x, y));
        }
        if (run.length > 1) out.push(run);
      }
      return out;
    };
    Gm.contours = d3
      .contours()
      .size([cw, ch])
      .smooth(true)
      .thresholds(LV)(v)
      .map(m => ({ v: m.value, rings: open(m.coordinates.flat(), cw, ch, (x, y) => [toLon(x), toLat(y)]) }));
    // sea-depth lines from the ocean grid
    const dv = new Float64Array(D.W * D.H);
    for (let i = 0; i < dv.length; i++) dv[i] = geo.isO(i) ? D.DEPTH[i] : 0;
    Gm.isobaths = d3
      .contours()
      .size([D.W, D.H])
      .smooth(true)
      .thresholds(BV)(dv)
      .map(m => ({ v: m.value, rings: open(m.coordinates.flat(), D.W, D.H, (x, y) => [D.lon0 + x / D.R, D.lat1 - y / D.R]) }));
    for (const m of Gm.contours) m.p = pathOf(m.rings, false);
    for (const m of Gm.isobaths) m.p = pathOf(m.rings, false);
    const all = Gm.isobaths.flatMap(m => m.rings.flat());
    if (all.length) isoBox = [d3.min(all, q => q[0]), d3.max(all, q => q[0]), d3.min(all, q => q[1]), d3.max(all, q => q[1])];
    return (relief = { img: c, box });
  }

  // ---- terrain styles (see terrain.js)
  let TR = null;
  const ter = () => TR || (TR = createTerrain(app, { wx, wz }));
  const bandPaths = new Map();
  const bandPath = b => bandPaths.get(b.v) || bandPaths.set(b.v, pathOf(b.polys.flat(), true)).get(b.v);
  function terrainDraw(g, T, o) {
    const t = ter(),
      st = TS.style;
    g.save();
    g.clip(P.border, 'evenodd');
    if (st === 'paper') {
      const B = t.bands(),
        [lx, ly] = t.lightOf(TS.az),
        s = o.s || 1;
      B.forEach((b, i) => {
        g.fillStyle = t.PAPER[i];
        if (i > 0) {
          g.shadowColor = 'rgba(70,48,24,.3)';
          g.shadowBlur = 7 * s;
          g.shadowOffsetX = -lx * 5 * s;
          g.shadowOffsetY = -ly * 5 * s;
        }
        g.fill(bandPath(b), 'evenodd');
        g.shadowColor = 'transparent';
      });
    } else {
      const az = TS.drag ?? TS.az,
        R2 = TS.drag != null ? t.raster(st, az, 3) : t.raster(st, az),
        b = R2.box;
      g.imageSmoothingQuality = 'high';
      g.drawImage(R2.img, wx(b.lo0), wz(b.la1), b.w * geo.KX, b.h);
    }
    g.restore();
  }
  function setTerrain(style, az) {
    if (style) TS.style = style;
    if (az != null) TS.az = az;
    if (!relief) buildRelief();
    L.relief = true;
    sync();
    syncKey();
    draw();
  }
  // the key lists only what is on the map now: switched on, and showing at this zoom
  let keySig = '';
  function keyBase() {
    // only what a reader could not guess: symbols, and lines that are drawn on request
    const kmPx = 111 / t.k,
      it = [];
    if (INF && L.airports && kmPx < 2.5) it.push(['ap', 'Airport']);
    if (INF?.ports && L.ports && kmPx < 3) it.push(['pt', 'Sea port']);
    if (L.defacto) it.push(['c', 'Line of control']);
    if (L.compare) it.push(['n', 'Natural Earth coast']);
    return it.map(([c, n]) => `<span><i class="${c}"></i>${n}</span>`).join('');
  }
  const KEYBASE = () => keyBase() + (ter && L.relief && !shade && TS.style !== 'soft' ? ter().legend(TS.style) : '');
  function keyTick() {
    if (marks) return;
    const sg = keyBase() + TS.style + L.relief + !!shade;
    if (sg === keySig) return;
    keySig = sg;
    syncKey();
  }
  function syncKey() {
    const k = $('ikey');
    if (k && !marks) {
      k.innerHTML = KEYBASE();
      k.hidden = !k.innerHTML;
    }
  }

  // ---- the renderer: everything is drawn in world units, so lines stay sharp at any zoom and any pixel density
  const { ink: INK, land: LAND, neighbour: NEIGH, sea: SEA, water: WATER } = MAP;
  const PAPER = '#f7f7f8',
    BOX = [65.5, 99.5, 4.5, 38.5]; // lon west, east, lat south, north: the extent of the land data
  // the rest of the region, so the sea and the neighbours run to the edge of the screen (loaded after the first view)
  let stOrder = null;
  let isoBox = null; // lon west, east, lat south, north of the depth lines
  let stWide = null; // how wide each state is on the map
  let worldF = null, // every country's shape, for Neighbours
    nb = null; // the neighbours in their own colours, while that section is open
  let world = null,
    worldQ = null;
  const NEARBY = [['Pakistan', 68.6, 28.4], ['China', 90.5, 33.6], ['Nepal', 83.6, 28.45], ['Bhutan', 90.45, 27.45], ['Bangladesh', 89.6, 24.1], ['Myanmar', 96, 21.6], ['Sri Lanka', 80.75, 7.5], ['Afghanistan', 65.6, 33.6], ['Iran', 57, 31.5], ['Thailand', 101, 16.2], ['Oman', 56.6, 20.6], ['Indonesia', 98.6, 2.6], ['Maldives', 73.4, 3.1]];
  const loadWorld = () =>
    (worldQ ??= fetch('data/world.topo.json')
      .then(r => r.json())
      .then(j => {
        const w = new Path2D();
        worldF = createTopo(j).features('countries');
        for (const f of worldF) {
          const ps = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.coordinates || [];
          for (const rings of ps) {
            if (!rings[0].some(([a, b]) => a > 20 && a < 150 && b > -40 && b < 75)) continue;
            for (const r of rings) {
              r.forEach(([a, b], k) => (k ? w.lineTo(wx(a), wz(b)) : w.moveTo(wx(a), wz(b))));
              w.closePath();
            }
          }
        }
        world = w;
        draw();
      })
      .catch(() => {}));
  function render(g, T, W, H, o = {}) {
    const lw = w => w / T.k,
      quiet = !!(shade || marks?.choro), // a data map: white sea, plain neighbours, no rivers or roads
      sea = quiet ? QUIET.sea : SEA,
      neigh = quiet ? QUIET.neighbour : NEIGH;
    g.save();
    g.setTransform(o.s, 0, 0, o.s, 0, 0);
    g.fillStyle = sea;
    g.fillRect(0, 0, W, H);
    g.setTransform(o.s * T.k, 0, 0, o.s * T.k, o.s * T.x, o.s * T.y);
    g.lineJoin = g.lineCap = 'round';
    const line = (p, w, c, dash) => {
      g.lineWidth = lw(w);
      g.strokeStyle = c;
      g.setLineDash(dash ? dash.map(lw) : []);
      g.stroke(p);
    };
    if (L.relief && relief && !quiet)
      for (const m of Gm.isobaths) line(m.p, m.v >= 1000 && m.v % 1000 === 0 ? 0.8 : 0.6, `rgba(47,120,168,${(m.v === 200 ? 0.5 : 0.28) * (o.print || 111 / T.k < 3 ? 1 : 0.55)})`);
    const bx0 = wx(BOX[0]),
      bx1 = wx(BOX[1]),
      bz0 = wz(BOX[3]),
      bz1 = wz(BOX[2]);
    if (world && !o.print) {
      // depth lines fade out into the open sea; then the land beyond the detailed area
      const q = isoBox || BOX,
        ix0 = wx(q[0]),
        ix1 = wx(q[1]),
        iz0 = wz(q[3]),
        iz1 = wz(q[2]),
        f = 3 * geo.KX,
        m = 1,
        rgb = `${parseInt(sea.slice(1, 3), 16)},${parseInt(sea.slice(3, 5), 16)},${parseInt(sea.slice(5, 7), 16)}`,
        edge = (ax, ay, ex, ey, x, y, w, h) => {
          const gr = g.createLinearGradient(ax, ay, ex, ey);
          gr.addColorStop(0, `rgba(${rgb},1)`);
          gr.addColorStop(1, `rgba(${rgb},0)`);
          g.fillStyle = gr;
          g.fillRect(x, y, w, h);
        };
      edge(ix0, 0, ix0 + f, 0, ix0 - m, iz0 - m, f + m, iz1 - iz0 + 2 * m);
      edge(ix1, 0, ix1 - f, 0, ix1 - f, iz0 - m, f + m, iz1 - iz0 + 2 * m);
      edge(0, iz1, 0, iz1 - f, ix0 - m, iz1 - f, ix1 - ix0 + 2 * m, f + m);
      g.save();
      const out = new Path2D();
      out.rect(-400, -400, 800, 800);
      out.rect(bx0 + 0.02, bz0 + 0.02, bx1 - bx0 - 0.04, bz1 - bz0 - 0.04);
      g.clip(out, 'evenodd');
      g.fillStyle = neigh;
      g.fill(world, 'evenodd');
      g.restore();
    }
    g.fillStyle = neigh;
    g.fill(P.land, 'evenodd');
    if (nb) {
      // drawn before India, so land inside India's outline is never covered. Near India the finer coast trims the simpler shapes.
      const near = new Path2D(),
        far = new Path2D();
      near.rect(bx0 + 0.08, bz0 + 0.08, bx1 - bx0 - 0.16, bz1 - bz0 - 0.16); // a small overlap, so no seam shows
      far.rect(-400, -400, 800, 800);
      far.addPath(near);
      for (const clip of [P.land, far]) {
        g.save();
        g.clip(clip, 'evenodd');
        for (const x of nb) {
          if (!x.p) continue;
          g.globalAlpha = x.dim ? 0.28 : 1;
          g.fillStyle = x.c;
          g.fill(x.p, 'evenodd');
          line(x.p, x.on ? 2 : 1, x.on ? INK : '#ffffff');
        }
        g.globalAlpha = 1;
        g.restore();
      }
      for (const x of nb)
        if (x.pt) {
          g.beginPath();
          g.arc(wx(x.pt[0]), wz(x.pt[1]), lw(x.on ? 9 : 6), 0, 7);
          g.fillStyle = x.c;
          g.fill();
          g.lineWidth = lw(1.4);
          g.strokeStyle = INK;
          g.setLineDash([]);
          g.stroke();
        }
    }
    g.fillStyle = LAND;
    g.fill(P.border, 'evenodd');
    // a coloured map sits on plain paper, so the hills never change how a colour reads
    const plain = shade || marks?.choro;
    if (L.relief && relief && !plain && TS.style !== 'soft') terrainDraw(g, T, o);
    else if (L.relief && relief && !plain) {
      g.save();
      g.clip(P.border, 'evenodd');
      g.globalCompositeOperation = 'multiply';
      g.imageSmoothingQuality = 'high';
      const b = relief.box,
        kmR = 111 / T.k;
      g.globalAlpha = o.print ? 1 : kmR > 3 ? 0.9 : kmR > 1 ? 0.85 : 0.7;
      g.drawImage(relief.img, wx(b.lo0), wz(b.la1), b.w * geo.KX, b.h);
      g.restore();
    }
    if (L.contours && relief && !plain && TS.style !== 'paper' && (o.print || 111 / T.k < 2.6)) {
      g.save();
      g.globalAlpha = o.print ? 1 : Math.min(1, (2.6 - 111 / T.k) * 1.2);
      g.clip(P.border, 'evenodd');
      const kmPx = 111 / T.k;
      for (const m of Gm.contours) {
        const index = m.v % 1000 === 0,
          minor = m.v < 1000 && m.v !== 500;
        if (minor && (kmPx > 5 || o.fast)) continue;
        line(m.p, index ? 1 : 0.55, index ? 'rgba(120,110,100,.62)' : 'rgba(150,142,132,.42)');
      }
      g.restore();
    }
    if (sel) {
      const p = fp(sel.lay, sel.id);
      if (p) {
        g.fillStyle = 'rgba(240,72,62,.13)';
        g.fill(p, 'evenodd');
      }
    }
    if (marks?.raster) {
      const r = marks.raster,
        b = r.box;
      g.save();
      g.clip(P.border, 'evenodd');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.globalAlpha = r.alpha ?? 1;
      g.drawImage(r.img, wx(b.lo0), wz(b.la1), b.w * geo.KX, b.h);
      g.restore();
    }
    if (region) {
      for (const id of region.ids) {
        const p = fp(0, id);
        if (p) {
          g.fillStyle = region.fill || 'rgba(240,72,62,.14)';
          g.fill(p, 'evenodd');
        }
      }
      if (region.rings) {
        region.p ??= pathOf(region.rings, false);
        line(region.p, 5, 'rgba(255,255,255,.85)');
        line(region.p, 2.6, region.color || '#f0483e');
      }
    }
    // places with no figures show as light stripes, so white never looks like a low value
    const stripes = () => {
      g.save();
      g.clip(P.border, 'evenodd');
      g.setTransform(o.s, 0, 0, o.s, 0, 0);
      g.strokeStyle = QUIET.hatch;
      g.lineWidth = 1;
      g.setLineDash([]);
      g.beginPath();
      for (let x = -H; x < W; x += 6) {
        g.moveTo(x, H);
        g.lineTo(x + H, 0);
      }
      g.stroke();
      g.restore();
    };
    // a coloured map by district or state (homes, reading, income), with thin white lines between the areas
    if (marks?.choro) {
      if (marks.choro.vals.length > (marks.choro.lay === 1 ? 500 : 24)) stripes();
      for (const [id, c] of marks.choro.vals) {
        const p = fp(marks.choro.lay, id);
        if (p) {
          g.fillStyle = c;
          g.fill(p, 'evenodd');
        }
      }
      if (marks.choro.lay === 1 && P.districts) line(P.districts, 0.45, 'rgba(255,255,255,.75)');
    }
    if (shade && !marks?.choro) {
      const sl = shade.lay ?? 1; // districts, or states for state-level measures
      stripes();
      for (const [id, c] of shade.vals) {
        const p = fp(sl, id);
        if (p) {
          g.fillStyle = shade.only && c !== shade.only ? QUIET.dim : c;
          g.fill(p, 'evenodd');
        }
      }
      if (sl === 1 && P.districts) line(P.districts, 0.45, 'rgba(255,255,255,.8)');
    }
    if (marks?.fill)
      for (const [lay, id] of marks.fill) {
        const p = fp(lay, id);
        if (p) {
          g.fillStyle = 'rgba(240,72,62,.16)';
          g.fill(p, 'evenodd');
        }
      }
    if (hover && !o.print && (!sel || hover.id !== sel.id || hover.lay !== sel.lay)) {
      const p = fp(hover.lay, hover.id);
      if (p) {
        g.fillStyle = 'rgba(24,24,27,.05)';
        g.fill(p, 'evenodd');
      }
    }
    const IV = infraView(T, W, H);
    if ((IV.kmPx < 6 || shade?.k === 'air' || shade?.k === 'port') && !INF) loadInfra();
    if (INF && L.urban && IV.kmPx < 2.7 && !marks?.choro && !shade && !o.fast)
      for (const u of INF.urban) {
        if ((IV.kmPx > 2 && u.km2 < 60) || !IV.vis(u.bb)) continue;
        g.fillStyle = 'rgba(130,136,148,.28)';
        g.fill(u.p, 'evenodd');
      }
    if (INF && L.lakes && !quiet)
      for (const k of INF.lakes) {
        if ((IV.kmPx > 3 && k.sr > 6) || !IV.vis(k.bb)) continue;
        g.fillStyle = sea;
        g.fill(k.p, 'evenodd');
        line(k.p, 0.6, WATER);
      }
    if (L.rivers && !quiet) {
      // full strength inside India, faint beyond it, so the eye stays on the subject
      const flow = () =>
        P.rivers.forEach((p, i) => {
          const r = i + 1;
          if (r > 6 && kmPx > 4) return;
          line(p, Math.max(0.45, (2.4 - r * 0.24) * (kmPx > 3 && !o.print ? 0.78 : 1)), WATER);
        });
      const kmPx = 111 / T.k;
      g.globalAlpha = 0.34;
      flow();
      g.globalAlpha = 1;
      g.save();
      g.clip(P.border, 'evenodd');
      flow();
      g.restore();
    }
    if (INF && L.rail && !quiet && IV.kmPx < 2.4)
      for (const r of INF.rail) {
        if ((IV.kmPx > 1.5 && r.sr > 7) || !IV.vis(r.bb)) continue;
        line(r.p, 1.5, '#b9bcc4');
        line(r.p, 0.7, '#ffffff', [3.5, 3.5]);
      }
    if (INF && L.roads && !quiet && IV.kmPx < 2.7)
      for (const pass of [0, 1])
        for (const r of INF.roads) {
          const show = r.ex || r.sr <= (IV.kmPx > 2 ? 5 : IV.kmPx > 1 ? 8 : 10);
          if (!show || !IV.vis(r.bb)) continue;
          const w = r.ex ? 1.9 : r.sr <= 5 ? 1.4 : 0.95;
          if (pass === 0) {
            if (!o.fast) line(r.p, w + 1.6, 'rgba(255,255,255,.85)');
          }
          else line(r.p, w, r.ex ? '#f2ab3c' : '#c9cdd5');
        }
    if (L.compare) line(P.land, 1.1, '#2f78a8', [5, 4]);
    if (L.districts && P.districts) line(P.districts, 0.55, 'rgba(120,124,134,.75)');
    else if (!shade && !marks?.choro && autoD(T)) line(P.districts, 0.5, `rgba(120,124,134,${Math.min(0.6, (1.4 - 111 / T.k) * 1.2 + 0.15)})`);
    if (!dt && !dLoading && 111 / T.k < 1.7 && !o.print) {
      dLoading = true;
      Promise.all([districts(), sr.load(1)]).then(draw);
    }
    if (L.states) {
      if (!o.print && 111 / T.k > 3) {
        line(P.states, 2, 'rgba(255,255,255,.7)');
        line(P.states, 0.9, shade || marks?.choro ? '#ffffff' : '#b0b3ba');
      } else {
        line(P.states, 2.6, 'rgba(255,255,255,.85)');
        line(P.states, 1.2, shade || marks?.choro ? '#63636b' : '#93969e');
      }
    }
    if (intro && !o.print) {
      const q = ease(Math.min(1, (now() - intro) / 1600));
      intro = q >= 1 ? null : intro;
      BL ??= lenOf(Gm.border);
      g.lineWidth = (111 / T.k < 3 ? 1.7 : 111 / T.k > 5.5 ? 0.8 : 1.1) / T.k;
      g.strokeStyle = INK;
      g.setLineDash([BL * q, BL + 1]);
      g.stroke(P.border);
      g.setLineDash([]);
      if (intro) requestAnimationFrame(draw);
    } else line(P.border, o.print || 111 / T.k < 3 ? 1.7 : 111 / T.k > 5.5 ? 0.8 : 1.1, INK);
    if (L.defacto) {
      line(P.defacto, 3.2, 'rgba(255,255,255,.9)');
      line(P.defacto, 1.6, '#9a2e18', [7, 5]);
    }
    if (hover && !o.print) {
      const p = fp(hover.lay, hover.id);
      if (p) line(p, 1.5, INK);
    }
    if (sel) {
      const p = fp(sel.lay, sel.id);
      if (p) {
        line(p, 4.4, 'rgba(255,255,255,.85)');
        line(p, 2.2, '#f0483e');
      }
    }
    if (marks) drawMarks(g, line, T);
    if (L.points && !o.print) points(g, T, W, H);
    if (measure?.a && !o.print) {
      const a = measure.a,
        b = measure.b || measure.cur;
      if (b) {
        g.setLineDash([]);
        g.beginPath();
        const n = 48,
          ip = d3.geoInterpolate(a, b);
        for (let i = 0; i <= n; i++) {
          const [lo, la] = ip(i / n);
          i ? g.lineTo(wx(lo), wz(la)) : g.moveTo(wx(lo), wz(la));
        }
        g.lineWidth = lw(2);
        g.strokeStyle = '#1d4e89';
        g.stroke();
      }
    }
    // printed maps: outside the data's extent is paper, with a neat line round the edge (on screen, the region runs on)
    if (o.print || !world) {
      const x0 = T.x + T.k * wx(BOX[0]),
        x1 = T.x + T.k * wx(BOX[1]),
        y0 = T.y + T.k * wz(BOX[3]),
        y1 = T.y + T.k * wz(BOX[2]);
      g.setTransform(o.s, 0, 0, o.s, 0, 0);
      g.setLineDash([]);
      g.beginPath();
      g.rect(-9, -9, W + 18, H + 18);
      g.rect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = PAPER;
      g.fill('evenodd');
      if (o.print) {
        g.lineWidth = 1.2;
        g.strokeStyle = INK;
        g.strokeRect(x0, y0, x1 - x0, y1 - y0);
        g.lineWidth = 0.5;
        g.strokeRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
      } else {
        // on screen: no frame, the neighbouring land fades into the paper at the edges
        const f = Math.min(90, Math.max(24, T.k * 1.4)),
          rgb = '247,247,248',
          edge = (ax, ay, bx, by, x, y, w, h) => {
            const gr = g.createLinearGradient(ax, ay, bx, by);
            gr.addColorStop(0, `rgba(${rgb},1)`);
            gr.addColorStop(1, `rgba(${rgb},0)`);
            g.fillStyle = gr;
            g.fillRect(x, y, w, h);
          };
        edge(x0, 0, x0 + f, 0, x0, y0, f, y1 - y0);
        edge(x1, 0, x1 - f, 0, x1 - f, y0, f, y1 - y0);
        edge(0, y0, 0, y0 + f, x0, y0, x1 - x0, f);
        edge(0, y1, 0, y1 - f, x0, y1 - f, x1 - x0, f);
      }
    }
    // spikes: one thin triangle per place, its height following a number (constant on screen, so zooming does not stretch them)
    if (marks?.spikes) {
      g.setTransform(o.s, 0, 0, o.s, 0, 0);
      g.setLineDash([]);
      const sp = [...marks.spikes].sort((a, b) => b[1] - a[1]),
        // spikes shrink with the map, so a phone shows a pattern and not a solid block
        f = Math.min(1, 4.6 / (111 / T.k)),
        pr2 = marks._t0 ? ease(Math.min(1, (now() - marks._t0) / 1200)) : 1;
      for (const [lo, la, h] of sp) {
        const x = T.x + T.k * wx(lo),
          y = T.y + T.k * wz(la),
          hh = h * pr2 * f,
          w = Math.max(1.3, 3.2 * f);
        g.beginPath();
        g.moveTo(x - w, y);
        g.lineTo(x, y - hh);
        g.lineTo(x + w, y);
        g.closePath();
        g.fillStyle = 'rgba(240,72,62,.55)';
        g.fill();
        g.lineWidth = 0.8 * f;
        g.strokeStyle = '#7a2a17';
        g.stroke();
      }
      if (pr2 < 1) requestAnimationFrame(draw);
    }
    if (spot && fp(0, spot)) {
      const sp = fp(0, spot),
        v = new Path2D();
      v.rect(-1e4, -1e4, 2e4, 2e4);
      v.addPath(sp);
      g.save();
      g.setTransform(o.s * T.k, 0, 0, o.s * T.k, o.s * T.x, o.s * T.y);
      g.fillStyle = 'rgba(247,247,248,.86)';
      g.fill(v, 'evenodd');
      g.shadowColor = 'rgba(24,24,27,.35)';
      g.shadowBlur = 18 * o.s;
      g.shadowOffsetX = 3 * o.s;
      g.shadowOffsetY = 5 * o.s;
      g.lineWidth = 2.2 / T.k;
      g.strokeStyle = INK;
      g.setLineDash([]);
      g.stroke(sp);
      g.restore();
    } else if (marks?.spot || (spotMany && !marks)) {
      dimOutside(g, T, W, H, o, marks?.spot || spotMany.shapes);
    } else if (sel && !marks && !o.print && fp(sel.lay, sel.id) && (selKey(o) || true)) {
      // selection: the place lifts off the page. The rest fades, a soft shadow falls below it, and a light edge catches the top.
      // It eases in over a quarter of a second.
      const sp = fp(sel.lay, sel.id),
        v = new Path2D(),
        k = selT ? Math.min(1, (now() - selT.t) / 260) : 1,
        e = 1 - Math.pow(1 - k, 3);
      v.rect(-1e4, -1e4, 2e4, 2e4);
      v.addPath(sp);
      g.save();
      g.setTransform(o.s * T.k, 0, 0, o.s * T.k, o.s * T.x, o.s * T.y);
      g.fillStyle = `rgba(247,247,248,${(0.5 * e).toFixed(3)})`;
      g.fill(v, 'evenodd');
      g.shadowColor = `rgba(24,24,27,${(0.32 * e).toFixed(3)})`;
      g.shadowBlur = 22 * o.s * e;
      g.shadowOffsetX = 3 * o.s * e;
      g.shadowOffsetY = 8 * o.s * e;
      g.lineWidth = 1.8 / T.k;
      g.strokeStyle = INK;
      g.setLineDash([]);
      g.stroke(sp);
      g.shadowColor = 'transparent';
      g.translate(-0.7 / T.k, -0.7 / T.k);
      g.lineWidth = 1 / T.k;
      g.strokeStyle = `rgba(255,255,255,${(0.75 * e).toFixed(3)})`;
      g.stroke(sp);
      g.restore();
      if (k < 1) requestAnimationFrame(draw);
    }
    if (L.peaks) {
      g.setTransform(o.s, 0, 0, o.s, 0, 0);
      g.setLineDash([]);
      const boxes = [];
      for (const [n, lo, la, h] of cfg.peaks) {
        const x = T.x + T.k * wx(lo),
          y = T.y + T.k * wz(la);
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        g.beginPath();
        g.moveTo(x, y - 7);
        g.lineTo(x + 6, y + 4);
        g.lineTo(x - 6, y + 4);
        g.closePath();
        g.fillStyle = '#18181b';
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = '#fff';
        g.stroke();
        g.font = 'italic 600 12.5px "EB Garamond",Georgia,serif';
        tag(g, T, lo, la, `${n} ${h.toLocaleString('en-IN')} m`, '#18181b', boxes);
      }
    }
    g.setTransform(o.s, 0, 0, o.s, 0, 0);
    if (INF && !o.plain) portMarks(g, T, IV);
    if (!o.plain) labels(g, T, W, H, o);
    if (INF && !o.plain) infraLabels(g, T, IV);
    if (!o.print && T === t) setTimeout(keyTick, 0);
    if (measure?.a && !o.print) measureText(g, T);
    if (lasso?.pts.length > 1 && !o.print) {
      g.beginPath();
      lasso.pts.forEach(([lo, la], i) => (i ? g.lineTo : g.moveTo).call(g, T.x + T.k * wx(lo), T.y + T.k * wz(la)));
      g.fillStyle = 'rgba(240,72,62,.12)';
      g.fill();
      g.lineWidth = 2.4;
      g.setLineDash([6, 4]);
      g.strokeStyle = '#f0483e';
      g.stroke();
      g.setLineDash([]);
    }
    if (marks?.text) {
      const boxes = [];
      for (const [lo, la, s, c] of marks.text) tag(g, T, lo, la, s, c, boxes);
    }
    g.restore();
  }
  // airports as small plane symbols, and names of big lakes, once zoomed in
  const PLANE = new Path2D('M0,-6 L1.1,-2 L6,1 L6,2.2 L1.1,0.8 L0.8,4 L2.4,5.2 L2.4,6 L0,5.3 L-2.4,6 L-2.4,5.2 L-0.8,4 L-1.1,0.8 L-6,2.2 L-6,1 L-1.1,-2 Z');
  const ANCHOR = new Path2D('M0,-5.5 a1.6,1.6 0 1,0 0.01,0 M0,-3.9 L0,5 M-3,-1.6 L3,-1.6 M-4.6,1.8 Q-4,5 0,5.4 Q4,5 4.6,1.8');
  const townNames = new Set(X.towns.map(t => t[0]));
  function portMarks(g, T, IV) {
    if (!INF?.ports || !L.ports || IV.kmPx > 3) return;
    g.font = '600 11.5px Inter,system-ui,sans-serif';
    spaced(g, '0px');
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const r0 = IV.kmPx > 2.6 ? 6 : 8;
    for (const p of INF.ports) {
      if (!p.big && IV.kmPx > 2) continue;
      const x = T.x + T.k * wx(p.lo),
        y = T.y + T.k * wz(p.la);
      g.save();
      g.translate(x, y);
      g.fillStyle = '#1d4e89';
      g.beginPath();
      g.arc(0, 0, r0, 0, 7);
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#fff';
      g.stroke();
      g.lineWidth = 1.3;
      if (r0 < 8) g.scale(0.75, 0.75);
      g.stroke(ANCHOR);
      g.restore();
      if (((p.big && IV.kmPx < 2.6) || IV.kmPx < 1.5) && !townNames.has(p.n)) {
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(255,255,255,.92)';
        g.strokeText(p.n, x + 11, y);
        g.fillStyle = '#1d4e89';
        g.fillText(p.n, x + 11, y);
      }
    }
  }
  function infraLabels(g, T, IV) {
    const XY = (lo, la) => [T.x + T.k * wx(lo), T.y + T.k * wz(la)];
    if (L.airports && IV.kmPx < 2.5)
      for (const a of INF.airports) {
        if (IV.kmPx > 1.2 && !/major/.test(a.type)) continue;
        const [x, y] = XY(a.lo, a.la);
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.arc(0, 0, 8.5, 0, 7);
        g.fillStyle = '#18181b';
        g.fill();
        g.scale(0.95, 0.95);
        g.fillStyle = '#ffffff';
        g.fill(PLANE);
        g.restore();
        if (IV.kmPx < 1.2 && a.iata) {
          g.font = '600 11px Inter,system-ui,sans-serif';
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(255,255,255,.9)';
          g.strokeText(a.iata, x + 11, y + 4);
          g.fillStyle = '#18181b';
          g.fillText(a.iata, x + 11, y + 4);
        }
      }
    if (L.lakes && !shade && IV.kmPx < 1.5)
      for (const k of INF.lakes) {
        if (!k.n || !IV.vis(k.bb)) continue;
        const [x, y] = XY(...k.c);
        g.font = 'italic 400 12px "EB Garamond",Georgia,serif';
        g.textAlign = 'center';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.strokeText(k.n, x, y);
        g.fillStyle = '#2b6088';
        g.fillText(k.n, x, y);
        g.textAlign = 'start';
      }
  }
  // highlights that a fact or a data check asks for: thick lines, points, a measured gap
  function drawMarks(g, line, T) {
    // filled areas (flood, drainage, height bands…), clipped to India unless told otherwise
    if (marks.polys)
      for (const m of marks.polys) {
        const p =
          m._p ||
          (m._p = (() => {
            const q = new Path2D();
            for (const poly of m.polys)
              for (const r of poly) {
                r.forEach(([lo, la], j) => (j ? q.lineTo(wx(lo), wz(la)) : q.moveTo(wx(lo), wz(la))));
                q.closePath();
              }
            return q;
          })());
        g.save();
        if (m.clip !== false) g.clip(P.border, 'evenodd');
        if (m.fill) {
          g.fillStyle = m.fill;
          g.fill(p, 'evenodd');
        }
        if (m.stroke) line(p, m.w || 1.4, m.stroke, m.dash);
        g.restore();
      }
    if (marks.circles)
      for (const c of marks.circles) {
        g.beginPath();
        g.ellipse(wx(c.lo), wz(c.la), ((c.km / 111.32) * geo.KX) / Math.cos((c.la * Math.PI) / 180), c.km / 111.32, 0, 0, 7);
        if (c.fill !== 'none') {
          g.fillStyle = c.fill || 'rgba(29,78,137,.10)';
          g.fill();
        }
        g.lineWidth = 2 / T.k;
        g.setLineDash([6 / T.k, 4 / T.k]);
        g.strokeStyle = c.stroke || '#1d4e89';
        g.stroke();
        g.setLineDash([]);
      }
    const pr = marks._t0 ? ease(Math.min(1, (now() - marks._t0) / 1100)) : 1,
      grow = (l, p, w, c) => {
        if (pr >= 1 || l.dash) return line(p, w, c, l.dash);
        l._len ??= lenOf(l.rings);
        g.lineWidth = w / T.k;
        g.strokeStyle = c;
        g.setLineDash([l._len * pr, l._len + 1]);
        g.stroke(p);
      };
    if (marks.paths)
      for (const l of marks.paths) {
        const p = l.p || (l.p = pathOf(l.rings, false));
        grow(l, p, (l.w || 2.6) + 3, 'rgba(255,255,255,.85)');
        grow(l, p, l.w || 2.6, l.color || '#1d4e89');
      }
    if (marks.lines)
      for (const l of marks.lines) {
        const p = l.p || (l.p = pathOf(l.rings, false));
        grow(l, p, 5.5, 'rgba(255,255,255,.9)');
        grow(l, p, 3, l.color || '#f0483e');
      }
    if (pr < 1) requestAnimationFrame(draw);
    if (marks.pts)
      for (const [lo, la] of marks.pts) {
        g.beginPath();
        g.arc(wx(lo), wz(la), 5 / T.k, 0, 7);
        g.fillStyle = '#f0483e';
        g.fill();
        g.lineWidth = 2 / T.k;
        g.strokeStyle = '#fff';
        g.stroke();
      }
    // coloured dots (cities in Compare)
    if (marks.dots)
      for (const d of marks.dots) {
        g.beginPath();
        g.arc(wx(d.lo), wz(d.la), (d.r || 7) / T.k, 0, 7);
        g.fillStyle = d.color || '#f0483e';
        g.fill();
        g.lineWidth = (d.r ? 1.5 : 2.5) / T.k;
        g.strokeStyle = '#fff';
        g.stroke();
      }
    if (marks.gap) {
      const [a, b] = marks.gap;
      g.beginPath();
      g.moveTo(wx(a[0]), wz(a[1]));
      g.lineTo(wx(b[0]), wz(b[1]));
      g.lineWidth = 2.4 / T.k;
      g.setLineDash([]);
      g.strokeStyle = '#1d4e89';
      g.stroke();
      for (const q of [a, b]) {
        g.beginPath();
        g.arc(wx(q[0]), wz(q[1]), 3.5 / T.k, 0, 7);
        g.fillStyle = '#1d4e89';
        g.fill();
      }
    }
  }
  // a small label beside a point; with `boxes`, it tries four spots and skips the label if all of them overlap another
  function tag(g, T, lo, la, s, c = '#1d4e89', boxes) {
    const x = T.x + T.k * wx(lo),
      y = T.y + T.k * wz(la);
    g.font = '600 13px Inter,system-ui,sans-serif';
    g.textBaseline = 'bottom';
    const w = g.measureText(s).width + 4,
      h = 16;
    const spots = [
      [x + 9, y - 6, 'left'],
      [x + 9, y + 18, 'left'],
      [x - 9, y - 6, 'right'],
      [x - 9, y + 18, 'right'],
    ];
    let at = spots[0];
    if (boxes) {
      at = spots.find(([X, Y, al]) => {
        const b = al === 'left' ? [X, Y - h, X + w, Y] : [X - w, Y - h, X, Y];
        return !boxes.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]);
      });
      if (!at) return;
      const [X, Y, al] = at;
      boxes.push(al === 'left' ? [X, Y - h, X + w, Y] : [X - w, Y - h, X, Y]);
    }
    g.textAlign = at[2];
    g.lineWidth = 4;
    g.strokeStyle = '#fff';
    g.strokeText(s, at[0], at[1]);
    g.fillStyle = c;
    g.fillText(s, at[0], at[1]);
  }
  // the points each border is drawn through, so its detail can be judged (only when zoomed in enough to see them)
  function points(g, T, W, H) {
    const [lo0, la1] = toLL(0, 0, T),
      [lo1, la0] = toLL(W, H, T),
      arcs = [...topo.A, ...(L.districts && dt ? dt.A : [])];
    const s = 2.4 / T.k;
    let n = 0;
    g.fillStyle = INK;
    for (const a of arcs)
      for (const [lo, la] of a) {
        if (lo < lo0 || lo > lo1 || la < la0 || la > la1) continue;
        if (++n > 60000) return;
        g.fillRect(wx(lo) - s / 2, wz(la) - s / 2, s, s);
      }
  }

  // ---- labels in an atlas hierarchy: seas, states, regions, rivers along their course, towns, districts; never overlapping
  const spaced = (g, v) => {
    if ('letterSpacing' in g) g.letterSpacing = v;
  };
  function labels(g, T, W, H, o) {
    const taken = [],
      kmPx = 111 / T.k,
      sc = o.labelScale || 1;
    const fits = b => !taken.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]);
    const put = (txt, lo, la, font, color, halo = 'rgba(255,255,255,.92)', ls = '0px', alpha = 1) => {
      if (alpha <= 0.02) return;
      const x = T.x + T.k * wx(lo),
        y = T.y + T.k * wz(la);
      if (x < -80 || y < -30 || x > W + 80 || y > H + 30) return;
      g.font = font;
      spaced(g, ls);
      const w = g.measureText(txt).width + 6,
        hh = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]),
        b = [x - w / 2, y - hh * 0.7, x + w / 2, y + hh * 0.7];
      if (b[0] < 2 || b[2] > W - 2 || !fits(b)) return;
      taken.push(b);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalAlpha = Math.min(1, alpha);
      if (halo) {
        g.lineWidth = 3;
        g.strokeStyle = halo;
        g.strokeText(txt, x, y);
      }
      g.fillStyle = color;
      g.fillText(txt, x, y);
      g.globalAlpha = 1;
      spaced(g, '0px');
    };
    const SANS = 'Inter,system-ui,sans-serif',
      quiet = !!(shade || marks?.choro);
    const f = (w, s, fam = '"EB Garamond",Georgia,serif', st = '') => `${st}${w} ${Math.round(s * sc)}px ${fam}`,
      fade = lim => (o.print ? (kmPx < lim ? 1 : 0) : Math.max(0, Math.min(1, (lim - kmPx) / (lim * 0.25))));
    // would a name this long lie across Indian states?
    const acrossIndia = (n, lo, la, px) => {
      if (!sr.ready(0)) return false;
      const half = (n.length * px) / 2 / T.k / (wx(lo + 1) - wx(lo));
      return [-1, -0.6, 0.6, 1].filter(q => sr.idAt(0, lo + half * q, la) > 0).length > (px > 10 ? 0 : 1);
    };
    for (const [n, lo, la, , kind] of cfg.labels)
      if (kind === 2 && !quiet && !(n === 'Andaman & Nicobar Islands' || n === 'Lakshadweep') && !(kmPx > 8.5 && acrossIndia(n, lo, la, 12.5))) put(n, lo, la, f(400, kmPx > 6 ? 17 : 21, undefined, 'italic '), '#2b6088', null, '.18em');
    if (shade && !marks?.choro) {
      shadeLabels(g, T, W, H, taken, sc, f, SANS);
      mapNotes(g, T, W, H, taken, sc, f, SANS);
    }
    // towns in three tiers (placed before state names, so a big city's name wins over its state's): the biggest cities first, then million-plus cities and capitals, then the rest
    if (kmPx < 3.6 && !shade)
      for (const tw of [...X.towns].sort((a, b) => b[3] - a[3])) {
        const mega = tw[3] >= 5e6,
          big = tw[3] >= 1e6 || tw[4],
          lim = mega ? 3.6 : big ? 2.2 : 1.2,
          a = fade(lim);
        if (a <= 0.02) continue;
        const x = T.x + T.k * wx(tw[1]),
          y = T.y + T.k * wz(tw[2]);
        if (x < 0 || y < 0 || x > W || y > H) continue;
        const n0 = taken.length;
        put(tw[0], tw[1], tw[2] + 10 / T.k / 1, f(mega ? 650 : big ? 600 : 500, mega ? 13 : big ? 12 : 11, SANS), INK, undefined, '0px', a);
        if (taken.length === n0) continue;
        g.globalAlpha = a;
        g.beginPath();
        g.arc(x, y, (mega ? 3.6 : big ? 3 : 2.3) * sc, 0, 7);
        g.fillStyle = INK;
        g.fill();
        g.globalAlpha = 1;
      }
    const TINY = ['Chandigarh', 'Delhi', 'Puducherry', 'Dadra and Nagar Haveli and Daman and Diu'],
      SHORT = { 'Dadra and Nagar Haveli and Daman and Diu': 'DNH & DD', 'Andaman & Nicobar': 'A & N Islands', 'Jammu & Kashmir': 'J & K' };
    if (kmPx > 0.5 && !(shade && (shade.lay ?? 1) === 0))
      // the largest states are named first, so a small neighbour never pushes a big one off the map
      (stOrder ??= X.statePts.map((_, k) => k).sort((a, b) => d3.geoArea(feat[0].get(b + 1) || { type: 'Point', coordinates: [0, 0] }) - d3.geoArea(feat[0].get(a + 1) || { type: 'Point', coordinates: [0, 0] }))).forEach(k => {
        const p = X.statePts[k];
        if (!p) return;
        const n = D.names[k],
          big = kmPx > 3;
        if (big && TINY.includes(n) && !o.print) return;
        const name = (kmPx > 2.5 && SHORT[n]) || n;
        // on a small map only states about as wide as their name are named; the chosen one always is
        if (kmPx > 8.5 && !o.print && !(sel && !sel.lay && sel.id === k + 1)) {
          stWide ??= X.statePts.map((_, q) => (([[a], [b]]) => wx(b) - wx(a))(d3.geoBounds(feat[0].get(q + 1))));
          if (stWide[k] * T.k * 2.3 < name.length * 6.1) return;
        }
        put(
          name,
          p[0],
          p[1],
          f(600, big ? 10.5 : 13, SANS),
          '#27272a',
          quiet ? 'rgba(255,255,255,.82)' : undefined,
        );
      });
    for (const [n, lo, la, , kind] of cfg.labels) if (kind === 1 && !quiet) put(n, lo, la, f(500, 14, undefined, 'italic '), '#8a8378', undefined, '.06em');
    // a neighbour's name rests where it would lie across Indian states (small screens, whole-country view)
    if (world && !o.print) for (const [n, lo, la] of NEARBY) if (!acrossIndia(n, lo, la, kmPx > 6 ? 6.2 : 7.4)) put(n, lo, la, `${nb ? 650 : 500} ${kmPx > 6 ? 10.5 : 12.5}px Inter, system-ui, sans-serif`, nb ? INK : '#7d7d86', nb ? 'rgba(255,255,255,.75)' : null, '.03em');
    if (L.rivers && !quiet && !o.fast) riverNames(g, T, W, H, taken, sc);
    if (dt && ((kmPx < 3 && L.districts) || (!L.districts && kmPx < 0.9 && !shade)))
      for (const d of X.districts)
        // a district named after a town that is already on the map does not need its name twice
        if (d[1] && !/not available/i.test(d[0]) && !(kmPx < 1.2 && townNames.has(d[0]))) put(d[0], d[2], d[3], f(400, 10.5, SANS), '#7b7b84', undefined, '0px', L.districts ? 1 : fade(0.9));
  }
  // ---- names and figures on a data map. Each state carries its own number, so nobody has to match colours to a key.
  // Small states are named beside the map with a thin line, at these places (lon, lat).
  const ASIDE = {
    Kerala: [73.9, 9.2], Goa: [71.6, 15.1], Sikkim: [88.4, 29.25], Meghalaya: [90.25, 24.2], Tripura: [92.1, 20.4], Mizoram: [95.2, 21.9], Manipur: [96.6, 24], Nagaland: [97.2, 25.75],
    Punjab: [72.2, 31.9], 'Himachal Pradesh': [81.7, 33.1], Uttarakhand: [83, 31.35], 'West Bengal': [88.9, 20.2], 'Andaman & Nicobar': [95.6, 12.4], // these three only when they are the highest or lowest
    Delhi: [86.2, 30.7, 1], Chandigarh: [71.6, 34.1, 1], Puducherry: [82.6, 11.7, 1],
  };
  const boxes = [new Map(), new Map()];
  const boxOf = (lay, id) => {
    let b = boxes[lay].get(id);
    if (!b) {
      const gm = feat[lay].get(id)?.geometry;
      if (!gm) return null;
      // the box of the largest piece, so islands far away do not count
      const ps = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates,
        big = ps.reduce((a, q) => (Math.abs(d3.polygonArea(q[0])) > Math.abs(d3.polygonArea(a[0])) ? q : a));
      b = [d3.min(big[0], q => q[0]), d3.min(big[0], q => q[1]), d3.max(big[0], q => q[0]), d3.max(big[0], q => q[1])];
      boxes[lay].set(id, b);
    }
    return b;
  };
  // one or two short notes beside the country, each with a thin arrow to the place it is about (whole-country view, wide screens)
  const NOTE_AT = { nw: [[65.2, 28.6], [64.6, 31.5]], sw: [[66.4, 15.6], [66, 17.6], [66.4, 12.6]], se: [[87.6, 15.2], [88, 12.6], [87.4, 17.2]], ne: [[86.6, 32.6], [89.5, 32.2], [90.5, 34.4]] };
  function mapNotes(g, T, W, H, taken, sc, f, SANS) {
    const kmPx = 111 / T.k;
    if (!shade.notes?.length || shade.only || W < 760 || kmPx > 6 || T.k * (wz(6.5) - wz(37.2)) > H * 1.15) return;
    const size = 12.5,
      lh = size * sc * 1.32,
      over = covers(W);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const { p, t, id } of shade.notes) {
      // point at the place's own label where it has one, else at the place
      const lb = shade.box?.get(id),
        px = lb ? (lb[0] + lb[2]) / 2 : T.x + T.k * wx(p[0]),
        py = lb ? (lb[1] + lb[3]) / 2 : T.y + T.k * wz(p[1]),
        ns = p[1] > 24 ? 'n' : 's',
        ew = p[0] < 80 ? 'w' : 'e';
      g.font = `italic ${f(450, size, SANS)}`;
      // wrap at about 21 characters
      const lines = [];
      for (const w of t.split(' ')) (lines.length && (lines.at(-1) + ' ' + w).length <= 23 ? (lines[lines.length - 1] += ' ' + w) : lines.push(w));
      const tw = Math.max(...lines.map(s => g.measureText(s).width)),
        th = lines.length * lh;
      let best = null;
      for (const at of [...NOTE_AT[ns + ew], ...NOTE_AT[(ns === 'n' ? 's' : 'n') + ew], ...NOTE_AT[ns + (ew === 'w' ? 'e' : 'w')]]) {
        const x = T.x + T.k * wx(at[0]) - tw / 2,
          y = T.y + T.k * wz(at[1]) - th / 2,
          b = [x - 6, y - 4, x + tw + 6, y + th + 4];
        if (b[0] < 8 || b[1] < 8 || b[2] > W - 8 || b[3] > H - 8 || [...taken, ...over].some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) continue;
        for (const bend of [0.16, -0.16, 0.05]) {
          const cx0 = (b[0] + b[2]) / 2,
            aside = px > b[2] || px < b[0],
            sx = px > b[2] ? b[2] : px < b[0] ? b[0] : cx0,
            sy = aside ? y + th / 2 : py > b[3] ? b[3] : b[1],
            qx = (sx + px) / 2 - (py - sy) * bend,
            qy = (sy + py) / 2 + (px - sx) * bend,
            pts = Array.from({ length: 41 }, (_, i) => {
              const u = i / 40;
              return [(1 - u) ** 2 * sx + 2 * u * (1 - u) * qx + u * u * px, (1 - u) ** 2 * sy + 2 * u * (1 - u) * qy + u * u * py];
            }),
            into = lb ? pts.findIndex(q => q[0] > lb[0] - 3 && q[0] < lb[2] + 3 && q[1] > lb[1] - 2 && q[1] < lb[3] + 2) : 39,
            way = pts.slice(0, Math.max(2, into)),
            hits = taken.filter(q => q !== lb && way.some(z => z[0] > q[0] - 1 && z[0] < q[2] + 1 && z[1] > q[1] - 1 && z[1] < q[3] + 1)).length,
            score = hits * 400 + Math.hypot(px - sx, py - sy);
          if (way.length > 4 && (!best || score < best.score)) best = { score, way, b, x, y };
        }
      }
      if (!best) continue;
      const { way, b, x, y } = best,
        [ex, ey] = way.at(-1),
        [ax, ay] = way[Math.max(0, way.length - 4)],
        ang = Math.atan2(ey - ay, ex - ax);
      taken.push(b);
      g.lineCap = g.lineJoin = 'round';
      for (const [c, w] of [['rgba(255,255,255,.92)', 3.8], ['#18181b', 1.2]]) {
        g.strokeStyle = c;
        g.lineWidth = w * sc;
        g.beginPath();
        way.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
        g.moveTo(ex - Math.cos(ang - 0.45) * 7 * sc, ey - Math.sin(ang - 0.45) * 7 * sc);
        g.lineTo(ex, ey);
        g.lineTo(ex - Math.cos(ang + 0.45) * 7 * sc, ey - Math.sin(ang + 0.45) * 7 * sc);
        g.stroke();
      }
      g.lineCap = 'butt';
      g.fillStyle = INK;
      lines.forEach((s, i) => g.fillText(s, x, y + lh * (i + 0.5)));
    }
    g.textAlign = 'center';
  }
  // cards and panels lying over the map, in map pixels (none when a picture is being saved at another size)
  const covers = W => {
    if (W !== cv.clientWidth) return [];
    const r = cv.getBoundingClientRect();
    return [$('lp'), $('rp'), $('shadeCard'), root.querySelector('.mapctl')]
      .filter(e => e?.offsetWidth)
      .map(e => e.getBoundingClientRect())
      .map(q => [q.left - r.left - 6, q.top - r.top - 6, q.right - r.left + 6, q.bottom - r.top + 6]);
  };
  function shadeLabels(g, T, W, H, taken, sc, f, SANS) {
    shade.box = new Map(); // where each label went, so a note can point at it
    const lay = shade.lay ?? 1,
      kmPx = 111 / T.k,
      X0 = lo => T.x + T.k * wx(lo),
      Y0 = la => T.y + T.k * wz(la),
      colour = new Map(shade.vals),
      free = b => b[0] > 2 && b[2] < W - 2 && b[1] > 2 && b[3] < H - 2 && !taken.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]),
      rank = [...shade.raw].sort((a, b) => a[1] - b[1]),
      top = rank.length > 2 ? [rank.at(-1)[0], rank[0][0]] : [];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    spaced(g, '0px');
    // the airports or sea ports themselves, on the maps that measure the distance to them
    const dots = shade.k === 'air' ? INF?.airports : shade.k === 'port' ? INF?.ports : null,
      here = a => (a.india ??= !sr.ready(0) || [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].some(([i, j]) => sr.idAt(0, a.lo + i, a.la + j) > 0));
    for (const a of dots || []) {
      if (!here(a)) continue; // the list also has places across the border
      g.beginPath();
      g.arc(X0(a.lo), Y0(a.la), (kmPx > 3 ? 2.1 : 3.4) * sc, 0, 7);
      g.fillStyle = '#ffffff';
      g.strokeStyle = INK;
      g.lineWidth = 1.2 * sc;
      g.fill();
      g.stroke();
    }
    // a block of lines; the last one is the figure
    const block = (lines, x, y, size, ink, halo) => {
      const h = size * sc * 1.22;
      lines.forEach((s, i) => {
        const fig = i === lines.length - 1 && lines.length > 1,
          yy = y + (i - (lines.length - 1) / 2) * h;
        g.font = f(fig ? 450 : 650, fig ? size - 0.3 : size, SANS);
        if (halo) {
          g.lineWidth = 3.4 * sc;
          g.strokeStyle = halo;
          g.strokeText(s, x, yy);
        }
        g.fillStyle = ink;
        g.fillText(s, x, yy);
      });
    };
    const room = (lines, x, y, size) => {
      g.font = f(650, size, SANS);
      const w = Math.max(...lines.map(s => g.measureText(s).width)) + 5,
        h = lines.length * size * sc * 1.22 + 2;
      return [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    };
    const split = n => (/^\S+ \S+$/.test(n) && n.length > 9 ? n.split(' ') : [n]);
    if (lay === 0) {
      const far = kmPx > 3,
        tiny = kmPx > 6.5,
        size = tiny ? 10 : far ? 11.5 : 13,
        SHORT = { 'Dadra and Nagar Haveli and Daman and Diu': 'DNH & DD', 'Andaman & Nicobar': 'A & N Islands', 'Jammu & Kashmir': 'J & K' },
        all = X.statePts.map((_, k) => k + 1).sort((a, b) => top.includes(b) - top.includes(a) || d3.geoArea(feat[0].get(b)) - d3.geoArea(feat[0].get(a)));
      for (const id of all) {
        const p = X.statePts[id - 1],
          n = D.names[id - 1],
          v = shade.raw.get(id),
          has = Number.isFinite(v),
          c = colour.get(id),
          dim = shade.only && c !== shade.only;
        if (!p || (far && !has && n !== 'Ladakh')) continue;
        const nm = (kmPx > 2 && SHORT[n]) || n,
          fig = has ? [shade.f(v)] : ['No figures'],
          at = far && ASIDE[n];
        if (at && (!at[2] || top.includes(id))) {
          // beside the map
          if (tiny && !top.includes(id)) continue;
          const spot = at,
            x = Math.min(W - 40, Math.max(40, X0(spot[0]))),
            y = Y0(spot[1]),
            L2 = nm.length > 13 ? [...split(nm), ...fig] : [nm, ...fig],
            b = room(L2, x, y, size);
          if (!free(b)) continue;
          taken.push(b);
          shade.box.set(id, b);
          const px = X0(p[0]),
            py = Y0(p[1]),
            ex = Math.max(b[0], Math.min(b[2], px)),
            ey = Math.max(b[1], Math.min(b[3], py));
          g.beginPath();
          g.moveTo(ex, ey);
          g.lineTo(px, py);
          g.strokeStyle = '#55555e';
          g.lineWidth = 0.9 * sc;
          g.stroke();
          g.beginPath();
          g.arc(px, py, 1.7 * sc, 0, 7);
          g.fillStyle = '#18181b';
          g.fill();
          block(L2, x, y, size, dim ? '#9a9aa2' : INK, null);
          continue;
        }
        const bx = boxOf(0, id),
          bw = (X0(bx[2]) - X0(bx[0])) * 0.86,
          x = X0(p[0]),
          y = Y0(p[1]),
          fill = dim || !has ? '#ffffff' : c,
          ink = dim ? '#9a9aa2' : has && d3.lab(c).l < 62 ? '#ffffff' : has ? INK : '#63636b';
        for (const L2 of [[nm, ...fig], [...split(nm), ...fig]]) {
          const b = room(L2, x, y, size);
          if (b[2] - b[0] > bw && !top.includes(id) && has) continue;
          if (!free(b)) continue;
          taken.push(b);
          shade.box.set(id, b);
          block(L2, x, y, size, ink, fill);
          break;
        }
      }
      return;
    }
    // districts: the lowest and highest are flagged on the whole-country view; zoomed in, every district that has room shows its figure
    const nmD = id => shade.name?.(id) || X.districts[id - 1]?.[0] || '';
    if (kmPx < 1.6) {
      const size = kmPx < 0.7 ? 12.5 : 11;
      for (const [id, v] of shade.raw) {
        const d = X.districts[id - 1];
        if (!d || !d[2] || !d[0]) continue;
        const x = X0(d[2]),
          y = Y0(d[3]);
        if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        const bx = boxOf(1, id);
        if (!bx) continue;
        const bw = (X0(bx[2]) - X0(bx[0])) * 0.9,
          bh = (Y0(bx[1]) - Y0(bx[3])) * 0.9,
          c = colour.get(id),
          dim = shade.only && c !== shade.only;
        for (const L2 of [[d[0], shade.f(v)], [...split(d[0]), shade.f(v)], ['', shade.f(v)].slice(1)]) {
          const b = room(L2, x, y, size);
          if (b[2] - b[0] > bw || b[3] - b[1] > bh || !free(b)) continue;
          taken.push(b);
          block(L2, x, y, size, dim ? '#9a9aa2' : d3.lab(c).l < 62 ? '#ffffff' : INK, dim ? null : c);
          break;
        }
      }
      return;
    }
    for (const id of top) {
      const d = X.districts[id - 1];
      if (!d?.[2]) continue;
      const x = X0(d[2]),
        y = Y0(d[3]);
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const s1 = nmD(id),
        s2 = shade.f(shade.raw.get(id)),
        size = 12;
      g.font = f(650, size, SANS);
      const w1 = g.measureText(s1 + ' ').width;
      g.font = f(450, size, SANS);
      const w = w1 + g.measureText(s2).width + 16 * sc,
        h = 24 * sc,
        spots = [[0, -30], [0, 30], [w / 2 + 16, 0], [-w / 2 - 16, 0], [w / 2 + 10, -26], [-w / 2 - 10, -26], [w / 2 + 10, 26], [-w / 2 - 10, 26]];
      for (const [dx, dy] of spots) {
        const b = [x + dx * sc - w / 2, y + dy * sc - h / 2, x + dx * sc + w / 2, y + dy * sc + h / 2];
        if (!free(b)) continue;
        taken.push(b);
        shade.box.set(id, b);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(Math.max(b[0], Math.min(b[2], x)), Math.max(b[1], Math.min(b[3], y)));
        g.strokeStyle = INK;
        g.lineWidth = 1.2 * sc;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.fillRect(b[0], b[1], w, h);
        g.strokeRect(b[0], b[1], w, h);
        g.beginPath();
        g.arc(x, y, 3.6 * sc, 0, 7);
        g.fill();
        g.stroke();
        g.fillStyle = INK;
        g.textAlign = 'left';
        g.font = f(650, size, SANS);
        g.fillText(s1, b[0] + 8 * sc, b[1] + h / 2 + 0.5);
        g.font = f(450, size, SANS);
        g.fillText(s2, b[0] + 8 * sc + w1, b[1] + h / 2 + 0.5);
        g.textAlign = 'center';
        break;
      }
    }
  }
  // a river's name written along its course, on the longest straight-ish stretch that is on screen
  function riverNames(g, T, W, H, taken, sc) {
    const kmPx = 111 / T.k,
      seen = new Set();
    if (kmPx > 3) return; // names need room: they start once a region fills the screen
    for (const r of rivers) {
      if (!r.n || seen.has(r.n) || r.r > (kmPx > 4 ? 2 : kmPx > 1.5 ? 4 : 7)) continue;
      const s = r.p
        .map(([lo, la]) => [T.x + T.k * wx(lo), T.y + T.k * wz(la)])
        .filter(([x, y]) => x > 10 && y > 10 && x < W - 10 && y < H - 10);
      if (s.length < 4) continue;
      const txt = r.n.replace(/ (River|Delta)$/, '');
      g.font = `italic 500 ${Math.round(13 * sc)}px "EB Garamond",Georgia,serif`;
      const tw = g.measureText(txt).width * 1.12;
      const cum = [0];
      for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
      if (cum.at(-1) < tw * 1.5) continue;
      let pts = s;
      if (s.at(-1)[0] < s[0][0]) {
        pts = [...s].reverse();
        cum.length = 0;
        cum.push(0);
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      const start = (cum.at(-1) - tw) / 2,
        at = d => {
          let i = 1;
          while (i < cum.length - 1 && cum[i] < d) i++;
          const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
          return [
            pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
            pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f,
            Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]),
          ];
        };
      const [mx, my] = at(start + tw / 2),
        b = [mx - tw / 2, my - 12, mx + tw / 2, my + 12];
      if (taken.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) continue;
      taken.push(b);
      seen.add(r.n);
      let d = start;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      for (const ch of txt) {
        const w = g.measureText(ch).width * 1.12,
          [x, y, a] = at(d + w / 2);
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(255,255,255,.9)';
        g.strokeText(ch, -w / 2, -5);
        g.fillStyle = '#2f6a96';
        g.fillText(ch, -w / 2, -5);
        g.restore();
        d += w;
      }
    }
  }

  // ---- screen drawing
  function zoomTo(lo, la, k, time = 0) {
    const [mx, my] = freeMid(),
      T = d3.zoomIdentity.translate(mx - k * wx(lo), my - k * wz(la)).scale(k);
    (time ? d3.select(cv).transition().duration(time) : d3.select(cv)).call(zoom.transform, T);
  }
  // fit a box into the part of the map that is not covered: below the top bar, and beside (or above) the card when it is open
  let lastFit = null;
  function freeArea() {
    const W = cv.width / dpr,
      H = cv.height / dpr,
      s = cv.getBoundingClientRect();
    const bar = root.querySelector('.ibar'),
      top0 = bar ? bar.getBoundingClientRect().bottom - s.top + 6 : 0;
    let left = 0,
      top = top0,
      right = 0,
      bottom = 0;
    for (const el of [$('lp'), $('rp')]) {
      if (!el || el.hidden || !el.offsetWidth) continue;
      const r = el.getBoundingClientRect();
      if (r.width < W * 0.6) {
        if (r.left - s.left < W / 2) left = Math.max(left, r.right - s.left + 8);
        else right = Math.max(right, s.right - r.left + 8);
      } else bottom = Math.max(bottom, s.bottom - r.top);
    }
    const sheet = bottom;
    const dc = $('shadeCard');
    if (dc?.offsetWidth) {
      const r = dc.getBoundingClientRect(),
        fold = dc.classList.contains('folded');
      // beside the full card; above a folded key only where the space is too narrow to stand next to it
      if (r.width < W * 0.6 && !fold) left = Math.max(left, r.right - s.left + 8);
      else if (r.bottom - s.top <= H * 0.6) top = Math.max(top, r.bottom - s.top);
      else if (r.width >= W * 0.6 || W - left - right < 1260) bottom = Math.max(bottom, s.bottom - r.top + 4);
    }
    // on a phone with a sheet open, the zoom buttons stand beside the map: keep places clear of them
    const mc = root.querySelector('.mapctl');
    if (sheet && mc?.offsetWidth) right = Math.max(right, s.right - mc.getBoundingClientRect().left);
    const tabs = $('tabBar');
    if (tabs?.offsetHeight) bottom = Math.max(bottom, s.bottom - tabs.getBoundingClientRect().top);
    return { left, top, w: W - left - right, h: H - top - bottom };
  }
  const freeMid = () => {
    const f = freeArea();
    return [f.left + f.w / 2, f.top + f.h / 2];
  };
  function fitBounds(lo0, la0, lo1, la1, pad = 0.18, time = 700, align = 'middle') {
    const x0 = wx(lo0),
      x1 = wx(lo1),
      z0 = wz(la1),
      z1 = wz(la0),
      { left, top, w, h } = freeArea(),
      k = Math.min(w / ((x1 - x0) * (1 + pad * 2) || 1), h / ((z1 - z0) * (1 + pad * 2) || 1), 4000);
    const T = d3.zoomIdentity
      .translate(
        left + w / 2 - (k * (x0 + x1)) / 2,
        align === 'top' ? top + 12 - k * z0 + k * (z1 - z0) * pad : top + h / 2 - (k * (z0 + z1)) / 2,
      )
      .scale(k);
    lastFit = T;
    if (time) d3.select(cv).transition().duration(time).call(zoom.transform, T);
    else d3.select(cv).call(zoom.transform, T);
  }
  function size() {
    const r = stageEl.getBoundingClientRect();
    dpr = Math.min(3, devicePixelRatio || 1);
    cv.width = r.width * dpr;
    cv.height = r.height * dpr;
    cv.style.width = r.width + 'px';
    cv.style.height = r.height + 'px';
  }
  let queued = false;
  const draw = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(paint);
    }
  };
  let settle = 0,
    held = false; // while the style previews borrow the terrain, the live map keeps its last picture
  const hold = on => {
    held = on;
    if (!on) draw();
  };
  function paint() {
    queued = false;
    if (!open) return;
    if (held) return;
    const fast = now() - lastZoom < 140;
    render(ctx, t, cv.width / dpr, cv.height / dpr, { s: dpr, fast });
    scale();
    locator();
    // while the map moves it draws lighter; once it stops, one full drawing
    clearTimeout(settle);
    if (fast) settle = setTimeout(draw, 160);
    app.onPaint?.(t);
  }
  // a small India in the corner showing where you are, once zoomed in
  const loc = (() => {
    const c = document.createElement('canvas');
    c.className = 'locator';
    c.width = 200;
    c.height = 216;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Where you are in India. Click for all of India.');
    c.hidden = true;
    c.title = 'Show all of India';
    c.addEventListener('click', () => home());
    (root || stageEl).appendChild(c);
    return c;
  })();
  function locator() {
    const on = homeK && t.k > homeK * 2.4 && innerWidth >= 700 && !spot;
    loc.hidden = !on;
    if (!on) return;
    const g = loc.getContext('2d'),
      Wl = 100,
      Hl = 108,
      b = [68, 6.5, 97.5, 37.2],
      k = Math.min((Wl - 8) / ((b[2] - b[0]) * geo.KX), (Hl - 8) / (b[3] - b[1])),
      T = { k, x: Wl / 2 - k * wx((b[0] + b[2]) / 2), y: Hl / 2 - k * wz((b[1] + b[3]) / 2) };
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, Wl, Hl);
    g.fillStyle = 'rgba(255,255,255,.94)';
    g.fillRect(0, 0, Wl, Hl);
    g.setTransform(2 * T.k, 0, 0, 2 * T.k, 2 * T.x, 2 * T.y);
    g.fillStyle = '#dfe2e7';
    g.fill(P.border, 'evenodd');
    g.lineWidth = 0.7 / T.k;
    g.strokeStyle = '#6f6f78';
    g.stroke(P.border);
    const W = cv.width / dpr,
      H = cv.height / dpr,
      [lo0, la1] = toLL(0, 0),
      [lo1, la0] = toLL(W, H),
      x0 = wx(lo0),
      x1 = wx(lo1),
      y0 = wz(la1),
      y1 = wz(la0),
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      mw = Math.max(x1 - x0, 3 / T.k),
      mh = Math.max(y1 - y0, 3 / T.k);
    g.fillStyle = 'rgba(240,72,62,.18)';
    g.fillRect(cx - mw / 2, cy - mh / 2, mw, mh);
    g.lineWidth = 1.6 / T.k;
    g.strokeStyle = '#f0483e';
    g.strokeRect(cx - mw / 2, cy - mh / 2, mw, mh);
  }

  // ---- facts about one shape, from the vectors: geodesic area, border length, and the borders it shares
  const geoLen = c => d3.geoLength({ type: 'LineString', coordinates: c }) * RE;
  // an outer border runs along the sea or along another country: step out to either side and look for open sea
  function seaShare(a) {
    let sea = 0,
      n = 0;
    const st = Math.max(1, a.length >> 4);
    for (let j = 0; j < a.length - 1; j += st) {
      const [x1, y1] = a[j],
        [x2, y2] = a[j + 1],
        dx = x2 - x1,
        dy = y2 - y1,
        l = Math.hypot(dx, dy) || 1,
        nx = -dy / l,
        ny = dx / l;
      let s = false;
      for (const f of [0.12, 0.22])
        for (const sg of [1, -1]) {
          const i = geo.cellAt(x1 + nx * f * sg, y1 + ny * f * sg);
          if (i < 0 || geo.isO(i)) s = true;
        }
      sea += s;
      n++;
    }
    return n ? sea / n : 1;
  }
  function facts(lay, id) {
    const T = lay ? dt : topo,
      name = lay ? 'districts' : 'states',
      f = feat[lay].get(id);
    if (!f) return null;
    let area = d3.geoArea(f) * RE * RE;
    if (area > 2 * Math.PI * RE * RE) area = 4 * Math.PI * RE * RE - area;
    const U = T.users(name),
      g = T.objects[name].geometries.find(x => x.properties.id === id),
      share = new Map();
    let coast = 0,
      outside = 0,
      total = 0;
    const walk = a => {
      if (typeof a === 'number') {
        const k = a < 0 ? ~a : a,
          gs = U.get(k) || [],
          len = geoLen(T.A[k]);
        total += len;
        const o = gs.find(x => x !== g);
        if (o) share.set(o.properties.n, (share.get(o.properties.n) || 0) + len);
        else {
          const s = seaShare(T.A[k]);
          coast += len * s;
          outside += len * (1 - s);
        }
      } else a.forEach(walk);
    };
    walk(g.arcs);
    if (outside < 0.05 * (coast + outside)) {
      coast += outside;
      outside = 0;
    } else if (coast < 0.05 * (coast + outside)) {
      outside += coast;
      coast = 0;
    }
    return { f, area, total, coast, outside, share: [...share].sort((a, b) => b[1] - a[1]), st: lay ? f.properties.st : id };
  }
  const rp = $('rp');
  function showInfo() {
    if (!sel) {
      rp.hidden = true;
      app.layoutChanged?.();
      return;
    }
    const F = sel.id ? facts(sel.lay, sel.id) : null;
    rp.hidden = false;
    info.innerHTML = app.vfacts?.placeCard ? app.vfacts.placeCard(sel, F) : '';
    app.vfacts?.bindPlace?.(sel, F);
    if (F) {
      const nm = F.f.properties.n;
      app.share?.set(sel.lay ? null : { state: sel.id });
      announce(
        `${nm}. ${fmt(Math.round(F.area / 100) * 100)} square kilometres. ${F.share.length} neighbours${F.share.length ? ': ' + F.share.map(x => x[0]).join(', ') : ''}.`,
      );
    }
    app.layoutChanged?.();
  }
  $('rpX')?.addEventListener('click', () => {
    sel = null;
    showInfo();
    draw();
  });

  // ---- measuring: two clicks, distance along the Earth's surface
  function measureText(g, T) {
    const a = measure.a,
      b = measure.b || measure.cur;
    if (!b) return;
    const km = d3.geoDistance(a, b) * RE;
    tag(g, T, b[0], b[1], `${km < 10 ? km.toFixed(1) : fmt(Math.round(km))} km`);
  }

  // ---- interaction
  const zoom = d3
    .zoom()
    .scaleExtent([1, 8000])
    .clickDistance(5)
    .on('zoom', e => {
      t = e.transform;
      if (e.sourceEvent) lastZoom = now();
      draw();
    });
  d3.select(cv).call(zoom).on('dblclick.zoom', null);
  // ---- drawing an area by hand (Compare): the map stops panning while you draw
  let lasso = null,
    noClick = false;
  zoom.filter(e => !lasso && (!e.ctrlKey || e.type === 'wheel') && !e.button);
  const llOf = e => {
    const r = cv.getBoundingClientRect();
    return { ll: toLL(e.clientX - r.left, e.clientY - r.top), x: e.clientX, y: e.clientY };
  };
  function startLasso(done) {
    lasso = { pts: [], done, down: false };
    cv.style.cursor = 'crosshair';
    hint('Draw around an area: hold and drag, then let go. Esc cancels.');
  }
  function endLasso(pts) {
    const cb = lasso?.done;
    lasso = null;
    cv.style.cursor = '';
    hint('');
    draw();
    cb?.(pts);
  }
  cv.addEventListener(
    'pointerdown',
    e => {
      if (!lasso) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cv.setPointerCapture(e.pointerId);
      const q = llOf(e);
      lasso.down = true;
      lasso.pts = [q.ll];
      lasso.last = q;
    },
    true,
  );
  cv.addEventListener(
    'pointermove',
    e => {
      if (!lasso?.down) return;
      e.stopImmediatePropagation();
      const q = llOf(e);
      if (Math.hypot(q.x - lasso.last.x, q.y - lasso.last.y) < 4) return;
      lasso.pts.push(q.ll);
      lasso.last = q;
      draw();
    },
    true,
  );
  cv.addEventListener(
    'pointerup',
    e => {
      if (!lasso?.down) return;
      e.stopImmediatePropagation();
      noClick = true;
      setTimeout(() => (noClick = false), 400);
      let pts = lasso.pts;
      // keep the outline light: at most 48 points, evenly spaced along the drawing
      if (pts.length > 48) pts = d3.range(48).map(i => pts[Math.round((i * (pts.length - 1)) / 47)]);
      endLasso(pts.length >= 3 ? pts.map(([lo, la]) => [+lo.toFixed(2), +la.toFixed(2)]) : null);
    },
    true,
  );
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && lasso) endLasso(null);
  });
  const pick = e => {
    const r = cv.getBoundingClientRect(),
      [lo, la] = toLL(e.clientX - r.left, e.clientY - r.top),
      lay = (L.districts || (shade && (shade.lay ?? 1) === 1) || autoD(t)) && sr.ready(1) ? 1 : 0,
      id = sr.ready(0) ? sr.idAt(lay, lo, la) : 0;
    return { lo, la, lay, id };
  };
  cv.addEventListener('pointermove', e => {
    const p = pick(e);
    if (measure?.a && !measure.b) {
      measure.cur = [p.lo, p.la];
      draw();
    }
    const h = p.id ? { lay: p.lay, id: p.id } : null;
    if (h?.id !== hover?.id || h?.lay !== hover?.lay) {
      hover = h;
      draw();
    }
    const tip = $('inspTip');
    if (!h) {
      const nn = nb && app.around?.at(p);
      cv.style.cursor = nn ? 'pointer' : measure ? 'crosshair' : '';
      tip.hidden = !nn;
      if (!nn) return;
      tip.textContent = nn;
      const r = cv.getBoundingClientRect();
      tip.style.transform = `translate(${e.clientX - r.left + 14}px,${e.clientY - r.top + 12}px)`;
      return;
    }
    const nm = feat[h.lay].get(h.id)?.properties.n;
    const e2 = Math.max(0, Math.round(HR.sample(p.lo, p.la))),
      sv = shade && h.lay === (shade.lay ?? 1) ? shade.raw.get(h.id) : NaN;
    tip.textContent = nm ? (Number.isFinite(sv) ? `${nm} · ${shade.f(sv)}` : `${nm} · ${fmt(e2)} m`) : '';
    tip.hidden = !nm;
    if (shade) app.onShadeValue?.(sv);
    const r = cv.getBoundingClientRect();
    tip.style.transform = `translate(${e.clientX - r.left + 14}px,${e.clientY - r.top + 12}px)`;
  });
  cv.addEventListener('pointermove', e => app.onHere?.(pick(e), e));
  cv.addEventListener('click', e => app.onHere?.(pick(e), e, true));
  cv.addEventListener('pointerleave', () => {
    if (shade) app.onShadeValue?.(NaN);
    hover = null;
    $('inspTip').hidden = true;
    draw();
  });
  cv.addEventListener('click', e => {
    if (noClick) {
      noClick = false;
      return;
    }
    const p = pick(e);
    if (app.regions?.mapClick?.(p) || app.vfacts?.mapClick?.(p)) return;
    if (measure) {
      if (!measure.a || measure.b) Object.assign(measure, { a: [p.lo, p.la], b: null, cur: null });
      else {
        measure.b = [p.lo, p.la];
        app.vfacts?.onMeasure?.(measure);
      }
      draw();
      return;
    }
    if (app.around?.click(p)) return;
    sel = { lay: p.id ? p.lay : 0, id: p.id || 0, pt: [p.lo, p.la] };
    marks = null;
    showInfo();
    draw();
  });
  cv.addEventListener('dblclick', e => {
    const p = pick(e),
      f = p.id && feat[p.lay].get(p.id);
    if (f) zoomFeat(f);
  });
  function zoomFeat(f) {
    const [[a, b], [c, d]] = d3.geoBounds(f);
    fitBounds(a, b, c, d, 0.12);
  }
  async function setLayer(k, on) {
    L[k] = on;
    if (k === 'districts' && on) {
      const b = document.querySelector('#layersPanel [data-show=districts]');
      b?.setAttribute('aria-busy', 'true');
      await Promise.all([districts(), sr.load(1)]);
      b?.removeAttribute('aria-busy');
    }
    if ((k === 'relief' || k === 'contours') && on) ensureRelief();
    if (k === 'districts' && sel) {
      sel = null;
      showInfo();
    }
    sync();
    draw();
    app.vfacts?.onLayer?.(k, on);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (b && (b.closest('.about'))) setLayer(b.dataset.v, !L[b.dataset.v]);
  });
  const setMeasure = on => {
    measure = on ? {} : null;
    $('iMeasure')?.setAttribute('aria-pressed', !!measure);
    cv.style.cursor = measure ? 'crosshair' : '';
    draw();
  };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.target.closest?.('input,select')) return;
    if (sel) {
      sel = null;
      showInfo();
      draw();
    } else if (app.vfacts?.isOpen?.()) app.setMode?.('explore');
    else if (measure) setMeasure(false);
    else home();
  });
  cv.tabIndex = 0;
  const zb = f => d3.select(cv).transition().duration(250).call(zoom.scaleBy, f, freeMid());
  $('zIn')?.addEventListener('click', () => zb(1.6));
  $('zOut')?.addEventListener('click', () => zb(1 / 1.6));
  $('zHome')?.addEventListener('click', () => home());
  function scale() {
    const el = $('scaleBar');
    if (!el) return;
    const kmPx = 111.32 / t.k,
      nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(v => v / kmPx >= 70) || 1000;
    el.firstChild.style.width = Math.round(nice / kmPx) + 'px';
    el.lastChild.textContent = `${fmt(nice)} km`;
  }
  const announce = s => {
    const l = $('mapLive');
    if (l) l.textContent = s;
  };
  const cents = () => cents.c || (cents.c = [...feat[0]].map(([id, f]) => ({ id, c: d3.geoCentroid(f) })));
  function step(dx, dy) {
    const cur = sel && !sel.lay ? cents().find(x => x.id === sel.id).c : toLL(cv.width / dpr / 2, cv.height / dpr / 2);
    let best = null;
    for (const x of cents()) {
      if (sel && x.id === sel.id) continue;
      const ex = (x.c[0] - cur[0]) * geo.KX,
        ny = x.c[1] - cur[1],
        along = ex * dx + ny * dy,
        side = Math.abs(ex * dy - ny * dx);
      if (along <= 0.05) continue;
      const sc = along + side * 2;
      if (!best || sc < best.sc) best = { id: x.id, sc };
    }
    if (!best) return;
    sel = { lay: 0, id: best.id };
    marks = null;
    showInfo();
    draw();
    const c = cents().find(x => x.id === best.id).c;
    zoomTo(c[0], c[1], Math.max(t.k, 30));
  }
  cv.addEventListener('keydown', e => {
    const k = e.key,
      m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
    if (m && e.shiftKey) {
      e.preventDefault();
      const W = cv.width / dpr,
        H = cv.height / dpr;
      d3.select(cv).transition().duration(200).call(zoom.translateBy, (-m[0] * W * 0.2) / t.k, (m[1] * H * 0.2) / t.k);
      return;
    }
    if (m) {
      e.preventDefault();
      step(...m);
    } else if (k === '+' || k === '=') zb(1.5);
    else if (k === '-') zb(1 / 1.5);
    else if (k === 'Enter' && sel) zoomFeat(feat[sel.lay].get(sel.id));
    else if (k === '0') home();
    else return;
    e.preventDefault();
  });
  cv.addEventListener('focus', () => {
    if (!sel)
      announce(
        'Map of India. Use the arrow keys to move from state to state, Shift and the arrow keys to move the map, plus and minus to zoom, Enter to zoom to a state, 0 for all of India.',
      );
  });
  new ResizeObserver(() => {
    if (open) {
      size();
      draw();
    }
  }).observe(stageEl);
  const sync = () => {
    for (const b of document.querySelectorAll('.about button[data-v]'))
      b.setAttribute('aria-pressed', !!L[b.dataset.v]);
  };
  function ensureRelief() {
    if (relief) return;
    hint('Drawing contours and relief…');
    setTimeout(() => {
      buildRelief();
      hint();
      draw();
    }, 30);
  }
  const hint = s => {
    const h = $('hint');
    if (h) {
      h.textContent = s || '';
      h.hidden = !s;
    }
  };

  // ---- SVG of any view: true vectors for every line; the soft relief goes in as one embedded image
  // saving goes through the viewer's download permission inside Claude, and a plain download link elsewhere
  let dlP = null;
  async function save(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    dlP ??= window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
    const dl = await Promise.race([dlP, new Promise(r => setTimeout(() => r(null), 1500))]);
    if (dl) {
      try {
        await dl.save({ filename: name, data: blob });
        return;
      } catch (e) {
        if (e?.code === 'declined' || e?.code === 'rate_limited') return;
        if (e?.code === 'rejected_extension' && /\.geojson$/.test(name)) {
          try {
            await dl.save({ filename: name.replace(/\.geojson$/, '.json'), data: blob });
            return;
          } catch (e2) {}
        }
      }
    }
    plainSave(blob, name);
  }
  function plainSave(data, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function svgOf(T, W, H, extra = '', so = {}) {
    const proj = d3
        .geoIdentity()
        .scale(T.k)
        .translate([T.x, T.y])
        .clipExtent([
          [-4, -4],
          [W + 4, H + 4],
        ]),
      path = d3.geoPath(proj).digits(1);
    const pl = rings => rings.map(r => r.map(([lo, la]) => [wx(lo), wz(la)])),
      closed = rings => rings.map(r => (r[0] === r.at(-1) ? r : [...r, r[0]]));
    const ml = rings => path({ type: 'MultiLineString', coordinates: pl(rings) }) || '',
      mp = rings => ml(closed(rings)),
      pg = rings => path({ type: 'Polygon', coordinates: pl(closed(rings)) }) || '';
    const o = [
      `<rect width="${W}" height="${H}" fill="${shade ? QUIET.sea : SEA}"/>`,
      '<defs><clipPath id="land"><path d="' + pg(Gm.border) + '" clip-rule="evenodd"/></clipPath></defs>',
    ];
    if (L.relief && relief)
      for (const m of Gm.isobaths)
        o.push(`<path d="${ml(m.rings)}" fill="none" stroke="${WATER}" stroke-opacity="${m.v === 200 ? 0.55 : 0.32}" stroke-width=".6"/>`);
    o.push(`<path d="${pg(Gm.land)}" fill="${shade ? QUIET.neighbour : NEIGH}" fill-rule="evenodd"/><path d="${pg(Gm.border)}" fill="${LAND}" fill-rule="evenodd"/>`);
    if (L.relief && relief && TS.style === 'soft') {
      const b = relief.box,
        x = T.x + T.k * wx(b.lo0),
        y = T.y + T.k * wz(b.la1);
      o.push(
        `<image href="${relief.img.toDataURL('image/jpeg', 0.86)}" x="${x}" y="${y}" width="${T.k * b.w * geo.KX}" height="${T.k * b.h}" preserveAspectRatio="none" clip-path="url(#land)" ${so.pdf ? 'opacity=".42"' : 'style="mix-blend-mode:multiply"'}/>`,
      );
    }
    if (L.relief && relief && TS.style !== 'soft') {
      const t = ter(),
        st = TS.style;
      if (st === 'paper') {
        const [lx, ly] = t.lightOf(TS.az);
        if (!so.pdf)
          o.push(
            `<defs><filter id="pshadow" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="${(-lx * 5).toFixed(1)}" dy="${(-ly * 5).toFixed(1)}" stdDeviation="3.5" flood-color="#46301a" flood-opacity=".38"/></filter></defs>`,
          );
        t.bands().forEach((b, i) =>
          o.push(
            `<path d="${pg(b.polys.flat())}" fill="${t.PAPER[i]}" fill-rule="evenodd" clip-path="url(#land)"${i && !so.pdf ? ' filter="url(#pshadow)"' : ''}/>`,
          ),
        );
      } else {
        const R2 = t.raster(st, TS.az),
          b = R2.box,
          x = T.x + T.k * wx(b.lo0),
          y = T.y + T.k * wz(b.la1);
        o.push(
          `<image href="${R2.img.toDataURL('image/jpeg', 0.88)}" x="${x}" y="${y}" width="${T.k * b.w * geo.KX}" height="${T.k * b.h}" preserveAspectRatio="none" clip-path="url(#land)"/>`,
        );
      }
    }
    if (L.contours && relief && !shade && TS.style !== 'paper')
      for (const m of Gm.contours) {
        const index = m.v % 1000 === 0;
        o.push(
          `<path d="${ml(m.rings)}" fill="none" clip-path="url(#land)" stroke="${index ? '#7a5634' : '#96704a'}" stroke-opacity="${index ? 0.62 : 0.42}" stroke-width="${index ? 1 : 0.55}"/>`,
        );
      }
    // districts shaded by one measure, built-up areas and lakes
    const IVs = infraView(T, W, H),
      rgbaOf = c => c;
    if (shade && !marks?.choro && feat[shade.lay ?? 1].size) {
      for (const [id, c] of shade.vals) {
        const f = feat[shade.lay ?? 1].get(id);
        if (f) o.push(`<path d="${pg(polys(f.geometry))}" fill="${c}" fill-rule="evenodd"/>`);
      }
      if ((shade.lay ?? 1) === 1 && Gm.districts) o.push(`<path d="${ml(Gm.districts)}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".45"/>`);
    }
    if (INF && L.urban && IVs.kmPx < 2.7 && !shade && !marks?.choro) {
      const d = INF.urban.filter(u => !(IVs.kmPx > 2 && u.km2 < 60) && IVs.vis(u.bb)).map(u => pg(u.rings)).join('');
      if (d) o.push(`<path d="${d}" fill="rgb(130,136,148)" fill-opacity=".28" fill-rule="evenodd"/>`);
    }
    if (INF && L.lakes && !shade) {
      const d = INF.lakes.filter(k => !(IVs.kmPx > 3 && k.sr > 6) && IVs.vis(k.bb)).map(k => pg(k.rings)).join('');
      if (d) o.push(`<path d="${d}" fill="#bfe0ef" stroke="${WATER}" stroke-width=".6" fill-rule="evenodd"/>`);
    }
    if (L.rivers && !shade)
      [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(r =>
        o.push(
          `<path d="${ml(rivers.filter(x => x.r === r).map(x => x.p))}" fill="none" stroke="${WATER}" stroke-width="${Math.max(0.45, 2.4 - r * 0.24)}" stroke-linecap="round" stroke-linejoin="round"/>`,
        ),
      );
    // railways and main roads, as on screen at this zoom
    if (INF && L.rail && !shade && IVs.kmPx < 2.4) {
      const d = ml(INF.rail.filter(r => !(IVs.kmPx > 1.5 && r.sr > 7) && IVs.vis(r.bb)).map(r => r.pts));
      if (d) o.push(`<path d="${d}" fill="none" stroke="#5a4c3e" stroke-width="1.9"/><path d="${d}" fill="none" stroke="#ffffff" stroke-width=".9" stroke-dasharray="3.5 3.5"/>`);
    }
    if (INF && L.roads && !shade && IVs.kmPx < 2.7) {
      const lim = IVs.kmPx > 2 ? 5 : IVs.kmPx > 1 ? 8 : 10,
        rs = INF.roads.filter(r => (r.ex || r.sr <= lim) && IVs.vis(r.bb)),
        minor = ml(rs.filter(r => !r.ex && r.sr > 5).map(r => r.pts)),
        major = ml(rs.filter(r => !r.ex && r.sr <= 5).map(r => r.pts)),
        ex = ml(rs.filter(r => r.ex).map(r => r.pts));
      for (const [d, w, c] of [
        [minor, 0.95, '#c9cdd5'],
        [major, 1.4, '#c9cdd5'],
        [ex, 1.9, '#f2ab3c'],
      ])
        if (d) o.push(`<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    if (L.compare) o.push(`<path d="${mp(Gm.land)}" fill="none" stroke="#2f78a8" stroke-width="1.1" stroke-dasharray="5 4"/>`);
    if (L.districts && Gm.districts)
      o.push(`<path d="${ml(Gm.districts)}" fill="none" stroke="#78644e" stroke-opacity=".75" stroke-width=".55"/>`);
    if (L.states)
      o.push(
        `<path d="${ml(Gm.states)}" fill="none" stroke="${LAND}" stroke-opacity=".85" stroke-width="2.6" stroke-linejoin="round"/><path d="${ml(Gm.states)}" fill="none" stroke="#55555e" stroke-width="1.1" stroke-dasharray="6 2.5 1.2 2.5" stroke-linejoin="round"/>`,
      );
    o.push(`<path d="${mp(Gm.border)}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
    if (so.focus) {
      const fg = feat[0].get(so.focus);
      if (fg) o.push(`<path d="${mp(polys(fg.geometry))}" fill="none" stroke="#f0483e" stroke-width="2.4" stroke-linejoin="round"/>`);
    }
    if (L.defacto) o.push(`<path d="${ml(Gm.defacto)}" fill="none" stroke="#9a2e18" stroke-width="1.6" stroke-dasharray="7 5"/>`);
    {
      const x0 = T.x + T.k * wx(BOX[0]),
        x1 = T.x + T.k * wx(BOX[1]),
        y0 = T.y + T.k * wz(BOX[3]),
        y1 = T.y + T.k * wz(BOX[2]),
        f = v => v.toFixed(1);
      o.push(
        `<path d="M-9 -9H${W + 9}V${H + 9}H-9ZM${f(x0)} ${f(y0)}V${f(y1)}H${f(x1)}V${f(y0)}Z" fill="${PAPER}" fill-rule="evenodd"/><rect x="${f(x0)}" y="${f(y0)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}" fill="none" stroke="${INK}" stroke-width="1.2"/>`,
      );
    }
    // labels as live text: states, seas, regions, towns
    const taken = [],
      tx = (s, lo, la, style) => {
        const x = T.x + T.k * wx(lo),
          y = T.y + T.k * wz(la),
          fs = +(style.match(/font-size="([\d.]+)"/) || [0, 12])[1],
          ls = +(style.match(/letter-spacing="([\d.]+)"/) || [0, 0])[1],
          w = s.length * (fs * 0.58 + ls) + 6,
          b = [x - w / 2, y - fs * 0.7, x + w / 2, y + fs * 0.7];
        if (
          b[0] < 4 ||
          b[1] < 4 ||
          b[2] > W - 4 ||
          b[3] > H - 4 ||
          taken.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])
        )
          return '';
        taken.push(b);
        return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" ${style}>${esc(s)}</text>`;
      };
    const serif = 'font-family="EB Garamond,Georgia,serif"',
      halo = so.pdf ? '' : 'paint-order="stroke" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"';
    for (const [n, lo, la, , k] of cfg.labels)
      if (k === 2 && !shade) o.push(tx(n, lo, la, `${serif} font-style="italic" font-size="${extra ? 26 : 19}" letter-spacing="3" fill="#2b6088"`));
    X.statePts.forEach(
      (p, k) =>
        p &&
        o.push(
          tx(
            shade && (shade.lay ?? 1) === 0 && shade.raw.has(k + 1) ? `${D.names[k]} ${shade.f(shade.raw.get(k + 1))}` : D.names[k],
            p[0],
            p[1],
            `font-family="Inter,Arial,sans-serif" font-weight="600" font-size="${extra ? 15 : 11}" fill="#27272a" ${halo}`,
          ),
        ),
    );
    // airports and sea ports, as on screen at this zoom
    const P2 = (lo, la) => [T.x + T.k * wx(lo), T.y + T.k * wz(la)];
    if (INF && L.airports)
      for (const a of INF.airports) {
        if ((IVs.kmPx > 1.2 && !/major/.test(a.type)) || IVs.kmPx > 2.5 || !IVs.vis([a.lo, a.la, a.lo, a.la])) continue;
        const [x, y] = P2(a.lo, a.la);
        o.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#18181b" stroke="#fff" stroke-width="1.4"/>${a.iata ? `<text x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Inter,Arial,sans-serif" font-size="10.5" font-weight="600" fill="#18181b" ${halo}>${esc(a.iata)}</text>` : ''}`);
      }
    if (INF?.ports && L.ports && IVs.kmPx < 3)
      for (const q of INF.ports) {
        if ((!q.big && IVs.kmPx > 2) || !IVs.vis([q.lo, q.la, q.lo, q.la])) continue;
        const [x, y] = P2(q.lo, q.la);
        o.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="#1d4e89" stroke="#fff" stroke-width="1.4"/><text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" font-size="8" fill="#fff">⚓</text>${q.big || IVs.kmPx < 1.5 ? `<text x="${(x + 10).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="600" fill="#1d4e89" ${halo}>${esc(q.n)}</text>` : ''}`);
      }
    for (const tw of X.towns.filter(x => x[4] || x[3] > 2e6)) {
      const lab = tx(tw[0], tw[1], tw[2] + 14 / T.k, `${serif} font-size="${extra ? 13 : 12}" fill="${INK}" ${halo}`);
      if (!lab) continue;
      o.push(
        lab,
        `<circle cx="${(T.x + T.k * wx(tw[1])).toFixed(1)}" cy="${(T.y + T.k * wz(tw[2])).toFixed(1)}" r="${tw[4] ? 3 : 2.2}" fill="${INK}"/>`,
      );
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o.join('')}${extra}</svg>`;
  }
  const saveView = () => {
    const W = cv.width / dpr,
      H = cv.height / dpr;
    save(svgOf(t, W, H) + '', 'india-view.svg', 'image/svg+xml');
  };

  // ---- start: fit all of India in the free part of the screen, then draw relief and contours
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let homeT = null; // the last whole-country view, to know whether the map has been moved since
  let homing = 0; // on its way there counts as being there
  function home(time = 700) {
    homing = performance.now() + time;
    fitBounds(68, 6.5, 97.5, 37.2, 0.04, time, 'middle');
    homeT = lastFit;
  }
  const atHome = () => homeT && (performance.now() < homing || (!cv.__transition && Math.abs(t.k - homeT.k) < homeT.k * 0.02 && Math.hypot(t.x - homeT.x, t.y - homeT.y) < 6));
  async function show() {
    if (open) return;
    size();
    open = true;
    sync();
    root.hidden = false;
    home(0);
    if (!reduced) intro = now();
    zoom.scaleExtent([t.k * 0.6, 8000]);
    homeK = t.k;
    paint();
    await wait(20);
    root.classList.add('on');
    if (L.relief || L.contours) ensureRelief();
    (window.requestIdleCallback || setTimeout)(loadWorld, { timeout: 900 });
  }
  const close = async () => {};
  const keyOf = m =>
    m
      ? m.legendHTML || (m.legend?.length
          ? m.legend
              .map(
                ([c, t, k]) =>
                  `<span><i style="${k === 'area' ? `background:${c};height:9px;border-radius:2px` : k === 'point' ? `background:${c};width:10px;height:10px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px ${c}` : k === 'dash' ? `border-top:2px dashed ${c};height:0;background:none` : `background:${c}`}"></i>${esc(t)}</span>`,
              )
              .join('')
          : '')
      : KEYBASE();
  const mapBar = (() => {
    const el = document.createElement('div');
    el.className = 'spotbar mapbar';
    el.id = 'mapBar';
    el.hidden = true;
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="sbn"></span><button class="pill" id="mbX">Clear<span class="wide2"> the map</span></button>';
    (root || stageEl).appendChild(el);
    el.querySelector('#mbX').onclick = () => {
      app.vfacts?.clearSel?.();
      app.vfacts?.stopTools?.();
      setMarks(null);
    };
    return el;
  })();
  const syncBar = m => {
    mapBar.hidden = !m;
    if (!m) return;
    const t = m.title || app.mapLabel?.() || 'Drawn on the map';
    mapBar.querySelector('.sbn').textContent = t;
  };
  const setMarks = m => {
    syncBar(m);
    marks = m;
    if (m && !reduced && m.anim !== false) m._t0 = now();
    const k = $('ikey');
    if (k) {
      k.innerHTML = keyOf(m);
      k.classList.toggle('live', !!m);
      k.hidden = !k.innerHTML;
    }
    draw();
  };
  const setMarksKeep = m => {
    syncBar(m);
    const k = $('ikey');
    marks = m;
    if (m && !reduced && m.anim !== false) m._t0 = now();
    if (k) {
      k.innerHTML = keyOf(m);
      k.classList.toggle('live', !!m);
      k.hidden = !k.innerHTML;
    }
    draw();
  };

  const setCursor = c => {
    cv.style.cursor = c || (measure ? 'crosshair' : '');
  };
  return {
    show,
    close,
    home,
    setSpot: id => {
      spot = id || null;
      draw();
    },
    spot: () => spot,
    setSpotMany: v => {
      spotMany = v || null;
      draw();
    },
    spotMany: () => spotMany,
    setRegion: r => {
      region = r;
      draw();
    },
    region: () => region,
    info,
    terrain: {
      set: setTerrain,
      state: TS,
      get: () => ter(),
      drag: az => {
        TS.drag = az;
        draw();
      },
    },
    saveView,
    setMarksKeep,
    sel: () => sel,
    deselect: () => {
      const q = document.getElementById('q');
      if (q && document.activeElement !== q) q.value = '';
      sel = null;
      showInfo();
      draw();
    },
    t: () => t,
    worldFeatures: () => loadWorld().then(() => worldF || []),
    worldReady: () => !!worldF,
    setNb: l => {
      nb = l && l.map(x => ({ ...x, p: x.f && !x.pt ? pathOf((x.f.geometry.type === 'Polygon' ? [x.f.geometry.coordinates] : x.f.geometry.coordinates).flat(), true) : null }));
      draw();
    },
    zoomFeat: f => zoomFeat(f),
    selected: () => sel,
    announce: s => announce(s),
    zoomTo,
    fitBounds,
    isOpen: () => open,
    k: () => t.k,
    // draw the map into another canvas with its own marks (two-map compare), leaving this map's state alone
    renderWith: (g, T, W, H, o, m) => {
      const keep = [marks, sel, hover, region, spot, measure, spotMany, shade];
      marks = m;
      sel = hover = region = spot = measure = spotMany = shade = null;
      try {
        render(g, T, W, H, o);
      } finally {
        [marks, sel, hover, region, spot, measure, spotMany, shade] = keep;
      }
    },
    infra: () => INF,
    setShade: s => {
      shade = s;
      syncKey?.();
      draw();
    },
    shade: () => shade,
    fitTo: (W, H) => {
      const x0 = wx(67.2),
        x1 = wx(98.2),
        z0 = wz(37.4),
        z1 = wz(6.4),
        k = Math.min(W / (x1 - x0), H / (z1 - z0)) * 0.97;
      return d3.zoomIdentity.translate(W / 2 - (k * (x0 + x1)) / 2, H / 2 - (k * (z0 + z1)) / 2).scale(k);
    },
    toLL: (x, y) => toLL(x, y),
    llAt: (x, y, T) => toLL(x, y, T),
    hold,
    atHome,
    lasso: done => startLasso(done),
    cancelLasso: () => lasso && endLasso(null),
    drawing: () => !!lasso,
    setMarks,
    setMeasure,
    measure: () => measure,
    setCursor,
    redraw: draw,
    setLayer,
    layers: L,
    districts,
    facts,
    geoLen,
    seaShare,
    feat,
    polys,
    select: s => {
      sel = s;
      marks = null;
      showInfo();
      draw();
    },
    render,
    svgOf,
    buildRelief,
    save,
    wx,
    wz,
    Gm,
    view: () => ({ t, W: cv.width / dpr, H: cv.height / dpr, dpr, homeK }),
    info,
    dt: () => dt,
  };
}
