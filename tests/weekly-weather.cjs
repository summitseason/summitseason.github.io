const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,process.argv[2]||'..'));vm.runInThisContext('(function(module){'+fs.readFileSync('maps.js','utf8')+'})(undefined)');vm.runInThisContext(fs.readFileSync('maps/masella.js','utf8'));
const S=require(path.resolve('sim.js'));const g=S.sandbox('masella');S.start(g);S.openSeason();
// JSON stores -0 as 0. Keep all other values and types exact when comparing a saved forecast.
const normal=q=>Object.fromEntries(Object.entries(q).map(([k,v])=>[k,Object.is(v,-0)?0:v]));
const initial=g.fc.map(q=>({...q})),firstClimate={...g.wxClimate};assert.deepEqual(initial.map(q=>q.week),[0,1,2,3]);
let prev=g.fc[0],seen=[0],saveChecked=false;let max=0;
while(!S.G.sum&&max++<100000){S.tick(.06);const g=S.G;if(g.sum)break;const now=g.fc[0];if(now.week===prev.week){assert.equal(now,prev,'forecast must not be re-randomised during a week');continue;}
 assert.equal(now.week,prev.week+1);seen.push(now.week);if(now.week<=3)assert.deepEqual(normal(now),normal(initial[now.week]));prev=now;
 if(now.week===2&&!saveChecked){const b=S.save();S.start(b);assert.deepEqual(S.G.wxClimate,firstClimate);assert.deepEqual(S.G.fc,b.fc);prev=S.G.fc[0];saveChecked=true;}
}
assert.deepEqual(seen,Array.from({length:20},(_,i)=>i));assert.ok(saveChecked);assert.ok(S.G.sum);
let min=Infinity,high=0,longest=0;for(let i=0;i<500;i++){const f=S.weatherGenerate(),sum=f.reduce((a,b)=>a+b.s,0);min=Math.min(sum,min);high=Math.max(sum,high);let dry=0;for(const w of f){dry=w.s?0:dry+1;longest=Math.max(longest,dry);}}
assert.ok(high>min*2);assert.ok(longest>=5);assert.ok(min<100&&high>180);console.log('PASS 20 sequential forecast blocks, 3 weeks of stable forecast, save/load, dry and snowy winters', {min,high,longest});
