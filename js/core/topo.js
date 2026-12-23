// A small TopoJSON reader: every border is stored once as an "arc" and shared by the shapes on either side of it.
// feature() rebuilds a shape, mesh() returns border lines once each (filtered by who is on either side),
// neighbours() lists which shapes share which arcs.
export function decodeArcs(t) {
  const [sx, sy] = t.transform?.scale || [1, 1],
    [tx, ty] = t.transform?.translate || [0, 0];
  return t.arcs.map(a => {
    let x = 0,
      y = 0;
    return a.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  });
}
export function createTopo(t) {
  const A = decodeArcs(t),
    arc = i => (i >= 0 ? A[i] : A[~i].slice().reverse());
  const ring = r => {
    const out = [];
    for (const i of r) {
      const p = arc(i);
      for (let j = out.length ? 1 : 0; j < p.length; j++) out.push(p[j]);
    }
    return out;
  };
  function geometry(g) {
    switch (g.type) {
      case 'Polygon':
        return { type: 'Polygon', coordinates: g.arcs.map(ring) };
      case 'MultiPolygon':
        return { type: 'MultiPolygon', coordinates: g.arcs.map(p => p.map(ring)) };
      case 'LineString':
        return { type: 'LineString', coordinates: ring(g.arcs) };
      case 'MultiLineString':
        return { type: 'MultiLineString', coordinates: g.arcs.map(ring) };
      default:
        return null;
    }
  }
  const feature = g => ({ type: 'Feature', properties: g.properties || {}, geometry: geometry(g) });
  const features = name => t.objects[name].geometries.map(feature);
  // which shapes use each arc (an arc on the coast has one, a shared border two)
  const users = name => {
    const m = new Map();
    const walk = (a, g) => {
      if (typeof a === 'number') {
        const k = a < 0 ? ~a : a;
        (m.get(k) || m.set(k, []).get(k)).push(g);
      } else a.forEach(x => walk(x, g));
    };
    for (const g of t.objects[name].geometries) if (g.arcs) walk(g.arcs, g);
    return m;
  };
  function mesh(name, filter = () => true) {
    const out = [];
    for (const [k, gs] of users(name)) if (filter(gs[0], gs[1] || gs[0])) out.push(A[k]);
    return out;
  }
  return { t, A, feature, features, mesh, users, objects: t.objects };
}
