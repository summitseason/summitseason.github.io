// Temporada por semanas y noche: cuánto dura cada parte, qué semanas son especiales y quién trabaja y gana de noche. Sin pantalla.
(function (root) {
root.TEMPORADA = (S, h) => { // h: lo que sim.js no publica: { pay, capOf, lv, off }
const { clamp, smooth, dist, BLDS } = S, N = {}, OPEN = 8.5, CLOSE = 17.5; let G, R;
N.SEASON = 5; N.STEP = 30; N.DAY = 114; N.NIGHT = 47; N.VEL = N.DAY/168; N.LAB = 21;
const TRAMO = [[20,22],[30.5,20],[24+OPEN,5]], SKI_TRAMO = [[22,57],[30.5,20],[24+OPEN,5]];
const nightSki=()=>!!(G && !G.sum && (G.h<CLOSE? S.hasNight?.():G.noc?.ski));
const tramos=()=>nightSki()?SKI_TRAMO:TRAMO, dur=()=>nightSki()?82:N.NIGHT;
N.ritmo = t => { if (t < CLOSE) return (CLOSE - OPEN) / N.DAY; let a = CLOSE; for(const [b,s] of tramos()){if(t<b)return (b-a)/s;a=b;} return 2/6; };
N.seg = t => { let a=CLOSE,n=0; for(const [b,s] of tramos()){if(t<=b)return n+Math.max(0,t-a)/(b-a)*s;n+=s;a=b;}return n; };
N.parte = t => t<CLOSE?clamp((t-OPEN)/(CLOSE-OPEN),0,1)*.7:.7+.3*clamp(N.seg(t)/dur(),0,1);
N.vel = () => !G || G.sum || G.h<CLOSE?N.VEL:dur()/72;
N.mult = v => [0,1,2,4][v] || 0; // 1x = 20 min, 2x = 10 min, modo 3 = 5 min
N.esNoche = () => !G.sum && G.h >= CLOSE;

/* ---------- Semanas con carácter ---------- */
// f: gente que viene; ap: ambiente de noche; fam: vienen familias; ant: bajada de antorchas
const X = { ini: { n: 'Apertura', d: 'La gente va llegando poco a poco.', f: .85, ap: .8 }, nav: { n: 'Navidad', d: 'Viene muchísima gente y el pueblo se llena.', f: 1.45, ap: 1.3 }, fin: { n: 'Fin de año', d: 'La semana más fuerte. De noche hay bajada de antorchas.', f: 1.6, ap: 1.7, ant: 1 },
  ene: { n: 'Enero tranquilo', d: 'Menos gente y menos colas. Buen momento para poner la estación a punto.', f: .8, ap: .8 }, feb: { n: 'Vacaciones de febrero', d: 'Llegan familias con muchos debutantes.', f: 1.38, ap: 1.1, fam: 1, ant: 1 }, pri: { n: 'Nieve de primavera', d: 'Viene algo menos de gente, pero se queda más en las terrazas.', f: .92, ap: 1.4 }, cie: { n: 'Cierre de temporada', d: 'Última semana, con fiesta de despedida en el pueblo.', f: .95, ap: 1.7, ant: 1 },
  inv: { n: 'Vacaciones de invierno', d: 'Llegan familias con muchos debutantes.', f: 1.45, ap: 1.2, fam: 1, ant: 1 }, ago: { n: 'Agosto tranquilo', d: 'Menos gente y menos colas. Buen momento para poner la estación a punto.', f: .82, ap: .8 } }, NADA = { n: '', d: '', f: 1, ap: 1 };
const CAL = { norte: ['nav','ene','feb','pri','cie'], sur: ['ini','inv','ago','pri','cie'] };
S.semana = (d = G.day) => X[CAL[S.MAP.sur ? 'sur' : 'norte'][clamp(d, 0, N.SEASON - 1)]] || NADA;
S.semanas = () => Array.from({ length: N.SEASON }, (_, i) => S.semana(i));
S.estrena = (d = G.day) => { const w = S.semana(d); return w.n && (!d || S.semana(d - 1) != w) ? w : null; }; // la semana especial que empieza hoy

/* ---------- Partidas guardadas ---------- */
N.start = (g,r) => { G=g;R=r;if(g.fin.noche==null)g.fin.noche=0;if(g.cal==N.SEASON)return;
  const old=g.cal||24,k=N.SEASON/old,w=d=>clamp(Math.floor(d*k),0,N.SEASON-1),d0=g.day;
  g.cal=N.SEASON;for(const q of g.hist||[])q.d=w(q.d);if(g.sum)return;
  g.day=w(d0);g.evDay=Math.max(g.day+1,w(g.evDay||0));if(g.ad)g.ad.left=Math.max(1,Math.ceil(g.ad.left*k));
  const o=g.ret?.s?.[1];if(o){const v={aforo:g.vt|0,negocio:Math.max(0,g.nt|0),todo:o.x||0}[o.k];if(v!=null)o.n=Math.max(v+1,Math.round(v+(o.n-v)*k));}
};

/* ---------- La noche ---------- */
// Quién sigue abierto: [parte de la gente que pasa por allí, gasto por persona]
const LOCAL = N.LOCAL = { cafe: [.3, 9], restaurante: [.5, 26], terraza: [.6, 16], spa: [.2, 34], hotel: [.35, 12] };
N.pueblo = b => S.enPueblo ? S.enPueblo(b) : dist(b.x, b.z, S.HUB.x, S.HUB.z) < 70;
N.anochece = () => { // al cerrar los remontes: reparte a la gente y calcula lo que se irá ingresando hasta la madrugada
  const w = S.semana(), abre = G.blds.filter(b => LOCAL[b.t] && !b.ob), hot = G.blds.filter(b => BLDS[b.t]?.beds && !b.ob), camas = hot.reduce((a, b) => a + BLDS[b.t].beds * (h.lv(b).cap || 1), 0), km = S.totalLen(), occ = clamp(G.rep / 80, .2, 1) * clamp(km / 600, .2, 1) * clamp(.75 + w.f * .25, .8, 1.15), duermen = km ? Math.round(camas * Math.min(1, occ)) : 0;
  const gente = Math.round(((G.today | 0) * .42 + duermen) * w.ap * (.6 + G.rep / 125) * (1 + .4 * (S.ambiente ? S.ambiente() : 0))), n = {}; for (const b of abre) n[b.t] = (n[b.t] || 0) + 1;
  const v = []; let tot = 0; for (const b of abre) { const [q, e] = LOCAL[b.t], cap = b.t == 'hotel' ? BLDS.hotel.beds : h.capOf(b), sitio = N.pueblo(b) ? 1 : hot.some(o => o != b && dist(o.x, o.z, b.x, b.z) < 40) ? .6 : .15, p = Math.min(cap * 2.2, gente * q / n[b.t]) * sitio; if (p >= 1) { v.push([b.id, Math.round(p * e), Math.round(p)]); tot += p; } }
  const mec = [...G.lifts].filter(l => !h.off(l) && l.cond < .97).sort((a, b) => a.cond - b.cond).slice(0, Math.min(6, (G.staff.mec || 0) * 2)).map(l => l.id);
  G.noc = { g: gente, v, h: duermen * 60, m: Math.round(gente * 3 * (G.vil - 1)), mec, pis: [] }; };
const cobro = t => smooth((t - 17.8) / 7.2);
N.cobra = (a, b) => { const q = G.noc; if (!q || G.sum) return; const f0 = cobro(a), f1 = cobro(b), va = t => Math.round(t * f1) - Math.round(t * f0); if (f1 <= f0) return; for (const [id, e] of q.v) { const n = va(e); if (!n) continue; h.pay(n, 'noche'); const o = G.blds.find(o => o.id == id); if (o) o.earn = (o.earn | 0) + n; } if (q.h) h.pay(va(q.h), 'hotel'); if (q.m) h.pay(va(q.m), 'noche'); };
let k0 = -1; N.tick = (a, b) => { const k = Math.floor(b * 4); if (k == k0) return; k0 = k; N.cobra(Math.floor(a * 4) / 4, k / 4); }; // cada cuarto de hora
return N; };
})(typeof window != 'undefined' ? window : globalThis);
if (typeof module != 'undefined') module.exports = globalThis.TEMPORADA;
