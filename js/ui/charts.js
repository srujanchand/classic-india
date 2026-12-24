// India in 12 charts: one page to scroll. Every chart opens with its finding, then the measure with its year and unit, the chart,
// and the source. All figures are worked out from data/people.json, data/economy.json and the map itself.
// Link: #charts=3 opens the page at the third chart.
import { fmt, esc, people } from '../core/stats.js';
import { niceScale, colourBar } from './matrix.js';
import { rampFor } from '../core/palette.js';
import { share } from '../core/headline.js';

const PURPLE = '#6a4fc9',
  AMBER = '#d17d05',
  TEAL = '#0a949c',
  INK = '#18181b',
  MUTE = '#63636b',
  HAIR = '#e6e6ea';
const SHORT = { 'Dadra and Nagar Haveli and Daman and Diu': 'DNH & DD', 'Andaman & Nicobar': 'A & N Islands' };
const NFHS = 'National Family Health Survey, NFHS-5, 2019–21',
  POP = 'Official projection for 1 July 2026, National Commission on Population',
  RBI = 'RBI Handbook of Statistics on the Indian Economy 2025-26';

export function createCharts(app) {
  const d3 = window.d3,
    I = app.inspect,
    { D, X } = app,
    $ = id => document.getElementById(id),
    calm = matchMedia('(prefers-reduced-motion: reduce)');
  let page = null,
    LIST = null,
    now = -1,
    io = null,
    back = null;
  const st = id => D.names[id - 1],
    sh = n => SHORT[n] || n,
    txt = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${o.a || 'start'}" font-size="${o.s || 13}" font-weight="${o.w || 400}" fill="${o.c || INK}"${o.i ? ' font-style="italic"' : ''}${o.h ? ' paint-order="stroke" stroke="#fff" stroke-width="3.500" stroke-linejoin="round"' : ''}>${esc(s)}</text>`,
    line = (x1, y1, x2, y2, c = HAIR, w = 1, d = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/>`,
    svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" font-family="Inter, Helvetica, Arial, sans-serif">${body}</svg>`,
    // a mark that answers the pointer
    tip = (t, body) => `<g class="chm" data-t="${esc(t)}">${body}</g>`;

  // ---------- the charts: key, chapter, finding, words, measure, source, draw(w) → svg, or a map measure
  function build() {
    const H = app.vfacts.helpers(),
      P = H.PPL,
      ec = app.econ,
      ss = H.stateStats(),
      y = ec.fy(ec.Y),
      vals = k => ec.values(k),
      pc = [...vals('epc')].sort((a, b) => b[1] - a[1]),
      gr = vals('egr'),
      sdp = [...vals('esdp')].sort((a, b) => b[1] - a[1]),
      tot = d3.sum(sdp, q => q[1]),
      iv = ec.india(ec.Y),
      A = P.all,
      byPop = [...P.s].sort((a, b) => b[1].pop - a[1].pop),
      big = byPop.filter(q => q[1].pop > 1e7).map(q => q[0]),
      dens = new Map([...P.s].map(([id, r]) => [id, r.pop / ss.get(id).area])),
      dv = k => new Map([...P.d].filter(q => Number.isFinite(q[1][k]) && q[1][k] !== null).map(([id, r]) => [id, r[k]])),
      pct = v => `${v > 99 && v < 99.95 ? v.toFixed(1) : Math.round(v)}%`,
      dn = id => X.districts[id - 1][0];
    let half = 0,
      sum = 0;
    while (sum < A.pop / 2) sum += byPop[half++][1].pop;
    const W2 = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'],
      gap = big.map(id => [id, P.s.get(id).litM, P.s.get(id).lit]).sort((a, b) => b[1] - b[2] - (a[1] - a[2])),
      even = gap.filter(q => q[1] - q[2] < 0.5).map(q => st(q[0])),
      poor = big.filter(id => vals('epc').get(id) < iv && gr.has(id)),
      rich = big.filter(id => vals('epc').get(id) >= iv && gr.has(id)),
      pg = d3.mean(poor, id => gr.get(id)),
      rg = d3.mean(rich, id => gr.get(id)),
      fa = [...vals('eagri')].sort((a, b) => b[1] - a[1])[0],
      litD = [...dv('lit')].sort((a, b) => b[1] - a[1]),
      fuelD = [...dv('fuel')].sort((a, b) => b[1] - a[1]),
      hy = H.hypso(0),
      below = m => 100 - (hy.findLast(q => q[1] >= m)?.[0] || 0),
      top3 = d3.sum(sdp.slice(0, 3), q => q[1]) / tot,
      crowd = [...dens].filter(q => !H.UTS.includes(st(q[0]))).sort((a, b) => b[1] - a[1]);
    const names = (a, n) => a.slice(0, n).map(q => st(q[0])).join(', ').replace(/, ([^,]*)$/, ' and $1');
    return [
      {
        ch: 'People',
        t: `${W2[half]} states hold half of India’s people`,
        d: `Think of India as 100 people. ${Math.round((byPop[0][1].pop / A.pop) * 100)} of them live in ${st(byPop[0][0])}. Add ${names(byPop.slice(1), half - 1)}, and you have half the country. The other ${36 - half} states and territories share the rest.`,
        m: 'If India were 100 people, where they would live, 2026',
        src: POP,
        rows: [['State', 'People'], ...byPop.slice(0, 12).map(([id, r]) => [st(id), people(r.pop)])],
        draw: w => {
          const rows = byPop.slice(0, half).map(([id, r]) => [st(id), Math.round((r.pop / A.pop) * 100), r.pop]),
            rest = 100 - d3.sum(rows, q => q[1]);
          rows.push([`The other ${36 - half}`, rest, A.pop - sum]);
          const lw = w < 500 ? 108 : 150,
            per = 20,
            s = Math.min(26, (w - lw - 8) / per);
          let yy = 6,
            out = '';
          rows.forEach(([n, k, p], i) => {
            const last = i === rows.length - 1,
              lines = Math.ceil(k / per);
            let g = '';
            for (let j = 0; j < k; j++) g += `<circle class="chdot" style="--i:${j + i * 6}" cx="${(lw + ((j % per) + 0.5) * s).toFixed(1)}" cy="${(yy + (Math.floor(j / per) + 0.5) * s).toFixed(1)}" r="${(s * 0.38).toFixed(1)}" fill="${last ? '#cacad0' : PURPLE}"/>`;
            out += tip(`${n}|${people(p)}, ${((p / A.pop) * 100).toFixed(1)}% of India`, `${txt(0, yy + s * 0.5 + 4.5, n, { w: 600, s: w < 500 ? 12 : 14 })}<rect x="0" y="${yy}" width="${w}" height="${lines * s}" fill="transparent"/>${g}${k < per ? txt(lw + k * s + 7, yy + s * 0.5 + 4.5, String(k), { c: MUTE }) : ''}`);
            yy += lines * s + (w < 500 ? 7 : 9);
          });
          return svg(w, yy, out, `Out of 100 people: ${rows.map(q => `${q[0]} ${q[1]}`).join(', ')}`);
        },
      },
      {
        ch: 'People',
        t: `${st(crowd[0][0])} is the most crowded state`,
        d: `About ${fmt(Math.round(crowd[0][1] / 100) * 100)} people share each square kilometre of ${st(crowd[0][0])}. The whole Ganga plain is flat, watered and full of villages, so ${st(crowd[1][0])} and ${st(crowd[2][0])} come next. ${st(crowd.at(-1)[0])}, steep and forested, has about ${Math.round(crowd.at(-1)[1])}.`,
        m: 'People per km², by state, 2026',
        src: `${POP}. Land measured on this map`,
        rows: [['State', 'People per km²'], ...crowd.map(q => [st(q[0]), fmt(Math.round(q[1]))])],
        map: { k: 'dens', lay: 0, vals: dens, f: v => fmt(v < 1000 ? Math.round(v) : Math.round(v / 100) * 100), pins: [crowd[0][0], crowd.at(-1)[0], D.names.indexOf('Rajasthan') + 1] },
      },
      {
        ch: 'People',
        t: `${share(A.lit)} women can read`,
        d: `It depends on where a girl grows up. In Kottayam, Kerala, nearly every woman can read. In ${dn(litD.at(-1)[0])}, ${st(X.districts[litD.at(-1)[0] - 1][1])}, only ${pct(litD.at(-1)[1])} can. Kerala, the west coast, the northern hills and most of the north-east are ahead. Bihar, Jharkhand and Rajasthan are furthest behind.`,
        m: 'Women aged 15 to 49 who can read, by district, %, 2019–21',
        src: NFHS,
        rows: [['District', 'Women who can read'], ...litD.slice(0, 5).map(q => [dn(q[0]), pct(q[1])]), ['…', '…'], ...litD.slice(-5).map(q => [dn(q[0]), pct(q[1])])],
        map: { k: 'lit', lay: 1, vals: dv('lit'), f: pct, pins: [litD.find(q => dn(q[0]) === 'Kottayam')?.[0] || litD[0][0], litD.at(-1)[0]] },
      },
      {
        ch: 'People',
        t: even.length === 1 ? `${even[0]} is the only big state where women read as much as men` : `In ${even.length} big states women read as much as men`,
        d: `Across India ${pct(A.litM)} of men can read, but only ${pct(A.lit)} of women. The gap is widest in ${st(gap[0][0])}: ${Math.round(gap[0][1] - gap[0][2])} points. Each line joins the women and the men of one state; a short line is good news.`,
        m: 'Women and men aged 15 to 49 who can read, states with over 1 crore people, %, 2019–21',
        src: NFHS,
        rows: [['State', 'Women', 'Men', 'Gap'], ...gap.map(q => [st(q[0]), pct(q[2]), pct(q[1]), `${(q[1] - q[2]).toFixed(0)} points`])],
        draw: w => {
          const lw = w < 500 ? 112 : 150,
            rh = w < 500 ? 21 : 23,
            x = d3.scaleLinear([50, 100], [lw, w - 16]),
            h = gap.length * rh + 44;
          let o = [50, 60, 70, 80, 90, 100].map(t => line(x(t), 24, x(t), h - 18) + txt(x(t), h - 2, `${t}%`, { a: 'middle', c: MUTE, s: 12 })).join('');
          o += `<circle cx="${x(gap[0][2])}" cy="9" r="5" fill="${PURPLE}"/>${txt(x(gap[0][2]) + 9, 13.5, 'Women', { w: 600 })}<circle cx="${x(gap[0][1])}" cy="9" r="5" fill="${AMBER}"/>${txt(x(gap[0][1]) + 9, 13.5, 'Men', { w: 600 })}`;
          gap.forEach(([id, m, f], i) => {
            const yy = 24 + rh * (i + 0.5),
              hot = even.includes(st(id));
            o += tip(`${st(id)}|Women ${pct(f)}, men ${pct(m)}`, `<rect x="0" y="${yy - rh / 2}" width="${w}" height="${rh}" fill="${hot ? '#f2f2f4' : 'transparent'}"/>${txt(0, yy + 4.5, st(id), { w: hot ? 700 : 450, s: w < 500 ? 12 : 13 })}<g class="growx" style="transform-origin:${x(f)}px 0">${line(x(f), yy, x(m), yy, '#b4b4bd', 3)}</g><circle cx="${x(m).toFixed(1)}" cy="${yy}" r="${Math.abs(x(m) - x(f)) < 5 ? 8 : 5}" fill="${AMBER}" stroke="#fff"/><circle cx="${x(f).toFixed(1)}" cy="${yy}" r="5" fill="${PURPLE}" stroke="#fff"/>`);
          });
          return svg(w, h, o, `Share who can read, women and men, in ${gap.length} states. Widest gap ${st(gap[0][0])}, none in ${even.join(', ')}`);
        },
      },
      {
        ch: 'Money',
        t: `${st(pc[0][0])} earns ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][Math.round(pc[0][1] / pc.at(-1)[1])] || Math.round(pc[0][1] / pc.at(-1)[1])} times what ${st(pc.at(-1)[0])} does, per person`,
        d: `The average for India is ${ec.rs(iv)} a year. ${pc.filter(q => q[1] > iv).length} states and territories are above it, ${pc.filter(q => q[1] <= iv).length} below. The very top is small places: ${names(pc, 3)}. ${st(pc.at(-1)[0])}, with ${people(P.s.get(pc.at(-1)[0]).pop)} people, is at the bottom with ${ec.rs(pc.at(-1)[1])}.`,
        m: `Income per person, by state, ₹ a year, ${y}`,
        src: `${RBI}, Table 9. Nagaland is ${ec.fy(ec.Y - 1)}; no separate figures for Ladakh, Lakshadweep, or Dadra and Nagar Haveli and Daman and Diu`,
        rows: [['State', 'Income per person'], ...pc.map(q => [st(q[0]), ec.rs(q[1])])],
        draw: w => {
          const h = w < 500 ? 300 : 360,
            x = d3.scaleBand(pc.map(q => q[0]), [0, w]).padding(0.22),
            yy = d3.scaleLinear([0, pc[0][1] * 1.02], [h - 24, 26]),
            show = new Set([pc[0][0], pc[1][0], pc.at(-1)[0], ...['Karnataka', 'Kerala'].map(n => D.names.indexOf(n) + 1)]);
          let o = '';
          pc.forEach(([id, v], i) => {
            const cx = x(id) + x.bandwidth() / 2,
              ends = i > pc.length - 4;
            o += tip(`${st(id)}|${ec.rs(v)} a year`, `<rect x="${x(id) - x.step() * 0.11}" y="0" width="${x.step()}" height="${h}" fill="transparent"/><rect class="growy" style="--i:${i};transform-origin:0 ${h - 24}px" x="${x(id).toFixed(1)}" y="${yy(v).toFixed(1)}" width="${x.bandwidth().toFixed(1)}" height="${(h - 24 - yy(v)).toFixed(1)}" rx="1.500" fill="${show.has(id) ? '#1f7a4d' : '#a5d6b5'}"/>`);
            if (!show.has(id) || (w < 500 && i === 1)) return;
            const name = w < 500 && i && !ends ? sh(st(id)) : `${sh(st(id))} ${ec.rs(v)}`,
              fs = w < 500 ? 12 : 13;
            if (ends) {
              // the last bar is short: its name goes under it
              o += txt(x(id) + x.bandwidth(), h - 7, name, { a: 'end', w: 600, s: fs });
            } else o += txt(i === 1 ? x(id) + x.step() * 1.3 : x(id), i === 1 ? yy(v) + 12 : yy(v) - 8, name, { w: 600, h: 1, s: fs });
          });
          o += line(0, yy(iv), w, yy(iv), INK, 1, '4 3') + txt(w, yy(iv) - 34, `India ${ec.rs(iv)}`, { a: 'end', i: 1, h: 1 }) + line(w - 40, yy(iv) - 28, w - 40, yy(iv) - 3, INK) + line(0, h - 24, w, h - 24, '#cacad0');
          return svg(w, h, o, `Income per person in ${pc.length} states, from ${ec.rs(pc[0][1])} in ${st(pc[0][0])} to ${ec.rs(pc.at(-1)[1])} in ${st(pc.at(-1)[0])}`);
        },
      },
      {
        ch: 'Money',
        t: pg - rg < 1 ? 'Poorer states grow only a little faster than richer ones' : 'Poorer states are catching up',
        d: `If poor states grew much faster, the dots would slope down from left to right. They barely do. States below the national average grew ${pg.toFixed(1)}% a year per person; those above it, ${rg.toFixed(1)}%. At this rate the gap closes very slowly. Bigger circles hold more people.`,
        m: `Income per person in ${y} (₹, log scale) and its growth a year after inflation, ${ec.fy(ec.Y - 5)} to ${y}, states with over 1 crore people`,
        src: `${RBI}, Tables 9 and 10. The two averages count every state once. The five years include the 2020-21 slump`,
        rows: [['State', 'Income per person', 'Growth a year'], ...[...poor, ...rich].sort((a, b) => vals('epc').get(a) - vals('epc').get(b)).map(id => [st(id), ec.rs(vals('epc').get(id)), `${gr.get(id).toFixed(1)}%`])],
        draw: w => {
          const h = w < 500 ? 400 : 440,
            pts = [...poor, ...rich].map(id => ({ id, a: vals('epc').get(id), b: gr.get(id), p: P.s.get(id).pop })),
            x = d3.scaleLog([60000, 560000], [34, w - 10]),
            yy = d3.scaleLinear([0, 7.5], [h - 34, 10]),
            r = d3.scaleSqrt([0, 2.5e8], [0, w < 500 ? 19 : 28]),
            used = [];
          let o = [0, 2, 4, 6].map(t => line(34, yy(t), w - 10, yy(t)) + txt(28, yy(t) + 4, `${t}%`, { a: 'end', c: MUTE, s: 12 })).join('');
          o += [70000, 100000, 200000, 400000].map(t => txt(x(t), h - 14, t < 1e5 ? '₹70,000' : `₹${t / 1e5} lakh`, { a: 'middle', c: MUTE, s: 12 })).join('');
          o += line(x(iv), 10, x(iv), h - 34, INK, 1, '4 3') + txt(x(iv) + 5, 20, 'India’s income', { i: 1, s: 12 });
          pts.sort((a, b) => b.p - a.p);
          const cs = pts.map(q => ({ ...q, cx: x(q.a), cy: yy(q.b), r: Math.max(4, r(q.p)) }));
          cs.forEach(q => (o += tip(`${st(q.id)}|${ec.rs(q.a)} a year, growing ${q.b.toFixed(1)}% a year`, `<circle class="chdot" cx="${q.cx.toFixed(1)}" cy="${q.cy.toFixed(1)}" r="${q.r.toFixed(1)}" fill="${q.a < iv ? AMBER : TEAL}" fill-opacity=".78" stroke="#fff"/>`)));
          const fs = w < 500 ? 11 : 12,
            hit = b => used.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1]) || b[0] < 36 || b[2] > w - 2;
          cs.forEach(q => used.push([q.cx - q.r * 0.75, q.cy - q.r * 0.75, q.cx + q.r * 0.75, q.cy + q.r * 0.75]));
          for (const q of cs) {
            const n = sh(st(q.id)),
              tw = n.length * fs * 0.56;
            for (const [dx, dy, a] of [[q.r + 4, 4, 'start'], [-q.r - 4, 4, 'end'], [0, -q.r - 5, 'middle'], [0, q.r + 13, 'middle']]) {
              const lx = q.cx + dx - (a === 'end' ? tw : a === 'middle' ? tw / 2 : 0),
                b = [lx, q.cy + dy - fs, lx + tw, q.cy + dy + 3];
              if (hit(b)) continue;
              used.push(b);
              o += txt(q.cx + dx, q.cy + dy, n, { a, s: fs, w: 550, h: 1 });
              break;
            }
          }
          return svg(w, h, o, `${pts.length} states by income and growth. There is hardly any pattern between the two`);
        },
        key: [[AMBER, 'Below India’s income'], [TEAL, 'Above it']],
      },
      {
        ch: 'Money',
        t: `${share(top3 * 100)} rupees are earned in three states`,
        d: `${names(sdp, 3)} make ${Math.round(top3 * 100)}% of the income of all states between them, with ${Math.round((d3.sum(sdp.slice(0, 3), q => P.s.get(q[0]).pop) / A.pop) * 100)}% of the people. ${st(sdp[0][0])} alone earns ${ec.crore(sdp[0][1])}. The area of each box is the size of that state’s economy.`,
        m: `Size of each state’s economy, ${y}`,
        src: `${RBI}, Table 5`,
        rows: [['State', 'Size of the economy'], ...sdp.map(q => [st(q[0]), ec.crore(q[1])])],
        draw: w => {
          const h = w < 500 ? 420 : 430,
            root = d3.hierarchy({ c: sdp.map(([id, v]) => ({ id, v })) }, d => d.c).sum(d => d.v || 0);
          d3.treemap().size([w, h]).paddingInner(2).tile(d3.treemapSquarify.ratio(1.2))(root);
          let o = '';
          root.leaves().forEach((l, i) => {
            const bw = l.x1 - l.x0,
              bh = l.y1 - l.y0,
              n = sh(st(l.data.id)),
              hot = i < 3,
              fs = Math.min(w < 500 ? 13 : 16, (bw - 13) / (Math.max(...n.split(' ').map(q => q.length)) * 0.6)),
              ls = n.length * fs * 0.6 > bw - 12 ? n.split(' ') : [n];
            let t = '';
            if (fs >= 9.5 && bh > ls.length * fs * 1.15 + 6 && bw > 30) {
              t = ls.map((q, j) => txt(l.x0 + 7, l.y0 + fs + 4 + j * fs * 1.12, q, { s: +fs.toFixed(1), w: 650, c: hot ? '#ffffff' : INK })).join('');
              if (bh > ls.length * fs * 1.15 + 26 && bw > 66) t += txt(l.x0 + 7, l.y0 + ls.length * fs * 1.12 + fs + 6, `${((l.value / tot) * 100).toFixed(l.value / tot < 0.095 ? 1 : 0)}%`, { s: 13, c: hot ? '#ffffff' : MUTE });
            }
            o += tip(`${st(l.data.id)}|${ec.crore(l.value)}, ${((l.value / tot) * 100).toFixed(1)}% of the total`, `<rect class="chdot" style="--i:${i * 2}" x="${l.x0.toFixed(1)}" y="${l.y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${hot ? '#1f7a4d' : i % 2 ? '#c4e5cf' : '#b5dec3'}"/>${t}`);
          });
          return svg(w, h, o, `Boxes sized by economy. The largest are ${names(sdp, 3)}`);
        },
      },
      {
        ch: 'Money',
        t: `Farming still earns ${Math.round(fa[1])}% of ${st(fa[0])}’s income`,
        d: `In Karnataka, Kerala and Telangana, services such as software, shops and banks bring in over two-thirds. Gujarat leans on industry. ${st(fa[0])} still lives by its fields more than any other state, and that ties its income to the rain.`,
        m: `What each state’s income is made of, the 12 biggest economies, %, ${y}`,
        src: `${RBI}, Table 7. Industry includes mining, power and building`,
        rows: [['State', 'Farming', 'Industry', 'Services'], ...sdp.slice(0, 12).map(q => [st(q[0]), ...['eagri', 'eind', 'esvc'].map(k => pct(vals(k).get(q[0])))])],
        key: [[AMBER, 'Farming'], [PURPLE, 'Industry'], [TEAL, 'Services']],
        draw: w => {
          const L = sdp.slice(0, 12).map(q => q[0]).sort((a, b) => vals('eagri').get(b) - vals('eagri').get(a)),
            lw = w < 500 ? 108 : 140,
            rh = w < 500 ? 29 : 32,
            x = d3.scaleLinear([0, 100], [lw, w]);
          let o = '';
          L.forEach((id, i) => {
            const yy = i * rh;
            let a = 0,
              g = txt(0, yy + rh / 2 + 3, st(id), { w: 550, s: w < 500 ? 12 : 14 });
            const v = ['eagri', 'eind', 'esvc'].map(k => vals(k).get(id));
            g += `<g class="growx" style="transform-origin:${lw}px 0;--i:${i * 2}">`;
            v.forEach((q, j) => {
              g += `<rect x="${(x(a) + (j ? 1 : 0)).toFixed(1)}" y="${yy + 3}" width="${Math.max(0, x(a + q) - x(a) - (j ? 1 : 0)).toFixed(1)}" height="${rh - 9}" fill="${[AMBER, PURPLE, TEAL][j]}"/>`;
              if (x(a + q) - x(a) > 26) g += txt((x(a) + x(a + q)) / 2, yy + rh / 2 + 3, String(Math.round(q)), { a: 'middle', c: '#ffffff', w: 650, s: 12 });
              a += q;
            });
            o += tip(`${st(id)}|Farming ${Math.round(v[0])}%, industry ${Math.round(v[1])}%, services ${Math.round(v[2])}%`, g + '</g>');
          });
          return svg(w, L.length * rh, o, `Farming, industry and services as shares of income in 12 states`);
        },
      },
      {
        ch: 'Homes',
        t: `Almost every home has power, but ${Math.round((100 - A.toilet) / 10)} in 10 lack a good toilet`,
        d: `Wires and water have reached nearly everyone. The last steps are harder: an improved toilet that no other home shares, a stove that doesn’t burn wood or dung, and someone in the family with health cover.`,
        m: 'Share of people or homes with each, India, %, 2019–21',
        src: `${NFHS}. Electricity, water and toilets count people; cooking fuel and health cover count homes`,
        rows: [['Measure', 'India'], ['Electricity at home', pct(A.elec)], ['Improved drinking water', pct(A.water)], ['Improved toilet, not shared', pct(A.toilet)], ['Clean cooking fuel', pct(A.fuel)], ['Health cover', pct(A.cover)]],
        draw: w => {
          const L = [['Electricity', A.elec], ['Improved drinking water', A.water], ['Improved toilet, not shared', A.toilet], ['Clean cooking fuel', A.fuel], ['Health cover', A.cover]],
            rh = 58,
            x = d3.scaleLinear([0, 100], [0, w - 58]);
          return svg(
            w,
            L.length * rh,
            L.map(([n, v], i) => tip(`${n}|${v.toFixed(1)}% have it, ${(100 - v).toFixed(1)}% do not`, `${txt(0, i * rh + 16, n, { w: 600, s: 14 })}<rect x="0" y="${i * rh + 24}" width="${x(100)}" height="20" rx="3" fill="#f0ead9"/><rect class="growx" style="--i:${i * 4}" x="0" y="${i * rh + 24}" width="${x(v).toFixed(1)}" height="20" rx="3" fill="#a96a10"/>${txt(x(100) + 10, i * rh + 40, `${Math.round(v)}%`, { w: 700, s: 18 })}`)).join(''),
            L.map(q => `${q[0]} ${Math.round(q[1])}%`).join(', '),
          );
        },
      },
      {
        ch: 'Homes',
        t: `${share(A.fuel)} homes cook with clean fuel`,
        d: `In cities like Hyderabad almost every kitchen uses gas. In the West Khasi Hills of Meghalaya, ${pct(fuelD.at(-1)[1])} do; most homes there burn wood. Smoke from wood and dung harms the people who cook, mostly women.`,
        m: 'Homes that cook with gas, electricity or biogas, by district, %, 2019–21',
        src: NFHS,
        rows: [['District', 'Clean cooking fuel'], ...fuelD.slice(0, 5).map(q => [dn(q[0]), pct(q[1])]), ['…', '…'], ...fuelD.slice(-5).map(q => [dn(q[0]), pct(q[1])])],
        map: { k: 'fuel', lay: 1, vals: dv('fuel'), f: pct, pins: [fuelD.find(q => dn(q[0]) === 'Hyderabad')?.[0], fuelD.at(-1)[0]].filter(Boolean) },
      },
      {
        ch: 'Land',
        t: `${share(below(300))} of India lies below 300 metres`.replace(/half of India/, 'half of India'),
        d: `Line up every piece of India from the lowest to the highest. Most of the line is low: plains, coasts and the Deccan plateau. Then it shoots up. The highest ${Math.round(100 - below(3000))}% of the land, above 3,000 metres, is nearly all Himalaya and Ladakh.`,
        m: 'Height of the land in metres, all of India from lowest to highest, % of its area',
        src: 'Measured on this map: heights are averages over about 9 km, in steps of 28 m (Mapzen terrain)',
        rows: [['Height', 'Share of India below it'], ...[100, 300, 600, 1000, 2000, 3000, 5000].map(m => [`${fmt(m)} m`, `${Math.round(below(m))}%`])],
        draw: w => {
          const h = w < 500 ? 300 : 360,
            a = hy.filter((_, i) => i % 60 === 0 || i === hy.length - 1).map(q => [100 - q[0], q[1]]).reverse(),
            x = d3.scaleLinear([0, 100], [44, w - 8]),
            yy = d3.scaleLinear([0, 6000], [h - 26, 12]),
            ar = d3.area().x(q => x(q[0])).y0(yy(0)).y1(q => yy(q[1])),
            b3 = below(300),
            b30 = below(3000);
          let o = [0, 2000, 4000, 6000].map(t => line(44, yy(t), w - 8, yy(t)) + txt(38, yy(t) + 4, t ? fmt(t) : '0', { a: 'end', c: MUTE, s: 12 })).join('');
          o += [0, 25, 50, 75, 100].map(t => txt(x(t), h - 8, `${t}%`, { a: t === 100 ? 'end' : 'middle', c: MUTE, s: 12 })).join('');
          o += `<defs><linearGradient id="chH" x1="0" x2="1"><stop offset="0" stop-color="#8bb277"/><stop offset=".55" stop-color="#c9b98a"/><stop offset=".88" stop-color="#a07a50"/><stop offset="1" stop-color="#e9e6e1"/></linearGradient></defs><path class="fadein" d="${ar(a)}" fill="url(#chH)" stroke="#5a4632" stroke-width="1.500"/>`;
          o += line(x(b3), yy(300), x(b3), yy(1500), INK) + txt(x(b3), yy(1500) - 24, `${Math.round(b3)}% of India`, { a: 'middle', w: 650, h: 1 }) + txt(x(b3), yy(1500) - 8, 'is below 300 m', { a: 'middle', i: 1, h: 1 });
          o += line(x(b30), yy(3000), x(b30) - 46, yy(3900), INK) + txt(x(b30) - 50, yy(3900) - 14, `${Math.round(100 - b30)}% is above 3,000 m:`, { a: 'end', w: 650, h: 1 }) + txt(x(b30) - 50, yy(3900) + 3, 'the Himalaya and Ladakh', { a: 'end', i: 1, h: 1 });
          return svg(w, h, o, `${Math.round(b3)}% of India is below 300 metres and ${Math.round(100 - b30)}% above 3,000 metres`);
        },
      },
      {
        ch: 'Land',
        t: 'India’s coast grew by almost half without gaining any land',
        d: `For decades the official coast was 7,517 km long. Then it was measured again on more detailed maps, which follow every creek and island, and it came to 11,099 km. This map uses a point every 300 metres and finds even more. The closer you look, the longer a coast gets.`,
        m: 'Length of India’s coastline, km',
        src: 'Government of India; the last bar is measured on this map',
        rows: [['How it was measured', 'Length'], ['Official, from the 1970s', '7,517 km'], ['Official, measured again', '11,099 km'], ['This map, a point every 300 m', `about ${fmt(Math.round((H.F2?.coastKm || 14049) / 1000) * 1000)} km`]],
        draw: w => {
          const c = Math.round((H.F2?.coastKm || 14049) / 1000) * 1000,
            L = [['Official, from the 1970s', 7517, 3], ['Official, measured again', 11099, 9], ['This map, a point every 300 m', c, 24]],
            rh = 92,
            x = d3.scaleLinear([0, c * 1.02], [0, w - 4]);
          return svg(
            w,
            L.length * rh - 8,
            L.map(([n, v, k], i) => {
              // the same coast, drawn with more and more wiggles
              const len = x(v),
                rr = d3.randomLcg(0.4 + i / 10),
                m = Math.round((len / w) * k * 5),
                pts = Array.from({ length: m + 1 }, (_, j) => [(j / m) * len, i * rh + 58 + (j && j < m ? (rr() - 0.5) * 24 : 0)]);
              return tip(`${n}|${i === 2 ? 'about ' : ''}${fmt(v)} km`, `${txt(0, i * rh + 16, n, { w: 600, s: 14 })}${txt(Math.min(w, Math.max(len, n.length * 7.6 + 100)), i * rh + 16, `${i === 2 && w > 500 ? 'about ' : ''}${fmt(v)} km`, { a: 'end', w: 700, s: 16 })}<path class="drawin" pathLength="1" d="${d3.line().curve(d3.curveCatmullRom)(pts)}" fill="none" stroke="#2f78a8" stroke-width="3" stroke-linecap="round"/>`);
            }).join(''),
            L.map(q => `${q[0]}: ${fmt(q[1])} km`).join(', '),
          );
        },
      },
    ].map((c, i) => ({ ...c, i }));
  }

  // ---------- the maps: India once, recoloured as the reader moves on
  let G = null; // projected shapes for one canvas size
  function shapes(W, H) {
    if (G?.W === W && G.H === H) return G;
    const all = { type: 'FeatureCollection', features: [...I.feat[0].values()] },
      pr = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], all),
      p2 = f => new Path2D(d3.geoPath(pr)(f) || '');
    return (G = { W, H, pr, d: [...I.feat[1]].map(([id, f]) => [id, p2(f), X.districts[id - 1]?.[1]]), s: [...I.feat[0].values()].map(p2) });
  }
  function paintMap(cv, m, from, t) {
    const dpr = Math.min(2, devicePixelRatio || 1),
      W = cv.clientWidth,
      H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr)) ((cv.width = Math.round(W * dpr)), (cv.height = Math.round(H * dpr)));
    const g = cv.getContext('2d'),
      S = shapes(W, H),
      col = (q, id, s) => {
        const v = q.vals.get(q.lay ? id : s);
        return Number.isFinite(v) ? q.scale(v) : '#ececf0';
      };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round';
    for (const [id, p, s] of S.d) {
      const b = col(m, id, s);
      g.fillStyle = g.strokeStyle = from && t < 1 ? d3.interpolateRgb(col(from, id, s), b)(t) : b;
      g.lineWidth = 0.7;
      g.fill(p);
      g.stroke(p);
    }
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.1;
    for (const p of S.s) g.stroke(p);
    if (t < 1) return;
    // the places the text talks about
    g.textBaseline = 'middle';
    const put = [];
    for (const id of m.pins) {
      const c = m.lay ? X.districts[id - 1].slice(2, 4) : X.statePts[id - 1],
        [x, y] = S.pr(c),
        a = sh(m.lay ? X.districts[id - 1][0] : st(id)),
        b = m.f(m.vals.get(id)),
        fs = W < 420 ? 12 : 14;
      g.font = `650 ${fs}px Inter, Helvetica, Arial, sans-serif`;
      const wa = g.measureText(a + ' ').width;
      g.font = `450 ${fs}px Inter, Helvetica, Arial, sans-serif`;
      const w = wa + g.measureText(b).width + 16,
        h = fs + 12,
        spot = [[16, -34], [-w - 16, -34], [16, 16], [-w - 16, 16], [-w / 2, -48], [-w / 2, 30]].map(([dx, dy]) => [x + dx, y + dy]).find(([X0, Y0]) => X0 > 2 && X0 + w < W - 2 && Y0 > 2 && Y0 + h < H - 2 && !put.some(q => q[0] < X0 + w && q[0] + q[2] > X0 && q[1] < Y0 + h && q[1] + q[3] > Y0)) || [Math.max(2, Math.min(W - w - 2, x + 16)), Math.max(2, y - 34)];
      put.push([...spot, w, h]);
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(Math.max(spot[0], Math.min(spot[0] + w, x)), Math.max(spot[1], Math.min(spot[1] + h, y)));
      g.stroke();
      g.fillStyle = '#ffffff';
      g.fillRect(...spot, w, h);
      g.strokeRect(...spot, w, h);
      g.beginPath();
      g.arc(x, y, 3.6, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.font = `650 ${fs}px Inter, Helvetica, Arial, sans-serif`;
      g.fillText(a, spot[0] + 8, spot[1] + h / 2 + 0.5);
      g.font = `450 ${fs}px Inter, Helvetica, Arial, sans-serif`;
      g.fillText(b, spot[0] + 8 + wa, spot[1] + h / 2 + 0.5);
    }
  }

  // ---------- the page
  const svgI = d => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`,
    SHARE = svgI('M12 15V4m0 0L8 8m4-4 4 4M5 12v7h14v-7'),
    SAVE = svgI('M12 4v11m0 0l-4-4m4 4l4-4M5 19h14');
  const words = c => `<div class="chtxt" data-k="${c.i}"><p class="chno">${c.ch} · ${c.i + 1} of ${LIST.length}</p><h2>${esc(c.t)}</h2><p>${esc(c.d)}</p></div>`,
    foot = c =>
      `<p class="chsrc">Source: ${esc(c.src)}.</p><div class="chact"><button class="textbtn" data-share="${c.i}">${SHARE}<span>Share</span></button><button class="textbtn" data-save="${c.i}">${SAVE}<span>Save picture</span></button><details><summary>See the numbers</summary><div class="chtab" tabindex="0" role="region" aria-label="The numbers"><table><thead><tr>${c.rows[0].map(q => `<th scope="col">${esc(q)}</th>`).join('')}</tr></thead><tbody>${c.rows.slice(1).map(r => `<tr>${r.map((q, j) => (j ? `<td>${esc(q)}</td>` : `<th scope="row">${esc(q)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div></details></div>`,
    keyOf = c => (c.map ? `<div class="chkey">${colourBar(c.map.scale, c.map.f)}</div>` : c.key ? `<p class="chleg">${c.key.map(([q, n]) => `<span><i style="background:${q}"></i>${n}</span>`).join('')}</p>` : '');
  function sections() {
    const out = [];
    for (let i = 0; i < LIST.length; i++) {
      const c = LIST[i];
      if (c.map && LIST[i + 1]?.map) {
        // two maps in a row share one that stays in view and changes colour
        const two = [c, LIST[++i]];
        out.push(`<section class="chs chstick" data-ks="${two.map(q => q.i).join()}"><div class="chsteps">${two.map(words).join('')}</div><figure class="chfig"><figcaption class="chm0">${esc(c.m)}</figcaption><div class="chk0">${keyOf(c)}</div><canvas class="chmap" role="img" aria-label="${esc(c.t)}"></canvas><div class="chf0">${foot(c)}</div></figure></section>`);
      } else
        out.push(`<section class="chs" data-ks="${c.i}">${words(c)}<figure class="chfig"><figcaption>${esc(c.m)}</figcaption>${keyOf(c)}${c.map ? `<canvas class="chmap" role="img" aria-label="${esc(c.t)}"></canvas>` : '<div class="chsvg"></div>'}${foot(c)}</figure></section>`);
    }
    return out.join('');
  }
  const drawn = new Map(); // canvas → the measure it shows
  function drawIn(sec, k) {
    const c = LIST[k],
      cv = sec.querySelector('canvas'),
      box = sec.querySelector('.chsvg');
    if (box) {
      const w = Math.max(300, Math.min(760, box.clientWidth));
      if (box._w === w) return;
      const first = !box._w;
      box._w = w;
      box.innerHTML = c.draw(w);
      if (first && !calm.matches) requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in')));
      else box.classList.add('in', 'still');
      return;
    }
    const was = drawn.get(cv);
    if (was === c.map && cv._w === cv.clientWidth) return;
    const move = was && was !== c.map && !calm.matches;
    drawn.set(cv, c.map);
    cv._w = cv.clientWidth;
    if (sec.classList.contains('chstick') && was !== c.map) {
      sec.querySelector('.chm0').textContent = c.m;
      sec.querySelector('.chk0').innerHTML = keyOf(c);
      sec.querySelector('.chf0').innerHTML = foot(c);
      cv.setAttribute('aria-label', c.t);
    }
    cancelAnimationFrame(cv._r);
    if (!move) return paintMap(cv, c.map, null, 1);
    const t0 = performance.now(),
      go = n => {
        const t = Math.min(1, (n - t0) / 700);
        paintMap(cv, c.map, was, t < 1 ? d3.easeCubicInOut(t) : 1);
        if (t < 1 && page) cv._r = requestAnimationFrame(go);
      };
    cv._r = requestAnimationFrame(go);
  }
  async function open(at = 0) {
    if (page) return;
    back = document.activeElement;
    document.body.insertAdjacentHTML('beforeend', '<div class="studio chpage" id="chPage" role="dialog" aria-modal="true" aria-label="India in 12 charts"><p class="chload" role="status"><span class="spin" aria-hidden="true"></span>Drawing the charts…</p></div>');
    const el = (page = $('chPage'));
    await Promise.all([app.vfacts.preload(), app.sr.load(0), app.econ.load(), I.districts()]);
    if (page !== el) return; // closed while loading
    if (!LIST) {
      LIST = build();
      for (const c of LIST) if (c.map) c.map.scale = niceScale([...c.map.vals.values()], rampFor(c.map.k));
    }
    const chs = [...new Set(LIST.map(c => c.ch))];
    page.innerHTML = `<header class="chtop"><button class="chbtn" id="chBack" aria-label="Back to the map">${svgI('M15 5l-7 7 7 7')}</button><b class="chname">India in 12 charts</b><nav aria-label="Chapters">${chs.map(c => `<button data-ch="${LIST.findIndex(q => q.ch === c)}">${c}</button>`).join('')}</nav><button class="chbtn wide" id="chShare" aria-label="Share">${SHARE}<span>Share</span></button><i class="chbar"><u id="chBar"></u></i></header>
      <div class="chin"><div class="chhero"><p class="chno">A five-minute read</p><h1>India in 12 charts</h1><p>Where people live, what they earn, what their homes have, and the land under them. Each chart answers one question.</p></div>${sections()}
      <footer class="chend"><h2>Want to look closer?</h2><div class="row"><button class="pill dark" id="chMap">Open the map</button><button class="pill" id="chFacts">More facts</button></div><p class="note">Made with Classic India from open data.</p></footer></div><div class="chtip" id="chTip" hidden></div>`;
    // which chart is being read: the last text whose top has passed the middle of the screen
    const secs = [...page.querySelectorAll('.chs')],
      steps = [...page.querySelectorAll('.chtxt')];
    const look = () => {
      if (!page) return;
      const h = page.clientHeight,
        max = page.scrollHeight - h;
      $('chBar').style.width = `${max > 0 ? Math.min(100, (page.scrollTop / max) * 100) : 0}%`;
      let k = -1;
      // on a phone the two shared maps cover the top, so their text counts as read further down
      steps.forEach((s, i) => s.querySelector('h2').getBoundingClientRect().top < h * (innerWidth >= 900 ? 0.6 : s.closest('.chstick') ? 0.94 : 0.5) && (k = i));
      if (page.scrollTop > max - 4) k = steps.length - 1;
      for (const s of secs) {
        const r = s.getBoundingClientRect();
        if (r.top > h * 1.05 || r.bottom < -h * 0.2) continue;
        const ks = s.dataset.ks.split(',').map(Number);
        drawIn(s, ks.length > 1 ? Math.max(ks[0], Math.min(ks.at(-1), k)) : ks[0]);
      }
      if (k !== now) {
        now = k;
        steps.forEach((s, i) => s.classList.toggle('on', i === k));
        const ch = LIST[Math.max(0, k)].ch;
        page.querySelectorAll('.chtop nav button').forEach(b => (LIST[+b.dataset.ch].ch === ch && k >= 0 ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
        app.share?.set({ charts: k + 1 });
      }
    };
    let raf = 0;
    const onScroll = () => (raf ||= requestAnimationFrame(() => ((raf = 0), look())));
    page.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    io = { off: () => removeEventListener('resize', onScroll) };
    now = -2;
    look();
    const to = (i, smooth) => {
      const s = steps[Math.max(0, Math.min(steps.length - 1, i))];
      const fig = innerWidth < 900 && s.closest('.chstick')?.querySelector('.chfig');
      page.scrollTo({ top: page.scrollTop + s.getBoundingClientRect().top - (fig ? 60 + fig.offsetHeight : innerWidth < 900 ? 84 : page.clientHeight * 0.2), behavior: smooth && !calm.matches ? 'smooth' : 'auto' });
    };
    if (at > 0) to(at - 1);
    $('chBack').onclick = () => close();
    $('chMap').onclick = () => close();
    $('chFacts').onclick = () => {
      close();
      app.vfacts.openTab('facts');
    };
    $('chShare').onclick = e => app.share.copy({ charts: 1 }, e.currentTarget.querySelector('span'));
    page.querySelectorAll('.chtop nav button').forEach(b => (b.onclick = () => to(+b.dataset.ch, true)));
    page.addEventListener('click', e => {
      const s = e.target.closest('[data-share]'),
        v = e.target.closest('[data-save]');
      if (s) app.share.copy({ charts: +s.dataset.share + 1 }, s.querySelector('span'));
      if (v) save(LIST[+v.dataset.save], v.lastChild);
    });
    // names and figures under the pointer
    const tipEl = $('chTip');
    page.addEventListener('pointermove', e => {
      const m = e.target.closest?.('.chm'),
        cv = e.target.closest?.('canvas');
      let t = m?.dataset.t;
      if (cv && G && drawn.get(cv)) {
        const q = drawn.get(cv),
          r = cv.getBoundingClientRect(),
          ll = G.W === cv.clientWidth ? G.pr.invert([e.clientX - r.left, e.clientY - r.top]) : null,
          id = ll && app.sr.ready(q.lay) ? app.sr.idAt(q.lay, ...ll) : 0,
          v = id && q.vals.get(id);
        if (id) t = `${q.lay ? `${X.districts[id - 1][0]}, ${st(X.districts[id - 1][1])}` : st(id)}|${Number.isFinite(v) ? q.f(v) : 'No figures'}`;
      }
      page.querySelectorAll('.chm.hot').forEach(x => x !== m && x.classList.remove('hot'));
      m?.classList.add('hot');
      tipEl.hidden = !t;
      if (!t) return;
      const [a, b] = t.split('|');
      tipEl.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`;
      const w = tipEl.offsetWidth;
      tipEl.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14))}px,${e.clientY + 70 > innerHeight ? e.clientY - 62 : e.clientY + 18}px)`;
    });
    page.addEventListener('pointerleave', () => (tipEl.hidden = true));
    app.sr.load(1);
    $('chBack').focus({ preventScroll: true, focusVisible: false });
  }
  function onKey(e) {
    if (!page) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      return close();
    }
    if (e.key !== 'Tab') return e.stopPropagation(); // the map's own keys rest
    const f = [...page.querySelectorAll('button,summary')].filter(x => x.offsetParent),
      a = document.activeElement;
    if (!f.length) return;
    if (!page.contains(a) || (e.shiftKey ? a === f[0] : a === f.at(-1))) {
      e.preventDefault();
      (e.shiftKey ? f.at(-1) : f[0]).focus();
    }
  }
  addEventListener('keydown', onKey, true);
  function close() {
    io?.off();
    page?.remove();
    page = null;
    G = null;
    drawn.clear();
    now = -1;
    app.share?.set(null);
    back?.isConnected && back.focus?.({ preventScroll: true });
  }

  // ---------- one chart as a picture: finding, measure, chart, source
  async function save(c, label) {
    const
      was = label.textContent;
    label.textContent = 'Making it…';
    const W = 1200,
      pad = 60,
      cv = document.createElement('canvas'),
      g = cv.getContext('2d'),
      serif = '"EB Garamond", Georgia, serif',
      sans = 'Inter, Helvetica, Arial, sans-serif',
      wrap = (t, w) => {
        const out = [''];
        for (const q of t.split(' ')) g.measureText(out.at(-1) + ' ' + q).width > w && out.at(-1) ? out.push(q) : (out[out.length - 1] += (out.at(-1) ? ' ' : '') + q);
        return out;
      };
    let art, ah;
    if (c.map) {
      const m = document.createElement('canvas');
      m.style.cssText = 'position:fixed;left:-9999px;top:0;width:760px;height:800px';
      document.body.append(m);
      const keep = G;
      G = null;
      paintMap(m, c.map, null, 1);
      G = keep;
      art = m;
      ah = 1137;
      m.remove();
    } else {
      const s = c.draw(720).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/class="[^"]*"/g, ''),
        [, vw, vh] = s.match(/viewBox="0 0 (\S+) (\S+)"/).map(Number);
      art = new Image();
      art.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', `<svg width="${vw * 2}" height="${vh * 2}" `));
      await art.decode();
      ah = ((W - pad * 2) * vh) / vw;
    }
    g.font = `600 52px ${serif}`;
    const head = wrap(c.t, W - pad * 2);
    g.font = `600 24px ${sans}`;
    const sub = wrap(c.m, W - pad * 2);
    g.font = `400 18px ${sans}`;
    const src = wrap(`Source: ${c.src}.`, W - pad * 2 - 220),
      items = c.map ? 74 : c.key ? 44 : 0,
      top = pad + head.length * 56 + sub.length * 32 + 26;
    cv.width = W;
    cv.height = Math.round(top + items + ah + 40 + src.length * 25 + pad);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, cv.height);
    g.fillStyle = INK;
    g.font = `600 52px ${serif}`;
    head.forEach((t, i) => g.fillText(t, pad, pad + 40 + i * 56));
    g.font = `600 24px ${sans}`;
    sub.forEach((t, i) => g.fillText(t, pad, pad + head.length * 56 + 30 + i * 32));
    if (c.key) {
      let x = pad;
      g.font = `500 20px ${sans}`;
      for (const [q, n] of c.key) {
        g.fillStyle = q;
        g.fillRect(x, top + 2, 20, 20);
        g.fillStyle = INK;
        g.fillText(n, x + 28, top + 19);
        x += g.measureText(n).width + 62;
      }
    }
    if (c.map) {
      const R = c.map.scale.range(),
        kw = 520 / R.length;
      R.forEach((q, i) => {
        g.fillStyle = q;
        g.fillRect(pad + i * kw, top, kw, 18);
      });
      g.fillStyle = INK;
      g.font = `500 18px ${sans}`;
      g.textAlign = 'center';
      c.map.scale.breaks.forEach((b, i) => g.fillText(c.map.f(b), pad + (i + 1) * kw, top + 42));
      g.textAlign = 'left';
    }
    g.drawImage(art, pad, top + items, W - pad * 2, ah);
    g.fillStyle = MUTE;
    g.font = `400 18px ${sans}`;
    src.forEach((t, i) => g.fillText(t, pad, top + items + ah + 48 + i * 25));
    g.fillStyle = INK;
    g.textAlign = 'right';
    g.font = `600 32px ${serif}`;
    g.fillText('Classic India', W - pad, top + items + ah + 50);
    cv.toBlob(b => {
      if (b) I.save(b, `india-chart-${c.i + 1}.png`);
      label.textContent = 'Saved';
      setTimeout(() => (label.textContent = was), 1500);
    }, 'image/png');
  }
  return { open, close, isOpen: () => !!page, list: () => LIST };
}
