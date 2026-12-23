// Regions and the state spotlight.
//   Regions: ready-made groups (Seven Sisters, the Northeast, the zonal councils, ...) or your own, drawn together with their
//   outer border, a card of totals (area, borders, people), a merge animation and, for the Northeast, a short tour.
//   Spotlight: one state as its own canvas - the rest of India fades back - with its own ridgelines, raised model,
//   district mosaic and a one-page poster plate.
import { fmt, esc } from '../core/stats.js';

export function createRegions(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, topo } = app,
    $ = id => document.getElementById(id),
    V = app.vfacts,
    H = () => V.helpers();
  const idOf = n => D.names.indexOf(n) + 1,
    nm = id => D.names[id - 1];
  const ZONE = 'Zonal councils (Ministry of Home Affairs)';
  const GROUPS = [
    {
      key: 'seven-sisters',
      n: 'Seven Sisters',
      sub: 'The seven northeastern states',
      s: ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Tripura'],
    },
    {
      key: 'northeast',
      n: 'The Northeast',
      sub: 'Seven Sisters and Sikkim',
      s: ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Tripura', 'Sikkim'],
    },
    {
      key: 'south',
      n: 'South India',
      sub: 'Five southern states and three territories',
      s: ['Andhra Pradesh', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana', 'Puducherry', 'Lakshadweep', 'Andaman & Nicobar'],
    },
    {
      key: 'himalayan',
      n: 'Along the Himalaya',
      sub: 'States and territories on the main range',
      s: ['Ladakh', 'Jammu & Kashmir', 'Himachal Pradesh', 'Uttarakhand', 'Sikkim', 'Arunachal Pradesh'],
    },
    {
      key: 'ghats',
      n: 'Western Ghats states',
      sub: 'The six states the Ghats run through',
      s: ['Gujarat', 'Maharashtra', 'Goa', 'Karnataka', 'Kerala', 'Tamil Nadu'],
    },
    { key: 'coastal', n: 'Coastal states', sub: 'Every state and territory with a sea coast', s: null },
    {
      key: 'zone-north',
      n: 'Northern zone',
      sub: ZONE,
      s: ['Haryana', 'Himachal Pradesh', 'Punjab', 'Rajasthan', 'Delhi', 'Chandigarh', 'Jammu & Kashmir', 'Ladakh'],
    },
    { key: 'zone-central', n: 'Central zone', sub: ZONE, s: ['Chhattisgarh', 'Uttarakhand', 'Uttar Pradesh', 'Madhya Pradesh'] },
    { key: 'zone-east', n: 'Eastern zone', sub: ZONE, s: ['Bihar', 'Jharkhand', 'Odisha', 'West Bengal'] },
    { key: 'zone-west', n: 'Western zone', sub: ZONE, s: ['Goa', 'Gujarat', 'Maharashtra', 'Dadra and Nagar Haveli and Daman and Diu'] },
    {
      key: 'zone-south',
      n: 'Southern zone',
      sub: ZONE,
      s: ['Andhra Pradesh', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana', 'Puducherry'],
    },
  ];
  let cur = null,
    build = false,
    mine = new Set(),
    tourT = null;
  const untour = () => {
    if (tourT) {
      I.terrain.set(tourT);
      tourT = null;
    }
  };
  const coastal = () => [...I.feat[0].keys()].filter(id => (I.facts(0, id)?.coast || 0) > 5).map(nm);
  const idsOf = g => (g.s || coastal()).map(idOf).filter(id => I.feat[0].get(id));

  // ---- the numbers for a group
  function stats(ids) {
    const S = new Set(ids),
      U = topo.users('states'),
      byId = g => g.properties.id;
    let inner = 0,
      coast = 0,
      abroad = 0,
      rest = 0;
    const outline = [];
    for (const [k, gs] of U) {
      const a = gs[0],
        b = gs[1] || gs[0],
        ia = S.has(byId(a)),
        ib = S.has(byId(b));
      if (!ia && !ib) continue;
      const len = I.geoLen(topo.A[k]);
      if (ia && ib && a !== b) {
        inner += len;
        continue;
      }
      outline.push(topo.A[k]);
      if (a === b) {
        const sh = I.seaShare(topo.A[k]);
        coast += len * sh;
        abroad += len * (1 - sh);
      } else rest += len;
    }
    const h = H(),
      ss = h.stateStats(),
      area = d3.sum(ids, id => ss.get(id).area),
      pop = h.CEN ? d3.sum(ids, id => h.CEN.s.get(id)?.pop || 0) : 0;
    const ctry = new Map();
    for (const id of ids) for (const [c, v] of h.F2?.stateCountries?.[nm(id)] || []) ctry.set(c, (ctry.get(c) || 0) + v);
    const best = h.PLACES.reduce((m, q) => (Math.abs(Math.log(q[1] / area)) < Math.abs(Math.log(m[1] / area)) ? q : m));
    // foreign border from the measured country lengths; the sea share of a line is only a guide near deltas and islands
    const outer = coast + abroad,
      cs = Math.min(
        outer,
        d3.sum(ids, id => ((I.facts(0, id)?.coast || 0) > 5 ? I.facts(0, id).coast : 0)),
      );
    coast = cs;
    abroad = outer - cs;
    if (!ctry.size) {
      coast = outer;
      abroad = 0;
    }
    return {
      area,
      pop,
      coast,
      abroad,
      rest,
      inner,
      outline,
      ctry: [...ctry].sort((a, b) => b[1] - a[1]),
      best,
      total: coast + abroad + rest,
    };
  }

  // ---- showing a group
  async function show(g) {
    await app.vfacts.preload();
    await app.sr.load(0);
    cur = g;
    untour();
    const ids = idsOf(g),
      st = stats(ids);
    app.alt.mode?.() !== 'map' && app.alt.show('map');
    I.setSpot(null);
    I.deselect();
    I.setRegion({ ids, rings: st.outline });
    card(g, ids, st);
    requestAnimationFrame(() => fit(ids));
    app.share?.set({ region: g.key });
    app.alt.setRegion?.(new Set(ids));
  }
  function fit(ids) {
    const fs = ids.map(id => I.feat[0].get(id));
    const b = d3.geoBounds({ type: 'FeatureCollection', features: fs });
    I.fitBounds(b[0][0], b[0][1], b[1][0], b[1][1], 0.12);
  }
  const r5 = v => fmt(Math.round(v / 10) * 10);
  function card(g, ids, st) {
    const rp = $('rp'),
      info = I.info,
      h = H(),
      pc = v => Math.round((v / (st.total || 1)) * 100),
      ne = g.key === 'seven-sisters' || g.key === 'northeast',
      gap = ne ? h.compute().gap : null;
    rp.hidden = false;
    app.layoutChanged?.();
    info.innerHTML = `<p class="where">${esc(g.sub)}</p><h3>${esc(g.n)}</h3><div class="chips">${ids.map(id => `<span>${esc(nm(id))}</span>`).join('')}</div>
      <div class="kpis"><div><b>${fmt(Math.round(st.area / 1000) * 1000)}</b><span>km² of land</span></div><div><b>${st.pop ? (st.pop / 1e6).toFixed(st.pop < 1e7 ? 1 : 0) + ' m' : '—'}</b><span>people (2011)</span></div><div><b>${ids.length}</b><span>states and UTs</span></div></div>
      <dl><dt>Size</dt><dd>${((st.area / h.TOTAL) * 100).toFixed(1)}% of India <small>(about ${st.area > st.best[1] * 1.08 ? (st.area / st.best[1]).toFixed(1) + '×' : st.area < st.best[1] * 0.92 ? Math.round((st.area / st.best[1]) * 100) + '% of' : 'the size of'} ${esc(st.best[0])})</small></dd>
        <dt>Outer border</dt><dd>${r5(st.total)} km</dd>${st.abroad > 5 ? `<dt>With other countries</dt><dd>${r5(st.abroad)} km <small>(${pc(st.abroad)}%)</small></dd>` : ''}${st.coast > 5 ? `<dt>Coast</dt><dd>${r5(st.coast)} km <small>(${pc(st.coast)}%)</small></dd>` : ''}<dt>With the rest of India</dt><dd>${r5(st.rest)} km <small>(${pc(st.rest)}%)</small></dd>
        ${st.ctry.length ? `<dt>Countries</dt><dd>${st.ctry.map(([c]) => esc(c)).join(', ')}</dd>` : ''}</dl>
      ${ne && gap ? `<p class="note" style="margin-top:0">Only ${pc(st.rest)}% of the outer border touches the rest of India: the Northeast is joined to it through the Siliguri corridor, about ${Math.round(gap.d)} km wide at its narrowest on this map.</p>` : ''}
      <div class="row"><button class="pill dark" id="rgMerge">Bring together</button>${ne ? '<button class="pill" id="rgTour">Take the tour</button>' : ''}<button class="pill" id="rgHex">In hex tiles</button><button class="pill" id="rgLink">Copy link</button>${g.key !== 'mine' ? '<button class="pill" id="rgCmp">Compare</button>' : ''}</div>
      <div id="rgTourBox"></div><p class="note">Areas and border lengths are measured on this map’s simplified lines; people from the 2011 Census.</p>`;
    $('rgMerge').onclick = () => merge(ids, st);
    $('rgCmp') &&
      ($('rgCmp').onclick = () => {
        clear();
        $('rp').hidden = true;
        app.layoutChanged?.();
        app.setMode?.('tools');
        app.vfacts.compareWith('g:' + g.key);
      });
    $('rgHex').onclick = () => {
      app.alt.setMetric('area');
      app.alt.show('hex', true);
    };
    $('rgLink').onclick = () => app.share?.copy({ region: g.key }, $('rgLink'));
    $('rgTour') && ($('rgTour').onclick = () => tour(ids, st, 0));
  }
  // ---- merge: the states drift apart, then close up into one region
  async function merge(ids, st) {
    const svgEl = $('altSvg');
    if (!svgEl || app.alt.mode() !== 'map') return;
    const t = I.t(),
      sx = lo => t.x + t.k * I.wx(lo),
      sy = la => t.y + t.k * I.wz(la),
      reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const P = rings => rings.map(r => 'M' + r.map(([lo, la]) => `${sx(lo).toFixed(1)},${sy(la).toFixed(1)}`).join('L') + 'Z').join(''),
      all = ids.map(id => I.feat[0].get(id));
    const c0 = d3.geoCentroid({ type: 'FeatureCollection', features: all }),
      C = [sx(c0[0]), sy(c0[1])],
      svg = d3.select(svgEl),
      box = $('insp').getBoundingClientRect();
    svg
      .attr('width', box.width)
      .attr('height', box.height)
      .attr('viewBox', `0 0 ${box.width} ${box.height}`)
      .style('display', null)
      .style('opacity', 1)
      .classed('ghost', true);
    svg.select('.altbg').attr('fill', 'none');
    const g = svg.append('g').attr('class', 'mergeg'),
      cols = ['#b4432a', '#2a64a8', '#2e7d4f', '#8a4f9e', '#b07408', '#0a95a0', '#c2185b'];
    ids.forEach((id, i) => {
      const f = I.feat[0].get(id),
        gm = f.geometry,
        rings = (gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates).flat(),
        c = d3.geoCentroid(f),
        v = [sx(c[0]) - C[0], sy(c[1]) - C[1]],
        L = Math.hypot(...v) || 1;
      g.append('path')
        .attr('d', P(rings))
        .attr('fill', cols[i % cols.length])
        .attr('fill-opacity', 0.5)
        .attr('stroke', '#fff')
        .attr('stroke-width', 1.2)
        .attr('fill-rule', 'evenodd')
        .transition()
        .duration(reduced ? 0 : 700)
        .ease(d3.easeCubicOut)
        .attr('transform', `translate(${(v[0] / L) * 22},${(v[1] / L) * 22})`)
        .transition()
        .delay(250)
        .duration(reduced ? 0 : 900)
        .ease(d3.easeCubicInOut)
        .attr('transform', 'translate(0,0)')
        .attr('fill', '#b4432a')
        .attr('fill-opacity', 0.32)
        .attr('stroke-opacity', 0);
    });
    g.append('path')
      .attr('d', st.outline.map(r => 'M' + r.map(([lo, la]) => `${sx(lo).toFixed(1)},${sy(la).toFixed(1)}`).join('L')).join(''))
      .attr('fill', 'none')
      .attr('stroke', '#2b2620')
      .attr('stroke-width', 2.6)
      .attr('opacity', 0)
      .transition()
      .delay(reduced ? 0 : 1700)
      .duration(500)
      .attr('opacity', 1);
    await new Promise(r => setTimeout(r, reduced ? 300 : 3400));
    g.transition()
      .duration(500)
      .style('opacity', 0)
      .remove()
      .on('end', () => {
        if (app.alt.mode() === 'map') {
          svg.style('display', 'none').classed('ghost', false);
          svg.select('.altbg').attr('fill', '#f1ece2');
        }
      });
  }
  // ---- the Northeast tour: five steps, each redrawing the map
  function tour(ids, st, k) {
    const h = H(),
      f = h.compute(),
      F2 = h.F2,
      steps = [
        [
          `${ids.length === 8 ? 'Eight' : 'Seven'} states, one corner`,
          `Together about ${fmt(Math.round(st.area / 1000) * 1000)} km², about ${((st.area / h.TOTAL) * 100).toFixed(0)}% of India, home to ${st.pop ? (st.pop / 1e6).toFixed(0) + ' million' : 'millions of'} people in 2011.`,
          () => {
            I.setMarks(null);
            fit(ids);
          },
        ],
        [
          'The narrow link',
          `The only land link to the rest of India is the Siliguri corridor in West Bengal, about ${Math.round(f.gap.d)} km wide at its narrowest here, between Nepal and Bangladesh.`,
          () => {
            I.setMarks({ gap: [f.gap.a, f.gap.b], text: [[...f.gap.a, `${Math.round(f.gap.d)} km`, '#b4432a']] });
            I.fitBounds(86, 24.5, 90.5, 28, 0.05);
          },
        ],
        [
          'Four countries around',
          `Most of the outer border is with other countries: ${st.ctry.map(([c, v]) => `${c} about ${fmt(Math.round(v / 10) * 10)} km`).join(', ')} (measured on this map).`,
          () => {
            const pal = { China: '#c2185b', Bhutan: '#0a95a0', Myanmar: '#8a4f9e', Bangladesh: '#b07408', Nepal: '#2a64a8' };
            /* validated all-pairs, colour-blind safe on paper */ I.setMarks({
              paths: (F2?.neighbours || [])
                .filter(n => st.ctry.some(([c]) => c === n.n))
                .map(n => ({ rings: n.lines, color: pal[n.n] || '#2b2620', w: 2.6 })),
              legend: st.ctry.map(([c]) => [pal[c] || '#2b2620', c]),
            });
            fit(ids);
          },
        ],
        [
          'The Brahmaputra',
          'The river enters from Tibet as the Siang, runs the length of the Assam valley and leaves for Bangladesh. Most of the region drains into it.',
          () => {
            I.setMarks({
              paths: [
                {
                  rings: (D.rivers || []).filter(r => ['Yarlung Tsangpo', 'Siang', 'Brahmaputra'].includes(r.n)).map(r => r.p),
                  color: '#1d6fb8',
                  w: 3.4,
                },
              ],
              legend: [['#1d6fb8', 'Brahmaputra']],
            });
            fit(ids);
          },
        ],
        [
          'Hills around a valley',
          'Height colours show the flat Assam valley ringed by hills: the Himalaya to the north, the Patkai and Naga hills to the east and the Meghalaya plateau to the south.',
          () => {
            I.setMarks(null);
            tourT ??= I.terrain.state.style || 'soft';
            I.terrain.set('tints');
            fit(ids);
          },
        ],
      ];
    const s = steps[k];
    s[2]();
    $('rgTourBox').innerHTML =
      `<div class="tour"><p class="sk">${k + 1} / ${steps.length}</p><h4>${esc(s[0])}</h4><p>${esc(s[1])}</p><div class="row"><button class="pill" id="tPrev"${k ? '' : ' disabled'}>‹ Back</button><button class="pill dark" id="tNext">${k < steps.length - 1 ? 'Next ›' : 'Finish'}</button></div></div>`;
    $('tPrev').onclick = () => tour(ids, st, k - 1);
    $('tNext').onclick = () => {
      if (k < steps.length - 1) tour(ids, st, k + 1);
      else {
        $('rgTourBox').innerHTML = '';
        I.setMarks(null);
        untour();
        fit(ids);
      }
    };
  }
  // ---- make your own: tap states to add or remove
  function startBuild() {
    untour();
    build = true;
    mine = new Set();
    cur = { key: 'mine', n: 'Your region', sub: 'Tap states on the map to add or remove them', s: [] };
    I.deselect();
    I.setSpot(null);
    refreshMine();
    I.setCursor('copy');
  }
  function refreshMine() {
    const ids = [...mine];
    I.setRegion(ids.length ? { ids, rings: stats(ids).outline } : null);
    const rp = $('rp');
    rp.hidden = false;
    app.layoutChanged?.();
    if (!ids.length) {
      I.info.innerHTML = `<p class="where">Make your own region</p><h3>Tap states</h3><p class="note" style="margin-top:0">Tap any state on the map to add it; tap again to take it out.</p><div class="row"><button class="pill" id="rgDone">Done</button></div>`;
      $('rgDone').onclick = endBuild;
      return;
    }
    const g = { key: 'mine', n: 'Your region', sub: 'Tap states to add or remove them', s: ids.map(nm) };
    card(g, ids, stats(ids));
    const row = I.info.querySelector('.row');
    row.insertAdjacentHTML('afterbegin', '<button class="pill" id="rgDone">Done</button>');
    $('rgDone').onclick = endBuild;
    $('rgLink')?.remove();
  }
  function endBuild() {
    build = false;
    I.setCursor('');
  }
  function mapClick(p) {
    if (!build) return false;
    if (p.id && !p.lay) {
      mine.has(p.id) ? mine.delete(p.id) : mine.add(p.id);
      refreshMine();
    }
    return true;
  }
  function clear() {
    untour();
    cur = null;
    build = false;
    I.setRegion(null);
    I.setCursor('');
    app.alt.setRegion?.(null);
  }

  // ---- spotlight: one state as its own canvas
  function spotlight(id) {
    if (I.spot() === id) {
      I.setSpot(null);
      I.deselect();
      I.home();
      return;
    }
    clear();
    I.setSpot(id);
    I.select({ lay: 0, id });
    I.zoomFeat(I.feat[0].get(id));
  }
  const MOSAIC = [
    ['lit', 'Can read and write', 'blue'],
    ['sex', 'Women per 1,000 men', ''],
    ['toilet', 'Toilet at home', 'blue'],
    ['elec', 'Electric light', 'green'],
    ['density', 'People per km²', 'terra'],
  ];
  // the spotlight box: this state's share of India, what its income is made of, and tools that work on it alone
  function spotHTML(id) {
    const nm = app.D.names[id - 1],
      h = H(),
      cen = h.CEN?.s.get(id),
      all = h.CEN?.all,
      ec = app.econ?.ready() ? app.econ.stat(nm) : null,
      land = I.facts(0, id)?.area,
      sdpAll = ec ? [...app.econ.values('esdp').values()].reduce((a, b) => a + b, 0) : 0,
      pc = v => (v < 10 ? v.toFixed(1) : Math.round(v)) + '%',
      shares = [
        land && h.TOTAL ? ['land', (land / h.TOTAL) * 100] : null,
        cen && all ? ['people (2011)', (cen.pop / all.pop) * 100] : null,
        ec && sdpAll ? [`income (${app.econ.fy(ec.y)})`, (ec.sdp / sdpAll) * 100] : null,
      ].filter(Boolean),
      mx = Math.max(...shares.map(q => q[1]), 1),
      mix = ec && Number.isFinite(ec.svc) ? [['Services', ec.svc, '#0a95a0'], ['Industry', ec.ind, '#b07408'], ['Farming', ec.farm, '#8a4f9e']] : null;
    return `<div class="spotbox"><p class="sub">Spotlight on ${esc(nm)}</p>
      ${shares.length ? `<p class="spq">Its share of India</p><div class="bars spsh">${shares.map(([k, v]) => `<div><span>${esc(k)}</span><s style="width:${Math.max(2, (v / mx) * 100)}%"></s><b>${pc(v)}</b></div>`).join('')}</div>` : ''}
      ${mix ? `<p class="spq">What its income is made of</p><div class="spmix" role="img" aria-label="${mix.map(([k, v]) => `${k} ${Math.round(v)}%`).join(', ')}">${mix.map(([k, v, c]) => `<i style="flex:${v};background:${c}"></i>`).join('')}</div><p class="spmixl">${mix.map(([k, v, c]) => `<span><i style="background:${c}"></i>${k} ${Math.round(v)}%</span>`).join('')}</p>` : ''}
      <p class="spq">Tools for ${esc(nm)} alone</p><div class="row sptools"><button class="pill" id="spRelief">See in 3D</button><button class="pill" id="spRidge">Ridgelines</button><button class="pill" id="spNb">Compare with neighbours</button><button class="pill" id="spPoster">State poster</button></div>
      <label class="tlbl" for="spMos">Colour its districts by (2011)</label><select id="spMos"><option value="">Choose a measure…</option>${MOSAIC.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select><div id="spBars"></div></div>`;
  }
  function bindSpot(id) {
    $('spRidge') && ($('spRidge').onclick = () => app.alt.show('ridge', true, id));
    $('spRaised') && ($('spRaised').onclick = () => app.alt.show('raised', true, id));
    $('spRelief') && ($('spRelief').onclick = () => app.alt.show('relief', true, id));
    $('spNb') &&
      ($('spNb').onclick = () => {
        const nb = (I.facts(0, id)?.share || [])
          .map(([n]) => app.D.names.indexOf(n) + 1)
          .filter(k => k > 0 && (I.facts(0, k)?.area || 0) > 3000)
          .slice(0, 3);
        I.setSpot(null);
        app.vfacts.compareWith(id, [id, ...nb]);
      });
    $('spPoster') &&
      ($('spPoster').onclick = () => {
        $('iPoster').click();
        const b = document.querySelector('#pStyle [data-st=plate]');
        b?.click();
      });
    $('spMos') &&
      ($('spMos').onchange = async e => {
        const k = e.target.value;
        if (!k) {
          I.setMarks(null);
          return;
        }
        const m = MOSAIC.find(x => x[0] === k),
          dens = k === 'density',
          h = H();
        const r = await h.choro(k, {
          state: id,
          hue: m[2] || 'terra',
          title: `${m[1]}, 2011`,
          fmt: dens ? v => fmt(Math.round(v / 10) * 10) : k === 'sex' ? v => String(Math.round(v)) : undefined,
        });
        if (!r) return;
        const top = [...r.vals].sort((a, b) => b[1] - a[1]),
          mx = top[0]?.[1] || 1,
          f = dens ? v => fmt(Math.round(v)) : k === 'sex' ? v => String(Math.round(v)) : v => v.toFixed(0) + '%';
        $('spBars').innerHTML =
          `<div class="bars">${top.map(([d, v]) => `<div><span>${esc(app.X.districts[d - 1][0])}</span><s style="width:${Math.max(3, (v / mx) * 100)}%;background:${r.col(v)}"></s><b>${f(v)}</b></div>`).join('')}</div>`;
      });
  }

  // ---- the state plate: a one-page poster with the map, the numbers, a height curve and a locator
  function plateSVG(W, H2, id, title, sub) {
    const h = H(),
      f = I.feat[0].get(id),
      F = I.facts(0, id),
      s = h.stateStats().get(id),
      name = nm(id),
      cap = h.CAP[name],
      cen = h.CEN?.s.get(id),
      sc = W / 842;
    const mx = 30 * sc,
      mapW = W * 0.62,
      mw = mapW - mx,
      top = H2 * 0.12,
      mapH = H2 - top - 60 * sc,
      [[a, b], [c, d]] = d3.geoBounds(f),
      x0 = I.wx(a),
      x1 = I.wx(c),
      z0 = I.wz(d),
      z1 = I.wz(b),
      k = Math.min((mw - 40 * sc) / (x1 - x0), (mapH - 40 * sc) / (z1 - z0));
    const T = { k, x: mw / 2 - (k * (x0 + x1)) / 2, y: mapH / 2 - (k * (z0 + z1)) / 2 };
    const inner = I.svgOf(T, mw, mapH, '', { focus: id })
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>\s*$/, '');
    const col = mapW + 24 * sc,
      cw = W - col - 36 * sc,
      row = (k2, v2, y) =>
        `<text x="${col}" y="${y}" font-family="Inter,sans-serif" font-size="${8.5 * sc}" fill="#6b6153">${esc(k2)}</text><text x="${W - 36 * sc}" y="${y}" text-anchor="end" font-family="Inter,sans-serif" font-weight="600" font-size="${9.5 * sc}" fill="#2b2620">${esc(v2)}</text>`;
    const rows = [
      ['Capital', cap?.[0] || '—'],
      ['Area', `${fmt(Math.round(F.area / 100) * 100)} km²`],
      ['Size rank', `${h.ord(s.rankA)} of ${h.stateStats().n}`],
      ['Border all round', `${fmt(Math.round(F.total / 10) * 10)} km`],
      ['Coast', F.coast > 1 ? `${fmt(Math.round(F.coast / 10) * 10)} km` : 'none'],
      ['Neighbouring states', String(F.share.length)],
      ['Other countries', (h.F2?.stateCountries?.[name] || []).map(x => x[0]).join(', ') || 'none'],
      ['Average height', `${fmt(Math.round(s.mean))} m`],
      ['Highest ground', `${fmt(Math.round(s.max / 10) * 10)} m (9 km avg.)`],
      ...(cen
        ? [
            ['People (2011)', `${(cen.pop / 1e6).toFixed(cen.pop < 1e7 ? 2 : 1)} million`],
            ['Can read and write', `${Math.round(h.RATE.lit(cen))}% (all ages)`],
            ['Women per 1,000 men', String(Math.round(h.RATE.sex(cen)))],
          ]
        : []),
    ];
    let y = top + 24 * sc,
      body = rows
        .map(([k2, v2]) => {
          const out =
            row(k2, v2, y) +
            `<line x1="${col}" x2="${W - 36 * sc}" y1="${y + 6 * sc}" y2="${y + 6 * sc}" stroke="#e3dccd" stroke-width="${0.6 * sc}"/>`;
          y += 21 * sc;
          return out;
        })
        .join('');
    // height curve
    const hc = h.hypso(id),
      cx = d3.scaleLinear([0, 100], [col, W - 36 * sc]),
      cyTop = y + 34 * sc,
      chH = 110 * sc,
      cy = d3.scaleLinear([0, d3.max(hc, q => q[1]) * 1.05 || 100], [cyTop + chH, cyTop]).nice(),
      thin = hc.filter((_, i) => i % Math.max(1, (hc.length / 200) | 0) === 0);
    body +=
      `<text x="${col}" y="${cyTop - 12 * sc}" font-family="EB Garamond,Georgia,serif" font-weight="600" font-size="${12 * sc}" fill="#2b2620">Height curve</text>` +
      cy
        .ticks(3)
        .map(
          v =>
            `<line x1="${col}" x2="${W - 36 * sc}" y1="${cy(v)}" y2="${cy(v)}" stroke="#e3dccd" stroke-width="${0.6 * sc}"/><text x="${col - 3 * sc}" y="${cy(v) + 3 * sc}" text-anchor="end" font-family="Inter,sans-serif" font-size="${6.5 * sc}" fill="#6b6153">${fmt(v)}</text>`,
        )
        .join('') +
      `<path d="${d3.area(
        q => cx(q[0]),
        cyTop + chH,
        q => cy(q[1]),
      )(
        thin,
      )}" fill="#e5cf91" stroke="#7a5634" stroke-width="${sc}"/><text x="${(col + W - 36 * sc) / 2}" y="${cyTop + chH + 14 * sc}" text-anchor="middle" font-family="Inter,sans-serif" font-size="${6.5 * sc}" fill="#6b6153">share of the land higher than this (m)</text>`;
    // locator
    const ly = cyTop + chH + 32 * sc,
      lw = cw,
      lh = lw * 1.05,
      bx0 = I.wx(68),
      bx1 = I.wx(97.5),
      bz0 = I.wz(37.2),
      bz1 = I.wz(6.5),
      lk = Math.min(lw / (bx1 - bx0), lh / (bz1 - bz0)),
      LP = rings =>
        rings
          .map(
            r =>
              'M' +
              r
                .filter((_, i) => i % 4 === 0)
                .map(([lo, la]) => `${(col + (I.wx(lo) - bx0) * lk).toFixed(1)},${(ly + (I.wz(la) - bz0) * lk).toFixed(1)}`)
                .join('L') +
              'Z',
          )
          .join('');
    const g = f.geometry,
      sr = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
    body += `<path d="${LP(D.border)}" fill="#ece5d6" stroke="#8a7d6c" stroke-width="${0.5 * sc}"/><path d="${LP(sr)}" fill="#b4432a"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H2}" viewBox="0 0 ${W} ${H2}"><rect width="${W}" height="${H2}" fill="#f6f1e7"/><svg x="${mx}" y="${top}" width="${mw}" height="${mapH}" viewBox="0 0 ${mw} ${mapH}" overflow="hidden">${inner}</svg><rect x="${mx}" y="${top}" width="${mw}" height="${mapH}" fill="none" stroke="#2b2620" stroke-width="${0.8 * sc}"/>
      <text x="${30 * sc}" y="${H2 * 0.065}" font-family="EB Garamond,Georgia,serif" font-weight="600" font-size="${40 * sc}" fill="#2b2620">${esc(title || name)}</text><text x="${30 * sc}" y="${H2 * 0.065 + 20 * sc}" font-family="EB Garamond,Georgia,serif" font-style="italic" font-size="${14 * sc}" fill="#6b6153">${esc(sub || (h.UTS.includes(name) ? 'Union Territory of India' : 'A state of India'))}</text>
      ${body}
      <text x="${W / 2}" y="${H2 - 18 * sc}" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="${7 * sc}" fill="#8f846f">Borders: Survey of India outline via DataMeet. Heights: ~9 km grid. People: Census of India 2011. Lengths measured on simplified lines. Made with Classic India.</text></svg>`;
  }

  // ---- the Regions pop-up
  const pop = $('regionPop');
  function popHTML() {
    const zones = GROUPS.filter(g => g.sub === ZONE),
      main = GROUPS.filter(g => g.sub !== ZONE);
    return `<p class="poph">Regions</p>${main.map(g => `<button data-rg="${g.key}"><b>${esc(g.n)}</b><small>${esc(g.sub)}</small></button>`).join('')}<p class="poph">${esc(ZONE)}</p><div class="zones">${zones.map(g => `<button data-rg="${g.key}">${esc(g.n.replace(' zone', ''))}</button>`).join('')}</div>
      <button data-rg="mine" class="mk"><b>Make your own</b><small>Tap states to build a region</small></button>${cur ? '<button data-rg="off" class="mk"><b>Clear the region</b></button>' : ''}`;
  }
  $('regionBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    pop.innerHTML = popHTML();
    const open = pop.hidden;
    document.querySelectorAll('.pop').forEach(p => (p.hidden = true));
    pop.hidden = !open;
    $('regionBtn').setAttribute('aria-expanded', open);
    if (open && !matchMedia('(max-width:700px)').matches) {
      const r = $('regionBtn').getBoundingClientRect(),
        s = $('insp').getBoundingClientRect();
      pop.style.top = r.bottom - s.top + 6 + 'px';
      pop.style.left = Math.min(r.left - s.left, s.width - 290) + 'px';
    }
  });
  pop?.addEventListener('click', e => {
    const b = e.target.closest('[data-rg]');
    if (!b) return;
    pop.hidden = true;
    $('regionBtn').setAttribute('aria-expanded', false);
    const k = b.dataset.rg;
    if (k === 'off') {
      clear();
      $('rp').hidden = true;
      app.layoutChanged?.();
      app.share?.set(null);
      return;
    }
    if (k === 'mine') return startBuild();
    show(GROUPS.find(g => g.key === k));
  });
  document.addEventListener('click', e => {
    if (pop && !pop.hidden && !e.target.closest('#regionPop,#regionBtn')) {
      pop.hidden = true;
      $('regionBtn').setAttribute('aria-expanded', false);
    }
  });
  $('rpX')?.addEventListener('click', () => {
    if (cur) clear();
    if (I.spot()) I.setSpot(null);
  });
  return {
    stats,
    show: key => {
      const g = GROUPS.find(x => x.key === key);
      if (g) show(g);
    },
    mapClick,
    build: () => startBuild(),
    spotlight,
    spotHTML,
    bindSpot,
    plateSVG,
    clear,
    active: () => cur,
    groups: GROUPS,
    idsOf: key => {
      const g = GROUPS.find(x => x.key === key);
      return g ? idsOf(g) : [];
    },
  };
}
