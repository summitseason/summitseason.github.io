const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
vm.runInThisContext('(function(module){' + fs.readFileSync('maps.js', 'utf8') + '})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js', 'utf8'));
const S = require(path.resolve('sim.js'));
const partida = () => { const g = Object.assign(S.sandbox('masella'),{tuto:1,real:0,sum:{w:26}}); S.start(g); return g; };
const pista = () => S.makePts([[-73, 17], [-59.69, 24.63], [-47, 33]]);
const remonte = t => S.liftInfo(t, -60, 43, -60, 7);
// La pista y el telearrastre se cruzan lejos de las estaciones, en terreno real de Masella.
for (const t of ['telesqui', 'ancla']) {
  let g = partida(), p = pista();
  assert.equal(S.checkPiste(p), undefined); S.addPiste(p);
  const i = remonte(t); assert.equal(S.checkLift(t, i), undefined, 'remonte sobre pista existente');
  S.addLift(t, i); assert.equal(g.lifts.length, 1); assert.equal(g.pistes.length, 1);
  g = partida(); const j = remonte(t); assert.equal(S.checkLift(t, j), undefined); S.addLift(t, j);
  p = pista(); assert.equal(S.checkPiste(p), undefined, 'pista sobre remonte existente'); S.addPiste(p);
  assert.equal(g.lifts.length, 1); assert.equal(g.pistes.length, 1);
}
partida(); S.addPiste(pista());
assert.equal(S.checkLift('funicular', remonte('funicular')), 'Este remonte va por el suelo y cortaría una pista', 'se conserva la restricción de vías sobre raíles');
console.log('PASS cruces de telearrastres y pistas en ambos órdenes; funicular protegido');
