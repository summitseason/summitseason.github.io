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
// Construcción de una pista transversal real, compartiendo el tramo central.
const middle=C.frame(p,Math.floor(p.pts.length/2));
let crossingPts,crossingWidths;
for(const sign of [-1,1])for(const offset of [7,10,12])for(const along of [8,11,14]){
 const pts=S.makePts([middle.at(sign*offset,-along),middle.at(-sign*offset,along)]), widths=pts.map(()=>1);
 if(!crossingPts&&C.intersects(p,{pts,widths})&&!S.checkPiste(pts,widths)){crossingPts=pts;crossingWidths=widths;}
}
assert.ok(crossingPts,'the fixture must contain a real crossing piste');
const intersecting=S.addPiste(crossingPts,crossingWidths);
assert.ok(C.crossings(p).includes(intersecting));
assert.equal(C.inspect(p).err,'','crossings no longer reject conversion');
assert.ok(C.barriers(p,intersecting).length>0,'safe approaches to place barriers');
assert.ok(p.pts.some((_,i)=>[-1,1].some(side=>C.netGap(p,i,side,[intersecting]))),'public nets have crossing openings');
assert.ok(p.ob);S.openSeason();assert.equal(p.ob,null);assert.equal(intersecting.ob,null);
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
assert.equal(S.checkPiste(crossingPts,crossingWidths),undefined,'new crossings can be built after conversion');
assert.deepEqual(p.pts,chosen.pts);assert.deepEqual(p.widths,chosen.widths);
const layout=C.inspect(p).layout;assert.ok(layout?.hut&&layout.stand);
assert.ok(S.checkBld('aseos',...layout.stand.q),'cannot build on the stands');
assert.ok(S.checkResize(p,p.pts.map(()=>.65)));
const mid=C.frame(p,Math.floor(p.pts.length/2)),cross=S.makePts([mid.at(-8),mid.at(8)]);
assert.ok(C.intersects(p,{pts:cross}));
assert.ok(!C.intersects(p,{pts:[mid.at(20),mid.at(25)]}));
p.sn=90;p.sec=p.sec.map(()=>90);p.q=90;intersecting.sn=90;intersecting.sec=intersecting.sec.map(()=>90);intersecting.q=90;
// Establish a lift connection and an exit, independent of the test route's original geography.
const [a,b]=[C.frame(p,p.pts.length-1).at(-p.race.side*5),C.frame(p,0).at(-p.race.startSide*5)];
g.lifts.push({id:g.nid++,t:'telesilla',ax:a[0],az:a[1],bx:b[0],bz:b[1],cond:1,ob:null,closed:0,name:'Race access'});
S.rebuild();
assert.ok(S.linked(p)&&S.exits(p),'normal piste graph serves the race course');
assert.ok(C.access(p),C.inspect(p).err);
assert.ok(C.ready(p));assert.ok(X.require('regional').find(r=>r.n==='Pista de competición').ok);
p.sn=5;assert.ok(!C.ready(p));p.sn=90;p.q=40;assert.ok(!C.ready(p));p.q=90;
assert.ok(S.openP(intersecting),'crossing remains open outside race hours');
assert.equal(X.book('regional'),true);assert.equal(g.events.booked.pisteId,p.id);
assert.ok(!C.restricted(intersecting),'booking alone does not close crossings');
g.day=g.events.booked.day;g.season=g.events.booked.season;g.h=10;assert.ok(C.active(p));
assert.ok(C.restricted(intersecting));assert.ok(C.reserved(intersecting));assert.ok(!S.openP(intersecting));
assert.ok(!intersecting.closed,'restriction does not overwrite manual closure');
g.h=18;assert.ok(!C.restricted(intersecting));assert.ok(S.openP(intersecting));
intersecting.closed=true;assert.ok(!S.openP(intersecting),'manual closure remains respected');
intersecting.closed=false;g.h=10;assert.ok(C.restricted(intersecting));
const saved=S.save();S.start(saved);const q=saved.pistes.find(q=>q.id===p.id);
assert.deepEqual(q.race,p.race);assert.equal(saved.events.booked.pisteId,p.id);
assert.ok(C.active(q));q.sn=90;q.sec=q.sec.map(()=>90);q.q=90;
const savedCross=saved.pistes.find(p=>p.id===intersecting.id);
assert.ok(C.restricted(savedCross),'crossing closure restored after loading the game');assert.ok(!savedCross.closed);
assert.ok(C.ready(q));
// Active geometry closes net openings and adds temporary signs to the crossing.
global.THREE=require(path.resolve('lib/three.min.js'));global.SIM=S;global.VIEW={scene:new THREE.Scene()};vm.runInThisContext(fs.readFileSync('competicion-vista.js','utf8'));
const activeModel=VIEW.raceBuild(q),netIndices=m=>m.children.find(o=>o.material?.alphaTest===.42)?.geometry.index.count||0;
assert.ok(netIndices(activeModel)>0);saved.h=18;const publicModel=VIEW.raceBuild(q);
assert.ok(netIndices(activeModel)>netIndices(publicModel),'net openings close during the race');
assert.ok(activeModel.children.filter(o=>o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='PlaneBufferGeometry').length>publicModel.children.filter(o=>o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='PlaneBufferGeometry').length,'temporary signs');
saved.h=10;X.finish();assert.ok(saved.events.history[0].ok);assert.equal(saved.events.booked,null);assert.ok(!C.active(q));assert.ok(!C.restricted(savedCross));assert.ok(S.openP(savedCross),'crossing reopens after completion');
console.log('PASS race construction, cancellation, width and crossing checks, actual access, event booking, snow/piste quality, save migration and event completion');
// Three geometry is generated from the real game objects, no browser or GL needed.

let meshes=0,instances=0,vertices=0;
VIEW.raceSync(true);VIEW.scene.traverse(o=>{if(o.isMesh){meshes++;vertices+=o.geometry.attributes.position.count;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh){instances+=o.count;assert.ok(o.instanceMatrix.array.every(Number.isFinite));}}});
assert.ok(meshes>=8&&instances>=60&&vertices>100);const before=VIEW.scene.children[0];VIEW.raceSync();assert.equal(VIEW.scene.children[0],before);VIEW.raceSync(true);assert.equal(VIEW.scene.children.length,1);
console.log('PASS race model geometry',meshes,'meshes,',instances,'instances,',vertices,'vertices');
