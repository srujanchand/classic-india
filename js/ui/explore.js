// The Explore menu: a wall of posters, one for every topic and every special view. The art is in posters.js.
// It opens when the pointer rests on Explore (or on click, tap, or the down arrow) and stays open while the pointer is over it.

// a field in the evening: rows of young paddy running to the horizon, palmyra palms and a low sun
const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0 0-52 2 0Z" fill="#5a4632"/>${[...Array(11)].map((_, i) => `<path d="M0-52l-3-19 3-5 3 5Z" fill="#2f5d3a" transform="rotate(${-125 + i * 25} 0 -52)"/>`).join('')}</g>`;
const FIELD = `<svg viewBox="0 0 900 180" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="fmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf3dc"/><stop offset="1" stop-color="#f8d9a4"/></linearGradient></defs><rect width="900" height="180" fill="url(#fmSky)"/><circle cx="640" cy="80" r="27" fill="#f0483e"/><path d="M0 96C160 78 300 92 430 84S700 74 900 90V180H0Z" fill="#a9b983"/><rect y="98" width="900" height="82" fill="#7ea055"/>${[...Array(41)].map((_, i) => `<path d="M${(640 + (i - 20) * 9).toFixed(0)} 98 ${(640 + (i - 20) * 62 - 9).toFixed(0)} 180h18Z" fill="${i % 2 ? '#5f8a41' : '#cfdc9a'}"/>`).join('')}${palm(770, 104, 1.05)}${palm(806, 102, 0.8)}${palm(520, 101, 0.62)}<g><path d="M842 104v-15h34v15Z" fill="#fff6e4"/><path d="M836 90l23-13 23 13Z" fill="#b8623c"/><path d="M856 104v-9h7v9Z" fill="#7a4a30"/></g></svg>`;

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
    ['people', 'People', '4 maps and facts', 'd', data('dens')],
    ['homes', 'Homes', '5 maps', 'l', data('elec')],
    ['travel', 'Getting around', '3 maps', 'd', data('air')],
    ['land', 'Mountains and plains', 'Facts', 'd', facts('Land')],
    ['water', 'Rivers', 'Facts', 'd', () => app.vfacts.showFact('rivers-that-leave-india', 'Water')],
    ['coast', 'Sea and coast', 'Facts', 'd', () => app.vfacts.showFact('how-long-is-the-coast', 'Water')],
    ['neighbours', 'Neighbours', '9 countries', 'd', () => app.vfacts.openTab('around')],
    ['relief', 'India in 3D', 'Move the sun', 'l', () => app.alt.show('relief', true, (s => (s?.id ? (s.lay ? -s.id : s.id) : 0))(I.selected?.()))],
    ['islands', 'Islands and territories', 'All eight', 'd', () => app.uts.open('ut')],
    ['truesize', 'True size', 'Drag and compare', 'd', () => app.truesize.open()],
    ['matrix', 'Small maps', 'Side by side', 'd', () => app.matrix.open('homes')],
    ['story', 'A raindrop’s journey', 'Story', 'd', () => app.vfacts.openTab('story')],
  ];
  // the paper models have a row of their own
  const TOPICS = WALL.length;
  for (const [k, name] of [['uttarakhand', 'Uttarakhand'], ['kerala', 'Kerala'], ['telangana', 'Telangana'], ['ladakh', 'Ladakh'], ['jammukashmir', 'Jammu & Kashmir'], ['uttarpradesh', 'Uttar Pradesh'], ['westbengal', 'West Bengal'], ['sevensisters', 'Seven Sisters']]) WALL.push([k === 'uttarakhand' ? 'paper' : k, name, '', 'd', () => app.model.open(k)]);
  const tile = ([k, t, n, c]) => `<button class="pst ${c}" data-go="${k}"><img data-art="${k}" alt="" width="300" height="400" draggable="false"><span><b>${t}</b>${n ? `<small>${n}</small>` : ''}</span></button>`;
  menu.innerHTML = `<div class="wall"><button class="chban" data-charts><svg viewBox="0 0 132 56" width="132" height="56" aria-hidden="true"><g fill="#6a4fc9"><circle cx="8" cy="10" r="4"/><circle cx="20" cy="10" r="4"/><circle cx="32" cy="10" r="4"/><circle cx="8" cy="23" r="4"/><circle cx="20" cy="23" r="4"/></g><g fill="#cacad0"><circle cx="32" cy="23" r="4"/><circle cx="8" cy="36" r="4"/><circle cx="20" cy="36" r="4"/><circle cx="32" cy="36" r="4"/></g><g fill="#1f7a4d"><rect x="50" y="8" width="7" height="40" rx="1.500"/><rect x="60" y="18" width="7" height="30" rx="1.500"/><rect x="70" y="26" width="7" height="22" rx="1.500"/><rect x="80" y="34" width="7" height="14" rx="1.500"/></g><path d="M96 47c10-2 14-6 20-16 4-7 8-16 14-23v39z" fill="#c9b98a" stroke="#5a4632"/></svg><span><b>India in 12 charts</b><small>A five-minute read: people, money, homes and land</small></span><i aria-hidden="true">Read</i></button><button class="hometile" id="exHome"></button>${WALL.slice(0, TOPICS).map(tile).join('')}</div>
    <h2 class="wallh">For farmers <small>Every district of India, 30 crops</small></h2>
    <button class="fmban" data-farm>${FIELD}<span><b>My farm</b><small>26 years of harvests and rain, and what your crop pays</small><em><i lang="te">నా పొలం</i> · <i lang="hi">मेरा खेत</i></em></span></button>
    <h2 class="wallh">India in paper <small>3D models that build themselves</small></h2><div class="wall paper">${WALL.slice(TOPICS).map(tile).join('')}</div>
    <div class="exuts"><h2 class="msh">Go to a Union Territory</h2><div class="picks">${UT.filter(([n]) => id(n)).map(([n, s]) => `<button class="pick" data-ut="${id(n)}">${s || n}</button>`).join('')}</div></div>`;

  // your state: its shape and name, or an invitation to pick one
  const homeTile = () => {
    const id = app.ranks.home(),
      n = id && app.D.names[id - 1];
    $('exHome').innerHTML = n ? `<span><b>${n.length > 24 ? 'Dadra, Daman and Diu' : n}</b><small>Your state</small></span>${app.place.shapeSVG(id, 150, 130)}` : `<span><b>Your state</b><small>Pick it to see where it ranks</small></span><svg viewBox="0 0 306 330" aria-hidden="true"><use href="#indP" fill="#d5d8dd"/></svg>`;
  };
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
      im.src = has(k) ? poster(k, ctx) : `img/${k === 'paper' ? 'uttarakhand' : k}.jpg`;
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
      homeTile();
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
      row = Math.max(1, getComputedStyle(menu.querySelector('.wall')).gridTemplateColumns.split(' ').length),
      d = { ArrowDown: row, ArrowRight: 1, ArrowUp: -row, ArrowLeft: -1 }[e.key];
    if (d) {
      e.preventDefault();
      all[(i + (i === 0 && d > 0 ? 1 : d) + all.length) % all.length].focus();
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
    if ('charts' in b.dataset) return app.charts.open();
    if ('farm' in b.dataset) return app.farm.open();
    if (b.id === 'exHome') return app.ranks.home() ? app.place.open(app.ranks.home()) : app.welcome.open();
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
