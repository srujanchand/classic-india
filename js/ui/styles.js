// The "Map style" panel. Three plain questions, one answer each:
//   Look       - four complete looks, each with a small picture of India drawn by the map itself
//   Colour by  - one measure at a time, in four topics
//   Show       - what is drawn on top; every switch covers the layers that belong together
// Look and Show are separate, so changing the look never undoes a switch. Both choices are remembered on this device.
export const STYLES = [
  { k: 'classic', n: 'Classic', ts: 'soft', relief: true },
  { k: 'terrain', n: 'Terrain', ts: 'tints', relief: true },
  { k: 'paper', n: 'Paper', ts: 'paper', relief: true },
  { k: 'simple', n: 'Simple', ts: 'soft', relief: false },
];
const SHOW = [
  { k: 'water', n: 'Rivers and lakes', on: true, lay: ['rivers', 'lakes'] },
  { k: 'travel', n: 'Roads and railways', on: true, lay: ['roads', 'rail', 'urban'], zoom: 'Zoom in to see them' },
  { k: 'ports', n: 'Airports and sea ports', on: false, lay: ['airports', 'ports'], zoom: 'Zoom in to see them' },
  { k: 'peaks', n: 'Mountain peaks', on: false, lay: ['peaks'] },
  { k: 'districts', n: 'District borders', on: false, lay: ['districts'] },
];
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
};

export function createStyles(app) {
  const I = app.inspect,
    $ = id => document.getElementById(id),
    phone = () => matchMedia('(max-width:700px)').matches,
    panel = $('layersPanel'),
    M = app.mapplus.menu;
  let topic = M[0][0],
    previews = false;

  panel.innerHTML = `<div class="mshead"><h2>Map style</h2><button class="x" id="msX" aria-label="Close">×</button></div>
    <h3 class="msh" id="msLook">Look</h3>
    <div class="stylegrid" id="styleGrid" role="group" aria-labelledby="msLook">${STYLES.map(st => `<button class="stylecard" data-style="${st.k}" aria-pressed="false"><canvas width="96" height="96" aria-hidden="true"></canvas><b>${st.n}</b></button>`).join('')}</div>
    <div class="msrow"><h3 class="msh" id="msCol">Colour by</h3><button class="textbtn" id="msClear" hidden>Clear</button></div>
    <div class="topics" id="msTopics" role="group" aria-label="Topic">${M.map(([t]) => `<button data-topic="${t}" aria-pressed="false">${t}</button>`).join('')}</div>
    <div class="picks" id="msPicks" role="group" aria-labelledby="msCol"></div>
    <h3 class="msh" id="msShow">Show</h3>
    <div class="shows" role="group" aria-labelledby="msShow">${SHOW.map(s => `<button class="show" role="switch" data-show="${s.k}" aria-checked="false"><span>${s.n}${s.zoom ? `<small>${s.zoom}</small>` : ''}</span><i aria-hidden="true"></i></button>`).join('')}</div>`;
  const grid = $('styleGrid');

  // ---- look
  const now = () => {
    const ts = I.terrain.state.style;
    return (STYLES.find(s => s.relief === !!I.layers.relief && (!s.relief || s.ts === ts)) || STYLES[0]).k;
  };
  async function apply(k, quiet) {
    const st = STYLES.find(s => s.k === k);
    if (!st) return;
    if (app.alt?.mode?.() && app.alt.mode() !== 'map') await app.alt.show('map'); // back to the flat map first
    if (st.relief) I.terrain.set(st.ts, 315);
    for (const key of ['relief', 'contours']) if (!!I.layers[key] !== st.relief) await I.setLayer(key, st.relief);
    store.set('im-look', k);
    sync();
    if (!quiet) I.announce?.(`${st.n} look`);
  }
  // ---- show
  const isOn = s => !!I.layers[s.lay[0]];
  async function toggle(k, on, quiet) {
    const s = SHOW.find(x => x.k === k);
    for (const l of s.lay) if (!!I.layers[l] !== on) await I.setLayer(l, on);
    if (!quiet) store.set('im-show', SHOW.filter(isOn).map(x => x.k).join(','));
    sync();
  }
  // ---- colour by
  function picks() {
    const cur = app.mapplus.current(),
      list = M.find(m => m[0] === topic)[1];
    $('msPicks').innerHTML = list
      .map(([k, n]) => `<button class="pick" data-pick="${k}" aria-pressed="${k === cur}">${n}</button>`)
      .join('');
    panel.querySelectorAll('[data-topic]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === topic)));
    $('msClear').hidden = !cur;
  }
  function sync() {
    const k = now();
    grid.querySelectorAll('.stylecard').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === k && !app.mapplus.current())));
    panel.querySelectorAll('.show').forEach(b => b.setAttribute('aria-checked', String(isOn(SHOW.find(s => s.k === b.dataset.show)))));
    picks();
  }
  const shut = () => {
    panel.hidden = true;
    $('layersBtn').setAttribute('aria-expanded', 'false');
  };
  app.onShade = k => {
    const t = k && M.find(m => m[1].some(q => q[0] === k));
    if (t) topic = t[0];
    sync();
  };
  panel.addEventListener('click', e => {
    e.stopPropagation(); // the pick list is redrawn on click; the panel must not think the click came from outside
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (b.id === 'msX') shut();
    else if (b.id === 'msClear') app.mapplus.set(null);
    else if (d.style) {
      app.mapplus.set(null); // looks and layers belong to the normal map
      apply(d.style);
    }
    else if (d.topic) {
      topic = d.topic;
      picks();
    } else if (d.pick) {
      app.mapplus.set(app.mapplus.current() === d.pick ? null : d.pick);
      if (phone()) shut();
    } else if (d.show) {
      if (app.mapplus.current()) app.mapplus.set(null);
      toggle(d.show, b.getAttribute('aria-checked') !== 'true');
    }
  });

  // ---- pictures: India drawn small in each look, made once, the first time the panel opens
  function drawPreviews() {
    if (previews) return;
    previews = true;
    const L = I.layers,
      TS = I.terrain.state,
      keep = { L: { ...L }, style: TS.style, az: TS.az },
      b = [68, 6.5, 97.5, 37.2],
      cards = [...grid.querySelectorAll('.stylecard')];
    let i = 0;
    I.hold(true);
    const one = () => {
      if (i >= cards.length) {
        I.terrain.set(keep.style, keep.az);
        Object.assign(L, keep.L);
        I.hold(false);
        return;
      }
      const st = STYLES[i],
        cv = cards[i].querySelector('canvas'),
        dpr = Math.min(3, (devicePixelRatio || 1) * 1.5),
        w = 96,
        h = 96;
      cv.width = w * dpr;
      cv.height = h * dpr;
      I.terrain.set(st.ts, 315);
      for (const key of Object.keys(L)) L[key] = ['states', 'rivers'].includes(key) || (key === 'relief' && st.relief);
      const k = Math.min((w - 8) / ((b[2] - b[0]) * app.geo.KX), (h - 8) / (b[3] - b[1])),
        T = { k, x: w / 2 - k * I.wx((b[0] + b[2]) / 2), y: h / 2 - k * I.wz((b[1] + b[3]) / 2) };
      try {
        I.renderWith(cv.getContext('2d'), T, w, h, { s: dpr, plain: true, tiny: true }, null);
      } catch (e) {}
      i++;
      requestAnimationFrame(one);
    };
    requestAnimationFrame(one);
  }
  new MutationObserver(() => {
    if (!panel.hidden) {
      drawPreviews();
      sync();
    }
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });

  // start as it was left (looks from older versions map to the nearest one here)
  const OLD = { topo: 'terrain', physical: 'terrain', paper: 'paper', lit: 'classic', clean: 'simple' },
    look = store.get('im-look') || OLD[store.get('im-style')],
    shown = store.get('im-show');
  setTimeout(async () => {
    if (look && look !== 'classic') await apply(look, true);
    if (shown != null) for (const s of SHOW) if (isOn(s) !== shown.split(',').includes(s.k)) await toggle(s.k, shown.split(',').includes(s.k), true);
    sync();
  }, 600);
  return { apply, toggle, current: now, reset: async () => {
    await apply('classic', true);
    for (const s of SHOW) await toggle(s.k, s.on);
  } };
}
