// Every figure we have for a state, in one place, with where it stands among the others. The state card, the state page,
// the ranked list beside a data map and the picture to share all read from here, so they always agree.
import { fmt } from '../core/stats.js';
import { KNOWN } from '../core/states.js';

export function createRanks(app) {
  const { D } = app,
    H = () => app.vfacts.helpers(),
    whole = v => Math.round(v) + '%',
    pc = v => (v >= 99.5 && v < 100 ? '99.' + Math.floor((v % 1) * 10) + '%' : whole(v)),
    round100 = v => fmt(v < 1000 ? Math.round(v) : Math.round(v / 100) * 100);
  let M = null;
  const cache = new Map();
  async function load() {
    await Promise.all([app.econ.load(), app.vfacts.preload(), app.sr.load(0)]);
    await H().loadPeople();
    if (M) return M;
    const P = H().PPL,
      ss = H().stateStats(),
      ec = app.econ,
      from = f => () => new Map([...P.s].map(([id, r]) => [id, f(r, id)]).filter(q => Number.isFinite(q[1])));
    // key, topic, name, sentence-case name for "4th for …", values, format, India's figure, the data map it opens
    M = [
      { k: 'pop', g: 'People', n: 'People', say: 'most people', get: from(r => r.pop), f: v => H().people(v), india: P.all.pop },
      { k: 'dens', g: 'People', n: 'People per km²', say: 'crowding', get: from((r, id) => r.pop / ss.get(id).area), f: round100, india: P.all.pop / H().TOTAL, map: 'dens' },
      { k: 'lit', g: 'People', n: 'Women who can read', say: 'women who can read', get: from(r => r.lit), f: pc, india: P.all.lit, map: 'lit' },
      { k: 'school', g: 'People', n: 'Women with ten years of school', say: 'women with ten years of school', get: from(r => r.school), f: pc, india: P.all.school, map: 'school' },
      { k: 'net', g: 'People', n: 'Women who have used the internet', say: 'women who have used the internet', get: from(r => r.net), f: pc, india: P.all.net },
      { k: 'epc', g: 'Money', n: 'Income per person', say: 'income per person', get: () => ec.values('epc'), f: ec.rs, india: ec.india(ec.Y), map: 'epc' },
      { k: 'egr', g: 'Money', n: 'Growth per person a year', say: 'growth per person', get: () => ec.values('egr'), f: v => v.toFixed(1) + '%', india: ec.indiaG5(ec.Y), map: 'egr' },
      { k: 'esdp', g: 'Money', n: 'Size of the economy', say: 'size of its economy', get: () => ec.values('esdp'), f: v => ec.crore(v), india: NaN, map: 'esdp' },
      { k: 'elec', g: 'Homes', n: 'Electricity', say: 'homes with electricity', get: from(r => r.elec), f: pc, india: P.all.elec, map: 'elec' },
      { k: 'toilet', g: 'Homes', n: 'Good toilet', say: 'homes with a good toilet', get: from(r => r.toilet), f: pc, india: P.all.toilet, map: 'toilet' },
      { k: 'fuel', g: 'Homes', n: 'Clean cooking fuel', say: 'homes that cook with clean fuel', get: from(r => r.fuel), f: pc, india: P.all.fuel, map: 'fuel' },
      { k: 'water', g: 'Homes', n: 'Good drinking water', say: 'homes with good drinking water', get: from(r => r.water), f: pc, india: P.all.water, map: 'water' },
      { k: 'cover', g: 'Homes', n: 'Health cover', say: 'homes with health cover', get: from(r => r.cover), f: pc, india: P.all.cover, map: 'cover' },
      { k: 'area', g: 'Land', n: 'Area, km²', say: 'size', get: from((r, id) => ss.get(id).area), f: v => fmt(Math.round(v / 100) * 100 || Math.round(v)), india: H().TOTAL },
      { k: 'mean', g: 'Land', n: 'Average height, m', say: 'average height', get: from((r, id) => ss.get(id).mean), f: v => fmt(Math.round(v)), india: NaN },
    ];
    return M;
  }
  const sorted = k => {
    if (!cache.has(k)) cache.set(k, [...M.find(m => m.k === k).get()].sort((a, b) => b[1] - a[1]));
    return cache.get(k);
  };
  // one figure for one state: { k, n, v, t, rank, of }
  function one(id, k) {
    const m = M.find(q => q.k === k),
      rows = sorted(k),
      i = rows.findIndex(q => q[0] === id);
    return i < 0 ? null : { ...m, v: rows[i][1], t: m.f(rows[i][1]), rank: i + 1, of: rows.length };
  }
  const all = id => M.map(m => one(id, m.k)).filter(Boolean);
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'),
    place = r => (r.rank === 1 ? 'Highest' : r.rank === r.of ? 'Lowest' : `${ord(r.rank)} of ${r.of}`);
  function known(id) {
    const n = D.names[id - 1],
      sdp = sorted('esdp').reduce((a, b) => a + b[1], 0),
      v = k => one(id, k);
    return (KNOWN[n] || '').replace(/\{(\w+)\}/g, (_, q) => (q === 'share' ? Math.round((v('esdp').v / sdp) * 100) + '%' : v({ pop: 'pop', dens: 'dens', inc: 'epc' }[q]).t));
  }
  // what this state does best on, and where it is furthest behind (for these figures, more is better)
  const ends = id => {
    const l = all(id)
      .filter(r => ['lit', 'school', 'net', 'epc', 'egr', 'elec', 'toilet', 'fuel', 'water', 'cover'].includes(r.k))
      .sort((a, b) => a.rank / a.of - b.rank / b.of);
    return l.length < 4 ? [] : [['Does best on', l[0]], ['', l[1]], ['Furthest behind on', l.at(-1)], ['', l.at(-2)]];
  };
  // the state that is home, kept on this device
  const HOME = 'im-home',
    home = () => {
      try {
        return +localStorage.getItem(HOME) || 0;
      } catch (e) {
        return 0;
      }
    },
    setHome = id => {
      try {
        id ? localStorage.setItem(HOME, id) : localStorage.removeItem(HOME);
      } catch (e) {}
      app.onHome?.(id);
    };
  return { load, ready: () => !!M, one, all, sorted, known, ends, ord, place, home, setHome, measures: () => M };
}
