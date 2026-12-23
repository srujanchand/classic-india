// The Explore menu: the other ways into the map, each with a small picture drawn from the map's own data.
// It opens when the pointer rests on Explore (or on click, tap, or the down arrow) and stays open while the pointer is over it.
import { MAP, RAMPS } from '../core/palette.js';

export function createExplore(app) {
  const $ = id => document.getElementById(id),
    d3 = window.d3,
    I = app.inspect,
    menu = $('exMenu'),
    btn = document.querySelector('#modeSw [data-m=explore]'),
    tab = document.querySelector('#tabBar [data-m=explore]'),
    hover = matchMedia('(hover: hover) and (min-width: 701px)'),
    id = n => app.D.names.indexOf(n) + 1,
    UT = [
      ['Andaman & Nicobar', 'Andaman and Nicobar'],
      ['Lakshadweep'],
      ['Ladakh'],
      ['Jammu & Kashmir', 'Jammu and Kashmir'],
      ['Delhi'],
      ['Puducherry'],
      ['Chandigarh'],
      ['Dadra and Nagar Haveli and Daman and Diu', 'Dadra, Daman and Diu'],
    ];
  const GO = {
    model: () => app.model.open('uttarakhand'),
    uts: () => app.uts.open('ut'),
    relief: () => app.alt.show('relief', true, (s => (s?.id ? (s.lay ? -s.id : s.id) : 0))(I.selected?.())),
    truesize: () => app.truesize.open(),
    matrix: () => app.matrix.open('homes'),
  };
  menu.innerHTML = `<button class="exhero" data-go="model"><canvas data-pic="model"></canvas><span><i>New</i><b>Uttarakhand in paper</b><small>A little 3D model that builds itself. Turn it, change the season, watch night fall.</small></span></button><button class="exbig" data-go="uts"><canvas data-pic="uts"></canvas><b>Islands and Union Territories</b><small>All of them side by side, from Ladakh to Great Nicobar</small></button>
    <div class="exside">
      <button class="exrow" data-go="relief"><canvas data-pic="relief"></canvas><span><b>India in 3D</b><small>Turn the land and move the sun</small></span></button>
      <button class="exrow" data-go="truesize"><canvas data-pic="truesize"></canvas><span><b>True size</b><small>Drag a state over any country</small></span></button>
      <button class="exrow" data-go="matrix"><canvas data-pic="matrix"></canvas><span><b>India in small maps</b><small>Homes, people and money at a glance</small></span></button>
    </div>
    <div class="exuts"><h3 class="msh">Go to a Union Territory</h3><div class="picks">${UT.filter(([n]) => id(n)).map(([n, s]) => `<button class="pick" data-ut="${id(n)}">${s || n}</button>`).join('')}</div></div>`;

  // ---- pictures
  const feat = n => I.feat[0].get(id(n));
  function pic(cv) {
    if (cv.dataset.pic === 'model') return app.model.picture(cv, 'uttarakhand');
    const w = cv.clientWidth,
      h = cv.clientHeight,
      dpr = Math.min(3, devicePixelRatio || 1);
    if (!w) return;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext('2d'),
      all = { type: 'FeatureCollection', features: [...I.feat[0].values()] },
      fit = (o, x0, y0, x1, y1) => d3.geoPath(d3.geoMercator().fitExtent([[x0, y0], [x1, y1]], o), g),
      shape = (p, o, fill, stroke, lw = 0.8) => {
        g.beginPath();
        p(o);
        if (fill) {
          g.fillStyle = fill;
          g.fill();
        }
        if (stroke) {
          g.strokeStyle = stroke;
          g.lineWidth = lw;
          g.stroke();
        }
      };
    g.scale(dpr, dpr);
    g.lineJoin = 'round';
    const k = cv.dataset.pic;
    g.fillStyle = k === 'uts' || k === 'truesize' ? MAP.sea : '#f2f2f4';
    g.fillRect(0, 0, w, h);
    if (k === 'uts') {
      // Ladakh, the Andaman and Nicobar Islands and Lakshadweep, each fitted to its own space
      const put = (n, x0, y0, x1, y1) => feat(n) && shape(fit(feat(n), x0, y0, x1, y1), feat(n), MAP.land, MAP.ink);
      put('Ladakh', w * 0.05, h * 0.12, w * 0.46, h * 0.62);
      put('Andaman & Nicobar', w * 0.5, h * 0.07, w * 0.72, h * 0.93);
      put('Lakshadweep', w * 0.76, h * 0.16, w * 0.95, h * 0.84);
      put('Delhi', w * 0.13, h * 0.68, w * 0.34, h * 0.93);
    } else if (k === 'relief') {
      const p = fit(all, 5, 3, w - 5, h - 9);
      for (let i = 6; i > 0; i--) {
        g.save();
        g.translate(0, i);
        shape(p, all, i === 6 ? '#6d543c' : '#8f7253');
        g.restore();
      }
      shape(p, all, '#dfe3bd', '#ffffff', 0.3);
    } else if (k === 'truesize') {
      const a = feat('Rajasthan'),
        b = feat('Kerala'),
        c = d3.geoCentroid(a),
        pr = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[6, 5], [w - 6, h - 5]], a),
        q = d3.geoCentroid(b),
        pr2 = d3.geoAzimuthalEqualArea().rotate([-q[0], -q[1]]).scale(pr.scale()).translate([w * 0.52, h * 0.52]);
      shape(d3.geoPath(pr, g), a, MAP.land, '#b0b3ba');
      shape(d3.geoPath(pr2, g), b, MAP.select, '#fff');
    } else {
      // four real measures: income, share from farming, reading, people per km²
      const ec = app.econ,
        C = app.vfacts.helpers().CEN?.s,
        sets = [
          [ec.values('epc'), RAMPS.money],
          [C && new Map([...C].map(([i, r]) => [i, r.literate / r.pop])), RAMPS.people],
          [C && new Map([...C].map(([i, r]) => [i, r.toilet])), RAMPS.homes],
          [ec.values('eagri'), RAMPS.money],
        ];
      sets.forEach(([vals, ramp], i) => {
        const x = (i % 2) * (w / 2),
          y = (i > 1) * (h / 2),
          p = fit(all, x + 3, y + 3, x + w / 2 - 3, y + h / 2 - 3),
          s = vals && d3.scaleQuantile([...vals.values()].filter(Number.isFinite), ramp);
        for (const [fid, f] of I.feat[0]) shape(p, f, s && Number.isFinite(vals.get(fid)) ? s(vals.get(fid)) : '#dcdee3');
      });
    }
  }
  let drawn = false;
  const draw = () => {
    if (drawn) return;
    drawn = true;
    menu.querySelectorAll('canvas').forEach(c => pic(c));
    if (!app.vfacts.helpers().CEN) app.vfacts.preload().then(() => pic(menu.querySelector('[data-pic=matrix]')));
  };

  // ---- open and close
  let timer = 0;
  const isOpen = () => !menu.hidden;
  function set(on) {
    clearTimeout(timer);
    if (on === isOpen()) return;
    menu.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    tab?.setAttribute('aria-expanded', String(on));
    if (on) {
      for (const [b, p] of [['layersBtn', 'layersPanel'], ['menuBtn', 'menuPop']]) {
        $(p).hidden = true;
        $(b).setAttribute('aria-expanded', 'false');
      }
      draw();
    }
  }
  const later = (on, ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => set(on), ms);
  };
  for (const el of [btn, menu]) {
    el.addEventListener('pointerenter', e => hover.matches && e.pointerType === 'mouse' && later(true, isOpen() ? 0 : 140));
    el.addEventListener('pointerleave', e => hover.matches && e.pointerType === 'mouse' && later(false, 260));
  }
  // on Explore already: a click opens the menu. From another section, the first click goes to the map.
  const press = e => {
    if (e.currentTarget.getAttribute('aria-pressed') !== 'true') return set(false);
    e.stopImmediatePropagation();
    e.preventDefault();
    set(e.currentTarget === tab ? !isOpen() : true);
  };
  btn.addEventListener('click', press);
  tab?.addEventListener('click', press);
  btn.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    set(true);
    menu.querySelector('button').focus();
  });
  menu.addEventListener('keydown', e => {
    const all = [...menu.querySelectorAll('button')],
      i = all.indexOf(document.activeElement),
      d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) {
      e.preventDefault();
      all[(i + d + all.length) % all.length].focus();
    }
  });
  addEventListener(
    'keydown',
    e => {
      if (e.key !== 'Escape' || !isOpen()) return;
      e.stopImmediatePropagation();
      const inside = menu.contains(document.activeElement);
      set(false);
      if (inside) btn.focus();
    },
    true,
  );
  document.addEventListener('pointerdown', e => isOpen() && !e.target.closest('#exMenu, #modeSw [data-m=explore], #tabBar [data-m=explore]') && set(false));
  menu.addEventListener('focusout', e => e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== btn && set(false));
  menu.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    set(false);
    if (b.dataset.go) {
      if (app.vfacts.isOpen()) app.setMode('explore');
      GO[b.dataset.go]();
    } else if (b.dataset.ut) {
      const k = +b.dataset.ut;
      await app.sr.load(0);
      app.setMode('explore');
      I.select({ lay: 0, id: k });
      I.zoomFeat(I.feat[0].get(k));
    }
  });
  return { open: () => set(true), close: () => set(false) };
}
