const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
let seed=827;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const S=require(path.resolve('sim.js')),ai=S.IA;
let G=S.sandbox('masella');S.start(G);S.openSeason();
function lift(x){
 const l=S.addLift('telesilla',{ax:x,az:84,bx:x,bz:42,cost:3000});l.ob=null;return l;
}
function slope(x,diff){
 const p=S.addPiste(S.makePts([[x,42],[x-3,60],[x,84]]));
 p.ob=null;p.diff=diff;p.sn=65;p.sec.fill(65);p.q=90;return p;
}
const a=lift(-5),b=lift(5),green=slope(-5,0),blue=slope(5,1),black=slope(9,3);
G.h=10;S.rebuild();S.R.cars=[];S.R.come=[];
const guest=(id,skill=1)=>({id,name:'Alba',skill,skill0:skill,brio:1,gear:true,learn:false,board:false,col:2,x:0,z:84,tx:0,tz:84,
 st:'walk',then:'think',sat:78,hun:10,wc:0,tir:0,runs:0,did:{},leaveH:16,w:1,dir:0,baja:0,preference:0,lunch:13});
const one=guest(11,0),two=guest(12,2);
ai.group([one,two]);assert.equal(one.party,two.party);
assert.ok(one.party.family);
assert.deepEqual(ai.suitable(two,[[{p:black},100],[{p:blue},1]]).map(x=>x[0].p.id),[blue.id]);
const opts=[[a,1],[b,1]];
assert.equal(ai.agree(one,'lift',0,opts,c=>c[0][0]),a);
assert.equal(ai.agree(two,'lift',0,opts,c=>c[1][0]),a);
assert.equal(ai.agree(two,'lift',0,[[b,1]],c=>c[0][0]),b,'cannot follow to closed destination');
const tourist=guest(13);tourist.preference=1;
const groomed=ai.piste(tourist,blue);blue.q=25;blue.sn=12;
assert.ok(ai.piste(tourist,blue)<groomed/3);blue.q=90;blue.sn=65;
tourist.preference=2;const fresh=ai.piste(tourist,blue);tourist.did['p'+blue.id]=1;
assert.ok(ai.piste(tourist,blue)<fresh/2);
const empty=ai.lift(one,a);
S.R.lift[a.id].q=Array(40).fill({});
assert.ok(ai.lift(one,a)<empty*.3);S.R.lift[a.id].q=[];
S.R.guests=Array.from({length:24},()=>({st:'walk',then:'queue',l:a}));
G.t+=1;assert.ok(ai.lift(one,a)<empty*.6);
G.t+=1;S.R.guests=[one,two];ai.group([one,two]);
S.tick(.06);assert.equal(one.l,two.l);assert.equal(one.then,'queue');
const seen=new Set();
for(let i=0;i<800&&!two.runs;i++){
 S.tick(.06);for(const g of [one,two])if(g.st==='ski')seen.add(g.p.id);
}
assert.ok(one.runs||two.runs);assert.ok(seen.size>0);assert.ok(!seen.has(black.id));
assert.ok(one.p===two.p,'real companions follow the same run');
console.log('PASS group route, age-independent difficulty, snow, variety, queues and predicted demand');
const pupil=guest(23,0);
pupil.hun=42;G.h=12;assert.ok(!ai.meal(pupil));G.h=13;assert.ok(ai.meal(pupil));pupil.ate=true;assert.ok(!ai.meal(pupil));
const savedRandom=Math.random;Math.random=()=>.95;ai.lesson(pupil);Math.random=savedRandom;
assert.equal(pupil.skill,0);ai.practice(pupil,green);assert.equal(pupil.skill,0);
ai.practice(pupil,blue);assert.equal(pupil.skill,1);ai.practice(pupil,blue);assert.equal(pupil.visited,2);
const unhappy={...pupil,runs:5,sat:30};ai.remember(unhappy);assert.ok(!G.nextRegulars?.length);
pupil.runs=2;pupil.sat=85;pupil.preference=2;ai.remember(pupil);ai.remember(pupil);
assert.equal(G.nextRegulars.length,1);
const oldSkill=one.skill;one.returning=true;one.taught=true;
const save=S.save();assert.equal(save.profiles.length,2);
const income=save.fin.forfaits;S.start(save);G=S.G;
const [u,v]=S.R.guests;assert.equal(u.party,v.party);assert.ok(u.party);
assert.equal(u.skill,oldSkill);assert.equal(u.runs,one.runs);
assert.ok(u.returning&&u.taught);assert.equal(G.fin.forfaits,income);
S.closeSeason();S.openSeason();assert.ok(G.regulars.length>0);
const before=G.fin.forfaits,slots=G.regulars.length;
for(let i=0;i<slots;i++){
 const returned=guest(40+i);returned.w=.01;ai.init(returned,false,false);assert.ok(returned.returning);
 if(i===slots-1){assert.equal(returned.name,pupil.name);assert.equal(returned.skill,1);assert.equal(returned.preference,2);}
}
assert.equal(G.fin.forfaits,before);assert.equal(G.regulars.length,0);
const legacy=S.save();delete legacy.profiles;delete legacy.regulars;delete legacy.nextRegulars;legacy.present=2;legacy.h=10;
S.start(legacy);assert.equal(S.R.guests.length,2);
console.log('PASS meal window, lesson plus practice, save/restore, returning guests, legacy saves');
const L=global.LANG;
for(const k of L.ids){
 if(k!=='es')require(path.resolve('lang-'+k+'.js'));
 L.set(k);L.miss={};
 for(const text of [...ai.profiles,'Prioridad','En familia','Con amigos','En grupo','Repiten temporada','Visitante habitual','Clase completada','Pistas distintas','Sí','Hemos podido esquiar juntos','He descubierto nuevas pistas'])L.tx(text);
 assert.equal(Object.keys(L.miss).length,0,k);
}
console.log('PASS all six languages');
