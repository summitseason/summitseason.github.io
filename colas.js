// Cómo llega la gente al remonte: a pie, a paso de persona y rodeando edificios; la cola de la taquilla y la de cada remonte.
// Lo usa sim.js con los visitantes de verdad, así que lo que se ve es lo que cuenta. Se carga después de caminos.js y antes de sim.js.
(function (root) {
root.COLAS = (S, { dist, clamp, height, LIFTS, CAM }) => {
  const F = {}, PIE = 6.4, DESLIZA = 12, PASO = .46, RECTO = 1.7; // unidades por segundo de simulación; hueco entre personas; tramo recto entre las vallas de la estación
  const GAP = { biplaza: .42, telesilla: .55, cuatro: .55, rapido: .62, burbuja: .7, telemix: .98, cabina: .96, tricable: 1.3, teleferico: 1.1, telesqui: .22, ancla: .24 }; // de la línea del cable a donde se espera la silla
  const giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

  /* ---------- A pie ---------- */
  const refugio = (g, x, z) => { // con una montaña de por medio no la sube andando: entra en la estación de remonte más a mano
    if (dist(g.x, g.z, x, z) < 40 || CAM.sube(g.x, g.z, x, z) <= CAM.DURO) return null; return estacion(g.x, g.z, 160, (a, b) => CAM.sube(g.x, g.z, a, b)); };
  const estacion = (x, z, tope, cuesta) => { let o = null, m = 1e9; for (const l of S.G.lifts) if (!l.ob) for (const [a, b] of [[l.ax, l.az], [l.bx, l.bz]]) { const d = dist(a, b, x, z); if (d < tope) { const k = d + 12 * cuesta(a, b); if (k < m) { m = k; o = [a, b]; } } } return o; };
  const traza = (g, x, z) => { g.ruta = CAM.ruta(g.x, g.z, x, z) || [[x, z]]; g.k = 0; g.rx = x; g.rz = z; };
  F.anda = (g, dt) => { // un paso hacia g.tx, g.tz; devuelve true al llegar
    if (g.oculto > 0) { if ((g.oculto -= dt) > 0) return false; g.oculto = 0; const e = estacion(g.tx, g.tz, 60, (a, b) => CAM.sube(a, b, g.tx, g.tz)); [g.x, g.z] = e || [g.tx, g.tz]; g.ruta = null; }
    if (!g.ruta) { const r = g.volvio ? null : refugio(g, g.tx, g.tz); g.ref = !!r; traza(g, ...(r || [g.tx, g.tz])); g.vp = PIE; }
    else if (!g.ref && (g.rx != g.tx || g.rz != g.tz) && dist(g.rx, g.rz, g.tx, g.tz) > .9) traza(g, g.tx, g.tz); // la cola a la que va ha crecido o ha menguado
    const p = g.ruta[Math.min(g.k, g.ruta.length - 1)], l = dist(g.x, g.z, ...p) || 1, o = Math.min(l, .8), cu = (height(g.x + (p[0] - g.x) / l * o, g.z + (p[1] - g.z) / l * o) - height(g.x, g.z)) / o, largo = l > 4 || g.k < g.ruta.length - 1;
    const des = !g.family && g.gear && S.snowAt(g.x,g.z) >= 5 && S.snowAt(g.x+(p[0]-g.x)/l*o,g.z+(p[1]-g.z)/l*o) >= 5 && (g.des ? cu < .03 && (l > .6 || largo) : cu < -.07 && largo); if (des) g.w = (g.w || 0) + dt * 2.4; g.des = des; g.pose = des ? 'ski' : 0; // cuesta abajo y con esquís, se desliza; cuesta arriba, a pie y más despacio
    g.vp += ((des ? DESLIZA * clamp(.6 - cu * 1.6, .6, 1.4) : PIE * g.brio * (g.leave ? 1.3 : 1) * clamp(1 - 1.5 * cu, .4, 1)) - g.vp) * Math.min(1, dt * 3); let v = g.vp * dt;
    while (g.k < g.ruta.length) { const [qx, qz] = g.ruta[g.k], dx = qx - g.x, dz = qz - g.z, d = Math.hypot(dx, dz); if (d > .03) g.dir = Math.atan2(dx, dz); if (d > v) { g.x += dx / d * v; g.z += dz / d * v; return false; } g.x = qx; g.z = qz; v -= d; g.k++; }
    if (g.ref) { g.ref = false; g.volvio = true; g.oculto = 1 + dist(g.x, g.z, g.tx, g.tz) / 14; g.pose = 0; return false; } // baja o sube en el remonte
    g.ruta = null; g.volvio = false; g.des = false; g.pose = 0; return true; };

  /* ---------- Una cola ---------- */
  // Carriles rectos entre las vallas y, detrás, gente más suelta, que se tuerce hacia donde haya sitio. Cada uno avanza cuando se mueve el de delante, no todos a la vez.
  const punto = (q, u, v) => { const w = Math.min(v, q.v0 + RECTO); let x = q.x + q.dx * w, z = q.z + q.dz * w, dx = q.dx, dz = q.dz; if (v > w) { dx = q.gx; dz = q.gz; x += dx * (v - w); z += dz * (v - w); } return [x - dz * u, z + dx * u]; };
  const tuerce = q => { let o = 0, m = -1; for (const a of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.5, -1.5]) { const c = Math.cos(a), s = Math.sin(a), gx = q.dx * c - q.dz * s, gz = q.dx * s + q.dz * c, x = q.x + q.dx * (q.v0 + RECTO), z = q.z + q.dz * (q.v0 + RECTO); let n = 0; while (n < 9 && !CAM.dentro(x + gx * n, z + gz * n, .5) && S.roadD(x + gx * n, z + gz * n) > 1.4) n++; if (m < 0 || n > m + 1.5) { m = n; o = a; q.gx = gx; q.gz = gz; } if (n >= 9) break; } return q; };
  const guarda = new WeakMap();
  const colaDe = l => { const t = CAM.mira(), k = guarda.get(l); if (k && k.t == t && k.x == l.ax && k.z == l.az && k.tipo == l.t) return k; const T = LIFTS[l.t], L = dist(l.ax, l.az, l.bx, l.bz) || 1, n = T.cls == 'suelo' ? 2 : T.cls == 'vaiven' || T.cls == 'tren' ? 5 : 3, dentro = T.cls == 'cabina' || T.cls == 'vaiven' || T.cls == 'tren';
    const q = tuerce({ t, tipo: l.t, x: l.ax, z: l.az, dx: (l.ax - l.bx) / L, dz: (l.az - l.bz) / L, n, sp: T.cls == 'suelo' ? .336 : T.cls != 'silla' ? .432 : (l.t == 'rapido' || l.t == 'burbuja' || l.t == 'telemix' ? Math.max(2.7, T.cap * .52) : Math.max(2.4, T.cap * .6)) * .16, v0: 1.15, cap: T.cap, gap: GAP[l.t] || 0, suelo: T.cls == 'suelo', dentro }); guarda.set(l, q); return q; };
  const ventanilla = b => { const t = CAM.mira(), k = guarda.get(b); if (k && k.t == t) return k; const s = Math.sin(b.a || 0), c = Math.cos(b.a || 0), m = b.road ? 3.05 : 1.4, d = b.road ? -1 : 1; const q = tuerce({ t, x: b.x + s * m, z: b.z + c * m, dx: s * d, dz: c * d, n: 2, sp: .55, v0: 0 }); q.b = b; guarda.set(b, q); return q; };
  const lado = (q, g) => { const s = clamp((g.v - q.v0 - 1.2) / 1.5, 0, 1); return (g.ln - (q.n - 1) / 2) * q.sp * (1 + s * .35) + g.ju * s; };
  const carriles = (q, gente) => { const f = Array.from({ length: q.n }, () => []); for (const g of gente) if (g.j < 0) f[g.ln].push(g); return f; };
  const final = (q, gente) => { let v = q.v0; for (const g of gente) if (g.j < 0 && g.v > v) v = g.v; return punto(q, 0, v + .9); };
  F.final = l => final(colaDe(l), S.R.lift[l.id].q);
  F.meta = b => final(ventanilla(b), deTaquilla(b));
  const entra = (q, gente, g) => { // al final del carril más corto
    g.j = -1; const f = carriles(q, gente); let c = 0; f.forEach((o, i) => { if (o.length < f[c].length) c = i; }); const a = f[c][f[c].length - 1], v = (g.x - q.x) * q.dx + (g.z - q.z) * q.dz; g.ln = c; g.ju = (Math.random() - .5) * .34; g.jv = Math.random() * .14; g.mv = false; g.vq = 0; g.v = Math.max(a ? a.v + PASO + g.jv : q.v0, Math.min(v, a ? a.v + 1.5 : q.v0 + 1)); gente.push(g); };
  const camina = (g, x, z, v, mira, dt) => { const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), p = v * dt; g.dir = giro(g.dir, d > .08 ? Math.atan2(dx, dz) : mira, dt * 7); if (d <= p) { g.x = x; g.z = z; return 0; } g.x += dx / d * p; g.z += dz / d * p; return d - p; };
  const avanza = (q, f, dt, pie) => { const m = Math.atan2(-q.dx, -q.dz), rec = Math.atan2(-q.gx, -q.gz), vel = q.cap > 10 ? 4.5 : 3.2;
    for (const c of f) for (let i = 0; i < c.length; i++) { const g = c[i], a = c[i - 1], tope = a ? Math.max(q.v0 + i * PASO, a.v + PASO + g.jv * .5) : q.v0; if (!g.mv && g.v - tope > (a ? .12 + g.jv : .02)) g.mv = true; if (g.mv && (g.v -= vel * dt) <= tope) { g.v = Math.max(q.v0, tope); g.mv = false; }
      g.vq += dt; const d = camina(g, ...punto(q, lado(q, g), g.v), PIE, (g.v > q.v0 + RECTO ? rec : m) + Math.sin(g.vq * .45 + g.ju * 20) * .3, dt); g.falta = d; g.pose = d > .7 || pie && d > .1 ? 'walk' : pie; } };
  const primero = (q, f) => { let o = null; for (const c of f) { const g = c[0]; if (g && g.v < q.v0 + .12 && g.falta < .3 && (!o || g.t > o.t)) o = g; } if (o) f[o.ln].shift(); return o; };

  /* ---------- Remonte ---------- */
  F.entra = (l, g) => { g.t = 0; g.fed = 0; entra(colaDe(l), S.R.lift[l.id].q, g); };
  F.remonte = (l, r, dt) => { // los siguientes pasan de los carriles al punto donde se sube y allí esperan de pie
    if (!r.q.length) return; const q = colaDe(l), f = carriles(q, r.q), sig = r.q.filter(g => g.j >= 0); avanza(q, f, dt, q.dentro ? 'espera' : 0); const cap = q.cap, ancho = Math.min(cap, 9), a = Math.atan2(-q.dx, -q.dz);
    if (!(r.down > 0)) while (sig.length < cap) { const g = primero(q, f); if (!g) break; let j = 0; while (sig.some(o => o.j == j)) j++; g.j = j; sig.push(g); }
    for (const g of sig) { const u = q.suelo ? 0 : (g.j % ancho - (ancho - 1) / 2) * .127, v = q.suelo ? .35 + g.j * .3 : .02 - Math.floor(g.j / ancho) * .3; g.falta = camina(g, ...punto(q, -(q.gap + u), v), 6.5, a, dt); g.pose = q.dentro ? 'espera' : 0; } };
  F.sube = (l, r, n) => { const o = []; for (const g of r.q) if (o.length < n && g.j >= 0 && g.falta < .35) o.push(g); if (o.length) r.q = r.q.filter(g => !o.includes(g)); for (const g of o) { g.pose = 0; g.dir = Math.atan2(l.bx - l.ax, l.bz - l.az); } return o; }; // quien ya está en su sitio se sube a la silla que pasa

  /* ---------- Taquilla ---------- */
  const deTaquilla = b => { const R = S.R, t = R.taq || (R.taq = new Map()); if (!t.has(b)) t.set(b, []); return t.get(b); };
  F.pide = (b, g) => { g.st = 'taq'; g.b = b; g.t = 0; entra(ventanilla(b), deTaquilla(b), g); };
  F.taquillas = (dt, listo) => { if (S.R.taq) for (const [b, l] of S.R.taq) { let gente = l.filter(g => g.st == 'taq' && g.b == b); if (gente.length != l.length) S.R.taq.set(b, gente); if (!S.G.blds.includes(b)) { S.R.taq.delete(b); for (const g of gente) listo(g); continue; } if (!gente.length) continue;
    const q = ventanilla(b), f = carriles(q, gente); for (const g of gente) g.t += dt; avanza(q, f, dt, 'think'); if ((q.sirve = (q.sirve || 0) - dt) <= 0) { const g = primero(q, f); if (g) { q.sirve = (.22 + Math.random() * .3) / (1 + gente.length * .06); g.pose = 0; g.j = 0; gente.splice(gente.indexOf(g), 1); listo(g); } } } };
  return F;
};
})(typeof window != 'undefined' ? window : globalThis);
