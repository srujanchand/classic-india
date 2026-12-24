// Small pictures of each crop, so nobody has to read to find theirs.
const grain = (x, y, a, c) => `<ellipse cx="${x}" cy="${y}" rx="2.300" ry="4.400" transform="rotate(${a} ${x} ${y})" fill="${c}"/>`,
  ear = c => `<path d="M17 37C17 27 18 18 23 9" fill="none" stroke="#6f8f3c" stroke-width="2" stroke-linecap="round"/>${[[24, 8, 25], [19.500, 13, -20], [25, 14, 45], [17.500, 19, -20], [23.500, 20, 45], [16, 25, -20], [21.500, 26, 45]].map(q => grain(...q, c)).join('')}`,
  pod = (c, d, n = 3) => `<path d="M7 27C9 14 20 7 33 9 33 21 22 32 7 27Z" fill="${c}"/>${[...Array(n)].map((_, i) => `<circle cx="${13 + i * (15 / n) + 1}" cy="${23.500 - i * (10.500 / n) - 1}" r="${11 / n}" fill="${d}"/>`).join('')}`,
  ART = {
    paddy: ear('#e0b13c'),
    wheat: `<path d="M20 38V12" stroke="#b98a2c" stroke-width="1.800" stroke-linecap="round"/>${[[20, 9, 0], [15.500, 14, -25], [24.500, 14, 25], [15.500, 20, -25], [24.500, 20, 25], [15.500, 26, -25], [24.500, 26, 25]].map(q => grain(...q, '#d9a441')).join('')}<path d="M20 6V1M14 11l-4-6M26 11l4-6" stroke="#b98a2c" stroke-width="1" stroke-linecap="round"/>`,
    barley: `<path d="M20 38V14" stroke="#a89a4a" stroke-width="1.800"/>${[[17, 13, -10], [23, 13, 10], [17, 20, -10], [23, 20, 10], [17, 27, -10], [23, 27, 10]].map(q => grain(...q, '#cbb765')).join('')}<path d="M15 9 11 1M18 9l-1-8M22 9l1-8M25 9l4-8" stroke="#a89a4a" stroke-width="1" stroke-linecap="round"/>`,
    bajra: `<path d="M20 38V28" stroke="#6f8f3c" stroke-width="2.400" stroke-linecap="round"/><rect x="14.500" y="3" width="11" height="27" rx="5.500" fill="#8f9a6a"/>${[...Array(18)].map((_, i) => `<circle cx="${17 + (i % 3) * 3}" cy="${7 + Math.floor(i / 3) * 4}" r="1.300" fill="#dcd8b4"/>`).join('')}`,
    ragi: `<path d="M20 38V21" stroke="#6f8f3c" stroke-width="2.200" stroke-linecap="round"/><g fill="none" stroke="#9c4a32" stroke-width="4.200" stroke-linecap="round"><path d="M20 21C12 19 8 12 11 7M20 21C17 15 16 9 18 4M20 21C23 15 24 9 23 4M20 21C28 19 32 12 29 7"/></g>`,
    jowar: `<path d="M20 38V24" stroke="#6f8f3c" stroke-width="2.400" stroke-linecap="round"/>${[[20, 7], [16, 11], [24, 11], [20, 13], [14, 17], [20, 19], [26, 17], [16, 23], [24, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.600" fill="#c98a4a"/>`).join('')}`,
    cotton: `<path d="M20 38V27" stroke="#7a5a3a" stroke-width="2.400" stroke-linecap="round"/><path d="M9 24c4 6 18 6 22 0l-4 8H13Z" fill="#8a6a45"/><g fill="#fff" stroke="#cfd2d8" stroke-width="1.200"><circle cx="13.500" cy="19" r="6.500"/><circle cx="26.500" cy="19" r="6.500"/><circle cx="20" cy="12.500" r="6.800"/><circle cx="20" cy="22" r="6"/></g>`,
    maize: `<path d="M20 4c7 4 8 18 3 29h-6C12 22 13 8 20 4Z" fill="#f2bd2e"/><path d="M20 7v25M16.500 10v20M23.500 10v20M13.800 15h12.400M13.500 20h13M14.200 25h11.600" stroke="#d1930f" stroke-width="1"/><path d="M9 16c1 11 5 18 11 21-3-7-6-14-11-21ZM31 16c-1 11-5 18-11 21 3-7 6-14 11-21Z" fill="#6f9a3f"/>`,
    tur: pod('#7d9a45', '#c9a24a', 4), soy: pod('#9aa64a', '#ead9a0', 3), moong: pod('#5d8a3c', '#9fc46a', 4), urad: pod('#6c6a4a', '#2f2c2c', 4),
    gram: `<g fill="#d9a65a" stroke="#b07f35" stroke-width="1"><path d="M12 17c0-5 8-7 9-1 0 6-9 9-9 1Z"/><path d="M22 27c0-5 8-7 9-1 0 6-9 9-9 1Z"/><path d="M9 29c0-5 8-7 9-1 0 6-9 9-9 1Z"/></g>`,
    groundnut: `<path d="M9 26c-3-6 3-11 8-9 3 1 4-2 6-5 4-5 12-1 10 6-2 5-6 4-8 8-3 7-13 7-16 0Z" fill="#d6a566"/><path d="M12 22l5 7M18 19l4 6M25 12l4 6M14 28l5-6M24 17l5-3" stroke="#a87636" stroke-width="1.200" stroke-linecap="round"/>`,
    masoor: `<g stroke="#a8492b" stroke-width="1"><ellipse cx="14" cy="16" rx="6" ry="5" fill="#e07a4b"/><ellipse cx="26" cy="14" rx="6" ry="5" fill="#d96a3c"/><ellipse cx="20" cy="25" rx="6" ry="5" fill="#e8875a"/><ellipse cx="31" cy="26" rx="5" ry="4.400" fill="#e07a4b"/><ellipse cx="9" cy="28" rx="5" ry="4.400" fill="#d96a3c"/></g>`,
    mustard: `<path d="M20 38V18M20 28l-7-6M20 25l7-6" stroke="#6f8f3c" stroke-width="1.800" stroke-linecap="round"/><g fill="#f4c62b">${[[20, 9], [12, 17], [28, 14], [15, 11], [25, 8]].map(([x, y]) => [0, 90, 180, 270].map(a => `<ellipse cx="${x}" cy="${y - 2.6}" rx="1.900" ry="2.600" transform="rotate(${a} ${x} ${y})"/>`).join('')).join('')}</g>`,
    sunflower: `<path d="M20 38V24" stroke="#6f8f3c" stroke-width="2.400"/>${[...Array(12)].map((_, i) => `<ellipse cx="20" cy="6" rx="2.900" ry="5" transform="rotate(${i * 30} 20 16)" fill="#f2b51f"/>`).join('')}<circle cx="20" cy="16" r="6.200" fill="#6b4423"/>`,
    castor: `<path d="M20 38V26" stroke="#6f8f3c" stroke-width="2"/><g fill="#b5543c">${[[20, 10], [13, 16], [27, 16], [16, 24], [24, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.600"/><path d="M${x - 6} ${y}h12M${x} ${y - 6}v12M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8" stroke="#b5543c" stroke-width="1"/>`).join('')}</g>`,
    guar: `<path d="M20 4v9" stroke="#6f8f3c" stroke-width="2" stroke-linecap="round"/><g fill="none" stroke-width="3.800" stroke-linecap="round" stroke="#6f9a3f"><path d="M20 12C15 18 13 27 13 36M20 12C19 20 19 28 20 36M20 12C25 18 27 27 27 36"/></g>`,
    jute: `<g stroke="#c9a86a" stroke-width="2" stroke-linecap="round" fill="none">${[...Array(7)].map((_, i) => `<path d="M${8 + i * 4} 6C${10 + i * 3} 16 ${10 + i * 3} 26 ${8 + i * 4} 36"/>`).join('')}</g><rect x="8" y="18.500" width="24" height="5" rx="2" fill="#8a6a35"/>`,
    potato: `<path d="M8 24C6 15 14 7 23 9 32 10 36 19 32 26 28 34 11 35 8 24Z" fill="#c9a066"/><g fill="#9a743f"><circle cx="16" cy="18" r="1.300"/><circle cx="25" cy="15" r="1.300"/><circle cx="21" cy="25" r="1.300"/><circle cx="29" cy="22" r="1.200"/></g>`,
    onion: `<path d="M20 4C19 10 7 14 7 24 7 32 13 35 20 35S33 32 33 24C33 14 21 10 20 4Z" fill="#a8436a"/><path d="M20 8C15 15 13 25 16 34M20 8C25 15 27 25 24 34" fill="none" stroke="#d889a6" stroke-width="1.200"/>`,
    banana: `<path d="M10 7C9 22 17 32 33 32 34 30 33 28 31 27 21 26 15 18 14 7Z" fill="#f0c530"/><path d="M14 7C17 16 23 23 32 25 34 23 33 21 31 20 24 18 19 13 18 6Z" fill="#e0ae1c"/><path d="M9.500 7.500h9" stroke="#7a5a2a" stroke-width="3" stroke-linecap="round"/>`,
    tapioca: `<g fill="#a9784b"><path d="M20 8c-9 4-13 14-12 26 6-6 11-14 12-26ZM20 8c9 4 13 14 12 26-6-6-11-14-12-26ZM17 10c-1 10 0 20 3 27 3-7 4-17 3-27Z"/></g><path d="M20 10V2" stroke="#6f8f3c" stroke-width="2.600" stroke-linecap="round"/>`,
    sesame: [[12, 12, 30], [22, 9, -20], [30, 17, 40], [15, 23, -30], [24, 22, 10], [11, 32, 20], [21, 33, -35], [31, 29, -10]].map(q => grain(...q, '#cdb48a')).join(''),
    chilli: `<path d="M27 10c3 8-2 20-18 24 7-7 9-14 9-21 1-6 7-7 9-3Z" fill="#d8352a"/><path d="M22 9c0-3 2-5 5-6" stroke="#5d8a3c" stroke-width="2.600" stroke-linecap="round" fill="none"/>`,
    turmeric: `<path d="M7 24c0-5 6-6 9-5 1-5 7-6 9-2 5-3 10 1 8 6-2 4-7 3-9 4-2 5-8 5-10 2-4 1-7-1-7-5Z" fill="#d98a1c"/><path d="M12 20l1 7M18 17l2 11M26 16l1 9" stroke="#a9620c" stroke-width="1.200" stroke-linecap="round"/>`,
    cane: `<g stroke-linecap="round" stroke-width="5" stroke="#8fae4e"><path d="M13 37V8M21 37V5M29 37V10"/></g><path d="M10.500 17h5M10.500 27h5M18.500 13h5M18.500 24h5M26.500 19h5M26.500 29h5" stroke="#5f7d2c" stroke-width="1.400"/>`,
  };
export const art = c => `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">${ART[c.replace(/[KR]$/, '')]}</svg>`;


// ---- soils, depths and water, to tap. Each is a 72 × 56 picture.
const box = (d, more = '') => `<svg viewBox="0 0 72 56" width="72" height="56" aria-hidden="true">${more}${d}</svg>`,
  sky = '<rect width="72" height="16" fill="#eef4f8"/>',
  ground = (c, y = 16) => `<path d="M0 ${y}q9-3 18 0t18 0 18 0 18 0V56H0Z" fill="${c}"/>`,
  sprout = (x, y) => `<path d="M${x} ${y}v-8M${x} ${y - 4}q-5 0-6-5 5 0 6 5ZM${x} ${y - 6}q5 0 6-5-5 0-6 5Z" fill="#5f8a41" stroke="#5f8a41" stroke-width="1.400" stroke-linecap="round"/>`,
  dots = (n, c, r, seed = 7) => [...Array(n)].map((_, i) => `<circle cx="${4 + ((i * 37 + seed * 11) % 65)}" cy="${23 + ((i * 23 + seed * 5) % 30)}" r="${r + ((i * 7) % 3) * 0.3}" fill="${c}"/>`).join('');
export const SOILS = {
  black: box(`${sky}${ground('#3f3a3a')}<path d="M10 17l5 11-4 10 6 14M30 17l-3 9 6 9-3 17M50 17l5 12-6 9 4 14M15 28l11 2M33 35l14-3M55 29l12 3" fill="none" stroke="#1e1a1a" stroke-width="2"/>`),
  red: box(`${sky}${ground('#b5533a')}${dots(16, '#8f3a26', 1.2)}${dots(8, '#d98a6a', 1, 3)}`),
  loam: box(`${sky}${ground('#a08258')}<path d="M0 30q18-4 36 0t36 0M0 42q18-4 36 0t36 0" fill="none" stroke="#8a6c44" stroke-width="2"/>${sprout(18, 17)}${sprout(52, 16)}`),
  sandy: box(`${sky}<path d="M0 22q18-10 36-2t36-4V56H0Z" fill="#e6c98f"/><path d="M6 32q14-6 28 0M34 42q14-6 28 0M4 48q10-4 20 0" fill="none" stroke="#caa865" stroke-width="1.800" stroke-linecap="round"/>${dots(10, '#caa865', 0.8)}`),
  gravel: box(`${sky}${ground('#b0694a')}<g fill="#d8b49a" stroke="#8d5238" stroke-width="1"><ellipse cx="12" cy="30" rx="6" ry="4"/><ellipse cx="30" cy="25" rx="5" ry="3.500"/><ellipse cx="48" cy="31" rx="7" ry="4.500"/><ellipse cx="64" cy="25" rx="4.500" ry="3"/><ellipse cx="22" cy="42" rx="7" ry="4.500"/><ellipse cx="42" cy="46" rx="5.500" ry="4"/><ellipse cx="60" cy="43" rx="6" ry="4"/></g>`),
  wet: box(`${sky}${ground('#6b625c', 24)}<path d="M0 18h72v8q-9 3-18 0t-18 0-18 0-18 0Z" fill="#6fa8d0"/><path d="M8 21h12M34 21h14M56 21h8" stroke="#fff" stroke-width="1.400" stroke-linecap="round"/>${sprout(27, 20)}${sprout(52, 20)}`),
};
const cut = (h, m) => box(`${sky}<rect y="16" width="72" height="40" fill="#cfd0d6"/><path d="M6 44l9-5 9 5-9 6ZM30 50l9-6 9 6ZM52 42l8-5 9 6-9 6Z" fill="#a9abb4"/><rect y="16" width="72" height="${h}" fill="#a87f55"/>${sprout(36, 17)}<path d="M36 17v${h * 0.7}M36 ${17 + h * 0.3}l-7 ${h * 0.25}M36 ${17 + h * 0.35}l7 ${h * 0.25}" stroke="#f3e6d2" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M62 18v${h - 3}M59 18h6M59 ${15 + h}h6" stroke="#fff" stroke-width="1.600"/>`, m);
export const DEPTHS = { shallow: cut(11), medium: cut(22), deep: cut(37) };
const cloud = '<path d="M20 26a9 9 0 0 1 2-18 12 12 0 0 1 23 1 8.500 8.500 0 0 1 3 17Z" fill="#c3d0dc"/>',
  drops = n => [...Array(n)].map((_, i) => `<path d="M${20 + i * 10} 33q-4 6 0 8.500 4-2.500 0-8.500Z" fill="#2f78a8"/>`).join(''),
  tank = f => `<path d="M8 18h56l-7 32H15Z" fill="#e9e3da" stroke="#a87f55" stroke-width="2"/><path d="M${(15.300 - (6 * f)).toFixed(1)} ${(49 - 28 * f).toFixed(1)}q10-3 ${(20.700 + 6 * f).toFixed(1)} 0t${(20.700 + 6 * f).toFixed(1)} 0L56.500 49h-41Z" fill="#6fa8d0"/>`;
export const WATERS = { rain: box(cloud + drops(4)), some: box(tank(0.28)), most: box(tank(0.62)), all: box(tank(0.98)) };
