// Boot: load the data, then open the vector map of India. Everything is drawn in 2D with D3 on a canvas (SVG/PDF for print).
import { CONFIG as cfg } from './config.js';
import { loadDataset, makeGeo } from './core/data.js';
import { buildHiRes } from './core/hires.js';
import { createSR } from './core/srast.js';
import { createTopo } from './core/topo.js';
import { createInspector } from './ui/inspect.js';
import { createVecFacts } from './ui/vecfacts.js';
import { createPoster } from './ui/poster.js';
import { createSearch } from './ui/search.js';
import { createLayout } from './ui/layout.js';
import { createAltViews } from './ui/altviews.js';
import { createRegions } from './ui/regions.js';
import { createLens } from './ui/lens.js';
import { createCompare } from './ui/compare.js';
import { createStudio } from './ui/studio.js';
import { createCityLens } from './ui/citylens.js';
import { createMatrix } from './ui/matrix.js';
import { createMapPlus } from './ui/mapplus.js';
import { createTrueSize } from './ui/truesize.js';
import { createStyles } from './ui/styles.js';
import { createEconomy } from './ui/economy.js';
import { createAround } from './ui/around.js';
import { createExplore } from './ui/explore.js';
import { createUTs } from './ui/uts.js';
import { createPrisms } from './ui/prisms.js';
import { createRelief } from './ui/relief3d.js';
import { createModel } from './ui/model.js';
import { createCharts } from './ui/charts.js';
import { createRanks } from './ui/ranks.js';
import { createPlace } from './ui/place.js';
import { createFarm } from './ui/farm.js';
import { createWelcome } from './ui/welcome.js';

const $ = id => document.getElementById(id);
const loadTxt = $('loadTxt'),
  loadBar = $('loadBar');
const quips = ['Drawing the coast…', 'Tracing the rivers…', 'Laying out the states…', 'Measuring the borders…'];
let qi = 0;
const qt = setInterval(() => {
  loadTxt.textContent = quips[++qi % quips.length];
}, 1400);
const progress = f => {
  f = Math.min(0.98, f);
  loadBar.style.width = f * 100 + '%';
  $('loadFill').setAttribute('y', (330 * (1 - f)).toFixed(1));
};

try {
  const Xp = fetch('data/extra.json')
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  const Tp = fetch('data/borders.topo.json').then(r => {
    if (!r.ok) throw new Error('borders ' + r.status);
    return r.json();
  });
  const D = await loadDataset(cfg.dataUrl, progress);
  // every border comes from one vector source: India's official outline, the states (each shared border stored once), the lines of actual control
  const topo = createTopo(await Tp),
    polys = g => (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []);
  D.border = topo.features('outline').flatMap(f => polys(f.geometry));
  D.states = topo.mesh('states', (a, b) => a !== b);
  D.defacto = topo.features('defacto').map(f => [f.properties.n, f.geometry.coordinates]);
  const geo = makeGeo(D, cfg);
  const app = { cfg, D, geo, topo, X: Object.assign({ towns: [], districts: [], statePts: [], defacto: [] }, await Xp) };
  app.sr = createSR(app);
  app.sr.load(0);
  app.hires = buildHiRes(D, geo, cfg, innerWidth < 700 ? 3 : 4); // a smoother height surface for relief, contours and the tools
  app.inspect = createInspector(app);
  app.econ = createEconomy(app);
  app.econ.load(); // small (31 KB); ready before anyone opens the Economy tab
  app.vfacts = createVecFacts(app);
  app.ranks = createRanks(app);
  app.poster = createPoster(app);
  // links: the address remembers the open fact or state, so it can be shared (#fact=… or #state=…)
  app.share = {
    set(o) {
      try {
        history.replaceState(null, '', o ? '#' + new URLSearchParams(o) : location.pathname + location.search);
      } catch (e) {}
    },
    async copy(o, btn) {
      this.set(o);
      const url = location.href,
        done = t => {
          if (btn) {
            const w = btn.innerHTML;
            btn.textContent = t;
            setTimeout(() => {
              btn.innerHTML = w;
            }, 1600);
          }
        };
      // phones and tablets get their own share sheet; computers get the link on the clipboard
      if (navigator.share && matchMedia('(hover: none)').matches) {
        try {
          await navigator.share({ title: document.title, url });
          return;
        } catch (e) {
          if (e.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        done('Link copied');
      } catch (e) {
        window.prompt('Copy this link:', url);
      }
    },
  };
  createLayout(app);
  app.alt = createAltViews(app);
  app.regions = createRegions(app);
  app.lens = createLens(app);
  app.compare = createCompare(app);
  app.city = createCityLens(app);
  app.matrix = createMatrix(app);
  app.mapplus = createMapPlus(app);
  app.truesize = createTrueSize(app);
  app.styles = createStyles(app);
  app.uts = createUTs(app);
  app.explore = createExplore(app);
  app.around = createAround(app);
  app.studio = createStudio(app);
  app.prisms = createPrisms(app);
  app.relief = createRelief(app);
  app.model = createModel(app);
  app.charts = createCharts(app);
  app.place = createPlace(app);
  app.farm = createFarm(app);
  // select a state and bring it into view
  app.goState = async id => {
    await app.sr.load(0);
    app.setMode?.('explore');
    app.inspect.select({ lay: 0, id });
    app.inspect.zoomFeat(app.inspect.feat[0].get(id));
  };
  app.search = createSearch(app);
  (window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => app.vfacts.preload(), { timeout: 2500 }); // facts and figures after the first view
  // the name is the home button: back to the plain map of all India
  $('brandBtn').addEventListener('click', () => {
    if (app.alt?.mode?.() && app.alt.mode() !== 'map') app.alt.show('map');
    app.setMode?.('explore');
    app.inspect.deselect?.();
    app.inspect.setMarks(null);
    app.inspect.home();
  });
  clearInterval(qt);
  progress(1);
  await app.inspect.show();
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('studio')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    await app.studio.open(h.get('studio').split(',').map(v => (/^\d+$/.test(v) ? +v : v)), h.get('m') || 'lit', h.get('v') || 'side', h.get('t') || 'overview');
  } else if (h.get('truesize')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    await app.truesize.open(h.get('truesize'), h.get('v') || 'merc');
  } else if (h.get('spot')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    await app.studio.spotOnMap(h.get('spot').split(',').map(k => (/^\d+$/.test(k) ? +k : k)));
  } else if (h.get('model')) {
    await app.model.open(h.get('model'), { season: h.get('s'), time: h.get('t') == null ? NaN : +h.get('t'), place: h.get('p') });
  } else if (+h.get('place') && app.inspect.feat[0].get(+h.get('place'))) {
    await app.place.open(+h.get('place'));
  } else if (h.get('farm')) {
    await app.farm.open(h.get('farm'), h.get('crop'), h.get('lang'), h.get('tab'), h.get('field'));
  } else if (h.get('charts')) {
    await app.charts.open(+h.get('charts') || 0);
  } else if (h.get('uts')) {
    await app.uts.open(h.get('uts'));
  } else if (h.get('matrix')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    await app.matrix.open(h.get('matrix'));
  } else if (h.get('fact')) app.vfacts.showFact(h.get('fact'));
  else if (h.get('cmp')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    const ids = h
      .get('cmp')
      .split(',')
      .map(v => (/^\d+$/.test(v) ? +v : v))
      .filter(v => (typeof v === 'string' ? /^[gdcar]:/.test(v) && app.compare.item(v) : app.inspect.feat[0].get(v)));
    if (ids.length) {
      if (h.get('in')) await app.compare.setMode('inside', h.get('in'));
      else if (h.get('diff')) await app.compare.setMode('diff', h.get('diff'));
      app.setMode?.('compare');
      app.vfacts.compareWith(ids[0], ids);
    }
  } else if (h.get('country')) {
    await app.vfacts.preload();
    await app.around.open(h.get('country'));
  } else if (h.get('region')) {
    await app.vfacts.preload();
    await app.sr.load(0);
    app.regions.show(h.get('region'));
  } else if (+h.get('dist')) {
    await Promise.all([app.inspect.districts(), app.sr.load(1)]);
    const id = +h.get('dist'),
      f = app.inspect.feat[1]?.get(id);
    if (f) {
      app.inspect.select({ lay: 1, id });
      const [[a, b], [c, d]] = window.d3.geoBounds(f);
      app.inspect.fitBounds(a, b, c, d, 0.2, 0);
    }
  } else if (+h.get('state') && app.inspect.feat[0].get(+h.get('state'))) {
    await app.sr.load(0);
    app.inspect.select({ lay: 0, id: +h.get('state') });
    app.inspect.zoomFeat(app.inspect.feat[0].get(+h.get('state')));
  }
  // the view and the shading, from a shared link (#at=lon,lat,zoom&shade=key)
  if (h.get('shade') && !h.get('studio') && !h.get('matrix')) {
    await app.vfacts.preload();
    await app.mapplus.set(h.get('shade'), true);
  }
  if (h.get('at') && !h.get('studio') && !h.get('matrix')) {
    await new Promise(r => setTimeout(r, 750));
    app.mapplus.goAt(h.get('at'));
  }
  createWelcome(app, location.hash.length > 1);
  $('load').classList.add('gone');
  setTimeout(() => $('load').remove(), 600);
} catch (err) {
  clearInterval(qt);
  console.error(err);
  loadTxt.textContent = 'Sorry, the map could not load. Please reload the page.';
}
