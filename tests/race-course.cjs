const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js')),C=S.RACE,X=S.DEP;
const g=S.sandbox('masella');S.start(g);
let chosen,counts={};
outer:for(let z=S.HUB.z-85;z<S.HUB.z-5;z+=3)for(let x=-70;x<=70;x+=3)for(let a=0;a<8;a++){
 const t=a*Math.PI/4,pts=S.makePts([[x,z],[x+40*Math.cos(t),z+40*Math.sin(t)]]),widths=pts.map((_,i)=>i>=pts.length-6?1.8:1);
 const p={id:999,pts,widths,...S.pisteInfo(pts,undefined,widths)};
 if(!C.eligible(p)||S.checkPiste(pts,widths))continue;
 const err=C.inspect(p).err;counts[err]=(counts[err]||0)+1;
 if(!err){chosen=p;break outer;}
}
assert.ok(chosen,JSON.stringify(counts));console.log('Real Masella course:',chosen.pts[0],chosen.pts.at(-1),chosen.len,chosen.drop,chosen.diff,counts);
const p=S.addPiste(chosen.pts,chosen.widths);
assert.ok(p.ob);S.openSeason();assert.equal(p.ob,null);
assert.ok(C.job(p));const cost=C.job(p).c;
assert.equal(C.inspect({...p,widths:p.pts.map(()=>.65)}).err.length>0,true);
assert.equal(C.job({...p,use:'beginner'}),null);
assert.equal(C.job({...p,use:'sled'}),null);
assert.equal(X.info('race',[0,0],[10,10]).err.length>0,true);
assert.equal(S.order(p,C.job(p)),undefined);
assert.equal(p.race,undefined);assert.equal(p.prox.k,'race');assert.equal(p.prox.c,cost);
S.cancela('pistes',p);assert.equal(p.prox,null);assert.ok(C.job(p));
S.order(p,C.job(p));S.closeSeason();assert.ok(p.ob?.k==='race');S.openSeason();
assert.ok(p.race,'converted only after real construction');assert.equal(C.job(p),null);
assert.deepEqual(p.pts,chosen.pts);assert.deepEqual(p.widths,chosen.widths);
const layout=C.inspect(p).layout;assert.ok(layout?.hut&&layout.stand);
assert.ok(S.checkBld('aseos',...layout.stand.q),'cannot build on the stands');
assert.ok(S.checkResize(p,p.pts.map(()=>.65)));
const mid=C.frame(p,Math.floor(p.pts.length/2)),cross=S.makePts([mid.at(-8),mid.at(8)]);
assert.ok(C.intersects(p,{pts:cross}));
assert.ok(!C.intersects(p,{pts:[mid.at(20),mid.at(25)]}));
p.sn=90;p.sec=p.sec.map(()=>90);p.q=90;
// Establish a lift connection and an exit, independent of the test route's original geography.
const [a,b]=[C.frame(p,p.pts.length-1).at(-p.race.side*5),C.frame(p,0).at(-p.race.startSide*5)];
g.lifts.push({id:g.nid++,t:'telesilla',ax:a[0],az:a[1],bx:b[0],bz:b[1],cond:1,ob:null,closed:0,name:'Race access'});
S.rebuild();
assert.ok(S.linked(p)&&S.exits(p),'normal piste graph serves the race course');
assert.ok(C.access(p),C.inspect(p).err);
assert.ok(C.ready(p));assert.ok(X.require('regional').find(r=>r.n==='Pista de competición').ok);
p.sn=5;assert.ok(!C.ready(p));p.sn=90;p.q=40;assert.ok(!C.ready(p));p.q=90;
assert.equal(X.book('regional'),true);assert.equal(g.events.booked.pisteId,p.id);
g.day=g.events.booked.day;g.season=g.events.booked.season;g.h=10;assert.ok(C.active(p));
const saved=S.save();S.start(saved);const q=saved.pistes.find(q=>q.id===p.id);
assert.deepEqual(q.race,p.race);assert.equal(saved.events.booked.pisteId,p.id);
assert.ok(C.active(q));q.sn=90;q.sec=q.sec.map(()=>90);q.q=90;
assert.ok(C.ready(q));X.finish();assert.ok(saved.events.history[0].ok);assert.equal(saved.events.booked,null);assert.ok(!C.active(q));
console.log('PASS race construction, cancellation, width and conflict checks, actual access, event booking, snow/piste quality, save migration and event completion');
// Three geometry is generated from the real game objects, no browser or GL needed.
global.THREE=require(path.resolve('lib/three.min.js'));global.SIM=S;global.VIEW={scene:new THREE.Scene()};vm.runInThisContext(fs.readFileSync('competicion-vista.js','utf8'));
let meshes=0,instances=0,vertices=0;
VIEW.raceSync(true);VIEW.scene.traverse(o=>{if(o.isMesh){meshes++;vertices+=o.geometry.attributes.position.count;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh){instances+=o.count;assert.ok(o.instanceMatrix.array.every(Number.isFinite));}}});
assert.ok(meshes>=8&&instances>=60&&vertices>100);const before=VIEW.scene.children[0];VIEW.raceSync();assert.equal(VIEW.scene.children[0],before);VIEW.raceSync(true);assert.equal(VIEW.scene.children.length,1);
console.log('PASS race model geometry',meshes,'meshes,',instances,'instances,',vertices,'vertices');
