// Countries for the True size tool: world-atlas 50m (Natural Earth, public domain), simplified, India left out
// (the app draws India from its official outline), names kept; output data/world.topo.json.
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('./');
const topo = require('topojson-client'), simp = require('topojson-simplify'), server = require('topojson-server');
const src = JSON.parse(fs.readFileSync('./node_modules/world-atlas/countries-50m.json'));
src.objects.countries.geometries = src.objects.countries.geometries.filter(g => g.id !== '356' && g.properties.name !== 'India');
delete src.objects.land;
let t = simp.presimplify(src);
const w = simp.quantile(t, +process.argv[2] || 0.3);
t = simp.simplify(t, w);
// back to plain shapes (dropping the simplifier's weights), then pack again with shared borders and integer coordinates
const fc = topo.feature(t, t.objects.countries);
for (const f of fc.features) {
  const strip = c => (typeof c[0] === 'number' ? [c[0], c[1]] : c.map(strip));
  if (f.geometry) f.geometry.coordinates = strip(f.geometry.coordinates);
  f.properties = { n: f.properties.name };
}
fc.features = fc.features.filter(f => f.geometry);
let o = server.topology({ countries: fc }, 1e5);
const out = JSON.stringify(o);
fs.writeFileSync(process.argv[3] || 'data/world.topo.json', out);
console.log('bytes', out.length, 'countries', fc.features.length);
