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
      !g.areas?.some(a=>S.DEP?.contains(a,...q,.4)));
  };
  C.layout=(p,cfg=p.race)=>{
    const base=C.base(p),{start,finish}=base;
    // Busca los dos lados de meta, más allá de la línea y en la ladera
    // próxima. Las gradas son modulares y pueden elevarse sobre soportes.
    const models=[{variant:'full',w:2.7,l:6.6,capacity:120,grades:[.34,.46],offset:[2.1,3.8,5.5,7.2,9,11]},
      {variant:'compact',w:1.9,l:4.1,capacity:48,grades:[.45,.65],offset:[1.55,2.7,4.2,6,8,10,12]},
      {variant:'terrace',w:1.3,l:2.65,capacity:20,grades:[.55,.8],offset:[1.15,2.3,3.8,5.5,7,9,11,13]}];
    const find=(f,old,preferred,choices,w,l)=>{
      const sides=preferred?[preferred,-preferred]:[1,-1];
      if(old){const b=pad(f,old.side,old.offset,old.along,w,l);if(clear(b,p,old.grade))return {...b,...old};}
      for(const grade of choices.grades)for(const along of choices.along)for(const offset of choices.offset)for(const side of sides){
        const b=pad(f,side,offset,along,w,l);
        if(clear(b,p,grade))return {...b,offset,along,grade};
      }
    };
    const frames=[finish,C.frame(p,base.n),C.frame(p,Math.max(3,base.n-6))];
    let stand;
    // Keep an installed stand in its original location, including compact designs.
    if(cfg?.standSpec){const old=cfg.standSpec,m=models.find(x=>x.variant===old.variant)||models[0],f=frames[old.anchor||0]||finish;
      const b=pad(f,old.side,old.offset,old.along,m.w,m.l);if(clear(b,p,old.grade))stand={...b,...old,variant:m.variant,capacity:m.capacity};}
    // Prefer a complete stand and resort to smaller stepped modules only as needed.
    for(const m of models){if(stand)break;for(let anchor=0;anchor<frames.length;anchor++){
      // Priorizar una grada junto a la meta, con poca cimentación y vistas al giro final.
      let b,score=Infinity;
      const frame=frames[anchor],sides=cfg?.side?[cfg.side,-cfg.side]:[1,-1];
      for(const along of [0,2,-2,3,-3,5,6,-6,9,12,-9,15,18,-12])for(const offset of m.offset){
        if(offset+.55*Math.abs(along)>=score)continue;
        for(const side of sides){
          const a=pad(frame,side,offset,along,m.w,m.l),grade=m.grades.at(-1);
          if(!clear(a,p,grade))continue;
          const ground=(x,z)=>S.height(...plus(plus(a.q,a.n,x*side),a.t,z));
          const profile=[-m.l*.5,0,m.l*.5].map(z=>ground(-m.w*.5,z));
          const gradeCost=Math.max(...profile)-Math.min(...profile);
          const outward=ground(m.w*.5,0)-profile[1];
          const cost=offset+Math.abs(along)*.55+gradeCost*.91+Math.abs(outward-.32)*1.45;
          if(cost<score){score=cost;b={...a,grade,along,offset};}
        }
      }
      if(b){stand={...b,anchor,variant:m.variant,capacity:m.capacity};break;}
    }}
    const hut=find(start,cfg?.hutSpec,cfg?.startSide||-1,{grades:[.65,.85],along:[-.25,2,-2,4,-4],offset:[1.3,2.7,4.4,6]},1.5,2);
    return {...base,stand,hut};
  };
  const errors={
    short:'Necesita una pista azul, roja o negra con suficiente longitud y desnivel.',
    narrow:'La competición necesita anchura normal o ancha en todo el recorrido.',
    cross:'El tramo de competición no puede cruzar un remonte de superficie.',
    finish:'Los últimos metros tienen demasiada pendiente para frenar al llegar.',
    start:'Deja espacio lateral libre junto a la salida para la caseta.',
    stand:'No hay espacio seguro para las gradas, ni siquiera las compactas, cerca de la meta.',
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
    if(!err&&s>.72)err=errors.finish;
    if(!err&&!layout.stand)err=errors.stand;
    const result={err,layout};cache.set(p,{graph,g,pts:p.pts,widths:p.widths,wide:p.wide,race:p.race,result});return result;
  };
  C.job=p=>{
    if(C.is(p)||C.pending(p)||p.ob||p.prox)return null;
    const {err,layout}=C.inspect(p);if(err)return null;
    return {k:'race',t:'Convertir en pista de competición',d:'Redes de seguridad, puertas, caseta de salida, cronometraje, meta y gradas.',c:Math.round((12500+p.len*95)/100)*100,w:4,m:{side:layout.stand?.side||1,startSide:layout.hut?.side||-1,standSpec:layout.stand?{side:layout.stand.side,offset:layout.stand.offset,along:layout.stand.along,grade:layout.stand.grade,variant:layout.stand.variant,anchor:layout.stand.anchor}:null,hutSpec:layout.hut?{side:layout.hut.side,offset:layout.hut.offset,along:layout.hut.along,grade:layout.hut.grade}:null}};
  };
  C.apply=(p,m)=>{p.race={side:m?.side||1,startSide:m?.startSide||-1,standSpec:m?.standSpec||null,hutSpec:m?.hutSpec||null};};
  // El acceso y el estado de la nieve se comprueban de nuevo el día de la prueba.
  C.access=p=>C.is(p)&&!p.ob&&!p.closed&&!C.inspect(p).err&&S.linked(p)&&S.exits(p);
  C.candidates=()=>G().pistes.filter(C.access).sort((a,b)=>((b.sn>=20&&b.q>=60)-(a.sn>=20&&a.q>=60))||b.q-a.q||b.len-a.len||a.id-b.id);
  C.ready=p=>C.access(p)&&S.openP(p)&&p.sn>=20&&p.q>=60;
  const current=b=>{const g=G();return !!(b&&g&&!g.sum&&b.season===g.season&&b.day===g.day&&g.h<18);};
  const booking=()=>G()?.raceSession||G()?.events?.booked;
  C.local=p=>!G()?.raceSession?.contract&&current(G()?.raceSession)&&G().raceSession.pisteId===p?.id;
  C.mode=p=>{const b=booking();return p?.race&&current(b)&&b.pisteId===p.id&&!p.ob&&!p.closed?(b.mode==='training'?'training':'race'):'public';};
  C.booked=()=>{const b=booking();return b?.pisteId!=null?G().pistes.find(p=>p.id===b.pisteId):null;};
  C.active=p=>C.mode(p)!=='public';
  C.restricted=p=>{
    const g=G(),b=booking();
    if(!b||b.pisteId==null||p.id===b.pisteId||g.sum||g.day!==b.day||g.season!==b.season||g.h>=18)return false;
    const course=C.booked();return C.active(course)&&C.crossings(course).some(q=>q.id===p.id);
  };
  C.reserved=p=>C.active(p)||C.restricted(p);
  C.capacity=p=>C.is(p)?C.inspect(p).layout?.stand?.capacity||0:0;
  // Competición local desde la propia ficha, sin activar el sistema de eventos.
  C.toggle=(p,mode='race')=>{
    const g=G();
    if(mode!=='race')return tx('Los entrenamientos requieren una reserva.');
    if(C.local(p)){g.raceSession=null;S.rebuild();S.on('work');return;}
    if(S.CAMPS?.conflict())return tx('Hay una reserva para estas fechas.');
    if(g.sum||g.h>=18||!C.ready(p))return tx('La pista debe estar preparada para competir.');
    if(C.active(C.booked()))return tx('Ya hay una competición en marcha.');
    g.raceSession={pisteId:p.id,season:g.season,day:g.day,mode:'race',since:g.t};S.rebuild();S.on('work');
  };
  C.blockPoint=(x,z,r=0,except)=>(G()?.pistes||[]).some(p=>{
    if(p===except||(!C.is(p)&&!C.pending(p)))return false;
    const cfg=p.race||p.ob?.m||p.prox?.m,layout=p.race?C.inspect(p).layout:C.layout(p,cfg);if(!layout)return false;
    return [layout.stand,layout.hut].some(b=>b&&Math.abs((x-b.q[0])*b.n[0]+(z-b.q[1])*b.n[1])<b.w/2+r&&Math.abs((x-b.q[0])*b.t[0]+(z-b.q[1])*b.t[1])<b.l/2+r);
  });
  return C;
};
})(typeof window!='undefined'?window:globalThis);
