// The Explore menu: a wall of posters, one for every topic and every special view. The art is in posters.js.
// It opens when the pointer rests on Explore (or on click, tap, or the down arrow) and stays open while the pointer is over it.

export function createExplore(app) {
  const $ = id => document.getElementById(id),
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
  // each poster: key, title, what is behind it, light or dark lettering, where it goes
  const data = k => () => app.mapplus.set(k),
    facts = g => () => app.vfacts.openGroup(g);
  const WALL = [
    ['money', 'Money', '5 maps and facts', 'l', data('epc')],
    ['people', 'People', '3 maps and facts', 'd', data('dens')],
    ['homes', 'Homes', '5 maps', 'l', data('elec')],
    ['travel', 'Getting around', '3 maps', 'd', data('air')],
    ['land', 'Mountains and plains', 'Facts', 'd', facts('Land & height')],
    ['water', 'Rivers', 'Facts', 'd', facts('Water & rivers')],
    ['coast', 'Sea and coast', 'Facts', 'd', facts('Coasts & low land')],
    ['neighbours', 'Neighbours', '9 countries', 'd', () => app.vfacts.openTab('around')],
    ['paper', 'Uttarakhand in paper', '3D model', 'd', () => app.model.open('uttarakhand')],
    ['relief', 'India in 3D', 'Move the sun', 'l', () => app.alt.show('relief', true, (s => (s?.id ? (s.lay ? -s.id : s.id) : 0))(I.selected?.()))],
    ['islands', 'Islands and territories', 'All eight', 'd', () => app.uts.open('ut')],
    ['truesize', 'True size', 'Drag and compare', 'd', () => app.truesize.open()],
    ['matrix', 'Small maps', 'Side by side', 'd', () => app.matrix.open('homes')],
    ['story', 'A raindrop’s journey', 'Story', 'd', () => app.vfacts.openTab('story')],
  ];
  menu.innerHTML = `<div class="wall">${WALL.map(([k, t, n, c]) => `<button class="pst ${c}" data-go="${k}"><img data-art="${k}" alt="" width="300" height="400" draggable="false"><span><b>${t}</b><small>${n}</small></span></button>`).join('')}</div>
    <div class="exuts"><h2 class="msh">Go to a Union Territory</h2><div class="picks">${UT.filter(([n]) => id(n)).map(([n, s]) => `<button class="pick" data-ut="${id(n)}">${s || n}</button>`).join('')}</div></div>`;

  // the pictures are drawn once, a few at a time, the first time the wall opens
  let drawn = false;
  async function draw() {
    if (drawn) return;
    drawn = true;
    const [{ poster, has, outlines }] = await Promise.all([import('./posters.js'), app.econ?.load?.()]),
      ctx = { ...outlines(app), incomes: app.econ?.ready() ? [...app.econ.values('epc').values()].filter(Number.isFinite) : [] };
    for (const im of menu.querySelectorAll('[data-art]')) {
      const k = im.dataset.art;
      im.onload = () => im.classList.add('on');
      im.src = has(k) ? poster(k, ctx) : 'img/uttarakhand.jpg';
      await new Promise(r => setTimeout(r, 0));
    }
  }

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
      row = Math.max(1, all.filter(b => b.offsetTop === all[0].offsetTop && b.matches('.pst')).length),
      d = { ArrowDown: row, ArrowRight: 1, ArrowUp: -row, ArrowLeft: -1 }[e.key];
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
      if (!['money', 'people', 'homes', 'travel'].includes(b.dataset.go) && app.mapplus.current()) app.mapplus.set(null);
      WALL.find(w => w[0] === b.dataset.go)[4]();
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
