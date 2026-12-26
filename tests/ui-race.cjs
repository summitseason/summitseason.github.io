const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../ui.js'),'utf8'),nodes={};
const $=id=>nodes[id]??={hidden:false,textContent:'',focus(){}};
let err='Los últimos metros tienen demasiada pendiente para frenar al llegar.',ordered=0,rendered=0;
const S={RACE:{inspect:()=>({err}),job:()=>({c:100})},order:()=>{ordered++}};
const run=vm.runInNewContext(src.slice(src.indexOf('const ask ='),src.indexOf('const SON ='))+'\nconvertRaceCourse;',{$,S,tx:x=>x,sfx(){},show(){rendered++},panel:'sel'});
run({id:1});assert.equal($('ask').hidden,false);assert.equal($('askp').textContent,err);assert.equal($('askn').hidden,true);assert.equal($('asky').textContent,'Cerrar');$('asky').onclick();assert.equal($('ask').hidden,true);assert.equal(ordered,0);
err='';run({id:1});assert.equal(ordered,1);assert.equal(rendered,1);
assert.ok(src.includes("data-a=\"race-session\""));assert.ok(src.includes("data-t=\"beginner\""));assert.ok(src.includes("data-t=\"sled\""));assert.ok(!src.includes("RT.jobTech("));assert.ok(!src.includes("data-a=\"research\""));
console.log('PASS permitted race conversion, persistent validation, distinct family controls and no research UI');
assert.doesNotMatch(src,/Iniciar entrenamiento|Finalizar entrenamiento|data-mode="training"/);
const L=require('../lang.js');
for(const id of L.ids){
 if(id!=='es')require('../lang-'+id+'.js');
 L.set(id);
 const r={pisteId:1,id:77,tier:0,piste:'Ardonés',mode:'training',fee:2500,start:1,athletes:8,coaches:2,weeks:1};
 const lane={id:1,race:{}},G={day:0,h:11,camps:{offer:r,prestige:0},pistes:[lane]};
 const S={CAMPS:{name:()=>L.tx('Club local'),course:()=>lane,possible:()=>true,status:()=>G.camps.offer?'offer':'booked',conflict:()=>!!G.camps.booking},RACE:{local:()=>false,ready:()=>true,active:()=>false,booked:()=>null,crossings:()=>[{name:'A < B'}]},weatherDates:()=>[new Date(2026,11,8),new Date(2026,11,15)]};
 const source=src.slice(src.indexOf('const raceCrossNote ='),src.indexOf('const raceInfo ='));
 const panel=vm.runInNewContext(source+'\n({campPanel,campLink,raceSessions})',{S,G,tx:L.tx,L10:L,esc:x=>x.replaceAll('<','&lt;'),eur:String,head:L.tx,kv:(a,b)=>a+b,wk:String,num:String,sgn:String});
 const html=panel.campPanel();
 assert.match(html,/2500/);assert.match(html,/A &lt; B/);assert.match(html,/data-a="camp-yes"/);assert.match(html,/data-a="camp-no"/);
 assert.ok(panel.campLink().includes('Ardonés'));assert.ok(!panel.raceSessions(lane).includes('training'));
 if(id!=='es')assert.notEqual(L.tx('Alquiler de pistas'),'Alquiler de pistas');
 G.camps.offer=null;G.camps.booking=r;
 assert.doesNotMatch(panel.campPanel(),/camp-yes/);assert.match(panel.campPanel(),/camp-cancel/);assert.equal(panel.raceSessions(lane),'');
}
console.log('PASS rental panel, dates, closures, offer decisions and no free training in all six languages');
