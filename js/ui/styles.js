// Map styles: a handful of complete looks, one click each, in place of a long list of switches.
// Each style sets the terrain look, the light and which layers show; the switches stay under "Fine-tune".
// Each card shows a small preview of India drawn by the map itself in that style. The choice is remembered.
const ALL = ['relief', 'contours', 'rivers', 'lakes', 'states', 'districts', 'roads', 'rail', 'urban', 'airports', 'ports', 'peaks', 'flow', 'compare', 'points', 'defacto'];
export const STYLES = [
  { k: 'everyday', n: 'Everyday', d: 'Soft hills, rivers, roads and railways', ts: 'soft', on: ['relief', 'contours', 'rivers', 'lakes', 'states', 'roads', 'rail', 'urban', 'airports', 'ports'] },
  { k: 'topo', n: 'Swiss relief', d: 'Hand-shaded mountains, contours and peaks', ts: 'swiss', on: ['relief', 'contours', 'rivers', 'lakes', 'states', 'peaks'] },
  { k: 'physical', n: 'Physical', d: 'Height in colour with a key, like a school atlas', ts: 'tints', on: ['relief', 'rivers', 'lakes', 'states'] },
  { k: 'paper', n: 'Paper cut', d: 'Height in stacked paper layers', ts: 'paper', on: ['relief', 'rivers', 'states'] },
  { k: 'lit', n: 'Lit contours', d: 'Contour lines lit from the north-west', ts: 'tanaka', on: ['relief', 'rivers', 'states'] },
  { k: 'clean', n: 'Clean', d: 'Borders and rivers only: best for shading and print', ts: null, on: ['rivers', 'lakes', 'states'] },
];

export function createStyles(app) {
  const I = app.inspect,
    $ = id => document.getElementById(id),
    grid = $('styleGrid');
  let cur = null,
    previews = false;
  if (!grid) return { apply: () => {} };
  grid.innerHTML = STYLES.map(st => `<button class="stylecard" data-style="${st.k}" aria-pressed="false"><canvas width="132" height="120" aria-hidden="true"></canvas><b>${st.n}</b><small>${st.d}</small></button>`).join('');

  // which style the map is in now (none if the switches were changed by hand)
  function match() {
    const L = I.layers,
      ts = I.terrain.state.style;
    const st = STYLES.find(s => ALL.every(k => !!L[k] === s.on.includes(k)) && (!s.ts || s.ts === ts));
    cur = st ? st.k : null;
    grid.querySelectorAll('.stylecard').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === cur)));
  }
  async function apply(k, quiet) {
    const st = STYLES.find(s => s.k === k);
    if (!st) return;
    // back to the flat map if another view is open
    if (app.alt?.mode?.() && app.alt.mode() !== 'map') await app.alt.show('map');
    if (st.ts) {
      I.terrain.set(st.ts, 315);
      document.querySelectorAll('#terSw [data-ts]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ts === st.ts)));
      const az = $('azR');
      if (az) {
        az.value = 315;
        $('azV') && ($('azV').textContent = 'NW');
      }
    }
    for (const key of ALL) {
      const want = st.on.includes(key);
      if (!!I.layers[key] !== want) await I.setLayer(key, want);
    }
    try {
      localStorage.setItem('im-style', k);
    } catch (e) {}
    match();
    if (!quiet) I.announce?.(`${st.n} style`);
  }
  grid.addEventListener('click', e => {
    const b = e.target.closest('.stylecard');
    if (b) apply(b.dataset.style);
  });
  // a hand-made change to the switches clears the highlighted style
  $('layersPanel')?.addEventListener('click', e => {
    if (e.target.closest('#fineTune button')) setTimeout(match, 0);
  });

  // previews: India drawn small in each style, made once, the first time the panel opens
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
        Object.assign(L, keep.L);
        I.terrain.set(keep.style, keep.az);
        Object.assign(L, keep.L);
        I.hold(false);
        return;
      }
      const st = STYLES[i],
        cv = cards[i].querySelector('canvas'),
        dpr = Math.min(2, devicePixelRatio || 1),
        w = 132,
        h = 120;
      cv.width = w * dpr;
      cv.height = h * dpr;
      // the terrain look is drawn once per style, so switch it properly for the preview
      if (st.ts) I.terrain.set(st.ts, 315);
      for (const key of ALL) L[key] = st.on.includes(key) && key !== 'peaks';
      const k = Math.min((w - 6) / ((b[2] - b[0]) * app.geo.KX), (h - 6) / (b[3] - b[1])),
        T = { k, x: w / 2 - k * I.wx((b[0] + b[2]) / 2), y: h / 2 - k * I.wz((b[1] + b[3]) / 2) };
      try {
        I.renderWith(cv.getContext('2d'), T, w, h, { s: dpr, plain: true }, null);
      } catch (e) {}
      i++;
      requestAnimationFrame(one);
    };
    // the terrain must be built before a preview can show it
    requestAnimationFrame(one);
  }
  new MutationObserver(() => {
    if (!$('layersPanel').hidden) {
      drawPreviews();
      match();
    }
  }).observe($('layersPanel'), { attributes: true, attributeFilter: ['hidden'] });

  // start in the remembered style
  let saved = null;
  try {
    saved = localStorage.getItem('im-style');
  } catch (e) {}
  if (saved && saved !== 'everyday' && STYLES.some(s => s.k === saved)) setTimeout(() => apply(saved, true), 600);
  setTimeout(match, 700);
  return { apply, current: () => cur, STYLES };
}
