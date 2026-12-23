// Prisms: a 3D region map in vector. Each state (or district) rises as a block whose height and colour come from one number.
// Drawn on a 2D canvas with a painter's sort (far to near), so it stays vector and exports as SVG.
// Drag to turn and tilt, wheel or pinch to zoom, hover for the value, tap a state to open its card.
import { fmt, esc } from '../core/stats.js';

export function createPrisms(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, X } = app,
    $ = id => document.getElementById(id),
    root = $('insp'),
    Hp = () => app.vfacts.helpers();
  const RAD = Math.PI / 180,
    KX = Math.cos(22 * RAD),
    C0 = [82.5, 22];
  const STOPS = ['#f6e7d4', '#ebc39c', '#d98f62', '#b4552f', '#7a2a17'],
    STOPS_B = ['#e6eef6', '#b9cfe6', '#7fa6d1', '#3f74b3', '#1d4e89'],
    STOPS_G = ['#e8f1e3', '#bcd8b0', '#86b878', '#4c8f45', '#25602a'];
  const ramp = s => d3.piecewise(d3.interpolateRgb, s);
  let cv = null,
    g = null,
    dpr = 1,
    Wd = 0,
    Hd = 0,
    open = false,
    level = 0,
    metric = 'pop',
    ex = 1,
    raf = 0,
    spin = false,
    tip = null;
  const cam = { th: -18, ph: 52, s: 1, px: 0, py: 0 },
    cur = new Map(),
    tgt = new Map();
  let shapes = { 0: null, 1: null },
    vals = new Map(),
    maxV = 1,
    col = () => '#ccc',
    anim = null,
    hits = [],
    tour = null;

  // ---- metrics: [label, level(s), value(id), format, ramp, note]
  const dArea = new Map();
  async function districtArea() {
    if (dArea.size) return dArea;
    await app.sr.load(1);
    const { geo } = app;
    for (let i = 0; i < D.W * D.H; i++)
      if (geo.isI(i) && !geo.isO(i)) {
        const id = app.sr.idAt(1, geo.lonOf(i % D.W), geo.latOf((i / D.W) | 0));
        if (id) dArea.set(id, (dArea.get(id) || 0) + geo.cellKm((i / D.W) | 0));
      }
    return dArea;
  }
  const M = {
    pop: [
      'People (2011)',
      [0, 1],
      r => r?.pop,
      v => (v >= 1e6 ? (v / 1e6).toFixed(v < 1e7 ? 1 : 0) + ' m' : fmt(Math.round(v / 1000) * 1000)),
      STOPS,
    ],
    density: ['People per km² (2011)', [0, 1], null, v => fmt(Math.round(v)), STOPS],
    area: ['Land area (km²)', [0], null, v => fmt(v < 1000 ? Math.round(v) : Math.round(v / 100) * 100), STOPS_G],
    lit: ['Can read and write (%)', [0, 1], r => r && (r.literate / r.pop) * 100, v => v.toFixed(0) + '%', STOPS_B],
    sex: ['Women per 1,000 men', [0, 1], r => r && (r.female / r.male) * 1000, v => String(Math.round(v)), STOPS_B],
    elec: ['Homes with electric light (%)', [0, 1], r => r?.elec, v => v.toFixed(0) + '%', STOPS_B],
    toilet: ['Homes with a toilet (%)', [0, 1], r => r?.toilet, v => v.toFixed(0) + '%', STOPS_B],
    height: ['Average height (m)', [0], null, v => fmt(Math.round(v)) + ' m', STOPS_G],
    peak: ['Highest ground (m, 9 km average)', [0], null, v => fmt(Math.round(v / 10) * 10) + ' m', STOPS_G],
    abroad: ['Border with other countries (km)', [0], null, v => fmt(Math.round(v / 10) * 10) + ' km', STOPS],
    coast: ['Coastline (km)', [0], null, v => fmt(Math.round(v / 10) * 10) + ' km', STOPS_B],
  };
  async function compute() {
    const h = Hp(),
      C = await h.loadCensus(),
      ss = h.stateStats(),
      out = new Map(),
      m = M[metric];
    const ids = level ? [...I.feat[1].keys()] : [...I.feat[0].keys()];
    if (level === 1) await districtArea();
    for (const id of ids) {
      let v;
      const r = C ? (level ? C.d.get(id) : C.s.get(id)) : null;
      if (metric === 'density')
        v = r && (level ? dArea.get(id) : ss.get(id).area) ? r.pop / (level ? dArea.get(id) : ss.get(id).area) : NaN;
      else if (metric === 'area') v = ss.get(id).area;
      else if (metric === 'height') v = ss.get(id).mean;
      else if (metric === 'peak') v = ss.get(id).max;
      else if (metric === 'abroad') v = Hp().abroadKm(D.names[id - 1]);
      else if (metric === 'coast') v = I.facts(0, id)?.coast || 0;
      else v = m[2](r);
      if (Number.isFinite(v)) out.set(id, v);
    }
    // cap extreme outliers (Delhi, Chandigarh density) at the 97th percentile so the rest stays readable; the label still shows the true value
    const sorted = [...out.values()].sort((a, b) => a - b),
      cap = metric === 'density' ? d3.quantile(sorted, level ? 0.97 : 0.9) : sorted.at(-1);
    vals = out;
    maxV = cap || 1;
    const lo = metric === 'lit' || metric === 'sex' || metric === 'elec' || metric === 'toilet' ? d3.quantile(sorted, 0.02) : 0;
    const sc = d3.scaleLinear([lo, maxV], [0, 1]).clamp(true),
      rp = ramp(m[4]);
    col = v => rp(sc(v));
    tgt.clear();
    for (const [id, v] of out) tgt.set(id, Math.max(0.015, sc(v)));
  }

  // ---- geometry: outer rings in local km, decimated
  function build(lay) {
    if (shapes[lay]) return shapes[lay];
    const maxPts = lay ? 40 : 160,
      out = [];
    for (const [id, f] of I.feat[lay]) {
      const gm = f.geometry;
      if (!gm) continue;
      const polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates,
        rings = [];
      for (const p of polys) {
        const r = p[0];
        if (r.length < 4) continue;
        const st = Math.max(1, Math.ceil(r.length / maxPts)),
          pts = r.filter((_, i) => i % st === 0).map(([lo, la]) => [(lo - C0[0]) * 111.32 * KX, -(la - C0[1]) * 111.32]);
        if (pts.length < 3) continue;
        let a = 0;
        for (let i = 0; i < pts.length; i++) {
          const [x1, y1] = pts[i],
            [x2, y2] = pts[(i + 1) % pts.length];
          a += x1 * y2 - x2 * y1;
        }
        if (Math.abs(a) < 20) continue;
        if (a < 0) pts.reverse();
        rings.push(pts);
      }
      if (!rings.length) continue;
      const c = d3.geoCentroid(f);
      out.push({
        id,
        rings,
        c: [(c[0] - C0[0]) * 111.32 * KX, -(c[1] - C0[1]) * 111.32],
        name: lay ? X.districts[id - 1]?.[0] : D.names[id - 1],
      });
    }
    return (shapes[lay] = out);
  }
  const border = () =>
    (shapes.b ??= D.border
      .map(r => {
        const st = Math.max(1, Math.ceil(r.length / 400));
        return r.filter((_, i) => i % st === 0).map(([lo, la]) => [(lo - C0[0]) * 111.32 * KX, -(la - C0[1]) * 111.32]);
      })
      .filter(r => r.length > 2));

  // ---- projection
  function proj() {
    const th = cam.th * RAD,
      ph = cam.ph * RAD,
      ct = Math.cos(th),
      st = Math.sin(th),
      cp = Math.cos(ph),
      sp = Math.sin(ph),
      box = room(),
      k = cam.s * Math.min(box.w / 3300, box.h / (3300 * cp + 900 * sp));
    const cx = box.x + box.w / 2 + cam.px,
      cy = box.y + box.h / 2 + cam.py + 120 * sp * k;
    return {
      P: (x, y, z = 0) => {
        const xr = x * ct - y * st,
          yr = x * st + y * ct;
        return [cx + k * xr, cy + k * (yr * cp - z * sp)];
      },
      depth: (x, y) => x * st + y * ct,
      k,
      ct,
      st,
      sp,
    };
  }
  function room() {
    const r = root.getBoundingClientRect(),
      lp = $('lp'),
      rp = $('rp'),
      phone = matchMedia('(max-width:700px)').matches,
      top = root.querySelector('.ibar').getBoundingClientRect().bottom - r.top + 50;
    let x = 10,
      w = r.width - 20,
      bottom = 96;
    if (!phone) {
      if (lp && !lp.hidden && lp.offsetWidth) {
        x = lp.getBoundingClientRect().right - r.left + 10;
        w = r.width - x - 10;
      }
      if (rp && !rp.hidden && rp.offsetWidth) w = rp.getBoundingClientRect().left - r.left - 10 - x;
    } else {
      for (const p of [lp, rp])
        if (p && !p.hidden && p.offsetHeight) bottom = Math.max(bottom, r.bottom - p.getBoundingClientRect().top + 10);
    }
    return { x, y: top, w, h: r.height - top - bottom };
  }

  // ---- scene: an ordered list of polygons [points, fill, stroke, kind, id]
  function scene() {
    const S = build(level),
      pr = proj(),
      H0 = 700 * ex,
      L = [-0.55, -0.65, 0.52],
      out = [],
      hit = [];
    out.push([border().map(r => r.map(([x, y]) => pr.P(x, y))), '#e7dfcf', '#b9ad98', 'floor']);
    const items = S.map(s => {
      let d = -1e9;
      for (const r of s.rings)
        for (const p of r) {
          const q = pr.depth(p[0], p[1]);
          if (q > d) d = q;
        }
      return { s, d: d * 0.6 + pr.depth(...s.c) * 0.4, h: (cur.get(s.id) || 0) * H0 };
    }).sort((a, b) => a.d - b.d); // nearest edge weighs most
    for (const { s, h } of items) {
      const v = vals.get(s.id),
        top = v == null ? '#ddd6c8' : col(v),
        tc = d3.rgb(top);
      if (h > 0.5) {
        const walls = [];
        for (const r of s.rings)
          for (let i = 0; i < r.length; i++) {
            const a = r[i],
              b = r[(i + 1) % r.length],
              nx = b[1] - a[1],
              ny = -(b[0] - a[0]),
              nl = Math.hypot(nx, ny) || 1;
            const nxr = (nx * pr.ct - ny * pr.st) / nl,
              nyr = (nx * pr.st + ny * pr.ct) / nl;
            if (nyr < -0.02) continue; // faces away
            const lit = 0.5 + 0.5 * Math.max(0, nxr * L[0] * -1 + nyr * 0.35 + 0.25);
            walls.push([
              pr.depth((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
              [pr.P(...a), pr.P(...b), pr.P(b[0], b[1], h), pr.P(a[0], a[1], h)],
              lit,
            ]);
          }
        walls.sort((p, q) => p[0] - q[0]);
        for (const [, pts, lit] of walls) {
          const wc = d3.rgb(tc.r * lit * 0.78, tc.g * lit * 0.78, tc.b * lit * 0.78).formatHex();
          out.push([[pts], wc, wc, 'wall']);
        }
      }
      const tp = s.rings.map(r => r.map(([x, y]) => pr.P(x, y, h)));
      out.push([tp, top, level ? 'rgba(255,255,255,.55)' : '#fffaf2', 'top', s.id]);
      hit.push([s, tp, h]);
    }
    return { out, hit, pr };
  }
  function draw() {
    if (!open) return;
    const { out, hit, pr } = scene();
    hits = hit;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, Wd, Hd);
    g.fillStyle = '#f1ece2';
    g.fillRect(0, 0, Wd, Hd);
    g.lineJoin = 'round';
    for (const [rings, fill, stroke] of out) {
      g.beginPath();
      for (const r of rings) {
        r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
      }
      if (fill) {
        g.fillStyle = fill;
        g.fill('evenodd');
      }
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = stroke === fill ? 0.7 : level ? 0.4 : 0.9;
        g.stroke();
      }
    }
    labels(pr);
  }
  function labels(pr) {
    const top = [...vals].sort((a, b) => b[1] - a[1]).slice(0, level ? 6 : 8),
      boxes = [],
      S = build(level),
      f = M[metric][3];
    g.textAlign = 'center';
    for (const [id, v] of top) {
      const s = S.find(q => q.id === id);
      if (!s) continue;
      const [x, y] = pr.P(...s.c, (cur.get(id) || 0) * 700 * ex);
      const t1 = s.name,
        t2 = f(v),
        w = Math.max(t1.length * 6.4, t2.length * 7.5) + 12,
        b = [x - w / 2, y - 40, w, 32];
      if (boxes.some(q => b[0] < q[0] + q[2] && q[0] < b[0] + b[2] && b[1] < q[1] + q[3] && q[1] < b[1] + b[3])) continue;
      boxes.push(b);
      g.fillStyle = 'rgba(255,253,248,.92)';
      g.strokeStyle = 'rgba(43,38,32,.18)';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(...b, 7);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(x, y - 8);
      g.lineTo(x, y);
      g.stroke();
      g.fillStyle = '#6b6153';
      g.font = '600 10.5px Inter,system-ui,sans-serif';
      g.fillText(t1, x, y - 27);
      g.fillStyle = '#2b2620';
      g.font = '700 13px Inter,system-ui,sans-serif';
      g.fillText(t2, x, y - 13);
    }
  }

  // ---- animation
  function tick() {
    raf = 0;
    if (!open) return;
    let more = false;
    if (anim) {
      const t = Math.min(1, (performance.now() - anim.t0) / anim.ms),
        e = d3.easeCubicInOut(t);
      for (const id of new Set([...anim.from.keys(), ...tgt.keys()]))
        cur.set(id, (anim.from.get(id) || 0) * (1 - e) + (tgt.get(id) || 0) * e);
      if (t < 1) more = true;
      else anim = null;
    }
    if (spin) {
      cam.th += 0.12;
      more = true;
    }
    draw();
    if (more) raf = requestAnimationFrame(tick);
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  async function setMetric(m, ms = 900) {
    metric = m;
    const sel = $('prM');
    if (sel && sel.value !== m) sel.value = m;
    await compute();
    anim = { from: new Map(cur), t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms };
    legend();
    kick();
  }

  // ---- UI
  function bar() {
    const opts = Object.entries(M)
      .filter(([, m]) => m[1].includes(level))
      .map(([k, m]) => `<option value="${k}"${k === metric ? ' selected' : ''}>${esc(m[0])}</option>`)
      .join('');
    return `<div class="pbar" id="prBar"><label class="vh" for="prM">Height and colour</label><select id="prM">${opts}</select>
      <div class="seg" role="group" aria-label="Level"><button data-lv="0" aria-pressed="${level === 0}">States</button><button data-lv="1" aria-pressed="${level === 1}">Districts</button></div>
      <label class="prx">Height<input type="range" id="prEx" min="20" max="300" value="${ex * 100}" aria-label="Height scale"></label>
      <button class="pill" id="prSpin" aria-pressed="${spin}">Turn</button><button class="pill" id="prTour">Tour</button><button class="pill" id="prSave">Save</button><button class="pill dark" id="prBack">Back to the map</button></div>
      <div class="pleg" id="prLeg"></div><div class="ptour" id="prCap" hidden></div><div class="ptip" id="prTip" hidden></div><p class="phint">Drag to turn and tilt · scroll or pinch to zoom</p>`;
  }
  function legend() {
    const m = M[metric],
      el = $('prLeg');
    if (!el) return;
    const sorted = [...vals.values()].sort((a, b) => a - b),
      lo = sorted[0],
      hi = sorted.at(-1);
    el.innerHTML = `<b>${esc(m[0])}</b><span class="lg" style="background:linear-gradient(90deg,${m[4].join(',')})"></span><span class="lr"><span>${m[3](lo ?? 0)}</span><span>${m[3](hi ?? 0)}</span></span><small>${level ? 'Districts' : 'States and union territories'}${metric === 'density' ? ' · tallest blocks capped so the rest stay readable' : ''}${['pop', 'density', 'lit', 'sex', 'elec', 'toilet'].includes(metric) ? ' · Census 2011' : ' · measured on this map'}</small>`;
  }
  function bind() {
    $('prM').onchange = e => setMetric(e.target.value);
    $('prEx').oninput = e => {
      ex = +e.target.value / 100;
      kick();
    };
    document.querySelectorAll('#prBar [data-lv]').forEach(
      b =>
        (b.onclick = async () => {
          const lv = +b.dataset.lv;
          if (lv === level) return;
          if (lv === 1) {
            b.textContent = 'Loading…';
            await I.districts();
            b.textContent = 'Districts';
          }
          level = lv;
          if (!M[metric][1].includes(level)) metric = 'pop';
          cur.clear();
          mountBar();
          await setMetric(metric, 1100);
        }),
    );
    $('prSpin').onclick = () => {
      spin = !spin;
      $('prSpin').setAttribute('aria-pressed', spin);
      kick();
    };
    $('prBack').onclick = () => app.alt.show('map');
    $('prSave').onclick = save;
    $('prTour').onclick = () => (tour ? stopTour() : startTour());
  }
  function mountBar() {
    root.querySelector('.prwrap')?.remove();
    root.insertAdjacentHTML('beforeend', `<div class="prwrap">${bar()}</div>`);
    bind();
    legend();
  }
  const TOUR = [
    ['pop', -18, 52, 'Where people live: Uttar Pradesh towers over every other state, with about 200 million people in 2011.'],
    [
      'density',
      -40,
      58,
      'Crowding: Bihar and West Bengal are the densest big states; Delhi and Chandigarh go off the scale and are capped.',
    ],
    ['area', 15, 50, 'Size alone: Rajasthan, Madhya Pradesh and Maharashtra lead.'],
    ['lit', -25, 46, 'Reading and writing (all ages): Kerala stands tallest at 84%; Bihar is lowest at about 50%.'],
    [
      'toilet',
      25,
      55,
      'Homes with a toilet in 2011: Kerala, Mizoram and Manipur near the top; Odisha, Jharkhand and Bihar under a quarter.',
    ],
    ['height', -60, 60, 'Average height: the Himalayan states rise; the plains lie flat.'],
  ];
  function startTour() {
    level = 0;
    mountBar();
    let k = 0;
    $('prTour').textContent = 'Stop';
    const step = async () => {
      if (!tour) return;
      const [m, th, ph, cap] = TOUR[k];
      $('prM').value = m;
      flyTo(th, ph);
      await setMetric(m, 1300);
      const el = $('prCap');
      el.hidden = false;
      el.innerHTML = `<span>${k + 1} / ${TOUR.length}</span>${esc(cap)}`;
      k = (k + 1) % TOUR.length;
      tour = setTimeout(step, 5200);
    };
    tour = 1;
    step();
  }
  function stopTour() {
    clearTimeout(tour);
    tour = null;
    const b = $('prTour');
    if (b) b.textContent = 'Tour';
    const c = $('prCap');
    if (c) c.hidden = true;
  }
  function flyTo(th, ph) {
    const a = { ...cam },
      t0 = performance.now(),
      go = () => {
        const t = Math.min(1, (performance.now() - t0) / 1300),
          e = d3.easeCubicInOut(t);
        cam.th = a.th + (th - a.th) * e;
        cam.ph = a.ph + (ph - a.ph) * e;
        draw();
        if (t < 1 && open) requestAnimationFrame(go);
      };
    go();
  }

  // ---- pointer: drag turns and tilts, wheel/pinch zooms, hover shows the value, tap opens the card
  function pick(x, y) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const [s, tp] = hits[i],
        p = new Path2D();
      for (const r of tp) {
        r.forEach(([a, b], j) => (j ? p.lineTo(a, b) : p.moveTo(a, b)));
        p.closePath();
      }
      if (g.isPointInPath(p, x * dpr, y * dpr, 'evenodd')) return s;
    }
    return null;
  }
  function pointer() {
    const pts = new Map();
    let moved = 0,
      pinch0 = 0,
      s0 = 1;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
        s0 = cam.s;
      }
      stopTour();
    });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      if (!pts.has(e.pointerId)) {
        hover(e.clientX - r.left, e.clientY - r.top);
        return;
      }
      const p0 = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        cam.s = Math.max(0.5, Math.min(4, (s0 * d) / pinch0));
        kick();
        return;
      }
      const dx = e.clientX - p0[0],
        dy = e.clientY - p0[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (e.shiftKey || e.button === 2) {
        cam.px += dx;
        cam.py += dy;
      } else {
        cam.th += dx * 0.35;
        cam.ph = Math.max(0, Math.min(72, cam.ph - dy * 0.3));
      }
      $('prTip').hidden = true;
      kick();
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (moved < 6 && e.type === 'pointerup') {
        const r = cv.getBoundingClientRect(),
          s = pick(e.clientX - r.left, e.clientY - r.top);
        if (s && level === 0) {
          app.alt.show('map');
          I.select({ lay: 0, id: s.id });
          I.zoomFeat(I.feat[0].get(s.id));
        }
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => {
      $('prTip') && ($('prTip').hidden = true);
    });
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        cam.s = Math.max(0.5, Math.min(4, cam.s * Math.exp(-e.deltaY * 0.0012)));
        kick();
      },
      { passive: false },
    );
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('keydown', e => {
      const k = {
        ArrowLeft: () => (cam.th -= 6),
        ArrowRight: () => (cam.th += 6),
        ArrowUp: () => (cam.ph = Math.min(72, cam.ph + 4)),
        ArrowDown: () => (cam.ph = Math.max(0, cam.ph - 4)),
        '+': () => (cam.s = Math.min(4, cam.s * 1.15)),
        '-': () => (cam.s = Math.max(0.5, cam.s / 1.15)),
      }[e.key];
      if (k) {
        e.preventDefault();
        k();
        kick();
      }
    });
  }
  function hover(x, y) {
    const s = pick(x, y),
      t = $('prTip');
    if (!t) return;
    if (!s) {
      t.hidden = true;
      cv.style.cursor = 'grab';
      return;
    }
    const v = vals.get(s.id),
      rank = [...vals.values()].filter(q => q > v).length + 1;
    t.hidden = false;
    t.innerHTML = `<b>${esc(s.name)}</b>${v == null ? 'no data' : `${M[metric][3](v)} <small>· ${rank}${['st', 'nd', 'rd'][((((rank + 90) % 100) - 10) % 10) - 1] || 'th'} of ${vals.size}</small>`}`;
    t.style.transform = `translate(${Math.min(x + 14, Wd - 220)}px,${y + 14}px)`;
    cv.style.cursor = level ? 'default' : 'pointer';
  }

  // ---- export: the same scene as SVG
  function save() {
    const { out } = scene(),
      r = n => n.toFixed(1),
      body = out
        .map(
          ([rings, fill, stroke]) =>
            `<path d="${rings.map(q => 'M' + q.map(([x, y]) => r(x) + ',' + r(y)).join('L') + 'Z').join('')}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${level ? 0.4 : 0.9}"` : ''} fill-rule="evenodd" stroke-linejoin="round"/>`,
        )
        .join('');
    const m = M[metric],
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}"><rect width="${Wd}" height="${Hd}" fill="#f1ece2"/>${body}<text x="24" y="${Hd - 40}" font-family="EB Garamond,Georgia,serif" font-size="26" font-weight="600" fill="#2b2620">${esc(m[0])}</text><text x="24" y="${Hd - 18}" font-family="Inter,sans-serif" font-size="11" fill="#6b6153">Classic India · ${level ? 'districts' : 'states'} · height and colour show the same number</text></svg>`;
    I.save(new Blob([svg], { type: 'image/svg+xml' }), `india-prisms-${metric}.svg`);
  }

  function size() {
    if (!cv) return;
    const r = root.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    Wd = r.width;
    Hd = r.height;
    cv.width = Wd * dpr;
    cv.height = Hd * dpr;
    cv.style.width = Wd + 'px';
    cv.style.height = Hd + 'px';
    draw();
  }
  addEventListener('resize', () => open && size());
  app.onLayout?.(() => open && draw());
  return {
    async open() {
      if (!cv) {
        cv = document.createElement('canvas');
        cv.className = 'prismc';
        cv.tabIndex = 0;
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', '3D block map of India: drag to turn, arrow keys to turn and tilt');
        root.insertBefore(cv, root.querySelector('.ibar'));
        g = cv.getContext('2d');
        pointer();
      }
      open = true;
      cv.hidden = false;
      root.classList.add('prisms');
      mountBar();
      size();
      cur.clear();
      await Hp().loadCensus();
      await app.sr.load(0);
      await setMetric(metric, 1400);
    },
    close() {
      if (!open) return;
      open = false;
      stopTour();
      spin = false;
      cancelAnimationFrame(raf);
      raf = 0;
      if (cv) cv.hidden = true;
      root.classList.remove('prisms');
      root.querySelector('.prwrap')?.remove();
    },
    isOpen: () => open,
    setMetric,
    setLevel: async lv => {
      if (lv) await I.districts();
      level = lv;
      mountBar();
      await setMetric(metric);
    },
    cam,
    draw,
  };
}
