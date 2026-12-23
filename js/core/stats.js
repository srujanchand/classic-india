// Number and text helpers shared by the map, the facts and the poster.
export const fmt = n => Math.round(n).toLocaleString('en-US');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
