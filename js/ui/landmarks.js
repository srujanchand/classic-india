// Small paper landmarks, trees and boats for the state models, each drawn in code from simple solids.
// join() merges [shape, colour, matrix] lists into one mesh; mv() is a position with an optional size and turn.
import { moreLandmarks } from './landmarks2.js';
export function landmarks(T, join, mv) {
  const box = (w, h, y, c, d = w, x = 0, z = 0) => [new T.BoxGeometry(w, h, d), c, mv(x, y + h / 2, z)],
    cyl = (r0, r1, h, y, c, x = 0, z = 0, n = 10) => [new T.CylinderGeometry(r1, r0, h, n), c, mv(x, y + h / 2, z)],
    ball = (r, y, c, x = 0, z = 0, sy = 1) => [new T.SphereGeometry(r, 10, 7), c, mv(x, y, z, 1, sy)],
    cone = (r, h, y, c, x = 0, z = 0, n = 10) => [new T.ConeGeometry(r, h, n), c, mv(x, y + h / 2, z)],
    corners = (d, f) => [[-d, -d], [d, -d], [d, d], [-d, d]].flatMap(([x, z]) => f(x, z)),
    // a flat shape cut from thick paper, standing up
    cut = (pts, depth, c, x = 0, y = 0, z = 0, ry = 0) => {
      const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))),
        g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
      g.translate(0, 0, -depth / 2);
      return [g, c, mv(x, y, z, 1, 1, 1, ry)];
    },
    arch = (w, h, x0, y0) => Array.from({ length: 9 }, (_, i) => [x0 + (w / 2) * Math.cos((i / 8) * Math.PI), y0 + h * Math.sin((i / 8) * Math.PI)]),
    gate = (w, h, dw, dh) => [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0], [dw / 2, 0], ...arch(dw, dw * 0.62, 0, dh), [-dw / 2, 0]];

  const ART = {
    // a hill shrine with a stepped tower
    shrine: () => [
      box(1.5, 0.14, 0, '#d8c7a8'), box(1.25, 0.12, 0.14, '#e6d8bd'), box(0.86, 0.46, 0.26, '#f3e7cf'), box(0.94, 0.07, 0.72, '#cf6a4c'), box(0.72, 0.24, 0.79, '#f3e7cf'), box(0.6, 0.24, 1.03, '#eadbbd'),
      box(0.47, 0.24, 1.27, '#f3e7cf'), box(0.33, 0.22, 1.51, '#eadbbd'), box(0.4, 0.07, 1.73, '#cf6a4c'), ball(0.11, 1.88, '#e6b34a'), cyl(0.018, 0.018, 0.75, 1.725, '#8a6a4a', 0.1, 0, 5), box(0.3, 0.36, 0.26, '#7b5b48', 0.9),
    ],
    // a southern temple gateway: seven narrowing storeys under a row of gold finials
    gopuram: () => {
      const out = [box(2.1, 0.16, 0, '#d9c8a6', 1.5), box(1.5, 0.5, 0.16, '#efe2c6', 0.95), box(0.36, 0.42, 0.16, '#7b5b48', 0.98)];
      for (let i = 0; i < 6; i++) {
        const w = 1.42 - i * 0.15,
          y = 0.66 + i * 0.27;
        out.push(box(w, 0.2, y, i % 2 ? '#f0dcae' : '#ecc98c', 0.86 - i * 0.09), box(w + 0.09, 0.07, y + 0.2, i % 2 ? '#d98a4e' : '#c9694a', 0.93 - i * 0.09));
      }
      out.push([new T.CylinderGeometry(0.2, 0.2, 0.62, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), '#e2a64a', mv(0, 2.28, 0)]);
      for (const x of [-0.22, 0, 0.22]) out.push(cone(0.04, 0.2, 2.44, '#e6b34a', x, 0, 6));
      return out;
    },
    // Ramappa: a star-shaped platform, a pillared hall and a pale stepped tower
    kakatiya: () => [
      [new T.CylinderGeometry(1.25, 1.3, 0.16, 8), '#b9714f', mv(0, 0.08, 0, 1, 1, 1, 0.39)], [new T.CylinderGeometry(1.08, 1.12, 0.14, 8), '#c67f5a', mv(0, 0.23, 0)],
      ...corners(0.62, (x, z) => [cyl(0.07, 0.07, 0.5, 0.3, '#5d5a57', x, z, 6)]), box(1.5, 0.12, 0.8, '#b9714f'), box(0.8, 0.5, 0.3, '#cf8d66'),
      box(0.86, 0.2, 0.92, '#e8c7a3'), box(0.72, 0.2, 1.12, '#f0d5b4'), box(0.58, 0.2, 1.32, '#e8c7a3'), box(0.44, 0.2, 1.52, '#f0d5b4'), box(0.28, 0.16, 1.72, '#e8c7a3'), ball(0.13, 1.96, '#c67f5a'),
    ],
    // Charminar: four arches, four minarets
    charminar: () => {
      const wall = '#f2e3c2',
        trim = '#dcc596',
        out = [box(1.9, 0.12, 0, '#cbb891')];
      for (const ry of [0, Math.PI / 2])
        for (const s of [-1, 1]) out.push(cut(gate(1.24, 1.06, 0.72, 0.46), 0.14, wall, ry ? s * 0.55 : 0, 0.12, ry ? 0 : s * 0.55, ry));
      out.push(box(1.36, 0.09, 1.18, trim), box(1.12, 0.26, 1.27, wall), box(1.26, 0.07, 1.53, trim), box(0.5, 0.2, 1.6, wall), ball(0.2, 1.8, trim, 0, 0, 0.8));
      out.push(...corners(0.62, (x, z) => [cyl(0.15, 0.13, 1.6, 0.12, wall, x, z, 9), cyl(0.2, 0.2, 0.07, 1.27, trim, x, z, 9), cyl(0.18, 0.18, 0.07, 1.72, trim, x, z, 9), cyl(0.11, 0.1, 0.5, 1.79, wall, x, z, 9), cyl(0.15, 0.15, 0.06, 2.29, trim, x, z, 9), ball(0.125, 2.42, '#f7ecd2', x, z, 1.1), cone(0.025, 0.2, 2.52, '#e6b34a', x, z, 5)]));
      return out;
    },
    // a hill or sea fort: round bastions joined by a notched wall
    fort: () => {
      const c = '#c9a77b',
        d = '#b48f63',
        out = [cyl(1.35, 1.2, 0.18, 0, d, 0, 0, 8)];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.2832,
          b = ((i + 0.5) / 6) * 6.2832,
          x = Math.cos(a) * 0.95,
          z = Math.sin(a) * 0.95;
        out.push(cyl(0.27, 0.22, 0.72, 0.16, c, x, z, 9), cyl(0.27, 0.27, 0.09, 0.88, d, x, z, 9));
        for (let k = -1; k < 2; k++) out.push([new T.BoxGeometry(0.14, 0.12, 0.16), d, new T.Matrix4().makeRotationY(-b + Math.PI / 2).setPosition(Math.cos(b) * 0.82 - Math.sin(b) * k * 0.23, 0.72, Math.sin(b) * 0.82 + Math.cos(b) * k * 0.23)]);
        out.push([new T.BoxGeometry(0.98, 0.5, 0.13), c, new T.Matrix4().makeRotationY(-b + Math.PI / 2).setPosition(Math.cos(b) * 0.82, 0.41, Math.sin(b) * 0.82)]);
      }
      out.push(cyl(0.44, 0.36, 0.95, 0.16, '#d8ba8f', 0, 0, 10), cyl(0.43, 0.43, 0.1, 1.11, d, 0, 0, 10), box(0.36, 0.3, 1.21, c));
      return out;
    },
    // a Kakatiya gateway: two posts, two long lintels, a row of buds
    arch: () => {
      const c = '#a9825f',
        d = '#8f6b4d',
        out = [box(2.4, 0.13, 0, '#c8ab86', 0.8)];
      for (const s of [-1, 1]) out.push(box(0.24, 1.35, 0.13, c, 0.26, s * 0.62), box(0.34, 0.14, 0.13, d, 0.36, s * 0.62), box(0.34, 0.12, 1.34, d, 0.34, s * 0.62), box(0.14, 0.86, 0.13, c, 0.2, s * 0.98));
      out.push(box(2.3, 0.15, 1.46, c, 0.28), box(1.5, 0.1, 1.61, d, 0.2), box(1.9, 0.14, 1.71, c, 0.26));
      for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) out.push(ball(0.1, 1.94, d, x, 0, 1.25));
      for (const s of [-1, 1]) out.push(cone(0.12, 0.34, 1.6, d, s * 1.08, 0, 6));
      return out;
    },
    // a long gravity dam
    dam: () => {
      const out = [cut([[-0.42, 0], [-0.1, 0.95], [0.1, 0.95], [0.16, 0]], 3.4, '#dfe3e6', 0, 0, 0, 0)];
      for (let i = -3; i < 4; i++) out.push(box(0.26, 0.16, 0.93, '#8a97a3', 0.1, 0, i * 0.44), [new T.BoxGeometry(0.05, 0.86, 0.26), '#bfe0f0', new T.Matrix4().makeRotationZ(-0.33).setPosition(-0.3, 0.45, i * 0.44)]);
      return out;
    },
    // Idukki: a curved wall between two hills
    archdam: () => {
      const g = new T.CylinderGeometry(1.25, 1.05, 1.15, 18, 1, true, -0.85, 1.7),
        h = new T.CylinderGeometry(1.13, 0.93, 1.15, 18, 1, true, -0.85, 1.7).toNonIndexed(),
        p = h.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        // the inner face looks the other way
        const a = [p.getX(i), p.getY(i), p.getZ(i)];
        p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
        p.setXYZ(i + 1, ...a);
      }
      return [[g, '#e6e8ea', mv(0, 0.57, -0.75)], [h, '#cfd6db', mv(0, 0.57, -0.75)], [new T.TorusGeometry(1.19, 0.07, 5, 18, 1.7).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.85), '#ffffff', mv(0, 1.16, -0.75)], cone(0.85, 1.55, 0, '#5b9a56', 1.15, -0.1, 7), cone(0.8, 1.4, 0, '#66a55e', -1.15, -0.1, 7)];
    },
    // a church with one tall square tower
    church: () => [
      box(1.5, 0.12, 0, '#d9d2c4', 2.3), box(0.86, 0.72, 0.12, '#f1ede4', 1.8), cut([[-0.52, 0], [0, 0.42], [0.52, 0]], 1.84, '#b9573f', 0, 0.84), box(1.3, 0.5, 0.12, '#e8e2d5', 0.5, 0, -0.35),
      box(0.56, 1.75, 0.12, '#f6f2ea', 0.56, 0, 1.0), box(0.64, 0.08, 1.3, '#d9d2c4', 0.64, 0, 1.0), ...corners(0.23, (x, z) => [cone(0.06, 0.34, 1.87, '#d9d2c4', x, z + 1.0, 5)]), cone(0.24, 0.62, 1.87, '#f1ede4', 0, 1.0, 6), box(0.22, 0.5, 0.12, '#7b5b48', 0.02, 0, 1.29),
    ],
    // Chinese fishing nets on the harbour wall
    nets: () => {
      const out = [box(2.3, 0.08, 0, '#a98058', 0.5)],
        stick = (a, b, r = 0.03, c = '#7a5a41') => {
          const A = new T.Vector3(...a),
            B = new T.Vector3(...b),
            q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
          return [new T.CylinderGeometry(r, r, A.distanceTo(B), 5), c, new T.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1))];
        };
      for (const x of [-0.7, 0.7]) {
        out.push(stick([x - 0.2, 0, 0.1], [x, 1.5, -0.1]), stick([x + 0.2, 0, 0.1], [x, 1.5, -0.1]), stick([x, 1.5, -0.1], [x, 1.15, -1.0]), stick([x, 1.5, -0.1], [x, 0.5, 0.75]));
        const c = [x, 1.12, -1.0],
          k = [[-0.52, 0.72, -1.5], [0.52, 0.72, -1.5], [0.52, 0.72, -0.5], [-0.52, 0.72, -0.5]].map(p => [p[0] + x, p[1], p[2]]);
        k.forEach(p => out.push(stick(c, p, 0.02)));
        const g = new T.BufferGeometry(),
          v = [],
          low = [x, 0.42, -1.0];
        k.forEach((p, i) => v.push(...p, ...k[(i + 1) % 4], ...low, ...k[(i + 1) % 4], ...p, ...low));
        g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
        out.push([g, '#e8eef0', null]);
      }
      return out;
    },
    lighthouse: () => [
      cyl(0.6, 0.5, 0.2, 0, '#c9b48e', 0, 0, 9), cyl(0.27, 0.25, 0.44, 0.2, '#ffffff'), cyl(0.25, 0.23, 0.42, 0.64, '#d8433f'), cyl(0.23, 0.21, 0.42, 1.06, '#ffffff'), cyl(0.21, 0.19, 0.42, 1.48, '#d8433f'),
      cyl(0.29, 0.29, 0.07, 1.9, '#ffffff'), cyl(0.14, 0.14, 0.24, 1.97, '#ffe9a8'), cone(0.21, 0.24, 2.21, '#d8433f'),
    ],
    // white water over a small cliff
    falls: () => [
      box(1.9, 1.15, 0, '#8d8a78', 0.7, 0, -0.35), box(0.6, 1.4, 0, '#7c8a68', 0.8, -0.85, -0.3), box(0.6, 1.32, 0, '#86936f', 0.8, 0.85, -0.3), box(1.05, 0.06, 1.15, '#7fc3e0', 0.72, 0, -0.33),
      ...[-0.36, -0.12, 0.12, 0.36].map((x, i) => box(0.2, 1.1 + (i % 2) * 0.06, 0.06, i % 2 ? '#ffffff' : '#dff1f8', 0.1, x, 0.05 + (i % 2) * 0.03)),
      [new T.CylinderGeometry(0.85, 0.95, 0.07, 14), '#7fc3e0', mv(0, 0.04, 0.45, 1, 1, 0.7)], ...[-0.3, 0, 0.3].map(x => ball(0.15, 0.1, '#ffffff', x, 0.22, 0.6)),
    ],
  };
  const HIGH = { shrine: 2.5, gopuram: 2.8, kakatiya: 2.3, charminar: 2.9, fort: 1.7, arch: 2.3, dam: 1.3, archdam: 1.6, church: 2.7, nets: 1.7, lighthouse: 2.6, falls: 1.6 };

  // ---------- trees: white parts take the colour of the season
  const frond = (n, len, drop, y, w = 0.13) => {
      // a crown of folded paper leaves
      const v = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + (i % 2) * 0.14,
          c = Math.cos(a),
          s = Math.sin(a),
          at = (r, up, side) => [c * r - s * side, y + up, s * r + c * side],
          p0 = at(0, 0, 0),
          p1 = at(len * 0.5, drop * 0.05 + 0.07, w),
          p2 = at(len * 0.5, drop * 0.05 + 0.07, -w),
          m = at(len * 0.52, drop * 0.05 + 0.13, 0),
          p3 = at(len, -drop, 0);
        for (const t of [[p0, m, p1], [p0, p2, m], [m, p3, p1], [m, p2, p3]]) v.push(...t[0], ...t[1], ...t[2]);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      return g;
    },
    trunk = (h, lean, r, c) => [0, 1, 2].map(i => [new T.CylinderGeometry(r * (0.86 - i * 0.12), r * (1 - i * 0.12), h / 3 + 0.02, 5).rotateZ(-lean * (0.5 + i * 0.5)), c, mv(lean * h * (0.08 + i * 0.22), (h / 3) * (i + 0.5), 0)]);
  const TREE = {
    pine: () => [
      [new T.CylinderGeometry(0.06, 0.07, 0.25, 5), '#7a5a41', mv(0, 0.12, 0)], [new T.ConeGeometry(0.36, 0.5, 7), '#ffffff', mv(0, 0.45, 0)], [new T.ConeGeometry(0.28, 0.44, 7), '#ffffff', mv(0, 0.72, 0)], [new T.ConeGeometry(0.19, 0.4, 7), '#ffffff', mv(0, 0.98, 0)],
    ],
    leaf: () => [
      [new T.CylinderGeometry(0.055, 0.07, 0.34, 5), '#7a5a41', mv(0, 0.17, 0)], [new T.IcosahedronGeometry(0.33, 0), '#ffffff', mv(0, 0.55, 0, 1, 0.92)], [new T.IcosahedronGeometry(0.21, 0), '#ffffff', mv(0.2, 0.42, 0.08)],
    ],
    palm: () => [...trunk(1.02, 0.2, 0.06, '#b9926a'), [frond(8, 0.56, 0.24, 1.02), '#ffffff', mv(0.13, 0, 0)], [new T.IcosahedronGeometry(0.075, 0), '#c98a3f', mv(0.13, 0.96, 0.05)]],
    // the palmyra of the Deccan: straight, with a round fan crown
    toddy: () => [...trunk(0.92, 0, 0.065, '#8a7258'), [frond(9, 0.36, -0.06, 0.94, 0.11), '#ffffff', mv(0, 0, 0)], [frond(8, 0.32, 0.2, 0.92, 0.1), '#ffffff', mv(0, 0, 0)], [new T.IcosahedronGeometry(0.15, 0), '#ffffff', mv(0, 0.98, 0)]],
  };

  // ---------- things that float, and things that stand
  const hull = (l, w, h, c, lift = 0.16) => {
    // a boat hull with both ends turned up
    const n = 8,
      v = [],
      at = i => {
        const t = (i / n) * 2 - 1,
          b = (w / 2) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6))) + 0.004,
          y = h + lift * Math.pow(Math.abs(t), 3);
        return [[(t * l) / 2, y, -b], [(t * l) / 2, y, b], [(t * l * 0.86) / 2, 0.02 + lift * 0.7 * Math.pow(Math.abs(t), 3), 0]];
      };
    for (let i = 0; i < n; i++) {
      const [a, b, k] = at(i),
        [A, B, K] = at(i + 1);
      for (const t of [[a, b, A], [b, B, A], [b, k, B], [k, K, B], [a, A, k], [k, A, K]]) v.push(...t[0], ...t[1], ...t[2]);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    return [g, c, null];
  };
  const PROP = {
    houseboat: () => {
      const roof = (r, l, c, x, y) => {
        const s = new T.Shape(Array.from({ length: 11 }, (_, i) => new T.Vector2(Math.cos((i / 10) * Math.PI) * r, Math.sin((i / 10) * Math.PI) * r * 0.95))),
          g = new T.ExtrudeGeometry(s, { depth: l, bevelEnabled: false });
        g.translate(0, 0, -l / 2);
        return [g, c, mv(x, y, 0, 1, 1, 1, Math.PI / 2)];
      };
      return [hull(1.9, 0.5, 0.17, '#5d4333', 0.2), box(1.06, 0.2, 0.16, '#e7c98f', 0.4, -0.06), roof(0.25, 0.78, '#d9a95c', -0.18, 0.35), roof(0.22, 0.36, '#c98f45', 0.38, 0.33), ...[-0.36, -0.12, 0.12].map(x => box(0.12, 0.11, 0.21, '#7b5b48', 0.42, x))];
    },
    snakeboat: () => {
      const out = [hull(3, 0.2, 0.1, '#3f2c22', 0.42)];
      for (let i = 0; i < 14; i++) out.push(box(0.055, 0.13, 0.11, '#ffffff', 0.05, -1.0 + i * 0.145, i % 2 ? 0.045 : -0.045), ball(0.036, 0.27, '#7a5138', -1.0 + i * 0.145, i % 2 ? 0.045 : -0.045));
      out.push(box(0.04, 0.4, 0.3, '#e6b34a', 0.04, -1.28), cone(0.13, 0.12, 0.68, '#f0483e', -1.28, 0, 8));
      return out;
    },
    sail: () => [hull(0.95, 0.3, 0.12, '#7a4f35', 0.12), cyl(0.014, 0.014, 0.95, 0.1, '#7a5a41', 0.02, 0, 5), cut([[0.03, 0], [0.44, 0.06], [0.03, 0.78]], 0.014, '#ffffff', 0.02, 0.22), cut([[-0.03, 0.04], [-0.32, 0.06], [-0.03, 0.6]], 0.014, '#f6d9c4', 0.02, 0.22)],
    elephant: () => {
      const c = '#8b8f96',
        d = '#777b83';
      return [
        [new T.IcosahedronGeometry(0.36, 1), c, mv(0, 0.52, 0, 1.18, 0.92, 0.86)], ...[[-0.24, -0.15], [-0.24, 0.15], [0.22, -0.15], [0.22, 0.15]].map(([x, z]) => cyl(0.085, 0.09, 0.36, 0, d, x, z, 7)), [new T.IcosahedronGeometry(0.22, 1), c, mv(0.45, 0.66, 0)],
        [new T.CylinderGeometry(0.2, 0.2, 0.03, 9).rotateX(Math.PI / 2), d, mv(0.38, 0.66, 0.2, 0.85, 1, 1, -0.5)], [new T.CylinderGeometry(0.2, 0.2, 0.03, 9).rotateX(Math.PI / 2), d, mv(0.38, 0.66, -0.2, 0.85, 1, 1, 0.5)],
        [new T.CylinderGeometry(0.075, 0.05, 0.3, 7).rotateZ(0.3), c, mv(0.65, 0.48, 0)], [new T.CylinderGeometry(0.05, 0.035, 0.24, 7).rotateZ(-0.2), c, mv(0.675, 0.24, 0)], ...[-0.08, 0.08].map(z => [new T.ConeGeometry(0.022, 0.2, 5).rotateZ(-2.1), '#fffaf0', mv(0.66, 0.5, z)]),
      ];
    },
    // balanced Deccan boulders
    rocks: () => [
      [new T.IcosahedronGeometry(0.36, 0), '#c9a98a', mv(0, 0.18, 0, 1.2, 0.72, 1)], [new T.IcosahedronGeometry(0.28, 0), '#b89474', mv(0.36, 0.14, 0.16, 1.1, 0.8, 1, 0.6)], [new T.IcosahedronGeometry(0.26, 0), '#d8bc9f', mv(0.05, 0.54, 0.02, 1.12, 0.8, 1, 1.1)], [new T.IcosahedronGeometry(0.13, 0), '#a98a6b', mv(-0.4, 0.07, 0.2)],
    ],
    // Bathukamma: rings of flowers stacked into a tower
    tower: () => {
      const out = [cyl(0.62, 0.6, 0.06, 0, '#c98f45', 0, 0, 16)];
      ['#ffcf1f', '#e8518d', '#ffb01f', '#ffffff', '#ffcf1f', '#d8433f'].forEach((c, i) => {
        const r = 0.5 - i * 0.075,
          n = Math.max(6, 14 - i * 2);
        out.push(cyl(r, r - 0.04, 0.17, 0.06 + i * 0.17, c, 0, 0, 14));
        for (let k = 0; k < n; k++) out.push([new T.IcosahedronGeometry(0.07, 0), c, mv(Math.cos((k / n) * 6.283) * r, 0.15 + i * 0.17, Math.sin((k / n) * 6.283) * r)]);
      });
      out.push([new T.IcosahedronGeometry(0.12, 0), '#ff9f1f', mv(0, 1.14, 0)]);
      return out;
    },
  };
  const more = moreLandmarks(T, { box, cyl, ball, cone, corners, cut, gate, mv, hull, frond });
  Object.assign(ART, more.ART);
  Object.assign(HIGH, more.HIGH);
  Object.assign(TREE, more.TREE);
  Object.assign(PROP, more.PROP);
  return { art: k => join(ART[k]()), high: k => HIGH[k] || 0.5, tree: k => join(TREE[k]()), prop: k => join(PROP[k]()) };
}
