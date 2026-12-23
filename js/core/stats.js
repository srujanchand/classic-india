// Number and text helpers shared by the map, the facts and the poster.
// Indian digit grouping everywhere: 1,05,000 and 32,87,263
export const fmt = n => Math.round(n).toLocaleString('en-IN');
// people, the way they are counted in India: 6.04 crore, 3.81 lakh, 64,000
export const people = v => {
  const t = (x, u) => `${x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0).replace(/\.0+$/, '')} ${u}`;
  return v >= 1e7 ? t(v / 1e7, 'crore') : v >= 1e5 ? t(v / 1e5, 'lakh') : fmt(Math.round(v / 1000) * 1000);
};
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
