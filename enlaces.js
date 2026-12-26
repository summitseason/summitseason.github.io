// Red dirigida de pistas. Los índices siempre avanzan cuesta abajo.
// Se reconstruye al cambiar la estación, no por visitante ni por fotograma.
(function (root) {
root.ENLACES = S => {
  const { dist, CAM, HUB } = S;
  const local = (x,z,a,b,r=8) => dist(x,z,a,b)<=r &&
    CAM.sube(x,z,a,b)<=2 && CAM.sube(a,b,x,z)<=2;
  const plaza = (x,z) => local(x,z,HUB.x,HUB.z,20) ||
    S.G.blds.some(b=>b.road&&!b.ob&&local(x,z,b.x,b.z,14));
  const nearest = (p,x,z) => {
    let k=-1, d=Infinity;
    for(let i=0;i<p.pts.length;i++){
      const m=dist(x,z,...p.pts[i]);
      if(m<d){k=i;d=m;}
    }
    return k;
  };
  const normal = p => !S.family(p);
  function build(){
    const {G,R}=S, tracks=G.pistes.filter(normal);
    // Índice espacial de los puntos muestreados cada dos unidades.
    const cells=new Map(), key=(a,b)=>a*2048+b;
    for(const p of tracks)p.pts.forEach(([x,z],i)=>{
      const h=key(Math.floor(x/6),Math.floor(z/6));
      if(!cells.has(h))cells.set(h,[]);
      cells.get(h).push({p,i,x,z,w:1.55*S.widthAt(p,i)});
    });
    for(const l of G.lifts){
      const r=R.lift[l.id];
      if(l.familyPisteId!=null){
        r.out=G.pistes.filter(p=>p.id===l.familyPisteId).map(p=>({p,i:0}));
        r.links=[];continue;
      }
      r.out=[];
      for(const p of tracks){
        // Una horquilla puede acercarse más a la estación que la propia salida.
        const i=local(l.bx,l.bz,...p.pts[0])?0:nearest(p,l.bx,l.bz);
        if(i>=0&&i<p.pts.length-3&&local(l.bx,l.bz,...p.pts[i]))r.out.push({p,i});
      }
      r.links=G.lifts.filter(m=>m!==l&&m.familyPisteId==null&&local(l.bx,l.bz,m.ax,m.az,6));
    }
    R.pj={};
    for(const p of G.pistes){
      const j=R.pj[p.id]={n:0,br:[],end:[],joins:[],exits:[],lleva:[],va:[]};
      if(!normal(p))continue;
      const last=p.pts.length-1, e=p.pts[last];
      // Una estación puede estar junto a la pista antes de que ésta termine.
      for(const l of G.lifts)if(l.familyPisteId==null){
        const i=local(...e,l.ax,l.az)?last:nearest(p,l.ax,l.az);
        if(i<0||!local(...p.pts[i],l.ax,l.az))continue;
        j.exits.push({i,l});
        if(i===last)j.lleva.push(l);
      }
      j.base=plaza(...e);
      // Solo un empalme por zona de contacto. Las franjas deben tocarse,
      // también al cambiar la anchura o si las pistas pasan en paralelo.
      const contacts=new Map();
      for(let i=1;i<=last;i++){
        const [x,z]=p.pts[i],a=Math.floor(x/6),b=Math.floor(z/6),w=1.55*S.widthAt(p,i);
        for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
          const cell=cells.get(key(u,v));if(!cell)continue;
          for(const t of cell){
            if(t.p===p||t.i>=t.p.pts.length-2)continue;
            const d=dist(x,z,t.x,t.z);
            if(d>w+t.w||!local(x,z,t.x,t.z))continue;
            let group=contacts.get(t.p);
            if(!group||i-group.last>2){
              group={last:i,d:Infinity,edge:{p:t.p}};
              contacts.set(t.p,group);j.joins.push(group.edge);
            }
            group.last=i;
            if(d<=group.d){
              group.d=d;Object.assign(group.edge,{i,to:t.i});
            }
          }
        }
      }
      for(const t of j.joins){
        if(t.i===last)j.end.push({p:t.p,i:t.to,up:0});
        else j.br.push(t);
      }
    }
    for(const p of tracks){
      const j=R.pj[p.id];
      j.va=[...new Set([...j.exits.map(e=>e.l),...j.joins.flatMap(t=>
        R.pj[t.p.id].exits.filter(e=>e.i>t.to).map(e=>e.l))])];
    }
  }

  // Busca primero sin cambiar de pista y luego por empalmes reales.
  // El plan conserva cada índice de entrada y salida, nunca una recta a la cola.
  function plan(start,canSki,weight){
    const pending=[{p:start.p,i:start.i,prev:null}], seen=new Map([[start.p,start.i]]);
    let base=null;
    for(const node of pending){
      const j=S.R.pj[node.p.id], last=node.p.pts.length-1;
      let chosen=null,total=0;
      for(const e of j.exits)if(e.i>=node.i+3){
        const w=weight(e.l);
        if(w>0&&Math.random()*(total+=w)<w)chosen=e;
      }
      if(chosen)return path(node,chosen.i,chosen.l);
      if(j.base&&!base)base=path(node,last,null);
      for(const t of j.joins){
        if(t.i<=node.i+1||(seen.get(t.p)??Infinity)<=t.to||!canSki(t.p))continue;
        let ancestor=node;
        while(ancestor&&ancestor.p!==t.p)ancestor=ancestor.prev;
        if(ancestor)continue;
        seen.set(t.p,t.to);
        pending.push({p:t.p,i:t.to,prev:node,at:t.i});
      }
    }
    return base;
  }
  function path(node,exit,l){
    let route={p:node.p,i:node.i,exit,l};
    while(node.prev){
      const at=node.at;node=node.prev;
      route={p:node.p,i:node.i,exit:at,next:route};
    }
    return route;
  }
  return {local,plaza,build,plan};
};
})(typeof window!='undefined'?window:globalThis);
