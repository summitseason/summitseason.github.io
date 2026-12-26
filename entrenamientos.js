// Las semanas se comparten con el parte de nieve. Las reservas se guardan por id,
// nunca por referencia a un objeto 3D o a una pista de una partida anterior.
(function(root){
root.CAMPAMENTOS=(S,{pay,tx,lv})=>{
 const C=S.RACE, A={}, g=()=>S.G;
 const groups=[
  ['Club local',1,2500,8,2],['Club profesional',1,6000,14,2],
  ['Federación nacional',2,18000,20,3],['Selección internacional',2,35000,26,4],
  ['Copa nacional',1,12000,24,3],['Copa internacional',1,26000,32,4]
 ];
 A.name=r=>tx(groups[r.tier][0]);
 A.course=r=>g().pistes.find(p=>p.id===r?.pisteId);
 A.load=()=>{
  const G=g();
  G.camps??={prestige:0,serial:0,visits:0};
  G.fin.rent??=0;
  if(G.raceSession?.mode==='training'&&!G.raceSession.contract)G.raceSession=null;
  const a=G.camps;
  if(G.sum||a.season!==G.season)A.reset();
  else if(G.raceSession?.contract&&G.raceSession.contract!==a.booking?.id)G.raceSession=null;
 };
 A.reset=()=>{
  const G=g(),a=G.camps;
  if(G.raceSession?.contract)G.raceSession=null;
  Object.assign(a,{offer:null,booking:null,season:G.season,next:0});
 };
 A.status=r=>r===g().camps.offer?'offer':r?.started?'active':'booked';
 // Una sesión libre de competición termina a las 18 h de su mes simulado.
 A.conflict=()=>{const r=g().camps?.booking;return !!r&&Math.floor(r.start/4)===g().day;};
 A.possible=r=>{
  const G=g(),p=A.course(r);
  return !!p&&!G.sum&&r.season===G.season&&C.ready(p)&&!C.active(C.booked());
 };
 function request(w){
  const G=g(),a=G.camps;
  if(w<a.next||G.tuto||G.ev?.k==='carrera'||C.active(C.booked()))return;
  const eligible=C.candidates().filter(C.ready);
  if(!eligible.length)return;
  // El último cuarto de cada mes transcurre de noche. Evita reservarlo
  // y ofrece margen para decidir cuando la pista se abra cerca del cambio.
  const level=a.prestige>=6?3:a.prestige>=3?2:a.prestige>=1?1:0;
  const cup=a.prestige>=3&&a.visits%3===0&&a.cupAt!==a.visits;
  const tier=cup?(level===3?5:4):level;
  const [,weeks,fee,athletes,coaches]=groups[tier];
  let start=w+1;
  if(S.NOC.parte(G.h)*4-w%4>.74)start++;
  if(start%4+weeks>3)start+=4-start%4;
  if(start+weeks>S.largo()*4)return;
  const p=eligible[a.serial%eligible.length];
  const r={id:++a.serial,season:G.season,pisteId:p.id,piste:p.name,start,weeks,fee,athletes,coaches,tier,mode:cup?'race':'training'};
  if(cup)a.cupAt=a.visits;
  a.offer=r;a.next=start+1;
  S.on('camp',{kind:'offer',r});
 }
 A.answer=(id,yes)=>{
  const G=g(),a=G.camps,r=a.offer;
  if(!r||id!==r.id||G.sum||S.weatherWeek()>=r.start)return tx('Solicitud caducada');
  if(yes&&!A.possible(r))return tx('La pista debe estar preparada para competir.');
  a.offer=null;
  if(yes)a.booking=r;
  else a.last={...r,result:'declined'};
  S.on('camp',{kind:yes?'booked':'declined',r});
 };
 function teamSpend(r){
  const G=g(),team=r.athletes+r.coaches;
  // Usa solo camas libres tras la ocupación ordinaria prevista del pueblo.
  const occ=S.clamp(G.rep/80,.2,1)*S.clamp(S.totalLen()/600,.2,1)*S.clamp(.75+S.semana().f*.25,.8,1.15);
  let guests=team,meals=team,hotel=0,food=0;
  for(const b of G.blds){
   if(b.ob||b.closed)continue;
   if(b.t==='hotel'&&guests){
    const n=Math.min(guests,Math.floor(S.plazasDe(b)*Math.max(0,1-occ))),v=n*60;
    hotel+=v;guests-=n;b.earn=(b.earn||0)+v;
   }
   if(['restaurante','terraza','cafe'].includes(b.t)&&meals){
    const n=Math.min(meals,Math.max(0,S.plazasDe(b)-(b.in||0)));
    const v=n*Math.round(S.BLDS[b.t].pay*lv(b).pay);
    food+=v;meals-=n;b.earn=(b.earn||0)+v;
   }
  }
  if(hotel)pay(hotel,'hotel');if(food)pay(food,'servicios');
  r.hotel=(r.hotel||0)+hotel;r.food=(r.food||0)+food;
 }
 function end(result){
  const G=g(),a=G.camps,r=a.booking;
  if(!r)return;
  a.booking=null;
  if(G.raceSession?.contract===r.id)G.raceSession=null;
  if(result==='completed'){
   pay(r.fee,'rent');a.prestige+=r.mode==='race'?2:1;
   a.visits++;
  }
  a.last={...r,result};a.next=Math.max(a.next,S.weatherWeek()+1);
  S.rebuild();S.on('work');S.on('camp',{kind:result,r});
 }
 A.cancel=id=>{if(g().camps.booking?.id===id)end('cancelled');};
 A.tick=()=>{
  const G=g(),a=G.camps,w=S.weatherWeek();
  if(G.sum)return;
  if(G.season!==a.season)A.reset();
  if(a.offer&&(w>=a.offer.start||!A.course(a.offer))){
   const r=a.offer;a.offer=null;a.last={...r,result:'expired'};S.on('camp',{kind:'expired',r});
  }
  const r=a.booking;
  if(!r){
   if(!a.offer&&w>=a.next&&G.t>=(S.R.campCheck||0)){
    S.R.campCheck=G.t+1;request(w);
   }
   return;
  }
  const p=A.course(r);
  if(!p||p.closed||p.ob||!p.race)return end('cancelled');
  if(w<r.start)return;
  if(!r.started){
   if(w!==r.start||!A.possible(r)||G.h>=18)return end('cancelled');
   r.started=true;r.since=G.t;r.done=0;
   G.raceSession={pisteId:p.id,season:G.season,day:G.day,mode:r.mode,contract:r.id};
   S.rebuild();S.on('work');S.on('camp',{kind:'active',r});
  }
  if(G.raceSession?.contract!==r.id||!S.openP(p)||!S.linked(p)||!S.exits(p))return end('cancelled');
  // La tercera semana termina al cierre diurno. Nunca se cobra por una
  // sesión cancelada, ni se cuenta una semana dos veces al recargar.
  const through=Math.min(r.weeks,w-r.start+(G.h>=18&&w%4===2?1:0));
  while(r.done<through){
   teamSpend(r);r.done++;
   const wear=(r.athletes+4)/S.widthMean(p);
   p.q=Math.max(0,p.q-wear*.24);
   p.sec=p.sec.map(d=>Math.max(0,d-wear*.055));p.sn=Math.min(...p.sec);
  }
  if(r.done===r.weeks)return end('completed');
  if(r.done>0&&(p.sn<20||p.q<60))return end('cancelled');
 };
 return A;
};
})(typeof window!='undefined'?window:globalThis);
