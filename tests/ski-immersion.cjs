const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const src = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
const b = src('bajada.js'), v = src('view.js');
const posture = vm.runInNewContext(b.slice(b.indexOf('const ease ='), b.indexOf('function step(dt)')) + '\npostura;');
for (const hz of [30, 60, 120]) {
  const dt = 1 / hz, q = { v: 4, recto: 0, tuck: 0, brake: false, off: false, air: 0, fall: 0 };
  for (let i = 0; i < hz * 2.8; i++) posture(q, 0, dt);
  assert.equal(q.tuck, 0, 'todavía no se agacha');
  for (let i = 0; i < hz * .5; i++) posture(q, 0, dt);
  assert.ok(q.tuck > 0 && q.tuck < .6, 'entrada suave tras tres segundos');
  for (let i = 0; i < hz * 2; i++) posture(q, 0, dt);
  assert.ok(q.tuck > .92, 'schuss tras tramo recto sostenido');
  for (let i = 0; i < hz * .5; i++) posture(q, .8, dt);
  assert.equal(q.recto, 0); assert.ok(q.tuck < .06, 'sale del schuss al girar');
  q.recto = 2.9; q.air = .2; posture(q, 0, dt); assert.equal(q.recto, 0, 'no entra en schuss en el aire');
  q.air = 0; q.recto = 2.9; q.brake = true; posture(q, 0, dt); assert.equal(q.recto, 0, 'no entra al frenar');
}
const overlay = vm.runInNewContext(v.slice(v.indexOf('let planM = null, verPlanos'), v.indexOf('const planMat =')) + '\n({set: m => {planM=m;muestraPlanos();}, refresh: muestraPlanos, V, BAJADA});', { V: { ride: null }, BAJADA: { first: false } });
let m = {}; overlay.set(m); assert.equal(m.visible, true);
overlay.V.ride = {}; overlay.BAJADA.first = false; overlay.refresh(); assert.equal(m.visible, false, 'oculta desde el inicio en tercera persona');
overlay.BAJADA.first = true; overlay.refresh(); assert.equal(m.visible, false, 'oculta al cambiar a primera persona');
m = {}; overlay.set(m); assert.equal(m.visible, false, 'sigue oculta al recrear las líneas');
overlay.BAJADA.first = false; overlay.refresh(); assert.equal(m.visible, false, 'también oculta al cambiar a tercera persona');
overlay.BAJADA.first = true; overlay.refresh(); overlay.V.ride = null; overlay.refresh(); assert.equal(m.visible, true, 'restaurada al terminar');
overlay.V.planos(false); overlay.refresh(); assert.equal(m.visible, false, 'respeta ocultación de plano de pistas'); overlay.V.planos(true); assert.equal(m.visible, true);
assert.ok(v.includes('muestraPlanos(); if (sticks)'));
console.log('PASS schuss gradual, freno, giro, distintas frecuencias y visibilidad de planos al cambiar cámara');
