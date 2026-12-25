const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js'));
const g=S.sandbox('masella');S.start(g);
function find(use){
 for(let x=S.HUB.x-32;x<S.HUB.x+33;x+=2)for(let z=S.HUB.z-32;z<S.HUB.z+33;z+=2)for(let a=0;a<8;a++){
  const t=a*Math.PI/4,p=S.makePts([[x,z],[x+10*Math.cos(t),z+10*Math.sin(t)]]),w=p.map(()=>1.8);
  if(!S.checkPiste(p,w,use)&&S.familyAccess({pts:p,use}))return [p,w];
 }
}
const b=find('beginner');assert.ok(b,'accessible gentle beginner terrain');
const p=S.addPiste(...b,'beginner');assert.equal(p.use,'beginner');assert.ok(p.ob);assert.equal(S.familyAccess(p),true);assert.ok(S.checkResize(p,p.pts.map(()=>.65)));assert.ok(!g.areas?.length);assert.ok(S.familyLift(p));
const s=find('sled');assert.ok(s,'accessible sled terrain');const q=S.addPiste(...s,'sled');assert.ok(q.ob);assert.ok(S.checkPiste(s[0],s[1]));assert.ok(S.checkPiste(s[0],s[1],'beginner'));assert.equal(S.pisteColor(q),'#e5a545');
S.openSeason();assert.equal(p.ob,null);assert.equal(q.ob,null);
for(const o of [p,q]){o.sn=80;o.sec=o.sec.map(()=>80);o.lit=1;}
S.rebuild();assert.ok(S.nightEligible(p)&&S.nightEligible(q));assert.ok(S.hasNight());assert.ok(S.totalLen()<p.len+q.len);assert.ok(S.demand()>0);
assert.ok(!S.R.pj[p.id].br.some(j=>j.p===q)&&!S.R.pj[q.id].end.length);
const save=S.save();S.start(save);assert.equal(save.pistes[0].use,'beginner');assert.equal(save.pistes[1].use,'sled');assert.equal(save.pistes[0].widths[0],1.8);
console.log('PASS family zones: native works, access and integrated lift, width validation, separation, lighting, demand, save compatibility');
const [pp,qq]=save.pistes;save.h=9.5;save.fc[0].t=-8;S.R.come=[];
for(const o of [pp,qq]){o.sn=90;o.sec=o.sec.map(()=>90);}
const e=pp.pts.at(-1),school={id:save.nid++,t:'escuela',x:e[0]+5,z:e[1]+4,a:0,ob:null,use:0,earn:0};save.blds.push(school);S.rebuild();
function guest(id,p,skill,learn){const [x,z]=p.pts.at(-1);return {id,name:'Tester',skill,learn,gear:skill===0,x,z,st:'walk',then:'think',tx:x,tz:z,sat:70,hun:10,wc:10,tir:0,leaveH:16,runs:0,did:{},brio:1,baja:0,w:0,dir:0,col:1};}
const pupil=guest(100001,pp,0,true),sledder=guest(100002,qq,1,false);S.R.guests.push(pupil,sledder);
const trace=new Set();for(let i=0;i<1500&&(!pp.lessons||!qq.today);i++){S.tick(.06);for(const v of [pupil,sledder])trace.add(v.then+':'+v.st);}
assert.ok(trace.has('queue:walk')&&trace.has('familyRun:walk')&&trace.has('familyRun:ski'),'visitors use the included lift then descend: '+[...trace]);
assert.ok(pp.lessons>0&&school.earn>0&&school.use>0,'lesson finishes on beginner piste and credits school');assert.ok(qq.today>0&&sledder.did['family'+qq.id]>0,'sledder completes real descent');
const T=require(path.resolve('lib/three.min.js'));global.THREE=T;global.window=global;vm.runInThisContext(fs.readFileSync('gente.js','utf8'));
for(const k of ['trineo','andaTrineo'])for(const lo of [0,1]){const m=GENTE.geo(k,1,lo);assert.equal(m.attributes.position.count,m.attributes.pos2.count);assert.ok(m.attributes.position.array.every(Number.isFinite));}
console.log('PASS family visits, lift return, downhill simulation, ski-school income, sled geometry');
