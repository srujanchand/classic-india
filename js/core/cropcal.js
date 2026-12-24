// When each crop is sown, how long it stays, and when it must not go dry.
//   Days in each stage (starting, growing, full, ripening): FAO Irrigation and Drainage Paper 56, table 11, the row nearest to India.
//   FAO has no row for red gram, gram, guar, ragi, jute, turmeric and mustard: a near crop or the FAO EcoCrop cycle is used.
//   The weeks that must not go dry: FAO, Irrigation Water Management, manual 4, table 2; other crops, their full-growth stage (same page).
//   Sowing months are the usual ones for India, counted from January = 0; the south's north-east monsoon crop is sown later.
const C = (days, stage, sow) => ({ days, stage, sow });
export const CAL = {
  paddyK: C([30, 30, 60, 30], 'f', { k: [5.5, 7] }), paddyR: C([30, 30, 60, 30], 'f', { r: [11, 12.5] }),
  wheat: C([15, 25, 50, 30], 'f', { r: [10, 11.5] }), barley: C([15, 25, 50, 30], 'f', { r: [10, 11.5] }),
  maizeK: C([20, 35, 40, 30], 'f', { k: [5.5, 7] }), maizeR: C([20, 35, 40, 30], 'f', { r: [9.5, 11] }),
  bajra: C([15, 25, 40, 25], 'f', { k: [5.7, 7] }), ragi: C([15, 25, 40, 25], 'f', { k: [5.7, 7.3] }),
  jowar: C([20, 35, 40, 30], 'f', { k: [5.5, 7], r: [8.7, 10.5] }),
  tur: C([30, 55, 65, 30], 'f', { k: [5.5, 7] }), gram: C([20, 30, 40, 20], 'f', { r: [9.5, 11] }), masoor: C([20, 30, 40, 20], 'f', { r: [9.7, 11] }),
  moong: C([15, 25, 25, 15], 'f', { k: [5.5, 7], r: [10, 11.5] }), urad: C([15, 25, 30, 15], 'f', { k: [5.5, 7], r: [10, 11.5] }),
  soy: C([15, 25, 45, 20], 'f', { k: [5.5, 6.7] }), groundnut: C([25, 35, 45, 25], 'f', { k: [5.5, 7], r: [10, 12] }),
  mustard: C([20, 35, 45, 25], 'f', { r: [9, 10.5] }), sesame: C([20, 30, 30, 15], 'f', { k: [5.5, 7] }), castor: C([25, 40, 65, 50], 'f', { k: [5.7, 7.5] }),
  sunflower: C([20, 30, 40, 20], 'f', { k: [5.5, 7.3], r: [9.5, 11.5] }), guar: C([15, 25, 35, 20], 'f', { k: [6, 7.3] }),
  cotton: C([30, 50, 60, 55], 'f', { k: [4.7, 6.5] }), jute: C([20, 40, 40, 20], 'g', { k: [3, 4.7] }),
  cane: C([35, 60, 190, 75], 'g', { y: [1, 3] }), banana: C([120, 90, 120, 60], 'a', { y: [5, 7] }),
  potato: C([25, 30, 30, 30], 't', { r: [9.5, 11] }), onion: C([15, 25, 60, 40], 'b', { k: [5.7, 7], r: [10.5, 12] }),
  chilli: C([30, 40, 70, 40], 'a', { k: [6, 7.7], r: [9, 10.7] }), turmeric: C([30, 60, 90, 60], 'g', { y: [4, 5.7] }), tapioca: C([20, 40, 150, 90], 'g', { y: [4, 6] }),
};
// a, b: first and last sowing; dry: from and to; cut: harvest; all in months from January. south: sown with the north-east monsoon
export function calendar(c, s, south) {
  const o = CAL[c], k = o.sow[s] ? s : Object.keys(o.sow)[0], [i, d, m, l] = o.days, n = i + d + m + l, M = 30.4;
  let [a, b] = o.sow[k];
  if (south && k === 'k' && c !== 'jute') [a, b] = [8.5, 10];
  const at = (a + b) / 2, w = { f: [i + d, i + d + 0.7 * m], t: [i, i + d], b: [i + d, i + d + m], g: [i, i + d + m / 2], a: [i / 2, n - l / 2] }[o.stage];
  return { a, b, at, n, stage: o.stage, s: k, dry: w.map(v => at + v / M), cut: [a + n / M, b + n / M + 0.3], grow: [0, i, i + d, i + d + m, n].map(v => at + v / M) };
}
