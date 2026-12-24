// A full page for one state or Union Territory: what it is known for, where it ranks on everything, its money, land and
// neighbours. Pick one as "my state" and it is one tap away in Explore. The share card is a picture sized for chats.
import { fmt, esc } from '../core/stats.js';

const icon = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`,
  BACK = 'M15 5l-7 7 7 7',
  SHARE = 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6',
  SAVE = 'M12 4v11m0 0l-4-4m4 4l4-4M5 19h14',
  HOME = 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  TOPIC = { People: '#85498f', Money: '#33823f', Homes: '#a96a10', Land: '#865f3c' };

export function createPlace(app) {
  const d3 = window.d3,
    { D } = app,
    I = app.inspect,
    R = app.ranks,
    $ = id => document.getElementById(id);
  let page = null,
    now = 0,
    back = null;
  const feat = id => I.feat[0].get(id),
    neighbours = id => (I.facts(0, id)?.share || []).map(([n, km]) => [D.names.indexOf(n) + 1, km]).filter(q => q[0] > 0 && q[0] !== id && feat(q[0]));

  // the state among its neighbours, as a small drawing
  function shape(id, W, H, opt = {}) {
    const f = feat(id),
      pr = d3.geoMercator().fitExtent([[W * 0.12, H * 0.12], [W * 0.88, H * 0.88]], f),
      p = d3.geoPath(pr),
      near = [...I.feat[0].values()].filter(q => {
        if (q === f) return false;
        const b = p.bounds(q);
        return b[1][0] > 0 && b[0][0] < W && b[1][1] > 0 && b[0][1] < H;
      });
    return { f, p, near };
  }
  // islands too small to see at this size get a dot
  const specks = (f, p, least) => {
    const g = f.geometry,
      polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates,
      out = [];
    if (d3.sum(polys, c => Math.abs(d3.polygonArea(c[0].map(q => p.projection()(q))))) > least * least * 14) return out;
    for (const c of polys) {
      const [x, y] = p.centroid({ type: 'Polygon', coordinates: [c[0]] });
      if (Number.isFinite(x) && !out.some(q => Math.hypot(q[0] - x, q[1] - y) < least * 2.4)) out.push([x, y]);
    }
    return out;
  };
  function shapeSVG(id, W, H) {
    const { f, p, near } = shape(id, W, H),
      dots = specks(f, p, W / 60),
      r = d => d?.replace(/(\.\d)\d+/g, '$1');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Outline of ${esc(D.names[id - 1])}"><g fill="#e6e6ea" stroke="#fff" stroke-width="1.2">${near.map(q => `<path d="${r(p(q))}"/>`).join('')}</g><path d="${r(p(f))}" fill="#f0483e" stroke="#fff" stroke-width="1.6"/>${dots.map(q => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${(W / 60).toFixed(1)}" fill="#f0483e"/>`).join('')}</svg>`;
  }
  // a row of small ticks, lowest on the left, with this state picked out
  const strip = r => `<span class="pgst" style="--n:${r.of};--c:${TOPIC[r.g]}" aria-hidden="true"><i style="left:${((r.of - r.rank) / (r.of - 1)) * 100}%"></i></span>`;
  const row = r =>
    `<${r.map ? 'button' : 'div'} class="pgrow"${r.map ? ` data-map="${r.map}"` : ''}><span class="pgn">${esc(r.n)}</span><b>${esc(r.t)}</b><span class="pgr">${R.place(r)}</span>${strip(r)}${Number.isFinite(r.india) && !['pop', 'area'].includes(r.k) ? `<small>India ${esc(r.f(r.india))}</small>` : '<small></small>'}</${r.map ? 'button' : 'div'}>`;

  function html(id) {
    const n = D.names[id - 1],
      ut = app.vfacts.helpers().UTS.includes(n),
      cap = app.vfacts.capital(n),
      parts = app.vfacts.parts(id),
      rows = R.all(id),
      nb = neighbours(id),
      mine = R.home() === id,
      model = app.model.has(n),
      so = R.ends(id),
      quick = ['pop', 'epc', 'lit', 'area', 'fuel'].map(k => R.one(id, k)).filter(Boolean).slice(0, 4),
      sec = (h, body, k = '') => `<section class="pgsec"${k ? ` data-k="${k}"` : ''}><h2>${h}</h2>${body}</section>`;
    return `<header class="chtop pgtop"><button class="chbtn" id="pgBack" aria-label="Back to the map">${icon(BACK)}</button><label class="sr" for="pgSel">Choose a state or Union Territory</label><select id="pgSel">${D.names.map((q, i) => [q, i + 1]).sort((a, b) => a[0].localeCompare(b[0])).map(([q, i]) => `<option value="${i}"${i === id ? ' selected' : ''}>${esc(q)}</option>`).join('')}</select><span class="pgap"></span><button class="chbtn wide" id="pgLink" aria-label="Share">${icon(SHARE)}<span>Share</span></button></header>
    <div class="pgin">
      <div class="pghero"><div class="pgtxt"><p class="pgk">${mine ? 'Your state' : ut ? 'Union Territory' : 'State'}${cap ? ` · Capital: ${esc(cap[0])}` : ''}</p><h1>${esc(n)}</h1><p class="pgsay">${esc(R.known(id))}.</p>
        <div class="row"><button class="pill dark" id="pgCard">${icon(SAVE, 18)}Make a card to share</button><button class="pill" id="pgMine" aria-pressed="${mine}">${icon(HOME, 18)}<span>${mine ? 'This is my state' : 'Make this my state'}</span></button></div></div>
        <div class="pgmap">${shapeSVG(id, 420, 380)}</div></div>
      <div class="pgk4">${quick.map(r => `<div><b>${esc(r.t)}</b><span>${{ pop: 'people, 2026', epc: 'income per person', lit: 'of women can read', area: 'km² of land', fuel: 'of homes cook with clean fuel' }[r.k]}</span><em>${R.place(r)}</em></div>`).join('')}</div>
      ${so.length ? sec('Best and furthest behind', `<div class="pgso">${[0, 2].map(i => `<div><h3>${so[i][0]}</h3>${[so[i][1], so[i + 1][1]].map(r => `<p><b>${esc(r.say[0].toUpperCase() + r.say.slice(1))}</b><span>${esc(r.t)}</span><em>${R.place(r)}</em></p>`).join('')}</div>`).join('')}</div>`) : ''}
      ${sec('Where it ranks', `<p class="pgnote">Each line is every state and Union Territory, from lowest on the left to highest on the right. Tap one to see it on the map.</p>${['People', 'Money', 'Homes', 'Land'].map(g => { const l = rows.filter(r => r.g === g); return l.length ? `<h3 style="--c:${TOPIC[g]}">${g}</h3><div class="pgrows">${l.map(row).join('')}</div>` : ''; }).join('')}`, 'ranks')}
      ${sec('Money', parts.money, 'money')}
      ${nb.length ? sec('Next to', `<div class="pgnb">${nb.map(([k, km]) => `<button data-to="${k}">${shapeSVG(k, 90, 78)}<span><b>${esc(D.names[k - 1])}</b><small>${fmt(km < 5 ? Math.max(1, Math.round(km)) : Math.round(km / 5) * 5)} km of border</small></span></button>`).join('')}</div>`) : ''}
      ${sec('Land, rain and borders', `<div class="pg2"><div>${parts.land}</div><div>${parts.borders}</div></div>`, 'land')}
      <footer class="chend"><h2>Keep going</h2><div class="row"><button class="pill dark" data-do="map">See it on the map</button><button class="pill" data-do="cmp">Compare</button><button class="pill" data-do="3d">See in 3D</button>${model ? '<button class="pill" data-do="paper">See it in paper</button>' : ''}${app.farm.has(n) ? '<button class="pill" data-do="farm">My farm: crops and prices</button>' : ''}<button class="pill" data-do="focus">Show only this on the map</button></div>
      <p class="note">People: official projection for July 2026. Homes, reading, school and internet: National Family Health Survey, 2019–21; reading, school and internet are for women aged 15 to 49. Money: RBI Handbook of Statistics 2025-26. Land and borders are measured on this map.</p></footer>
    </div>`;
  }
  async function open(id) {
    const first = !page;
    if (first) {
      back = document.activeElement;
      document.body.insertAdjacentHTML('beforeend', '<div class="studio chpage pgpage" id="pgPage" role="dialog" aria-modal="true" aria-label="State page"></div>');
      page = $('pgPage');
      page.innerHTML = '<p class="chload" role="status"><span class="spin" aria-hidden="true"></span>Opening…</p>';
    }
    const el = page;
    await R.load();
    if (page !== el || !feat(id)) return;
    now = id;
    page.setAttribute('aria-label', D.names[id - 1]);
    page.innerHTML = html(id);
    page.scrollTop = 0;
    bind(id);
    app.share.set({ place: id });
    (first ? $('pgBack') : $('pgSel')).focus({ preventScroll: true, focusVisible: false });
  }
  function bind(id) {
    $('pgBack').onclick = () => close();
    $('pgSel').onchange = e => open(+e.target.value);
    $('pgLink').onclick = e => app.share.copy({ place: id }, e.currentTarget.querySelector('span'));
    $('pgMine').onclick = () => {
      const on = R.home() !== id;
      R.setHome(on ? id : 0);
      $('pgMine').setAttribute('aria-pressed', String(on));
      $('pgMine').querySelector('span').textContent = on ? 'This is my state' : 'Make this my state';
      page.querySelector('.pgk').textContent = page.querySelector('.pgk').textContent.replace(/^[^·]+/, (on ? 'Your state' : app.vfacts.helpers().UTS.includes(D.names[id - 1]) ? 'Union Territory' : 'State') + (page.querySelector('.pgk').textContent.includes('·') ? ' ' : ''));
    };
    $('pgCard').onclick = e => card(id, e.currentTarget);
    page.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.to) return open(+b.dataset.to);
      if (b.dataset.map) {
        close();
        app.setMode?.('explore');
        I.deselect?.();
        return app.mapplus.set(b.dataset.map);
      }
      const d = b.dataset.do;
      if (!d) return;
      close();
      if (d === 'map') return app.goState(id);
      if (d === 'cmp') return app.vfacts.compareWith(id);
      if (d === 'farm') return app.farm.open(app.farm.at(D.names[id - 1]));
      if (d === '3d') return app.alt.show('relief', true, id);
      if (d === 'paper') return app.model.open(app.model.has(D.names[id - 1]));
      if (d === 'focus') return app.regions.spotlight(id);
    };
  }
  function close() {
    page?.remove();
    page = null;
    now = 0;
    app.share.set(null);
    back?.isConnected && back.focus?.({ preventScroll: true });
  }
  addEventListener(
    'keydown',
    e => {
      if (!page) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        if ($('pgPic')) return shut();
        return close();
      }
      if (e.key !== 'Tab') return e.stopPropagation();
      const root = $('pgPic') || page,
        f = [...root.querySelectorAll('button,select,summary')].filter(x => x.offsetParent && !x.disabled),
        a = document.activeElement;
      if (f.length && (!root.contains(a) || (e.shiftKey ? a === f[0] : a === f.at(-1)))) {
        e.preventDefault();
        (e.shiftKey ? f.at(-1) : f[0]).focus();
      }
    },
    true,
  );

  // ---------- the card: 1080 × 1350, readable in a chat
  function draw(id) {
    const W = 1080,
      H = 1350,
      cv = document.createElement('canvas'),
      g = cv.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, Helvetica, Arial, sans-serif',
      n = D.names[id - 1],
      wrap = (t, w) => {
        const out = [''];
        for (const q of t.split(' ')) (g.measureText((out.at(-1) + ' ' + q).trim()).width > w && out.at(-1) ? out.push(q) : (out[out.length - 1] = (out.at(-1) + ' ' + q).trim()));
        return out;
      };
    cv.width = W;
    cv.height = H;
    g.fillStyle = '#f7f7f8';
    g.fillRect(0, 0, W, H);
    // the shape, on the right
    const MW = 1080,
      MH = 600,
      pr = d3.geoMercator().fitExtent([[W * 0.5, 70], [W - 70, MH - 60]], feat(id)),
      p = d3.geoPath(pr, g);
    g.save();
    g.beginPath();
    g.rect(0, 0, MW, MH);
    g.clip();
    for (const q of I.feat[0].values()) {
      if (q === feat(id)) continue;
      g.beginPath();
      p(q);
      g.fillStyle = '#e8e9ec';
      g.fill();
      g.strokeStyle = '#f7f7f8';
      g.lineWidth = 2.5;
      g.stroke();
    }
    const fade = g.createLinearGradient(0, 0, W * 0.62, 0);
    fade.addColorStop(0, '#f7f7f8');
    fade.addColorStop(0.62, 'rgba(247,247,248,.94)');
    fade.addColorStop(1, 'rgba(247,247,248,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, W, MH);
    const low = g.createLinearGradient(0, MH - 150, 0, MH);
    low.addColorStop(0, 'rgba(247,247,248,0)');
    low.addColorStop(1, '#f7f7f8');
    g.fillStyle = low;
    g.fillRect(0, MH - 150, W, 150);
    g.beginPath();
    p(feat(id));
    g.fillStyle = '#f0483e';
    g.shadowColor = 'rgba(24,24,27,.22)';
    g.shadowBlur = 26;
    g.shadowOffsetY = 10;
    g.fill();
    for (const q of specks(feat(id), p, 11)) {
      g.beginPath();
      g.arc(q[0], q[1], 11, 0, 7);
      g.fill();
    }
    g.restore();
    // words
    g.fillStyle = '#63636b';
    g.font = `500 32px ${sans}`;
    g.fillText(R.home() === id ? 'My state' : 'Meet', 70, 118);
    g.fillStyle = '#111113';
    let fs = 104,
      lines;
    do {
      g.font = `600 ${fs}px ${serif}`;
      lines = wrap(n, W * 0.5);
      fs -= 6;
    } while ((lines.length > 3 || lines.some(l => g.measureText(l).width > W * 0.54)) && fs > 50);
    let y = 118 + fs + 14;
    for (const l of lines) (g.fillText(l, 66, y), (y += fs * 0.98));
    g.font = `500 44px ${serif}`;
    y = Math.max(y + 26, 604);
    const say = wrap(R.known(id) + '.', W - 140);
    g.fillStyle = '#3f3f46';
    for (const l of say) (g.fillText(l, 70, y), (y += 54));
    // four figures
    y = Math.max(y, 690);
    const rows = ['pop', 'epc', 'lit', 'fuel', 'dens', 'area', 'toilet'].map(k => R.one(id, k))
        .filter(Boolean)
        .slice(0, 6),
      name = { pop: 'people in 2026', epc: 'income per person', lit: 'of women can read', fuel: 'of homes cook with clean fuel', dens: 'people per km²', area: 'km² of land', toilet: 'of homes have a good toilet' },
      cw = (W - 140 - 24) / 2,
      ch = 150;
    rows.forEach((r, i) => {
      const x = 70 + (i % 2) * (cw + 24),
        yy = y + ((i / 2) | 0) * (ch + 20);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(x, yy, cw, ch, 24);
      g.fill();
      g.fillStyle = '#111113';
      g.font = `700 50px ${sans}`;
      g.fillText(r.t, x + 30, yy + 60);
      g.fillStyle = '#63636b';
      g.font = `400 27px ${sans}`;
      g.fillText(name[r.k], x + 30, yy + 97);
      g.fillStyle = TOPIC[r.g];
      g.font = `650 27px ${sans}`;
      g.fillText(r.rank === 1 ? 'Highest in India' : r.rank === r.of ? 'Lowest in India' : `${R.ord(r.rank)} of ${r.of}`, x + 30, yy + 133);
    });
    // foot
    g.fillStyle = '#111113';
    g.font = `600 48px ${serif}`;
    g.fillText('Classic India', 70, H - 72);
    g.fillStyle = '#63636b';
    g.font = `400 25px ${sans}`;
    g.fillText(/github\.io$/.test(location.host) ? location.host + location.pathname.replace(/\/(index\.html)?$/, '') : 'See India clearly', 70, H - 36);
    g.textAlign = 'right';
    g.font = `600 32px ${sans}`;
    g.fillStyle = '#111113';
    g.fillText('Which one is yours?', W - 70, H - 60);
    return cv;
  }
  const shut = () => {
    $('pgPic')?.remove();
    $('pgCard')?.focus({ preventScroll: true });
  };
  async function card(id) {
    // every weight the card uses, or the first one drawn falls back to another face
    await Promise.all(['500 44px "EB Garamond"', '600 90px "EB Garamond"', '400 27px Inter', '500 32px Inter', '600 32px Inter', '700 50px Inter']
      .map(f => document.fonts?.load?.(f, 'Aa ₹1²').catch(() => {})));
    const cv = draw(id),
      blob = await new Promise(r => cv.toBlob(r, 'image/png')),
      n = D.names[id - 1],
      name = `${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-classic-india.png`,
      file = new File([blob], name, { type: 'image/png' }),
      can = !!navigator.canShare?.({ files: [file] });
    if (!page) return;
    const url = URL.createObjectURL(blob);
    page.insertAdjacentHTML('beforeend', `<div class="pgpic" id="pgPic" role="dialog" aria-modal="true" aria-label="Your card"><div><img src="${url}" alt="A card for ${esc(n)}: ${esc(R.known(id))}" width="1080" height="1350"><div class="row">${can ? `<button class="pill dark" data-c="send">${icon(SHARE, 18)}Send</button>` : ''}<button class="pill${can ? '' : ' dark'}" data-c="save">${icon(SAVE, 18)}Save the picture</button><button class="pill" data-c="shut">Close</button></div></div></div>`);
    const el = $('pgPic');
    el.querySelector('button').focus({ preventScroll: true });
    el.onclick = async e => {
      e.stopPropagation();
      const k = e.target.closest('[data-c]')?.dataset.c;
      if (k === 'save') I.save(blob, name);
      else if (k === 'send') navigator.share({ files: [file], text: `${n}: ${R.known(id)}.` }).catch(() => {});
      else if (k === 'shut' || e.target === el) (shut(), URL.revokeObjectURL(url));
    };
  }
  return { open, close, isOpen: () => !!page, current: () => now, shapeSVG, draw };
}
