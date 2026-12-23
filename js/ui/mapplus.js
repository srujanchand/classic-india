// Extras for the main map:
//   - Shade districts by one measure (census, or reach and land from the city scores), with round legend breaks
//   - a title card on the map while shaded: title, one finding, key, source, Save image and Clear
//   - a "what's here" strip: district, state, height, nearest town and distance to the sea under the pointer
//   - Save what you see as a picture, with a title, key, scale bar, sources and date
//   - links that remember the view and the shading (#at=lon,lat,zoom&shade=key)
import { fmt, esc } from '../core/stats.js';
import { niceScale, legendItems } from './matrix.js';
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
    ['People', [['dens', 'Crowding'], ['lit', 'Reading'], ['sex', 'Women per 1,000 men']]],
    ['Homes', [['elec', 'Electric light'], ['toilet', 'Toilet at home'], ['lpg', 'Cooking gas'], ['tap', 'Tap water'], ['phone', 'Phone']]],
    ['Travel', [['air', 'Nearest airport'], ['port', 'Nearest sea port'], ['reach', 'People within 100 km']]],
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
  function finding(r, k) {
    const C = app.compare.parts(),
      arr = [...r.out].sort((a, b) => a[1] - b[1]),
      nm = id => (r.lay === 0 ? app.D.names[id - 1] : C.dname(X.districts[id - 1][0], X.districts[id - 1][1])),
      lo = arr[0],
      hi = arr[arr.length - 1];
    if (!lo) return '';
    const ind = Number.isFinite(r.india) ? `India ${k === 'air' || k === 'port' ? 'average ' : ''}${r.f(r.india)}. ` : '';
    return `${ind}${r.lay === 0 ? 'States' : 'Districts'} range from ${r.f(lo[1])} in ${nm(lo[0])} to ${r.f(hi[1])} in ${nm(hi[0])}.`;
  }
  async function set(k, quiet) {
    if (!k || !byKey[k]) {
      cur = null;
      I.setShade(null);
      card();
      sync();
      if (!quiet) app.share.set(null);
      return;
    }
    const card0 = $('shadeCard');
    card0.hidden = false;
    card0.innerHTML = `<p class="shbusy" role="status"><span class="spin" aria-hidden="true"></span>Colouring ${byKey[k][3] === 'e' ? 'states' : 'districts'} by ${esc(byKey[k][2].toLowerCase())}…</p>`;
    document.body.classList.add('shaded');
    const r = await valuesFor(k),
      scale = niceScale([...r.out.values()], rampFor(k));
    cur = { k, ...r, scale, find: finding(r, k) };
    I.setShade({ vals: [...r.out].map(([id, v]) => [id, scale(v)]), raw: r.out, f: r.f, label: byKey[k][2], lay: r.lay ?? 1 });
    card();
    sync();
    if (!quiet) app.share.set({ shade: k, ...atParam() });
  }
  const sync = () => {
    app.onShade?.(cur?.k || null);
  };
  function card() {
    const el = $('shadeCard');
    document.body.classList.toggle('shaded', !!cur);
    if (!cur) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = `<div class="shtop"><label class="sr" for="shadeSel2">Colour the map by</label><select id="shadeSel2">${optionsHTML(cur.k)}</select><button class="ib" id="shSave" aria-label="Save as image" title="Save as image"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ib" id="shX" aria-label="Clear the colours" title="Clear the colours">×</button></div>
      <h2>${esc(cur.label)}, by ${cur.lay === 0 ? 'state' : 'district'}</h2><p class="shfind">${esc(cur.find)}</p>
      <div class="shleg">${legendItems(cur.scale, cur.f)
        .map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`)
        .join('')}${cur.out.size < (I.feat[cur.lay ?? 1]?.size || 0) ? '<span><i class="none"></i>No figures</span>' : ''}</div><p class="shsrc">Source: ${esc(cur.src)}.${cur.lay === 0 ? '' : ' 2011 district boundaries.'}</p>`;
    $('shadeSel2').onchange = e => set(e.target.value || null);
    $('shX').onclick = () => set(null);
    $('shSave').onclick = () => saveView();
  }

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
    const v = I.view(),
      W = Math.round(v.W),
      H = Math.round(v.H),
      s = Math.min(2, 2600 / W),
      head = 130,
      foot = cur ? 120 : 76,
      map = document.createElement('canvas');
    map.width = Math.round(W * s);
    map.height = Math.round(H * s);
    I.render(map.getContext('2d'), v.t, W, H, { s });
    const c = document.createElement('canvas');
    c.width = Math.round(W * s);
    c.height = Math.round((H + head + foot) * s);
    const g = c.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, system-ui, sans-serif';
    g.scale(s, s);
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, W, H + head + foot);
    const selN = I.selected?.()?.id ? I.feat[I.selected().lay]?.get(I.selected().id)?.properties.n : '';
    const title = cur ? `${cur.label}, by ${cur.lay === 0 ? 'state' : 'district'}` : selN || 'India',
      sub = cur ? cur.find : 'States, rivers and relief';
    g.fillStyle = '#f0483e';
    g.font = `600 13px ${sans}`;
    g.fillText('CLASSIC INDIA', 24, 32);
    g.fillStyle = '#18181b';
    g.font = `600 ${W < 600 ? 24 : 32}px ${serif}`;
    g.fillText(title, 24, 72, W - 130);
    g.font = `15px ${sans}`;
    g.fillStyle = '#3f3f46';
    g.fillText(sub, 24, 102, W - 130);
    g.drawImage(map, 0, head, W, H);
    // signature: a small India in the header, with the saved view outlined on it
    {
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
    let y = head + H + 26;
    if (cur) {
      const items = legendItems(cur.scale, cur.f),
        lw = Math.min(150, (W - 48) / items.length);
      items.forEach(([col, t], j) => {
        g.fillStyle = col;
        g.fillRect(24 + j * lw, y, lw - 4, 12);
        g.fillStyle = '#3f3f46';
        g.font = `12.5px ${sans}`;
        g.fillText(t, 24 + j * lw, y + 30, lw - 6);
      });
      y += 54;
    }
    g.fillStyle = '#63636b';
    g.font = `12.5px ${sans}`;
    g.fillText(`Sources: ${cur ? cur.src + '; ' : ''}Survey of India outline; heights, rivers, roads, railways, ports and airports as drawn on the map (Natural Earth, OurAirports and the map’s elevation grid).`, 24, y + 10, W - 230);
    const stamp = `Classic India · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    g.font = `600 12.5px ${sans}`;
    g.fillStyle = '#18181b';
    g.fillText(stamp, W - 24 - g.measureText(stamp).width, y + 10);
    c.toBlob(b => b && I.save(b, `${(cur ? 'india-' + cur.k : title).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-view.png`), 'image/png');
  }

  return { menu: MENU, set, current: () => cur?.k || null, linkState, goAt, saveView };
}
