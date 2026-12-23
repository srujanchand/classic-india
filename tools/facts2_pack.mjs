// Turns the raster results from build_facts2.py into small vector polygons and writes data/facts2.json.
import fs from 'fs'; import { contours } from 'd3-contour';
const R = JSON.parse(fs.readFileSync('build/facts2.raw.json'));
const polys = g => contours().size([g.w, g.h]).smooth(true).thresholds([.5])(Float64Array.from(g.v))[0].coordinates
  .map(pg => pg.map(r => r.map(([x, y]) => [+(g.x0 + x * g.s).toFixed(3), +(g.y1 - y * g.s).toFixed(3)]))).filter(pg => pg[0].length > 6);
const out = {
  about: 'Measured on the official outline; who lies across each border and who controls disputed ground from Natural Earth (1:50m and 1:10m), as drawn there.',
  official: { land: { Bangladesh: 4096.7, China: 3488, Pakistan: 3323, Nepal: 1751, Myanmar: 1643, Bhutan: 699, Afghanistan: 106 }, coastOld: 7516.6, coastNew: 11098.81 },
  neighbours: R.neighbours, coastKm: R.coastKm, stateCountries: R.stateCountries, islands: R.islands,
  claim: Object.fromEntries(Object.entries(R.claimGrid).map(([c, g]) => [c, { km2: g.km2, polys: polys(g) }])),
  eez: { km2: R.eezGrid.km2, polys: polys(R.eezGrid) } };
fs.writeFileSync('data/facts2.json', JSON.stringify(out));
console.log(fs.statSync('data/facts2.json').size, Object.entries(out.claim).map(([c, v]) => c + ' ' + v.polys.length), out.eez.polys.length);
