// Lo que se ve moverse son los visitantes y los coches de verdad de sim.js, uno a uno y a la misma velocidad que en las cuentas.
// Aquí solo se suavizan los cambios de sitio (bajar de la silla, pasar de una pista a otra) y se añade el paseo de la noche.
window.MOV = (() => {
'use strict';
const S = SIM, { dist, clamp, height } = S, M = { dt: 0, gente: [], coches: [] };
const SALTO = 11;
let G, R, D, cam, cerca, dir = null, K = new Map(), dia = -1, t0 = 0, listo = 0;
M.paso = V => M.dt += V; // lo llama ui.js con el tiempo de movimiento de cada imagen
const lejos = (x, y, z) => { if (listo < 1) return true; const a = x - cam.position.x, b = y - cam.position.y, c = z - cam.position.z, l = Math.hypot(a, b, c); return l > cerca || (a * dir.x + b * dir.y + c * dir.z) / l < .7; }; // aparece y desaparece gente solo donde no se nota
const copia = (g, o) => Object.assign(Object.create(g), { g }, o);
M.fase = l => S.R.lift[l.id].ph;
M.car = (l, i) => S.R.lift[l.id].car[i];

/* ---------- Visitantes ---------- */
const DENTRO = { ride: 1, in: 1, out: 1 }, sinver = g => DENTRO[g.st] || g.oculto > 0 || g.baja > 0; // en la silla los dibuja el remonte; dentro de un edificio o del coche no se ven
function visitantes() {
  for (const [g, e] of K) { e.visto = 0; } for (const g of R.guests) { if (sinver(g)) continue; let e = K.get(g);
    if (!e) { const hx = g.bajo ? g.bajo[0] : 0, hz = g.bajo ? g.bajo[1] : 0; K.set(g, e = copia(g, { hx, hz, gx: g.x, gz: g.z, dir: g.dir })); }
    else { const x = g.x - e.gx, z = g.z - e.gz, d = Math.hypot(x, z); if (d > .35 + D * 42 && d < 45) { e.hx -= x; e.hz -= z; } } // un salto en las cuentas se ve como unos pasos
    // En pista la simulación ya interpola el trazado. Un desplazamiento residual
    // al bajar de la silla o cambiar de pista recortaría la curva en pantalla.
    if (g.st == 'ski') e.hx = e.hz = 0;
    e.gx = g.x; e.gz = g.z; e.visto = 1; const h = Math.hypot(e.hx, e.hz), k = h > .02 ? Math.max(0, h - SALTO * D) / h : 0; e.hx *= k; e.hz *= k; let a = g.dir - e.dir; a = Math.atan2(Math.sin(a), Math.cos(a)); e.dir += a * Math.min(1, D * 9); e.x = g.x + e.hx; e.z = g.z + e.hz; }
  for (const [g, e] of K) if (!e.visto) K.delete(g);
}

/* ---------- Paseo de noche: gente por las calles del pueblo mientras los locales están abiertos ---------- */
let noct = [], molde = [];
function paseo() {
  if (R.guests.length > 20) molde = R.guests.slice(0, 40); const h = G.h; if (h < 17 && noct.length) noct = [];
  const calles = [S.CALLE, S.ATRAS], bares = G.blds.filter(b => !b.ob && S.enPueblo(b)).length, tope = h < 17 || !molde.length ? 0 : Math.min(34, 8 + G.stars * 3 + bares * 3) * (h < 20 ? (h - 17) / 3 : h < 24 ? 1 : clamp(1 - (h - 24) / 2.5, .08, 1));
  for (let k = listo < 1 ? 40 : 1; k-- > 0 && noct.length < Math.floor(tope);) { const c = calles[Math.random() < .7 ? 0 : 1], x = c.a + 2 + Math.random() * (c.b - c.a - 4), l = Math.random() < .5 ? -1 : 1, z = c.at(x) + l * 1.13; if (!lejos(x, height(x, z), z) && Math.random() < .97) continue; noct.push(copia(molde[Math.random() * molde.length | 0], { x, z, c, l, v: (Math.random() < .5 ? -1 : 1) * (2.6 + Math.random() * 2), st: 'walk', gear: false, leave: false, noct: 1, w: 0, dir: 0 })); }
  noct = noct.filter((e, i) => { if (i >= tope && (h > 26 || lejos(e.x, height(e.x, e.z), e.z))) return false;
    if (e.w > 0) { e.w -= D; e.st = 'stop'; return true; } e.st = 'walk'; const x = e.x + e.v * D; if (x < e.c.a + 1 || x > e.c.b - 1) { e.v = -e.v; return true; } if (Math.random() < D * .05) e.w = 1 + Math.random() * 4; // se para a mirar un escaparate
    const z = e.c.at(x) + e.l * 1.13; e.dir = Math.atan2(x - e.x, z - e.z); e.x = x; e.z = z; return true; });
}

/* ---------- Cada imagen ---------- */
M.sigue = (camara, ve) => {
  G = S.G; R = S.R; cam = camara; cerca = ve; D = Math.min(M.dt, .2); M.dt = 0; dir ||= cam.position.clone(); cam.getWorldDirection(dir);
  const salto = M.G != G || M.R != R || Math.abs(G.t - t0) > 6; if (salto || G.day != dia) { if (M.G != G) { noct = []; molde = []; } K = new Map(); M.G = G; M.R = R; dia = G.day; listo = 0; } t0 = G.t; // partida nueva o salto de tiempo: todo en su sitio de golpe
  if (!D && listo && !G.sum) return; // en pausa, todo quieto
  if (G.sum) { M.gente = []; M.coches = []; return; }
  visitantes(); paseo(); listo = 1; M.gente = [...K.values(), ...noct]; M.coches = R.cars;
};
M.cada = f => { for (const e of M.gente) if (!e.noct) f(e); for (const id in S.R.lift) for (const c of S.R.lift[id].car) for (const g of c) f(g); };
M.donde = g => g.st == 'out' || !R || !R.guests.includes(g) ? null : K.get(g) || g; // dónde se ve ahora a un visitante, para seguirlo todo el día
return M;
})();
