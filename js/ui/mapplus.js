// Extras for the main map:
//   - Shade districts by one measure (census, or reach and land from the city scores), with round legend breaks
//   - a card while the map is coloured: one plain sentence as the headline, the key as one bar (point at a colour to pick
//     out those places), lowest and highest, the next map, Save image and Clear
//   - a "what's here" strip: district, state, height, nearest town and distance to the sea under the pointer
//   - Save what you see as a picture, with a title, key, scale bar, sources and date
//   - links that remember the view and the shading (#at=lon,lat,zoom&shade=key)
import { fmt, esc } from '../core/stats.js';
import { niceScale, legendItems, colourBar, ticks } from './matrix.js';
import { headline, ends } from '../core/headline.js';
import { DIMS } from './citylens.js';
import { rampFor } from '../core/palette.js';

export function createMapPlus(app) {
  const d3 = window.d3,
    I = app.inspect,
    { X } = app,
    $ = id => document.getElementById(id),
    stage = $('insp') || $('stage'),
    cv = $('inspC');
  const lensLabel = Object.fromEntries(DIMS.flatMap(d => d.subs.map(s => [s[0], [s[1], s[3]]])));
  // [key, group, short name, source]
  const MEAS = [
    ['elec', 'Homes', 'Electric light', 'c'],
    ['toilet', 'Homes', 'Toilet at home', 'c'],
    ['lpg', 'Homes', 'Cooking gas', 'c'],
    ['tap', 'Homes', 'Tap water', 'c'],
    ['phone', 'Homes', 'Phone', 'c'],
    ['lit', 'People', 'Can read and write', 'c'],
    ['gap', 'People', 'Reading gap, men minus women', 'c'],
    ['sex', 'People', 'Women per 1,000 men', 'c'],
    ['dens', 'People', 'People per km²', 'c'],
    ['pop', 'People', 'People', 'c'],
    ['reach', 'Reach and land', 'People within 100 km', 'l'],
    ['air', 'Reach and land', 'Distance to an airport', 'l'],
    ['port', 'Reach and land', 'Distance to a sea port', 'l'],
    ['rail', 'Reach and land', 'Railway per 1,000 km²', 'l'],
    ['urban', 'Reach and land', 'Built-up land', 'l'],
    ['flat', 'Reach and land', 'Flat land', 'l'],
    ['epc', 'Economy, by state', 'Income per person', 'e'],
    ['egr', 'Economy, by state', 'Growth per person', 'e'],
    ['esdp', 'Economy, by state', 'Size of the economy', 'e'],
    ['eagri', 'Economy, by state', 'Share from farming', 'e'],
    ['eind', 'Economy, by state', 'Share from industry', 'e'],
    ['esvc', 'Economy, by state', 'Share from services', 'e'],
  ];
  // what people can pick, by topic. The other measures still open from older links.
  const MENU = [
    ['Money', [['epc', 'Income per person'], ['egr', 'Growth per person'], ['eagri', 'Share from farming'], ['eind', 'Share from industry'], ['esvc', 'Share from services']]],
    ['People', [['dens', 'Crowding'], ['lit', 'Reading'], ['sex', 'Women and men']]],
    ['Homes', [['elec', 'Electric light'], ['toilet', 'Toilet at home'], ['lpg', 'Cooking gas'], ['tap', 'Tap water'], ['phone', 'Phone']]],
    ['Travel', [['air', 'Nearest airport'], ['port', 'Nearest sea port'], ['reach', 'People nearby']]],
  ];
  const byKey = Object.fromEntries(MEAS.map(m => [m[0], m]));
  let cur = null;

  // ---------- the menu on the card (the Map style panel shows the same list)
  const optionsHTML = sel =>
    `${MENU.some(m => m[1].some(q => q[0] === sel)) ? '' : `<option value="${sel}" selected>${esc(byKey[sel][2])}</option>`}${MENU.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}`;
  stage.insertAdjacentHTML(
    'beforeend',
    `<section class="shadecard" id="shadeCard" hidden aria-label="Map shading" aria-live="polite"></section>
     <p class="herebar" id="hereBar" hidden aria-hidden="true"></p>`,
  );

  // ---------- values for every district
  async function valuesFor(k) {
    if (byKey[k][3] === 'e') {
      const ec = app.econ;
      await ec.load();
      const m = ec.byKey[k],
        y = ec.fy(ec.Y);
      return {
        out: ec.values(k),
        f: m[3],
        label: k === 'egr' ? `Real growth per person a year, ${ec.fy(ec.Y - 5)} to ${y}` : `${m[1]}, ${y}`,
        india: m[4](),
        lay: 0,
        src: `RBI Handbook of Statistics on the Indian Economy 2025-26, Tables 5–10 (National Statistics Office); Nagaland ${ec.fy(ec.Y - 1)}. No separate figures for Ladakh, Lakshadweep, or Dadra and Nagar Haveli and Daman and Diu`,
      };
    }
    const C = app.compare.parts(),
      H = app.vfacts.helpers();
    await Promise.all([C.prep(), I.districts(), app.sr.load(1), H.loadCensus()]);
    const out = new Map();
    if (byKey[k][3] === 'c') {
      X.districts.forEach((d, i) => {
        const r = d && H.CEN?.d.get(i + 1);
        if (!r) return;
        const a = C.dLand.get(i + 1),
          v = k === 'dens' ? (a ? r.pop / a.area : NaN) : C.DM[k][1](r);
        if (Number.isFinite(v)) out.set(i + 1, v);
      });
      const all = H.CEN?.all;
      return { out, f: C.DM[k][2], label: C.DM[k][0], india: all ? (k === 'dens' ? all.pop / H.TOTAL : C.DM[k][1](all)) : NaN, src: 'Census of India 2011, district tables' };
    }
    const L = await app.city.build();
    for (const q of L.peers.districts) {
      const v = q.m[k];
      if (Number.isFinite(v)) out.set(+q.k.slice(2), v);
    }
    const [label, f] = lensLabel[k];
    return { out, f, label, india: L.india[k], src: k === 'urban' ? 'Natural Earth urban areas' : k === 'flat' ? 'the map’s elevation grid' : k === 'reach' ? 'Census of India 2011, spread over each district’s land' : k === 'air' ? 'OurAirports, airports in India with scheduled flights' : 'Natural Earth' };
  }
  const ORDER = MENU.flatMap(m => m[1].map(q => q[0])),
    menuName = k => MENU.flatMap(m => m[1]).find(q => q[0] === k)?.[1] || byKey[k][2],
    svg = d => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const placeName = (lay, id) => (lay === 0 ? app.D.names[id - 1] : app.compare.parts().dname(X.districts[id - 1][0], X.districts[id - 1][1]));
  // figures for one map, with its headline
  function story(r, k) {
    const C = app.compare.parts(),
      H = app.vfacts.helpers();
    return headline(k, {
      ...r,
      name: id => placeName(r.lay ?? 1, id),
      weigh: () => [...r.out.keys()].map(id => [H.CEN?.d.get(id)?.pop || 0, C.dLand.get(id)?.area || 0]).filter(q => q[0] && q[1]),
    });
  }
  const FACTS = { Money: 'Economy', People: 'People (2011)' },
    topicName = k => MENU.find(m => m[1].some(q => q[0] === k))?.[0] || '';
  // The card folds to a small key when Learn or a place card is open, so it never covers India. It can also be folded by hand.
  const folded = () => {
    const el = $('shadeCard'),
      c = stage.classList;
    return el.classList.contains('mini') || (!el.classList.contains('full') && (c.contains('lp-open') || (c.contains('rp-open') && innerWidth < 1280)));
  };
  const foldButton = () => {
    const b = $('shMin'),
      on = folded();
    $('shadeCard').classList.toggle('folded', on);
    if (!b) return;
    b.setAttribute('aria-label', on ? 'Open the card' : 'Fold the card');
    b.setAttribute('aria-expanded', String(!on));
    b.innerHTML = svg(on ? 'M6 14.5l6-6 6 6' : 'M6 9.5l6 6 6-6');
  };
  let panels = '';
  new MutationObserver(() => {
    const now = ['lp-open', 'rp-open'].filter(c => stage.classList.contains(c)).join();
    if (now === panels) return;
    panels = now;
    $('shadeCard').classList.remove('full');
    foldButton();
  }).observe(stage, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => cur && foldButton());
  let turn = 0;
  async function set(k, quiet) {
    const my = ++turn,
      whole = I.atHome?.(); // the whole country is on screen: keep it whole beside the card
    if (!k || !byKey[k]) {
      cur = null;
      I.setShade(null);
      card();
      sync();
      if (!quiet) app.share.set(null);
      if (whole) I.home(420);
      return;
    }
    const card0 = $('shadeCard'),
      first = card0.hidden;
    card0.hidden = false;
    if (first) card0.innerHTML = `<p class="shbusy" role="status"><span class="spin" aria-hidden="true"></span>Colouring the map…</p>`;
    document.body.classList.add('shaded');
    const r = await valuesFor(k);
    if (my !== turn) return; // another map was picked meanwhile
    const scale = niceScale([...r.out.values()], rampFor(k));
    cur = { k, ...r, lay: r.lay ?? 1, scale, find: story(r, k), pin: null };
    paint(null);
    card();
    sync();
    if (whole) I.home(first ? 420 : 0);
    if (!quiet) app.share.set({ shade: k, ...atParam() });
  }
  // colour the map; only: one colour of the scale to pick out, the rest turn pale
  const paint = only => I.setShade({ k: cur.k, vals: [...cur.out].map(([id, v]) => [id, cur.scale(v)]), raw: cur.out, f: cur.f, label: cur.label, lay: cur.lay, only, name: id => placeName(cur?.lay ?? 1, id) });
  const sync = () => {
    app.onShade?.(cur?.k || null);
  };
  // where a figure falls on the bar, 0 to 1 (every colour has the same width, so the position is worked out inside its own step)
  function along(v) {
    const b = cur.scale.breaks,
      n = b.length + 1,
      [lo, hi] = ends(cur.out).map(q => q[1]),
      i = b.filter(q => v >= q).length,
      a = i ? b[i - 1] : lo,
      z = i < b.length ? b[i] : hi;
    return (i + Math.max(0.04, Math.min(0.96, (v - a) / (z - a || 1)))) / n;
  }
  function card() {
    const el = $('shadeCard');
    document.body.classList.toggle('shaded', !!cur);
    if (!cur) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    const items = legendItems(cur.scale, cur.f),
      n = items.length,
      count = c => [...cur.out.values()].filter(v => cur.scale(v) === c).length,
      kind = cur.lay === 0 ? 'state' : 'district',
      [lo, hi] = ends(cur.out),
      i = ORDER.indexOf(cur.k),
      dated = /\d{4}/.test(cur.label) || !/Census/.test(cur.src) ? '' : ', 2011',
      showI = Number.isFinite(cur.india) && !['reach', 'pop', 'air', 'port'].includes(cur.k),
      missing = cur.out.size < (I.feat[cur.lay]?.size || 0),
      end = (t, q) => `<button class="shend" data-id="${q[0]}"><small>${t}</small><span>${esc(placeName(cur.lay, q[0]))}</span><b>${esc(cur.f(q[1]))}</b></button>`;
    el.innerHTML = `<div class="shtop"><label class="sr" for="shadeSel2">Colour the map by</label><select id="shadeSel2">${optionsHTML(cur.k)}</select><b class="shname">${esc(cur.label)}</b><button class="ib" id="shMin"></button><button class="ib" id="shX" aria-label="Clear the colours">${svg('M6 6l12 12M18 6L6 18')}</button></div>
      <h2 tabindex="-1">${esc(cur.find)}</h2><p class="shsub">${esc(cur.label)}${dated}, by ${kind}</p>
      <div class="shbar${showI ? ' has' : ''}">${showI ? `<span class="shin" style="left:${along(cur.india) * 100}%"><b>India ${esc(cur.f(cur.india))}</b></span>` : ''}<span class="shpt" id="shPt" hidden></span>
      <div class="shk" role="group" aria-label="Pick out places by colour">${items.map(([c, t]) => `<button data-c="${c}" style="--c:${c}" aria-pressed="false" aria-label="${esc(t)}: ${count(c)} ${kind}s"></button>`).join('')}</div>
      <span class="cbt" aria-hidden="true">${ticks(cur.scale, cur.f)
        .map((t, j) => `<b style="left:${((j + 1) / n) * 100}%">${esc(t)}</b>`)
        .join('')}</span></div>
      <p class="shnow" id="shNow" role="status"></p>
      <div class="shends">${['air', 'port'].includes(cur.k) ? end('Closest', lo) + end('Farthest', hi) : end('Lowest', lo) + end('Highest', hi)}</div>
      <div class="shfoot"><button class="ib" id="shPrev" aria-label="Previous map">${svg('M14.5 5l-7 7 7 7')}</button><button class="shnext" id="shNext"><small>Next</small> <span>${esc(menuName(ORDER[(i + 1) % ORDER.length]))}</span> ${svg('M9.5 5l7 7-7 7')}</button><button class="ib" id="shSave" aria-label="Save as a picture">${svg('M12 4v11m0 0l-4-4m4 4l4-4M5 19h14')}</button></div>
      ${FACTS[topicName(cur.k)] ? `<button class="shmore" id="shMore">Facts about ${topicName(cur.k).toLowerCase()}</button>` : ''}<details class="shsrc"><summary>Source</summary><p>${esc(cur.src)}.${cur.lay === 0 ? '' : ' 2011 district boundaries.'}${missing ? ' Striped places have no figures.' : ''}</p></details>`;
    $('shadeSel2').onchange = e => set(e.target.value || null);
    $('shX').onclick = () => set(null);
    $('shMin').onclick = () => {
      const on = !folded(),
        whole = I.atHome?.();
      el.classList.toggle('mini', on);
      el.classList.toggle('full', !on);
      foldButton();
      if (whole) I.home(320);
    };
    foldButton();
    if ($('shMore')) $('shMore').onclick = () => app.vfacts.openGroup(FACTS[topicName(cur.k)]).then(() => set(cur?.k));
    $('shSave').onclick = () => saveView();
    $('shNext').onclick = () => go(1);
    $('shPrev').onclick = () => go(-1);
    const step = d => ORDER[(i + d + ORDER.length) % ORDER.length],
      go = d => set(i < 0 ? ORDER[0] : step(d)).then(() => $(d > 0 ? 'shNext' : 'shPrev')?.focus({ preventScroll: true }));
    // point at a colour to pick out its places; click to keep it
    const keys = [...el.querySelectorAll('.shk button')],
      tell = c => {
        const q = items.find(x => x[0] === c);
        $('shNow').textContent = q ? `${q[1]}: ${count(c)} ${kind}${count(c) === 1 ? '' : 's'}` : '';
      },
      light = c => {
        paint(c);
        tell(c);
        el.querySelector('.shk').classList.toggle('some', !!c);
        keys.forEach(b => b.classList.toggle('on', b.dataset.c === c));
      };
    for (const b of keys) {
      b.onpointerenter = e => e.pointerType === 'mouse' && light(b.dataset.c);
      b.onpointerleave = e => e.pointerType === 'mouse' && light(cur?.pin || null);
      b.onclick = () => {
        cur.pin = cur.pin === b.dataset.c ? null : b.dataset.c;
        keys.forEach(q => q.setAttribute('aria-pressed', String(q.dataset.c === cur.pin)));
        light(cur.pin);
      };
    }
    el.querySelectorAll('.shend').forEach(
      b =>
        (b.onclick = () => {
          I.select({ lay: cur.lay, id: +b.dataset.id });
        }),
    );
  }
  // the place under the pointer shows on the bar too
  app.onShadeValue = v => {
    const el = $('shPt');
    if (!el || !cur) return;
    el.hidden = !Number.isFinite(v);
    if (!el.hidden) el.style.left = along(v) * 100 + '%';
  };

  // ---------- what's here
  let hq = null,
    hraf = 0;
  const nearestTown = (lo, la) => {
    let best = null,
      bd = 1e9;
    const k = Math.cos((la * Math.PI) / 180);
    for (const t of X.towns) {
      const d = 111.32 * Math.hypot((t[1] - lo) * k, t[2] - la);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return [best, bd];
  };
  function hereText(p) {
    const H = app.vfacts.helpers(),
      C = app.compare.parts(),
      st = app.sr.ready(0) ? app.sr.idAt(0, p.lo, p.la) : 0;
    if (!st) return '';
    const did = app.sr.ready(1) ? app.sr.idAt(1, p.lo, p.la) : 0,
      d = did && X.districts[did - 1],
      where = d ? `${d[0]}, ${app.D.names[st - 1]}` : app.D.names[st - 1],
      pi = H.pointInfo(p.lo, p.la),
      [tw, km] = nearestTown(p.lo, p.la),
      parts = [where, `${fmt(Math.round(pi.e))} m high`];
    if (tw) parts.push(km < 4 ? `in ${tw[0]}` : `${fmt(Math.round(km))} km from ${tw[0]}`);
    if (Number.isFinite(pi.dist)) parts.push(`${fmt(pi.dist)} km to the sea${pi.sea ? ` (${pi.sea})` : ''}`);
    const sv = cur ? cur.out.get(cur.lay === 0 ? st : did) : NaN;
    if (Number.isFinite(sv)) parts.push(`${byKey[cur.k][2]}: ${cur.f(sv)}`);
    return parts.join(' · ');
  }
  app.onHere = (p, e, tap) => {
    const touch = e.pointerType === 'touch' || (tap && matchMedia('(hover: none)').matches);
    if (!tap && touch) return;
    if (tap && !touch) return;
    hq = p;
    if (hraf) return;
    hraf = requestAnimationFrame(() => {
      hraf = 0;
      const el = $('hereBar'),
        txt = hq ? hereText(hq) : '';
      el.textContent = txt;
      el.hidden = !txt;
    });
  };
  cv.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') $('hereBar').hidden = true;
  });

  // ---------- links that remember the view
  function atParam() {
    const v = I.view();
    if (!v.homeK) return {};
    const [lo, la] = I.toLL(v.W / 2, v.H / 2),
      z = v.t.k / v.homeK;
    return z > 1.15 ? { at: `${lo.toFixed(3)},${la.toFixed(3)},${z.toFixed(2)}` } : {};
  }
  function goAt(s) {
    const [lo, la, z] = String(s).split(',').map(Number);
    if (![lo, la, z].every(Number.isFinite)) return;
    const v = I.view();
    I.zoomTo(lo, la, v.homeK * Math.max(0.6, Math.min(400, z)), 0);
  }
  const linkState = base => ({ ...(base || {}), ...(cur ? { shade: cur.k } : {}), ...atParam() });

  // ---------- Save what you see, as a picture
  function niceKm(kmPx) {
    return [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(v => v / kmPx >= 90) || 1000;
  }
  async function saveView() {
    const v0 = I.view(),
      whole = cur && I.atHome?.(), // all of India: the same picture from a phone or a computer
      W = whole ? 1100 : Math.round(v0.W),
      H = whole ? 1090 : Math.round(v0.H),
      v = { t: whole ? I.fitTo(W, H) : v0.t },
      s = Math.min(2, 2600 / W),
      small = W < 600,
      size = small ? 22 : 38,
      sans = 'Inter, system-ui, sans-serif',
      probe = document.createElement('canvas').getContext('2d');
    // break a text into lines that fit
    const wrap = (text, font, room) => {
      probe.font = font;
      const out = [''];
      for (const w of text.split(' ')) {
        const t = (out.at(-1) + ' ' + w).trim();
        if (probe.measureText(t).width > room && out.at(-1)) out.push(w);
        else out[out.length - 1] = t;
      }
      return out;
    };
    const selN = I.selected?.()?.id ? I.feat[I.selected().lay]?.get(I.selected().id)?.properties.n : '';
    const title = cur ? cur.find : selN || 'India',
      sub = cur ? `${cur.label}, by ${cur.lay === 0 ? 'state' : 'district'}` : 'States, rivers and relief',
      note = cur
        ? `Source: ${cur.src}. Outline: Survey of India.${cur.out.size < (I.feat[cur.lay]?.size || 0) ? ' Striped places have no figures.' : ''}`
        : 'Sources: Survey of India outline; heights, rivers, roads, railways, ports and airports as drawn on the map (Natural Earth, OurAirports and the map’s elevation grid).',
      lines = wrap(title, `700 ${size}px ${sans}`, W - (whole ? 48 : 130)),
      notes = wrap(note, `12.5px ${sans}`, W - 48),
      head = Math.round(30 + lines.length * size * 1.14 + 26 + (cur ? 62 : 14)),
      foot = 54 + notes.length * 17,
      map = document.createElement('canvas');
    map.width = Math.round(W * s);
    map.height = Math.round(H * s);
    I.render(map.getContext('2d'), v.t, W, H, whole ? { s, labelScale: 1.16 } : { s });
    const c = document.createElement('canvas');
    c.width = Math.round(W * s);
    c.height = Math.round((H + head + foot) * s);
    const g = c.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif';
    g.scale(s, s);
      g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H + head + foot);
    g.fillStyle = '#111113';
    g.font = `700 ${size}px ${sans}`;
    if ('letterSpacing' in g) g.letterSpacing = '-0.02em';
    lines.forEach((t, i) => g.fillText(t, 24, 30 + size * 0.86 + i * size * 1.14));
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    let hy = 30 + lines.length * size * 1.14 + 16;
    g.font = `${whole ? 19 : 15}px ${sans}`;
    g.fillStyle = '#55555e';
    g.fillText(sub, 24, hy, W - 48);
    if (cur) {
      const cols = cur.scale.range(),
        bw = Math.min(whole ? 460 : 360, W - 48) / cols.length;
      hy += 16;
      cols.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(24 + i * bw, hy, bw, 13);
      });
      g.fillStyle = '#3f3f46';
      g.font = `500 ${whole ? 15 : 12.5}px ${sans}`;
      g.textAlign = 'center';
      ticks(cur.scale, cur.f).forEach((t, i) => g.fillText(t, 24 + (i + 1) * bw, hy + (whole ? 33 : 30)));
      g.textAlign = 'left';
    }
    g.drawImage(map, 0, head, W, H);
    // a small India in the header, with the saved view outlined on it
    if (!whole) {
      const lw = 64,
        lh = 70,
        lx = W - lw - 22,
        ly = 22,
        feats = [...I.feat[0].values()],
        lp = d3.geoMercator().fitExtent(
          [
            [lx, ly],
            [lx + lw, ly + lh],
          ],
          { type: 'FeatureCollection', features: feats },
        ),
        lpath = d3.geoPath(lp, g);
      g.beginPath();
      feats.forEach(f => lpath(f));
      g.fillStyle = '#d5d8dd';
      g.fill();
      const a0 = I.llAt?.(0, 0, v.t),
        a1 = I.llAt?.(W, H, v.t);
      if (a0 && a1) {
        const p0 = lp([Math.max(66, a0[0]), Math.min(38, a0[1])]),
          p1 = lp([Math.min(99, a1[0]), Math.max(6, a1[1])]),
          w = Math.max(4, p1[0] - p0[0]),
          h = Math.max(4, p1[1] - p0[1]);
        g.lineWidth = 1.6;
        g.strokeStyle = '#f0483e';
        g.strokeRect(p0[0], p0[1], w, h);
      }
    }
    // scale bar and north arrow on the map
    const kmPx = 111.32 / v.t.k,
      nk = niceKm(kmPx),
      bw = nk / kmPx,
      by = head + H - 22;
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(16, by - 22, bw + 80, 32);
    g.fillStyle = '#18181b';
    g.fillRect(24, by - 4, bw, 4);
    g.font = `600 12px ${sans}`;
    g.fillText(`${fmt(nk)} km`, 30 + bw, by + 1);
    g.font = `600 14px ${sans}`;
    g.textAlign = 'center';
    g.fillText('N', W - 28, head + 30);
    g.beginPath();
    g.moveTo(W - 28, head + 34);
    g.lineTo(W - 22, head + 50);
    g.lineTo(W - 34, head + 50);
    g.closePath();
    g.fill();
    g.textAlign = 'left';
    let y = head + H + 24;
    g.fillStyle = '#63636b';
    g.font = `12.5px ${sans}`;
    for (const t of notes) {
      g.fillText(t, 24, y);
      y += 17;
    }
    g.fillStyle = '#111113';
    g.font = `600 22px ${serif}`;
    g.fillText('Classic India', 24, y + 12);
    g.font = `12.5px ${sans}`;
    g.fillStyle = '#63636b';
    const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    g.fillText(day, W - 24 - g.measureText(day).width, y + 11);
    c.toBlob(b => b && I.save(b, `${(cur ? 'india-' + menuName(cur.k) : title).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-view.png`), 'image/png');
  }

  return { menu: MENU, set, current: () => cur?.k || null, linkState, goAt, saveView };
}
