// Neighbours: the nine countries around India, each with its own colour on the map.
// A list first; tapping a country (in the list or on the map) opens its card and lights up the Indian states it touches.
// Border lengths: Ministry of Home Affairs (Lok Sabha answer), following India's official map. People: World Bank, 2025.
// Areas are published totals. Shapes on the map come from Natural Earth and never cover land inside India's official outline.
import { fmt, esc, people } from '../core/stats.js';

const LIST = [
  // name, capital, border km (null = across the sea), people 2025, area km², minutes from Indian time, colour, sea distance, label point
  { n: 'Bangladesh', cap: 'Dhaka', km: 4097, pop: 175686899, area: 148460, t: 30, c: '#f0c95a' },
  { n: 'China', cap: 'Beijing', km: 3488, pop: 1406585000, area: 9600000, t: 150, c: '#b9a3dc' },
  { n: 'Pakistan', cap: 'Islamabad', km: 3323, pop: 255219554, area: 796100, t: -30, c: '#e3a985' },
  { n: 'Nepal', cap: 'Kathmandu', km: 1751, pop: 29618118, area: 147180, t: 15, c: '#e79aa9' },
  { n: 'Myanmar', cap: 'Naypyidaw', km: 1643, pop: 54850648, area: 676590, t: 60, c: '#8cc3b4' },
  { n: 'Bhutan', cap: 'Thimphu', km: 699, pop: 796682, area: 38390, t: 30, c: '#9fc27e' },
  { n: 'Afghanistan', cap: 'Kabul', km: 106, pop: 43844111, area: 652860, t: -60, c: '#c7b98f' },
  { n: 'Sri Lanka', cap: 'Sri Jayawardenepura Kotte', km: null, pop: 21756000, area: 65610, t: 0, c: '#d98fbd', sea: 30, from: 'Dhanushkodi in Tamil Nadu' },
  { n: 'Maldives', cap: 'Malé', km: null, pop: 529676, area: 300, t: -30, c: '#7db4d6', sea: 130, from: 'Minicoy in Lakshadweep', pt: [73.51, 4.17] },
];
const VIEW = [58, -1, 112, 46]; // how far the map opens for a big country

export function createAround(app) {
  const d3 = window.d3,
    I = app.inspect,
    $ = id => document.getElementById(id);
  let feats = null,
    host = null,
    cur = null,
    on = false;
  const by = n => LIST.find(x => x.n === n),
    load = async () => {
      if (feats) return feats;
      const w = await I.worldFeatures();
      return (feats = new Map(LIST.map(x => [x.n, w.find(f => f.properties.n === x.n)])));
    },
    states = n =>
      Object.entries(app.vfacts.helpers().F2?.stateCountries || {})
        .map(([s, l]) => [s, l.find(q => q[0] === n)?.[1] || 0])
        .filter(q => q[1])
        .sort((a, b) => b[1] - a[1]),
    clock = m => {
      if (!m) return ['Same', 'time as India'];
      const a = Math.abs(m),
        t = a < 60 ? `${a} min` : `${Math.floor(a / 60)}${a % 60 ? '½' : ''} h`;
      return [(m > 0 ? '+' : '−') + t, m > 0 ? 'ahead of India' : 'behind India'];
    };
  // size, said with something a reader knows
  function size(x) {
    const IN = 3287263,
      r = IN / x.area;
    if (r < 1) return `China is about ${Math.round(1 / r)} times the size of India.`;
    let best = null;
    for (const id of I.feat[0].keys()) {
      const a = I.facts(0, id)?.area,
        d = a ? Math.abs(Math.log(a / x.area)) : 9;
      if (!best || d < best.d) best = { d, n: app.D.names[id - 1], a };
    }
    const like = best && best.d < 0.12 ? ` ${x.n} is about the size of ${best.n}.` : '';
    return `India is about ${fmt(r < 10 ? Math.round(r) : r < 100 ? Math.round(r) : Math.round(r / 1000) * 1000)} times larger.${like}`;
  }
  function paint() {
    I.setNb(
      feats && on
        ? LIST.map(x => ({ n: x.n, f: feats.get(x.n), c: x.c, pt: x.pt, dim: !!cur && cur !== x.n, on: cur === x.n }))
        : null,
    );
  }
  const shape = x => {
    const f = feats?.get(x.n);
    if (x.pt || !f) return `<svg viewBox="0 0 44 44" aria-hidden="true">${[[20, 8], [23, 14], [20, 20], [24, 26], [21, 32], [22, 38]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="1.9" fill="${x.c}" stroke="#18181b" stroke-width=".6"/>`).join('')}</svg>`;
    const c = d3.geoCentroid(f),
      p = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[3, 3], [41, 41]], f);
    return `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${d3.geoPath(p.precision(0.5)).digits(1)(f)}" fill="${x.c}" stroke="#18181b" stroke-width=".6" stroke-linejoin="round"/></svg>`;
  };
  function row(x) {
    const st = states(x.n);
    return `<button class="nbrow" data-n="${esc(x.n)}">${shape(x)}<span><b>${esc(x.n)}</b><small>${x.km ? `Touches ${st.length === 1 ? st[0][0] : st.length + ' states'}` : 'Across the sea'}</small></span><em>${x.km ? fmt(x.km) + ' km' : 'about ' + x.sea + ' km'}</em></button>`;
  }
  function list() {
    host.innerHTML = `<div class="lhead"><h2 class="ph">Neighbours</h2></div><p class="nbintro">Seven countries share a land border with India. Two more are just across the sea.</p>
      <h3 class="msh nbh">By land <small>length of border</small></h3>${LIST.filter(x => x.km).map(row).join('')}
      <h3 class="msh nbh">By sea <small>nearest point</small></h3>${LIST.filter(x => !x.km).map(row).join('')}
      <p class="note">Border lengths are the Indian government’s and follow India’s official map, which includes land held by Pakistan and China. That is why Afghanistan is on the list.</p>`;
  }
  function card(x) {
    const st = states(x.n),
      mx = st[0]?.[1] || 1,
      k = LIST.indexOf(x),
      nx = LIST[(k + 1) % LIST.length];
    host.innerHTML = `<button class="textbtn nbback" id="nbBack">‹ All neighbours</button>
      <div class="phead nbhead">${shape(x)}<div><p class="where">${x.km ? 'Neighbour by land' : 'Neighbour by sea'}</p><h3>${esc(x.n)}</h3><p class="capl">Capital: ${esc(x.cap)}</p></div></div>
      <div class="kpis"><div><b>${people(x.pop)}</b><span>people (2025)</span></div><div><b>${x.km ? fmt(x.km) : '~' + x.sea} km</b><span>${x.km ? 'border with India' : 'from India'}</span></div><div><b>${clock(x.t)[0]}</b><span>${clock(x.t)[1]}</span></div></div>
      <p class="nbsize">${esc(size(x))}</p>
      ${st.length ? `<h3 class="msh">Indian states it touches</h3><div class="shares nbst">${st.map(([s, km]) => `<button data-st="${esc(s)}"><span>${esc(s)}</span><b>${fmt(Math.round(km / 5) * 5)} km</b><s style="width:${Math.max(4, (km / mx) * 100)}%;background:${x.c}"></s></button>`).join('')}</div>` : `<p class="nbsize">The nearest point in India is ${esc(x.from)}.</p>`}
      <div class="row acts2">${x.pt ? '' : `<button class="pill dark" id="nbTrue">Lay it over India</button>`}<button class="pill" id="nbNext">Next: ${esc(nx.n)}</button></div>
      <p class="note">${st.length ? 'Lengths by state are measured on this map’s simpler line, so they add up to less than the official border. ' : ''}People: World Bank.</p>`;
    $('nbBack').onclick = () => show(null);
    $('nbNext').onclick = () => show(nx.n);
    if ($('nbTrue')) $('nbTrue').onclick = () => app.truesize.open(`w:${x.n.toLowerCase().replace(/ /g, '-')}@79,23`);
    host.querySelectorAll('[data-st]').forEach(
      b =>
        (b.onclick = () => {
          const id = app.D.names.indexOf(b.dataset.st) + 1;
          app.setMode('explore');
          I.select({ lay: 0, id });
          I.zoomFeat(I.feat[0].get(id));
        }),
    );
  }
  function show(n, still) {
    cur = n;
    const x = n && by(n);
    if (!host) return;
    if (x) card(x);
    else {
      list();
      host.querySelectorAll('.nbrow').forEach(b => (b.onclick = () => show(b.dataset.n)));
    }
    host.scrollTop = 0;
    app.share?.set(x ? { country: x.n } : { country: 'all' });
    paint();
    I.setMarks(x && states(x.n).length ? { title: x.n, fill: states(x.n).map(([s]) => [0, app.D.names.indexOf(s) + 1]) } : null);
    if (still) return;
    const f = x && feats.get(x.n);
    if (!x) I.fitBounds(60, 1, 104, 40, 0.02);
    else if (x.pt) I.fitBounds(68, 1, 84, 16, 0.05);
    else {
      const [[a, b], [c, d]] = d3.geoBounds(f);
      I.fitBounds(Math.max(VIEW[0], a), Math.max(VIEW[1], b), Math.min(VIEW[2], c), Math.min(VIEW[3], d), d - b > 12 ? 0.08 : 0.35);
    }
    I.announce?.(x ? `${x.n}: ${x.km ? fmt(x.km) + ' km border with India' : 'across the sea'}` : 'Nine neighbours of India');
  }
  async function mount(el) {
    if (app.mapplus?.current()) app.mapplus.set(null); // country colours and a data map would fight
    host = el;
    on = true;
    host.innerHTML = '<div class="lhead"><h2 class="ph">Neighbours</h2></div><p class="note">Loading…</p>';
    await Promise.all([load(), app.vfacts.preload()]);
    if (on) show(cur);
  }
  function stop() {
    if (!on) return;
    on = false;
    cur = null;
    host = null;
    I.setNb(null);
  }
  // which neighbour is under this point (land inside India's outline is never a neighbour)
  function at(p) {
    if (!feats) {
      if (I.worldReady()) load();
      return null;
    }
    const x = LIST.find(q => (q.pt ? Math.hypot(q.pt[0] - p.lo, q.pt[1] - p.la) < 1.2 : feats.get(q.n) && d3.geoContains(feats.get(q.n), [p.lo, p.la])));
    return x?.n || null;
  }
  function click(p) {
    if (p.id) return false;
    const n = at(p);
    if (!n) return false;
    if (on) show(n);
    else open(n);
    return true;
  }
  function open(n) {
    cur = by(n) ? n : null;
    return app.vfacts.openTab('around');
  }
  return { mount, stop, click, at, open, isOn: () => on };
}
