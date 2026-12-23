// Matrix: the same map repeated in a grid, one panel per measure (and per place), every panel in a
// column on one colour scale with round, readable breaks. Used by the Compare studio's Matrix tab and
// by the India matrix page (#matrix=homes|people).
import { fmt, esc } from '../core/stats.js';
import { RAMPS, rampFor } from '../core/palette.js';

export const SETS = {
  homes: { n: 'Homes', keys: ['elec', 'toilet', 'lpg', 'tap', 'phone'] },
  people: { n: 'People', keys: ['lit', 'gap', 'sex', 'dens', 'pop'] },
  economy: { n: 'Economy', keys: ['epc', 'egr', 'esdp', 'eagri', 'eind', 'esvc'], lay: 0 },
};
export const SHORT = { elec: 'Electric light', toilet: 'Toilet at home', lpg: 'Cooking gas', tap: 'Tap water', phone: 'Phone', lit: 'Can read and write', gap: 'Reading gap', sex: 'Women per 1,000 men', dens: 'People per km²', pop: 'People', epc: 'Income per person', egr: 'Growth per person', esdp: 'Size of the economy', eagri: 'Share from farming', eind: 'Share from industry', esvc: 'Share from services' };
const isE = k => SETS.economy.keys.includes(k); // state economy measures (RBI handbook)

// round a break to two significant figures ending in 0 or 5 (57.3 → 55, 1,334 → 1,500, 9,898 → 10,000)
const niceRound = q => {
  if (!Number.isFinite(q) || q === 0) return q;
  const m = Math.pow(10, Math.floor(Math.log10(Math.abs(q))) - 1);
  return Math.round(q / (5 * m)) * 5 * m;
};
// five classes from the data's fifths, rounded; falls back to two significant figures if rounding merges breaks
export function niceScale(values, ramp = RAMPS.neutral) {
  const v = Float64Array.from(values.filter(Number.isFinite)).sort();
  if (v.length < 2) return Object.assign(() => ramp[2], { breaks: [] });
  const raw = [0.2, 0.4, 0.6, 0.8].map(p => d3.quantileSorted(v, p));
  let br = [...new Set(raw.map(niceRound))].filter(b => b > v[0] && b < v[v.length - 1]);
  if (br.length < 3) br = [...new Set(raw.map(q => +q.toPrecision(2)))];
  br.sort((a, b) => a - b);
  const sc = d3.scaleThreshold(br, ramp.slice(0, br.length + 1));
  sc.breaks = br;
  return sc;
}
export const legendItems = (sc, f) => {
  const b = sc.breaks || [];
  return sc.range().map((c, i) => [c, i === 0 ? `under ${f(b[0])}` : i === b.length ? `${f(b[b.length - 1])}+` : `${f(b[i - 1])}–${f(b[i])}`]);
};

// short tick labels: the first carries the unit, the rest only the number (₹1.5 lakh, 2, 2.5, 3.5)
export const ticks = (sc, f) => {
  const t = (sc.breaks || []).map(b => String(f(b)).replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, '')),
    unit = s => s.replace(/[\d.,]+/, '#');
  return t.map((s, i) => (i && unit(s) === unit(t[0]) ? s.match(/[\d.,]+/)[0] : s));
};
// the key as one joined bar, with the breaks written under the joins
export const colourBar = (sc, f, none) =>
  `<span class="cbar"><span class="cbk">${sc.range().map(c => `<i style="background:${c}"></i>`).join('')}</span><span class="cbt">${ticks(sc, f)
    .map((t, i) => `<b style="left:${((i + 1) / sc.range().length) * 100}%">${t.replace(/</g, '&lt;')}</b>`)
    .join('')}</span></span>${none ? '<span class="cbn"><i></i>No figures</span>' : ''}`;

export function createMatrix(app) {
  const d3 = window.d3,
    I = app.inspect,
    { X } = app,
    $ = id => document.getElementById(id);
  const KX = () => app.geo.KX;
  const fitK = (b, W, H) => Math.min(W / Math.max(0.05, (b[2] - b[0]) * KX()), H / Math.max(0.05, b[3] - b[1])) * 0.92;
  const baseT = (b, k, W, H) => ({ k, x: W / 2 - k * I.wx((b[0] + b[2]) / 2), y: H / 2 - k * I.wz((b[1] + b[3]) / 2) });
  const INDIA = [68, 6.5, 97.5, 37.2];

  const meta = (C, k) => (isE(k) ? [app.econ.byKey[k][1], app.econ.byKey[k][3]] : [C.DM[k][0], C.DM[k][2]]);
  // every district's value for one measure (or every state's, for the economy)
  function districtVals(C, m) {
    if (isE(m)) return app.econ.values(m);
    const H = app.vfacts.helpers(),
      out = new Map();
    X.districts.forEach((d, k) => {
      const r = d && H.CEN?.d.get(k + 1);
      if (!r) return;
      const a = C.dLand.get(k + 1),
        v = m === 'dens' ? (a ? r.pop / a.area : NaN) : C.DM[m][1](r);
      if (Number.isFinite(v)) out.set(k + 1, v);
    });
    return out;
  }
  // draw one panel: districts coloured, the place outlined, a few towns named
  function paintPanel(cv, p) {
    if (!cv.isConnected) return;
    const dpr = Math.min(2, devicePixelRatio || 1),
      W = cv.clientWidth || 300,
      H = cv.clientHeight || 220;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const T = baseT(p.box, fitK(p.box, W, H), W, H),
      m = { anim: false, paths: [], polys: [], dots: [], text: [] };
    m.choro = { lay: p.lay ?? 1, vals: [...p.vals].map(([id, v]) => [id, p.scale(v)]) };
    if (p.ring) m.paths.push({ rings: p.ring, color: p.color, w: 2.5 });
    if (p.city) m.dots.push({ lo: p.city[0], la: p.city[1], color: p.color, r: 5 });
    for (const t of p.towns || []) {
      m.dots.push({ lo: t[1], la: t[2], color: '#18181b', r: 3 });
      m.text.push([t[1], t[2], t[0], '#18181b']);
    }
    cv._T = T;
    // small maps stay plain: shading, state lines and the few towns named here
    const Ly = I.layers,
      off = ['contours', 'rivers', 'roads', 'rail', 'urban', 'airports', 'lakes', 'peaks', 'points'],
      keep = off.map(k => Ly[k]);
    off.forEach(k => (Ly[k] = false));
    try {
      I.renderWith(cv.getContext('2d'), T, W, H, { s: dpr, plain: true }, m);
    } finally {
      off.forEach((k, i) => (Ly[k] = keep[i]));
    }
  }
  // the biggest towns inside a box (landmarks, like the reference maps' "Dell" and "Kalahari")
  function townsIn(box, k = 3, inside) {
    const dx = (box[2] - box[0]) * 0.12,
      dy = (box[3] - box[1]) * 0.12;
    return X.towns
      .filter(t => t[1] >= box[0] + dx && t[1] <= box[2] - dx * 2.2 && t[2] >= box[1] + dy && t[2] <= box[3] - dy && (!inside || inside(t)))
      .sort((a, b) => b[3] - a[3])
      .slice(0, k);
  }
  // hover: district name and value, through one shared tip element
  function bindHover(cv, p, tipEl, label) {
    cv.addEventListener('pointermove', e => {
      if (!cv._T) return;
      const r = cv.getBoundingClientRect(),
        [lo, la] = I.llAt(e.clientX - r.left, e.clientY - r.top, cv._T),
        lay = p.lay ?? 1,
        id = app.sr.ready(lay) && app.sr.idAt(lay, lo, la),
        v = id && p.vals.get(id);
      if (!id || !Number.isFinite(v)) return (tipEl.hidden = true);
      const d = X.districts[id - 1];
      tipEl.innerHTML = `<b>${esc(lay ? p.C.dname(d[0], d[1]) : app.D.names[id - 1])}</b><span>${esc(label)}<b>${esc(p.f(v))}</b></span>`;
      tipEl.hidden = false;
      const tr = tipEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${Math.min(innerWidth - tr.width - 8, e.clientX + 14)}px,${e.clientY + 16 + tr.height > innerHeight ? e.clientY - tr.height - 12 : e.clientY + 16}px)`;
    });
    cv.addEventListener('pointerleave', () => (tipEl.hidden = true));
  }
  // paint panels one per frame so the page stays responsive
  function paintAll(list) {
    let i = 0;
    const step = () => {
      if (i >= list.length) return;
      const [cv, p] = list[i++];
      paintPanel(cv, p);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- the India matrix page
  let M = null;
  const nat = (C, k) => {
    if (isE(k)) return k === 'egr' ? app.econ.indiaG5(app.econ.Y) : app.econ.byKey[k][4]();
    const all = app.vfacts.helpers().CEN?.all;
    if (!all) return NaN;
    if (k === 'dens') return all.pop / app.vfacts.helpers().TOTAL;
    return C.DM[k][1](all);
  };
  function finding(C, set) {
    const ks = SETS[set].keys;
    if (set === 'homes') {
      const vs = ks.map(k => [k, nat(C, k)]).filter(q => Number.isFinite(q[1])).sort((a, b) => b[1] - a[1]),
        hi = vs[0],
        lo = vs[vs.length - 1];
      return {
        title: `${SHORT[hi[0]]} reached ${Math.round(hi[1])}% of Indian homes in 2011; ${SHORT[lo[0]].toLowerCase()} only ${Math.round(lo[1])}%`,
        sub: 'Share of homes with each, by district (2011 boundaries). Each map has its own scale, in five even groups of districts.',
      };
    }
    if (set === 'economy') {
      const ec = app.econ,
        v = [...ec.values('epc')].sort((a, b) => a[1] - b[1]),
        lo = v[0],
        hi = v[v.length - 1];
      return {
        title: `Income per person runs from ${ec.rs(lo[1])} in ${app.D.names[lo[0] - 1]} to ${ec.rs(hi[1])} in ${app.D.names[hi[0] - 1]}`,
        sub: `State income in ${ec.fy(ec.Y)}: per person, growth after inflation over five years, size, and what it is made of. Each map has its own scale.`,
      };
    }
    const lit = districtVals(C, 'lit'),
      vals = [...lit.values()].sort((a, b) => a - b);
    return {
      title: `Reading ranges from ${Math.round(vals[0])}% to ${Math.round(vals[vals.length - 1])}% across India's districts`,
      sub: 'Reading, the gap between men and women, women per 1,000 men, crowding and people, by district in 2011. Each map has its own scale.',
    };
  }
  // for each measure: how far apart the districts are, and the state with the highest share of its districts in the top group
  function standout(C, set) {
    return SETS[set].keys
      .map(k => {
        const vals = districtVals(C, k),
          f = meta(C, k)[1],
          arr = [...vals].sort((a, b) => a[1] - b[1]);
        if (arr.length < 10) return '';
        const lo = arr[0],
          hi = arr[arr.length - 1],
          nm = id => (isE(k) ? app.D.names[id - 1] : C.dname(X.districts[id - 1][0], X.districts[id - 1][1]));
        return `<li><b>${esc(SHORT[k])}:</b> from ${esc(f(lo[1]))} in ${esc(nm(lo[0]))} to ${esc(f(hi[1]))} in ${esc(nm(hi[0]))}.</li>`;
      })
      .join('');
  }
  async function open(set = 'homes') {
    if (!SETS[set]) set = 'homes';
    const C = app.compare.parts();
    await Promise.all([C.prep(), I.districts(), app.sr.load(1), app.sr.load(0), app.vfacts.helpers().loadCensus(), app.econ?.load()]);
    close(true);
    M = { set, C };
    const F = finding(C, set),
      date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="studio mxpage" id="mxPage" role="dialog" aria-modal="true" aria-label="India in small maps">
        <div class="stin">
          <header class="sttop"><button class="pill" id="mxBack"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>Back<span class="stlong"> to the map</span></button><span class="stsp"></span>
            <div class="seg" role="group" aria-label="Set">${Object.entries(SETS).map(([k, s]) => `<button data-set="${k}" aria-pressed="${k === set}">${s.n}</button>`).join('')}</div>
            <button class="pill dark" id="mxSave"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>Save<span class="stlong"> as a picture</span></button></header>
          <div class="mxhead"><p class="mxkick">India in small maps · ${esc(SETS[set].n)}</p><h1>${esc(F.title)}</h1><p class="mxsub">${esc(F.sub)}</p></div>
          <div class="mxgrid mx${SETS[set].keys.length}">${SETS[set].keys
            .map(k => {
              const v = nat(C, k);
              return `<figure class="mxcell"><figcaption><b>${esc(SHORT[k])}</b>${Number.isFinite(v) ? `<span>India ${esc(meta(C, k)[1](v))}</span>` : ''}</figcaption><div class="mxmap"><canvas id="mxc_${k}" role="img" aria-label="Map of India: ${esc(meta(C, k)[0])} by ${SETS[set].lay === 0 ? 'state' : 'district'}"></canvas></div><div class="mxleg" id="mxl_${k}"></div></figure>`;
            })
            .join('')}${SETS[set].keys.length % 3 ? `<section class="mxcell mxnote"><h2>What stands out</h2><ul>${standout(C, set)}</ul></section>` : ''}</div>
          <footer class="mxfoot"><p>${set === 'economy' ? `RBI Handbook of Statistics on the Indian Economy 2025-26, Tables 5–10 (National Statistics Office), ${app.econ.fy(app.econ.Y)}; Nagaland ${app.econ.fy(app.econ.Y - 1)}. Grey: no separate figures (Ladakh, Lakshadweep, Dadra and Nagar Haveli and Daman and Diu).` : "Census of India 2011, district tables, on 2011 district boundaries. Crowding uses each district's land as measured on this map. Grey districts have no figures."}</p><p><b>Classic India</b> · ${esc(date)}</p></footer>
        </div>
        <div class="sttip" id="mxTip" role="tooltip" hidden></div>
      </div>`,
    );
    const list = [];
    for (const k of SETS[set].keys) {
      const vals = districtVals(C, k),
        f = meta(C, k)[1],
        scale = niceScale([...vals.values()], rampFor(k)),
        p = { C, box: INDIA, vals, scale, f, lay: SETS[set].lay ?? 1, towns: X.towns.filter(t => ['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru'].includes(t[0])) },
        cv = $('mxc_' + k);
      $('mxl_' + k).innerHTML = colourBar(scale, f);
      bindHover(cv, p, $('mxTip'), SHORT[k]);
      M[k] = p;
      list.push([cv, p]);
    }
    M.list = list;
    paintAll(list);
    $('mxBack').onclick = () => close();
    $('mxSave').onclick = () => saveImage(F);
    $('mxPage').querySelectorAll('[data-set]').forEach(b => (b.onclick = () => open(b.dataset.set)));
    M.key = e => e.key === 'Escape' && close();
    addEventListener('keydown', M.key);
    M.ro = new ResizeObserver(() => {
      clearTimeout(M.rt);
      M.rt = setTimeout(() => M && paintAll(M.list), 150);
    });
    M.ro.observe($('mxPage').querySelector('.mxgrid'));
    document.body.classList.add('studio-open');
    app.share.set({ matrix: set });
    $('mxBack').focus({ focusVisible: false });
  }
  function close(silent) {
    if (!M) return;
    removeEventListener('keydown', M.key);
    M.ro?.disconnect();
    $('mxPage')?.remove();
    document.body.classList.remove('studio-open');
    M = null;
    if (!silent) app.share.set(null);
  }
  function saveImage(F) {
    const keys = SETS[M.set].keys,
      cols = 3,
      rows = Math.ceil(keys.length / cols),
      Wd = 1800,
      pw = (Wd - 96 - (cols - 1) * 28) / cols,
      ph = pw * 1.08,
      Hc = 250 + rows * (ph + 110) + 80,
      c = document.createElement('canvas');
    c.width = Wd;
    c.height = Hc;
    const g = c.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, system-ui, sans-serif';
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, Wd, Hc);
    g.fillStyle = '#f0483e';
    g.font = `600 20px ${sans}`;
    g.fillText(('India in small maps · ' + SETS[M.set].n).toUpperCase(), 48, 62);
    g.fillStyle = '#18181b';
    g.font = `600 46px ${serif}`;
    wrap(g, F.title, 48, 118, Wd - 96, 54);
    g.font = `22px ${sans}`;
    g.fillStyle = '#3f3f46';
    wrap(g, F.sub, 48, 200, Wd - 96, 30);
    keys.forEach((k, i) => {
      const x = 48 + (i % cols) * (pw + 28),
        y = 250 + Math.floor(i / cols) * (ph + 110),
        p = M[k],
        off = document.createElement('canvas');
      off.style.cssText = `width:${pw}px;height:${ph}px;position:fixed;left:-9999px`;
      document.body.append(off);
      paintPanel(off, p);
      g.font = `600 24px ${sans}`;
      g.fillStyle = '#18181b';
      g.fillText(SHORT[k], x, y + 26);
      const v = nat(M.C, k);
      if (Number.isFinite(v)) {
        g.font = `20px ${sans}`;
        g.fillStyle = '#63636b';
        g.fillText('India ' + meta(M.C, k)[1](v), x + g.measureText(SHORT[k]).width + 40, y + 26);
      }
      g.drawImage(off, x, y + 40, pw, ph);
      off.remove();
      const items = legendItems(p.scale, p.f),
        lw = pw / items.length;
      items.forEach(([col, t], j) => {
        g.fillStyle = col;
        g.fillRect(x + j * lw, y + 52 + ph, lw - 3, 12);
        g.fillStyle = '#3f3f46';
        g.font = `15px ${sans}`;
        g.fillText(t, x + j * lw, y + 86 + ph);
      });
    });
    g.fillStyle = '#63636b';
    g.font = `16px ${sans}`;
    g.fillText(M.set === 'economy' ? `RBI Handbook of Statistics 2025-26 (National Statistics Office), state income ${app.econ.fy(app.econ.Y)}. Each map has its own scale, in five groups of states with round breaks.` : 'Census of India 2011, district tables, on 2011 district boundaries. Each map has its own scale, in five groups of districts with round breaks.', 48, Hc - 40);
    g.font = `600 16px ${sans}`;
    g.fillText('Classic India', Wd - 160, Hc - 40);
    c.toBlob(b => b && I.save(b, `india-matrix-${M.set}.png`), 'image/png');
  }
  function wrap(g, text, x, y, w, lh) {
    const words = text.split(' ');
    let line = '';
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > w && line) {
        g.fillText(line, x, y);
        line = wd;
        y += lh;
      } else line = t;
    }
    g.fillText(line, x, y);
  }
  return { open, close, isOpen: () => !!M, paintPanel, paintAll, bindHover, districtVals, townsIn };
}
