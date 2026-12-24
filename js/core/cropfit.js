// Which crops fit a field: soil + water + rain, checked against what farmers nearby really grow.
// Every number is published; the reasons are given back with the answer so the page can show them.
//   Water a crop needs, and how it stands a dry spell: FAO, Irrigation Water Management, manual 3, table 14.
//   Crops that table leaves out (pulses, guar, sesame, castor, mustard, jute, turmeric, tapioca): the rainfall limits in FAO EcoCrop.
//   Rain that reaches the roots: 0.8 P − 25 in a month with more than 75 mm, 0.6 P − 10 in a drier one (same manual).
//   Paddy: 200 mm to wet the field and 4 to 8 mm a day lost downwards, by soil (same manual).
//   Water a soil holds: sand 25–100, loam 100–175, clay 175–250 mm in a metre (FAO manual 1).
//   Soil and depth each crop wants: FAO EcoCrop.
export const SOIL = {
  black: { hold: 210, tex: ['heavy'], sink: 4 },
  red: { hold: 110, tex: ['medium', 'light'], sink: 7 },
  loam: { hold: 140, tex: ['medium'], sink: 6 },
  sandy: { hold: 60, tex: ['light'], sink: 8 },
  gravel: { hold: 80, tex: ['light', 'medium'], sink: 7 },
  wet: { hold: 210, tex: ['heavy'], sink: 4, wet: true },
};
export const DEEP = { shallow: 0.35, medium: 0.8, deep: 1.2 }; // metres of soil the roots can use
const TURN = 60; // one watering, mm
export const WATER = { rain: { k: 0, r: 0, y: 0 }, some: { k: 2, r: 3, y: 3 }, most: { k: 3, r: 6, y: 9 }, all: { k: 99, r: 99, y: 99 } }; // waterings in a season

const net = p => Math.max(0, p > 75 ? 0.8 * p - 25 : 0.6 * p - 10),
  five = p => Math.max(0, 0.8 * p - 125); // the same, for a season's rain spread over five months
const H = 'heavy', M = 'medium', L = 'light';
// need: [enough, plenty] in mm at the roots; least: the crop still gives something. best / can: soils; min 1: not for shallow soil
const fao = (lo, hi, dry, rmin) => ({ need: [lo, hi], least: dry === 'low' ? (0.5 * lo + five(rmin)) / 2 : dry === 'lowish' ? (0.65 * lo + five(rmin)) / 2 : dry === 'some' ? 0.8 * lo : 0.9 * lo }),
  eco = (rmin, ropt, rtop) => ({ need: [(five(rmin) + five(ropt)) / 2, five(rtop)], least: five(rmin) });
export const CROPS = {
  paddyK: { ...fao(450, 700, 'high'), best: [H, M, L], can: [H, M, L], min: 0, wet: true, paddy: true },
  paddyR: { ...fao(450, 700, 'high'), best: [H, M, L], can: [H, M, L], min: 0, wet: true, paddy: true },
  wheat: { ...fao(450, 650, 'lowish', 300), best: [M], can: [H, M], min: 0 },
  maizeK: { ...fao(500, 800, 'some'), best: [M], can: [H, M, L], min: 0 },
  maizeR: { ...fao(500, 800, 'some'), best: [M], can: [H, M, L], min: 0 },
  bajra: { ...fao(450, 650, 'low', 200), best: [M, L], can: [M, L], min: 1 },
  jowar: { ...fao(450, 650, 'low', 300), best: [H, M], can: [H, M, L], min: 1 },
  ragi: { ...fao(450, 650, 'low', 300), best: [M], can: [H, M, L], min: 0 },
  barley: { ...fao(450, 650, 'lowish', 200), best: [M], can: [H, M, L], min: 1 },
  tur: { ...eco(400, 600, 1500), best: [M, L], can: [H, M, L], min: 1 },
  gram: { ...eco(300, 600, 1000), best: [H, M], can: [H, M, L], min: 0 },
  moong: { ...eco(500, 650, 900), best: [M], can: [H, M, L], min: 0 },
  urad: { ...eco(530, 650, 900), best: [H, M], can: [H, M], min: 1 },
  masoor: { ...eco(250, 600, 1000), best: [H, M], can: [H, M, L], min: 0 },
  soy: { ...fao(450, 700, 'lowish', 450), best: [M], can: [H, M, L], min: 0 },
  groundnut: { ...fao(500, 700, 'lowish', 400), best: [M], can: [H, M, L], min: 1 },
  mustard: { ...eco(500, 700, 900), best: [M], can: [H, M, L], min: 0 },
  sesame: { ...eco(300, 500, 1000), best: [M], can: [H, M, L], min: 1 },
  castor: { ...eco(400, 600, 1000), best: [M], can: [H, M, L], min: 0 },
  sunflower: { ...fao(600, 1000, 'lowish', 300), best: [M, L], can: [H, M, L], min: 1 },
  guar: { ...eco(400, 500, 800), best: [M, L], can: [H, M, L], min: 0 },
  cotton: { ...fao(700, 1300, 'low', 450), best: [H, M], can: [H, M, L], min: 1 },
  jute: { ...eco(900, 1500, 1800), best: [H, M], can: [H, M, L], min: 0, wet: true },
  cane: { ...fao(1500, 2500, 'high'), best: [H, M], can: [H, M, L], min: 1 },
  potato: { ...fao(500, 700, 'high'), best: [M], can: [H, M, L], min: 0 },
  onion: { ...fao(350, 550, 'some'), best: [M], can: [H, M, L], min: 0 },
  chilli: { ...fao(600, 900, 'some'), best: [M], can: [M, L], min: 1 },
  turmeric: { ...eco(800, 1000, 2000), best: [M], can: [M, L], min: 1 },
  banana: { ...fao(1200, 2200, 'high'), best: [M], can: [H, M, L], min: 1 },
  tapioca: { ...eco(500, 1000, 1500), best: [M, L], can: [H, M, L], min: 1 },
};
export const THIRSTY = new Set(['paddyK', 'paddyR', 'cane', 'banana']);
// sown with the rains, sown after them, or on the land most of the year
export const SEASONS = {
  k: ['paddyK', 'maizeK', 'cotton', 'soy', 'tur', 'groundnut', 'bajra', 'jowar', 'ragi', 'moong', 'urad', 'sesame', 'castor', 'guar', 'sunflower', 'jute', 'chilli', 'onion'],
  r: ['wheat', 'gram', 'mustard', 'jowar', 'masoor', 'barley', 'maizeR', 'potato', 'onion', 'groundnut', 'sunflower', 'moong', 'urad', 'chilli', 'paddyR'],
  y: ['cane', 'banana', 'turmeric', 'tapioca'],
};
const SHORT = new Set(['moong', 'urad', 'sesame', 'bajra', 'guar']),
  LONG = new Set(['cotton', 'tur', 'castor', 'chilli']);
// first and last month on the land, counted from January of the year of sowing
function months(c, s, south) {
  if (s === 'y') return c === 'cane' || c === 'banana' ? [5, 16] : [5, 13];
  if (s === 'r') return c === 'paddyR' ? [11, 15] : [10, 14];
  if (c === 'jute') return [3, 7];
  if (south) return LONG.has(c) ? [7, 12] : [8, 12];
  return SHORT.has(c) ? [5, 8] : LONG.has(c) ? [5, 11] : [5, 9];
}

// v: 2 good fit, 1 possible with care, 0 not advised, 3 would suit but there is no record of it in the state
// field: { soil, deep, water }. m: rain by month, year after year. near: { here, side, state, share, code } for the crop. well: { deep, falling }
export function fit(c, s, field, m, near, well, south) {
  const C = CROPS[c], S = SOIL[field.soil], d = DEEP[field.deep], n = m.length / 12,
    [a, b] = months(c, s, south), last = b > 11 ? n - 1 : n, given = [], stored = [];
  for (let y = 0; y < last; y++) {
    let r = 0;
    for (let k = a; k <= b; k++) r += net(m[y * 12 + k]);
    // a crop sown after the rains starts on the water the soil has kept
    let keep = 0;
    if (s === 'r') { let k = 0; for (let q = 5; q <= 9; q++) k += net(m[y * 12 + q]); keep = Math.min(S.hold * d, 0.6 * k); }
    given.push(r + keep);
    stored.push(keep);
  }
  const up = [...given].sort((x, y) => x - y), mid = up[Math.floor(up.length / 2)], dry = up[Math.min(2, up.length - 1)],
    turns = WATER[field.water][s], add = turns > 50 ? 0 : turns * TURN, all = turns > 50;
  let [lo, hi] = C.need, least = C.least;
  if (C.paddy) { const k = 0.8 * (S.sink * 100 + 200); lo = 0.8 * 450 + k - 125; hi = 0.8 * 700 + k - 125; least = 0.9 * lo; }
  const usual = all ? Math.max(mid, lo * 1.05) : mid + add, low = all ? Math.max(dry, lo * 1.05) : dry + add;
  const known = near.here || near.side, big = near.share >= 0.06 && (near.code === 'y' || near.code === s || C.paddy);
  // water: 2 enough even in a dry year, 1 short in some years, 0 too little
  let w = usual >= 0.95 * lo && low >= least ? 2 : usual >= Math.max(least, 0.6 * lo) ? 1 : 0, trust = false; // under six tenths of its need, the harvest is about halved
  // many farmers here grow it, so the water sum may be a little strict; never for a crop that lives on irrigation
  const near1 = s === 'k' ? (C.paddy ? 0.8 : 0.75) : s === 'r' && !['paddyR', 'potato', 'maizeR'].includes(c) ? 0.85 : 9;
  if (!w && big && usual >= near1 * least) [w, trust] = [1, true];
  const soil = C.can.some(t => S.tex.includes(t)) ? (C.best.some(t => S.tex.includes(t)) ? 2 : 1) : 0,
    drown = S.wet && s !== 'r' && !C.wet,
    thin = field.deep === 'shallow' && C.min > 0,
    pump = field.water !== 'rain' && THIRSTY.has(c) && mid < 0.95 * lo && (well?.falling || well?.deep),
    place = known ? (near.code === 'y' || near.code === s || C.paddy ? 2 : 1) : near.state ? 1 : 0;
  const no = !w || !soil || drown,
    sure = w === 2 && !thin && !pump && place === 2 && soil > 0;
  return { c, v: no ? 0 : !place ? 3 : sure ? 2 : 1, w, trust, soil, drown, thin, pump, place, lo, hi, least, usual, low, all, rain: mid, turns: all ? 0 : turns, gap: all ? 0 : Math.max(0, Math.ceil((lo - usual) / TURN)), kept: s === 'r' ? [...stored].sort((x, y) => x - y)[Math.floor(stored.length / 2)] : 0 };
}
