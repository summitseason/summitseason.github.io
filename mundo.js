// «Otra estación»: genera en el navegador la montaña de cualquier estación del mundo.
// Relieve: Terrain Tiles (AWS Open Data). Remontes, pistas y bosque: mundo/<id>.json, preparado con herramientas/mundo.
(function (root) {
const M = {}, SC = 24, HALF = 240, LADO = HALF * 2 + 1, FAR = 1000, FN = 200, node = typeof module != 'undefined';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const MAPS = root.MAPS || (node && require(process.env.JUEGO + '/maps.js'));
M.es = id => /^w_/.test(id || '');
/* ---------- Relieve ---------- */
M.url = (z, x, y) => `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${x}/${y}.png`;
let lienzo = null;
M.tesela = async (z, x, y) => { // 256x256 alturas en metros
  let r, e; for (let k = 0; k < 3; k++) { try { r = await fetch(M.url(z, x, y)); if (r.ok) break; e = new Error('relieve ' + r.status); r = null; } catch (q) { e = q; } await new Promise(f => setTimeout(f, 400 * (k + 1))); }
  if (!r) throw e; const b = await r.blob(); let im; try { im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { im = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = no; i.src = u; }); }
  if (!lienzo) { const c = document.createElement('canvas'); c.width = c.height = 256; lienzo = c.getContext('2d', { willReadFrequently: true }); }
  lienzo.clearRect(0, 0, 256, 256); lienzo.drawImage(im, 0, 0); im.close?.(); return M.alturas(lienzo.getImageData(0, 0, 256, 256).data);
};
M.alturas = d => { const h = new Float32Array(65536); for (let i = 0, k = 0; i < 65536; i++, k += 4) h[i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; return h; };
const marco = r => { const b = r.b * Math.PI / 180, q = SC / 1000, s = Math.sin(b) * q, c = Math.cos(b) * q, lx = 1 / (111.32 * Math.cos(r.la * Math.PI / 180)), ly = 1 / 111.32; return (x, z) => [r.lo + (c * x + s * (84 - z)) * lx, r.la + (-s * x + c * (84 - z)) * ly]; };
const plano = (z, lon, lat) => { const n = 2 ** z * 256; return [(lon + 180) / 360 * n - .5, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n - .5]; };
async function malla(r, z, half, n, paso, avisa) { // n x n alturas centradas en el mapa
  const g = marco(r), X = new Float64Array(n * n), Y = new Float64Array(n * n), T = new Map(), W = 2 ** z, clave = (i, j) => { const k = j * 4194304 + i; if (!T.has(k)) T.set(k, null); };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const [x, y] = plano(z, ...g(i * paso - half, j * paso - half)); X[k] = x; Y[k] = y; clave(x >> 8, y >> 8); if ((x & 255) == 255) clave((x >> 8) + 1, y >> 8); if ((y & 255) == 255) { clave(x >> 8, (y >> 8) + 1); clave((x >> 8) + 1, (y >> 8) + 1); } }
  avisa(0, T.size); await Promise.all([...T.keys()].map(async k => { const j = Math.floor(k / 4194304), i = k % 4194304; T.set(k, await M.tesela(z, (i + W) % W, j)); avisa(1, 0); }));
  const H = new Float32Array(n * n); let uk = -1, ut = null; const px = (x, y) => { const k = (y >> 8) * 4194304 + (x >> 8); if (k != uk) { uk = k; ut = T.get(k); } return ut[(y & 255) * 256 + (x & 255)]; };
  for (let k = 0; k < n * n; k++) { const x = Math.floor(X[k]), y = Math.floor(Y[k]), u = X[k] - x, v = Y[k] - y; H[k] = (px(x, y) * (1 - u) + px(x + 1, y) * u) * (1 - v) + (px(x, y + 1) * (1 - u) + px(x + 1, y + 1) * u) * v; }
  for (let k = 0; k < n * n; k++) if (H[k] < -430) H[k] = k % n ? H[k - 1] : k ? H[k - n] : 0; // huecos del dato
  return H;
}
const suave = (H, n) => { const o = new Float32Array(n * n), c = v => v < 0 ? 0 : v >= n ? n - 1 : v; for (let j = 0, k = 0; j < n; j++) { const a = c(j - 1) * n, b = j * n, d = c(j + 1) * n; for (let i = 0; i < n; i++, k++) { const l = c(i - 1), r = c(i + 1); o[k] = (H[b + i] * 4 + (H[a + i] + H[d + i] + H[b + l] + H[b + r]) * 2 + H[a + l] + H[a + r] + H[d + l] + H[d + r]) / 16; } } return o; };
const deci = (H, z0) => { const o = new Uint16Array(H.length); for (let k = 0; k < o.length; k++) o[k] = clamp(Math.round((H[k] - z0) * 10), 0, 65535); return o; };
M.clases = s => { const o = new Uint8Array(241 * 241); let k = 0; for (const [, c, n] of s.matchAll(/([a-f])(\d*)/g)) { const m = +n || 1; o.fill(c.charCodeAt(0) - 97, k, k + m); k += m; } return o; };
M.frio = la => { const a = Math.abs(la); return a > 42 ? clamp(-1.4 - (a - 42) * .2, -5, -1.4) : -1.4; }; // cuánto se aparta el invierno del pueblo del que tendría a su altura
/* ---------- La montaña ---------- */
M.monta = async (id, r, avisa = () => { }) => { // r: lo que trae mundo/<id>.json
  let hay = 0, van = 0; const cuenta = (a, n) => { hay += n; van += a; avisa(hay ? van / hay : 0); }, z = Math.abs(r.la) > 55 ? 12 : 13;
  const [H0, F] = await Promise.all([malla(r, z, HALF, LADO, 1, cuenta), malla(r, z - 3, FAR, FN + 1, FAR * 2 / FN, cuenta)]), H = suave(H0, LADO);
  let min = 1e9; for (const v of H) if (v < min) min = v; for (const v of F) if (v < min) min = v; const zero = Math.floor(min), p = []; for (let j = 84; j < 100; j++) for (let i = -12; i < 13; i++) p.push(H[(j + HALF) * LADO + i + HALF]); p.sort((a, b) => a - b); const h0 = Math.round(p[p.length >> 1]);
  const cl = M.clases(r.tree), f = Float32Array.from(cl, v => v < 4 ? v / 3 : 0), t = suave(f, 241), tree = Uint8Array.from(t, v => v * 255);
  return MAPS[id] = { n: r.n, where: r.w, base: r.base, km: r.km, p: r.p, d: r.d || '', t: Math.round(2 * (M.frio(r.la) + (h0 - 1500) * .0065)), names: [], sc: SC, h0, zero, ...(r.la < 0 ? { sur: 1 } : {}), real: r.real.map(q => q.slice()), runs: r.runs || [], hm: deci(H, zero), far: deci(F, zero), tree, cl, mundo: 1 };
};
/* ---------- Pintura: sustituye a las fotos ---------- */
let RU = null; const ruido = (x, y) => { if (!RU) { RU = new Float32Array(65536); let s = 7; for (let i = 0; i < 65536; i++) { s = s * 16807 % 2147483647; RU[i] = s / 2147483647; } } const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (j & 255) << 8, b = (j + 1 & 255) << 8, c = i & 255, d = i + 1 & 255; return (RU[a + c] * (1 - u) + RU[a + d] * u) * (1 - v) + (RU[b + c] * (1 - u) + RU[b + d] * u) * v; };
const lee = (A, n, x, y) => { x = clamp(x, 0, n - 1.001); y = clamp(y, 0, n - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * n + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + n] * (1 - u) + A[k + n + 1] * u) * v; };
const curva = m => { // cuánto bosque hay a cada altura (tramos de 50 m), para continuarlo fuera del mapa
  const a = new Float32Array(200), c = new Float32Array(200); let hb = 0; for (let j = 0; j < 241; j++) for (let i = 0; i < 241; i++) { const q = m.cl[j * 241 + i]; if (q > 3) continue; const b = Math.min(199, m.hm[j * 2 * LADO + i * 2] / 500 | 0); a[b] += q / 3; c[b]++; }
  let v = -1; for (let b = 0; b < 200; b++) if (c[b] > 40) { v = a[b] / c[b]; if (v > .1) hb = b; a[b] = v; } else a[b] = v; const p = a.find(x => x >= 0) || 0; for (let b = 0; b < 200 && a[b] < 0; b++) a[b] = p; return { a, lim: (hb + 1) * 500 };
};
M.pinta = m => { // cuatro texturas: nieve de cerca y de lejos, y suelo de cerca y de lejos (R verdor, G bosque, B agua-nada-hielo)
  const cv = curva(m), gam = new Uint8Array(1025); for (let i = 0; i < 1025; i++) gam[i] = Math.round((i / 1024) ** (1 / 2.2) * 255); const G = v => gam[v * 1024 | 0];
  let hi = 0; for (const v of m.hm) if (v > hi) hi = v; const lim = Math.min(cv.lim, hi), bosqueAlto = h => { const b = clamp(h / 500 - .5, 0, 198), i = b | 0; return cv.a[i] * (1 - b + i) + cv.a[i + 1] * (b - i); }, verdor = (h, t) => Math.max(ss(1.5, .8, h / Math.max(lim, hi * .35)) * .56, t * .85);
  const hace = (A, n, cel, N, cerca, ns) => { const sat = new Uint8Array(N * N * 4), su = new Uint8Array(ns * ns * 4), q = n - 1;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const x = (i + .5) / N * q, y = (j + .5) / N * q, h = lee(A, n, x, y), gx = (lee(A, n, x + 1, y) - lee(A, n, x - 1, y)) / (cel * 20), gy = (lee(A, n, x, y + 1) - lee(A, n, x, y - 1)) / (cel * 20), p = Math.sqrt(gx * gx + gy * gy), e = cerca ? 1 : 10, r1 = ruido(x * e * .11, y * e * .11), r2 = ruido(x * e * .43 + 9, y * e * .43), r3 = ruido(x * e * 1.7, y * e * 1.7 + 5), r = r1 * .4 + r2 * .35 + r3 * .25;
      const peña = ss(cerca ? .62 : .5, cerca ? 1.15 : .95, p + (r - .5) * .7), t = cerca ? lee(m.tree, 241, x / 2, y / 2) / 255 : ss(.3, .7, bosqueAlto(h) + (r - .5) * .9) * (1 - peña * .7), w = ss(.25, .6, t + (r3 - .5) * .35);
      let a = .8 + (r1 - .5) * .1, R = a * .985, V = a, B = a * 1.03; const s = .17 + r2 * .12; R += (s * 1.04 - R) * peña; V += (s - V) * peña; B += (s * .97 - B) * peña; const o = .7 + r3 * .6; R += (.04 * o - R) * w; V += (.062 * o - V) * w; B += (.045 * o - B) * w; sat[k] = G(R); sat[k + 1] = G(V); sat[k + 2] = G(Math.min(1, B)); sat[k + 3] = 255; }
    const vd = new Float32Array(ns * ns), bs = new Float32Array(ns * ns), ag = new Float32Array(ns * ns).fill(.5);
    for (let j = 0, k = 0; j < ns; j++) for (let i = 0; i < ns; i++, k++) { const x = (i + .5) / ns * q, y = (j + .5) / ns * q, h = lee(A, n, x, y), c = cerca ? m.cl[Math.min(240, Math.round(y / 2)) * 241 + Math.min(240, Math.round(x / 2))] : 0, r = ruido(x * (cerca ? .09 : .9), y * (cerca ? .09 : .9)); const t = cerca ? lee(m.tree, 241, x / 2, y / 2) / 255 : ss(.25, .75, bosqueAlto(h) + (r - .5) * .7); vd[k] = clamp(verdor(h + (r - .5) * 900, t), 0, 1); bs[k] = t; if (c == 4) ag[k] = 0; else if (c == 5) ag[k] = 1; else if (!cerca) { const d = Math.abs(lee(A, n, x + 1, y) - lee(A, n, x - 1, y)) + Math.abs(lee(A, n, x, y + 1) - lee(A, n, x, y - 1)); if (d < 6) ag[k] = .15; } }
    return { sat, N, ns, vd: suave(vd, ns), bs, ag: suave(suave(ag, ns), ns), su }; };
  const L = hace(m.far, FN + 1, FAR * 2 / FN * SC, 512, 0, 256), C = hace(m.hm, LADO, SC, 1024, 1, 384), px = v => clamp(v, 0, 255.001 - 1);
  for (let j = 0, k = 0; j < 384; j++) for (let i = 0; i < 384; i++, k++) { const u = (i + .5) / 384, v = (j + .5) / 384, d = Math.min(u, v, 1 - u, 1 - v), w = 1 - ss(0, .1, d); if (!w) continue; const x = px((FAR - HALF + u * HALF * 2) / (FAR * 2) * 256 - .5), y = px((FAR - HALF + v * HALF * 2) / (FAR * 2) * 256 - .5); C.vd[k] += (lee(L.vd, 256, x, y) - C.vd[k]) * w; } // el borde se funde con lo de fuera
  for (const o of [C, L]) for (let k = 0, i = 0; k < o.ns * o.ns; k++, i += 4) { o.su[i] = o.vd[k] * 255; o.su[i + 1] = o.bs[k] * 255; o.su[i + 2] = o.ag[k] * 255 + .5; o.su[i + 3] = 255; }
  return [[C.sat, C.N], [L.sat, L.N], [C.su, C.ns], [L.su, L.ns]];
};
/* ---------- Portada: la montaña vista desde el pueblo ---------- */
M.vista = (m, tex, W, H) => { // recorre el relieve por columnas, de cerca a lejos; sin 3D
  const [sat, N] = tex[0], [lej, NL] = tex[1], z0 = m.zero, cerca = (x, y) => Math.abs(x) < HALF - 1 && Math.abs(y) < HALF - 1, alt = (x, y) => (cerca(x, y) ? lee(m.hm, LADO, x + HALF, y + HALF) : lee(m.far, FN + 1, (x + FAR) / 10, (y + FAR) / 10)) / 10;
  let mejor = null; for (const oz of [100, 140, 180, 215]) { const e = Math.max(alt(0, oz), alt(0, oz - 25), alt(8, oz - 15), alt(-8, oz - 15)) + 150 + (oz - 84) * 1.2, v = -oz * .15 - Math.max(0, e - m.h0 + z0 - 420) * .25; if (!mejor || v > mejor[0]) mejor = [v, oz, e]; }
  const [, oz, ojo] = mejor, foc = Math.max(W * .62, H * .75), dat = new Uint8ClampedArray(W * H * 4), cielo = [[.30, .47, .70], [.72, .81, .90]], sol = [-.78, .42, .30];
  let cima = -9; for (let x = -150; x <= 150; x += 10) for (let y = -HALF; y < oz - 30; y += 10) cima = Math.max(cima, (alt(x, y) - ojo) / (Math.hypot(x, oz - y) * SC)); const hor = H * .27 + clamp(cima, .02, .9) * foc; // la cumbre queda en el tercio de arriba
  const T = v => { v = clamp(v, 0, 1); return Math.sqrt(v) * 255; };
  const cv = curva(m), copa = (x, z, n, h) => { const t = n ? lee(m.tree, 241, (x + HALF) / 2, (z + HALF) / 2) / 255 : cv.a[clamp((h - z0) / 50 | 0, 0, 199)] * .9; return t; }, l0 = Math.hypot(...sol), [sx, sy, sz] = sol.map(v => v / l0), aire = [.50, .63, .80];
  for (let c = 0; c < W; c++) { const dx = (c + .5 - W / 2) / foc; let y = H; for (let d = 9; d < 1050 && y > 0;) { const x = dx * d, z = oz - d, n = cerca(x, z), h = alt(x, z), r3 = ruido(x * 5.6 + 40, z * 5.6 + 40), r1 = ruido(x * .9, z * .9 + 7), t = copa(x, z, n, h), w = d < 420 ? ss(.42, .6, t + (r3 - .5) * .55 + (r1 - .5) * .5) * ss(.04, .2, t) : ss(.3, .7, t), arb = w * (3 + r3 * 17), py = Math.round(hor - (h + arb - ojo) / (d * SC) * foc);
      if (py < y) { const e = n ? 1 : 5, gx = (alt(x + e, z) - alt(x - e, z)) / (2 * e * SC), gz = (alt(x, z + e) - alt(x, z - e)) / (2 * e * SC), l = Math.hypot(gx, 1, gz), p = Math.hypot(gx, gz), luz = clamp((-gx * sx + sy - gz * sz) / l, 0, 1), f = (1 - Math.exp(-d / 1000)) * .92, roca = ss(.62, 1.05, p + (r1 - .5) * .8) * .85, br = .97 + ruido(x * 7, z * 7) * .06, L = [0, 1, 2].map(i => {
          let v = [.92, .93, .95][i] * br, a = [.36, .45, .60][i]; v += ([.27, .25, .235][i] * (.7 + r3 * .6) - v) * roca; v += ([.05, .075, .06][i] * (.5 + r3) + ss(.6, .95, r3) * .13 - v) * w; v *= a * .62 + luz * [1.06, .98, .86][i] * .95; return T(v * (1 - f) + aire[i] * f); }), a = Math.max(0, py); for (let r = a; r < y; r++) { const o = (r * W + c) * 4; dat[o] = L[0]; dat[o + 1] = L[1]; dat[o + 2] = L[2]; dat[o + 3] = 255; } y = a; }
      d += Math.max(.12, d * .0022); }
    for (let r = 0; r < y; r++) { const o = (r * W + c) * 4, t = Math.pow(clamp(r / Math.max(1, hor), 0, 1), 1.3); for (let i = 0; i < 3; i++) dat[o + i] = (cielo[0][i] * (1 - t) + cielo[1][i] * t) * 255; dat[o + 3] = 255; } }
  return dat;
};
M.mini = (m, tex, W) => { // miniatura desde arriba, con sombras
  const [sat, N] = tex[0], d = new Uint8ClampedArray(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * (LADO - 1), y = (j + .5) / W * (LADO - 1), gx = (lee(m.hm, LADO, x + 1, y) - lee(m.hm, LADO, x - 1, y)) / 480, gy = (lee(m.hm, LADO, x, y + 1) - lee(m.hm, LADO, x, y - 1)) / 480, sh = clamp((gx * .6 + gy * .5 + .62) / Math.hypot(gx, gy, 1), .12, 1) * 1.15, k = ((y / LADO * N | 0) * N + (x / LADO * N | 0)) * 4, o = (j * W + i) * 4; for (let c = 0; c < 3; c++) d[o + c] = 255 * Math.min(1, (sat[k + c] / 255) ** 2.2 * sh) ** (1 / 2.2); d[o + 3] = 255; } return d; };
/* ---------- Buscador ---------- */
const plana = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); let lista = null;
M.lista = () => lista || (lista = fetch('mundo/lista.json').then(r => { if (!r.ok) throw new Error('lista ' + r.status); return r.json(); }).then(l => l.map(([id, n, al, p, r, t, m]) => ({ id: m || 'w_' + id, n, p, r, t, a: plana(n), b: ' ' + plana([n, ...al, r].join(' ')) }))).catch(e => { lista = null; throw e; }));
M.pais = (p, idi) => { try { return new Intl.DisplayNames([idi], { type: 'region' }).of(p); } catch { return p; } };
M.busca = (l, q, idi) => { const w = plana(q).split(' ').filter(Boolean); if (!w.length) return []; const P = {}, o = []; for (const e of l) { const p = P[e.p] || (P[e.p] = ' ' + plana(M.pais(e.p, idi) + ' ' + M.pais(e.p, 'en'))); if (!w.every(x => e.b.includes(' ' + x) || p.includes(' ' + x))) continue; const s = w.join(' '); o.push([(e.a == s ? 9 : 0) + (e.a.startsWith(s) ? 5 : 0) + ((' ' + e.a).includes(' ' + s) ? 4 : 0) + (e.b.includes(' ' + s) ? 2 : 0) + Math.log2(1 + e.t) * .8 + (/^w_/.test(e.id) ? 0 : 3), e]); } return o.sort((a, b) => b[0] - a[0]).slice(0, 30).map(x => x[1]); };
/* ---------- Traer una estación ---------- */
const CLAVE = 'estacion-mapa', haz = {}; M.guardada = id => { try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g && g.id == id ? g : null; } catch { return null; } };
M.guarda = id => { const m = MAPS[id]; if (!m?.rec) return; try { localStorage.setItem(CLAVE, JSON.stringify({ id, rec: m.rec, mini: m.img })); } catch { } }; // la partida lleva consigo los datos de su montaña
M.datos = id => { const g = M.guardada(id); return g ? Promise.resolve(g.rec) : fetch('mundo/' + id.slice(2) + '.json').then(r => { if (!r.ok) throw new Error('estación ' + r.status); return r.json(); }); };
const url = (d, w, h, q) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c.toDataURL('image/jpeg', q); }, respira = () => new Promise(r => setTimeout(r, 0));
M.trae = (id, avisa) => { if (MAPS[id]?.tex) return Promise.resolve(MAPS[id]); const h = haz[id] || (haz[id] = { p: 0, l: [] }); if (avisa) { h.l.push(avisa); avisa(h.p); }
  return h.q || (h.q = (async () => { const rec = await M.datos(id), m = await M.monta(id, rec, p => { h.p = p; for (const f of h.l) f(p); }); await respira(); const tex = M.pinta(m); await respira(); m.rec = rec; m.img = url(M.mini(m, tex, 180), 180, 180, .8); m.tex = tex; for (const k in MAPS) if (k != id && MAPS[k].mundo && k != root.SIM?.MAP?.id) delete MAPS[k]; delete haz[id]; return m; })().catch(e => { delete haz[id]; throw e; })); };
M.portada = id => { const m = MAPS[id]; if (!m?.tex) return null; const a = innerWidth < innerHeight, w = a ? 480 : 1100, h = a ? 900 : 660, k = w + 'x' + h; return m.por?.k == k ? m.por.u : (m.por = { k, u: url(M.vista(m, m.tex, w, h), w, h, .85) }).u; };
root.MUNDO = M; if (node) module.exports = M;
})(typeof window != 'undefined' ? window : globalThis);
