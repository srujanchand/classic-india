// One plain sentence for each data map, worked out from the figures themselves, so it stays true if the data changes.
// c: { out: Map(id → value), f: formatter, india, name: id → place name, lay: 0 states / 1 districts }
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
    of = t => `${share(c.india)}${/half$/.test(share(c.india)) ? ' of' : ''} ${t}`;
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
      // cities that are territories of their own would always win, so the sentence is about states
      const st = [...c.out].filter(q => !c.city?.(q[0])).sort((a, b) => b[1] - a[1])[0] || hi;
      return `${c.name(st[0])} is the most crowded state: ${c.f(st[1])} people per km²`;
    }
    case 'lit':
      return of('women can read');
    case 'school':
      return of('women finished ten years of school');
    case 'sex':
      return `The survey found ${c.f(c.india)} women for every 1,000 men`;
    case 'elec':
      return of('people have electricity at home');
    case 'toilet':
      return of('people have an improved toilet at home');
    case 'fuel':
      return of('homes cook with clean fuel');
    case 'water':
      return of('people drink from an improved source');
    case 'cover':
      return of('homes have some health cover');
    case 'air':
      return `On average, a place in India is ${c.f(c.india)} from an airport`;
    case 'port':
      return `On average, a place in India is ${c.f(c.india)} from a sea port`;
    default:
      return `${H} is highest, at ${fh}`;
  }
}
