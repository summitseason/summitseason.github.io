const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
process.chdir(path.resolve(__dirname,'..'));vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js')),X=S.DEP,R=S.RETOS;
let g=S.fresh('masella');S.start(g);assert.equal(S.largo(),5);assert.equal(g.research.points,8);
R.earn(100);assert.equal(S.elige('tricable'),false);assert.equal(S.elige('biplaza'),true);assert.equal(S.elige('telesilla'),true);assert.equal(g.research.points,62);assert.equal(S.elige('telesilla'),false);
const old=S.save();delete old.research;old.elige=2;old.lib.push('cabina');S.start(old);assert.ok(S.libre('cabina')&&S.libre('rapido'));assert.equal(old.research.points,32);
assert.ok(!X.book('olympic'));old.stars=5;assert.ok(!X.book('olympic'));assert.ok(X.require('olympic').some(r=>!r.ok));
const legacy=S.save();legacy.cal=17;legacy.sum=null;legacy.day=10;legacy.h=11;S.start(legacy);assert.equal(legacy.day,2);assert.equal(legacy.cal,5);
const sand=Object.assign(S.sandbox('masella'),{tuto:1,real:0,sum:{w:26}});S.start(sand);assert.ok(R.nodes.every(n=>S.libre(n.id)));
let site=null;for(let z=50;z<80&&!site;z+=2)for(let x=-35;x<35;x+=2){const p=[x,z],q=[x+7,z+7];if(!X.info('beginner',p,q).err){site=[p,q];break;}}
assert.ok(site,'gentle terrain for beginner zone');const area=X.add('beginner',...site);assert.equal(area.t,'beginner');assert.ok(sand.areas.includes(area));assert.ok(X.info('sled',...site).err);assert.equal(X.upgrade(area.id,'guns'),true);
const save=S.save();S.start(save);assert.equal(save.areas.length,1);assert.ok(save.areas[0].guns);X.remove(area.id);assert.equal(save.areas.length,0);
console.log('PASS research, prerequisites, migrated save, prestige-independent technologies, event requirements, resizable areas, persistence');
for(const speed of [1,2,3]){
 const g=Object.assign(S.sandbox('masella'),{tuto:1,real:0,sum:{w:26}});S.start(g);S.openSeason();
 const start=g.season;let real=0;const dt=.1;
 while(!g.sum&&real<1300){let t=dt*S.NOC.vel()*S.NOC.mult(speed);while(t>1e-8){const step=Math.min(t,.06);S.tick(step);t-=step;}real+=dt;}
 const expected=1200/S.NOC.mult(speed);assert.ok(g.sum,'season closed');assert.ok(Math.abs(real-expected)<3,`speed ${speed}: ${real} vs ${expected}`);
 assert.equal(g.hist.filter(r=>r.s===start).length,5); console.log('PASS speed',speed,real.toFixed(1),'seconds');
}
