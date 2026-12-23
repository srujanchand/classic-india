// One plain sentence for each data map, worked out from the figures themselves, so it stays true if the data changes.
// c: { out: Map(id → value), f: formatter, india, name: id → place name, lay: 0 states / 1 districts, weigh: () => [[people, km²], …] }
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const own = n => n + '’s';
// 0.63 → "More than three in five"
const PARTS = [
  [0.1, 'one in ten'],
  [0.2, 'one in five'],
  [0.25, 'one in four'],
  [0.3, 'three in ten'],
  [1 / 3, 'one in three'],
  [0.4, 'two in five'],
  [0.5, 'half'],
  [0.6, 'three in five'],
  [2 / 3, 'two in three'],
  [0.7, 'seven in ten'],
  [0.75, 'three in four'],
  [0.8, 'four in five'],
  [0.9, 'nine in ten'],
];
export function share(pct) {
  const p = pct / 100,
    [v, w] = PARTS.reduce((a, b) => (Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a)),
    d = p - v;
  return `${Math.abs(d) < 0.008 ? 'About' : d > 0 ? 'More than' : 'Nearly'} ${w}`;
}
export const ends = out => {
  const a = [...out].sort((x, y) => x[1] - y[1]);
  return [a[0], a[a.length - 1]];
};
export function headline(k, c) {
  const [lo, hi] = ends(c.out),
    H = c.name(hi[0]),
    Lo = c.name(lo[0]),
    fh = c.f(hi[1]),
    fl = c.f(lo[1]),
    homes = t => `${share(c.india)}${/half$/.test(share(c.india)) ? ' of' : ''} homes had ${t} in 2011`;
  switch (k) {
    case 'epc': {
      const r = hi[1] / lo[1],
        n = Math.round(r);
      return `Income in ${H} is about ${WORD[n] || n} times ${own(Lo)}`;
    }
    case 'egr':
      return `Incomes grew fastest in ${H}: ${fh} a year`;
    case 'esdp':
      return `${H} has the largest economy of any state`;
    case 'eagri':
      return `Farming is ${fh} of ${own(H)} economy, but ${fl} of ${own(Lo)}`;
    case 'eind':
      return `Industry is ${fh} of ${own(H)} economy, but ${fl} of ${own(Lo)}`;
    case 'esvc':
      return `Services are ${fh} of ${own(H)} economy, but ${fl} of ${own(Lo)}`;
    case 'dens': {
      // the most crowded districts first, until they hold half of the people
      const w = c.weigh?.() || [],
        P = w.reduce((s, q) => s + q[0], 0),
        A = w.reduce((s, q) => s + q[1], 0);
      let p = 0,
        a = 0;
      for (const q of w.sort((x, y) => y[0] / y[1] - x[0] / x[1])) {
        if (p >= P / 2) break;
        p += q[0];
        a += q[1];
      }
      return A ? `Half of India’s people lived on ${Math.round((a / A) * 100)}% of its land in 2011` : `${H} is the most crowded district`;
    }
    case 'lit':
      return `${share(c.india)}${/half$/.test(share(c.india)) ? ' of' : ''} people could read and write in 2011`;
    case 'gap': {
      const n = [...c.out.values()].filter(v => v > 0).length;
      return `More men than women could read in ${n} of ${c.out.size} districts`;
    }
    case 'sex':
      return `India had ${c.f(c.india)} women for every 1,000 men in 2011`;
    case 'pop':
      return `${H} had more people than any other district in 2011`;
    case 'elec':
      return homes('electric light');
    case 'toilet':
      return homes('a toilet');
    case 'lpg':
      return homes('gas to cook with');
    case 'tap':
      return homes('tap water');
    case 'phone':
      return homes('a phone');
    case 'air':
      return `On average, a place in India is ${c.f(c.india)} from an airport`;
    case 'port':
      return `On average, a place in India is ${c.f(c.india)} from a sea port`;
    case 'reach':
      return `${fh} people lived within 100 km of ${H} in 2011`;
    default:
      return `${H} is highest, at ${fh}`;
  }
}
