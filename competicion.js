// La competición es una mejora de una pista: conserva trazado, anchura, nieve y servicios.
// Dimensiones de juego, no una homologación deportiva real.
(function(root){
root.COMPETICION = (S,{tx}) => {
  const C={}, D=(a,b)=>S.dist(...a,...b);
  const clamp=S.clamp, plus=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k];
  C.frame=(p,i)=>{
    const n=p.pts.length-1,k=clamp(i,0,n),a=Math.floor(k),b=Math.min(n,a+1),f=k-a;
    const q=p.pts[a].map((x,j)=>x+(p.pts[b][j]-x)*f);
    const l=p.pts[Math.max(0,a-1)],r=p.pts[Math.min(n,b+1)],d=D(l,r)||1,t=[(r[0]-l[0])/d,(r[1]-l[1])/d];
    return {q,t,n:[-t[1],t[0]],w:1.55*S.widthAt(p,k),at:(x,z=0)=>plus(plus(q,[-t[1],t[0]],x),t,z)};
  };
  C.is=p=>!!p?.race;
  C.pending=p=>p?.ob?.k==='race'||p?.prox?.k==='race';
  C.eligible=p=>!!p?.pts&&!S.family(p)&&p.pts.length>=16&&p.len>=28&&p.drop>=5&&p.diff>=1;
  C.base=p=>{const n=p.pts.length-1;return {start:C.frame(p,1),finish:C.frame(p,n-3),end:C.frame(p,n),n};};
  const dPath=(q,p,from=0,to=p.pts.length-1)=>{
    let m=Infinity;for(let i=Math.max(1,from+1);i<=to;i++)m=Math.min(m,S.segDist(...q,...p.pts[i-1],...p.pts[i]));return m;
  };
  // El tramo protegido puede cruzar otras pistas: se regula su acceso durante
  // la carrera. Los primeros y últimos metros conservan sus enlaces normales.
  C.intersects=(p,q)=>{
    const n=p.pts.length-1;
    for(let i=3;i<n-3;i++) {
      const pt=p.pts[i],w=1.55*S.widthAt(p,i);
      if(q.pts.some((a,j)=>j>0&&S.segDist(...pt,...q.pts[j-1],...a)<w+1.5*Math.max(S.widthAt(q,j-1),S.widthAt(q,j))))return true;
    }
    return false;
  };
  C.surfaceConflict=(p,l)=>{
    const n=p.pts.length-1;return p.pts.some((q,i)=>i>2&&i<n-2&&S.segDist(...q,l.ax,l.az,l.bx,l.bz)<1.55*S.widthAt(p,i)+1);
  };
  const G=()=>S.G;
  // Actualizar sólo cuando cambia el trazado de la estación, no por cada visitante.
  let crossingsCache=new WeakMap(), cache=new WeakMap();
  C.invalidate=()=>{crossingsCache=new WeakMap();cache=new WeakMap();};
  C.crossings=p=>{
    const g=G(),graph=S.R?.graph,old=crossingsCache.get(p);
    if(old&&old.g===g&&old.graph===graph&&old.pts===p.pts&&old.widths===p.widths&&old.wide===p.wide)return old.tracks;
    const tracks=g.pistes.filter(q=>q!==p&&q.id!==p.id&&C.intersects(p,q));
    crossingsCache.set(p,{g,graph,pts:p.pts,widths:p.widths,wide:p.wide,tracks});return tracks;
  };
  // Una abertura de red deja pasar a los usuarios de la pista transversal.
  C.netGap=(p,i,side,tracks=G().pistes.filter(q=>q!==p))=>{
    const f=C.frame(p,i),pt=f.at(side*(f.w+.28));
    return tracks.some(q=>q.pts.some((a,j)=>j>0&&S.segDist(...pt,...q.pts[j-1],...a)<1.5*Math.max(S.widthAt(q,j-1),S.widthAt(q,j))+.6));
  };
  C.gateGap=(p,i,tracks=C.crossings(p))=>{
    const f=C.frame(p,i);return tracks.some(q=>q.pts.some((a,j)=>j>0&&S.segDist(...f.q,...q.pts[j-1],...a)<f.w+1.5*Math.max(S.widthAt(q,j-1),S.widthAt(q,j))+.3));
  };
  // Barreras en los accesos al cruce, pero nunca en mitad de la carrera.
  C.barriers=(p,q)=>{
    const n=p.pts.length-1, inside=i=>{
      const f=C.frame(q,i);
      for(let j=4;j<n-2;j++)if(S.segDist(...f.q,...p.pts[j-1],...p.pts[j])<f.w+1.55*Math.max(S.widthAt(p,j-1),S.widthAt(p,j))+.55)return true;
      return false;
    },hits=q.pts.map((_,i)=>inside(i)),out=new Set();
    for(let i=0;i<hits.length;i++)if(hits[i]){
      if(i>0&&!hits[i-1])out.add(i-1);
      if(i<hits.length-1&&!hits[i+1])out.add(i+1);
    }
    return [...out].map(i=>C.frame(q,i));
  };
  // La caseta, el cronometraje y las gradas se colocan al lado del recorrido, no en él.
  const pad=(f,side,offset,along,w,l)=>({q:f.at(side*(f.w+offset),along),t:f.t,n:f.n,w,l,side});
  const clear=(b,p,maxGrade=.48)=>{
    const g=G(),points=[];
    for(const x of [-b.w/2,0,b.w/2])for(const z of [-b.l/2,0,b.l/2])points.push(plus(plus(b.q,b.n,x),b.t,z));
    const ys=points.map(q=>S.height(...q));
    if(Math.max(...ys)-Math.min(...ys)>maxGrade*Math.max(b.w,b.l))return false;
    return points.every(q=>S.dentro(...q)>8&&S.roadD(...q)>1.5&&
      dPath(q,p)>1.4*S.widthMean(p)+.1&&
      !g.blds.some(o=>D(q,[o.x,o.z])<(S.BLDS[o.t]?.r||1.6)+.5)&&
      !S.DECOR.some(o=>D(q,o)<1.9)&&
      !g.pistes.some(o=>o.id!==p.id&&dPath(q,o)<1.6*S.widthMean(o)+.35)&&
      !g.lifts.some(l=>D(q,[l.ax,l.az])<2.6||D(q,[l.bx,l.bz])<2.6||
        (['suelo','tren'].includes(S.LIFTS[l.t]?.cls)&&S.segDist(...q,l.ax,l.az,l.bx,l.bz)<1.4))&&
      !g.areas?.some(a=>S.DEP.contains(a,...q,.4)));
  };
  C.layout=(p,cfg=p.race)=>{
    const base=C.base(p),{start,finish}=base;
    const prefs=cfg?.side?[cfg.side]:[1,-1], sp=cfg?.startSide?[cfg.startSide]:[-1,1];
    let stand, hut;
    for(const side of prefs){let b=pad(finish,side,2.1,0,2.7,6.6);if(clear(b,p,.34)){stand=b;break;}}
    for(const side of sp){let b=pad(start,side,1.3,-.25,1.5,2);if(clear(b,p,.65)){hut=b;break;}}
    return {...base,stand,hut};
  };
  const errors={
    short:'Necesita una pista azul, roja o negra con suficiente longitud y desnivel.',
    narrow:'La competición necesita anchura normal o ancha en todo el recorrido.',
    cross:'El tramo de competición no puede cruzar un remonte de superficie.',
    finish:'Busca una llegada más llana y con espacio lateral para las gradas.',
    start:'Deja espacio lateral libre junto a la salida para la caseta.',
    access:'Necesita un remonte de acceso y una conexión al final.'
  };
  C.inspect=(p)=>{
    if(!C.eligible(p))return {err:errors.short};
    if(S.widthRange(p)[0]<.95)return {err:errors.narrow};
    const graph=S.R?.graph,old=cache.get(p);if(old&&old.graph===graph&&old.g===G()&&old.pts===p.pts&&old.widths===p.widths&&old.wide===p.wide&&old.race===p.race)return old.result;
    let err='';
    const g=G(), n=p.pts.length-1;
    if(g.lifts.some(l=>['suelo','tren'].includes(S.LIFTS[l.t]?.cls)&&C.surfaceConflict(p,l)))err=errors.cross;
    const layout=C.layout(p);
    const s=(S.height(...p.pts[n-3])-S.height(...p.pts[n]))/Math.max(1,D(p.pts[n-3],p.pts[n]));
    if(!err&&(s>.42||!layout.stand))err=errors.finish;
    if(!err&&!layout.hut)err=errors.start;
    const result={err,layout};cache.set(p,{graph,g,pts:p.pts,widths:p.widths,wide:p.wide,race:p.race,result});return result;
  };
  C.job=p=>{
    if(C.is(p)||C.pending(p)||p.ob||p.prox)return null;
    const {err,layout}=C.inspect(p);if(err)return null;
    return {k:'race',t:'Convertir en pista de competición',d:'Redes de seguridad, puertas, caseta de salida, cronometraje, meta y gradas.',c:Math.round((12500+p.len*95)/100)*100,w:4,m:{side:layout.stand.side,startSide:layout.hut.side}};
  };
  C.apply=(p,m)=>{p.race={side:m?.side||1,startSide:m?.startSide||-1};};
  // El acceso y el estado de la nieve se comprueban de nuevo el día de la prueba.
  C.access=p=>C.is(p)&&!p.ob&&!p.closed&&!C.inspect(p).err&&S.linked(p)&&S.exits(p);
  C.candidates=()=>G().pistes.filter(C.access).sort((a,b)=>((b.sn>=20&&b.q>=60)-(a.sn>=20&&a.q>=60))||b.q-a.q||b.len-a.len||a.id-b.id);
  C.ready=p=>C.access(p)&&S.openP(p)&&p.sn>=20&&p.q>=60;
  C.booked=()=>{const b=G()?.events?.booked;return b?.pisteId!=null?G().pistes.find(p=>p.id===b.pisteId):null;};
  C.active=p=>{const g=G(),b=g?.events?.booked;return !!(p?.race&&b?.pisteId===p.id&&!g.sum&&b.season===g.season&&b.day===g.day&&g.h<18&&!p.ob&&!p.closed);};
  C.restricted=p=>{
    const g=G(),b=g?.events?.booked;
    if(!b||b.pisteId==null||p.id===b.pisteId||g.sum||g.day!==b.day||g.season!==b.season||g.h>=18)return false;
    const course=C.booked();return C.active(course)&&C.crossings(course).some(q=>q.id===p.id);
  };
  C.reserved=p=>C.active(p)||C.restricted(p);
  C.capacity=p=>C.is(p)?120:0;
  C.blockPoint=(x,z,r=0,except)=>(G()?.pistes||[]).some(p=>{
    if(p===except||(!C.is(p)&&!C.pending(p)))return false;
    const cfg=p.race||p.ob?.m||p.prox?.m,layout=p.race?C.inspect(p).layout:C.layout(p,cfg);if(!layout)return false;
    return [layout.stand,layout.hut].some(b=>b&&Math.abs((x-b.q[0])*b.n[0]+(z-b.q[1])*b.n[1])<b.w/2+r&&Math.abs((x-b.q[0])*b.t[0]+(z-b.q[1])*b.t[1])<b.l/2+r);
  });
  return C;
};
})(typeof window!='undefined'?window:globalThis);
