// La bajada: física, cámara, huellas, nieve que salta, sonido y mandos cuando el jugador esquía una pista.
'use strict';
window.BAJADA = (() => {
const T = THREE, S = SIM, V = VIEW, L10 = LANG, tx = L10.tx, clamp = S.clamp, dist = S.dist, $ = id => document.getElementById(id), K = .24, B = {}; // K: unidades por metro de persona
const touch = matchMedia('(pointer:coarse)').matches; let m = null, H = {}, rig = null, seen = -1;
const pref = (() => { try { return JSON.parse(localStorage.getItem('estacion-bajada')) || { detras: true }; } catch { return { detras: true }; } })(), save = () => { try { localStorage.setItem('estacion-bajada', JSON.stringify(pref)); } catch { } };
const FACT = 11; // km/h que marca el velocímetro por cada unidad por segundo

/* ---------- Huellas ---------- */
const TN = 420; let tr = null;
function tracks() { // dos surcos que se van borrando por detrás
  if (tr) return; const g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(TN * 4 * 3), 3)); g.setAttribute('al', new T.BufferAttribute(new Float32Array(TN * 4), 1)); for (let i = 0; i < TN - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } g.setIndex(ix);
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { lum: { value: 1 } }, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float lum;varying float a;void main(){gl_FragColor=vec4(vec3(.36,.47,.62)*lum,a);\n#include <encodings_fragment>\n}' })); mesh.frustumCulled = false; mesh.renderOrder = 3; V.scene.add(mesh); tr = { g, mesh, l: [] };
}
function mark(on) {
  const l = tr.l, q = l[l.length - 1]; if (q && dist(q.x, q.z, m.x, m.z) < .055) return; const px = Math.cos(m.dir), pz = -Math.sin(m.dir), w = .006 + Math.abs(m.edge) * .012 + (m.brake ? .02 : 0) + (m.off ? .012 : 0); l.push({ x: m.x, z: m.z, px, pz, w, on, a: .28 + Math.abs(m.edge) * .35 + (m.off ? .15 : 0) }); if (l.length > TN) l.shift();
  const P = tr.g.attributes.position, A = tr.g.attributes.al; let k = 0; const gap = pref.tabla ? [0, 0] : [.028, -.028];
  for (let i = 0; i < TN; i++) { const c = l[Math.min(i, l.length - 1)], al = i < l.length && c.on ? c.a * Math.min(1, i / 60) : 0; for (const s of gap) for (const e of [-1, 1]) { const W = c.w * (pref.tabla ? 2.4 : 1), x = c.x + c.px * (s + e * W), z = c.z + c.pz * (s + e * W); P.setXYZ(k, x, V.ground(x, z) + .004, z); A.setX(k++, al); } } P.needsUpdate = A.needsUpdate = true;
}

/* ---------- Nieve que salta ---------- */
const parts = [], PM = touch ? 260 : 620;
const puff = (x, y, z, vx, vy, vz, s, a, life) => { if (parts.length >= PM) parts.shift(); parts.push([x, y, z, vx, vy, vz, s, a, life, life]); };
V.extra.push((add, br) => { for (const p of parts) { const f = p[8] / p[9]; add(p[0], p[1], p[2], p[6] * (1.9 - f), p[7] * f, 0, .98 * br); } });
function spray(dt) {
  for (let i = parts.length; i--;) { const p = parts[i]; p[8] -= dt; if (p[8] <= 0) { parts.splice(i, 1); continue; } p[4] -= 2.6 * dt; const d = 1 - 1.6 * dt; p[3] *= d; p[5] *= d; p[0] += p[3] * dt; p[1] = Math.max(V.ground(p[0], p[2]) + .01, p[1] + p[4] * dt); p[2] += p[5] * dt; }
  if (!m || m.air > 0 || m.v < .6) return; const s = Math.sin(m.dir), c = Math.cos(m.dir), e = m.edge, soft = m.off ? 1 : .45; let n = m.v * (Math.abs(e) * 34 * (soft + .4) + (m.brake ? 40 : 0) + (m.off ? 13 : 1.2)) * dt * (touch ? .5 : 1); m.acc = (m.acc || 0) + n;
  while (m.acc > 1) { m.acc--; const o = -Math.sign(e || Math.random() - .5), r = Math.random, bk = (r() - .75) * .22, side = o * (.05 + r() * .05), k = m.v * (.12 + r() * .3) * (.35 + Math.abs(e)); puff(m.x + s * bk + c * side, m.y + .015, m.z + c * bk - s * side, s * m.v * (.25 + r() * .35) + c * o * k, .15 + r() * (.5 + Math.abs(e) * .9 + (m.brake ? .5 : 0)), c * m.v * (.25 + r() * .35) - s * o * k, .035 + r() * .07 + (m.off ? .04 : 0), .16 + r() * .3, .3 + r() * .5); }
}

/* ---------- Sonido ---------- */
let snd = null; function sound(on) {
  const ac = B.audio && B.audio(); if (!ac || !on || !m) { if (snd) { snd.w.gain.setTargetAtTime(0, snd.ac.currentTime, .1); snd.s.gain.setTargetAtTime(0, snd.ac.currentTime, .05); } return; }
  if (!snd) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { p = p * .6 + (Math.random() * 2 - 1) * .4; d[i] = p; } const line = (type, f, q) => { const n = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k).connect(g).connect(ac.destination); n.start(); return [g.gain && g, k]; }; const [w, wf] = line('bandpass', 420, .6), [s] = line('bandpass', 2600, .5); snd = { ac, w, wf, s }; }
  const t = ac.currentTime; snd.w.gain.setTargetAtTime(Math.min(.5, m.v * m.v * .0055), t, .12); snd.wf.frequency.setTargetAtTime(260 + m.v * 75, t, .15); snd.s.gain.setTargetAtTime(m.air > 0 ? 0 : Math.min(.4, m.v * (.007 + Math.abs(m.edge) * .035 + (m.brake ? .05 : 0) + (m.off ? .015 : 0))), t, .05);
}

/* ---------- Mandos ---------- */
const keys = {}, K1 = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b', ArrowUp: 'u', KeyW: 'u' };
addEventListener('keydown', e => { if (!m) return; if (K1[e.code]) { keys[K1[e.code]] = 1; e.preventDefault(); } else if (e.code == 'KeyC' && !e.repeat) view(); else if (e.code == 'Escape') end(); }); addEventListener('keyup', e => { if (K1[e.code]) keys[K1[e.code]] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let pad = null; const PAD = 62;
$('kpad').onpointerdown = e => { if (pad) return; e.target.setPointerCapture(e.pointerId); pad = { id: e.pointerId, x: e.clientX, s: 0 }; const k = $('knob'); k.hidden = false; k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; k.firstElementChild.style.transform = ''; $('kguide').hidden = true; };
$('kpad').onpointermove = e => { if (!pad || e.pointerId != pad.id) return; const d = clamp((e.clientX - pad.x) / PAD, -1, 1); pad.s = Math.sign(d) * Math.pow(Math.abs(d), 1.25); $('knob').firstElementChild.style.transform = `translateX(${d * PAD}px)`; };
$('kpad').onpointerup = $('kpad').onpointercancel = e => { if (pad && e.pointerId == pad.id) { pad = null; $('knob').hidden = true; } };
$('kb').onpointerdown = e => { keys.b = 1; e.currentTarget.setPointerCapture(e.pointerId); }; $('kb').onpointerup = $('kb').onpointercancel = () => keys.b = 0;
$('kx').onclick = () => end(); $('kv').onclick = () => view(); $('kt').onclick = () => { pref.tabla = !pref.tabla; save(); gear(); }; $('kagain').onclick = () => { const p = m.p; start(p, true); }; $('kback').onclick = () => end();
function view() { pref.detras = !pref.detras; save(); m.cut = true; gear(); }
function gear() { m.board = pref.tabla; $('kv').setAttribute('aria-pressed', !pref.detras); $('kt').textContent = tx(pref.tabla ? 'Snowboard' : 'Esquís'); $('kv').textContent = tx(pref.detras ? 'Desde atrás' : 'En primera persona'); if (tr) tr.l.length = 0; }

/* ---------- Principio y final ---------- */
function start(p, again) {
  const k = Math.min(2, p.pts.length >> 2), a = p.pts[k], b = p.pts[Math.min(k + 2, p.pts.length - 1)], d = Math.atan2(b[0] - a[0], b[1] - a[1]); if (!again) H.begin(); m = V.ride = { p, x: a[0], z: a[1], y: V.ground(a[0], a[1]), vy: 0, dir: d, look: d, v: 1.4, lean: 0, edge: 0, t: 0, top: 0, stop: 0, fall: 0, air: 0, at: k, cut: true, pit: 0, wait: .9, jump: 0 }; parts.length = 0; tracks(); tr.mesh.visible = true; tr.l.length = 0; seen = -1; gear(); $('ski').hidden = false; $('kend').hidden = true; for (const id of ['kpad', 'kb']) $(id).hidden = !touch; $('kguide').hidden = false; $('kguide').textContent = tx(touch ? 'Desliza el pulgar a los lados para girar' : 'Flechas o A y D para girar, abajo para frenar, C cambia la vista'); for (const id of ['kv', 'kt', 'kx']) $(id).hidden = false;
  const D = S.DIFF[p.diff]; $('kname').textContent = p.name; $('kdot').style.background = ['#1c8a4c', '#1f63c4', '#c3252f', '#101114'][p.diff]; void D; V.near(true);
}
function end() { if (!m) return; const q = m; m = V.ride = null; sound(false); parts.length = 0; if (tr) tr.mesh.visible = false; if (rig) rig.visible = false; $('ski').hidden = true; V.near(false); pad = null; for (const k in keys) keys[k] = 0; H.end(q); }
function finish(done) { if (m.done) return; m.done = done ? 1 : 2; const r = done ? H.finish(m) : {}; $('kpad').hidden = $('kb').hidden = $('kv').hidden = $('kt').hidden = $('kx').hidden = $('kguide').hidden = true; $('kend').hidden = false; $('ktitle').textContent = done ? r.rec ? tx('Nuevo récord') : tx('Bajada completa') : tx('Te has parado'); $('kres').innerHTML = done ? `<div><dt>${tx('Tiempo')}</dt><dd>${H.dec(m.t)} s</dd></div><div><dt>${tx('Punta')}</dt><dd>${Math.round(m.top * FACT)} km/h</dd></div><div><dt>${tx('Mejor tiempo')}</dt><dd>${H.dec(r.best)} s</dd></div>` : ''; }

/* ---------- Física ---------- */
function solid(x, z) { for (const t of V.treesNear(x, z)) if (dist(t.x, t.z, x, z) < .15) return [t.x, t.z]; for (const q of V.posts()) if (Math.abs(q[0] - x) < .16 && Math.abs(q[2] - z) < .16) return [q[0], q[2]]; for (const b of S.G.blds) { const r = (S.BLDS[b.t]?.r || 1) * .7; if (dist(b.x, b.z, x, z) < r) return [b.x, b.z]; } return null; }
function step(dt) {
  if (!m) return; const q = m; let steer = pad ? pad.s : (keys.r ? 1 : 0) - (keys.l ? 1 : 0); if (q.done) steer = 0; q.brake = !!keys.b || !!q.done;
  if (q.wait > 0) { q.wait -= dt; q.v = 1.2; } if (!q.done) q.t += dt;
  if (q.fall > 0) { q.fall -= dt; q.v *= 1 - 3 * dt; q.lean += (1.25 - q.lean) * Math.min(1, dt * 7); if (q.fall <= 0) q.v = 1; } else q.lean += (q.edge * (.42 + q.v * .035) - q.lean) * Math.min(1, dt * 8);
  q.edge += ((q.fall > 0 ? 0 : steer) - q.edge) * Math.min(1, dt * (pad ? 9 : 5.2)); const pts = q.p.pts;
  // giro: a más velocidad, curva más abierta
  if (q.air <= 0) q.dir -= q.edge * dt * 2.5 / (1 + q.v * .13) * Math.min(1, .35 + q.v * .5); q.look += (q.dir - q.look) * Math.min(1, dt * (pref.detras ? 3.4 : 9));
  const sn = Math.sin(q.dir), cs = Math.cos(q.dir), e = .55, sl = (V.ground(q.x - sn * e, q.z - cs * e) - V.ground(q.x + sn * e, q.z + cs * e)) / (2 * e); q.pit += (Math.atan(sl) - q.pit) * Math.min(1, dt * 7);
  let on = 99, at = q.at; for (let i = Math.max(0, q.at - 6); i < Math.min(pts.length, q.at + 14); i++) { const d = dist(pts[i][0], pts[i][1], q.x, q.z); if (d < on) { on = d; at = i; } } q.at = at; q.away = on; let any = on; if (on > 1.6) for (const p of S.G.pistes) if (p != q.p) for (let i = 0; i < p.pts.length; i += 1) { const d = Math.abs(p.pts[i][0] - q.x) + Math.abs(p.pts[i][1] - q.z); if (d < any) any = d; } q.off = any > (q.p.wide ? 2.3 : 1.75);
  if (q.air <= 0) { const drag = .1 + .036 * q.v * q.v + Math.abs(q.edge) * q.v * .2 + (q.off ? q.v * .42 : 0) + (q.brake ? 3.4 + q.v * .35 : 0); q.v += (Math.sin(Math.atan(sl)) * 6.4 - drag + ((keys.u || q.v < .6) && !q.brake ? Math.max(0, 1.5 - q.v) * 3 : 0)) * dt; } q.v = clamp(q.v, 0, 13); q.top = Math.max(q.top, q.v);
  q.x = clamp(q.x + sn * q.v * dt, -S.HALF + 10, S.HALF - 10); q.z = clamp(q.z + cs * q.v * dt, S.Z0 + 10, S.Z1 - 10);
  // vuelo en los cambios de rasante
  const gy = V.ground(q.x, q.z), was = q.air; q.vy -= 5.2 * dt; const ny = q.y + q.vy * dt; if (ny <= gy + .012) { if (was > .22) { for (let i = 0; i < 26; i++) puff(q.x + (Math.random() - .5) * .16, gy + .02, q.z + (Math.random() - .5) * .16, sn * q.v * .4 + (Math.random() - .5) * 1.2, .3 + Math.random() * .7, cs * q.v * .4 + (Math.random() - .5) * 1.2, .06 + Math.random() * .08, .4, .4 + Math.random() * .4); q.jump = Math.max(q.jump, was); q.bump = Math.min(1, was); } q.vy = q.v * -sl; if (was <= 0 && gy < q.y - .0) q.vy = Math.max(q.vy, (gy - q.y) / Math.max(dt, .004)); q.y = gy; q.air = 0; } else { q.y = ny; q.air += dt; } q.bump = (q.bump || 0) * (1 - 5 * dt);
  if (!q.fall || q.fall <= 0) { const h = q.air > .35 ? null : solid(q.x, q.z); if (h) { q.fall = 1.4; const d = dist(q.x, q.z, ...h) || .1; q.x += (q.x - h[0]) / d * .24; q.z += (q.z - h[1]) / d * .24; q.v = .2; q.cutsfx = 1; H.bad(); for (let i = 0; i < 30; i++) puff(q.x, q.y + .1, q.z, (Math.random() - .5) * 1.6, Math.random(), (Math.random() - .5) * 1.6, .1, .5, .8); } }
  mark(q.air <= 0); spray(dt); sound(!q.done);
  const hud = Math.round(q.v * FACT); if (hud != seen) { seen = hud; $('kmh').textContent = hud; } $('kbar').style.transform = `scaleX(${clamp(q.at / (pts.length - 2), 0, 1).toFixed(3)})`; $('ktime').textContent = H.dec(q.t) + ' s'; const g = $('kguide'); if (!q.done) { if (q.t > 6 && !q.off) g.hidden = true; if (q.away > 4) { g.hidden = false; g.textContent = tx('Te sales de la pista: vuelve a las balizas'); } }
  const last = pts[pts.length - 1]; if (!q.done && (q.at >= pts.length - 2 || dist(last[0], last[1], q.x, q.z) < 1.6)) finish(true); if (!q.done && q.v < .3 && q.t > 4) { q.stop += dt; if (q.stop > 4) finish(false); } else q.stop = 0;
}

/* ---------- Cámara ---------- */
const p1 = new T.Vector3(), look = new T.Vector3(), upv = new T.Vector3();
function mkRig() { rig = new T.Group(); rig.m = [0, 1].map(k => { const q = V.person(k ? 'tabla' : 'ski', true); rig.add(q); return q; }); V.scene.add(rig); }
B.camera = (cam, dt, clock) => {
  const q = m, sx = Math.sin(q.look), cz = Math.cos(q.look), first = !pref.detras, speed = q.v / 12; if (!rig) mkRig(); const port = cam.aspect < .8, fov = (first ? port ? 84 : 66 : port ? 70 : 54) + speed * (first ? 14 : 12); cam.fov += (fov - cam.fov) * (q.cut ? 1 : Math.min(1, dt * 4)); cam.near = .035; const shake = q.air > 0 ? 0 : speed * speed * .0035 * (q.off ? 2 : 1);
  if (first) { const e = 1.36 * K - (q.bump || 0) * .05 - Math.abs(q.edge) * .025; const dy = q.sy === undefined || q.cut ? q.y : q.sy + (q.y - q.sy) * Math.min(1, dt * 26); q.sy = dy; // ojos: siguen al cuerpo con las rodillas amortiguando
    const lat = -q.lean * .09, x = q.x + Math.cos(q.look) * lat, z = q.z - Math.sin(q.look) * lat; cam.position.set(x + Math.sin(clock * 41) * shake, dy + e + Math.sin(clock * 53) * shake, z); const pit = -q.pit * .82 - (port ? .2 : .13) + (q.fall > 0 ? .4 : 0); look.set(sx * Math.cos(pit), Math.sin(pit), cz * Math.cos(pit)); cam.up.set(0, 1, 0); cam.lookAt(p1.copy(cam.position).add(look)); cam.rotateZ(q.lean * .3 * (q.fall > 0 ? 1.6 : 1));
    rig.visible = q.fall <= 0; rig.position.set(q.x, dy, q.z); rig.rotation.set(q.pit, q.dir, q.lean * .22, 'YXZ'); rig.m.forEach((g, i) => { g.visible = i == (pref.tabla ? 1 : 0); g.position.set(0, 0, (pref.tabla ? .95 : .9) * K); const l = g.geometry.attributes.look; l.setX(0, clamp(.5 - q.edge * .62, 0, 1)); l.needsUpdate = true; });
  } else { rig.visible = false; const D = port ? 1.55 : 1.35, bx = q.x - sx * D, bz = q.z - cz * D, y = Math.max(V.ground(bx, bz) + .28, q.y + D * Math.tan(clamp(q.pit * .75, -.2, .6)) * .8 + .4); p1.set(bx, y, bz); if (q.cut) cam.position.copy(p1); else cam.position.lerp(p1, Math.min(1, dt * 9)); cam.position.y += Math.sin(clock * 47) * shake; cam.up.set(0, 1, 0); cam.lookAt(q.x + sx * 1.6, q.y + .24 - Math.tan(q.pit) * 1.6, q.z + cz * 1.6); cam.rotateZ(q.lean * .1); }
  q.cut = false; cam.updateProjectionMatrix();
};
B.lum = v => { if (tr) tr.mesh.material.uniforms.lum.value = v; };
Object.assign(B, { start, step, end, init: h => H = h });
Object.defineProperties(B, { on: { get: () => !!m }, first: { get: () => !pref.detras } });
return B;
})();
