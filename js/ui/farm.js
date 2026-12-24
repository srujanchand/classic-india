// My farm: any district of India, any of 30 crops, in English, Telugu and Hindi. First the place, then five tabs:
//   what to grow (soil + water + rain, js/core/cropfit.js), my crop, water, money, and all of India on a map.
// The words are in farmwords.js and farmwords2.js, the names in farmnames.js, the D3 pictures in farmviz.js, the figures in
// data/farm/ (built by tools/farm_build.py and farm_water.py). What a farmer taps or types stays on the phone.
import { RAMPS } from '../core/palette.js';
import { calendar } from '../core/cropcal.js';
import { SEASONS, fit } from '../core/cropfit.js';
import { DEPTHS, SOILS, WATERS, art } from './farmart.js';
import { DIST, NEW, STATES } from './farmnames.js';
import { picture, scene, strips, year as yearOf } from './farmplan.js';
import { CROP, LINKS, U, WORDS, harvName, landName, landsName, perName } from './farmwords.js';
import { MORE } from './farmwords2.js';
import { MORE2 } from './farmwords3.js';
import { KIND, aquifer, fields, harvest, indiaMap, level, rainGrid, steps, swarm } from './farmviz.js';

for (const l in MORE) Object.assign(WORDS[l], MORE[l], { x: MORE2[l] });

const FONT = { te: 'noto-sans-telugu@5.3.1/telugu', hi: 'noto-sans-devanagari@5.3.2/devanagari' };
// The government's price for sale in 2026-27 and the cost it counted, ₹ per quintal. Press Information Bureau: 13 May 2026 (PRID 2260618);
// crops sown in winter, for sale in 2027-28, 30 September 2026 (PRID 2316941); jute, 24 February 2026 (PRID 2232106); sugarcane, 5 May 2026.
const MSP = {
  paddyK: [2441, 1627], paddyR: [2441, 1627], cotton: [8267, 5511], maizeK: [2410, 1544], maizeR: [2410, 1544], bajra: [2900, 1858], jowar: [4023, 2682], ragi: [5205, 3470],
  tur: [8450, 5496], moong: [8780, 5438], urad: [8200, 5418], soy: [5708, 3805], groundnut: [7517, 5011], sunflower: [8343, 5562], sesame: [10346, 6897],
  wheat: [2610, 1264], barley: [2286, 1447], gram: [5958, 3751], masoor: [7390, 3854], mustard: [6613, 3367], jute: [5925, 3662], cane: [365, 182],
};
const LATE = new Set(['wheat', 'barley', 'gram', 'masoor', 'mustard']); // the price is for the harvest sold in 2027
const SOUTH = new Set(['Tamil Nadu', 'Puducherry']); // most of their rain falls after October, so the whole year is counted
const icon = (p, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const BACK = 'M15 5l-7 7 7 7',
  SHARE = 'M12 15V4M8 7.500 12 3.500l4 4M5 12.500V19a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-6.500',
  SPEAK = 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  PLAY = 'M8 5.500v13l10.500-6.500Z',
  STOP = 'M8 6v12M16 6v12',
  RULE = 'M3 8.500h18v7H3ZM7 8.500v3M11 8.500v4M15 8.500v3',
  SAVE = 'M12 4v11M8 11l4 4 4-4M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3',
  RUPEE = 'M7 5h10M7 9h10M8 5c6 0 6 8 0 8h-1l7 7',
  DROP = 'M12 3.500c4 5 6 7.800 6 10.500a6 6 0 0 1-12 0c0-2.700 2-5.500 6-10.500Z',
  CAL = 'M5 6.500h14v13H5ZM5 10.500h14M9 4v4M15 4v4',
  AIM = 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 2v5M12 17v5M2 12h5M17 12h5',
  PIN = 'M12 21c4.500-5 7-8.300 7-11.500a7 7 0 0 0-14 0C5 12.700 7.500 16 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z';
const TABS = {
  grow: 'M12 21v-9M12 14c-5 0-7-3-7-7 5 0 7 3 7 7ZM12 12c0-4 2.500-7 7-7 0 4.500-2.500 7-7 7Z',
  crop: 'M4 20h16M7 20v-7M12 20V6M17 20v-10',
  water: 'M12 3.500c4 5 6 7.800 6 10.500a6 6 0 0 1-12 0c0-2.700 2-5.500 6-10.500Z',
  money: 'M7 5h10M7 9h10M8 5c6 0 6 8 0 8h-1l7 7',
  india: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14',
};
// a usual bigha in each state, in acres. It changes from place to place, so the farmer can type their own
const BIGHA = { Rajasthan: 0.625, Bihar: 0.625, Jharkhand: 0.625, Gujarat: 0.4, 'West Bengal': 0.33, Assam: 0.33, Tripura: 0.33, 'Madhya Pradesh': 0.275, Punjab: 0.25, Haryana: 0.25, 'Himachal Pradesh': 0.2, Uttarakhand: 0.186 };
const TURNS = { rain: 0, some: 3, most: 6, all: 10 }; // waterings the farmer is taken to have, until they say
const KG = { quintal: 100, kg: 1, bag50: 50, bag75: 75 },
  FEET = 3.281;

export function createFarm(app) {
  const $ = id => document.getElementById(id),
    d3 = window.d3,
    store = {
      get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    },
    fmt = v => Math.round(v).toLocaleString('en-IN'),
    esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    slug = n => n.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''),
    q1 = v => (v >= 50 ? fmt(v) : (Math.round(v * 10) / 10).toString()),
    file = n => fetch(`data/farm/${n}.json`).then(r => { if (!r.ok) throw new Error(`${n} ${r.status}`); return r.json(); });
  let F = null, map = null, page = null, back = null, lang = 'en', W = WORDS.en;
  let S = -1, D = -1, crop = 'paddyK', C = null; // state, district, crop and that crop's 26 years
  let mode = 'y', year = 0, timer = 0, turn = 0, wide = 'state'; // year 0: the usual harvest now
  let tab = 'grow', field = {}, season = '', asking = '', sort = 'fit', pair = [], plan = { land: 5, turns: 0 }, wells = null, mine = 0; // the farmer's own field; mine: depth of their well, metres
  const units = { land: 'acre', harvest: 'quintal', depth: 'feet', bigha: 0 }; // bigha 0: the usual one of the state
  const CC = new Map(), RR = new Map();

  // ---- measures: everything is kept in acres, quintals and metres, and turned into the farmer's own on the way out
  const bigha = () => units.bigha || BIGHA[F.st[S]?.n] || 0.62;
  function measure() {
    U.land = units.land;
    U.acres = { acre: 1, bigha: bigha(), hectare: 2.47105 }[units.land];
    U.harvest = units.harvest;
    U.kg = KG[units.harvest];
  }
  const big = v => (v * U.acres * 100) / U.kg,
    yq = v => q1(big(v)),
    deepU = () => (units.depth === 'feet' ? FEET : 1),
    depth = m => `${m * deepU() < 10 ? +(m * deepU()).toFixed(1) : Math.round(m * deepU())} ${units.depth === 'feet' ? W.feet : W.metre}`;

  // ---- names
  const dname = i => DIST[lang]?.[F.d[i][0]] || F.d[i][1],
    sname = s => (s < 0 ? W.india : STATES[lang]?.[F.st[s].n] || F.st[s].n),
    here = () => (D >= 0 ? dname(D) : sname(S)),
    cname = c => CROP[c][lang];

  // ---- figures. A summary row is [usual, lowest, highest, hundred acres, trend] for one crop
  const unpack = v => { const m = new Map(); for (let k = 0; k < v.length; k += 6) m.set(F.crops[v[k]], v.slice(k + 1, k + 6)); return m; },
    of = () => (D >= 0 ? F.sum[D] : S >= 0 ? F.st[S].sum : F.sumAll),
    order = m => [...m.keys()].sort((a, b) => m.get(b)[3] - m.get(a)[3]),
    inState = s => F.byState[s];
  async function loadCrop(c) {
    if (!CC.has(c)) CC.set(c, file(`crop-${c}`).then(o => new Map(Object.entries(o).map(([i, v]) => [+i, { a: v[0], y: v[1] }]))).catch(e => { CC.delete(c); throw e; }));
    return CC.get(c);
  }
  const loadRain = s => { if (!RR.has(s)) RR.set(s, file(`rain-${s}`).catch(e => { RR.delete(s); throw e; })); return RR.get(s); };
  // the whole old district's harvest in each year, for districts that have been split since
  const pooled = new Map();
  function series(i, c = crop, M = C) {
    const g = F.d[i][3];
    if (g < 0) return M.get(i)?.y || [];
    const key = c + g;
    if (!pooled.has(key)) {
      const m = F.d.map((d, k) => k).filter(k => F.d[k][3] === g && M.has(k)).map(k => M.get(k));
      pooled.set(key, d3.range(F.y[1] - F.y[0] + 1).map(t => { const v = m.filter(o => o.y[t] != null && o.a[t] > 0), a = d3.sum(v, o => o.a[t]); return a ? +(d3.sum(v, o => o.a[t] * o.y[t]) / a).toFixed(2) : null; }));
    }
    return pooled.get(key);
  }
  // a bad year: more than a fifth below the years around it (three before and three after)
  function record(i, c = crop, M = C) {
    const h = series(i, c, M), n = h.filter(v => v != null).length;
    if (n < 15) return null;
    const bad = h.map((v, t) => {
      const near = h.slice(Math.max(0, t - 3), t + 4).filter((w, k) => w != null && k !== Math.min(t, 3));
      return v != null && near.length >= 3 && v < 0.8 * d3.median(near);
    });
    return { h, bad, n: bad.filter(Boolean).length, of: n, years: bad.flatMap((b, t) => (b ? [F.y[0] + t] : [])) };
  }

  // ---- money: the usual and the lowest harvest here (or in the state) at the government price, less its average cost for all India, an acre
  function money(c) {
    const own = F.sum[D]?.get(c), y = own || F.st[S].sum.get(c), p = MSP[c];
    if (!y || !p) return null;
    // a bigger harvest costs more to grow: where the land gives more than the country does, half of the extra is charged for
    // the cost of paddy and maize is one figure for both seasons, so both seasons' harvest stands behind it
    const both = [c, c.replace(/[KR]$/, k => (k === 'K' ? 'R' : 'K'))].map(k => F.sumAll.get(k)).filter((v, i, l) => v && l.indexOf(v) === i),
      all = d3.sum(both, v => v[0] * v[3]) / d3.sum(both, v => v[3]), cost = p[1] * Math.max(all, (all + y[0]) / 2);
    return { left: y[0] * p[0] - cost, bad: y[1] * p[0] - cost, state: !own };
  }
  const rupee = v => { const t = v * U.acres; return `${t < 0 ? '−' : ''}₹${fmt(Math.abs(Math.abs(t) >= 1000 ? Math.round(t / 500) * 500 : Math.round(t / 100) * 100))}`; },
    low = t => (lang === 'en' ? t[0].toLowerCase() + t.slice(1) : t),
    south = () => SOUTH.has(F.st[S].n),
    span = (a, b) => { const i = Math.floor(a) % 12, j = Math.floor(b - 0.01) % 12; return i === j ? W.months[i] : `${W.months[i]}–${W.months[j]}`; },
    usualRain = () => { const m = rainAll?.[F.d[D][4]]; return m ? d3.range(12).map(k => d3.median(d3.range(k, m.length, 12), i => m[i])) : null; };

  // ---- the page
  const seg = (l, on, k) => `<div class="fmseg" role="group">${l.map(([v, t]) => `<button data-${k}="${v}" aria-pressed="${v === on}">${esc(t)}</button>`).join('')}</div>`;
  const picker = () => {
    const m = of(), l = order(m);
    if (!l.length) return `<p class="fmnone">${W.none(esc(here()))}</p>`;
    const cut = l.length > 10 ? 8 : l.length, first = l.slice(0, cut), more = l.slice(cut), b = c => `<button data-c="${c}" aria-pressed="${c === crop}">${art(c)}<span>${esc(cname(c))}</span></button>`;
    return `<section class="fmpick"><h2 class="fmh">${W.pickC}</h2><div class="fmcrops" role="group" aria-label="${esc(W.pickC)}">${first.map(b).join('')}</div>${more.length ? `<details class="fmmore"${more.includes(crop) ? ' open' : ''}><summary>${W.more(more.length)}</summary><div class="fmcrops">${more.map(b).join('')}</div></details>` : ''}</section>`;
  };
  const selects = () => {
    const by = l => l.sort((a, b) => a[1].localeCompare(b[1], lang)),
      opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${esc(t)}</option>`,
      ds = S < 0 ? [] : by([...inState(S).map(i => [i, dname(i)]), ...F.new.filter(([, i]) => F.d[i][2] === S).map(([n, i]) => [`n${i}:${n}`, `${NEW[lang]?.[n] || n} (${W.within(dname(i))})`])]);
    return `<label class="fmsel"><span>${W.pickS}</span><select id="fmS">${opt(-1, W.indiaAll, S < 0)}${by(F.st.map((s, i) => [i, sname(i)])).map(([i, t]) => opt(i, t, i === S)).join('')}</select></label>
      <label class="fmsel"><span>${W.pickD}</span><select id="fmD"${S < 0 ? ' disabled' : ''}>${opt(-1, S < 0 ? W.stateFirst : W.stateAll, D < 0)}${ds.map(([i, t]) => opt(i, t, i === D)).join('')}</select></label>`;
  };
  const mapCard = () => `<div class="fmmapbox"><div class="fmmapbar">${seg([['y', W.mapY], ['a', W.mapA]], mode, 'm')}<button class="fmout" id="fmOutBtn" hidden>${icon(BACK, 16)}${W.india}</button></div><div id="fmMap"></div><p class="fmkey" id="fmKey"></p>
      <div class="fmplay"><button id="fmPlay" aria-label="${esc(W.play)}">${icon(PLAY)}</button><input type="range" id="fmYear" min="${F.y[0]}" max="${F.y[1] + 1}" step="1" aria-label="${esc(W.yearL)}"><output id="fmYearT"></output></div></div>`;
  const top = () => (D < 0
    ? `<div class="fmhead"><div><h1>${W.title}</h1><p class="pgsay">${W.lead}</p><div id="fmForm">${form()}</div></div>${mapCard()}</div>`
    : `<div class="fmplace"><div><h1>${esc(dname(D))}</h1><p>${esc(sname(S))}</p></div><button class="pill" id="fmChange">${icon(PIN, 18)}${W.change}</button></div>
      <div class="fmtabs" role="tablist" aria-label="${esc(W.title)}">${Object.keys(TABS).map(k => `<button role="tab" id="fmT-${k}" aria-controls="fmAns" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-t="${k}">${icon(TABS[k], 22)}<span>${W.tabs[k]}</span></button>`).join('')}</div>`);

  // ---- cards about one crop
  function cards(rain) {
    const m = of(), row = m.get(crop);
    if (!row) return null;
    const [y, lo, hi] = row,
      up = D >= 0 ? F.st[S].sum.get(crop)?.[0] : S >= 0 ? F.sumAll.get(crop)[0] : NaN,
      bar = (n, v, k, d = '') => `<${d ? 'button' : 'div'} class="fmbar ${k}"${d}><span>${esc(n)}</span><i><b style="width:${((v / top) * 100).toFixed(1)}%"></b></i><em>${yq(v)}</em></${d ? 'button' : 'div'}>`;
    // who to stand beside: the districts next door, or the biggest growers of the state or the country
    const list = D >= 0 ? F.d[D][5].filter(i => F.sum[i].has(crop)).slice(0, 8).map(i => [i, F.sum[i].get(crop)]) : S >= 0 ? inState(S).filter(i => F.sum[i].has(crop)).map(i => [i, F.sum[i].get(crop)]) : F.st.map((s, i) => [i, s.sum.get(crop)]).filter(d => d[1]),
      near = (D >= 0 ? list : list.sort((a, b) => b[1][3] - a[1][3]).slice(0, 10)).sort((a, b) => b[1][0] - a[1][0]),
      best = D >= 0 && near[0] && near[0][1][0] > y * 1.08 ? near[0] : null,
      top = Math.max(y, up || 0, ...near.map(d => d[1][0])),
      p = MSP[crop], rec = D >= 0 ? record(D) : null, lev = rec ? (rec.n / rec.of < 0.1 ? 0 : rec.n / rec.of < 0.2 ? 1 : 2) : 0;
    const say1 = W.usual(yq(y)), say1b = W.range(yq(lo), yq(hi)),
      say1c = Number.isFinite(up) ? W.vs(y > up * 1.05 ? 1 : y < up * 0.95 ? -1 : 0, yq(up), D >= 0 ? sname(S) : W.india) : '',
      say2 = rec ? W.risk(rec.n, rec.of) : W.noRecord,
      grown = [...F.sum.keys()].filter(i => F.sum[i].has(crop)), rank = D >= 0 ? 1 + grown.filter(i => F.sum[i].get(crop)[0] > y).length : 0,
      badRain = rec && rain ? rec.years.filter(t => t >= F.ry[0]) : [], short = badRain.filter(t => rain.sum[t - F.ry[0]] < 0.9 * rain.mid),
      old = D >= 0 && F.d[D][3] >= 0 ? W.old(DIST[lang]?.[F.d.find(d => d[1] === F.g[F.d[D][3]])?.[0]] || F.g[F.d[D][3]]) : '';
    return {
      say: [`${here()}. ${cname(crop)}.`, say1, say1b, say1c, D >= 0 ? say2 : ''].join(' '),
      give: `<section class="fmsec" data-k="yield"><h2>${W.q1}</h2><p class="fmwhere">${esc(cname(crop))}, ${esc(here())}</p>
        <p class="fmbig"><b>${yq(y)}</b><span>${W.qa}</span></p><p class="fmsay">${say1b} ${esc(say1c)}</p>
        <div class="fmbars"><h3>${D >= 0 ? W.near : S >= 0 ? W.topD : W.topS}</h3>${D >= 0 ? bar(dname(D), y, 'me') : ''}${near.map(([i, v]) => bar(D >= 0 || S >= 0 ? dname(i) : sname(i), v[0], '', D >= 0 || S >= 0 ? ` data-d="${i}"` : ` data-s="${i}"`)).join('')}${Number.isFinite(up) ? bar(D >= 0 ? sname(S) : W.india, up, 'all') : ''}</div>
        ${best ? `<p class="fmtip">${W.best(esc(dname(best[0])), yq(best[1][0]))}</p>` : ''}</section>`,
      fail: `<section class="fmsec" data-k="risk"><h2>${W.q2}</h2><p class="fmwhere">${esc(cname(crop))}, ${esc(here())}</p>
        ${rec ? `<p class="fmbig l${lev}"><b>${W.level[lev]}</b></p><p class="fmsay">${say2}${short.length ? ` ${W.badRain(short.length, badRain.length)}` : ''}</p><div class="fmviz" id="fmHar"></div>
        <p class="fmsm fmkeys">${rain ? `<span><i class="dot rain"></i>${rain.part === 'k' ? W.rainK : W.rainY}</span>` : ''}<span><i class="dot ok"></i>${W.harvestW}</span><span><i class="dot bad"></i>${W.badW}</span></p>${old ? `<p class="fmsm">${esc(old)}</p>` : ''}` : `<p class="fmsay first">${say2}</p>`}</section>`,
      stand: `<section class="fmsec" data-k="all"><h2>${D >= 0 ? W.q7 : W.q7b}</h2><p class="fmwhere">${esc(cname(crop))}</p><p class="fmsay first">${D >= 0 ? W.rank(rank, grown.length) : W.count(grown.length)}</p><div class="fmviz" id="fmSwarm"></div>
        <p class="fmsm">${W.swNote}${S >= 0 ? ` ${W.swState(esc(sname(S)))}` : ''}</p></section>`,
      pay: `<section class="fmsec wide" data-k="money"><h2>${W.q4}</h2><p class="fmwhere">${esc(cname(crop))}</p>
        ${p ? `<div class="fmtwo"><p><span>${crop === 'cane' ? W.frp : W.msp}</span><b>₹${fmt(p[0])}</b><small>${W.perQ}</small></p><p><span>${W.cost}</span><b>₹${fmt(p[1])}</b><small>${W.perQ}</small></p></div><p class="fmsm">${crop === 'cane' ? W.frpNote : W.mspNote}${W.mspMore[crop] || ''}${LATE.has(crop) ? W.late : ''}</p>` : `<p class="fmsay first">${W.noMsp}</p>`}
        <form class="fmsum" id="fmSum" autocomplete="off"><h3>${W.sums}</h3><div>
          <label>${W.acres}<input inputmode="decimal" id="fmA" value="1"></label>
          <label>${W.harvest}<input inputmode="decimal" id="fmY" value="${yq(y).replace(/,/g, '')}"></label>
          <label>${W.price}<input inputmode="decimal" id="fmP" value="${p ? p[0] : ''}" placeholder="₹"></label>
          <label>${W.spend}<input inputmode="decimal" id="fmC" placeholder="₹"></label></div>
          <output id="fmOut" for="fmA fmY fmP fmC" data-lo="${big(lo)}"></output><p class="fmsm">${W.private}</p></form></section>`,
    };
  }
  const others = () => { const m = of(); return `<section class="fmsec wide" data-k="grow"><h2>${W.q5}</h2><p class="fmwhere">${esc(here())}</p><div class="fmgrow">${order(m).slice(0, 6).map(c => `<button data-see="${c}">${art(c)}<span><b>${esc(cname(c))}</b><small>${W.area(m.get(c)[3] * 100)}</small></span><em class="g${m.get(c)[4]}">${W.trend[m.get(c)[4] + 1]}</em></button>`).join('')}</div><p class="fmsm">${W.growNote}</p></section>`; };
  const changed = () => {
    const st = wide === 'state' && S >= 0;
    return `<section class="fmsec wide" data-k="fields" id="fmFieldsBox"><h2>${W.q8(esc(sname(st ? S : -1)))}</h2>${S >= 0 ? seg([['state', sname(S)], ['india', W.india]], wide, 'w') : ''}
      <div class="fmviz" id="fmFields"></div><p class="fmsm fmkeys">${F.gr.map(g => `<span><i class="dot" style="background:${KIND[g]}"></i>${W.kind[g]}</span>`).join('')}</p><p class="fmsm">${W.fieldNote}</p></section>`;
  };
  const today = () => `<section class="fmsec wide" data-k="today"><h2>${W.q6}</h2><p class="fmsay first">${W.todayNote}</p><div class="fmlinks">
      <a href="tel:18001801551"><b>${W.call}</b><span>1800-180-1551</span><small>${W.callNote}</small></a>
      <a href="${LINKS.mandi}" target="_blank" rel="noopener"><b>${W.mandi}</b><span>agmarknet.gov.in</span><small>${W.mandiNote}</small></a>
      <a href="${LINKS.weather}" target="_blank" rel="noopener"><b>${W.weather}</b><span>mausam.imd.gov.in</span><small>${W.weatherNote}</small></a></div></section>`;

  // ---- what to grow: soil and water, chosen on the first screen or together in one grid of 24 boxes
  const ASK = { soil: SOILS, deep: DEPTHS, water: WATERS },
    sub = (k, o) => (k === 'deep' ? W.deep[o][1](units.depth === 'feet') : W[k][o][1]),
    tiles = k => `<div class="fmopts ${k}" role="group" aria-label="${esc(W[{ soil: 'g1', deep: 'g2', water: 'g3' }[k]])}">${Object.keys(ASK[k]).map(o => `<button type="button" data-f="${k}:${o}" aria-pressed="${(field[k] || (k === 'deep' ? 'medium' : '')) === o}">${ASK[k][o]}<b>${W[k][o][0]}</b><small>${sub(k, o)}</small></button>`).join('')}</div>`,
    help = () => `<details class="fmhelp"><summary>${W.helpQ}</summary><p>${W.helpA}</p></details>`,
    ready = () => !!(field.soil && field.water),
    form = () => `${prog(0)}<div class="fmsels">${selects()}</div>${navigator.geolocation ? `<button class="pill fmfind" id="fmFind">${icon(AIM, 18)}<span>${W.x.find}</span></button>` : ''}<p class="fmcue" role="status">${icon(PIN, 26)}<span>${S < 0 ? W.cueS : W.cueD}</span></p><div class="fmshow">${scene('wheat', 'loam')}</div>`,
    prog = n => `<ol class="fmprog">${W.x.prog.map((t, i) => `<li class="${i < n ? 'done' : i === n ? 'on' : ''}"${i === n ? ' aria-current="step"' : ''}><i>${i < n ? '' : i + 1}</i>${t}</li>`).join('')}</ol>`;
  // one question on the screen at a time, until soil and water are known
  const wizard = () => { const k = field.soil && asking !== 'soil' ? 'water' : 'soil'; return `<section class="fmsec wide fmwiz" data-k="ask">${prog(k === 'soil' ? 1 : 2)}<h2 id="fmAsk" tabindex="-1">${W[k === 'soil' ? 'g1' : 'g3']}</h2>${tiles(k)}${k === 'soil' ? help() : `<button class="pill" data-ask="soil">${icon(BACK, 16)}${W.soil[field.soil][0]}</button>`}</section>`; };
  // the farmer's field as three buttons; a tap opens that question again, in place
  const yours = () => `<section class="fmsec wide fmyours" data-k="field"><h2 class="fmh">${W.x.field}</h2><div class="fmchips">${['soil', 'deep', 'water'].map(k => { const v = field[k] || 'medium'; return `<button data-ask="${k}" aria-expanded="${asking === k}">${ASK[k][v]}<b>${W[k][v][0]}</b></button>`; }).join('')}</div>
      ${asking ? `<div class="fmopen"><h3>${W[{ soil: 'g1', deep: 'g2', water: 'g3' }[asking]]}</h3>${tiles(asking)}${asking === 'soil' ? help() : ''}</div>` : ''}${times()}</section>`;
  const times = () => `<div class="fmseason" role="group">${['k', 'r', 'y'].map(k => `<button data-z="${k}" aria-pressed="${k === season}"><b>${W.season[k][0]}</b><small>${W.season[k][1]}</small></button>`).join('')}</div>`;
  function combo() {
    const m = rainAll?.[F.d[D][4]];
    if (!m) return '';
    const cell = (so, wa) => {
      const l = ranked(m, { soil: so, deep: field.deep || 'medium', water: wa }), g = l.filter(x => x.v === 2), c = l.filter(x => x.v === 1), k = g.length ? 2 : c.length ? 1 : 0, show = (g.length ? g : c).slice(0, 3),
        say = `${W.soil[so][0]}, ${W.water[wa][0]}. ${W.v[k]}${show.length ? `: ${show.map(x => cname(x.c)).join(', ')}` : ''}`;
      return `<td><button type="button" class="cb v${k}" data-b="${so}:${wa}" aria-pressed="${field.soil === so && field.water === wa}" aria-label="${esc(say)}" title="${esc(say)}"><span>${show.map(x => art(x.c)).join('') || '–'}</span><em><i></i>${k ? (g.length || c.length) : ''}</em></button></td>`;
    };
    return `<section class="fmsec wide" data-k="combo"><h2>${W.combT}</h2><p class="fmsay">${W.combS}</p>
      <div class="fmgrid"><table><thead><tr><td></td>${Object.keys(WATERS).map(w => `<th scope="col"${field.water === w ? ' class="on"' : ''}>${WATERS[w]}<b>${W.water[w][0]}</b></th>`).join('')}</tr></thead>
      <tbody>${Object.keys(SOILS).map(o => `<tr><th scope="row"${field.soil === o ? ' class="on"' : ''}>${SOILS[o]}<b>${W.soil[o][0]}</b></th>${Object.keys(WATERS).map(w => cell(o, w)).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="fmsm fmkeys fmcbk"><span class="v2"><i></i>${W.v[2]}</span><span class="v1"><i></i>${W.v[1]}</span><span class="v0"><i></i>${W.v[0]}</span></p></section>`;
  }
  const total = i => { let t = 0; for (const v of F.sum[i].values()) t += v[3]; return t || 1; };
  function near(c) {
    const own = F.sum[D].get(c);
    return { here: !!own, side: F.d[D][5].some(i => F.sum[i].has(c)), state: F.st[S].sum.has(c), share: (own?.[3] || 0) / total(D), code: F.st[S].k[F.crops.indexOf(c)] };
  }
  // every crop of the season on one field, best first
  function ranked(m, f) {
    const w = wells?.d[D], well = w ? { deep: w.m > 20, falling: w.c > 1 } : null;
    return SEASONS[season].map(c => fit(c, season, f, m, near(c), well, SOUTH.has(F.st[S].n)))
      .sort((a, b) => (sort === 'money' ? (money(b.c)?.left ?? -1e9) - (money(a.c)?.left ?? -1e9) : 0) || b.w - a.w || b.soil - a.soil || (F.sum[D].get(b.c)?.[3] || 0) - (F.sum[D].get(a.c)?.[3] || 0) || b.usual / b.lo - a.usual / a.lo);
  }
  function results(all) {
    const m = all?.[F.d[D][4]];
    if (!m) return `<section class="fmsec wide" data-k="fit"><p class="fmsay first">${W.noFit}</p></section>`;
    if (!ready()) return '';
    const w = wells?.d[D], falling = w?.c > 1, rows = ranked(m, { deep: 'medium', ...field }), X = W.x,
      top = d3.max(rows, x => Math.max(x.lo, Math.min(x.usual, x.lo * 1.25))) * 1.04, pc = v => `${Math.min(100, (v / top) * 100).toFixed(1)}%`,
      r10 = v => fmt(Math.round(v / 10) * 10);
    const why = x => (x.v === 0 ? (!x.soil ? W.s0 : x.drown ? W.drown : W.w0) : x.v === 3 ? W.p0 : x.pump ? (falling ? W.pumpF : W.pumpD) : x.trust ? W.trust : x.w === 1 ? W.w1(x.gap) : x.thin ? W.thin : x.place < 2 ? W.p1 : x.all ? W.w2all : W.w2);
    const li = (ok, t) => `<li class="k${ok}">${t}</li>`;
    const row = x => {
      const own = F.sum[D].get(x.c), q = money(x.c);
      return `<details class="fmfit v${x.v}" data-fit="${x.c}"><summary>${art(x.c)}<span class="nm"><b>${esc(cname(x.c))}</b><small>${why(x)}</small></span><span class="mo${q && q.left < 0 ? ' neg' : ''}">${q ? `<b>${rupee(q.left)}</b><small>${q.left < 0 ? X.short : X.left}</small>` : `<small>${MSP[x.c] ? '' : X.noP}</small>`}</span><span class="wb" aria-hidden="true"><i class="u" data-w="${pc(x.usual)}"></i><i class="d" data-w="${pc(x.low)}"></i><i class="n" style="left:${pc(x.lo)}"></i></span></summary>
        <div class="fmwhy"><ul>${li(x.w, x.w === 2 ? (x.all ? W.w2all : W.w2) : x.trust ? W.trust : x.w ? W.w1(x.gap) : W.w0)}${li(x.soil, [W.s0, W.s1, W.s2][x.soil])}${x.drown ? li(0, W.drown) : ''}${x.thin ? li(1, W.thin) : ''}${x.pump ? li(1, falling ? W.pumpF : W.pumpD) : ''}${li(x.place === 2 ? 2 : 1, [W.p0, W.p1, W.p2][x.place])}</ul>
        <p>${W.needs(r10(x.lo), r10(x.hi))}${x.all ? '' : ` ${W.gets(r10(x.usual), r10(x.low))}`}${x.kept > 20 && !x.all ? ` ${W.kept(r10(x.kept))}` : ''}</p>
        ${q ? `<p>${q.left < 0 ? X.short : X.left}, ${X.from(perName(lang))}: ${rupee(q.left)}, ${X.badY(rupee(q.bad))}.${q.state ? ` ${X.byState(esc(sname(S)))}` : ''}</p>` : ''}
        ${own ? `<div class="row"><button class="pill dark" data-see="${x.c}">${W.see}</button><button class="pill" data-sum="${x.c}">${W.doSum}</button><button class="pill" data-cmp="${x.c}">${X.cmBtn}</button></div>` : ''}</div></details>`;
    };
    const G = v => rows.filter(x => x.v === v), good = G(2).slice(0, 3).map(x => cname(x.c)), one = G(2)[0] || G(1)[0],
      say = good.length ? W.sayFit(good.length > 1 ? `${good.slice(0, -1).join(', ')}${W.and}${good.at(-1)}` : good[0]) : W.sayNone;
    page.dataset.say = `${say} ${W.guide}`;
    const group = v => { const g = G(v); return !g.length ? '' : v === 2 || v === 1 ? `<h3 class="v${v}"><i></i>${W.v[v]}<small>${g.length}</small></h3>${g.map(row).join('')}` : `<details class="fmgrp"><summary><h3 class="v${v}"><i></i>${W.v[v]}<small>${g.length}</small></h3></summary>${g.map(row).join('')}</details>`; };
    const card = x => {
      const q = money(x.c), k = calendar(x.c, season, south());
      return `<section class="fmhero v${x.v} wide" data-k="best" data-best="${x.c}"><div class="sc">${scene(x.c, field.soil)}</div><div class="tx"><p class="tag v${x.v}"><i></i>${x.v === 2 ? X.best : X.bestMaybe}</p><h2>${esc(cname(x.c))}</h2>
        <ul><li>${icon(DROP, 22)}<span>${why(x)}</span></li>${q ? `<li>${icon(RUPEE, 22)}<span><b>${rupee(q.left)}</b> ${low(q.left < 0 ? X.short : X.left)}, ${X.from(perName(lang))}<small>${X.badY(rupee(q.bad))}</small></span></li>` : ''}<li>${icon(CAL, 22)}<span>${X.calSow}: <b>${span(k.a, k.b)}</b><small>${X.days(k.n)}</small></span></li></ul>
        <div class="row">${F.sum[D].has(x.c) ? `<button class="pill dark" data-see="${x.c}">${W.see}</button>` : ''}<button class="pill" id="fmSend">${icon(SHARE, 18)}${X.send}</button></div></div></section>`;
    };
    return `${one ? card(one) : `<section class="fmsec wide" data-k="best"><p class="fmsay first">${esc(W.sayNone)}</p></section>`}
      <section class="fmsec wide" data-k="fit"><div class="fmlist"><h2>${X.listT}</h2>${seg([['fit', X.sort.fit], ['money', X.sort.money]], sort, 'o')}</div>
      <p class="fmsm fmkeys"><span><i class="dot u"></i>${W.blue}</span><span><i class="dot d"></i>${W.dryk}</span><span><i class="dot n"></i>${W.line}</span></p>
      ${[2, 1, 3, 0].map(group).join('')}<p class="fmtip">${W.guide}</p><p class="fmsm">${X.leftNote}</p><details class="fmhelp"><summary>${W.how}</summary><p>${W.howA}</p></details></section>`;
  }
  const top3 = () => { const l = ranked(rainAll[F.d[D][4]], { deep: 'medium', ...field }), g = l.filter(x => x.v === 2); return (g.length ? g : l.filter(x => x.v === 1)).slice(0, 3); };

  // ---- the picture to send
  async function send() {
    const X = W.x, L = top3(), b = await picture({
      place: dname(D), state: sname(S), field, soil: W.soil[field.soil][0], water: W.water[field.water][0], head: `${L[0]?.v === 2 ? X.best : X.bestMaybe} · ${W.season[season][0]}`,
      rows: L.map(x => { const q = money(x.c), k = calendar(x.c, season, south()); return { c: x.c, n: cname(x.c), s: `${X.calSow}: ${span(k.a, k.b)} · ${X.days(k.n)}`, v: q ? rupee(q.left) : '', u: q ? `${q.left < 0 ? X.short : X.left}, ${X.from(perName(lang))}` : '' }; }),
      foot: X.picFoot, font: { te: '"Noto Sans Telugu"', hi: '"Noto Sans Devanagari"' }[lang] ? `${{ te: '"Noto Sans Telugu"', hi: '"Noto Sans Devanagari"' }[lang]}, Inter, sans-serif` : 'Inter, sans-serif', url: /github\.io$/.test(location.host) ? location.host + location.pathname.replace(/\/(index\.html)?$/, '') : '' });
    if (!page || !b) return;
    const name = `${slug(F.d[D][1])}-farm.png`, f = new File([b], name, { type: 'image/png' }), can = !!navigator.canShare?.({ files: [f] }), url = URL.createObjectURL(b);
    page.insertAdjacentHTML('beforeend', `<div class="pgpic fmpic" id="fmSheet" role="dialog" aria-modal="true" aria-label="${esc(X.picT)}"><div><img src="${url}" alt="${esc(`${X.picT}: ${dname(D)}. ${L.map(x => cname(x.c)).join(', ')}`)}" width="1080" height="1350"><div class="row">${can ? `<button class="pill dark" data-p="send">${icon(SHARE, 18)}${X.sendIt}</button>` : ''}<button class="pill${can ? '' : ' dark'}" data-p="save">${icon(SAVE, 18)}${X.saveIt}</button><button class="pill" data-p="shut">${X.shut}</button></div></div></div>`);
    const el = $('fmSheet');
    el.querySelector('button').focus({ preventScroll: true });
    el.onclick = e => {
      const k = e.target.closest('[data-p]')?.dataset.p;
      if (k || e.target === el) e.stopPropagation();
      if (k === 'save') app.inspect.save(b, name);
      else if (k === 'send') navigator.share({ files: [f], text: location.href }).catch(() => {});
      else if (k === 'shut' || e.target === el) { el.remove(); URL.revokeObjectURL(url); $('fmSend')?.focus({ preventScroll: true }); }
    };
  }

  // ---- how much land the water can carry
  const lands = v => `${+(v / U.acres).toFixed(v / U.acres < 10 ? 1 : 0)} ${landsName(lang)}`;
  const planner = () => `<section class="fmsec wide" data-k="plan"><h2>${W.x.plT}</h2>${field.soil ? '' : `<p class="fmsay">${W.g1}</p>${tiles('soil')}`}${times()}
      <div class="fmsteps">${[['land', W.x.plLand, landsName(lang)], ['turns', W.x.plTurn, '']].map(([k, t, u]) => `<div><span id="pl-${k}">${t}</span><div class="stp" role="group" aria-labelledby="pl-${k}"><button data-n="${k}:-1" aria-label="${esc(W.x.less)}">−</button><output id="po-${k}">${k === 'land' ? +(plan.land / U.acres).toFixed(1) : plan.turns}</output><button data-n="${k}:1" aria-label="${esc(W.x.plus)}">+</button></div><small>${u}</small></div>`).join('')}</div>
      <div id="fmPlan"></div><p class="fmsm fmkeys"><span><i class="dot pw"></i>${W.x.plKey[0]}</span><span><i class="dot pd"></i>${W.x.plKey[1]}</span></p><p class="fmsm">${W.x.plNote}</p></section>`;
  function drawPlan() {
    const el = $('fmPlan'), m = rainAll?.[F.d[D][4]], X = W.x;
    if (!el || !m) return;
    const L = plan.land, T = plan.turns, f = { soil: field.soil || 'loam', deep: field.deep || 'medium', water: 'rain' },
      rows = ranked(m, f).filter(x => x.soil && !x.drown && x.place === 2).map(x => {
        const need = Math.max(0, Math.ceil(Math.max(0.95 * x.lo - x.usual, x.least - x.low) / 60)), ac = need ? Math.min(L, (L * T) / need) : L, q = money(x.c);
        return { c: x.c, need, ac: Math.floor(ac * 10) / 10, sum: q ? q.left * ac : null };
      }).filter(x => x.ac > 0 || x.need < 40).sort((a, b) => (b.sum ?? -1e9) - (a.sum ?? -1e9) || a.need - b.need).slice(0, 8);
    if (!rows.length) return (el.innerHTML = `<p class="fmsay first">${X.plNone}</p>`);
    const wet = rows.filter(x => x.need && x.ac).sort((a, b) => b.need - a.need), a = wet[0], b = rows.find(x => x.need < (a?.need ?? 0) && x.ac > (a?.ac ?? 0)), dry = rows.find(x => !x.need),
      say = a ? (b ? X.plSay(lands(a.ac), cname(a.c), lands(b.ac), cname(b.c)) : X.plOne(lands(a.ac), cname(a.c))) : '';
    const html = x => `<div class="fmpl" data-pl="${x.c}">${art(x.c)}<div><b>${esc(cname(x.c))}</b><small>${X.plNeed(x.need)}</small></div><div class="fmstripbox"></div><p><b>${lands(x.ac)}</b><small>${x.sum == null ? '' : `${x.sum < 0 ? X.short : X.left}: ₹${fmt(Math.abs(Math.round(x.sum / 500) * 500))}`}</small></p></div>`;
    if ([...el.querySelectorAll('[data-pl]')].map(e => e.dataset.pl).join() !== rows.map(x => x.c).join()) el.innerHTML = `<p class="fmsay first" role="status"></p>${rows.map(html).join('')}`;
    else el.querySelectorAll('[data-pl]').forEach((e, i) => { const t = document.createElement('div'); t.innerHTML = html(rows[i]); e.children[1].replaceWith(t.querySelector('.fmpl').children[1]); e.lastElementChild.replaceWith(t.querySelector('p')); });
    el.querySelector('.fmsay').textContent = `${say}${a && a.ac < L && dry ? ` ${X.plRest(cname(dry.c))}` : ''}`;
    el.querySelectorAll('.fmstripbox').forEach((e, i) => strips(e, [rows[i]], L));
  }

  // ---- two crops side by side
  const compare = same => {
    const l = order(F.sum[D]), X = W.x;
    if (l.length < 2) return '';
    pair = pair.filter(c => l.includes(c));
    if (!same && !pair.includes(crop)) pair = [crop, ...pair].slice(0, 2);
    for (const c of l) if (pair.length < 2 && !pair.includes(c)) pair.push(c);
    return `<section class="fmsec wide" data-k="compare"><h2 id="fmCmT">${X.cmT}</h2><div class="fmvs">${pair.map((c, i) => `<label>${art(c)}<span class="sr">${i ? X.cmB : X.cmA}</span><select data-v="${i}">${l.map(k => `<option value="${k}"${k === c ? ' selected' : ''}>${esc(cname(k))}</option>`).join('')}</select></label>`).join('')}</div><div id="fmCmp"></div><p class="fmsm">${X.cmNote} ${X.leftNote}</p></section>`;
  };
  async function drawPair() {
    const el = $('fmCmp'), X = W.x, me = pair.join();
    if (!el) return;
    const M = await Promise.all(pair.map(loadCrop)).catch(() => null);
    if (!M || me !== pair.join() || !$('fmCmp')) return;
    const nb = F.d[D][5], one = (c, i) => {
      const z = F.st[S].k[F.crops.indexOf(c)], s = SEASONS[z]?.includes(c) ? z : Object.keys(SEASONS).find(k => SEASONS[k].includes(c)), m = rainAll?.[F.d[D][4]], q = money(c), rec = record(D, c, M[i]),
        f = s && m ? fit(c, s, { soil: field.soil || 'loam', deep: field.deep || 'medium', water: field.water || 'rain' }, m, near(c), null, south()) : null;
      return { water: f && [f.lo, fmt(Math.round(f.lo / 10) * 10)], left: q && [q.left, rupee(q.left)], bad: q && [q.bad, rupee(q.bad)], fail: rec && [rec.n, X.cmOf(rec.n, rec.of), rec.n / rec.of], near: [nb.filter(k => F.sum[k].has(c)).length, X.cmOf(nb.filter(k => F.sum[k].has(c)).length, nb.length)], days: s && [calendar(c, s, south()).n, fmt(calendar(c, s, south()).n)] };
    }, V = pair.map(one), less = { water: 1, fail: 1, days: 1 };
    const rows = Object.keys(X.cm).filter(k => V.some(v => v[k])).map(k => {
      const v = V.map(o => (o[k] ? (o[k][2] ?? o[k][0]) : null)), mx = Math.max(...v.map(x => Math.abs(x ?? 0)), 1e-9), win = v.some(x => x == null) || v[0] === v[1] ? -1 : (v[0] > v[1]) !== !!less[k] ? 0 : 1;
      return `<div class="fmcm"><p>${X.cm[k]}</p>${[0, 1].map(i => `<div class="${i ? 'b' : 'a'}${win === i ? ' win' : ''}${v[i] < 0 ? ' neg' : ''}"><em>${V[i][k]?.[1] ?? X.none}</em><i><u data-to="${v[i] == null ? 0 : Math.max(2, (Math.abs(v[i]) / mx) * 100).toFixed(1)}"></u></i></div>`).join('')}</div>`;
    });
    el.innerHTML = rows.join('');
    const q = matchMedia('(prefers-reduced-motion:reduce)').matches;
    d3.select(el).selectAll('u').each(function () { const s = d3.select(this); (q ? s : s.style('width', '0%').transition().duration(600).ease(d3.easeCubicOut)).style('width', `${this.dataset.to}%`); });
  }

  // ---- the crop's year
  const almanac = () => {
    const z = F.st[S].k[F.crops.indexOf(crop)], k = calendar(crop, z, south()), X = W.x;
    return `<section class="fmsec wide" data-k="year"><h2>${X.calT}</h2><p class="fmwhere">${esc(cname(crop))}</p><p class="fmsay first">${X.calSay(span(k.a, k.b), k.n, X.stage[k.stage])}</p><div class="fmviz" id="fmYr"></div>
      <p class="fmsm fmkeys"><span><i class="dot sw"></i>${X.calSow}</span><span><i class="dot gw"></i>${X.calGrow}</span><span><i class="dot dy"></i>${X.calCrit}</span><span><i class="dot ha"></i>${X.calHar}</span><span><i class="dot rain"></i>${X.calRain}</span></p><p class="fmsm">${X.calNote}</p></section>`;
  };
  function drawYear() {
    if (!$('fmYr')) return;
    const t = new Date(), k = calendar(crop, F.st[S].k[F.crops.indexOf(crop)], south());
    $('fmYr').dataset.now = W.x.now;
    yearOf($('fmYr'), { cal: k, rain: usualRain(), months: W.months, today: t.getMonth() + t.getDate() / 31, label: `${cname(crop)}. ${W.x.calSay(span(k.a, k.b), k.n, W.x.stage[k.stage])}` });
  }
  const was = new Map();
  function pour() {
    // the water rises or falls from where it stood before the last tap
    page.querySelectorAll('.wb i[data-w]').forEach(e => {
      const k = e.closest('[data-fit]').dataset.fit + e.className, to = e.dataset.w;
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) e.style.width = to;
      else d3.select(e).style('width', was.get(k) || '0%').transition().duration(600).ease(d3.easeCubicOut).style('width', to);
      was.set(k, to);
    });
  }
  function regrow(focus) {
    const y = page.scrollTop;
    if (D < 0) { $('fmForm').innerHTML = form(); return page.querySelector(focus)?.focus({ preventScroll: true }); }
    $('fmAns').innerHTML = grow();
    pour();
    page.scrollTop = y;
    speak();
    if (focus) page.querySelector(focus)?.focus({ preventScroll: true });
  }

  // ---- water: the wells and the rain
  function water(rain) {
    const w = wells?.d[D], d = v => esc(depth(v));
    // much deeper after the rains means other wells were measured then, so November is left out
    const say = !w ? '' : `${W.wd(d(w.m), w.v && w.v < 1.25 * w.m ? d(w.v) : '')} ${w.c == null ? '' : w.c > 0.5 ? W.fall(d(w.c)) : w.c < -0.5 ? W.rise(d(-w.c)) : W.flat}`;
    page.dataset.say = [`${here()}.`, say, rain?.say || ''].join(' ');
    return `${rainAll?.[F.d[D][4]] ? planner() : ''}<div class="fmcol"><section class="fmsec" data-k="wells"><h2>${W.qW}</h2>${w ? `<p class="fmbig${w.c > 1 ? ' l2' : ''}"><b>${d(w.m)}</b></p><p class="fmsay">${say}</p><div class="fmviz" id="fmAq"></div>
        <label class="fmwell"><span>${W.mineQ}</span><input inputmode="decimal" id="fmMine" value="${mine ? +(mine * deepU()).toFixed(1) : ''}" placeholder="0"><em>${units.depth === 'feet' ? W.feet : W.metre}</em></label><p class="fmsay" id="fmMineA" role="status"></p>
        <p class="fmsm">${W.wells(w.n)}</p>${lines(w) ? `<h3>${W.lvT}</h3><div class="fmviz" id="fmLv"></div>` : ''}<p class="fmsm">${W.wNote}</p>` : `<p class="fmsay first">${W.noWells}</p>`}</section></div>
      <div class="fmcol"><section class="fmsec" data-k="rain"><h2>${W.q3}</h2>${rain ? `<p class="fmsay first">${rain.say}</p><div class="fmviz" id="fmRain"></div><p class="fmsm fmkeys" id="fmRainKey"></p><p class="fmsm">${W.rainNote(esc(dname(F.d[D][4])))}</p>` : `<p class="fmsay first">${W.noRain}</p>`}</section></div>`;
  }
  const lines = w => w.l.filter(v => v != null).length > 7; // enough readings for a line
  function drawWell() {
    const w = wells?.d[D], k = deepU(), u = units.depth === 'feet' ? W.feet : W.metre;
    if (!w || !$('fmAq')) return;
    aquifer($('fmAq'), { wells: w.w.map(v => v * k), mine: mine * k, unit: u, label: $('fmAq').previousElementSibling.textContent, fmt: v => q1(v), mineT: W.mine });
    const n = Math.round((w.w.filter(v => v > mine).length / w.w.length) * w.n);
    $('fmMineA').textContent = mine ? W.mineA(n, w.n) : '';
  }

  function grow() {
    page.dataset.say = '';
    if (!rainAll?.[F.d[D][4]]) return `<div class="fmfits" id="fmFit">${results(rainAll)}</div>${others()}`;
    return ready() ? `${yours()}<div class="fmfits" id="fmFit">${results(rainAll)}</div>${combo()}${others()}` : wizard();
  }
  function body(rain) {
    const c = D >= 0 && (tab === 'grow' || tab === 'water') ? null : cards(rain), pick = picker();
    if (D < 0) { page.dataset.say = c?.say || ''; return `<h2 class="fmlook">${W.x.look}</h2>${pick}${c ? `<div class="fmcol">${c.give}</div><div class="fmcol">${c.stand}</div>` : ''}${changed()}`; }
    if (tab === 'grow') return grow();
    if (tab === 'water') return water(rain);
    page.dataset.say = c?.say || '';
    if (!c) return pick;
    if (tab === 'crop') return `${pick}${almanac()}<div class="fmcol">${c.give}</div><div class="fmcol">${c.fail}</div>`;
    if (tab === 'money') { page.dataset.say = [`${cname(crop)}.`, MSP[crop] ? W.mspSay(fmt(MSP[crop][0])) : W.noMsp].join(' '); return `${pick}${c.pay}${compare()}`; }
    return `${pick}<div class="fmcol">${mapCard()}</div><div class="fmcol">${c.stand}</div>${changed()}`;
  }

  // ---- measures: a small sheet to choose units, and to measure a field by walking it
  function sheet(on) {
    $('fmSheet')?.remove();
    if (!on) return $('fmUnits')?.focus({ preventScroll: true });
    const s3 = (k, l) => `<div class="fmrow"><span>${W[`u${k[0].toUpperCase()}${k.slice(1)}`]}</span>${seg(l.map(([v, t]) => [`${k}:${v}`, t]), `${k}:${units[k]}`, 'u')}</div>`;
    page.insertAdjacentHTML('beforeend', `<div class="fmsheet" id="fmSheet" role="dialog" aria-modal="true" aria-label="${esc(W.units)}"><div><h2>${W.units}</h2>
      ${s3('land', ['acre', 'bigha', 'hectare'].map(k => [k, landName(lang, k)]))}
      <label class="fmbg"${units.land === 'bigha' ? '' : ' hidden'}><span>${W.bigha}</span><input inputmode="decimal" id="fmBg" value="${bigha()}"><small>${W.bighaN}</small></label>
      ${s3('harvest', ['quintal', 'bag50', 'bag75', 'kg'].map(k => [k, harvName(lang, k)]))}${s3('depth', [['feet', W.feet], ['metre', W.metre]])}
      <h3>${W.msT}</h3><p class="fmsm">${W.msN}</p><div class="fmms"><label>${W.msL}<input inputmode="decimal" id="msL"></label><b>×</b><label>${W.msW}<input inputmode="decimal" id="msW"></label><label class="sr" for="msB">${W.uDepth}</label><select id="msB">${['step', 'foot', 'metre'].map(k => `<option value="${k}">${W.by[k]}</option>`).join('')}</select></div><p class="fmsay" id="msA" role="status"></p>
      <button class="pill dark" id="fmDone">${W.done}</button></div></div>`);
    $('fmDone').onclick = () => sheet(false);
    $('fmSheet').querySelector('button').focus({ preventScroll: true });
  }
  function walked() {
    const n = id => parseFloat($(id).value.replace(/[^\d.]/g, '')) || 0, f = { step: 2.5, foot: 1, metre: FEET }[$('msB').value],
      a = (n('msL') * f * n('msW') * f) / 43560, r = v => (v < 10 ? +v.toFixed(2) : +v.toFixed(1));
    $('msA').textContent = a ? W.msA(r(a), r(a * 40), units.land === 'bigha' ? r(a / bigha()) : '') : '';
  }

  function shell() {
    W = WORDS[lang];
    page.lang = lang;
    page.setAttribute('aria-label', W.title);
    page.innerHTML = `<header class="chtop pgtop fmtop"><button class="chbtn" id="fmBack" aria-label="${esc(W.back)}">${icon(BACK)}</button>
      <div class="seg fmlang" role="group" aria-label="Language">${[['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']].map(([k, n]) => `<button data-l="${k}" lang="${k}" aria-pressed="${k === lang}">${n}</button>`).join('')}</div>
      <span class="pgap"></span><button class="chbtn fmsharebtn" id="fmUnits" aria-label="${esc(W.units)}">${icon(RULE, 20)}<span>${W.units}</span></button><button class="chbtn fmsharebtn" id="fmLink" aria-label="${esc(W.share)}">${icon(SHARE, 18)}<span>${W.share}</span></button></header>
      <div class="fmin"><div id="fmTop"></div><div id="fmAns" aria-live="polite"></div><div class="fmrest">${today()}</div><footer class="fmfoot"><p>${W.limits}</p><p>${W.source}</p></footer></div><div class="fmtt" id="fmTT" role="status" hidden></div>`;
    map.node.setAttribute('aria-label', W.mapL);
    bind();
  }

  // ---- the map
  const usualOf = i => F.sum[i].get(crop)?.[0] ?? NaN;
  function paint(quick) {
    if (!$('fmKey')) return;
    const t = year - F.y[0], v = [...F.sum.keys()].map(usualOf), cuts = steps(v), R = RAMPS.land,
      amax = d3.max(F.sum, m => m.get(crop)?.[3] || 0),
      val = year ? i => series(i)[t] ?? NaN : usualOf,
      ar = mode === 'a' ? (year ? i => C.get(i)?.a[t] || 0 : i => F.sum[i].get(crop)?.[3] || 0) : null;
    map.paint({ value: val, area: ar, cuts, year, max: amax, quick });
    $('fmYearT').textContent = year ? `${year}–${String(year + 1).slice(2)}` : W.now;
    $('fmYear').value = year || F.y[1] + 1;
    $('fmYear').setAttribute('aria-valuetext', $('fmYearT').textContent);
    $('fmKey').innerHTML = ar ? `<svg width="86" height="34" aria-hidden="true">${[1, 0.45, 0.12].map((q, k) => { const r = 15 * Math.sqrt(q); return `<circle cx="${[16, 46, 68][k]}" cy="17" r="${r.toFixed(1)}" class="b"/>`; }).join('')}</svg><span>${W.area(amax * 100)}, ${W.area(amax * 45)}, ${W.area(amax * 12)}</span>`
      : cuts.length ? `<span class="cuts">${R.map((c, k) => `<i style="background:${c}"></i>${k < 4 ? `<b>${yq(cuts[k])}</b>` : ''}`).join('')}</span><span>${W.qa}</span><span class="few">${W.few}</span>` : '';
  }
  const names = s => (s < 0
    ? F.st.map((x, i) => { const l = F.byState[i], big = d3.greatest(l, k => F.sum[k].size); return { i: -2 - i, t: SHORT(x.n, sname(i)), w: l.length, at: F.mid[i] }; }).filter(n => n.w > 7 && n.at)
    : inState(s).map(i => ({ i, t: dname(i).split(/ and | \(|-/)[0], w: d3.max([...F.sum[i].values()], v => v[3]) || 0 })));
  const SHORT = (n, t) => (lang === 'en' ? { 'Himachal Pradesh': 'Himachal', 'Arunachal Pradesh': 'Arunachal', 'Jammu and Kashmir': 'J & K' }[n] || t : t);
  const fly = jump => { if (!$('fmMap')) return; $('fmMap').append(map.node); map.go(S, D, names, jump); $('fmOutBtn').hidden = S < 0; };
  function play(on) {
    clearInterval(timer);
    timer = 0;
    const b = $('fmPlay');
    if (b) { b.innerHTML = icon(on ? STOP : PLAY); b.setAttribute('aria-label', on ? W.pause : W.play); }
    if (!on || !C) return;
    if (!year || year >= F.y[1]) year = F.y[0];
    paint(true);
    timer = setInterval(() => {
      if (!page || document.hidden) return;
      if (year >= F.y[1]) { play(false); year = 0; return paint(); }
      year++;
      paint(true);
    }, 620);
  }

  // ---- rain for one district: totals for the part of the year that matters to the crop
  function rainOf(all, any) {
    const from = F.d[D][4], m = all?.[from];
    if (!m) return null;
    const n = m.length / 12, tot = f => d3.range(n).map(f), yr = y => d3.sum(m.slice(y * 12, y * 12 + 12)),
      k = tot(y => d3.sum(m.slice(y * 12 + 5, y * 12 + 10))), all12 = tot(yr),
      r = d3.range(n - 1).map(y => d3.sum(m.slice(y * 12 + 10, y * 12 + 15)));
    let s = any ? (d3.median(k) < 0.6 * d3.median(all12) ? 'y' : 'k') : F.st[S].k[F.crops.indexOf(crop)]; // any: whatever the crop, for the Water tab
    if (SOUTH.has(F.st[S].n) || (s === 'r' && d3.median(r) > 200)) s = 'y';
    const third = v => [...v].sort(d3.ascending)[2], v = s === 'k' ? k : s === 'r' ? r : all12, part = s === 'y' ? 'y' : 'k';
    const sum = part === 'k' ? k : all12;
    return { m, s, part, sum, mid: d3.median(sum), say: W.rain[s](fmt(d3.median(v)), fmt(third(v))) };
  }

  // ---- hover and tap notes
  function tip(e, h) {
    const t = $('fmTT');
    if (!t) return;
    if (!e || !h) return (t.hidden = true);
    t.innerHTML = h;
    t.hidden = false;
    const w = t.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)), up = e.clientY - t.offsetHeight - 16;
    t.style.transform = `translate(${x}px,${up < 70 ? e.clientY + 20 : up}px)`;
  }
  const tipD = i => { const t = year - F.y[0], v = year ? series(i)[t] : usualOf(i), a = year ? C.get(i)?.a[t] : F.sum[i].get(crop)?.[3]; return `<b>${esc(dname(i))}</b><span>${esc(sname(F.d[i][2]))}</span>${Number.isFinite(v) ? `<p>${yq(v)} ${W.qa}</p>` : `<p>${W.few}</p>`}${a ? `<p>${W.area(a * 100)}</p>` : ''}`; };

  function pictures(rain) {
    const y0 = F.y[0], rec = D >= 0 && of().has(crop) ? record(D) : null;
    if ($('fmSwarm')) swarm($('fmSwarm'), { nodes: [...F.sum.keys()].filter(i => F.sum[i].has(crop)).map(i => ({ i, s: F.d[i][2], v: big(F.sum[i].get(crop)[0]), a: F.sum[i].get(crop)[3], n: dname(i) })), me: D, state: S, unit: W.qa, label: W.q7b, fmt: q1, tip: (e, i) => tip(e, i == null ? '' : `<b>${esc(dname(i))}</b><span>${esc(sname(F.d[i][2]))}</span><p>${yq(usualOf(i))} ${W.qa}</p><p>${W.area(F.sum[i].get(crop)[3] * 100)}</p>`) });
    if ($('fmHar') && rec) harvest($('fmHar'), { h: rec.h, bad: rec.bad, y0, rain: rain?.sum, ry: F.ry[0], label: W.risk(rec.n, rec.of), tip: (e, k) => tip(e, k == null ? '' : `<b>${y0 + k}–${String(y0 + k + 1).slice(2)}</b><p>${rec.h[k] == null ? W.noFig : `${yq(rec.h[k])} ${W.qa}`}</p>${rain?.sum[y0 + k - F.ry[0]] != null ? `<p>${W.rainW}: ${fmt(rain.sum[y0 + k - F.ry[0]])} ${W.mm}</p>` : ''}`) });
    if ($('fmRain') && rain) {
      const { cut, R } = rainGrid($('fmRain'), { m: rain.m, y0: F.ry[0], months: W.months, fmt, season: k => (rain.s === 'k' ? k >= 5 && k <= 9 : rain.s === 'r' ? k >= 10 || k <= 2 : true), label: rain.say, tip: (e, k) => tip(e, k == null ? '' : `<b>${W.months[k % 12]} ${F.ry[0] + Math.floor(k / 12)}</b><p>${fmt(rain.m[k])} ${W.mm}</p>`) });
      $('fmRainKey').innerHTML = `<span class="cuts">${R.map((c, k) => `<i style="background:${c}"></i>${k < 4 ? `<b>${cut[k]}</b>` : ''}`).join('')}</span><span>${W.mmMonth}</span>`;
    }
    const w = wells?.d[D], u = units.depth === 'feet' ? W.feet : W.metre;
    drawWell();
    if ($('fmLv') && w && lines(w)) level($('fmLv'), { l: w.l.map(v => (v == null ? null : v * deepU())), y0: wells.y[0], label: W.lvT, unit: u, fmt: q1, tip: (e, k) => tip(e, k == null ? '' : `<b>${W.seasons[k % 4]} ${wells.y[0] + Math.floor(k / 4)}</b><p>${depth(w.l[k])}</p>`) });
    if ($('fmFit')) pour();
    drawPlan();
    drawPair();
    drawYear();
    land();
  }
  function land() {
    if (!$('fmFieldsBox')) return;
    const s = wide === 'state' && S >= 0 ? S : -1,
      rows = F.gr.map((g, k) => (s >= 0 ? F.f[s][k] : d3.range(F.f[0][0].length).map(t => d3.sum(F.f, x => x[k][t]))).slice(1)),
      say = v => W.area(v * 1e4), y0 = F.y[0] + 1;
    $('fmFieldsBox').outerHTML = changed();
    fields($('fmFields'), { rows, keys: F.gr, names: W.kind, y0, label: W.q8(sname(s)), unit: say, tip: (e, k) => tip(e, k == null ? '' : `<b>${y0 + k}–${String(y0 + k + 1).slice(2)}</b>${F.gr.map((g, j) => [g, rows[j][k]]).filter(d => d[1]).reverse().map(([g, v]) => `<p class="r"><i class="dot" style="background:${KIND[g]}"></i>${W.kind[g]}<em>${say(v)}</em></p>`).join('')}`) });
  }

  // ---- everything that follows a new choice
  let rainNow = null, rainAll = null;
  async function update({ jump, first } = {}) {
    const my = ++turn, m = of();
    measure();
    if (!m.has(crop) && m.size) crop = order(m)[0];
    $('fmTop').innerHTML = top();
    page.classList.toggle('placed', D >= 0);
    $('fmAns').setAttribute('aria-busy', 'true');
    try {
      const [c, r] = await Promise.all([loadCrop(crop), D >= 0 && F.d[D][4] >= 0 ? loadRain(S) : null, D >= 0 && !wells ? file('water').then(o => (wells = o)) : null]);
      if (my !== turn || !page) return;
      C = c;
      rainAll = r;
      rainNow = D >= 0 ? rainOf(r, tab === 'water') : null;
    } catch (e) {
      if (my === turn && page) { $('fmAns').innerHTML = `<p class="fmsec wide" role="alert">${W.failed}</p>`; $('fmAns').removeAttribute('aria-busy'); }
      return;
    }
    $('fmAns').innerHTML = body(rainNow);
    $('fmAns').removeAttribute('aria-busy');
    paint(first);
    fly(first);
    pictures(rainNow);
    sums();
    speak();
    remember();
    if (jump) page.scrollTo({ top: 0 });
  }
  const key = () => (D >= 0 ? `${slug(F.d[D][1])}-${F.d[D][0]}` : S >= 0 ? slug(F.st[S].n) : 'india'),
    link = () => ({ farm: key(), ...(D >= 0 && { tab }), crop, lang, ...(D >= 0 && ready() && { field: `${field.soil}.${field.deep || 'medium'}.${field.water}.${season}` }) });
  const remember = () => { app.share.set(link()); store.set('im-farm', JSON.stringify({ at: key(), c: crop, l: lang })); };
  const keep = () => store.set('im-field', JSON.stringify({ field, units, mine, plan, sort }));
  // "siddipet-692", "siddipet", "punjab" or "india"
  function place(t) {
    [S, D] = [-1, -1];
    if (!t || t === 'india') return !!t;
    const c = +t.match(/-(\d+)$/)?.[1], i = F.d.findIndex(d => (c ? d[0] === c : slug(d[1]) === t)), s = F.st.findIndex(x => slug(x.n) === t);
    if (s >= 0) S = s;
    else if (i >= 0) [S, D] = [F.d[i][2], i];
    return s >= 0 || i >= 0;
  }

  // the sums: money in, what is left, and the price that just covers the costs
  function sums() {
    const out = $('fmOut');
    if (!out) return;
    const num = id => parseFloat($(id).value.replace(/[^\d.]/g, '')) || 0,
      [a, y, p, c] = ['fmA', 'fmY', 'fmP', 'fmC'].map(num),
      lo = Math.min(+out.dataset.lo, y), k = U.kg / 100;
    out.innerHTML = !a || !y ? '' : [
      p ? `<p><span>${W.moneyIn}</span><b>₹${fmt(a * y * k * p)}</b></p>` : '',
      p && c ? `<p class="${y * k * p < c ? 'neg' : ''}"><span>${y * k * p < c ? W.short : W.left}</span><b>₹${fmt(Math.abs(a * (y * k * p - c)))}</b></p>` : '',
      p && c && lo < y ? `<p class="${lo * k * p < c ? 'neg' : ''}"><span>${(lo * k * p < c ? W.shortBad : W.leftBad)(q1(lo))}</span><b>₹${fmt(Math.abs(a * (lo * k * p - c)))}</b></p>` : '',
      c ? `<p><span>${W.even}</span><b>₹${fmt(c / (y * k))}</b></p>` : `<p class="need">${W.addCost}</p>`,
    ].join('');
  }
  // read aloud, where the phone has a voice for the language
  const voice = () => window.speechSynthesis?.getVoices?.().find(v => v.lang.toLowerCase().startsWith(lang === 'en' ? 'en-in' : lang)) || (lang === 'en' ? window.speechSynthesis?.getVoices?.().find(v => v.lang.startsWith('en')) : null);
  function speak() {
    $('fmSay')?.remove();
    window.speechSynthesis?.cancel?.();
    if (!$('fmAns')?.children.length || !page.dataset.say || !voice()) return;
    $('fmAns').insertAdjacentHTML('afterbegin', `<button class="pill dark" id="fmSay">${icon(SPEAK, 20)}<span>${W.listen}</span></button>`);
    $('fmSay').onclick = () => {
      const sy = window.speechSynthesis;
      if (sy.speaking) return sy.cancel();
      const u = new SpeechSynthesisUtterance(page.dataset.say);
      u.voice = voice();
      u.lang = u.voice.lang;
      u.rate = 0.92;
      u.onstart = () => $('fmSay') && ($('fmSay').querySelector('span').textContent = W.stop);
      u.onend = u.onerror = () => $('fmSay') && ($('fmSay').querySelector('span').textContent = W.listen);
      sy.speak(u);
    };
  }
  function font() {
    const f = FONT[lang];
    if (!f || document.querySelector(`[data-font="${lang}"]`)) return;
    const [pk, sub] = f.split('/');
    for (const w of [400, 700]) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" data-font="${lang}" href="https://cdn.jsdelivr.net/npm/@fontsource/${pk}/${sub}-${w}.css">`);
  }
  // find the district from the phone's own place; it is used here and not kept or sent
  function locate(b) {
    const t = b.querySelector('span'), no = () => { if (!t.isConnected) return; b.disabled = false; t.textContent = W.x.find; $('fmForm')?.querySelector('.fmcue span').replaceChildren(W.x.noFind); };
    b.disabled = true;
    t.textContent = W.x.finding;
    navigator.geolocation.getCurrentPosition(p => {
      const i = map.find([p.coords.longitude, p.coords.latitude]);
      if (!page || i == null) return no();
      [S, D, tab, asking] = [F.d[i][2], i, 'grow', ''];
      update({ jump: true }).then(() => $('fmChange')?.focus({ preventScroll: true }));
    }, no, { timeout: 12000, maximumAge: 6e5 });
  }
  const pick = i => { [S, D] = F.d[i][2] === S ? [S, i] : [F.d[i][2], -1]; wide = 'state'; };
  const goTab = async (k, jump) => { play(false); tab = k; await update({ jump }); };
  function bind() {
    $('fmBack').onclick = () => close();
    $('fmLink').onclick = e => app.share.copy(link(), e.currentTarget.querySelector('span'));
    $('fmUnits').onclick = () => sheet(!$('fmSheet'));
    page.onchange = e => {
      if (e.target.id === 'fmS') { [S, D] = [+e.target.value, -1]; wide = 'state'; update().then(() => $('fmS')?.focus({ preventScroll: true })); }
      else if (e.target.id === 'fmD') { D = parseInt(e.target.value.replace('n', ''), 10); tab = 'grow'; update({ jump: true }).then(() => $('fmChange')?.focus({ preventScroll: true })); }
      else if (e.target.dataset.v) { const i = +e.target.dataset.v, c = e.target.value; if (pair[1 - i] === c) pair[1 - i] = pair[i]; pair[i] = c; page.querySelector('[data-k=compare]').outerHTML = compare(true); drawPair(); page.querySelector(`[data-v="${i}"]`).focus({ preventScroll: true }); }
      else if (e.target.id === 'msB') walked();
      else if (e.target.id === 'fmBg') { const v = parseFloat(e.target.value); if (v >= 0.05 && v <= 5) { units.bigha = v; measure(); keep(); update(); } else e.target.value = bigha(); }
    };
    page.oninput = e => {
      const t = e.target;
      if (t.closest('#fmSum')) sums();
      else if (t.id === 'fmYear') { if (timer) play(false); year = +t.value > F.y[1] ? 0 : +t.value; paint(true); }
      else if (t.id === 'fmMine') { mine = Math.min(400, parseFloat(t.value.replace(/[^\d.]/g, '')) || 0) / deepU(); keep(); drawWell(); }
      else if (t.id === 'msL' || t.id === 'msW') walked();
    };
    page.onsubmit = e => e.preventDefault();
    page.onscroll = () => tip(null);
    page.onkeydown = e => {
      if (!e.target.dataset.t || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const k = Object.keys(TABS), n = k[(k.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : k.length - 1)) % k.length];
      goTab(n).then(() => $(`fmT-${n}`)?.focus({ preventScroll: true }));
    };
    page.onclick = async e => {
      const b = e.target.closest('button');
      if (e.target.id === 'fmSheet') return sheet(false);
      if (!b) return;
      const d = b.dataset;
      if (b.id === 'fmPlay') play(!timer);
      else if (b.id === 'fmOutBtn') { if (D >= 0) { map.go(-1, D, names, false); b.hidden = true; } else { [S, D] = [-1, -1]; update(); $('fmS').focus({ preventScroll: true }); } }
      else if (b.id === 'fmChange') { play(false); D = -1; await update({ jump: true }); $('fmD')?.focus({ preventScroll: true }); }
      else if (d.l) { lang = d.l; play(false); font(); const y = page.scrollTop; shell(); await update({ first: true }); page.scrollTop = y; page.querySelector(`[data-l=${lang}]`)?.focus({ preventScroll: true }); }
      else if (d.t) { await goTab(d.t); page.scrollTop = 0; $(`fmT-${d.t}`)?.focus({ preventScroll: true }); }
      else if (d.see || d.sum) { crop = d.see || d.sum; if (D < 0) return update(); await goTab(d.see ? 'crop' : 'money', true); $(`fmT-${tab}`)?.focus({ preventScroll: true }); }
      else if (b.id === 'fmFind') locate(b);
      else if (b.id === 'fmSend') { b.disabled = true; try { await send(); } finally { b.disabled = false; } }
      else if (d.ask) { asking = asking === d.ask ? '' : d.ask; regrow(ready() ? `[data-ask=${d.ask}]` : '#fmAsk'); }
      else if (d.f) {
        const [k, v] = d.f.split(':'), was1 = ready();
        field[k] = v;
        asking = '';
        if (k === 'water') plan.turns = TURNS[v];
        keep();
        if (tab === 'water') return update().then(() => page.querySelector('[data-n]')?.focus({ preventScroll: true }));
        regrow(ready() ? (was1 ? `[data-ask=${k}]` : '.fmhero button') : '#fmAsk');
        if (!was1) page.scrollTop = 0;
      }
      else if (d.o) { sort = d.o; keep(); regrow(`[data-o=${d.o}]`); }
      else if (d.n) {
        const [k, v] = d.n.split(':'), u = U.acres, l = plan.land / u;
        if (k === 'land') plan.land = Math.max(1, Math.min(200, Math.round(l) + +v * (l + +v / 2 > 20 ? 5 : 1))) * u;
        else plan.turns = Math.max(0, Math.min(20, plan.turns + +v));
        $(`po-${k}`).textContent = k === 'land' ? +(plan.land / u).toFixed(1) : plan.turns;
        keep();
        drawPlan();
      }
      else if (d.cmp) { crop = d.cmp; await goTab('money'); page.querySelector('[data-k=compare]')?.scrollIntoView({ block: 'start' }); page.querySelector('[data-v="1"]')?.focus({ preventScroll: true }); }
      else if (d.b) {
        [field.soil, field.water] = d.b.split(':');
        asking = '';
        plan.turns = TURNS[field.water];
        keep();
        regrow(`[data-b="${d.b}"]`);
      }
      else if (d.z && tab === 'water') { season = d.z; page.querySelectorAll('[data-z]').forEach(x => x.setAttribute('aria-pressed', x.dataset.z === season)); drawPlan(); }
      else if (d.z) { season = d.z; regrow(`[data-z=${d.z}]`); }
      else if (d.u) { const [k, v] = d.u.split(':'); units[k] = v; measure(); keep(); const y = page.scrollTop; await update({ first: true }); page.scrollTop = y; sheet(true); page.querySelector(`[data-u="${d.u}"]`)?.focus({ preventScroll: true }); }
      else if (d.c) { crop = d.c; await update(); page.querySelector(`.fmcrops [data-c=${crop}]`)?.focus({ preventScroll: true }); }
      else if (d.d) { [S, D] = [F.d[+d.d][2], +d.d]; update({ jump: true }); }
      else if (d.s) { [S, D] = [+d.s, -1]; wide = 'state'; update(); }
      else if (d.m) { mode = d.m; page.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode)); paint(); }
      else if (d.w) { wide = d.w; land(); page.querySelector(`[data-w=${wide}]`).focus({ preventScroll: true }); }
    };
  }
  async function load() {
    if (F) return;
    const [f, t] = await Promise.all([file('index'), file('map.topo')]);
    F = f;
    F.sum = f.s.map(unpack);
    F.st.forEach(s => (s.sum = unpack(s.s)));
    F.sumAll = unpack(f.all);
    F.byState = d3.groups(f.d.map((d, i) => i), i => f.d[i][2]).reduce((o, [s, l]) => ((o[s] = l), o), []);
    // where to write a state's name: the same places as on the main map
    const nice = n => n.replace('&', 'and');
    F.mid = F.st.map(s => { const k = app.D.names.findIndex(n => nice(n) === s.n), q = k < 0 ? null : app.inspect.feat[0].get(k + 1); return q ? d3.geoCentroid(q) : null; });
    map = indiaMap(t, i => F.d[i][2], {
      pick: i => { const had = D >= 0; if (had) [S, D] = [F.d[i][2], i]; else pick(i); const now = D >= 0 && !had; if (now) tab = 'grow'; update({ jump: now }); },
      tip: (e, i) => tip(e, e ? tipD(i) : ''),
    });
  }
  async function open(want, c, l, t, fd) {
    if (page) return;
    back = document.activeElement;
    document.body.insertAdjacentHTML('beforeend', '<div class="studio chpage pgpage fmpage" id="fmPage" role="dialog" aria-modal="true" aria-label="My farm"><p class="chload" role="status"><span class="spin" aria-hidden="true"></span>Opening…</p></div>');
    const el = (page = $('fmPage'));
    try {
      await load();
    } catch (e) {
      F = null;
      if (page === el) { el.innerHTML = '<p class="chload" role="alert">The farm figures did not load. Check your connection and try again. <button class="pill" id="fmBack">Back to the map</button></p>'; $('fmBack').onclick = () => close(); }
      return;
    }
    if (page !== el) return;
    let was = {};
    try { was = JSON.parse(store.get('im-farm')) || {}; } catch (e) {}
    const known = navigator.languages?.map(x => x.slice(0, 2)).find(x => WORDS[x]);
    lang = [l, was.l, known, 'en'].find(x => WORDS[x]);
    place(want || was.at);
    crop = CROP[c] ? c : !want && CROP[was.c] ? was.c : order(of())[0] || 'paddyK';
    [mode, year, wide, asking] = ['y', 0, 'state', ''];
    tab = TABS[t] ? t : D >= 0 && c ? 'crop' : 'grow';
    try {
      const f = JSON.parse(store.get('im-field')) || {};
      for (const k in ASK) if (ASK[k][f.field?.[k]]) field[k] = f.field[k];
      if (['acre', 'bigha', 'hectare'].includes(f.units?.land)) units.land = f.units.land;
      if (KG[f.units?.harvest]) units.harvest = f.units.harvest;
      if (['feet', 'metre'].includes(f.units?.depth)) units.depth = f.units.depth;
      if (f.units?.bigha > 0.04 && f.units.bigha <= 5) units.bigha = f.units.bigha;
      if (f.sort === 'money') sort = 'money';
      if (f.plan?.land > 0 && f.plan.land <= 2000 && f.plan.turns >= 0 && f.plan.turns <= 20) plan = { land: f.plan.land, turns: f.plan.turns };
      if (f.mine > 0 && f.mine < 400) mine = f.mine;
    } catch (e) {}
    const [so, de, wa, se] = (fd || '').split('.');
    if (field.water && !plan.turns) plan.turns = TURNS[field.water];
    if (SOILS[so] && DEPTHS[de] && WATERS[wa]) { Object.assign(field, { soil: so, deep: de, water: wa }); if (SEASONS[se]) season = se; plan.turns = TURNS[wa]; }
    measure();
    const mo = new Date().getMonth();
    season ||= mo >= 8 || mo === 0 ? 'r' : 'k';
    font();
    shell();
    $('fmBack').focus({ preventScroll: true, focusVisible: false });
    await update({ first: true });
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => page && speak();
  }
  function close() {
    play(false);
    window.speechSynthesis?.cancel?.();
    page?.remove();
    page = null;
    turn++;
    app.share.set(null);
    back?.isConnected && back.focus?.({ preventScroll: true });
  }
  let rs = 0, rw = innerWidth;
  addEventListener('resize', () => { if (!page || innerWidth === rw) return; rw = innerWidth; clearTimeout(rs); rs = setTimeout(() => { if (page && C) { fly(true); pictures(rainNow); } }, 200); });
  addEventListener(
    'keydown',
    e => {
      if (!page) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); return $('fmSheet') ? sheet(false) : close(); }
      if (e.key !== 'Tab') return e.stopPropagation();
      const box = $('fmSheet') || page,
        f = [...box.querySelectorAll('button,select,input,summary,a[href]')].filter(x => x.offsetParent && !x.disabled),
        a = document.activeElement;
      if (f.length && (!box.contains(a) || (e.shiftKey ? a === f[0] : a === f.at(-1)))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); }
    },
    true,
  );
  return { open, close, isOpen: () => !!page, has: n => n !== 'Delhi' && n !== 'Lakshadweep', at: n => slug(n.replace('&', 'and')) };
}
