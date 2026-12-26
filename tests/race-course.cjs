const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js')),C=S.RACE;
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
assert.equal(S.order(p,C.job(p)),undefined);
assert.equal(p.race,undefined);assert.equal(p.prox.k,'race');assert.equal(p.prox.c,cost);
S.cancela('pistes',p);assert.equal(p.prox,null);assert.ok(C.job(p));
S.order(p,C.job(p));S.closeSeason();assert.ok(p.ob?.k==='race');S.openSeason();
assert.ok(p.race,'converted only after real construction');assert.equal(C.job(p),null);
assert.equal(S.checkPiste(crossingPts,crossingWidths),undefined,'new crossings can be built after conversion');
assert.deepEqual(p.pts,chosen.pts);assert.deepEqual(p.widths,chosen.widths);
const layout=C.inspect(p).layout;assert.ok(layout?.stand);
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
assert.ok(C.ready(p));
p.sn=5;assert.ok(!C.ready(p));p.sn=90;p.q=40;assert.ok(!C.ready(p));p.q=90;
assert.ok(S.openP(intersecting),'crossing remains open outside race hours');
g.h=10; assert.equal(C.toggle(p),undefined);assert.equal(g.raceSession.pisteId,p.id);assert.ok(C.active(p));
assert.ok(C.restricted(intersecting));assert.ok(C.reserved(intersecting));assert.ok(!S.openP(intersecting));
assert.ok(!intersecting.closed,'restriction does not overwrite manual closure');
g.h=18;assert.ok(!C.restricted(intersecting));assert.ok(S.openP(intersecting));
intersecting.closed=true;assert.ok(!S.openP(intersecting),'manual closure remains respected');
intersecting.closed=false;g.h=10;assert.ok(C.restricted(intersecting));
const saved=S.save();S.start(saved);const q=saved.pistes.find(q=>q.id===p.id);
assert.deepEqual(q.race,p.race);assert.equal(saved.raceSession.pisteId,p.id);
assert.ok(C.active(q));q.sn=90;q.sec=q.sec.map(()=>90);q.q=90;
const savedCross=saved.pistes.find(p=>p.id===intersecting.id);
assert.ok(C.restricted(savedCross),'crossing closure restored after loading the game');assert.ok(!savedCross.closed);
assert.ok(C.ready(q));
// Active geometry closes net openings and adds temporary signs to the crossing.
global.THREE=require(path.resolve('lib/three.min.js'));global.window=global;vm.runInThisContext(fs.readFileSync('gente.js','utf8'));global.SIM=S;global.VIEW={scene:new THREE.Scene()};vm.runInThisContext(fs.readFileSync('competicion-vista.js','utf8'));
const draw=()=>{const out=[];VIEW.raceRiders((...args)=>{assert.ok(args.slice(1).every(Number.isFinite));out.push(args)});return out;};
// La competición que se inicia desde la ficha no tiene contrato de equipo.
const downhill=()=>draw().filter(x=>x[0]==='ski');
function checkField(lane,training){
 const game=S.G,clock=game.t,people=game.present,runs=lane.today;
 VIEW.raceSync(true);
 const skiers=downhill();
 assert.ok(skiers.length>=(training?2:1),'active course is empty');
 assert.deepEqual(downhill(),skiers,'movement stops while paused');
 game.t+=.10;
 assert.notDeepEqual(downhill()[0].slice(1,4),skiers[0].slice(1,4),'movement down the course');
 const ids=new Set();
 const gates=VIEW.scene.getObjectByName('race-slalom-gates').userData.panels;
 const passed=new Set();
 let finish=false;
 for(let i=0;i<650;i++){
   game.t=clock+i*.035;
   const field=downhill();
   assert.ok(field.length>=(training?2:1),'gap between starts');
   const xy=field.map(a=>[a[1],a[3]]);
   field.forEach((v,j)=>{
     ids.add(v[8]);const q=xy[j];
     assert.ok(Math.abs(S.height(...q)-v[2])<.1);
     if(S.dist(...q,...C.base(lane).finish.q)<.2)finish=true;
     for(let k=0;k<gates.length;k+=2){
       if(S.segDist(...q,...gates[k].a,...gates[k+1].a)<.15)passed.add(k);
     }
     for(const other of xy.slice(j+1))assert.ok(S.dist(...q,...other)>2,'riders overlap');
   });
 }
 assert.equal(passed.size,gates.length/2,'riders pass through every gate');assert.ok(finish);
 assert.ok(ids.size>1,'successive racers');
 game.t=clock;
 assert.deepEqual(downhill(),skiers);
 assert.equal(people,game.present);assert.equal(runs,lane.today);
}
checkField(q,false);
console.log('PASS local competition with no team booking, gates, finish and consecutive starts');
const activeModel=VIEW.raceBuild(q),netIndices=m=>m.children.find(o=>o.material?.alphaTest===.42)?.geometry.index.count||0;
assert.ok(netIndices(activeModel)>0);saved.h=18;assert.deepEqual(draw(),[]);const publicModel=VIEW.raceBuild(q);
assert.ok(activeModel.getObjectByName('race-slalom-gates'));assert.ok(!publicModel.getObjectByName('race-slalom-gates'));
const panels=activeModel.getObjectByName('race-slalom-gates').userData.panels;
assert.ok(panels.length>=4&&panels.length%2===0);
for(let j=0;j<panels.length;j++){
 const u=panels[j];
 assert.ok(Math.abs(S.dist(...u.a,...u.b)-.75*.24)<1e-6);
 assert.ok(u.gap>=4*.24&&u.gap<=8*.24);
 if(j%2){assert.equal(u.color,panels[j-1].color);assert.ok(Math.abs(S.dist(...u.a,...panels[j-1].a)-u.gap)<1e-6);}
 else if(j)assert.notEqual(u.color,panels[j-1].color);
}
const raceOnly=['supporter-flags','race-spectators','sponsor'];
for(const name of [...raceOnly,'finish-line']){
 assert.ok(activeModel.getObjectByName(name),name);
 assert.ok(!publicModel.getObjectByName(name),name);
}
assert.ok(netIndices(activeModel)>netIndices(publicModel),'net openings close during the race');
assert.ok(activeModel.children.filter(o=>o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='PlaneBufferGeometry').length>publicModel.children.filter(o=>o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='PlaneBufferGeometry').length,'temporary signs');
saved.h=10;C.toggle(q);assert.equal(saved.raceSession,null);assert.deepEqual(draw(),[]);assert.ok(!C.active(q));assert.ok(!C.restricted(savedCross));assert.ok(S.openP(savedCross),'crossing reopens after completion');
assert.ok(C.ready(q));assert.ok(C.toggle(q,'training'));assert.equal(C.mode(q),'public');
const A=S.CAMPS;A.tick();const offer=saved.camps.offer;
assert.equal(offer.fee,2500);assert.equal(A.answer(offer.id,true),undefined);
assert.equal(C.mode(q),'public');assert.ok(C.toggle(q),'cannot overlap a booking');
saved.wxIndex=offer.start;A.tick();assert.equal(C.mode(q),'training');checkField(q,true);const training=VIEW.raceBuild(q);
assert.ok(training.getObjectByName('race-slalom-gates'));
for(const name of raceOnly)assert.ok(!training.getObjectByName(name),name);
assert.ok(C.restricted(savedCross));
saved.wxIndex++;A.tick();assert.equal(saved.fin.rent,2500);assert.equal(C.mode(q),'public');assert.ok(!VIEW.raceBuild(q).getObjectByName('race-slalom-gates'));assert.ok(!C.restricted(savedCross));
console.log('PASS race construction, cancellation, width and crossing checks, actual access, local race session, snow/piste quality, save migration and race completion');
// Three geometry is generated from the real game objects, no browser or GL needed.

let meshes=0,instances=0,vertices=0;
VIEW.raceSync(true);VIEW.scene.traverse(o=>{if(o.isMesh){meshes++;vertices+=o.geometry.attributes.position.count;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));if(o.isInstancedMesh){instances+=o.count;assert.ok(o.instanceMatrix.array.every(Number.isFinite));}}});
assert.ok(meshes>=8&&instances>=60&&vertices>100);const before=VIEW.scene.children[0];VIEW.raceSync();assert.equal(VIEW.scene.children[0],before);VIEW.raceSync(true);assert.equal(VIEW.scene.children.length,1);
console.log('PASS race model geometry',meshes,'meshes,',instances,'instances,',vertices,'vertices');

// Contratos sobre la misma pista de Masella. Se usa el reloj real del simulador
// y se carga de nuevo la partida antes, durante y después del alquiler.
const fixture=structuredClone(saved);
fixture.h=S.OPEN;fixture.day=0;fixture.t=0;fixture.sand=0;fixture.ev=null;
fixture.raceSession=null;delete fixture.camps;delete fixture.fin.rent;
const setup=()=>{
 const g=structuredClone(fixture);S.start(g);const lane=g.pistes.find(t=>t.id===p.id);
 lane.sn=100;lane.sec.fill(100);lane.q=100;
 return g;
};
function waitFor(done){
 for(let i=0;i<6000;i++){if(done())return;S.tick(.06);}
 assert.fail('Deadline missed '+JSON.stringify(S.G.camps));
}
let old=structuredClone(fixture);
old.raceSession={day:old.day,pisteId:p.id,season:old.season,mode:'training'};
S.start(old);assert.equal(old.raceSession,null);assert.equal(old.fin.rent,0);
old.raceSession={day:old.day,pisteId:p.id,season:old.season,mode:'race'};
S.start(old);assert.ok(C.active(A.course(old.raceSession)));VIEW.raceSync(true);assert.ok(downhill().length);
let live=setup();S.tick(.06);let r=live.camps.offer;
assert.equal(r.start,1);assert.equal(r.weeks,1);assert.equal(r.fee,2500);
assert.ok(A.answer(r.id+1,true));A.answer(r.id,false);assert.ok(A.answer(r.id,true));
assert.equal(live.camps.last.result,'declined');assert.equal(live.fin.rent,0);assert.equal(live.camps.booking,null);
live=setup();S.tick(.06);r=live.camps.offer;waitFor(()=>!live.camps.offer);
assert.equal(live.camps.last.result,'expired');assert.equal(live.fin.rent,0);
live=setup();S.tick(.06);r=live.camps.offer;A.answer(r.id,true);
A.course(r).closed=true;S.tick(.06);assert.equal(live.camps.last.result,'cancelled');assert.equal(live.fin.rent,0);
for(const [points,visits,tier,weeks,fee] of [[0,0,0,1,2500],[1,1,1,1,6000],[3,4,2,2,18000],[6,5,3,2,35000],[3,3,4,1,12000],[7,6,5,1,26000]]){
 live=setup();Object.assign(live.camps,{prestige:points,visits});
 S.tick(.06);r=live.camps.offer;
 assert.equal(r.tier,tier);assert.equal(r.weeks,weeks);assert.equal(r.fee,fee);
 assert.equal(A.answer(r.id,true),undefined);assert.ok(A.answer(r.id,true));assert.equal(live.fin.rent,0);
 S.start(S.save());waitFor(()=>S.G.camps.booking?.started);
 S.start(S.save());live=S.G;
 assert.equal(C.mode(A.course(r)),r.mode);assert.ok(C.restricted(live.pistes.find(t=>t.id===intersecting.id)));
 checkField(A.course(r),r.mode==='training');VIEW.raceSync(true);const people=draw();assert.equal(people.filter(v=>v[0]==='paseo').length,r.coaches);
 const first=people.find(v=>v[0]==='ski');assert.ok(first);S.tick(.06);assert.notDeepEqual(draw().find(v=>v[0]==='ski').slice(1,4),first.slice(1,4));
 if(weeks===2){waitFor(()=>S.G.camps.booking?.done===1);assert.equal(live.fin.rent,0);S.start(S.save());}
 waitFor(()=>!S.G.camps.booking);live=S.G;
 assert.equal(live.camps.last.result,'completed');assert.equal(live.fin.rent,fee);assert.equal(live.camps.prestige,points+(tier>3?2:1));
 assert.equal(live.raceSession,null);assert.equal(draw().length,0);
 S.start(S.save());S.tick(.06);assert.equal(S.G.fin.rent,fee);
}
live=setup();A.tick();r=live.camps.offer;A.answer(r.id,true);live.wxIndex=1;A.tick();
const cash=live.money,condition=A.course(r).q,snow=A.course(r).sn;
live.blds.push({id:900,t:'hotel',lv:1},{id:901,t:'restaurante',lv:1});
live.wxIndex=2;A.tick();const last=live.camps.last;
assert.ok(last.hotel>0&&last.food>0);
assert.equal(live.money-cash,r.fee+last.food+last.hotel);
assert.ok(A.course(r).q<condition&&A.course(r).sn<snow);
console.log('PASS timed contracts, offers, declines, expiry, cancellation, all four training tiers, both cups, ski motion, coaches, migration, wear, lodging, catering and payment once');
live=setup();live.h=16;S.start(live);A.tick();r=live.camps.offer;
assert.equal(r.start,4);assert.equal(A.answer(r.id,true),undefined);assert.equal(C.mode(A.course(r)),'public');
waitFor(()=>!!live.camps.booking?.started);
assert.equal(live.day,1);assert.equal(C.mode(A.course(r)),'training');
S.start(S.save());live=S.G;A.cancel(r.id);assert.equal(live.raceSession,null);assert.equal(live.fin.rent,0);
assert.equal(C.mode(A.course(r)),'public');assert.ok(S.openP(live.pistes.find(t=>t.id===intersecting.id)));
live=setup();A.tick();r=live.camps.offer;A.answer(r.id,true);S.closeSeason();
assert.ok(!live.camps.booking&&!live.camps.offer&&!live.raceSession);assert.equal(live.fin.rent,0);
live=setup();live.day=4;live.h=17;S.start(live);A.tick();assert.ok(!live.camps.offer);
console.log('PASS next-month booking, mid-session cancellation, summer reset, no end-of-winter overrun');
