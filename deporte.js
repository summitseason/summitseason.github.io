// Zonas de iniciación, instalaciones deportivas y competiciones. Toda la partida se guarda en G.
(function (root) {
root.DEPORTE = (S, h) => {
const { tx } = h, D = {};
let G;
D.start = g => { G = g; g.areas ??= []; g.events ??= { booked: null, history: [] }; };
 /* ---------- Zonas deportivas: el jugador dibuja su superficie ---------- */
 const defs=D.facilities={
  beginner:{n:'Zona de debutantes',d:'Clases de iniciación y práctica libre, en pendiente suave.',cost:2200,m2:18,min:5,max:30,grade:.27,color:0x42cfa4,cap:5},
  sled:{n:'Zona de trineos',d:'Descenso familiar independiente, con una zona de llegada segura.',cost:1800,m2:14,min:5,max:24,grade:.34,color:0xf3bd59,cap:4},
  park:{n:'Snowpark',d:'Módulos, saltos y barandillas en una superficie de trazado libre.',cost:6500,m2:30,min:8,max:46,grade:.5,color:0xd9a5ff,cap:4,tech:'park'},
  cross:{n:'Snowboard / ski cross',d:'Curvas y sucesión de peraltes para carreras.',cost:8500,m2:35,min:9,max:60,grade:.65,color:0xff9958,cap:4,tech:'cross'},
  halfpipe:{n:'Halfpipe y slopestyle',d:'Instalación freestyle avanzada.',cost:14000,m2:40,min:7,max:40,grade:.45,color:0x9c92ff,cap:3,tech:'halfpipe'},
  race:{n:'Pista de competición',d:'Área para pruebas de esquí alpino, con balizas y meta.',cost:11000,m2:25,min:10,max:75,grade:.85,color:0xed566e,cap:4,tech:'race'},
  jump:{n:'Trampolín de saltos',d:'Rampa y zona de recepción.',cost:38000,m2:52,min:10,max:55,grade:.72,color:0x80b9ff,cap:2,tech:'jump'},
  nordic:{n:'Circuito nórdico',d:'Esquí de fondo y biatlón.',cost:18000,m2:18,min:10,max:75,grade:.24,color:0x60baff,cap:5,tech:'nordic'},
  ice:{n:'Circuito de bobsleigh y luge',d:'Recorrido de deportes de hielo.',cost:58000,m2:60,min:10,max:65,grade:.7,color:0xa2e7fb,cap:3,tech:'ice'},
  stadium:{n:'Estadio y centro de prensa',d:'Gradas, espectadores y servicios de competición.',cost:45000,m2:60,min:8,max:40,grade:.2,color:0xe9c46a,cap:10,tech:'stadium',dry:true},
  village:{n:'Villa de atletas',d:'Residencia y servicios para deportistas.',cost:65000,m2:60,min:8,max:40,grade:.2,color:0xe9c46a,cap:10,tech:'village',dry:true}
 };
 D.contains=(a,x,z,pad=0)=>x>=a.x0-pad&&x<=a.x1+pad&&z>=a.z0-pad&&z<=a.z1+pad;
 D.info=(id,p,q)=>{
  const d=defs[id],x0=Math.min(p[0],q[0]),x1=Math.max(p[0],q[0]),z0=Math.min(p[1],q[1]),z1=Math.max(p[1],q[1]),w=x1-x0,l=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,area=w*l;
  if(!d)return {err:tx('Instalación desconocida')};
  if(id==='race')return {err:tx('Selecciona una pista existente para convertirla en pista de competición.')};
  const a={t:id,x0,x1,z0,z1,x,z,area,w,l,cost:Math.round(d.cost+d.m2*area),cap:Math.max(4,Math.round(area/d.cap)),grade:0};
  const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];a.corners=[...corners,corners[0]];
  let err='';
  if(d.tech&&!S.libre(d.tech))err='Requiere investigación';
  else if(w<d.min||l<d.min||w>d.max||l>d.max)err='Ajusta el tamaño de la zona';
  else if(corners.some(p=>S.dentro(...p)<16))err='Se sale de la montaña';
  if(!err){for(let i=0;i<5;i++)for(let j=0;j<5;j++){const xx=x0+w*i/4,zz=z0+l*j/4,h=S.height(xx,zz);a.grade=Math.max(a.grade,Math.abs(S.height(xx+1,zz)-h),Math.abs(S.height(xx,zz+1)-h));if(S.roadD(xx,zz)<2)err='No puede ocupar una carretera';}
   if(a.grade>d.grade)err='Demasiada pendiente';}
  if(!err&&G.areas.some(b=>!(x1+1<b.x0||x0-1>b.x1||z1+1<b.z0||z0-1>b.z1)))err='Choca con otra zona';
  if(!err&&S.DECOR.some(b=>D.contains(a,b[0],b[1],1.7)))err='Choca con un edificio';
  if(!err&&G.blds.some(b=>D.contains(a,b.x,b.z,(S.BLDS[b.t]?.r||2)+1)))err='Choca con un edificio';
  if(!err&&G.lifts.some(b=>D.contains(a,b.ax,b.az,2)||D.contains(a,b.bx,b.bz,2)))err='Choca con una estación de remonte';
  if(!err&&G.pistes.some(p=>p.pts.some(q=>D.contains(a,...q,1.4))))err='No puede ocupar una pista existente';
  if(!err&&!G.sand&&G.money<a.cost)err='No te llega el dinero';
  a.err=tx(err);return a;
 };
 D.add=(id,p,q)=>{const a=D.info(id,p,q);if(a.err)return a.err;delete a.err;delete a.corners;a.id=G.nid++;a.guns=0;a.lit=0;a.snow=0;a.visits=0;G.areas.push(a);S.rebuild();S.pay(-a.cost,'obras');S.on('area');return a;};
 D.remove=id=>{const a=G.areas.find(a=>a.id===id);if(!a)return;G.areas=G.areas.filter(b=>b!==a);S.rebuild();S.pay(Math.round(a.cost*.3),'otros');S.on('area');};
 D.upgrade=(id,k)=>{const a=G.areas.find(a=>a.id===id);if(!a||!['guns','lit'].includes(k)||a[k]||defs[a.t].dry)return false;if(k==='lit'&&!S.libre('light'))return false;const c=Math.round(a.area*(k==='guns'?18:12)+1200);if(!G.sand&&G.money<c)return false;S.pay(-c,'obras');a[k]=1;S.on('area');return true;};
 D.depth=a=>Math.max(0,a.snow||0,S.depth(S.height(a.x,a.z))*.88);
 D.access=a=>S.dist(a.x,a.z,S.HUB.x,S.HUB.z)<47||G.lifts.some(l=>!l.ob&&(S.dist(a.x,a.z,l.ax,l.az)<36||S.dist(a.x,a.z,l.bx,l.bz)<36))||G.pistes.some(p=>!p.ob&&p.pts.some(q=>S.dist(a.x,a.z,...q)<20));
 D.open=a=>D.access(a)&&(defs[a.t].dry||D.depth(a)>=12);
 D.snow=(dh)=>{if(G.sum)return;for(const a of G.areas){if(defs[a.t].dry)continue;const t=S.temp(S.height(a.x,a.z)),need=a.guns&&G.guns&&t<1&&D.depth(a)<48&&G.water>0;if(need){const w=Math.min(G.water,dh*a.area*.008);G.water-=w;a.snow=Math.min(58,(a.snow||0)+w*90/Math.max(10,a.area));S.pay(-w*2,'nieve');}else a.snow=Math.max(0,(a.snow||0)-Math.max(0,t)*dh*.14);}};
 D.jumpAt=(x,z,dir)=>G.areas.some(a=>['park','jump','halfpipe'].includes(a.t)&&D.open(a)&&Math.abs(x-a.x)<.45&&Math.abs(z-a.z)<.7);
 D.terrain=(x,z)=>{let n=0;for(const a of G.areas)if(!defs[a.t].dry&&D.contains(a,x,z))n=Math.max(n,D.depth(a));return n;};
 D.visitorArea=g=>{if(G.h>=22||g.did.sport)return null;return G.areas.filter(a=>(G.h<S.CLOSE||a.lit&&S.dist(a.x,a.z,S.HUB.x,S.HUB.z)<47)&&D.open(a)&&!defs[a.t].dry&&S.dist(a.x,a.z,g.x,g.z)<35&&((g.skill===0&&['beginner','sled'].includes(a.t))||(g.skill>=1&&['park','cross','halfpipe','race','nordic'].includes(a.t)))&&(S.R.guests.filter(q=>q.sport===a&&q!==g).length<a.cap)).sort((a,b)=>S.dist(a.x,a.z,g.x,g.z)-S.dist(b.x,b.z,g.x,g.z))[0];};
 D.endpoints=a=>{const p=[[a.x,a.z0+1],[a.x,a.z1-1],[a.x0+1,a.z],[a.x1-1,a.z]].sort((p,q)=>S.height(...q)-S.height(...p));return [p[0],p[3]];};
 D.course=a=>{const [p,q]=D.endpoints(a),n=Math.max(9,Math.ceil(S.dist(...p,...q)/.55)),pts=Array.from({length:n+1},(_,i)=>[p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n]);return{id:'area-'+a.id,area:a.id,pts,name:tx(defs[a.t].n),diff:a.t==='beginner'?0:2,wide:1};};
 D.demand=()=>G.pistes.filter(p=>S.family(p)&&S.openP(p)&&S.familyAccess(p)).reduce((n,p)=>n+Math.min(30,S.familyCap(p))*(p.use==='sled'?.8:.45),0)+G.areas.filter(a=>D.open(a)&&!defs[a.t].dry).reduce((n,a)=>n+Math.min(30,a.cap)*.7,0)+(G.events.booked&&G.events.booked.season===G.season&&G.events.booked.day===G.day?D.events[G.events.booked.id].vis:0);
 D.operate=()=>{for(const a of G.areas)if(D.open(a)){S.pay(-Math.round(30+a.area*.12),'otros');}};

 /* ---------- Competiciones: candidaturas opcionales, con requisitos propios ---------- */
 const events=D.events={
  regional:{n:'Copa regional',stars:1,req:['race'],lifts:1,beds:0,parking:65,fee:1800,award:4500,vis:25,pi:5},
  freestyle:{n:'Festival freestyle',stars:1,req:['park'],lifts:1,beds:0,parking:65,fee:2500,award:6000,vis:40,pi:6},
  national:{n:'Campeonato nacional',stars:2,req:['race','cross'],lifts:2,beds:30,parking:100,fee:8000,award:19000,vis:80,pi:12},
  games:{n:'Juegos extremos internacionales',stars:3,req:['park','cross','halfpipe','stadium'],lifts:3,beds:60,parking:160,fee:18000,award:43000,vis:180,pi:24},
  fis:{n:'Prueba internacional de esquí',stars:3,req:['race','stadium'],lifts:3,beds:60,parking:160,fee:16000,award:38000,vis:160,pi:22},
  world:{n:'Copa del Mundo',stars:4,req:['race','stadium','nordic'],lifts:4,beds:120,parking:240,fee:35000,award:82000,vis:280,pi:35},
  olympic:{n:'Juegos de Invierno',stars:5,req:['race','cross','halfpipe','jump','nordic','ice','stadium','village'],lifts:6,beds:220,parking:350,fee:100000,award:220000,vis:550,pi:60}
 };
 D.require=(id,pisteId)=>{const e=events[id],beds=G.blds.filter(b=>!b.ob).reduce((n,b)=>n+(S.BLDS[b.t]?.beds||0)*(S.LV[b.lv||1]?.cap||1),0),parking=S.capacity()-beds;
  return [{n:tx('Prestigio'),ok:G.stars>=e.stars,v:G.stars,need:e.stars},{n:tx('Remontes'),ok:G.lifts.filter(l=>!l.ob&&!l.closed).length>=e.lifts,v:G.lifts.filter(l=>!l.ob&&!l.closed).length,need:e.lifts},{n:tx('Camas hoteleras'),ok:beds>=e.beds,v:Math.floor(beds),need:e.beds},{n:tx('Capacidad de acceso'),ok:parking>=e.parking,v:Math.floor(parking),need:e.parking},...e.req.map(k=>({n:tx(defs[k].n),ok:k==='race'?(pisteId!=null?S.RACE.candidates().some(p=>p.id===pisteId):(S.RACE.candidates().length>0||G.events.booked?.id===id&&G.events.booked.pisteId==null&&G.areas.some(a=>a.t==='race'&&D.access(a)))):G.areas.some(a=>a.t===k&&D.access(a)),v:null,need:null}))];};
 D.book=id=>{const e=events[id];if(!e||G.events.booked||!D.require(id).every(r=>r.ok)||(!G.sand&&G.money<e.fee))return false;
   let day=G.sum?0:G.day+1,season=G.season;if(G.sum||day>=S.SEASON){if(!G.sum||G.first!=null)season+=1;day=0;}
   const course=e.req.includes('race')?S.RACE.candidates()[0]:null;
   S.pay(-e.fee,'otros');G.events.booked={id,season,day,...(course?{pisteId:course.id}: {})};S.on('area');return true;};
 D.finish=()=>{const b=G.events.booked;if(!b||b.season!==G.season||b.day!==G.day)return;const e=events[b.id],course=S.RACE.booked(),ok=D.require(b.id,b.pisteId).every(r=>r.ok)&&e.req.every(k=>k==='race'?(course?S.RACE.ready(course):b.pisteId==null&&G.areas.some(a=>a.t==='race'&&D.open(a))):G.areas.some(a=>a.t===k&&D.open(a)));
  if(ok){S.pay(e.award,'premios');S.presti(e.pi*2);S.RETOS.earn(e.pi);G.rep=Math.min(100,G.rep+3);}else{G.rep=Math.max(5,G.rep-2);}
  G.events.history.unshift({...b,ok});G.events.history=G.events.history.slice(0,20);G.events.booked=null;S.on('sportEvent',{name:e.n,ok,award:e.award});
 };
D.temporada = () => { const b = G.events.booked; if (b?.season === G.season) { G.events.history.unshift({ ...b, ok: false }); G.events.booked = null; } };
return D; };
})(typeof window != 'undefined' ? window : globalThis);
