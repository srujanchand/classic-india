// Learn → Play: five map games, each for all of India or one region.
//   Jigsaw       - drag the states into place; pieces snap when close
//   Name it      - a state's outline on its own: which one is it?
//   Paint        - colour the map; neighbours that share a colour are flagged; save the picture
//   Find it      - "tap Tripura": how far off were you?
//   Odd one out  - four states, one does not belong; the reason is drawn on the map
import { fmt, esc } from '../core/stats.js';

export function createPlay(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D } = app,
    $ = id => document.getElementById(id),
    root = $('insp'),
    V = app.vfacts,
    H = () => V.helpers();
  const nm = id => D.names[id - 1],
    shuffle = a => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
    INK = '#2b2620',
    PAPER = '#f1ece2';
  let game = null,
    scope = 'all',
    panel = null,
    svg = null;
  const ids = () => (scope === 'all' ? [...I.feat[0].keys()] : app.regions.idsOf(scope));
  const rings = id => {
    const g = I.feat[0].get(id).geometry;
    return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]);
  };

  // ---- a full-screen SVG for the jigsaw and the paint game, fitted beside the open panel
  function stage(fit = 0.92) {
    root.classList.add('playing');
    const box = root.getBoundingClientRect(),
      lp = $('lp'),
      phone = matchMedia('(max-width:700px)').matches,
      left = !phone && lp && !lp.hidden ? lp.getBoundingClientRect().right - box.left + 10 : 10;
    const top = root.querySelector('.ibar').getBoundingClientRect().bottom - box.top + 12,
      bottom = phone && lp && !lp.hidden ? box.bottom - lp.getBoundingClientRect().top + 10 : 16;
    const fs = ids().map(id => I.feat[0].get(id)),
      [[a, b], [c, d]] = d3.geoBounds({ type: 'FeatureCollection', features: fs }),
      x0 = I.wx(a),
      x1 = I.wx(c),
      z0 = I.wz(d),
      z1 = I.wz(b);
    const k = Math.min((box.width - left - 20) / (x1 - x0), (box.height - top - bottom) / (z1 - z0)) * fit;
    const T = {
      k,
      x: left + (box.width - left - 10) / 2 - (k * (x0 + x1)) / 2,
      y: top + (box.height - top - bottom) / 2 - (k * (z0 + z1)) / 2,
    };
    if (!svg) svg = d3.select(root).insert('svg', '.ibar').attr('class', 'alt playsvg').attr('id', 'playSvg');
    svg
      .style('display', null)
      .attr('width', box.width)
      .attr('height', box.height)
      .attr('viewBox', `0 0 ${box.width} ${box.height}`)
      .html('');
    svg.append('rect').attr('width', box.width).attr('height', box.height).attr('fill', PAPER);
    const P = rs =>
      rs
        .map(r => {
          const st = Math.max(1, Math.ceil(r.length / 220));
          return (
            'M' +
            r
              .filter((_, i) => i % st === 0)
              .map(([lo, la]) => `${(T.x + T.k * I.wx(lo)).toFixed(1)},${(T.y + T.k * I.wz(la)).toFixed(1)}`)
              .join('L') +
            'Z'
          );
        })
        .join('');
    return { T, P, box, left, top, bottom };
  }
  const unstage = () => {
    root.classList.remove('playing');
    svg?.on('click', null).style('cursor', null).style('display', 'none').html('');
  };

  // ---- jigsaw
  function jigsaw() {
    const S = stage(0.74),
      list = ids(),
      set = new Set(list),
      all = [...I.feat[0].keys()],
      g = svg.append('g'),
      pieces = svg.append('g');
    let placed = 0,
      moves = 0;
    const t0 = performance.now();
    g.selectAll('path')
      .data(all)
      .enter()
      .append('path')
      .attr('d', id => S.P(rings(id)))
      .attr('fill', id => (set.has(id) ? '#fbf8f2' : '#e4dccb'))
      .attr('stroke', '#b9ad98')
      .attr('stroke-width', 0.8)
      .attr('stroke-dasharray', id => (set.has(id) ? '3 3' : null));
    const W2 = S.box.width,
      H2 = S.box.height,
      span = Math.min(W2 - S.left, H2 - S.top - S.bottom),
      cl = (v, a, b) => Math.max(a, Math.min(b, v)),
      golden = Math.PI * (3 - Math.sqrt(5));
    const homes = list.map(id => {
        const c = d3.geoCentroid(I.feat[0].get(id));
        return [S.T.x + S.T.k * I.wx(c[0]), S.T.y + S.T.k * I.wz(c[1])];
      }),
      spots = homes.map(([hx, hy], i) => {
        const a = i * golden + Math.random() * 0.6,
          r = span * (0.22 + Math.random() * 0.2);
        return [cl(hx + Math.cos(a) * r, S.left + 30, W2 - 30), cl(hy + Math.sin(a) * r, S.top + 20, H2 - S.bottom - 20)];
      });
    const ps = pieces
      .selectAll('g')
      .data(list)
      .enter()
      .append('g')
      .attr('class', 'piece')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', id => `${nm(id)} piece`);
    ps.append('path')
      .attr('d', id => S.P(rings(id)))
      .attr('fill', '#e9b48a')
      .attr('stroke', INK)
      .attr('stroke-width', 1)
      .attr('fill-rule', 'evenodd');
    list.forEach((id, i) => {
      const [cx, cy] = homes[i];
      const p = ps.filter(d => d === id).datum(id);
      p.node().__off = [spots[i][0] - cx, spots[i][1] - cy];
      p.node().__c = [cx, cy];
    });
    const place = (el, dx, dy, ok) => {
      el.__off = [dx, dy];
      d3.select(el)
        .transition()
        .duration(reduced ? 0 : ok ? 200 : 0)
        .attr('transform', `translate(${dx},${dy})`);
    };
    ps.each(function () {
      const bb = this.getBBox(),
        [ox, oy] = this.__off,
        x0 = S.left + 6,
        x1 = W2 - 8,
        y0 = S.top,
        y1 = H2 - S.bottom - 6; // keep the whole piece on screen
      this.__off = [
        ox + Math.max(0, x0 - (bb.x + ox)) - Math.max(0, bb.x + bb.width + ox - x1),
        oy + Math.max(0, y0 - (bb.y + oy)) - Math.max(0, bb.y + bb.height + oy - y1),
      ];
      d3.select(this).attr('transform', `translate(${this.__off[0]},${this.__off[1]})`);
    });
    const status = () => {
      const el = $('pgStatus');
      if (el)
        el.textContent =
          placed === list.length
            ? `All ${list.length} placed in ${Math.round((performance.now() - t0) / 1000)} s with ${moves} moves.`
            : `${placed} of ${list.length} placed · ${moves} moves`;
    };
    ps.call(
      d3
        .drag()
        .on('start', function () {
          if (this.__done) return;
          d3.select(this).raise().classed('lift', true);
        })
        .on('drag', function (e) {
          if (this.__done) return;
          place(this, this.__off[0] + e.dx, this.__off[1] + e.dy);
        })
        .on('end', function () {
          if (this.__done) return;
          moves++;
          d3.select(this).classed('lift', false);
          const [dx, dy] = this.__off;
          if (Math.hypot(dx, dy) < Math.max(14, S.T.k * 0.25)) {
            this.__done = true;
            placed++;
            place(this, 0, 0, true);
            d3.select(this).select('path').attr('fill', '#a9c7a0');
            d3.select(this).attr('tabindex', -1);
          }
          status();
        }),
    );
    ps.on('keydown', function (e) {
      if (e.key === 'Enter' && !this.__done) {
        this.__done = true;
        placed++;
        moves++;
        place(this, 0, 0, true);
        d3.select(this).select('path').attr('fill', '#a9c7a0');
        status();
      }
    });
    return `<p class="qtext">Drag each state to where it belongs. It snaps into place when close.</p><p class="note" id="pgStatus">0 of ${list.length} placed · 0 moves</p><p class="note">Keyboard: Tab to a piece, Enter drops it in place.</p>`;
  }

  // ---- name the shape
  let NS = null;
  function shapeSVG(id) {
    const f = I.feat[0].get(id),
      [[a, b], [c, d]] = d3.geoBounds(f),
      w = (c - a) * app.geo.KX,
      h = d - b,
      k = Math.min(200 / w, 150 / h),
      P = rs =>
        rs
          .map(
            r =>
              'M' +
              r
                .map(
                  ([lo, la]) =>
                    `${((lo - a) * app.geo.KX * k + (220 - w * k) / 2).toFixed(1)},${((d - la) * k + (170 - h * k) / 2).toFixed(1)}`,
                )
                .join('L') +
              'Z',
          )
          .join('');
    return `<svg class="shape" viewBox="0 0 220 170" role="img" aria-label="Outline of a state"><path d="${P(rings(id))}" fill="#e9b48a" stroke="${INK}" stroke-width="1.2" fill-rule="evenodd"/></svg>`;
  }
  function nameIt() {
    if (!NS || NS.scope !== scope) NS = { scope, q: shuffle([...ids()]).slice(0, Math.min(10, ids().length)), i: 0, score: 0, ans: null };
    const z = NS,
      id = z.q[z.i];
    if (id == null)
      return `<p class="qnum">${z.score} out of ${z.q.length}</p><p class="qtext">${z.score === z.q.length ? 'Perfect: you know every shape.' : 'Every state has a shape worth knowing.'}</p><button class="pill dark" id="nsAgain">Play again</button>`;
    z.opts ||= shuffle([id, ...shuffle(ids().filter(x => x !== id)).slice(0, 3)]);
    return `<p class="qnum">Shape ${z.i + 1} of ${z.q.length}</p>${shapeSVG(id)}<p class="note" style="margin-top:0">Which state or territory is this? (Not to scale with the others.)</p><div class="qopts">${z.opts.map(o => `<button class="pill${z.ans ? (o === id ? ' right' : o === z.ans ? ' wrong' : '') : ''}" data-ns="${o}"${z.ans ? ' disabled' : ''}>${esc(nm(o))}</button>`).join('')}</div>
      ${z.ans ? `<p class="qres">${z.ans === id ? 'Right.' : `It’s ${esc(nm(id))}.`}</p><button class="pill dark" id="nsNext">${z.i + 1 < z.q.length ? 'Next shape' : 'See my score'}</button>` : ''}`;
  }
  function bindName() {
    const z = NS;
    panel.querySelectorAll('[data-ns]').forEach(
      b =>
        (b.onclick = () => {
          z.ans = +b.dataset.ns;
          if (z.ans === z.q[z.i]) z.score++;
          I.select({ lay: 0, id: z.q[z.i] });
          I.zoomFeat(I.feat[0].get(z.q[z.i]));
          render();
        }),
    );
    $('nsNext') &&
      ($('nsNext').onclick = () => {
        z.i++;
        z.ans = null;
        z.opts = null;
        I.deselect();
        render();
      });
    $('nsAgain') &&
      ($('nsAgain').onclick = () => {
        NS = null;
        render();
      });
  }

  // ---- paint the map
  const TONES = ['#f3d46e', '#9cc5ea', '#a8552c', '#2f5f9e']; // four fills that stay apart for every pair, colour-blind included (validated on the paper surface)
  let paintCol = 0,
    painted = new Map();
  function paint() {
    const S = stage(),
      list = ids(),
      nbs = new Map(
        H()
          .compute()
          .nbs.map(n => [n.n, n.s]),
      ),
      g = svg.append('g');
    const conflicts = () => {
      let n = 0;
      g.selectAll('path').each(function (id) {
        const c = painted.get(id),
          bad =
            c != null &&
            (nbs.get(nm(id)) || []).some(o => painted.get(D.names.indexOf(o) + 1) === c && list.includes(D.names.indexOf(o) + 1));
        if (bad) n++;
        d3.select(this)
          .attr('stroke', bad ? '#c0261c' : INK)
          .attr('stroke-width', bad ? 2.4 : 0.9)
          .attr('stroke-dasharray', bad ? '5 3' : null);
      });
      const el = $('pgStatus');
      if (el)
        el.textContent = `${painted.size} of ${list.length} coloured · ${n ? `${n} states touch a neighbour of the same colour` : 'no clashes'}`;
    };
    g.selectAll('path')
      .data(list)
      .enter()
      .append('path')
      .attr('d', id => S.P(rings(id)))
      .attr('fill', id => (painted.has(id) ? TONES[painted.get(id)] : '#fffdf8'))
      .attr('fill-rule', 'evenodd')
      .attr('stroke', INK)
      .attr('stroke-width', 0.9)
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', id => nm(id))
      .style('cursor', 'pointer')
      .on('click keydown', function (e, id) {
        if (e.type === 'keydown' && e.key !== 'Enter') return;
        painted.set(id, paintCol);
        d3.select(this).attr('fill', TONES[paintCol]);
        conflicts();
      });
    setTimeout(conflicts, 0);
    return `<p class="qtext">Pick a colour, then tap states to paint them. Give every pair of neighbours different colours: four colours are always enough.</p>
      <div class="swatches" role="group" aria-label="Colours">${TONES.map((c, i) => `<button class="sw2" data-pc="${i}" aria-pressed="${i === paintCol}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>
      <p class="note" id="pgStatus"></p><div class="row"><button class="pill" id="pFill">Fill it for me</button><button class="pill" id="pClear">Start again</button><button class="pill dark" id="pSave">Save picture</button></div>`;
  }
  function bindPaint() {
    panel.querySelectorAll('[data-pc]').forEach(
      b =>
        (b.onclick = () => {
          paintCol = +b.dataset.pc;
          panel.querySelectorAll('[data-pc]').forEach(x => x.setAttribute('aria-pressed', x === b));
        }),
    );
    $('pClear').onclick = () => {
      painted = new Map();
      render();
    };
    $('pFill').onclick = () => {
      const nbs = new Map(
          H()
            .compute()
            .nbs.map(n => [n.n, n.s]),
        ),
        list = ids().sort((a, b) => (nbs.get(nm(b))?.length || 0) - (nbs.get(nm(a))?.length || 0)),
        col = new Map();
      const nb = id => (nbs.get(nm(id)) || []).map(o => D.names.indexOf(o) + 1),
        go = i => {
          if (i === list.length) return true;
          const id = list[i],
            used = new Set(nb(id).map(o => col.get(o))); // four-colour by backtracking
          for (let c = 0; c < 4; c++)
            if (!used.has(c)) {
              col.set(id, c);
              if (go(i + 1)) return true;
            }
          col.delete(id);
          return false;
        };
      go(0);
      painted = col;
      render();
    };
    $('pSave').onclick = () => {
      const node = svg.node().cloneNode(true),
        str = new XMLSerializer().serializeToString(node),
        w = +svg.attr('width'),
        h = +svg.attr('height'),
        img = new Image(),
        c = document.createElement('canvas');
      c.width = w * 2;
      c.height = h * 2;
      img.onload = () => {
        const g2 = c.getContext('2d');
        g2.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => I.save(b, 'my-india-map.png'), 'image/png');
      };
      img.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(str.includes('xmlns=') ? str : str.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
    };
  }

  // ---- find it
  let FI = null;
  function findBoard() {
    const S = stage(),
      all = [...I.feat[0].keys()],
      set = new Set(ids()),
      g = svg.append('g'),
      z = FI,
      id = z.q[z.i],
      a = I.wx(70),
      b = I.wx(71),
      c = I.wz(20),
      d = I.wz(21);
    const toGeo = (X, Y) => [70 + ((X - S.T.x) / S.T.k - a) / (b - a), 20 + ((Y - S.T.y) / S.T.k - c) / (d - c)],
      toXY = ([lo, la]) => [S.T.x + S.T.k * I.wx(lo), S.T.y + S.T.k * I.wz(la)];
    g.selectAll('path')
      .data(all)
      .enter()
      .append('path')
      .attr('d', k => S.P(rings(k)))
      .attr('fill', k => (z.res && k === id ? '#e9b48a' : set.has(k) ? '#fffdf8' : '#e4dccb'))
      .attr('stroke', '#8a7d6c')
      .attr('stroke-width', 0.8)
      .attr('fill-rule', 'evenodd');
    if (z.res) {
      const [x1, y1] = toXY(z.res.tap),
        [x2, y2] = toXY(z.res.q);
      g.append('line')
        .attr('x1', x1)
        .attr('y1', y1)
        .attr('x2', x2)
        .attr('y2', y2)
        .attr('stroke', '#b4432a')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5 4');
      g.append('circle').attr('cx', x1).attr('cy', y1).attr('r', 6).attr('fill', '#2b2620').attr('stroke', '#fff').attr('stroke-width', 2);
      g.append('text')
        .attr('x', x2)
        .attr('y', y2 - 10)
        .attr('text-anchor', 'middle')
        .attr('class', 'fitext')
        .text(nm(id));
    }
    svg
      .on('click', e => {
        if (z.res || game !== 'find') return;
        const r = svg.node().getBoundingClientRect();
        const [lo, la] = toGeo(e.clientX - r.left, e.clientY - r.top);
        findClick({ lo, la });
      })
      .style('cursor', z.res ? null : 'crosshair');
  }
  function findIt() {
    if (!FI || FI.scope !== scope) FI = { scope, q: shuffle([...ids()]).slice(0, Math.min(8, ids().length)), i: 0, score: 0, res: null };
    const z = FI,
      id = z.q[z.i];
    setTimeout(() => game === 'find' && FI === z && findBoard(), 0);
    if (id == null)
      return `<p class="qnum">${z.score} points out of ${z.q.length * 100}</p><p class="qtext">${z.score > z.q.length * 80 ? 'Sharp eyes.' : 'You know more of the map every round.'}</p><button class="pill dark" id="fiAgain">Play again</button>`;
    return `<p class="qnum">Round ${z.i + 1} of ${z.q.length} · ${z.score} points</p><p class="qtext">Tap <b>${esc(nm(id))}</b> on the map.</p>${z.res ? `<p class="qres">${z.res.d < 1 ? 'Spot on: inside the state.' : `${fmt(Math.round(z.res.d))} km off.`} +${z.res.pts} points</p><button class="pill dark" id="fiNext">${z.i + 1 < z.q.length ? 'Next place' : 'See my score'}</button>` : '<p class="note">The map has no names in this game: tap where you think it is.</p>'}`;
  }
  function findClick(p) {
    const z = FI,
      id = z?.q[z.i];
    if (!id || z.res) return true;
    const inside = app.sr.idAt(0, p.lo, p.la) === id;
    let d = 0,
      q = [p.lo, p.la];
    if (!inside) {
      d = 1e9;
      for (const r of rings(id))
        for (const v of r) {
          const dd = d3.geoDistance([p.lo, p.la], v) * 6371;
          if (dd < d) {
            d = dd;
            q = v;
          }
        }
    }
    const pts = Math.max(0, Math.round(100 - d / 4));
    z.score += pts;
    z.res = { d, pts, tap: [p.lo, p.la], q: inside ? [p.lo, p.la] : q };
    render();
    return true;
  }
  function bindFind() {
    $('fiNext') &&
      ($('fiNext').onclick = () => {
        FI.i++;
        FI.res = null;
        render();
      });
    $('fiAgain') &&
      ($('fiAgain').onclick = () => {
        FI = null;
        I.setMarks(null);
        render();
      });
  }

  // ---- odd one out
  let OD = null;
  function oddQ() {
    const h = H(),
      F2 = h.F2,
      ne = new Set(app.regions.idsOf('northeast')),
      him = new Set(app.regions.idsOf('himalayan')),
      all = ids();
    const RULES = [
      [['has a sea coast', 'have a sea coast', 'has none'], id => (I.facts(0, id)?.coast || 0) > 5],
      [['borders another country', 'border another country', 'does not'], id => (F2?.stateCountries?.[nm(id)] || []).length > 0],
      [['is in the Northeast', 'are in the Northeast', 'is not'], id => ne.has(id)],
      [['is a Union Territory', 'are Union Territories', 'is a state'], id => h.UTS.includes(nm(id))],
      [['is on the Himalayan main range', 'are on the Himalayan main range', 'is not'], id => him.has(id)],
    ];
    for (let tries = 0; tries < 40; tries++) {
      const [why, f] = RULES[(Math.random() * RULES.length) | 0],
        yes = shuffle(all.filter(f)),
        no = shuffle(all.filter(x => !f(x))),
        flip = Math.random() < 0.5,
        many = flip ? no : yes,
        one = flip ? yes : no;
      if (many.length >= 3 && one.length >= 1)
        return {
          opts: shuffle([...many.slice(0, 3), one[0]]),
          odd: one[0],
          why: flip ? `It is the only one that ${why[0]}.` : `The other three ${why[1]}; this one ${why[2]}.`,
        };
    }
    return null;
  }
  function odd() {
    if (!OD || OD.scope !== scope) OD = { scope, n: 0, score: 0, q: oddQ(), ans: null };
    const z = OD;
    if (!z.q) return '<p class="note">Pick a bigger region for this game.</p>';
    return `<p class="qnum">Round ${z.n + 1} · ${z.score} right</p><p class="qtext">Which is the odd one out?</p><div class="qopts">${z.q.opts.map(o => `<button class="pill${z.ans ? (o === z.q.odd ? ' right' : o === z.ans ? ' wrong' : '') : ''}" data-od="${o}"${z.ans ? ' disabled' : ''}>${esc(nm(o))}</button>`).join('')}</div>
      ${z.ans ? `<p class="qres">${z.ans === z.q.odd ? 'Right.' : `It’s ${esc(nm(z.q.odd))}.`} ${esc(z.q.why)}</p><button class="pill dark" id="odNext">Next</button>` : ''}`;
  }
  function bindOdd() {
    const z = OD;
    panel.querySelectorAll('[data-od]').forEach(
      b =>
        (b.onclick = () => {
          z.ans = +b.dataset.od;
          if (z.ans === z.q.odd) z.score++;
          const fs = z.q.opts.map(id => I.feat[0].get(id)),
            bb = d3.geoBounds({ type: 'FeatureCollection', features: fs });
          I.setMarks({
            fill: z.q.opts.filter(x => x !== z.q.odd).map(x => [0, x]),
            polys: [{ polys: [rings(z.q.odd)], fill: 'rgba(180,67,42,.35)', stroke: '#b4432a', w: 2.4 }],
            legend: [
              ['rgba(180,67,42,.5)', 'The odd one out', 'area'],
              ['rgba(180,67,42,.16)', 'The other three', 'area'],
            ],
          });
          I.fitBounds(bb[0][0], bb[0][1], bb[1][0], bb[1][1], 0.15);
          render();
        }),
    );
    $('odNext') &&
      ($('odNext').onclick = () => {
        z.n++;
        z.q = oddQ();
        z.ans = null;
        I.setMarks(null);
        render();
      });
  }

  // ---- the Play tab
  const GAMES = [
    ['jigsaw', 'Jigsaw', 'Drag the states into place'],
    ['name', 'Name it', 'Which state is this shape?'],
    ['paint', 'Paint', 'Colour the map, no clashes'],
    ['find', 'Find it', 'Tap the state on the map'],
    ['odd', 'Odd one out', 'Which one does not belong?'],
  ];
  function html() {
    const scopes = [['all', 'All of India'], ...app.regions.groups.filter(g => !/zone-/.test(g.key)).map(g => [g.key, g.n])];
    let body = '';
    if (game === 'jigsaw') body = jigsaw();
    else if (game === 'name') body = nameIt();
    else if (game === 'paint') body = paint();
    else if (game === 'find') body = findIt();
    else if (game === 'odd') body = odd();
    return `<label class="tlbl" for="pgScope">Play with</label><select id="pgScope" class="pgscope">${scopes.map(([k, n]) => `<option value="${k}"${k === scope ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <div class="tools2 games">${GAMES.map(([k, n, h]) => `<button class="tool" data-g="${k}" aria-pressed="${game === k}"><b>${n}</b><small>${h}</small></button>`).join('')}</div><div id="pgBody">${body}</div>`;
  }
  function render() {
    if (!panel) return;
    const scroll = panel.scrollTop;
    panel.querySelector('.playbox').innerHTML = html();
    panel.scrollTop = scroll;
    bind();
  }
  function bind() {
    panel.querySelectorAll('[data-g]').forEach(
      b =>
        (b.onclick = () => {
          const g = b.dataset.g;
          game = game === g ? null : g;
          if (!['jigsaw', 'paint', 'find'].includes(game)) unstage();
          I.setMarks(null);
          I.deselect();
          render();
        }),
    );
    $('pgScope').onchange = e => {
      scope = e.target.value;
      NS = FI = OD = null;
      painted = new Map();
      render();
    };
    if (game === 'name') bindName();
    if (game === 'paint') bindPaint();
    if (game === 'find') bindFind();
    if (game === 'odd') bindOdd();
  }
  return {
    mount(el) {
      panel = el;
      el.insertAdjacentHTML('beforeend', '<div class="playbox"></div>');
      render();
    },
    stop() {
      game = null;
      unstage();
      panel = null;
    },
    mapClick: () => false,
    tap: (lo, la) => (game === 'find' && panel ? findClick({ lo, la }) : false),
    active: () => !!game,
  };
}
