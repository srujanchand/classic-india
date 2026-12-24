// More paper landmarks, trees and animals: Ladakh, Jammu & Kashmir, Uttar Pradesh, West Bengal and the Seven Sisters.
// Same rules as landmarks.js: the front faces +z, the ground is y = 0, and a landmark is about 2.5 units wide.
export function moreLandmarks(T, k) {
  const { box, cyl, ball, cone, corners, cut, gate, mv, hull, frond } = k,
    P2 = Math.PI * 2,
    stick = (a, b, r = 0.03, c = '#7a5a41', n = 5) => {
      const A = new T.Vector3(...a),
        B = new T.Vector3(...b),
        q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      return [new T.CylinderGeometry(r, r, A.distanceTo(B), n), c, new T.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1))];
    },
    each = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0)).flat(1),
    // a row of small dark windows or doors on a front wall
    row = (n, w, y, z, c = '#6b5140', sw = 0.09, sh = 0.13, x = 0) => each(n, (i, t) => [box(sw, sh, y, c, 0.03, x + (t - 0.5) * w, z)]),
    onion = (r, y, c, x = 0, z = 0, tip = '#e6b34a', sy = 1.12) => [ball(r, y, c, x, z, sy), cone(r * 0.32, r * 0.55, y + r * sy * 0.9, c, x, z, 8), cyl(0.018, 0.012, r * 0.55, y + r * sy * 0.9 + r * 0.5, tip, x, z, 5)],
    chhatri = (r, y, c, x, z, top = c) => [...each(4, i => [cyl(r * 0.13, r * 0.13, r * 1.1, y, c, x + Math.cos((i / 4) * P2 + 0.785) * r * 0.8, z + Math.sin((i / 4) * P2 + 0.785) * r * 0.8, 5)]), cyl(r * 1.12, r * 1.12, r * 0.16, y + r * 1.1, c, x, z, 8), ball(r * 0.86, y + r * 1.3, top, x, z, 0.95)],
    // a northern temple tower: storeys that curve inwards under a ribbed disc
    shikhara = (w, h, y, a, b, x = 0, z = 0) => [
      ...each(7, i => [box(w * (1 - Math.pow(i / 7, 1.7) * 0.72), h / 7 + 0.005, y + (i * h) / 7, i % 2 ? b : a, undefined, x, z)]),
      ball(w * 0.24, y + h + w * 0.08, b, x, z, 0.55), cone(w * 0.08, w * 0.3, y + h + w * 0.18, '#e6b34a', x, z, 6),
    ],
    // a Bengal roof: the eaves curve down at both ends
    chala = (w, h, sag, depth, y, c, z = 0) => {
      const n = 12,
        lo = each(n + 1, i => [[(i / n - 0.5) * w, -sag * Math.pow(Math.abs(i / n - 0.5) * 2, 2)]]),
        hi = each(n + 1, i => [[(0.5 - i / n) * w * 0.94, h - sag * 0.8 * Math.pow(Math.abs(0.5 - i / n) * 2, 2)]]);
      return cut([...lo, ...hi], depth, c, 0, y, z);
    };

  const gompa = (roof, band) => () => {
    const out = [box(2.5, 0.22, 0, '#a08c76', 1.9), box(2.3, 0.2, 0.22, '#b19c84', 1.6, 0, -0.08)];
    [[2.0, 0.42, 0.4, 1.1, 0, 0.1, 7], [1.6, 0.42, 0.86, 0.95, -0.1, -0.05, 5], [1.05, 0.46, 1.32, 0.8, 0.05, -0.12, 4]].forEach(([w, h, y, d, x, z, n]) => out.push(box(w, h, y, '#f6f1e6', d, x, z), box(w + 0.05, 0.1, y + h - 0.06, band, d + 0.05, x, z), ...row(n, w * 0.82, y + 0.12, z + d / 2, '#5b4636', 0.1, 0.15, x)));
    out.push(box(0.55, 0.3, 1.8, '#c9573f', 0.5, 0.05, -0.12), [new T.ConeGeometry(0.52, 0.26, 4).rotateY(Math.PI / 4), roof, mv(0.05, 2.22, -0.12)], cyl(0.03, 0.02, 0.22, 2.32, '#e6b34a', 0.05, -0.12, 5));
    out.push(box(0.5, 0.36, 0.4, '#fbf7ee', 0.5, 0.95, 0.35), [new T.ConeGeometry(0.4, 0.2, 4).rotateY(Math.PI / 4), roof, mv(0.95, 0.88, 0.35)], box(0.42, 0.3, 0.4, '#c9573f', 0.42, -0.98, 0.42));
    return out;
  };

  const ART = {
    gompa: gompa('#e6b34a', '#8e3b2f'),
    // Tawang: the same kind of monastery under yellow roofs
    tawang: gompa('#f0c03a', '#a8452f'),
    // a white peace stupa with a gold spire
    stupa: () => [
      cyl(1.3, 1.24, 0.16, 0, '#dfe6ea', 0, 0, 20), cyl(1.06, 1.02, 0.2, 0.16, '#ffffff', 0, 0, 20), cyl(0.84, 0.8, 0.2, 0.36, '#eef2f4', 0, 0, 20), ...each(8, i => [box(0.12, 0.13, 0.4, ['#3c86c4', '#e6b34a'][i % 2], 0.03, Math.sin((i / 8) * P2) * 0.81, Math.cos((i / 8) * P2) * 0.81)]),
      ball(0.62, 0.72, '#ffffff', 0, 0, 0.95), box(0.26, 0.28, 0.7, '#e6b34a', 0.05, 0, 0.6), box(0.34, 0.16, 1.26, '#f3e7c4'), ...each(6, i => [cyl(0.17 - i * 0.022, 0.15 - i * 0.022, 0.1, 1.42 + i * 0.11, '#e6b34a', 0, 0, 10)]), cone(0.05, 0.22, 2.08, '#e6b34a', 0, 0, 6),
    ],
    // Sarnath: a stone drum under a brick cylinder
    dhamek: () => [
      cyl(1.2, 1.15, 0.12, 0, '#b8c78c', 0, 0, 20), cyl(0.86, 0.84, 0.62, 0.12, '#cdb691', 0, 0, 18), cyl(0.885, 0.885, 0.12, 0.42, '#a88e68', 0, 0, 18), ...each(8, i => [box(0.22, 0.3, 0.18, '#a88e68', 0.05, Math.sin((i / 8) * P2) * 0.85, Math.cos((i / 8) * P2) * 0.85)]),
      cyl(0.68, 0.62, 0.86, 0.74, '#b77c57', 0, 0, 18), cyl(0.7, 0.7, 0.05, 1.05, '#a06745', 0, 0, 18), cyl(0.6, 0.36, 0.18, 1.6, '#a87351', 0, 0, 18),
    ],
    // Leh Palace: storeys that lean inwards above the old town
    lehpalace: () => {
      const out = [box(2.4, 0.36, 0, '#a58f78', 1.7), box(2.1, 0.24, 0.36, '#b19c84', 1.45)];
      for (let i = 0; i < 6; i++) {
        const w = 1.75 - i * 0.13,
          d = 1.15 - i * 0.08,
          y = 0.6 + i * 0.27;
        out.push(box(w, 0.27, y, i % 2 ? '#d2b994' : '#c9ae88', d), ...row(6 - (i >> 1), w * 0.8, y + 0.08, d / 2, '#6b4a35', 0.08, 0.12));
        if (i === 2 || i === 4) out.push(box(w * 0.5, 0.05, y + 0.02, '#8a5a3c', 0.12, 0, d / 2 + 0.04));
      }
      out.push(box(1.0, 0.09, 2.22, '#8e3b2f', 0.72), cyl(0.012, 0.012, 0.5, 2.3, '#7a5a41', 0.4, 0, 5), box(0.02, 0.34, 2.42, '#ffffff', 0.12, 0.4, 0.07));
      return out;
    },
    // a high pass: a cairn, a small stupa and strings of prayer flags
    pass: () => {
      const col = ['#3c86c4', '#ffffff', '#d8433f', '#3f9a5a', '#f3c43b'],
        out = [cyl(1.25, 1.05, 0.14, 0, '#a99884', 0, 0, 9), box(0.5, 0.2, 0.14, '#f6f1e6'), box(0.36, 0.16, 0.34, '#ffffff'), ball(0.2, 0.62, '#ffffff'), cone(0.07, 0.34, 0.76, '#e6b34a', 0, 0, 7)],
        tops = [[-1.05, 1.75, 0.2], [1.05, 1.75, 0.1], [0.1, 2.0, -0.75]];
      for (const [x, y, z] of tops) out.push(cyl(0.035, 0.025, y, 0, '#7a5a41', x, z, 6), ...[0, 1, 2].map(i => [new T.IcosahedronGeometry(0.16, 0), '#b3a28e', mv(x + (i - 1) * 0.18, 0.14, z + (i % 2) * 0.15)]));
      [[0, 2], [2, 1], [0, 1]].forEach(([a, b], s) => {
        const A = tops[a],
          B = tops[b];
        for (let i = 1; i < 12; i++) {
          const t = i / 12,
            y = A[1] + (B[1] - A[1]) * t - Math.sin(t * Math.PI) * (s === 2 ? 0.75 : 0.42) - 0.1;
          out.push([new T.BoxGeometry(0.13, 0.14, 0.012), col[(i + s) % 5], mv(A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t, 1, 1, 1, -Math.atan2(B[2] - A[2], B[0] - A[0]))]);
        }
      });
      return out;
    },
    // a telescope dome on a hilltop
    observatory: () => [
      cyl(1.3, 1.1, 0.2, 0, '#b19c84', 0, 0, 11), cyl(0.66, 0.66, 0.8, 0.2, '#f4f3ee', 0, 0, 18), cyl(0.74, 0.74, 0.08, 0.98, '#c4ccd3', 0, 0, 18), ball(0.68, 1.06, '#e4e9ed', 0, 0, 1),
      [new T.BoxGeometry(0.22, 0.9, 0.3), '#38424e', new T.Matrix4().makeRotationX(0.75).setPosition(0, 1.42, 0.42)], [new T.CylinderGeometry(0.09, 0.09, 0.5, 10).rotateX(0.75), '#f6f8fa', mv(0, 1.52, 0.52)], box(0.7, 0.42, 0.2, '#ece6d8', 0.6, 0.98, 0.2), box(0.76, 0.06, 0.62, '#8a97a3', 0.66, 0.98, 0.2), box(0.16, 0.36, 0.2, '#7b5b48', 0.03, 0, 0.66),
    ],
    // the Chenab Bridge: a steel arch between two hills with a train on top
    railbridge: () => {
      const out = [cone(0.95, 1.5, 0, '#7da673', 1.55, -0.05, 7), cone(0.9, 1.45, 0, '#8bb277', -1.55, -0.05, 7), box(0.8, 0.04, 0, '#4a9fce', 1.7), box(3.3, 0.07, 1.4, '#5f6b77', 0.34)],
        yOf = x => 0.12 + 1.08 * Math.sqrt(Math.max(0, 1 - (x / 1.16) ** 2));
      for (const z of [-0.13, 0.13]) {
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = -1.14 + (2.28 * i) / n,
            b = -1.14 + (2.28 * (i + 1)) / n;
          out.push(stick([a, yOf(a), z], [b, yOf(b), z], 0.04, '#8b97a3'), stick([a, yOf(a) - 0.13, z], [b, yOf(b) - 0.13, z], 0.022, '#8b97a3'));
          if (i % 2) out.push(stick([a, yOf(a), z], [a, 1.4, z], 0.02, '#97a3ae'));
        }
      }
      for (const x of [-1.42, 1.42]) out.push(box(0.09, 1.4, 0, '#c9cfd4', 0.3, x));
      for (let i = 0; i < 5; i++) out.push(box(0.4, 0.17, 1.49, i ? '#ffffff' : '#e8843c', 0.17, -0.85 + i * 0.43), box(0.4, 0.05, 1.55, '#e8843c', 0.176, -0.85 + i * 0.43));
      return out;
    },
    // Hazratbal: a white marble dome and one minaret beside the lake
    hazratbal: () => [
      box(2.3, 0.12, 0, '#cfe3b8', 1.8), box(1.7, 0.1, 0.12, '#e8e6e0', 1.15), box(1.4, 0.56, 0.22, '#ffffff', 0.9), box(1.48, 0.07, 0.78, '#dfe2e4', 0.98), ...row(5, 1.08, 0.26, 0.46, '#8fa3b1', 0.15, 0.32), cyl(0.4, 0.4, 0.18, 0.85, '#ffffff', 0, 0, 14), ...onion(0.44, 1.26, '#fbfcfc'),
      cyl(0.13, 0.11, 1.75, 0.12, '#ffffff', -0.98, 0.1, 10), cyl(0.18, 0.18, 0.06, 1.35, '#dfe2e4', -0.98, 0.1, 10), cyl(0.17, 0.17, 0.05, 1.82, '#dfe2e4', -0.98, 0.1, 10), ...onion(0.12, 1.95, '#ffffff', -0.98, 0.1),
    ],
    // Gulmarg: a cable car up the slope
    gondola: () => {
      const out = [cone(1.05, 1.25, 0, '#e9eff1', 0.75, -0.4, 7), box(0.62, 0.34, 0, '#b9824f', 0.5, -1.0, 0.35), cut([[-0.42, 0], [0, 0.34], [0.42, 0]], 0.62, '#8e3b2f', -1.0, 0.34, 0.35)],
        A = [-1.0, 0.95, 0.35],
        B = [0.75, 1.75, -0.4];
      out.push(cyl(0.04, 0.03, 0.95, 0, '#8a97a3', A[0], A[2], 6), cyl(0.05, 0.03, 0.55, 1.2, '#8a97a3', B[0], B[2], 6), box(0.4, 0.05, 0.93, '#5f6b77', 0.05, A[0], A[2]), box(0.4, 0.05, 1.73, '#5f6b77', 0.05, B[0], B[2]), stick(A, B, 0.013, '#38424e'));
      [0.28, 0.55, 0.8].forEach((t, i) => out.push(box(0.2, 0.2, A[1] + (B[1] - A[1]) * t - 0.36, ['#d8433f', '#3c86c4', '#f3c43b'][i], 0.16, A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t), stick([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 0.16, A[2] + (B[2] - A[2]) * t], [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], 0.012, '#38424e')));
      return out;
    },
    // Martand: the pillars of a ruined sun temple
    ruins: () => {
      const a = '#c9ba9c',
        b = '#b3a384',
        out = [box(2.5, 0.12, 0, '#a9b98a', 1.9), box(2.2, 0.1, 0.12, b, 1.6), box(1.05, 0.14, 0.22, a, 0.9, 0, -0.15), cut(gate(0.8, 1.15, 0.36, 0.5), 0.16, a, 0, 0.36, 0.2), box(0.16, 0.95, 0.36, b, 0.6, -0.34, -0.15), box(0.16, 0.7, 0.36, b, 0.6, 0.34, -0.15), box(0.84, 0.8, 0.36, a, 0.14, 0, -0.45)];
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if ((i * 7 + s) % 5) out.push(cyl(0.065, 0.055, 0.42 + ((i * 5 + s) % 3) * 0.1, 0.22, i % 2 ? a : b, -0.95 + i * 0.38, s * 0.68, 7));
      out.push(box(0.75, 0.08, 0.66, b, 0.16, -0.75, -0.68));
      return out;
    },
    // the Taj Mahal, with its garden pool
    taj: () => {
      const w = '#fdfbf6',
        s = '#e7e1d6',
        out = [box(2.7, 0.08, 0, '#a9c882', 3.1, 0, 0.25), box(0.26, 0.04, 0.08, '#6bb4d6', 0.95, 0, 1.28), box(2.3, 0.14, 0.08, s, 2.1, 0, -0.2), cyl(0.8, 0.8, 0.76, 0.22, w, 0, -0.2, 8)];
      for (const [x, z, r] of [[0, 0.56, 0], [0, -0.96, 0], [0.76, -0.2, Math.PI / 2], [-0.76, -0.2, Math.PI / 2]]) out.push(cut(gate(0.62, 0.88, 0.36, 0.34), 0.1, w, x, 0.22, z, r), [new T.BoxGeometry(0.4, 0.56, 0.02), '#cfc7ba', mv(x ? x - Math.sign(x) * 0.03 : 0, 0.5, z - Math.sign(z + 0.2) * (x ? 0 : 0.03), 1, 1, 1, r)]);
      out.push(cyl(0.36, 0.36, 0.26, 0.98, s, 0, -0.2, 14), ...onion(0.46, 1.5, w, 0, -0.2));
      for (const [x, z] of [[-0.46, 0.22], [0.46, 0.22], [-0.46, -0.62], [0.46, -0.62]]) out.push(...chhatri(0.15, 0.98, w, x, z));
      for (const [x, z] of [[-1.05, 0.72], [1.05, 0.72], [-1.05, -1.12], [1.05, -1.12]]) out.push(cyl(0.085, 0.06, 1.3, 0.22, w, x, z, 9), ...[0.62, 1.06, 1.5].map(y => cyl(0.1, 0.1, 0.035, y, s, x, z, 9)), ball(0.075, 1.6, w, x, z, 1.1));
      for (const x of [-0.3, 0.3]) for (let i = 0; i < 3; i++) out.push(cone(0.07, 0.26, 0.08, '#4f8b46', x, 0.98 + i * 0.3, 6));
      return out;
    },
    // Varanasi: steps down to the river, with umbrellas and temple towers
    ghats: () => {
      const out = [box(3, 0.05, 0, '#5ba7c8', 0.5, 0, 1.2)];
      for (let i = 0; i < 6; i++) out.push(box(3, 0.13 * (i + 1), 0, i % 2 ? '#dcb98c' : '#cfa676', 0.26, 0, 0.9 - i * 0.25));
      [[-1.12, 0.62, '#e7c98f'], [-0.6, 0.5, '#d98a5e'], [0.02, 0.72, '#efe2c6'], [0.62, 0.52, '#c9694a'], [1.16, 0.66, '#e3b56e']].forEach(([x, h, c], i) => out.push(box(0.52, h, 0.78, c, 0.5, x, -0.72), box(0.56, 0.05, 0.78 + h, '#b9804f', 0.54, x, -0.72), ...row(3, 0.34, 0.78 + h * 0.45, -0.46, '#6b4a35', 0.07, 0.13, x)));
      out.push(...shikhara(0.42, 0.95, 1.2, '#c9694a', '#e08a55', -0.62, -0.85), ...shikhara(0.34, 0.7, 1.3, '#f0dcae', '#e2a64a', 0.62, -0.85));
      [[-1.1, 0.42], [-0.35, 0.68], [0.45, 0.42], [1.05, 0.68], [0.05, 0.18]].forEach(([x, z], i) => out.push(cyl(0.012, 0.012, 0.36, 0.3, '#7a5a41', x, z, 4), cone(0.2, 0.12, 0.62, ['#e8843c', '#f3c43b', '#ffffff', '#d8433f', '#e8843c'][i], x, z, 8)));
      return out;
    },
    // a large northern temple: three halls that climb to the main tower
    nagara: () => {
      const a = '#e8bd96',
        b = '#d99f74',
        out = [box(2.3, 0.14, 0, '#d8c7a8', 2.7), box(2.0, 0.16, 0.14, b, 2.35), box(1.0, 0.1, 0.02, '#e6d8bd', 0.4, 0, 1.42)];
      out.push(box(1.4, 0.44, 0.3, a, 1.9, 0, -0.05), box(1.5, 0.07, 0.74, b, 2.0, 0, -0.05), ...row(4, 1.05, 0.32, 0.91, '#8a5a3c', 0.12, 0.34));
      out.push(...shikhara(0.5, 0.42, 0.8, a, b, 0, 0.62), ...shikhara(0.62, 0.62, 0.8, a, b, 0, 0.12), ...shikhara(0.84, 1.3, 0.8, a, b, 0, -0.55));
      for (const s of [-1, 1]) out.push(...shikhara(0.36, 0.5, 0.8, a, b, s * 0.52, -0.05), ...shikhara(0.32, 0.46, 0.3, a, b, s * 0.92, 0.92));
      out.push(cyl(0.014, 0.014, 0.5, 2.2, '#7a5a41', 0.1, -0.55, 5), cut([[0, 0], [0.34, 0.1], [0, 0.2]], 0.012, '#e8843c', 0.11, 2.46, -0.55));
      return out;
    },
    // Lucknow's Rumi Darwaza
    rumi: () => {
      const c = '#efdcb4',
        d = '#d9bd86',
        out = [box(2.5, 0.12, 0, '#c9b48e', 1.1), cut(gate(1.7, 1.42, 0.92, 0.62), 0.42, c, 0, 0.12), cut(gate(1.36, 1.2, 0.76, 0.56), 0.1, d, 0, 0.12, 0.24)];
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI;
        out.push([new T.ConeGeometry(0.05, 0.2, 5).rotateZ(a - Math.PI / 2), '#c98f52', mv(Math.cos(a) * 0.6, 0.76 + Math.sin(a) * 0.52, 0.27)]);
      }
      out.push(box(1.8, 0.1, 1.54, d, 0.5), ...each(7, i => [cone(0.06, 0.2, 1.64, c, -0.78 + i * 0.26, 0.12, 6)]), cyl(0.3, 0.28, 0.3, 1.64, c, 0, -0.04, 8), cyl(0.36, 0.36, 0.05, 1.94, d, 0, -0.04, 8), ball(0.27, 2.0, c, 0, -0.04, 0.95), cone(0.04, 0.26, 2.22, '#e6b34a', 0, -0.04, 6));
      for (const s of [-1, 1]) out.push(cyl(0.2, 0.17, 1.5, 0.12, c, s * 0.98, 0, 9), cyl(0.23, 0.23, 0.06, 1.0, d, s * 0.98, 0, 9), ...chhatri(0.17, 1.62, c, s * 0.98, 0));
      return out;
    },
    // Fatehpur Sikri's Buland Darwaza
    buland: () => {
      const r = '#b9583f',
        w = '#ecdcc2',
        out = [box(2.5, 0.12, 0, '#c98f62', 1.9)];
      for (let i = 0; i < 4; i++) out.push(box(1.7 - i * 0.1, 0.11, 0.12 + i * 0.11, i % 2 ? '#cf7a56' : '#c26a49', 1.3 - i * 0.24, 0, 0.12 - i * 0.06));
      out.push(cut(gate(1.05, 1.5, 0.56, 0.68), 0.4, r, 0, 0.5, -0.28), box(0.52, 1.0, 0.5, '#7d3526', 0.06, 0, -0.4), box(1.15, 0.09, 2.0, w, 0.5, 0, -0.28));
      for (const s of [-1, 1]) out.push(box(0.42, 1.2, 0.5, '#c4634a', 0.42, s * 0.72, -0.36), box(0.05, 1.42, 0.52, w, 0.03, s * 0.48, -0.07), box(0.22, 0.42, 0.62, '#7d3526', 0.03, s * 0.72, -0.14), box(0.22, 0.34, 1.16, '#7d3526', 0.03, s * 0.72, -0.14), box(0.48, 0.06, 1.7, w, 0.48, s * 0.72, -0.36), ...chhatri(0.13, 1.76, r, s * 0.72, -0.36, w));
      for (const x of [-0.36, 0, 0.36]) out.push(...chhatri(x ? 0.13 : 0.16, 2.09, r, x, -0.28, w));
      return out;
    },
    // Howrah Bridge: two steel towers and no pillars in the river
    howrah: () => {
      const c = '#9aa7b3',
        d = '#7f8d9a',
        top = x => (x < 1 ? 0.92 + 0.68 * Math.pow(x, 1.6) : 1.6 - 0.95 * ((x - 1) / 0.8)),
        out = [box(2.5, 0.05, 0, '#5ba7c8', 1.5), box(3.7, 0.07, 0.56, d, 0.46), box(3.7, 0.02, 0.63, '#5f6b77', 0.3)];
      for (const s of [-1, 1]) out.push(box(0.34, 0.5, 0, '#d2c3a8', 0.7, s), box(0.5, 0.5, 0, '#b7a78b', 0.8, s * 1.75));
      for (const z of [-0.22, 0.22])
        for (const s of [-1, 1]) {
          out.push(stick([s, 0.5, z], [s, 1.6, z], 0.045, c));
          for (let i = 0; i < 9; i++) {
            const a = i * 0.2,
              b = a + 0.2;
            out.push(stick([s * a, top(a), z], [s * b, top(b), z], 0.032, c), stick([s * a, i % 2 ? top(a) : 0.6, z], [s * b, i % 2 ? 0.6 : top(b), z], 0.02, d));
          }
        }
      for (const x of [-1, -0.5, 0, 0.5, 1]) out.push(stick([x, top(Math.abs(x)), -0.22], [x, top(Math.abs(x)), 0.22], 0.022, c));
      [[-1.2, '#f3c43b'], [-0.6, '#d8433f'], [0.15, '#f3c43b'], [0.8, '#3c86c4']].forEach(([x, k], i) => out.push(box(i === 3 ? 0.3 : 0.16, 0.1, 0.65, k, 0.09, x, i % 2 ? 0.08 : -0.08)));
      return out;
    },
    // Kolkata's Victoria Memorial
    victoria: () => {
      const w = '#faf7f0',
        s = '#e3ded3',
        out = [box(2.7, 0.08, 0, '#a9c882', 2.0), box(2.2, 0.12, 0.08, s, 1.3), box(1.9, 0.5, 0.2, w, 0.95), box(1.98, 0.06, 0.7, s, 1.02), ...row(7, 1.5, 0.24, 0.48, '#a9b3ba', 0.13, 0.32), cut(gate(0.56, 0.72, 0.3, 0.34), 0.12, w, 0, 0.2, 0.52), box(0.8, 0.3, 0.76, w, 0.7), cyl(0.36, 0.36, 0.26, 1.06, s, 0, 0, 14), ...each(8, i => [cyl(0.03, 0.03, 0.26, 1.06, w, Math.sin((i / 8) * P2) * 0.39, Math.cos((i / 8) * P2) * 0.39, 5)]), ball(0.41, 1.34, w, 0, 0, 1.05), cyl(0.08, 0.08, 0.12, 1.74, s, 0, 0, 8), cone(0.05, 0.24, 1.86, '#4a4f57', 0, 0, 5)];
      for (const [x, z] of [[-0.88, 0.4], [0.88, 0.4], [-0.88, -0.4], [0.88, -0.4]]) out.push(cyl(0.17, 0.17, 0.66, 0.2, w, x, z, 8), ...chhatri(0.17, 0.86, w, x, z));
      return out;
    },
    // Bishnupur: a terracotta temple with curved Bengal eaves
    terracotta: () => {
      const a = '#bf6a45',
        b = '#a9553a',
        out = [box(2.0, 0.14, 0, '#c9a27c', 1.8), box(1.6, 0.14, 0.14, b, 1.4), box(1.2, 0.6, 0.28, a, 1.05), ...[-0.34, 0, 0.34].flatMap(x => [cut(gate(0.3, 0.5, 0.18, 0.26), 0.05, '#cf7f58', x, 0.28, 0.54), box(0.18, 0.34, 0.28, '#6d3424', 0.02, x, 0.53)]), chala(1.5, 0.42, 0.2, 1.3, 0.94, '#c97650'), chala(1.52, 0.09, 0.2, 1.36, 0.9, b)];
      out.push(box(0.5, 0.34, 1.26, a, 0.5), ...each(5, i => [cyl(0.32 - i * 0.055, 0.29 - i * 0.055, 0.1, 1.6 + i * 0.1, i % 2 ? '#cf7f58' : b, 0, 0, 8)]), cone(0.04, 0.24, 2.1, '#e6b34a', 0, 0, 6));
      return out;
    },
    // Dakshineswar: nine spires above the river
    navaratna: () => {
      const w = '#f9f2e2',
        r = '#c9694a',
        spire = (x, z, y, q) => [box(0.24 * q, 0.2 * q, y, w, undefined, x, z), cone(0.18 * q, 0.36 * q, y + 0.2 * q, '#f1dfb8', x, z, 8), cone(0.03 * q, 0.14 * q, y + 0.54 * q, '#e6b34a', x, z, 5)],
        out = [box(2.3, 0.12, 0, '#d9c8a6', 1.9), box(1.8, 0.16, 0.12, '#efe2c6', 1.5), box(1.3, 0.56, 0.28, w, 1.05), ...row(3, 0.8, 0.3, 0.54, '#8a5a3c', 0.18, 0.36), chala(1.5, 0.12, 0.1, 1.2, 0.86, r), box(0.92, 0.36, 0.98, w, 0.76), ...row(3, 0.56, 1.02, 0.39, '#8a5a3c', 0.11, 0.2), chala(1.08, 0.1, 0.07, 0.9, 1.36, r)];
      for (const [x, z] of [[-0.54, 0.42], [0.54, 0.42], [-0.54, -0.42], [0.54, -0.42]]) out.push(...spire(x, z, 0.94, 1), ...spire(x * 0.68, z * 0.68, 1.42, 0.86));
      out.push(...spire(0, 0, 1.42, 1.6));
      return out;
    },
    // Hazarduari: a long palace front with a flight of steps
    hazarduari: () => {
      const y = '#f3dfa6',
        w = '#fffaf0',
        out = [box(2.9, 0.08, 0, '#a9c882', 1.9), box(2.6, 0.14, 0.08, '#e3d3ac', 1.0, 0, -0.2)];
      for (let i = 0; i < 5; i++) out.push(box(1.1, 0.055 * (5 - i), 0.08, '#efe6cf', 0.12, 0, 0.36 + i * 0.12));
      out.push(box(2.4, 0.78, 0.22, y, 0.8, 0, -0.25), box(2.48, 0.07, 1.0, w, 0.88, 0, -0.25), ...row(8, 2.1, 0.32, 0.16, '#7d8f86', 0.12, 0.2), ...row(8, 2.1, 0.68, 0.16, '#7d8f86', 0.12, 0.2), ...each(7, i => [cyl(0.045, 0.04, 0.78, 0.24, w, -0.48 + i * 0.16, 0.36, 8)]), box(1.14, 0.08, 1.0, w, 0.34, 0, 0.28), cut([[-0.58, 0], [0, 0.26], [0.58, 0]], 0.3, w, 0, 1.08, 0.28), ...each(9, i => [box(0.05, 0.1, 1.07, w, 0.05, -1.16 + i * 0.29, -0.6)]));
      return out;
    },
    // the Darjeeling toy train on its loop
    toytrain: () => {
      const R = 1.02,
        car = (a, c, l, h, roof) => {
          const m = (x, y, z, g, col) => [g, col, new T.Matrix4().makeRotationY(-a + Math.PI / 2).setPosition(Math.cos(a) * R - Math.cos(a) * z * 0 + Math.sin(a) * x, y, Math.sin(a) * R - Math.cos(a) * x)];
          return [m(0, 0.32 + h / 2, 0, new T.BoxGeometry(l, h, 0.2), c), m(0, 0.33 + h, 0, new T.BoxGeometry(l + 0.03, 0.035, 0.24), roof), m(0, 0.32 + h * 0.62, 0, new T.BoxGeometry(l * 0.8, h * 0.3, 0.206), '#fff3d6'), ...[-0.3, 0.3].map(q => m(q * l, 0.26, 0, new T.CylinderGeometry(0.05, 0.05, 0.22, 8).rotateX(Math.PI / 2), '#38424e'))];
        },
        ring = r => [new T.TorusGeometry(r, 0.018, 4, 40).rotateX(Math.PI / 2), '#6b7580', mv(0, 0.23, 0)],
        out = [cyl(1.32, 1.26, 0.2, 0, '#7fb765', 0, 0, 22), ring(R - 0.07), ring(R + 0.07), cyl(0.62, 0.42, 0.3, 0.2, '#5f9f55', 0, 0, 12), cyl(0.05, 0.03, 0.6, 0.5, '#e8e2d5', 0, 0, 6), ...each(7, i => [ball(0.09, 0.55, ['#e8518d', '#f3c43b', '#ffffff'][i % 3], Math.cos(i * 0.9) * 0.3, Math.sin(i * 0.9) * 0.3, 0.8)])];
      out.push(...car(1.95, '#2f6fa8', 0.36, 0.2, '#244f7a'), ...car(1.45, '#2f6fa8', 0.44, 0.24, '#e8e2d5'), ...car(0.92, '#2f6fa8', 0.44, 0.24, '#e8e2d5'));
      const a = 2.12;
      out.push(cyl(0.035, 0.05, 0.16, 0.52, '#38424e', Math.cos(a) * R, Math.sin(a) * R, 7), ...[0, 1, 2].map(i => ball(0.08 + i * 0.035, 0.78 + i * 0.16, '#ffffff', Math.cos(a) * R + i * 0.1, Math.sin(a) * R - i * 0.05)));
      return out;
    },
    // Kamakhya: beehive domes
    kamakhya: () => {
      const hive = (r, h, y, x, z, c) => [...each(9, i => [cyl(r * Math.pow(1 - Math.pow(i / 9, 2.4), 0.62), r * Math.pow(1 - Math.pow((i + 1) / 9.2, 2.4), 0.62), h / 9, y + (i * h) / 9, i % 2 ? c : '#e6a873', x, z, 14)]), ball(r * 0.14, y + h + 0.05, '#e6b34a', x, z), cone(r * 0.09, 0.2, y + h + 0.1, '#e6b34a', x, z, 5)];
      return [box(2.4, 0.14, 0, '#c9b48e', 1.8), box(2.0, 0.14, 0.14, '#a98a6b', 1.4), box(1.7, 0.4, 0.28, '#d8b48a', 0.95, 0, -0.05), box(1.78, 0.06, 0.68, '#b9573f', 1.02, 0, -0.05), ...row(6, 1.4, 0.32, 0.43, '#7b5b48', 0.12, 0.24), ...hive(0.56, 1.15, 0.72, -0.35, -0.1, '#d98a55'), ...hive(0.3, 0.55, 0.72, 0.48, -0.1, '#d98a55'), ...hive(0.24, 0.45, 0.72, 0.18, 0.28, '#d98a55')];
    },
    // Rang Ghar: a royal pavilion under a roof like an upturned boat
    rangghar: () => {
      const a = '#cf7f58',
        b = '#b9623f',
        out = [box(2.3, 0.1, 0, '#a9c882', 1.6), box(1.8, 0.14, 0.1, b, 1.2), box(1.5, 0.46, 0.24, a, 0.9), box(1.58, 0.06, 0.7, '#efd9b4', 0.98), box(1.2, 0.4, 0.76, a, 0.68), box(1.28, 0.05, 1.16, '#efd9b4', 0.76)];
      for (const x of [-0.5, 0, 0.5]) out.push(cut(gate(0.4, 0.42, 0.26, 0.2), 0.05, '#e6a873', x, 0.24, 0.47), box(0.26, 0.3, 0.24, '#6d3424', 0.02, x, 0.46), box(0.2, 0.24, 0.82, '#6d3424', 0.02, x * 0.8, 0.345));
      const n = 10;
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * 2 - 1,
          r = 0.42 * (1 - 0.25 * t * t);
        out.push([new T.CylinderGeometry(r, r, 1.42 / n + 0.01, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), i % 2 ? '#c4704b' : a, mv(t * 0.71, 1.2 - 0.1 * t * t, 0, 1, 0.95)]);
      }
      for (const s of [-1, 1]) out.push(cone(0.07, 0.3, 1.45, '#e6b34a', s * 0.62, 0, 6));
      out.push(cone(0.09, 0.34, 1.56, '#e6b34a', 0, 0, 6));
      return out;
    },
    // a Naga house: steep thatch, painted front and crossed horns
    morung: () => {
      const out = [box(2.3, 0.1, 0, '#c9b083', 2.0), box(1.5, 0.12, 0.1, '#9c7a55', 1.7)];
      out.push(cut([[-0.98, 0.12], [0, 1.62], [0.98, 0.12], [0.84, 0.12], [0, 1.4], [-0.84, 0.12]], 1.85, '#c79a5a', 0, 0.12, -0.02), cut([[-0.8, 0], [0, 1.34], [0.8, 0]], 1.55, '#7a4a30', 0, 0.2, -0.05), box(0.32, 0.5, 0.2, '#2f211a', 0.04, 0, 0.74));
      for (const s of [-1, 1]) out.push(stick([s * 0.32, 1.32, 0.92], [-s * 0.42, 2.2, 0.98], 0.045, '#3f2c22'), stick([-s * 0.42, 2.2, 0.98], [-s * 0.56, 2.42, 1.02], 0.028, '#f3ead8'), ball(0.1, 0.62, '#f3ead8', s * 0.36, 0.74, 1), ball(0.05, 0.62, '#d8433f', s * 0.36, 0.83, 1), box(0.06, 0.66, 0.1, '#5d4333', 0.06, s * 0.9, 0.95));
      out.push(box(0.5, 0.07, 0.84, '#d8433f', 0.03, 0, 0.75), box(0.34, 0.07, 0.96, '#f3ead8', 0.03, 0, 0.75), box(0.2, 0.07, 1.08, '#d8433f', 0.03, 0, 0.75));
      return out;
    },
    // a living root bridge: two old trees and the roots between them
    rootbridge: () => {
      const out = [box(2.7, 0.1, 0, '#6fae62', 1.8), box(0.9, 0.05, 0.08, '#7fc9de', 1.82), ...[[-0.35, 0.5], [0.3, -0.4], [0.1, 0.75], [-0.25, -0.7]].map(([x, z], i) => [new T.IcosahedronGeometry(0.13, 0), '#9aa08f', mv(x, 0.14, z, 1.2, 0.7)])];
      const y = t => 0.62 - 0.16 * (1 - t * t);
      for (const s of [-1, 1]) {
        out.push(cyl(0.24, 0.13, 1.25, 0.08, '#7a5a41', s * 1.0, -0.1, 8), ...[[0, 1.55, 0.52], [0.32, 1.35, 0.36], [-0.3, 1.42, 0.38]].map(([x, h, r], i) => [new T.IcosahedronGeometry(r, 0), ['#3f8f4c', '#54a257', '#348243'][i], mv(s * 1.0 + x, h, -0.1 + (i - 1) * 0.2, 1, 0.82)]));
        for (let i = 0; i < 3; i++) out.push(stick([s * 1.0, 0.5 + i * 0.08, 0], [s * (1.2 - i * 0.16), 0.06, 0.35 + i * 0.12], 0.05, '#8a6a4a'));
      }
      for (const [z, up, r] of [[-0.02, 0, 0.055], [0.12, 0.02, 0.055], [0.26, 0, 0.055], [-0.12, 0.27, 0.032], [0.36, 0.27, 0.032]])
        for (let i = 0; i < 10; i++) {
          const a = -1 + i * 0.2,
            b = a + 0.2;
          out.push(stick([a, y(a) + up, z], [b, y(b) + up, z], r, i % 2 ? '#8a6a4a' : '#7a5a41'));
          if (up && i % 2) out.push(stick([a, y(a), z], [b, y(b) + up, z], 0.018, '#8a6a4a'));
        }
      return out;
    },
    // Ujjayanta Palace: three white domes behind a pool
    whitepalace: () => {
      const w = '#fdfcf8',
        s = '#dfe2e4',
        out = [box(2.8, 0.08, 0, '#9fca80', 2.0), box(1.1, 0.03, 0.08, '#6bb4d6', 0.5, 0, 0.72), box(2.4, 0.1, 0.08, s, 0.95, 0, -0.2), box(2.2, 0.5, 0.18, w, 0.7, 0, -0.25), box(2.28, 0.06, 0.68, s, 0.78, 0, -0.25), ...row(9, 1.95, 0.24, 0.11, '#93a7b3', 0.12, 0.28), box(0.72, 0.4, 0.74, w, 0.66, 0, -0.22), box(0.8, 0.06, 1.14, s, 0.74, 0, -0.22), cut(gate(0.4, 0.62, 0.22, 0.32), 0.1, w, 0, 0.18, 0.16), cyl(0.27, 0.27, 0.16, 1.2, s, 0, -0.22, 12), ...onion(0.33, 1.52, w, 0, -0.22)];
      for (const x of [-0.8, 0.8]) out.push(cyl(0.22, 0.22, 0.16, 0.74, s, x, -0.25, 12), ...onion(0.26, 1.0, w, x, -0.25));
      return out;
    },
    // a golden pagoda with four smaller spires
    pagoda: () => {
      const g = '#eab73c',
        d = '#d39a28',
        spire = (x, z, q) => [cyl(0.34 * q, 0.26 * q, 0.2 * q, 0.62, g, x, z, 12), cyl(0.26 * q, 0.12 * q, 0.42 * q, 0.62 + 0.2 * q, d, x, z, 12), cyl(0.12 * q, 0.02, 0.8 * q, 0.62 + 0.62 * q, g, x, z, 8)],
        out = [box(2.4, 0.12, 0, '#a9c882', 2.2), box(2.0, 0.14, 0.12, '#ffffff', 1.8), box(1.6, 0.32, 0.26, '#fbf5e6', 1.4), ...row(5, 1.2, 0.27, 0.71, '#c9694a', 0.14, 0.24), box(1.72, 0.06, 0.57, d, 1.52)];
      out.push(...spire(0, 0, 1.25));
      for (const [x, z] of [[-0.6, 0.48], [0.6, 0.48], [-0.6, -0.48], [0.6, -0.48]]) out.push(...spire(x, z, 0.52));
      return out;
    },
  };
  const HIGH = { gompa: 2.6, tawang: 2.6, stupa: 2.4, dhamek: 1.9, lehpalace: 2.7, pass: 2.2, observatory: 2, railbridge: 1.8, hazratbal: 2.3, gondola: 2, ruins: 1.7, taj: 2.4, ghats: 2.7, nagara: 2.8, rumi: 2.6, buland: 2.6, howrah: 1.8, victoria: 2.2, terracotta: 2.5, navaratna: 2.6, hazarduari: 1.5, toytrain: 1.5, kamakhya: 2.3, rangghar: 2, morung: 2.5, rootbridge: 2.1, whitepalace: 2.2, pagoda: 2.5 };

  const TREE = {
    // tall and thin, planted along streams
    poplar: () => [[new T.CylinderGeometry(0.035, 0.05, 0.34, 5), '#8a7258', mv(0, 0.17, 0)], [new T.IcosahedronGeometry(0.2, 0), '#ffffff', mv(0, 0.78, 0, 1, 2.9, 1)], [new T.IcosahedronGeometry(0.13, 0), '#ffffff', mv(0.06, 0.5, 0.04, 1, 2, 1)]],
    bamboo: () => each(5, i => {
      const a = i * 1.3,
        x = Math.cos(a) * 0.1,
        z = Math.sin(a) * 0.1,
        h = 0.95 + (i % 3) * 0.16;
      return [stick([x, 0, z], [x * 2.6, h, z * 2.6], 0.022, '#a3b25c'), [new T.ConeGeometry(0.13, 0.5, 5).rotateZ(-Math.cos(a) * 0.5).rotateX(Math.sin(a) * 0.5), '#ffffff', mv(x * 2.7, h, z * 2.7)], [new T.IcosahedronGeometry(0.12, 0), '#ffffff', mv(x * 2.1, h * 0.72, z * 2.1, 1, 1.3)]];
    }),
    // stands on stilts at the edge of the tide
    mangrove: () => [...[0, 1, 2, 3].map(i => stick([Math.cos(i * 1.57) * 0.2, 0, Math.sin(i * 1.57) * 0.2], [0, 0.3, 0], 0.025, '#7a5a41')), [new T.IcosahedronGeometry(0.33, 0), '#ffffff', mv(0, 0.5, 0, 1.15, 0.7)], [new T.IcosahedronGeometry(0.2, 0), '#ffffff', mv(0.2, 0.42, 0.1, 1, 0.8)]],
  };

  const legs = (xs, zs, h, r, c) => xs.flatMap(x => zs.map(z => cyl(r * 0.85, r, h, 0, c, x, z, 6))),
    PROP = {
      shikara: () => [hull(1.7, 0.36, 0.1, '#8a5a3c', 0.2), box(0.62, 0.05, 0.12, '#c93a3f', 0.24, 0.02), ...corners(0.14, (x, z) => [cyl(0.014, 0.014, 0.42, 0.1, '#7a5a41', x * 2.1, z, 4)]), box(0.72, 0.045, 0.52, '#f3b93a', 0.36, 0), box(0.74, 0.05, 0.47, '#d8433f', 0.37, 0), cyl(0.04, 0.05, 0.16, 0.12, '#3c86c4', -0.6, 0, 6), ball(0.045, 0.33, '#8a5d43', -0.6, 0)],
      rowboat: () => [hull(1.4, 0.36, 0.13, '#3c86c4', 0.14), box(0.1, 0.03, 0.13, '#e7c98f', 0.3, -0.25), box(0.1, 0.03, 0.13, '#e7c98f', 0.3, 0.2), ...[[-0.25, '#e8843c'], [0.2, '#ffffff'], [0.02, '#d8433f']].flatMap(([x, c]) => [cyl(0.045, 0.035, 0.14, 0.15, c, x, 0, 6), ball(0.042, 0.34, '#7a5138', x, 0)])],
      camel: () => [[new T.IcosahedronGeometry(0.28, 1), '#b98a5a', mv(0, 0.56, 0, 1.45, 0.85, 0.85)], ball(0.15, 0.82, '#a87848', -0.17, 0, 1.15), ball(0.15, 0.82, '#a87848', 0.18, 0, 1.15), ...legs([-0.27, 0.27], [-0.11, 0.11], 0.46, 0.045, '#a87848'), stick([0.34, 0.6, 0], [0.58, 0.9, 0], 0.065, '#b98a5a', 7), [new T.IcosahedronGeometry(0.1, 1), '#b98a5a', mv(0.66, 0.95, 0, 1.5, 0.9, 0.9)], box(0.18, 0.04, 0.78, '#d8433f', 0.34, 0)],
      yak: () => [[new T.IcosahedronGeometry(0.3, 1), '#3d332c', mv(0, 0.42, 0, 1.4, 0.95, 0.95)], box(0.7, 0.24, 0.12, '#2f2722', 0.44), ...legs([-0.24, 0.24], [-0.12, 0.12], 0.2, 0.05, '#2b231e'), ball(0.15, 0.42, '#4a3e35', 0.46, 0), ball(0.07, 0.36, '#d9d0c4', 0.58, 0), stick([0.44, 0.52, 0.08], [0.5, 0.68, 0.22], 0.022, '#e8dfcf'), stick([0.44, 0.52, -0.08], [0.5, 0.68, -0.22], 0.022, '#e8dfcf')],
      rhino: () => [[new T.IcosahedronGeometry(0.34, 1), '#8a8d93', mv(0, 0.42, 0, 1.4, 0.88, 0.86)], ball(0.31, 0.45, '#7b7e85', 0.2, 0, 0.9), ball(0.31, 0.44, '#7b7e85', -0.24, 0, 0.9), ...legs([-0.28, 0.26], [-0.15, 0.15], 0.26, 0.085, '#74777d'), [new T.IcosahedronGeometry(0.18, 1), '#8a8d93', mv(0.58, 0.42, 0, 1.35, 0.85, 0.85)], [new T.ConeGeometry(0.055, 0.24, 6).rotateZ(-0.35), '#efe9dc', mv(0.78, 0.6, 0)], ...[-0.09, 0.09].map(z => [new T.ConeGeometry(0.045, 0.12, 5), '#7b7e85', mv(0.46, 0.62, z)])],
      tiger: () => [[new T.IcosahedronGeometry(0.24, 1), '#e58b36', mv(0, 0.38, 0, 1.75, 0.85, 0.8)], ...[-0.24, -0.1, 0.04, 0.18].map(x => [new T.TorusGeometry(0.19, 0.016, 4, 12).rotateY(Math.PI / 2), '#33241c', mv(x, 0.38, 0, 1, 1.03, 1)]), ...legs([-0.28, 0.27], [-0.1, 0.1], 0.26, 0.05, '#d97c2a'), ball(0.15, 0.5, '#e58b36', 0.46, 0), ball(0.08, 0.45, '#fff6e8', 0.56, 0), ...[-0.08, 0.08].map(z => cone(0.04, 0.09, 0.6, '#33241c', 0.44, z, 4)), stick([-0.4, 0.42, 0], [-0.72, 0.62, 0], 0.03, '#e58b36')],
      // a Durga Puja pavilion of cloth and bamboo
      pandal: () => [box(1.5, 0.1, 0, '#d9c8a6', 1.2), box(1.2, 0.62, 0.1, '#d8433f', 0.8), ...each(5, i => [box(0.1, 0.62, 0.1, '#f6d25a', 0.82, -0.5 + i * 0.25)]), cut(gate(0.62, 0.76, 0.4, 0.34), 0.08, '#fff3d6', 0, 0.1, 0.44), box(0.4, 0.5, 0.1, '#7a1f2b', 0.04, 0, 0.41), [new T.ConeGeometry(0.95, 0.5, 4).rotateY(Math.PI / 4), '#f3b93a', mv(0, 0.97, 0, 1, 1, 0.75)], cone(0.16, 0.36, 1.12, '#d8433f', 0, 0, 8), ...[-0.62, 0.62].flatMap(x => [cone(0.17, 0.42, 0.72, '#e8518d', x, 0.3, 6), cyl(0.02, 0.02, 0.72, 0, '#a98058', x, 0.3, 5)])],
      // floating islands of plants on Loktak
      phumdi: () => [[new T.TorusGeometry(0.42, 0.075, 5, 18).rotateX(Math.PI / 2), '#7fb05a', mv(0, 0.03, 0, 1, 0.7)], [new T.TorusGeometry(0.26, 0.06, 5, 14).rotateX(Math.PI / 2), '#94c06a', mv(0.7, 0.03, 0.3, 1, 0.7)], box(0.16, 0.14, 0.05, '#c79a5a', 0.14, 0.42, 0), cone(0.15, 0.12, 0.19, '#a97b45', 0.42, 0, 4)],
    };
  return { ART, HIGH, TREE, PROP };
}
