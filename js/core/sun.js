// Where the sun stands for a place and a moment (a standard low-precision solar formula, good to about a degree).
export function sunPos(ms, lat, lon) {
  const rad = Math.PI / 180,
    d = ms / 86400000 - 10957.5, // days from noon, 1 January 2000
    g = (357.529 + 0.98560028 * d) * rad,
    q = 280.459 + 0.98564736 * d,
    L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
    e = (23.439 - 0.00000036 * d) * rad,
    ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)),
    dec = Math.asin(Math.sin(e) * Math.sin(L)),
    gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24,
    H = (gmst * 15 + lon) * rad - ra,
    phi = lat * rad,
    alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)),
    az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { alt: alt / rad, az: (((az / rad) % 360) + 360) % 360 };
}
// Roughly where snow lies: lowest in late January, highest in late July, higher towards the equator (an estimate, not a survey).
export const snowLine = (lat, month) => 3750 - 1250 * Math.cos((2 * Math.PI * (month - 1.5)) / 12) + (32 - lat) * 120;
