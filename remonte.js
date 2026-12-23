// Piezas de los remontes: sillas, cabinas, torres, estaciones y cables. Medidas en metros; el cable pasa por el origen de cada silla.
'use strict';
window.REMONTE = (() => {
const T = THREE, F = {}, PI = Math.PI, v3 = (a, b, c) => new T.Vector3(a, b, c);
const build = (p, n, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); if (!n) g.computeVertexNormals(); return g.toNonIndexed(); };
// tubo que sigue unos puntos, con las curvas suavizadas
F.tube = (pts, r, seg = 6, smooth = 3) => {
  let P = pts.map(q => v3(...q)); if (smooth && P.length > 2) P = new T.CatmullRomCurve3(P, false, 'centripetal').getPoints((P.length - 1) * smooth);
  const p = [], n = [], ix = []; let a = null; P.forEach((c, i) => { const d = (P[i + 1] || c).clone().sub(P[i - 1] || c).normalize(); if (!a) a = Math.abs(d.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0); const s = v3().crossVectors(d, a).normalize(); a = v3().crossVectors(s, d).normalize(); const R = typeof r == 'number' ? r : r[0] + (r[1] - r[0]) * i / (P.length - 1);
    for (let k = 0; k < seg; k++) { const q = k / seg * PI * 2, m = s.clone().multiplyScalar(Math.cos(q)).addScaledVector(a, Math.sin(q)); p.push(c.x + m.x * R, c.y + m.y * R, c.z + m.z * R); n.push(m.x, m.y, m.z); if (i) { const A = (i - 1) * seg + k, B = (i - 1) * seg + (k + 1) % seg; ix.push(A, B, A + seg, B, B + seg, A + seg); } } });
  return build(p, n, ix);
};
F.ring = (r, t, n = 28, y = 0) => F.tube(Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * PI * 2) * r, y, Math.sin(i / n * PI * 2) * r]), t, 6, 0);
// cuerpo de secciones superelípticas: [posición en el eje, medio ancho, medio alto o fondo, desvío]; e: cuanto más alto, más cuadrado
F.loft = (rings, { e = 4, seg = 24, axis = 'y', cap = 3, arc } = {}) => {
  const p = [], ix = [], sg = (c, k) => Math.sign(c) * Math.pow(Math.abs(c), 2 / k), at = (t, u, w) => axis == 'y' ? [u, t, w] : axis == 'z' ? [u, w, t] : [t, w, u];
  const a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : PI * 2, W = seg + 1; rings.forEach(([t, a, b, o = 0], i) => { for (let k = 0; k <= seg; k++) { const q = a0 + (a1 - a0) * k / seg; p.push(...at(t, sg(Math.cos(q), e) * a, sg(Math.sin(q), e) * b + o)); if (i && k < seg) { const A = (i - 1) * W + k, B = A + 1; axis != 'z' ? ix.push(A, A + W, B, B, A + W, B + W) : ix.push(A, B, A + W, B, B + W, A + W); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (!arc) { const n = g.attributes.normal; for (let i = 0; i < rings.length; i++) { const A = i * W, B = A + seg, m = v3(n.getX(A) + n.getX(B), n.getY(A) + n.getY(B), n.getZ(A) + n.getZ(B)).normalize(); n.setXYZ(A, m.x, m.y, m.z); n.setXYZ(B, m.x, m.y, m.z); } }
  const h = g.toNonIndexed(), P = [...h.attributes.position.array], N = [...h.attributes.normal.array];
  if (!arc) for (const [i, on] of [[0, cap & 1], [rings.length - 1, cap & 2]]) if (on) { const [t, , , o = 0] = rings[i], c = at(t, 0, o), up = (i ? 1 : -1), nn = at(up, 0, 0); for (let k = 0; k < seg; k++) { const A = (i * W + k) * 3, B = A + 3, f = (axis != 'z') == (i > 0) ? [B, A] : [A, B]; P.push(...c, p[f[0]], p[f[0] + 1], p[f[0] + 2], p[f[1]], p[f[1] + 1], p[f[1] + 2]); for (let z = 0; z < 3; z++) N.push(...nn); } }
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return r;
};
const memo = {}, once = (k, f) => memo[k] || (memo[k] = f()), pad = (w, h, d) => once(`p${w},${h},${d}`, () => F.loft([[-h / 2, w / 2 - .04, d / 2 - .04], [-h / 2 + .03, w / 2, d / 2], [h / 2 - .03, w / 2, d / 2], [h / 2, w / 2 - .04, d / 2 - .04]], { e: 7, seg: 16 }));
const O = [0, 0, 0], I = [1, 1, 1], G1 = '#a7aeb3', G2 = '#7d858b', BLK = '#1d2024', GLASS = '#10171d!6', SNOWG = '#eef3f8!8';
const tb = (c, pts, r = .03, s = 6, k = 3) => [F.tube(pts, r, s, k), c, O, I], bx = (c, t, s, r) => ['box', c, t, s, r || O];

/* ---------- Sillas ---------- */
const grip = [bx(BLK, [0, .03, 0], [.16, .2, .46]), ['cyl', G2, [0, .12, .12], [.12, .2, .12], [0, 0, PI / 2]], ['cyl', G2, [0, .12, -.12], [.12, .2, .12], [0, 0, PI / 2]]];
const SEAT_W = .53; F.seatW = SEAT_W;
F.chair = (n, trim, old) => { const w = n * SEAT_W, p = [...grip], x = w / 2 + .04;
  p.push(tb(G1, [[0, 0, 0], [0, -.35, -.12], [0, -.95, -.52], [0, -1.55, -.56], [0, -1.85, -.5]], .045), tb(G1, [[-x, -1.86, -.5], [x, -1.86, -.5]], .04, 6, 0));
  for (const s of [-1, 1]) { p.push(tb(G1, [[s * x, -1.86, -.5], [s * x, -2.3, -.52], [s * x, -2.78, -.4], [s * x, -2.86, -.1], [s * x, -2.84, .22]], .032)); if (n > 3) p.push(tb(G1, [[s * .08, -.7, -.36], [s * w * .3, -1.45, -.52], [s * w * .42, -1.86, -.5]], .03)); }
  p.push(tb(G2, [[-x, -2.84, -.12], [x, -2.84, -.12]], .03, 5, 0), tb(G2, [[-x, -2.12, -.52], [x, -2.12, -.52]], .024, 5, 0));
  for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * SEAT_W; p.push([pad(.49, .1, .5), old ? '#6b4a33!2' : '#26292e', [u, -2.76, -.06], I, [.07, 0, 0]], [pad(.49, .54, .08), old ? '#6b4a33!2' : trim, [u, -2.4, -.42], I, [-.16, 0, 0]]); if (!old) p.push([pad(.4, .3, .05), '#26292e', [u, -2.38, -.375], I, [-.16, 0, 0]]); }
  // barra de seguridad con reposapiés
  for (const s of [-1, 1]) p.push(tb(G1, [[s * x, -2.2, -.46], [s * x, -2.16, 0], [s * x, -2.26, .38]], .022)); p.push(tb(G1, [[-x, -2.26, .38], [x, -2.26, .38]], .024, 6, 0));
  if (n > 2) for (let i = 0; i < Math.ceil(n / 2); i++) { const u = (i - (Math.ceil(n / 2) - 1) / 2) * SEAT_W * 2; p.push(tb(G2, [[u, -2.26, .38], [u, -2.8, .5], [u, -3.28, .42]], .018, 5), tb(BLK, [[u - .34, -3.28, .42], [u + .34, -3.28, .42]], .026, 5, 0)); }
  return p; };
F.chairFar = (n, trim) => { const w = n * SEAT_W; return [bx(BLK, [0, 0, 0], [.16, .2, .46]), bx(G1, [0, -.95, -.35], [.08, 1.9, .08], [.28, 0, 0]), bx(G1, [0, -1.86, -.5], [w, .07, .07]), bx('#26292e', [0, -2.76, -.06], [w, .1, .5]), bx(trim, [0, -2.4, -.42], [w, .54, .08], [-.16, 0, 0]), bx(G1, [0, -2.26, .38], [w, .05, .05]), ...[-1, 1].map(s => bx(G1, [s * w / 2, -2.4, 0], [.05, .1, .9]))]; };
F.bubble = n => { const w = n * SEAT_W / 2 + .1; return F.loft([[-w, .98, .95], [-w * .98, 1, .98], [w * .98, 1, .98], [w, .98, .95]], { e: 2, seg: 14, axis: 'x', arc: [.1, PI * .93] }); };

/* ---------- Cabinas ---------- */
F.cabin = (W, H, L, top, body, trim, o = {}) => { // W,H,L en metros; top: distancia del cable al techo
  const p = [], a = W / 2, b = L / 2, y0 = -top - H, e = o.e || 5, seg = o.seg || 28, R = (y, k, j = k) => [y0 + H * y, a * k, b * j];
  p.push([F.loft([R(0, .86, .88), R(.03, .92, .94), R(.16, .98, .99), R(.36, 1, 1)], { e, seg, cap: 1 }), body, O, I], [F.loft([R(.36, 1.005, 1.005), R(.4, 1.01, 1.01), R(.42, .995, .995)], { e, seg, cap: 0 }), trim, O, I], [F.loft([R(.42, .985, .985), R(.62, .975, .978), R(.85, .93, .945)], { e, seg, cap: 0 }), GLASS, O, I], [F.loft([R(.85, .945, .955), R(.93, .9, .92), R(.98, .74, .8), R(1, .5, .6)], { e, seg, cap: 2 }), body, O, I]);
  p.push([F.loft([R(.025, .97, .97), R(.06, 1.03, 1.03), R(.1, .99, .99)], { e, seg, cap: 0 }), BLK, O, I]); // parachoques
  const nz = o.posts || 2; for (const s of [-1, 1]) { for (let i = 0; i <= nz; i++) { const z = (i / nz - .5) * L * .86; p.push(tb(i == nz >> 1 && nz % 2 == 0 ? BLK : body, [[s * a * .985, y0 + H * .4, z], [s * a * .978, y0 + H * .62, z], [s * a * .935, y0 + H * .86, z * .97]], .035, 5, 2)); } for (const z of [-1, 1]) p.push(tb(body, [[s * a * .84, y0 + H * .4, z * b * .86], [s * a * .82, y0 + H * .62, z * b * .85], [s * a * .78, y0 + H * .86, z * b * .82]], .06, 5, 2));
    p.push(bx(BLK, [s * a * .99, y0 + H * .22, 0], [.03, H * .4, .03])); }
  if (o.skis !== 0) for (const z of [-.3, .3]) { p.push(bx(G2, [a + .1, y0 + H * .3, z * L * .8], [.16, .06, .5]), bx(G2, [a + .1, y0 + H * .12, z * L * .8], [.16, .06, .5])); for (let k = 0; k < 3; k++) p.push([pad(.09, 1.62, .025), ['#8c2a2f', '#2d4a66', '#c9c5bb'][(k + (z > 0)) % 3], [a + .13, y0 + H * .42, z * L * .8 + (k - 1) * .15], I, [.04, PI / 2, 0]]); }
  return p; };
F.gondola = (trim = '#8a2027', body = '#d5d9dc') => [...grip, tb(G1, [[0, 0, 0], [0, -.3, .02], [.0, -.75, .3], [0, -1.05, .62], [0, -1.32, .62]], .05), tb(G1, [[0, 0, 0], [0, -.3, -.02], [0, -.75, -.3], [0, -1.05, -.62], [0, -1.32, -.62]], .05), bx(G2, [0, -1.33, 0], [.5, .07, 1.5]), ...F.cabin(2.05, 2.15, 2.3, 1.34, body, trim)];
F.gondolaFar = (trim = '#8a2027', body = '#d5d9dc') => [bx(BLK, [0, 0, 0], [.16, .2, .46]), bx(G1, [0, -.7, 0], [.1, 1.3, .9]), bx(body, [0, -3.05, 0], [1.96, .8, 2.2]), bx(trim, [0, -2.68, 0], [2.02, .08, 2.26]), bx(GLASS, [0, -2.2, 0], [1.9, .95, 2.14]), bx(body, [0, -1.56, 0], [1.75, .34, 1.95])];

/* ---------- Torres ---------- */
// Cabeza de torre: brazo, balancines con sus poleas y pasarelas. w: del centro al cable, en unidades; k: metros por unidad ya aplicados fuera
F.head = (w, wheels, far) => { const p = [], span = (wheels - 1) * .3, C = '#9aa2a8'; // en metros
  p.push([F.loft([[-w - .15, .1, .12], [-w * .5, .15, .17], [0, .2, .24], [w * .5, .15, .17], [w + .15, .1, .12]], { e: 6, seg: 8, axis: 'x' }), C, [0, .5, 0], I]);
  if (far) { for (const s of [-1, 1]) p.push(bx('#4a5157', [s * w, -.16, 0], [.12, .24, span + .3])); return p; }
  p.push(tb(C, [[0, -1.1, 0], [0, .35, 0]], [.2, .17], 10, 0), tb(G2, [[-w * .62, .46, 0], [0, -.55, 0], [w * .62, .46, 0]], .045, 5, 0)); // tirantes
  for (const s of [-1, 1]) { const x = s * w, o = x + s * .13; p.push(bx('#5a6167', [o + s * .06, -.36, 0], [.07, .16, span * .62 + .2]), bx('#5a6167', [o + s * .06, -.2, 0], [.1, .3, .2]), bx(C, [x + s * .06, .14, 0], [.16, .74, .16]));
    const c = x + s * .48, L = span / 2 + .35; p.push(bx('#6b7278', [c, -.42, 0], [.5, .035, L * 2]), tb('#c9a43a', [[c + s * .24, -.4, -L], [c + s * .24, .52, -L], [c + s * .24, .52, L], [c + s * .24, -.4, L]], .018, 4, 0), tb('#c9a43a', [[c + s * .24, .06, -L], [c + s * .24, .06, L]], .013, 4, 0), tb('#c9a43a', [[c + s * .24, .52, -L], [c - s * .2, .52, -L], [c - s * .2, -.4, -L]], .015, 4, 0), tb('#c9a43a', [[c + s * .24, .52, L], [c - s * .2, .52, L], [c - s * .2, -.4, L]], .015, 4, 0), bx('#6b7278', [x + s * .3, -.4, 0], [.7, .05, .1])); }
  return p; };
// Balancín de dos poleas: se articula y sigue la curva del cable
F.balancin = s => [-.15, .15].flatMap(z => [['cyl', '#2a2d31', [0, -.155, z], [.28, .08, .28], [0, 0, PI / 2]], ['cyl', '#b9bfc3', [s * .045, -.155, z], [.17, .03, .17], [0, 0, PI / 2]]]).concat([bx('#7d868c', [s * .1, -.21, 0], [.045, .1, .46]), ['cyl', '#4a5157', [s * .12, -.24, 0], [.1, .12, .1], [0, 0, PI / 2]]]);
// Fuste de una unidad de alto: se estira hasta la altura de cada torre
F.shaft = () => [[F.tube([[0, 0, 0], [0, 1, 0]], [.3, .2], 14, 0), '#a7aeb3', O, I], ...[-.13, .13].map(x => bx('#8b9298', [x, .5, -.33], [.03, 1, .03])), bx('#8b9298', [0, .5, -.345], [.24, 1, .005])];
F.foot = () => [['cyl', '#9a9a98', [0, -.2, 0], [1.3, .8, 1.3]], ['cyl', '#8b9298', [0, .22, 0], [.86, .06, .86]], [F.loft([[0, .44, .44], [.05, .5, .5], [1.75, .5, .5], [1.8, .44, .44]], { e: 2, seg: 14 }), '#2b4a78', [0, .2, 0], I], [F.loft([[1.15, .512, .512], [1.35, .512, .512]], { e: 2, seg: 14, cap: 0 }), '#d9b23a', [0, .2, 0], I]];

/* ---------- Estaciones ---------- */ // eje z hacia la otra estación; el cable llega a 3,83 m
const mound = (a, b, z = 0) => [F.loft([[-3.4, a * 1.75, b * 1.6], [-1.3, a * 1.36, b * 1.28], [-.35, a * 1.12, b * 1.1], [-.04, a, b], [.04, a * .9, b * .92]], { e: 2.6, seg: 30, cap: 2 }), SNOWG, [0, 0, z], I];
const hut = (x, z, trim, r = 0) => { const p = [[pad(2.6, 2.5, 2.4), '#6f553b!2', O], [F.loft([[1.05, 1.31, 1.21], [2.05, 1.31, 1.21]], { e: 14, seg: 20, cap: 0 }), GLASS, O], [F.loft([[2.02, 1.34, 1.24], [2.5, 1.34, 1.24]], { e: 14, seg: 20, cap: 0 }), trim, O], [F.loft([[2.48, 1.62, 1.5], [2.62, 1.66, 1.54], [2.66, 1.6, 1.5]], { e: 9, seg: 20 }), '#34383d', O], [F.loft([[2.64, 1.58, 1.46], [2.82, 1.55, 1.43], [2.92, 1.2, 1.1]], { e: 5, seg: 20, cap: 2 }), '#eef3f8!5', O]]; for (const [u, w] of [[-1.3, -1.2], [1.3, -1.2], [1.3, 1.2], [-1.3, 1.2]]) p.push(['box', '#5b4632!2', [u, 1.5, w], [.12, 2.1, .12]]); const c = Math.cos(r), s = Math.sin(r); return p.map(q => [q[0], q[1], [x + q[2][0] * c + q[2][2] * s, q[2][1] + (q[0] == p[0][0] ? .95 : 0), z - q[2][0] * s + q[2][2] * c], q[3] || I, [0, r, 0]]); };
const wheel = (r, y, z) => [[F.ring(r, .09, 32), '#4b5257', [0, y, z], I], [F.ring(r - .16, .05, 32), '#6d757b', [0, y, z], I], ['cyl', '#4b5257', [0, y, z], [.8, .34, .8]], ...Array.from({ length: 6 }, (_, i) => bx('#6d757b', [Math.cos(i * PI / 3) * r / 2, y, z + Math.sin(i * PI / 3) * r / 2], [r, .1, .16], [0, -i * PI / 3, 0]))];
const queue = (x = 1.7) => { const p = []; for (const s of [-x, 0, x]) { for (let i = 0; i < 4; i++) p.push(['cyl', '#c8ccd0', [s, .5, -3.4 - i * 1.7], [.07, 1.2, .07]]); p.push(tb('#b5392f', [[s, .98, -3.4], [s, .9, -4.25], [s, .98, -5.1], [s, .9, -5.95], [s, .98, -6.8], [s, .9, -7.65], [s, .98, -8.5]], .022, 4, 1)); } return p; };
F.fixed = (trim, w, low, y = 3.83) => { const p = [mound(5, 6.2, .5), ...wheel(w, y, 0), hut(4.9, -1.4, trim, -.12)].flatMap(q => Array.isArray(q[0]) ? q : [q]);
  p.push(tb('#a7aeb3', [[0, -.6, 0], [0, y - .25, 0]], [.36, .28], 12, 0), tb('#8b9298', [[0, -.3, 3.1], [0, y - .5, .3]], .13, 8, 0), tb('#8b9298', [[-1, -.3, -2], [0, y - .7, -.1]], .1, 8, 0), tb('#8b9298', [[1, -.3, -2], [0, y - .7, -.1]], .1, 8, 0));
  if (low) p.push([F.loft([[-1.5, .5, .34, -.1], [-1.4, .78, .52], [1.3, .82, .56], [1.7, .62, .4, -.05]], { e: 4, seg: 20, axis: 'z' }), trim, [0, y + .85, 0], I], [F.loft([[-1.2, .8, .06], [1.2, .83, .06]], { e: 3, seg: 14, axis: 'z' }), '#c9cdd0', [0, y + .72, 0], I], ...queue());
  for (const s of [-1, 1]) p.push(bx('#c9a43a', [s * (w + .9), .75, .4], [.05, .06, 3.4]), ...[-1.1, .4, 1.9].map(z => ['cyl', '#c9a43a', [s * (w + .9), .35, z], [.05, .85, .05]])); return p; };
F.detach = (trim, w, low, k = 1, y = 3.83) => { const p = [mound(5.6, 8.2, 1.4), ...hut(5.9, -1.2, trim, -.1)], a = w + 1.35, h = 1.18, y1 = y + 1.12, z0 = -3.4, z1 = 6.6;
  const S = (g, c) => p.push([g, c, [0, y1, 0], I]), sec = f => [[z0 - .5 * f, a * .62, h * .5, -.05], [z0, a * .9, h * .8], [z0 + 1, a, h], [z1 - 2.2, a, h * .97], [z1 - .9, a * .97, h * .84, -.08], [z1, a * .84, h * .55, -.3]];
  S(F.loft(sec(1), { e: 3.4, seg: 36, axis: 'z' }), '#dfe2e3');
  S(F.loft([[z0 + .3, a * .955, h * .16], [z0 + 1, a * 1.012, h * .2], [z1 - 2.2, a * 1.012, h * .2], [z1 - 1, a * .985, h * .17]], { e: 3, seg: 36, axis: 'z', cap: 0 }), GLASS); // ventanas corridas
  S(F.loft([[z0 + .2, a * .95, .07, -h * .42], [z0 + 1, a * 1.0, .07, -h * .42], [z1 - 2.2, a * 1.0, .07, -h * .42], [z1 - .9, a * .97, .07, -h * .42]], { e: 5, seg: 24, axis: 'z', cap: 0 }), trim);
  S(F.loft([[z0 + .9, a * .52, .05, h * .93], [z1 - 2.4, a * .52, .05, h * .93]], { e: 3, seg: 16, axis: 'z' }), '#eef3f8!5');
  p.push(...wheel(w, y - .1, 0)); for (const s of [-1, 1]) { p.push(bx('#4b5257', [s * w, y + .28, 1.6], [.24, .18, 9])); for (let i = 0; i < 13; i++) p.push(['cyl', '#1d2024', [s * w, y + .1, -2.6 + i * .68], [.4, .14, .4], [0, 0, PI / 2]]); }
  for (const z of [0, 4]) p.push([F.loft([[-1.6, .62, .5], [y - 1.3, .5, .4], [y - .2, 1.5, .42]], { e: 5, seg: 18 }), '#c3c8cb', [0, 0, z], I]);
  p.push(bx('#3a4046', [0, y + .05, 1.6], [w * 1.7, .3, 8.6])); if (low) p.push(...queue(2)); for (const s of [-1, 1]) p.push(bx('#c9a43a', [s * (w + 1.2), .78, 1], [.05, .06, 5]), ...[-1.3, .3, 1.9, 3.4].map(z => ['cyl', '#c9a43a', [s * (w + 1.2), .38, z], [.05, .85, .05]]));
  return k == 1 ? p : p.map(q => { const c = typeof q[0] == 'string' ? null : q[0].clone().scale(k, k, k); return c ? [c, q[1], q[2].map(v => v * k), q[3], q[4]] : [q[0], q[1], q[2].map(v => v * k), q[3].map(v => v * k), q[4]]; }); };

/* ---------- Cables ---------- */ // cinta que mira a la cámara y nunca baja de un píxel de ancho: de lejos se ve fina, no se rompe
F.cable = (lines, r, fog) => { const p = [], d = [], s = [], ix = []; for (const L of lines) L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], n = p.length / 3; for (const e of [-1, 1]) { p.push(...q); d.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]); s.push(e); } if (i) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('dir', new T.Float32BufferAttribute(d, 3)); g.setAttribute('side', new T.Float32BufferAttribute(s, 1)); g.setIndex(ix);
  const m = new T.Mesh(g, F.cableMat || (F.cableMat = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { px: { value: .001 }, fc: { value: fog.color }, fd: { value: 0 }, lum: { value: 1 }, r: { value: r } },
    vertexShader: 'attribute vec3 dir;attribute float side;uniform float px,r;varying float a,z,q;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 d=normalize((modelViewMatrix*vec4(dir,0.)).xyz);vec3 n=normalize(cross(d,v.xyz));z=-v.z;float w=max(r,z*px*.62);a=r/w;q=side;v.xyz+=n*w*side;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 fc;uniform float fd,lum;varying float a,z,q;void main(){vec3 c=vec3(.055,.06,.067)*(1.35-abs(q)*.7)*lum;c=mix(fc,c,exp(-fd*fd*z*z));gl_FragColor=vec4(c,clamp(a*1.35,.22,1.));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' }))); m.frustumCulled = false; m.renderOrder = 1; return m; };
return F;
})();
