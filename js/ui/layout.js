// The frame around the map: Map · Learn · Compare · Tools, the layers and "more" pop-ups, About, the phone search toggle,
// and on phones a bottom sheet that can be dragged between three heights.
export function createLayout(app) {
  const $ = id => document.getElementById(id),
    I = app.inspect,
    V = app.vfacts,
    root = $('insp');
  const phone = () => matchMedia('(max-width:700px)').matches;

  // ---- modes
  const sw = $('modeSw');
  app.onMode = m => {
    for (const b of sw.children) b.setAttribute('aria-pressed', b.dataset.m === m);
    // Explore's one shortcut: the Union Territories and islands page
    $('utChip').hidden = m !== 'explore';
    $('aboutBtn').setAttribute('aria-pressed', m === 'about');
  };
  app.setMode = m => {
    if (m === 'explore') V.close();
    else V.openTab(m === 'learn' ? 'facts' : m);
    if (m === 'explore') {
      const q = $('q');
      if (q && !I.sel?.()) q.value = '';
    }
    app.onMode(m);
  };
  sw.addEventListener('click', e => {
    const b = e.target.closest('button[data-m]');
    if (b) app.setMode(b.dataset.m);
  });
  $('aboutBtn').addEventListener('click', () =>
    V.isOpen() && $('aboutBtn').getAttribute('aria-pressed') === 'true' ? app.setMode('explore') : V.openTab('about'),
  );

  $('utChip').hidden = false;
  $('utChip').onclick = () => app.uts?.open('ut');
  // ---- pop-ups: layers and the phone "more" menu
  const pops = [
    ['layersBtn', 'layersPanel'],
    ['menuBtn', 'menuPop'],
  ];
  function closePops(except) {
    for (const [b, p] of pops)
      if (p !== except) {
        $(p).hidden = true;
        $(b).setAttribute('aria-expanded', false);
      }
  }
  for (const [b, p] of pops)
    $(b).addEventListener('click', e => {
      e.stopPropagation();
      const el = $(p),
        open = el.hidden;
      closePops(p);
      if (p === 'menuPop') {
        const g = el.querySelector('[data-act=geo]'),
          st = I.selected?.();
        g.hidden = !(st?.id && $('iGeo'));
        if (!g.hidden) g.textContent = `Download ${I.feat[st.lay]?.get(st.id)?.properties?.n || 'this'} outline (GeoJSON)`;
        el.querySelector('[data-act=keys]').hidden = matchMedia('(hover: none)').matches;
      }
      el.hidden = !open;
      $(b).setAttribute('aria-expanded', open);
      if (open && !phone()) {
        const r = $(b).getBoundingClientRect(),
          s = root.getBoundingClientRect();
        el.style.top = r.bottom - s.top + 6 + 'px';
        el.style.left = Math.min(r.left - s.left, s.width - el.offsetWidth - 10) + 'px';
      }
    });
  document.addEventListener('click', e => {
    if (!e.target.closest('.pop, #layersBtn, #menuBtn')) closePops();
  });
  $('menuPop').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    closePops();
    const a = b.dataset.act;
    if (a === 'saveview') app.mapplus?.saveView();
    else if (a === 'about') V.openTab('about');
    else if (a === 'reset') {
      app.alt?.show('map');
      app.inspect.deselect?.();
      app.inspect.setMarks(null);
      app.inspect.terrain.set('soft');
      app.inspect.home();
      app.share?.set(null);
    } else if (a === 'link') {
      const st = app.inspect.selected?.();
      app.share?.copy(app.mapplus ? app.mapplus.linkState(st?.id ? (st.lay ? { dist: st.id } : { state: st.id }) : null) : st?.id ? (st.lay ? { dist: st.id } : { state: st.id }) : null, b);
    } else if (a === 'keys') keysDialog(); else if (a === 'geo') $('iGeo')?.click();
  });
  $('lpMore')?.addEventListener('click', e => { e.stopPropagation(); const p = $('layersPanel'), on = !p.classList.contains('more'); p.classList.toggle('more', on); e.currentTarget.setAttribute('aria-expanded', on); e.currentTarget.textContent = on ? 'Fewer options' : 'More for map nerds'; });
  // phone tab bar: Map, Learn, Compare, Tools, More (the same order as the desktop switch)
  const tb = $('tabBar'),
    syncTabs = m => tb?.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m ? b.dataset.m === m : false));
  // the More tab shows as active only while its menu is open
  new MutationObserver(() => tb?.querySelector('[data-tb=more]')?.setAttribute('aria-expanded', String(!$('menuPop').hidden))).observe($('menuPop'), { attributes: true, attributeFilter: ['hidden'] });
  const om = app.onMode;
  app.onMode = m => {
    om?.(m);
    syncTabs(m);
  };
  tb?.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    // phones show one sheet at a time: Learn and Tools take the place card's spot
    if ((b.dataset.m && b.dataset.m !== 'explore') || b.dataset.tb === 'compare') {
      const rp = $('rp');
      if (rp && !rp.hidden) {
        rp.hidden = true;
        app.layoutChanged?.();
      }
    }
    if (b.dataset.m) {
      app.setMode(b.dataset.m);
      return;
    }
    if (b.dataset.tb === 'more') {
      $('menuBtn').click();
      b.blur();
    }
  });
  // first visit: one quiet line, gone after the first tap on a place (or after a while)
  setTimeout(() => {
    let seen = false;
    try {
      seen = !!localStorage.getItem('im-tips');
    } catch (e) {}
    if (seen || location.hash.length > 1 || document.querySelector('.panel:not([hidden])')) return;
    root.insertAdjacentHTML('beforeend', '<p class="firsthint" role="status">Tap any state to see its story <button class="ib" aria-label="Dismiss">×</button></p>');
    const el = root.querySelector('.firsthint'),
      done = () => {
        el?.remove();
        clearTimeout(t);
        try {
          localStorage.setItem('im-tips', '1');
        } catch (e) {}
      },
      t = setTimeout(done, 12000);
    el.querySelector('button').onclick = done;
    const om2 = app.onMode,
      os = app.onSelect;
    app.onMode = m => {
      om2?.(m);
      if (m !== 'explore') done();
    };
    root.addEventListener('pointerup', () => setTimeout(() => I.selected?.()?.id && done(), 300));
  }, 1500);
  function keysDialog() {
    document.querySelector('.cmpbigwrap')?.remove();
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="cmpbigwrap" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts"><div class="cmpbig keys"><button class="pill dark cmpclose" id="kClose">Close</button><h2>Keyboard shortcuts</h2><dl>${[
        ['/', 'Search'],
        ['Arrow keys', 'Move from state to state (map focused)'],
        ['Shift + arrow keys', 'Move the map'],
        ['+ and −', 'Zoom in and out'],
        ['Enter', 'Zoom to the selected state'],
        ['0', 'Show all of India'],
        ['Esc', 'Close a menu, card or panel'],
        ['Arrow keys in 3D', 'Turn and tilt the 3D views'],
      ]
        .map(([k, d]) => `<dt><kbd>${k}</kbd></dt><dd>${d}</dd>`)
        .join('')}</dl></div></div>`,
    );
    const c = () => document.querySelector('.cmpbigwrap')?.remove();
    $('kClose').onclick = c;
    $('kClose').focus();
    document.querySelector('.cmpbigwrap').onclick = e => {
      if (e.target.classList.contains('cmpbigwrap')) c();
    };
  }
  addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && [...document.querySelectorAll('.pop')].some(p => !p.hidden)) {
        closePops();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  // ---- phone: the search box opens over the top bar
  $('qBtn').addEventListener('click', () => {
    const on = !root.classList.contains('searching');
    root.classList.toggle('searching', on);
    $('qBtn').setAttribute('aria-expanded', on);
    if (on) $('q').focus();
  });
  $('q').addEventListener('blur', () =>
    setTimeout(() => {
      if (document.activeElement !== $('q')) {
        root.classList.remove('searching');
        $('qBtn').setAttribute('aria-expanded', false);
      }
    }, 200),
  );

  // ---- which panels are open: the legend moves out of their way, and on phones only one sheet shows at a time
  let sheetWas = false;
  app.layoutChanged = () => {
    const lp = $('lp'),
      rp = $('rp'),
      both = !lp.hidden && !rp.hidden;
    root.classList.toggle('lp-open', !lp.hidden);
    root.classList.toggle('rp-open', !rp.hidden);
    lp.classList.toggle('behind', phone() && both);
    // phones: when a sheet comes up over the whole-country view, India moves into the space above it
    const open = !lp.hidden || !rp.hidden;
    if (phone() && open !== sheetWas) {
      sheetWas = open;
      if (I.atHome?.()) setTimeout(() => I.atHome() && I.home(420), 60);
    }
  };

  // ---- phone sheets: drag the grip between a peek, half the screen and nearly full
  for (const id of ['lp', 'rp']) {
    const el = $(id),
      grip = el.querySelector('.grip');
    let y0 = 0,
      h0 = 0,
      on = false;
    const snaps = () => [Math.min(170, innerHeight * 0.26), innerHeight * 0.52, innerHeight * 0.86];
    grip.addEventListener('pointerdown', e => {
      if (!phone()) return;
      on = true;
      y0 = e.clientY;
      h0 = el.getBoundingClientRect().height;
      grip.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });
    grip.addEventListener('pointermove', e => {
      if (on) el.style.height = Math.max(90, Math.min(innerHeight * 0.92, h0 + y0 - e.clientY)) + 'px';
    });
    const end = () => {
      if (!on) return;
      on = false;
      el.classList.remove('dragging');
      const h = el.getBoundingClientRect().height,
        s = snaps();
      el.style.height = s.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a)) + 'px';
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('click', () => {
      if (!phone()) return;
      const h = el.getBoundingClientRect().height,
        s = snaps(),
        k = s.findIndex(v => v > h + 20);
      el.style.height = (k < 0 ? s[0] : s[k]) + 'px';
    });
  }
  // ---- terrain style and light direction
  const T = I.terrain,
    compass = d => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  $('terSw').addEventListener('click', e => {
    const b = e.target.closest('button[data-ts]');
    if (!b) return;
    for (const x of $('terSw').children) x.setAttribute('aria-pressed', x === b);
    const h = $('hint');
    h.textContent = 'Drawing the terrain…';
    h.hidden = false;
    I.announce?.('Drawing the terrain');
    setTimeout(() => {
      T.set(b.dataset.ts);
      h.hidden = true;
    }, 30);
  });
  let azT = 0;
  $('azR').addEventListener('input', e => {
    const v = +e.target.value;
    $('azV').textContent = compass(v);
    cancelAnimationFrame(azT);
    azT = requestAnimationFrame(() => T.drag(v));
  });
  $('azR').addEventListener('change', e => {
    T.state.drag = null;
    T.set(null, +e.target.value);
  });
  app.layoutChanged();
}
