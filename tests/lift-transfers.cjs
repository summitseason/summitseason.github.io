const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');
vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js'));
global.window=global;
vm.runInThisContext(fs.readFileSync('movimiento.js','utf8'));
const cam={position:{clone(){return {}; }},getWorldDirection(){}};
let seed=79;Math.random=()=>Math.max(.001,(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const G=S.sandbox('masella');S.start(G);S.openSeason();
const lift=(ax,az,bx,bz)=>{const l=S.addLift('telesilla',{ax,az,bx,bz,cost:1000});l.ob=null;return l;};
const track=(raw,w=1)=>{
  const pts=S.makePts(raw),p=S.addPiste(pts,pts.map((_,k)=>typeof w==='function'?w(k):w));
  p.sn=80;p.sec.fill(80);p.diff=1;p.ob=null;return p;
};
// La estación B está en el interior del radio de enlace antiguo, a media pista.
const A=lift(15,84,15,32),B=lift(-5,57,-30,18);
const curve=track([[15,32],[-6,32],[-6,48],[-2,68],[0,84]],i=>i<6?.65:i<14?1.8:1);
const other=track([[-30,18],[-28,44],[-5,57]]);
const parallel=track([[-17,37],[-17,59]],.65);
const cafe={id:G.nid++,t:'cafe',x:6,z:55,a:0,ob:null,use:0,earn:0};G.blds.push(cafe);
S.rebuild();
function begin(l,overrides={}){
  const r=S.R.lift[l.id];r.ph=r.L-.001;r.dwell=0;
  const g={id:9001,st:'ride',l,x:l.bx,z:l.bz,skill:1,sat:80,hun:0,wc:0,tir:0,gear:true,learn:false,dir:0,w:.34,brio:1,leaveH:16,runs:0,did:{},...overrides};
  G.h=overrides.nightSki?19:10;S.R.come=[];S.R.cars=[];S.R.guests=[g];
  for(const q of Object.values(S.R.lift)){q.q=[];q.car.forEach(c=>c.length=0);}
  r.car[0].push(g);S.tick(.02);return g;
}
function trace(g,onStep=()=>{}){
  const seen=new Set();let offset=0,steps=0;
  while(++steps<700){
    MOV.paso(.03);MOV.sigue(cam,400);
    if(g.st==='ski'){
      const shown=MOV.donde(g);
      assert.equal(shown.x,g.x);assert.equal(shown.z,g.z);
      const p=g.p,k=g.s/2,i=Math.min(p.pts.length-2,Math.floor(k)),d=S.segDist(g.x,g.z,...p.pts[i],...p.pts[i+1]);
      assert.ok(d<=1.55*S.widthAt(p,k)+1e-6,'skier outside marked width');
      if(p===curve&&i===9)offset=g.x;
      seen.add(p);
    }
    if(g.st==='walk'&&g.runs&&S.dist(g.x,g.z,0,84)<2)return {seen,offset,l:null,base:true};
    if(g.st==='walk'&&g.then==='queue'){
      assert.ok(S.dist(g.x,g.z,g.l.ax,g.l.az)<=8.1,'cross-country queue shortcut');
      return {seen,offset,l:g.l};
    }
    if(g.st==='walk'&&g.then==='return')return {seen,offset,l:null};
    onStep(g);S.tick(steps%2?.06:.03);
  }
  assert.fail('visitor never found an exit: '+g.st+' '+g.then);
}
const offsets=new Set();
for(let i=0;i<32;i++){
  const g=begin(A,{hun:i%2?70:0});
  assert.equal(g.st,'ski','follow the curve instead of walking to a queue or cafe');
  const t=trace(g);assert.equal(t.l,B);assert.deepEqual([...t.seen],[curve]);assert.ok(t.offset<-2);
  assert.equal(g.runs,1);offsets.add(t.offset.toFixed(2));
}
assert.ok(offsets.size>10,'varied turns');
assert.ok(!S.R.lift[A.id].links.includes(B));
assert.ok(!S.R.pj[curve.id].joins.some(t=>t.p===parallel));
console.log('PASS 32 curved transfers, changing widths, intermediate lift and distant café');
// Cierre sobre la marcha: seguir por la pista hasta el valle.
let closed=false;
const t=trace(begin(A),g=>{if(g.st==='ski'&&g.s>10&&!closed){B.closed=1;closed=true;S.rebuild();}});
assert.ok(closed&&t.base);assert.notEqual(t.l,B);assert.deepEqual([...t.seen],[curve]);
B.closed=0;curve.race={};G.raceSession={day:G.day,season:G.season,pisteId:curve.id,mode:'training'};S.rebuild();
const stranded=begin(A);assert.notEqual(stranded.st,'ski');assert.notEqual(stranded.then,'queue');
assert.ok(stranded.oculto>0,'no straight line over grass when isolated');
G.raceSession=null;delete curve.race;S.rebuild();
console.log('PASS closure mid-run, training reservation and isolated station');
// La única salida es un empalme real con una segunda pista.
const C=lift(75,84,60,8),D=lift(42,62,20,20);
const first=track([[60,8],[60,42],[68,45]]),branch=track([[60,32],[44,41],[42,62]]);
track([[20,20],[23,46],[42,62]]);S.rebuild();
const connected=trace(begin(C));assert.equal(connected.l,D);assert.deepEqual([...connected.seen],[first,branch]);
const detour=track([[60,38],[74,52],[85,65]]),F=lift(85,65,112,25);
track([[112,25],[110,54],[85,65]]);S.rebuild();
const changed=trace(begin(C),g=>{if(g.s>8&&!branch.closed){branch.closed=1;S.rebuild();}});
assert.equal(changed.l,F);assert.deepEqual([...changed.seen],[first,detour]);
detour.closed=1;
const E=lift(63,8,90,-14);track([[90,-14],[63,8]]);S.rebuild();
assert.ok(S.R.lift[C.id].links.includes(E),'neighbouring terminals');
branch.closed=1;S.rebuild();
assert.equal(trace(begin(C)).l,E,'local alternative when a connector is closed');
console.log('PASS actual junction, connected descent and short station transfer');

const H=lift(57,8,32,-14);track([[32,-14],[57,8]]);S.rebuild();
assert.ok([H,E].includes(trace(begin(C)).l),'multiple nearby terminals');
G.h=19;G.noc={ski:1,v:[],mec:[]};S.R.come=[];curve.lit=1;S.rebuild();
assert.ok(S.nightEligible(curve));assert.ok(!S.nightEligible(other));
const late=begin(A,{nightSki:true,leaveH:21});G.h=19;
assert.ok(trace(late).base,'unlit lift excluded after dark');
console.log('PASS multiple terminals, rerouting and night restrictions');
