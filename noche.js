// La noche en 3D: pisanieves con faros, operarios, cañones iluminados, gente en el pueblo y bajada de antorchas.
// No añade luces, sombras ni materiales: solo más copias de mallas que ya se dibujan de día.
window.NOCHE = (() => {
'use strict';
const S = SIM, { dist, clamp, smooth, height } = S, N = {}, KP = .24, rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const pc = matchMedia('(pointer: fine)').matches, GENTE = pc ? 110 : 58;
let G, R, M = [], cab = [], fue = [], clave = '', plan = null; // máquinas, linternas y antorchas de esta imagen
const seg = () => S.NOC.seg(G.h), noche = () => !G.sum && G.h > 17.5 && !!G.noc;
const fiesta = h => h < 17.5 ? 0 : h < 19.5 ? (h - 17.5) / 2 : h < 24 ? 1 : h < 27 ? 1 - (h - 24) / 3 * .9 : h < 31 ? .1 : 0; // cuánta gente sigue por ahí a cada hora
N.ventanas = () => G && !G.sum ? G.h > 25 && G.h < 30 ? .7 : 1.25 : 1.25; // de madrugada se apagan parte de las luces

/* ---------- El plan de esta noche: se hace una vez ---------- */
function largo(p) { const a = [0]; for (let i = 1; i < p.length; i++) a.push(a[i - 1] + dist(...p[i], ...p[i - 1])); return a; }
function lado(pts, o) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(...a, ...b) || 1, w=typeof o==='function'?o(i):o; return [p[0] - (b[1] - a[1]) / l*w, p[1] + (b[0] - a[0]) / l*w]; }); }
function prepara() {
  const k = [G.map, G.season, G.day, G.noc.groomStart, JSON.stringify(G.noc.grooms||G.noc.pis), G.pistes.length, G.lifts.length, G.blds.length].join(); if (k == clave) return; clave = k; plan = { maq: [], ops: [], ant: null, sit: [] };
  // Cada trabajo guarda el garaje que lo ha atendido. Las partidas antiguas eligen el garaje disponible más cercano.
  const garages=G.blds.filter(b=>b.t=='garaje'&&b.n>0&&b.ob?.k!='nueva'), pis=G.noc.pis.map(id=>G.pistes.find(p=>p.id==id)).filter(p=>p&&!p.ob);
  const old=pis.map(p=>{const f=p.pts[p.pts.length-1],b=[...garages].sort((a,b)=>dist(a.x,a.z,...f)-dist(b.x,b.z,...f))[0];return b&&{b:b.id,p:p.id,len:p.len};}).filter(Boolean);
  for(const b of garages){
    const jobs=(G.noc.grooms||old).filter(j=>j.b==b.id).map(j=>({...j,p:G.pistes.find(p=>p.id==j.p&&!p.ob)})).filter(j=>j.p);
    const n=Math.min(b.n,jobs.length,12-plan.maq.length);if(!n)continue;
    const teams=Array.from({length:n},()=>({jobs:[],len:0}));
    for(const j of jobs){const t=[...teams].sort((a,b)=>a.len-b.len)[0];t.jobs.push(j.p);t.len+=j.len;}
    teams.forEach((team,i)=>{
      const s=Math.sin(b.a||0),c=Math.cos(b.a||0),dx=(i%3-1)*1.1,door=[b.x+dx*c+s*1.05,b.z-dx*s+c*1.05],front=[b.x+dx*c+s*2.35,b.z-dx*s+c*2.35];let r=[door,front];
      const route=(to)=>{const a=r[r.length-1],p=S.CAM.ruta(...a,...to,.65);if(p)r.push(...p,to);else r.push(to);};
      for(const p of team.jobs){const w=i=>.7*S.widthAt(p,i),sub=[...lado(p.pts,w)].reverse(),baj=lado(p.pts,i=>-w(i));route(sub[0]);r.push(...sub,...baj);}
      route(front);r.push(door);r=r.filter((q,i)=>!i||dist(...q,...r[i-1])>.015);const a=largo(r);if(a[a.length-1]>1)plan.maq.push({r,a,d:i*.45});
    });
  }
  // operarios: dos en cada remonte en revisión, uno recorriendo cada pista con cañones y tres quitando nieve en la plaza
  for (const id of G.noc.mec) { const l = G.lifts.find(l => l.id == id); if (!l) continue; const L = dist(l.ax, l.az, l.bx, l.bz) || 1, x = (l.bx - l.ax) / L, z = (l.bz - l.az) / L; plan.ops.push({ x: l.ax + z * 1.1 - x * .4, z: l.az - x * 1.1 - z * .4, a: Math.atan2(-z, x) }, { x: l.ax - z * 1 + x * 1.6, z: l.az + x * 1 + z * 1.6, a: Math.atan2(z, -x) }, { x: l.bx + z * 1.1, z: l.bz - x * 1.1, a: Math.atan2(-z, x), foco: 1 }); plan.ops[plan.ops.length - 3].foco = 1; }
  for (const p of G.pistes.filter(p => p.gun && !p.ob && !p.closed).slice(0, 6)) plan.ops.push({ p, r: lado(p.pts,i=>2.2*S.widthAt(p,i)) });
  for (let i = 0; i < 3; i++) plan.ops.push({ x: -5 + i * 4.6, z: 90.6 + i % 2 * 1.4, a: 1.4 - i, pala: 1 });
  if (S.semana().ant) plan.ant = G.pistes.filter(p => !S.nightEligible?.(p) && S.openP(p) && S.linked(p) && p.diff < 3).map(p => [p, Math.min(p.len, 260) - dist(...p.pts[p.pts.length - 1], S.HUB.x, S.HUB.z) * 1.6]).sort((a, b) => b[1] - a[1])[0]?.[0];
  // sitios con ambiente: los locales abiertos, repartidos según la gente que tiene cada uno, y la plaza
  const v = G.noc.v.map(([id, , q]) => [G.blds.find(b => b.id == id), q]).filter(o => o[0]), tot = v.reduce((a, o) => a + o[1], 0) || 1, all = Math.min(GENTE, G.noc.g); v.forEach(([b, q]) => { const c = Math.round(Math.min(all * .7 * q / tot, 26)), r = (S.BLDS[b.t]?.r || 1.6) + .35; for (let i = 0; i < c; i++) { const f = i + b.id * 17, g = Math.floor(i / 3), an = rnd(g + b.id * 5) * 6.283 + (i % 3 - 1) * .24 / r * 1.6, d = r + rnd(g * 3 + b.id) * .8 + (i % 3 == 1 ? .28 : 0), x = b.x + Math.sin(an) * d, z = b.z + Math.cos(an) * d; if (S.roadD(x, z) > .8) plan.sit.push([x, z, an + (i % 3 - 1) * 1.7 + Math.PI * (i % 3 == 1), f]); } });
  const pl = Math.min(all - plan.sit.length, G.vil > 1 ? 24 : 10); for (let i = 0; i < pl; i++) { const g = Math.floor(i / 3), an = rnd(g + 40) * 6.283, x = -3 + Math.cos(an) * (3 + rnd(g + 7) * 5) + (i % 3 - 1) * .34, z = 91.6 + Math.sin(an) * 2.2 + (i % 3 == 1 ? .26 : 0); plan.sit.push([x, z, (i % 3 - 1) * -1.7 + (i % 3 == 1 ? Math.PI : 0), i + 900]); }
  plan.sit = plan.sit.filter(o => !S.CAM.dentro(o[0], o[1], .06)); // nadie dentro de un edificio
  for (const o of plan.sit) { const d = dist(o[0], o[1], 2, 93.2); if (d < 1.3) { const k = 1.3 / (d || 1); o[0] = 2 + (o[0] - 2) * k; o[1] = 93.2 + (o[1] - 93.2) * k; } } // nadie dentro de la fuente
}
const punto = (r, a, s) => { let i = 0, j = a.length - 1; while (j - i > 1) { const m = i + j >> 1; a[m] <= s ? i = m : j = m; } const f = clamp((s - a[i]) / (a[j] - a[i] || 1), 0, 1); return [r[i][0] + (r[j][0] - r[i][0]) * f, r[i][1] + (r[j][1] - r[i][1]) * f]; };

/* ---------- Gente: vecinos, quien sale de noche y operarios ---------- */
N.gente = (put, clock) => {
  G = S.G; R = S.R; cab.length = fue.length = 0; const h = G.h, no = noche(), f = no ? fiesta(h) : 0, day = G.sum ? 1 : clamp(Math.min(h - 7, 22.5 - h) / 2, .1, 1), n = Math.round(Math.max(34 * day, no ? Math.min(pc ? 46 : 34, 12 + G.noc.g * .4) * f : 0));
  for (let i = 0; i < n; i++) { const st = i % 3 ? S.CALLE : S.ATRAS, L = st.b - st.a, v = .34 + rnd(i) * .2, q = (rnd(i + 5) * L * 2 + clock * v) % (L * 2), bk = q > L, x = st.a + (bk ? L * 2 - q : q), z = st.at(x) + (i % 2 ? 1 : -1) * (1.1 + rnd(i + 9) * .08), y = height(x, z) + Math.abs(Math.sin(clock * 4 + i)) * .015; if (S.roadD(x, z) < 1 && st == S.ATRAS) continue; put('paseo', x, y, z, (bk ? -Math.PI / 2 : Math.PI / 2) - Math.atan(st.dir(x)), 0, 0, .5 + .5 * Math.sin(clock * 4 + i), i * 7 + 1, i % 9); }
  if (!no) return; prepara();
  const m = Math.round(plan.sit.length * f); for (let i = 0; i < m; i++) { const [x, z, a, id] = plan.sit[i * 7 % plan.sit.length] || plan.sit[i]; put('paseo', x, height(x, z), z, a + Math.sin(clock * .5 + id) * .25, 0, 0, .5 + .1 * Math.sin(clock * 1.3 + id), id, id % 9); }
  if (h > (G.noc.ski?23:18.3) && h < 30.8) plan.ops.forEach((o, i) => { if (o.pala && h > 23) return; let x = o.x, z = o.z, a = o.a, mix = .5 + .14 * Math.sin(clock * 1.7 + i * 2); if (o.p) { if (!R.guns?.[o.p.id]) return; const L = o.p.len, s = (clock * 1.1 + i * 37) % (L * 2), u = Math.min(o.r.length - 1.01, (s > L ? 2 * L - s : s) / 2), k = Math.floor(u), q = o.r[k], w = o.r[k + 1]; x = q[0] + (w[0] - q[0]) * (u - k); z = q[1] + (w[1] - q[1]) * (u - k); a = Math.atan2(w[0] - q[0], w[1] - q[1]) + (s > L ? Math.PI : 0); mix = .5 + .5 * Math.sin(clock * 4.5 + i); }
    else if (o.pala) { x += Math.sin(clock * .25 + i) * 1.2; mix = .5 + .4 * Math.sin(clock * 3 + i); a += Math.cos(clock * .25 + i) > 0 ? 0 : Math.PI; }
    const y = height(x, z); put('paseo', x, y, z, a, 0, o.p ? 0 : .12, mix, 2 * i, (18 - 6 * i % 12 + 12) % 12); cab.push([x + Math.sin(a) * .05, y + 1.72 * KP, z + Math.cos(a) * .05, o.foco]); }); // chaleco naranja y linterna
  if (plan.ant && h > 19.3 && h < 27) { const p = plan.ant, a = p.pts, t = S.NOC.seg(h) - S.NOC.seg(19.3), T = S.NOC.seg(27) - S.NOC.seg(19.3), Q = 28, sep = 1.3, s0 = t / T * (Math.min(p.len, 60) + Q * sep), ini = Math.max(0, p.len - 60);
    for (let i = 0; i < Q; i++) { const s = ini + s0 - i * sep; if (s < 0 || s > p.len - 2.1 || s < ini) continue; const k = Math.floor(s / 2), u = s / 2 - k, q = a[k], w = a[k + 1], o = Math.sin(s * .22) * .9, dx = (w[0] - q[0]) / 2, dz = (w[1] - q[1]) / 2, x = q[0] + (w[0] - q[0]) * u - dz * o, z = q[1] + (w[1] - q[1]) * u + dx * o, y = height(x, z), c = Math.cos(s * .22); put('ski', x, y, z, Math.atan2(dx, dz) - c * .35, c * .15, Math.atan((height(q[0], q[1]) - height(w[0], w[1])) / 2), .5 - c * .4, i * 5 + 3, i % 9); fue.push([x + .1, y + .42, z]); } }
};

/* ---------- Pisanieves ---------- */
N.maquinas = pon => { M.length = 0; if (!plan || !noche() || G.h > 31.7) return; const start=G.noc.groomStart??19;if(G.h<start)return;const t=seg()-S.NOC.seg(start),duration=S.NOC.seg(31.7)-S.NOC.seg(start);
  for (const q of plan.maq) { const T=q.a[q.a.length-1],f=(t-q.d)/Math.max(1,duration-q.d-.15);if(f<0||f>1)continue;const s=T*clamp(f,0,1); const [x, z] = punto(q.r, q.a, s), [u, v] = punto(q.r, q.a, Math.min(T, s + 1.4)), [i, j] = punto(q.r, q.a, Math.max(0, s - .7)), d = Math.atan2(u - i, v - j), e = .8, sx = Math.sin(d), cz = Math.cos(d); pon(x, z, d, -Math.atan2(height(x + sx * e, z + cz * e) - height(x - sx * e, z - cz * e), 2 * e)); M.push([x, z, sx, cz]); } };

/* ---------- Luz: halos en el mismo montón que las farolas y el humo ---------- */
N.luces = (add, nite, clock, D) => { // D: distancia de la cámara; de lejos los puntos de luz crecen para que se siga viendo quién trabaja
  if (!noche()) return; const k = Math.min(1, nite * 1.2), lj = Math.max(1, Math.min(6, D / 48));
  M.forEach(([x, z, sx, cz], i) => { const y = height(x, z); for (const s of [-1, 1]) add(x + sx * .52 + cz * .2 * s, y + .44, z + cz * .52 - sx * .2 * s, .34 * lj, k * .95, 0, 1); // faros, luz sobre la nieve, rotativo y nieve que levanta
    for (const [d, r, a] of [[1.2, 1, .42], [2.1, 1.7, .3], [3.3, 2.6, .18]]) add(x + sx * d, height(x + sx * d, z + cz * d) + .16, z + cz * d, r * Math.sqrt(lj), k * a, 0, 1); add(x, y + .86, z, (.3 + .22 * Math.max(0, Math.sin(clock * 6 + i * 2))) * lj, k * .8, 1, 1);
    for (let j = 0; j < 4; j++) { const f = (clock * 1.3 + j / 4 + rnd(i)) % 1; add(x - sx * (.7 + f * 1.1), y + .08 + f * .16, z - cz * (.7 + f * 1.1), .25 + f * .6, .26 * (1 - f), 0, .5); } });
  for (const [x, y, z, foco] of cab) { add(x, y, z, .16, k * .9, 0, 1); if (foco) { add(x, y + .5, z, .42 * lj, k * .9, 0, 1); add(x, y + .1, z, 2.6, k * .2, 0, 1); } }
  for (const l of G.lifts) if (!l.ob) for (const [x, z] of [[l.ax, l.az], [l.bx, l.bz]]) add(x, height(x, z) + 1.1, z, .5 * lj, k * .6, 1, 1); // una luz en cada estación
  for (const [x, y, z] of fue) { add(x, y, z, (.26 + .07 * Math.sin(clock * 13 + x * 9)) * Math.min(2.2, lj), k, 1, 1); add(x, y - .25, z, 1.1, k * .22, 1, 1); }
  if (G.h < 27.5) for (const [id, , q] of G.noc.v) { const b = G.blds.find(b => b.id == id); if (!b) continue; const r = (S.BLDS[b.t]?.r || 1.6) + .15, y = height(b.x, b.z); add(b.x, y + .5, b.z, r * 1.9, k * .26, 1, 1); if (b.t == 'hotel' || b.t == 'cafe') continue; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, s = r + .25; add(b.x + Math.sin(a) * s, y + .78 + Math.cos(i * 3.14) * .05, b.z + Math.cos(a) * s, .15, k * .85, 1, 1); } } // guirnaldas en terrazas y restaurantes
};
N.canones = (add, L, nite, clock, br, C, cam) => { // el chorro sale en arco, se abre en niebla y cae sobre la pista; a escala constante, independientemente del zoom
  const g = S.R.guns; if (!g || !S.G.guns) return; const on = L.filter(o => o[5].some(id => g[id] && (o[6]==null || !S.R.gunSecs?.[id] || !!S.R.gunSecs[id][o[6]]))); if (!on.length) return; const n0 = clamp(Math.floor(1700 / on.length), 5, 24), lj = 1, al = Math.min(1, .75 + nite * .25);
  on.forEach(([x, y, z, dx, dz], i) => { const far = false, n = n0, gi = Math.sin(clock * .35 + i * 1.7) * .4, sx = dx * Math.cos(gi) - dz * Math.sin(gi), sz = dz * Math.cos(gi) + dx * Math.sin(gi), e = Math.sqrt(lj); // el cabezal barre de lado a lado
    for (const s of [1, 0]) for (let k = s; k < n; k += 2) { const f = (clock * .3 + k / n + rnd(i)) % 1, q = .25 + f * 7 * e, o = Math.sin(k * 5 + i) * f * .8, v = Math.min(1, f * 12) * (1 - f * f) * al; // primero la sombra de la nube, que le da cuerpo sobre la nieve blanca, y encima el polvo iluminado
      add(x + sx * q - sz * o, y + .1 + (f * 4.6 - f * f * 4.6) * e - (s ? .1 + .45 * f : 0), z + sz * q + sx * o, (.35 + f * 3.6) * lj, v * (s ? .62 : 1), .3, s ? nite > .3 ? .3 : .52 : nite > .3 ? .3 + .8 * (1 - f) * nite : 1.05); }
    if (nite <= .3) add(x, y + .28, z, (.3 + .16 * Math.sin(clock * 5 + i)) * lj, .95, 1, 1); // piloto encendido
    if (nite > .3) { if (i % 2 == 0 || n > 5) add(x + dx * .1, y + .3, z + dz * .1, .36 * Math.max(1, 1), nite * .8, 0, 1); if (!far) add(x + dx * 1.2, y - .2, z + dz * 1.2, 2.2, nite * .2, 0, 1); } }); };
N._d = () => ({ M, cab, fue, plan });
return N;
})();
