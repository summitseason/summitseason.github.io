const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js')),g=S.sandbox('masella');S.start(g);
for(const use of ['beginner','sled']){
 let p,plan;
 outer:for(let z=S.HUB.z-35;z<S.HUB.z+15;z+=3)for(let x=-45;x<=45;x+=3)for(let a=0;a<8;a++){
  const t=a*Math.PI/4,pts=S.makePts([[x,z],[x+16*Math.cos(t),z+16*Math.sin(t)]]),widths=pts.map(()=>1);
  if(S.checkPiste(pts,widths,use))continue;
  plan=S.familyLiftPlan(pts,widths,use);assert.ok(plan);
  const old=g.lifts.length;
  p=S.addPiste(pts,widths,use);assert.ok(p);
  assert.equal(g.lifts.length,old+1);
  break outer;
 }
 assert.ok(p,'No valid family route: '+use);
 const l=S.familyLift(p);assert.ok(l);
 assert.equal(l.id,p.familyLiftId);assert.equal(l.familyPisteId,p.id);assert.ok(['cinta','telecuerda'].includes(l.t));
 assert.ok(l.ob);assert.ok(p.ob);
 assert.equal(l.cost,plan.cost);
 assert.ok(g.pistes.includes(p)&&g.lifts.includes(l));
 assert.ok(p.pts.every((pt,k)=>S.segDist(...pt,l.ax,l.az,l.bx,l.bz)>1.5*S.widthAt(p,k)+1.2));
 console.log(use,'installed',l.t,'rise',l.bx,l.bz,S.height(l.bx,l.bz)-S.height(l.ax,l.az));
}
const saved=S.save();S.start(saved);for(const p of saved.pistes)assert.ok(S.familyLift(p));
const first=saved.pistes[0],linked=S.familyLift(first);S.remove('pistes',first,true);assert.ok(!saved.pistes.includes(first)&&!saved.lifts.includes(linked));
const d0=S.date().getTime();S.tick(1.05);const d1=S.date().getTime();assert.equal((d1-d0)/86400000,1,'date advances day by day in summer');
const w=saved.sum.w;S.tick(7);assert.equal(saved.sum.w,w+1,'weekly construction still advances');assert.ok(saved.sum.f>0,'fractional time is preserved');
console.log('PASS paired family lifts, layout, save/delete and daily summer calendar');
