// Decisiones del visitante. Solo se puntúan destinos que la red de pistas permite.
(function(root){
root.ESQUIADORES=(S,{skiable,SUIT,secs,need})=>{
  const {clamp}=S;
  const profiles=['Evitar colas','Buena nieve','Explorar','Esquiar con calma'];
  const profile=g=>g.preference??0;
  const init=(g,restored,familyOnly)=>{
    const G=S.G;
    // Regresan en una plaza de la demanda ya calculada, sin sumar otro forfait.
    if(!restored&&!familyOnly&&G.regulars?.length&&g.w%1.5<.3){
      const previous=G.regulars.pop();
      g.name=previous.name;g.skill=previous.skill;g.col=previous.col;
      g.board=previous.board;g.preference=previous.preference;g.returning=true;
      if(g.skill>0)g.learn=false;
    }
    g.preference??=Math.min(3,Math.floor(g.w/1.5));
    g.lunch=12+(g.brio-.88)*7.5;
    g.visited=0;
  };
  // Solo datos del visitante y un identificador de grupo. La ruta se
  // vuelve a elegir al cargar, igual que los accesos y coches del juego.
  const fields=['name','skill','col','board','preference','lunch','returning','taught',
    'practice','ate','runs','visited','sat','learn','gear','hun','wc','tir','leaveH','did'];
  function snapshot(g){
    return [g.party?.members[0].id??null,...fields.map(k=>g[k]??null)];
  }
  function restore(guests,rows){
    const groups=new Map();
    guests.forEach((g,i)=>{
      const row=rows?.[i];if(!Array.isArray(row))return;
      fields.forEach((k,j)=>{if(row[j+1]!=null)g[k]=row[j+1];});
      if(row[0]==null)return;
      if(!groups.has(row[0]))groups.set(row[0],[]);
      groups.get(row[0]).push(g);
    });
    for(const members of groups.values())group(members);
  }
  function remember(g){
    if(g.recorded||g.runs<1||g.sat<75)return;
    g.recorded=true;
    const pool=S.G.nextRegulars??=[];
    if(pool.length>=96)return;
    pool.push({name:g.name,skill:g.skill,board:g.board,col:g.col,preference:profile(g)});
  }
  function newSeason(){
    const G=S.G;
    G.regulars=G.nextRegulars||[];
    G.nextRegulars=[];
  }
  // No se guarda ninguna referencia a otros visitantes en la partida.
  function group(members){
    if(members.length<2)return;
    const party={size:members.length,
      family:members.some(g=>g.skill===0),members};
    for(const g of members){g.party=party;g.lunch=members[0].lunch;}
  }
  function meet(g,l){
    return g.party?.members.some(a=>a!==g&&a.st==='ride'&&a.l===l);
  }
  function level(g){
    if(!g.party)return g.skill;
    let s=g.skill;
    for(const a of g.party.members)if(!a.leave&&a.st!=='out'&&a.st!=='hurt'&&
      (a.l&&a.l===g.l||S.dist(a.x,a.z,g.x,g.z)<12))s=Math.min(s,a.skill);
    return s;
  }
  // Acuerdos breves en la misma estación. Un cierre o una separación larga
  // disuelve el acuerdo sin esperar indefinidamente al resto.
  function agree(g,key,origin,options,choose){
    if(!g.party)return choose(options);
    const plan=g.party[key],t=S.G.t;
    if(plan&&plan.origin===origin&&plan.until>=t&&plan.by!==g.id){
      const match=options.find(([o])=>(o.p||o.m||o)===plan.target);
      if(match&&match[1]>=Math.max(...options.map(x=>x[1]))*.14)return match[0];
    }
    const o=choose(options);
    g.party[key]={origin,until:t+9,by:g.id,target:o.p||o.m||o};
    return o;
  }
  function delay(l){
    const R=S.R,r=R.lift[l.id],now=Math.floor(S.G.t*4);
    // Una sola lectura por intervalo, compartida por todos los visitantes.
    if(R.inboundAt!==now){
      R.inboundAt=now;
      for(const lift of Object.values(R.lift))lift.inbound=0;
      for(const a of R.guests)if(a.st==='walk'&&a.then==='queue'&&a.l&&R.lift[a.l.id])
        R.lift[a.l.id].inbound++;
    }
    return (r.down||0)+(r.q.length+.72*(r.inbound||0))/Math.max(.05,S.rateDe(l,r.L));
  }
  function waitFactor(g,l){
    const d=delay(l)/(profile(g)===0?2.3:4.7);
    return 1/(1+d+d*d*.55);
  }
  // Una misma pista puede estar recién pisada arriba y helada en la llegada.
  // Se comparte la lectura del manto durante un segundo de simulación.
  const surfaces=new WeakMap();
  function surface(p){
    const time=Math.floor(S.G.t),old=surfaces.get(p);
    let value=old?.value;
    if(!old||old.time!==time||old.sec!==p.sec){
      const h=secs(p);
      value=h.reduce((n,y,i)=>n+S.kind(y,p.sec[i])[1],0)/h.length;
      surfaces.set(p,{time,sec:p.sec,value});
    }
    return value*clamp((p.sn-need(p)+6)/22,.27,1)*clamp(.24+p.q/120,.25,1.08);
  }
  function piste(g,p){
    const type=profile(g),times=g.did['p'+p.id]||0;
    const snow=surface(p),busy=S.R.pj[p.id].n*20/(p.len*S.widthMean(p));
    const variety=type===2?2.1:type===3 ? .18 : .6;
    const ability=level(g);
    const comfort=(SUIT[g.skill][p.diff]*.65+SUIT[ability][p.diff]*.35)*(p.diff>ability+1 ? .08 : 1);
    return (.015+comfort)*Math.pow(snow,type===1?2:1)/
      ((1+times*variety)*(1+busy*(type===3?1.6:.85)));
  }
  function lift(g,l){
    const r=S.R.lift[l.id];
    let best=0;
    for(const o of r.out)if(skiable(g,o.p))best=Math.max(best,piste(g,o.p));
    const novelty=profile(g)===2&&!g.did['l'+l.id]?1.45:1;
    const transfer=r.links.length ? .14 : .035;
    return (best+transfer*r.val[g.skill])*waitFactor(g,l)*novelty;
  }
  function suitable(g,choices){
    const ability=level(g);
    const easy=o=>!o.p||o.p.diff<=ability+1;
    const own=o=>!o.p||o.p.diff<=g.skill+1;
    const shared=choices.filter(([o])=>easy(o));
    if(shared.length)return shared;
    const individual=choices.filter(([o])=>own(o));
    return individual.length?individual:choices;
  }
  function pace(g,p){
    if(!g.party)return g.skill;
    let s=g.skill;
    for(const a of g.party.members)if((a.st==='ski'&&a.p===p&&Math.abs(a.s-g.s)<15)||
      (a.l&&a.l===g.l&&(a.st==='regroup'||a.st==='ride'||a.st==='walk'&&a.rp?.p===p)))s=Math.min(s,a.skill);
    return s;
  }
  function meal(g){
    return g.hun>70||(g.hun>27&&S.G.h>=(g.lunch??12.5)&&S.G.h<15&&!g.ate);
  }
  function lesson(g){
    g.learn=false;g.taught=true;
    if(Math.random()<.6)g.skill=1;
  }
  function practice(g,p){
    const key='seen'+p.id;
    if(!g.did[key]){g.did[key]=1;g.visited=(g.visited||0)+1;}
    if(g.taught&&g.skill===0&&p.diff<=1&&p.use!=='sled'){
      g.practice=(g.practice||0)+1;
      if(g.practice>=2)g.skill=1;
    }
  }
  return {profiles,init,snapshot,restore,remember,newSeason,group,meet,level,agree,delay,waitFactor,piste,lift,suitable,pace,meal,lesson,practice};
};
})(typeof window!='undefined'?window:globalThis);
