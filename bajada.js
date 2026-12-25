// La bajada: física, cámara, huellas, nieve que salta, sonido y mandos cuando el jugador esquía una pista.
'use strict';
window.BAJADA = (() => {
const T = THREE, S = SIM, V = VIEW, L10 = LANG, tx = L10.tx, clamp = S.clamp, dist = S.dist, $ = id => document.getElementById(id), K = .24, B = {}; // K: unidades por metro de persona
const touch = matchMedia('(pointer:coarse)').matches; let m = null, H = {}, rig = null, seen = -1;
const pref = (() => { try { return JSON.parse(localStorage.getItem('estacion-bajada')) || { detras: true }; } catch { return { detras: true }; } })(), save = () => { try { localStorage.setItem('estacion-bajada', JSON.stringify(pref)); } catch { } };
const FACT = 11; // km/h que marca el velocímetro por cada unidad por segundo

/* ---------- Huellas ---------- */
// Surcos con relieve: un lado en sombra y el otro al sol. Anillo de muestras: en cada paso solo se sube a la gráfica lo nuevo.
const TN = 420, TV = 4; let tr = null;
function tracks() {
  if (tr) return; const g = new T.BufferGeometry(), ix = [], at = (n, k) => { const a = new T.BufferAttribute(new Float32Array(TN * TV * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }, pos = at('position', 3), dat = at('dat', 4), lado = at('lado', 2);
  for (let i = 0; i < TN; i++) { const n = (i + 1) % TN; for (const o of [0, 2]) { const a = i * TV + o, b = n * TV + o; ix.push(a, a + 1, b, a + 1, b + 1, b); } } g.setIndex(ix);
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { lum: { value: 1 }, sol: { value: new T.Vector3(0, 1, 0) }, cab: { value: 0 } },
    vertexShader: 'attribute vec4 dat;attribute vec2 lado;uniform float cab;varying vec3 v;varying vec2 l;void main(){float e=cab-dat.y;v=vec3(dat.x,dat.z*(1.-smoothstep(' + (TN - 130) + '.,' + (TN - 8) + '.,e)),dat.w);l=lado;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float lum;uniform vec3 sol;varying vec3 v;varying vec2 l;void main(){float u=v.x,a=abs(u),h=mix(.5,sign(u)*.5+.5,1.),s=dot(normalize(l+1e-5),normalize(sol.xz+1e-5))*(1.-sol.y*.45);float pared=smoothstep(.18,.5,a)*(1.-smoothstep(.55,.8,a)),labio=smoothstep(.62,.8,a)*(1.-smoothstep(.86,1.,a)),fondo=1.-smoothstep(.3,.6,a);float luz=-sign(u)*s;float osc=fondo*.3+pared*clamp(.42-luz*.6,0.,.95),cla=pared*clamp(luz*.7,0.,.6)+labio*(.35+.35*max(0.,-luz*-1.));float al=max(osc,cla)*v.y*v.z;vec3 c=mix(vec3(.36,.45,.58),vec3(.97,.98,1.),cla/(osc+cla+.001));gl_FragColor=vec4(c*lum,al);}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.onAfterRender = () => { tr.all = false; tr.lo = tr.hi = 0; }; V.scene.add(mesh); tr = { g, mesh, pos, dat, lado, n: 0, x: 1e9, z: 0, lo: 0, hi: 0, all: true };
}
function borra() { if (!tr) return; tr.dat.array.fill(0); tr.n = 0; tr.x = 1e9; tr.all = true; }
function slot(i, off) { const t = tr, tabla = pref.tabla, dir = m.dir + m.yaw * .8, px = Math.cos(dir), pz = -Math.sin(dir), e = Math.abs(m.edge), w = ((tabla ? .017 : .0125) + e * .004 + (m.skid || 0) * .035 + (m.off ? .006 : 0)) * 1.5, a = off ? 0 : .5 + e * .35 + (m.off ? .15 : 0);
  [0, 1].forEach(k => { const s = tabla ? k * 1e-4 : (k ? -.03 : .03); for (const [j, u] of [[0, -1], [1, 1]]) { const v = i * TV + k * 2 + j, o = s + u * w, x = m.x + px * o, z = m.z + pz * o; t.pos.setXYZ(v, x, V.ground(x, z) + .004, z); t.dat.setXYZW(v, u, t.n, tabla && k ? 0 : a, 1); t.lado.setXY(v, px, pz); } }); }
function mark(on) {
  const t = tr; if (dist(t.x, t.z, m.x, m.z) < .06) return; t.x = m.x; t.z = m.z; const i = t.n % TN; slot(i, !on); t.n++; slot(t.n % TN, true); // la siguiente queda apagada: corta la unión con la más vieja
  if (i + 2 > TN) t.all = true; if (t.hi <= t.lo) { t.lo = i; t.hi = i + 2; } else { t.lo = Math.min(t.lo, i); t.hi = Math.max(t.hi, i + 2); }
}
function sube() { const t = tr; if (!t || !t.all && t.hi <= t.lo) return; for (const a of [t.pos, t.dat, t.lado]) { a.updateRange.offset = t.all ? 0 : t.lo * TV * a.itemSize; a.updateRange.count = t.all ? -1 : (t.hi - t.lo) * TV * a.itemSize; a.needsUpdate = true; } t.mesh.material.uniforms.cab.value = t.n; }

/* ---------- Nieve que salta ---------- */
const parts = [], PM = touch ? 260 : 620;
const puff = (x, y, z, vx, vy, vz, s, a, life) => { if (parts.length >= PM) parts.shift(); parts.push([x, y, z, vx, vy, vz, s, a, life, life, .84 + Math.random() * .16]); };
V.extra.push((add, br) => { for (const p of parts) { const f = p[8] / p[9]; add(p[0], p[1], p[2], p[6] * (1.9 - f), p[7] * f, 0, p[10] * br); } });
function spray(dt) {
  for (let i = parts.length; i--;) { const p = parts[i]; p[8] -= dt; if (p[8] <= 0) { parts.splice(i, 1); continue; } p[4] -= 2.6 * dt; const d = 1 - 1.6 * dt; p[3] *= d; p[5] *= d; p[0] += p[3] * dt; p[1] = Math.max(V.ground(p[0], p[2]) + .01, p[1] + p[4] * dt); p[2] += p[5] * dt; }
  if (!m) return; if (m.v > 2.4) { m.vt = (m.vt || 0) + dt * (m.v - 1.6) * (touch ? 5 : 11); const c = Math.cos(m.look), s = Math.sin(m.look); while (m.vt > 1) { m.vt--; const f = .5 + Math.random() * 3.4, l = (Math.random() - .5) * 2.6, x = m.x + s * f + c * l, z = m.z + c * f - s * l; puff(x, V.ground(x, z) + .02 + Math.random() * Math.random() * .5, z, c * .5 - s * .3, .25, -s * .5 - c * .3, .012 + Math.random() * .016, .5, .35 + Math.random() * .4); } } // nieve suelta que el viento levanta: da la medida de la velocidad
  if (m.air > 0 || m.v < .6) return; const s = Math.sin(m.dir), c = Math.cos(m.dir), e = m.edge, soft = m.off ? 1 : .45; let n = m.v * (Math.abs(e) * 52 * (soft + .4) + (m.skid || 0) * 60 + (m.off ? 13 : 1.2)) * dt * (touch ? .75 : 1); m.acc = (m.acc || 0) + n;
  while (m.acc > 1) { m.acc--; const o = Math.sign(e || Math.random() - .5), r = Math.random, bk = (r() - .75) * .22, side = o * (.05 + r() * .05), k = m.v * (.12 + r() * .3) * (.35 + Math.abs(e)); puff(m.x + s * bk + c * side, m.y + .015, m.z + c * bk - s * side, s * m.v * (.25 + r() * .35) + c * o * k, .15 + r() * (.5 + Math.abs(e) * .9 + (m.skid || 0) * .8), c * m.v * (.25 + r() * .35) - s * o * k, .04 + r() * .09 + (m.off ? .04 : 0), .3 + r() * .35, .35 + r() * .5); }
}

/* ---------- Sonido ---------- */
let snd = null; function sound(on) {
  const ac = B.audio && B.audio(); if (!ac || !on || !m) { if (snd) { snd.w.gain.setTargetAtTime(0, snd.ac.currentTime, .1); snd.s.gain.setTargetAtTime(0, snd.ac.currentTime, .05); } return; }
  if (!snd) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { p = p * .6 + (Math.random() * 2 - 1) * .4; d[i] = p; } const line = (type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k).connect(g).connect(ac.destination); n.start(); return [g.gain && g, k]; }; const [w, wf] = line('bandpass', 420, .6), [s, sf] = line('bandpass', 2600, .5); snd = { ac, w, wf, s, sf }; }
  const t = ac.currentTime; snd.w.gain.setTargetAtTime(Math.min(.5, m.v * m.v * .0055), t, .12); snd.wf.frequency.setTargetAtTime(260 + m.v * 75, t, .15); snd.sf.frequency.setTargetAtTime(m.off ? 900 : 1700 + Math.abs(m.edge) * 1500 + m.v * 90, t, .06); snd.s.gain.setTargetAtTime(m.air > 0 ? 0 : Math.min(.4, m.v * (.007 + Math.abs(m.edge) * .035 + (m.skid || 0) * .05 + (m.off ? .015 : 0))), t, .05);
}

/* ---------- Mandos ---------- */
const keys = {}, K1 = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowUp: 'u', KeyW: 'u' };
addEventListener('keydown', e => { if (!m) return; if (K1[e.code]) { keys[K1[e.code]] = 1; e.preventDefault(); } else if (e.code == 'KeyC' && !e.repeat) view(); else if (e.code == 'Escape') end(); }); addEventListener('keyup', e => { if (K1[e.code]) keys[K1[e.code]] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let pad = null; const PAD = 56;
$('kpad').onpointerdown = e => { if (pad) return; e.target.setPointerCapture(e.pointerId); pad = { id: e.pointerId, x: e.clientX, y: e.clientY, s: 0, b: 0 }; $('knob').classList.remove('freno'); const k = $('knob'); pad.r = clamp(innerWidth - e.clientX - 12, 26, PAD); pad.l = clamp(e.clientX - 12, 26, PAD); pad.d = clamp(innerHeight - e.clientY - 14, 40, 80); /* junto a un borde hace falta menos recorrido */ k.classList.remove('quieto'); k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; k.firstElementChild.style.transform = ''; };
function reposo() { const k = $('knob'); k.hidden = !touch; k.classList.add('quieto'); k.classList.remove('freno'); k.style.left = pref.izq ? '112px' : 'calc(100% - 112px)'; k.style.top = 'calc(100% - 128px - env(safe-area-inset-bottom))'; k.firstElementChild.style.transform = ''; } // sin dedo, el control espera a la vista en su lado
$('kpad').onpointermove = e => { if (!pad || e.pointerId != pad.id) return; let d = e.clientX - pad.x, R = d > 0 ? pad.r : pad.l; d /= R; if (Math.abs(d) > 1) { pad.x = e.clientX - Math.sign(d) * R; d = Math.sign(d); $('knob').style.left = pad.x + 'px'; } // el centro sigue al dedo: cambiar de lado responde al momento
  pad.s = Math.sign(d) * Math.pow(Math.max(0, Math.abs(d) - .06) / .94, 1.3); const y = e.clientY - pad.y; if (y < 0) pad.y = e.clientY; pad.b = clamp((y / pad.d - .42) / .58, 0, 1); $('knob').classList.toggle('freno', pad.b > .1); $('knob').firstElementChild.style.transform = `translate(${d * R}px,${clamp(y, 0, pad.d)}px)`; };
$('kpad').onpointerup = $('kpad').onpointercancel = e => { if (pad && e.pointerId == pad.id) { pad = null; reposo(); } };
$('kb').onpointerdown = e => { keys.b = 1; e.currentTarget.setPointerCapture(e.pointerId); }; $('kb').onpointerup = $('kb').onpointercancel = () => keys.b = 0;
$('kx').onclick = () => end(); $('kv').onclick = () => view(); $('kt').onclick = () => { pref.tabla = !pref.tabla; save(); gear(); }; $('km').onclick = () => { pref.izq = !pref.izq; save(); lado(); }; $('kagain').onclick = () => { const p = m.p; start(p, true); }; $('kback').onclick = () => end();
function view() { pref.detras = !pref.detras; save(); m.cut = true; gear(); }
function lado() { $('ski').classList.toggle('izq', !!pref.izq); $('km').textContent = tx(pref.izq ? 'Pasar el control a la derecha' : 'Pasar el control a la izquierda'); if (!pad) reposo(); }
function gear() { m.board = pref.tabla; $('kt').textContent = tx(pref.tabla ? 'Cambiar a esquís' : 'Cambiar a snowboard'); $('kv').textContent = tx(pref.detras ? 'Ver en primera persona' : 'Ver desde atrás'); // los botones dicen lo que hacen
  borra(); }

/* ---------- Principio y final ---------- */
function start(p, again) {
  const k = Math.min(2, p.pts.length >> 2), a = p.pts[k], b = p.pts[Math.min(k + 2, p.pts.length - 1)], d = Math.atan2(b[0] - a[0], b[1] - a[1]); if (!again) H.begin(); m = V.ride = { p, x: a[0], z: a[1], y: V.ground(a[0], a[1]), vy: 0, dir: d, look: d, v: 1.4, lean: 0, edge: 0, t: 0, top: 0, stop: 0, fall: 0, air: 0, at: k, cut: true, pit: 0, wait: .9, jump: 0, yaw: 0, roll: 0, skid: 0, tuck: 0, recto: 0, cy: null }; parts.length = 0; tracks(); tr.mesh.visible = true; borra(); seen = -1; gear(); $('ski').hidden = false; $('kend').hidden = true; $('kpad').hidden = $('km').hidden = !touch; $('kb').hidden = true; pad = null; lado(); $('kguide').hidden = false; $('kguide').textContent = tx(touch ? 'Desliza el pulgar a los lados para girar y hacia abajo para frenar' : 'Flechas o A y D para girar, abajo para frenar, C cambia la vista'); for (const id of ['kv', 'kt', 'kx']) $(id).hidden = false;
  const D = S.DIFF[p.diff]; $('kname').textContent = p.name; $('kdot').style.background = ['#1c8a4c', '#1f63c4', '#c3252f', '#101114'][p.diff]; void D; V.near(true);
}
function end() { if (!m) return; const q = m; m = V.ride = null; sound(false); parts.length = 0; if (tr) tr.mesh.visible = false; if (rig) rig.visible = false; $('ski').hidden = true; V.near(false); pad = null; for (const k in keys) keys[k] = 0; H.end(q); }
function finish(done) { if (m.done) return; m.done = done ? 1 : 2; const r = done ? H.finish(m) : {}; pad = null; $('knob').hidden = $('km').hidden = $('kpad').hidden = $('kb').hidden = $('kv').hidden = $('kt').hidden = $('kx').hidden = $('kguide').hidden = true; $('kend').hidden = false; $('ktitle').textContent = done ? r.rec ? tx('Nuevo récord') : tx('Bajada completa') : tx('Te has parado'); $('kres').innerHTML = done ? `<div><dt>${tx('Tiempo')}</dt><dd>${H.dec(m.t)} s</dd></div><div><dt>${tx('Punta')}</dt><dd>${Math.round(m.top * FACT)} km/h</dd></div><div><dt>${tx('Mejor tiempo')}</dt><dd>${H.dec(r.best)} s</dd></div>` : ''; }

/* ---------- Física ---------- */
let postes = [], postesT = 0; // las torres casi no cambian: se leen al empezar y cada pocos segundos
function solid(x, z) { for (const t of V.treesNear(x, z)) if (dist(t.x, t.z, x, z) < .15) return [t.x, t.z]; for (const q of postes) if (Math.abs(q[0] - x) < .16 && Math.abs(q[2] - z) < .16) return [q[0], q[2]]; for (const b of S.G.blds) { const r = (S.BLDS[b.t]?.r || 1) * .7; if (dist(b.x, b.z, x, z) < r) return [b.x, b.z]; } return null; }
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)); // igual a 30, 60 o 120 imágenes por segundo
// El schuss debe ser una elección de trazado sostenida, no la reacción a dejar de girar medio segundo.
const SCHUSS = 3;
function postura(q, steer, dt) {
  const recto = Math.abs(steer) < .12 && !q.brake && !q.off && q.air <= 0 && q.fall <= 0 && !q.done && q.v > 2.6;
  q.recto = recto ? Math.min(SCHUSS + 1, q.recto + dt) : 0;
  const agachado = q.recto >= SCHUSS;
  q.tuck = ease(q.tuck, agachado ? 1 : 0, agachado ? 1.8 : 6, dt);
}
function step(dt) {
  if (!m) return; const q = m; let steer = pad ? pad.s : (keys.r ? 1 : 0) - (keys.l ? 1 : 0); if (q.done) steer = 0; const fr = q.done || keys.b ? 1 : pad ? pad.b : 0; q.brake = fr > .1; if (--postesT < 0) { postesT = 180; postes = V.posts(); }
  if (q.wait > 0) { q.wait -= dt; q.v = 1.2; } if (!q.done) q.t += dt;
  if (q.fall > 0) { q.fall -= dt; q.v *= 1 - 3 * dt; q.lean = ease(q.lean, 1.25, 7, dt); if (q.fall <= 0) q.v = 1; } else q.lean = ease(q.lean, q.edge * clamp(.3 + q.v * .13, 0, 1), 9, dt);
  q.edge = ease(q.edge, q.fall > 0 ? 0 : steer, pad ? 12 : 6, dt); postura(q, steer, dt); q.skid = ease(q.skid, q.air > 0 ? 0 : fr * clamp(q.v * .6, 0, 1), 9, dt); q.lado = q.skid < .05 ? (q.edge > 0 ? -1 : 1) : q.lado || 1; q.yaw = q.skid * q.lado * (pref.tabla ? .5 : 1.05) - q.edge * .1; const pts = q.p.pts;
  // giro: a más velocidad, curva más abierta
  if (q.air <= 0) q.dir -= q.edge * dt * 3.0 / (1 + q.v * .075) * Math.min(1, .35 + q.v * .5); q.look = ease(q.look, q.dir, pref.detras ? 3.6 : 9, dt);
  const sn = Math.sin(q.dir), cs = Math.cos(q.dir), e = .55, sl = (V.ground(q.x - sn * e, q.z - cs * e) - V.ground(q.x + sn * e, q.z + cs * e)) / (2 * e); q.pit = ease(q.pit, Math.atan(sl), 8, dt); const cx = Math.cos(q.dir + q.yaw), cz = -Math.sin(q.dir + q.yaw), tr0 = (V.ground(q.x + cx * .3, q.z + cz * .3) - V.ground(q.x - cx * .3, q.z - cz * .3)) / .6; q.roll = ease(q.roll, q.fall > 0 ? 1.25 : Math.atan(tr0) * .9 - (pref.tabla ? q.lean * .3 : q.lean * .08), 10, dt);
  let on = 99, at = q.at; for (let i = Math.max(0, q.at - 6); i < Math.min(pts.length, q.at + 14); i++) { const d = dist(pts[i][0], pts[i][1], q.x, q.z); if (d < on) { on = d; at = i; } } q.at = at; q.away = on; if (Math.abs(steer) < .06 && q.air <= 0 && q.v > .8 && on < 3) { const a = pts[at], b = pts[Math.min(at + 2, pts.length - 1)]; let d = Math.atan2(b[0] - a[0], b[1] - a[1]) - q.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.2) q.dir += d * dt * .8; } // con las manos quietas los esquís buscan la línea de la pista
  let any = on/(S.widthAt?.(q.p,at)??(q.p.wide?1.35:1)); if (any > 1.6) for (const p of S.G.pistes) if (p != q.p && !p.ob) for (let i = 1; i < p.pts.length; i++) { const d = S.segDist(q.x,q.z,...p.pts[i-1],...p.pts[i])/(S.widthAt?.(p,i-.5)??(p.wide?1.35:1)); if (d < any) any = d; } q.off = any > 1.75;
  if (q.air <= 0) { const drag = .1 + (.056 - q.tuck * .016) * q.v * q.v + Math.abs(q.edge) * q.v * .13 + (q.off ? q.v * .34 : 0) + fr * (4.8 + q.v * .65); q.v += (Math.sin(Math.atan(sl)) * 9 - drag + ((keys.u || q.v < 1.3) && !q.brake ? Math.max(0, 1.8 - q.v) * 3 : 0)) * dt; } q.v = clamp(q.v, 0, 13); q.top = Math.max(q.top, q.v);
  q.x = clamp(q.x + sn * q.v * dt, -S.HALF + 10, S.HALF - 10); q.z = clamp(q.z + cs * q.v * dt, S.Z0 + 10, S.Z1 - 10);
  // vuelo en los cambios de rasante
  const gy=V.ground(q.x,q.z),was=q.air;
  // Contact follows the actual terrain. Only a genuine convex crest or a built jump launches the skier.
  const behind=V.ground(q.x-sn*.8,q.z-cs*.8), ahead=V.ground(q.x+sn*.8,q.z+cs*.8);
  const crest=(gy-behind)/.8-(ahead-gy)/.8;
  const launch=(q.v>2.5&&S.DEP?.jumpAt(q.x,q.z,q.dir)) || (crest>.42 && q.v>5.5 && (gy-behind)/.8>-.12);
  if(!was && launch && (q.cool||0)<=0){q.air=dt;q.vy=Math.min(2.4,Math.max(.7,q.v*Math.max(.12,(gy-behind)/.8)));q.y=gy+.015;q.cool=.8;}
  else if(was){q.vy-=5.2*dt;q.y+=q.vy*dt;if(q.y<=gy+.015){q.y=gy;q.air=0;q.vy=0;q.bump=Math.min(.35,was*.5);q.jump=Math.max(q.jump,was);}else q.air+=dt;}
  else {q.y=gy;q.vy=0;q.air=0;}
  q.cool=Math.max(0,(q.cool||0)-dt);q.bump=(q.bump||0)*Math.max(0,1-5*dt);
  if (!q.fall || q.fall <= 0) { const h = q.air > .35 ? null : solid(q.x, q.z); if (h) { q.fall = 1.4; const rx = Math.cos(q.dir), rz = -Math.sin(q.dir), c = pts[q.at], s = Math.sign((q.x - h[0]) * rx + (q.z - h[1]) * rz + ((c[0] - h[0]) * rx + (c[1] - h[1]) * rz) * .6) || 1, r = dist(q.x, q.z, ...h) + .2; q.x = h[0] + rx * s * r; q.z = h[1] + rz * s * r; q.v = .2; /* se levanta al lado del obstáculo, hacia la pista, para no volver a chocar */ q.cutsfx = 1; H.bad(); for (let i = 0; i < 30; i++) puff(q.x, q.y + .1, q.z, (Math.random() - .5) * 1.6, Math.random(), (Math.random() - .5) * 1.6, .1, .5, .8); } }
  mark(q.air <= 0); spray(dt); sound(!q.done);
  const hud = Math.round(q.v * FACT); if (hud != seen) { seen = hud; $('kmh').textContent = hud; } $('kbar').style.transform = `scaleX(${clamp(q.at / (pts.length - 2), 0, 1).toFixed(3)})`; $('ktime').textContent = H.dec(q.t) + ' s'; const g = $('kguide'); if (q.t > 9 && !$('km').hidden) $('km').hidden = true; if (!q.done) { if (q.t > 6 && !q.off || pad && q.t > 3) g.hidden = true; if (q.away > 4) { g.hidden = false; g.textContent = tx('Te sales de la pista: vuelve a las balizas'); } }
  const last = pts[pts.length - 1]; if (!q.done && (q.at >= pts.length - 2 || dist(last[0], last[1], q.x, q.z) < 1.6)) finish(true); if (!q.done && q.v < .3 && q.t > 4) { q.stop += dt; if (q.stop > 4) finish(false); } else q.stop = 0;
}

/* ---------- Cámara ---------- */
const p1 = new T.Vector3(), look = new T.Vector3();
// lo propio se pinta lo último y por encima: la nieve no se come las puntas
function mkRig() { rig = new T.Group(); rig.m = [0, 1].map(k => { const q = V.person(k ? 'tabla' : 'ski', true), mt = GENTE.materialHeroe(V.ruido); mt.transparent = true; q.material = mt; q.receiveShadow = false; q.renderOrder = 10; q.onBeforeRender = r => { r.state.buffers.depth.setMask(true); r.clearDepth(); }; rig.add(q); return q; }); V.scene.add(rig); }
B.camera = (cam, dt, clock) => {
  const q = m, first = !pref.detras, sx = Math.sin(q.look), cz = Math.cos(q.look), speed = clamp(q.v / 8, 0, 1.2), port = cam.aspect < .8, snap = q.cut || q.cy === null; if (!rig) mkRig(); sube();
  const l = q.lean, W = GENTE.pesos.value, giro = Math.abs(l) > 1 ? 1 : Math.abs(l), rest = 1 - giro; W.set(l < 0 ? giro : 0, l > 0 ? giro : 0, rest * Math.max(q.tuck, q.skid * .35, clamp((q.bump || 0) * 1.4, 0, .9)));
  const fov = (first ? port ? 82 : 64 : port ? 62 : 48) + speed * (first ? 13 : 16); cam.fov = snap ? fov : ease(cam.fov, fov, 3, dt); cam.near = .035; const sh = q.air > 0 ? 0 : speed * speed * .0009 * (q.off ? 2.2 : 1), h1 = Math.sin(clock * 37) * sh + Math.sin(clock * 23.3) * sh * .6, h2 = Math.sin(clock * 31) * sh;
  q.cy = snap ? q.y : ease(q.cy, q.y, first ? 10 : 9, dt); q.cp = snap ? q.pit : ease(q.cp, q.pit, first ? 5 : 3.2, dt); q.cl = snap ? 0 : ease(q.cl, q.lean, 5, dt); cam.up.set(0, 1, 0);
  if (first) { // ojos: las rodillas amortiguan y el cuerpo entra en la curva
    const e = (1.42 - q.tuck * .2 - giro * .07) * K - (q.bump || 0) * .05, lat = -q.cl * .06; cam.position.set(q.x + cz * lat + h2, Math.max(V.ground(q.x,q.z)+.22,q.cy + e + h1), q.z - sx * lat); const pit = -q.cp * .9 - (port ? .16 : .12) + (q.fall > 0 ? .4 : 0); look.set(sx * Math.cos(pit), Math.sin(pit), cz * Math.cos(pit)); cam.lookAt(p1.copy(cam.position).add(look)); cam.rotateZ(q.cl * (q.fall > 0 ? .45 : .12));
    rig.visible = q.fall <= 0; rig.position.set(q.x, q.cy, q.z); rig.rotation.set(q.pit, q.dir + q.yaw * .6, q.roll * .5, 'YXZ'); rig.m.forEach((g, i) => { g.visible = i == (pref.tabla ? 1 : 0); g.position.set(0, 0, (pref.tabla ? .6 : .42) * K); });
  } else { // desde atrás, baja y cerca; con la velocidad se abre el ángulo y el esquiador se aleja un poco
    rig.visible = false; const D = (port ? 1.42 : 1.3) + speed * .16, side = q.cl * .16, bx = q.x - sx * D + cz * side, bz = q.z - cz * D - sx * side, tp = Math.tan(q.cp), y = Math.max(V.ground(bx, bz) + .3, q.cy + D * clamp(tp, -.2, .7) * .8 + .42); q.by = snap ? y : ease(q.by, y, 9, dt); cam.position.set(bx + h2, q.by + h1, bz); cam.lookAt(q.x + sx * 2.6, q.cy + (port ? .34 : .3) - tp * 2.6, q.z + cz * 2.6); cam.rotateZ(q.cl * .075); }
  q.cut = false; cam.updateProjectionMatrix();
};
B.lum = (v, sol) => { if (tr) { const u = tr.mesh.material.uniforms; u.lum.value = v; if (sol) u.sol.value.copy(sol); } };
Object.assign(B, { start, step, end, init: h => H = h });
Object.defineProperties(B, { on: { get: () => !!m }, first: { get: () => !pref.detras } });
return B;
})();
