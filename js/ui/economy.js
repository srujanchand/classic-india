// State economies from the RBI Handbook of Statistics on the Indian Economy 2025-26 (Tables 5–10, from the
// National Statistics Office): income (Net State Domestic Product), income per person, real growth, and
// what the economy is made of. Used by the state card (Economy tab), map shading and the Compare studio.
import { fmt, esc } from '../core/stats.js';

export function createEconomy(app) {
  const d3 = window.d3,
    { D } = app;
  let E = null,
    P = null;
  const load = () => (P ??= fetch('data/economy.json').then(r => r.json()).then(j => (E = j)));
  const Y = 2025; // the year every state has (2024-25); Nagaland's newest is 2023-24
  const fy = y => `${y - 1}-${String(y).slice(2)}`;
  const at = (arr, y) => arr?.[y - E.y0] ?? null;
  const lastYear = arr => {
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return E.y0 + i;
    return null;
  };
  // Indian-style money: ₹2.6 lakh, ₹14.6 lakh crore
  const rs = v => (v >= 1e5 ? `₹${(v / 1e5).toFixed(v < 1e6 ? 2 : 1)} lakh` : `₹${Math.round(v).toLocaleString('en-IN')}`);
  const crore = v => (v >= 1e5 ? `₹${(v / 1e5).toFixed(v < 1e6 ? 2 : 1)} lakh crore` : `₹${Math.round(v).toLocaleString('en-IN')} crore`);
  const pct = v => (v < 10 ? v.toFixed(1) : Math.round(v)) + '%';

  // the eleven activities, folded into names a reader knows
  const ACT = [
    ['agri', 'Farming, forests and fishing', 'farm'],
    ['mining', 'Mining', 'ind'],
    ['manuf', 'Factories', 'ind'],
    ['power', 'Power, gas and water', 'ind'],
    ['constr', 'Building', 'ind'],
    ['trade', 'Shops, repairs and hotels', 'svc'],
    ['transport', 'Transport and communication', 'svc'],
    ['finance', 'Banks and insurance', 'svc'],
    ['realty', 'Property and professional services', 'svc'],
    ['public', 'Government', 'svc'],
    ['other', 'Other services', 'svc'],
  ];
  const yearFor = name => (E.pc[name] && at(E.pc[name], Y) != null ? Y : E.pc[name] ? lastYear(E.pc[name]) : null);

  function stat(name) {
    if (!E || !E.pc[name]) return null;
    const y = yearFor(name),
      mixRow = E.mix[name]?.[y],
      tot = mixRow?.[11],
      share = {};
    if (mixRow && tot) ACT.forEach(([k], i) => (share[k] = (mixRow[i] / tot) * 100));
    const grp = g => ACT.filter(a => a[2] === g).reduce((s, [k]) => s + (share[k] || 0), 0),
      sR = E.sdpR[name],
      g5 = at(sR, y) && at(sR, y - 5) ? (Math.pow(at(sR, y) / at(sR, y - 5), 1 / 5) - 1) * 100 : NaN,
      pR = E.pcR[name],
      gp5 = at(pR, y) && at(pR, y - 5) ? (Math.pow(at(pR, y) / at(pR, y - 5), 1 / 5) - 1) * 100 : NaN,
      yl = lastYear(E.pc[name]);
    return {
      name,
      y,
      pc: at(E.pc[name], y),
      sdp: at(E.sdp[name], y),
      g5,
      gp5,
      share,
      farm: tot ? grp('farm') : NaN,
      ind: tot ? grp('ind') : NaN,
      svc: tot ? grp('svc') : NaN,
      newer: yl > y ? { y: yl, pc: at(E.pc[name], yl), sdp: at(E.sdp[name], yl) } : null,
    };
  }
  const india = y => at(E.pc.India, y);
  const indiaG5 = y => (Math.pow(at(E.pcR.India, y) / at(E.pcR.India, y - 5), 1 / 5) - 1) * 100;

  // measures for shading, ranks and the Compare studio: [key, label, value(stat), format, India value]
  const MEAS = [
    ['epc', 'Income per person', s => s.pc, rs, () => india(Y)],
    ['egr', 'Real growth per person a year', s => s.gp5, v => (v >= 0 ? '' : '−') + Math.abs(v).toFixed(1) + '%', () => NaN],
    ['esdp', 'Size of the economy', s => s.sdp, crore, () => NaN],
    ['eagri', 'Share from farming', s => s.farm, pct, () => NaN],
    ['eind', 'Share from industry', s => s.ind, pct, () => NaN],
    ['esvc', 'Share from services', s => s.svc, pct, () => NaN],
  ];
  const byKey = Object.fromEntries(MEAS.map(m => [m[0], m]));
  // value for every state on the map: Map state id → value
  function values(k) {
    const out = new Map();
    D.names.forEach((n, i) => {
      const s = stat(n),
        v = s && byKey[k][2](s);
      if (Number.isFinite(v)) out.set(i + 1, v);
    });
    return out;
  }
  function rank(k, name) {
    const all = [...values(k)].sort((a, b) => b[1] - a[1]),
      i = all.findIndex(([id]) => D.names[id - 1] === name);
    return i < 0 ? null : [i + 1, all.length];
  }
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // income per person over the years, the state against all of India (current prices)
  function trendSVG(name) {
    const W = 340,
      H = 150,
      m = { l: 48, r: 72, t: 12, b: 24 },
      ser = [name, 'India'].map(n => E.pc[n].map((v, i) => [E.y0 + i, v]).filter(p => p[1] != null)),
      x = d3.scaleLinear([E.y0, E.y0 + E.pc.India.length - 1], [m.l, W - m.r]),
      ymax = d3.max(ser.flat(), p => p[1]),
      y = d3.scaleLinear([0, ymax * 1.05], [H - m.b, m.t]).nice(4),
      line = d3.line(p => x(p[0]), p => y(p[1])),
      col = ['#33823f', '#63636b'],
      ticks = y.ticks(4),
      last = ser.map(s => s[s.length - 1]);
    // end labels, nudged apart if they would touch
    const ly = last.map(p => y(p[1]));
    if (Math.abs(ly[0] - ly[1]) < 13) {
      const mid = (ly[0] + ly[1]) / 2,
        up = ly[0] <= ly[1] ? 0 : 1;
      ly[up] = mid - 7;
      ly[1 - up] = mid + 7;
    }
    const pts = ser[0]
      .map(
        p =>
          `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="7" fill="transparent"><title>${esc(name)}, ${fy(p[0])}: ${rs(p[1])} per person</title></circle>`,
      )
      .join('');
    return `<svg class="ectrend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income per person, ${esc(name)} against India, ${fy(E.y0)} to ${fy(last[0][0])}: from ${rs(ser[0][0][1])} to ${rs(last[0][1])}; India from ${rs(ser[1][0][1])} to ${rs(last[1][1])}.">
      ${ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="#ebedf0"/><text x="${m.l - 6}" y="${y(t) + 3.5}" text-anchor="end">${t ? (t / 1e5).toFixed(t % 1e5 ? 1 : 0) + ' lakh' : '0'}</text>`).join('')}
      ${[E.y0, 2017, 2021, last[0][0]].filter((v, i, a) => a.indexOf(v) === i).map(t => `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${fy(t)}</text>`).join('')}
      <path d="${line(ser[1])}" fill="none" stroke="${col[1]}" stroke-width="2" stroke-dasharray="4 3"/>
      <path d="${line(ser[0])}" fill="none" stroke="${col[0]}" stroke-width="2.2"/>
      ${last.map((p, i) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" fill="${col[i]}"/><text x="${x(p[0]) + 6}" y="${ly[i] + 3.5}" class="ecl" fill="${i ? '#3f3f46' : '#12522a'}">${i ? 'India' : esc(name.length > 11 ? name.split(' ')[0] : name)}</text>`).join('')}
      ${pts}</svg>`;
  }

  function cardHTML(name) {
    if (!E) {
      load().then(() => app.inspect.selected?.() && app.inspect.select(app.inspect.selected()));
      return '<p class="note">Loading state incomes…</p>';
    }
    const s = stat(name);
    if (!s)
      return `<p class="note">The RBI handbook has no separate income figures for ${esc(name)}.${name === 'Ladakh' ? ' Before 2019-20 Ladakh was counted with Jammu & Kashmir; after that neither figure includes it.' : ''}</p>`;
    const rp = rank('epc', name),
      rg = rank('egr', name),
      iv = india(s.y),
      vsI = s.pc / iv,
      bars = ACT.map(([k, n]) => [n, s.share[k]])
        .filter(q => Number.isFinite(q[1]))
        .sort((a, b) => b[1] - a[1]),
      mx = bars[0]?.[1] || 1;
    const sg = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
    return `<div class="kpis eckpis"><div><b>${rs(s.pc)}</b><span>income per person, ${fy(s.y)}</span></div><div><b>${crore(s.sdp).replace(/ lakh crore| crore/, '')}</b><span>${s.sdp >= 1e5 ? 'lakh crore' : 'crore'}, size of the economy</span></div><div><b>${Number.isFinite(s.gp5) ? sg(s.gp5) : '–'}</b><span>growth per person a year</span></div></div>
      <dl><dt>Income per person</dt><dd>${ord(rp[0])} of ${rp[1]} <small>(${vsI >= 1.05 ? `${vsI.toFixed(1)}× India’s` : vsI <= 0.95 ? `${Math.round(vsI * 100)}% of India’s` : 'about India’s'} ${rs(iv)})</small></dd>
      ${Number.isFinite(s.gp5) ? `<dt>Growth per person</dt><dd>${ord(rg[0])} of ${rg[1]} <small>(${fy(s.y - 5)} to ${fy(s.y)}, after inflation; India ${indiaG5(s.y).toFixed(1)}% a year)</small></dd>` : ''}
      ${Number.isFinite(s.g5) ? `<dt>Whole economy grew</dt><dd>${sg(s.g5)} a year <small>(same years, after inflation)</small></dd>` : ''}
      ${Number.isFinite(s.farm) ? `<dt>Made of</dt><dd>${pct(s.svc)} services · ${pct(s.ind)} industry · ${pct(s.farm)} farming</dd>` : ''}
      ${s.newer ? `<dt>${fy(s.newer.y)} early estimate</dt><dd>${rs(s.newer.pc)} per person</dd>` : ''}</dl>
      <p class="sub">Income per person, ${fy(E.y0)} onward</p>${trendSVG(name)}
      ${bars.length ? `<p class="sub">Where the income comes from, ${fy(s.y)}</p><div class="shares ecmix">${bars.map(([n, v]) => `<div><span>${esc(n)}</span><b>${pct(v)}</b><s style="width:${Math.max(2, (v / mx) * 100)}%"></s></div>`).join('')}</div>` : ''}
      <p class="note">Net State Domestic Product, ${fy(s.y)}, in rupees of that year; growth is after inflation (2011-12 prices). India’s line is national income per person.${s.y < Y ? ` ${fy(Y)} figures are not out yet for ${esc(name)}.` : ''}${name === 'Jammu & Kashmir' ? ' From 2019-20 the figures cover the Union Territory of Jammu & Kashmir only.' : ''}${['Assam', 'Haryana', 'Nagaland'].includes(name) ? ' The newest figures for this state are as of August 2025.' : ''} Source: RBI Handbook of Statistics on the Indian Economy 2025-26, Tables 5–10 (National Statistics Office).</p>`;
  }

  return {
    load,
    ready: () => !!E,
    stat,
    values,
    rank,
    MEAS,
    byKey,
    india,
    indiaG5,
    Y,
    fy,
    rs,
    crore,
    src: 'RBI Handbook of Statistics 2025-26 (NSO), state income 2024-25',
    cardHTML,
  };
}
