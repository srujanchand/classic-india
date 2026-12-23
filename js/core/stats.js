// Number and text helpers shared by the map, the facts and the poster.
// Indian digit grouping everywhere: 1,05,000 and 32,87,263
export const fmt = n => Math.round(n).toLocaleString('en-IN');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
