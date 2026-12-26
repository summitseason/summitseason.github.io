// Equipamiento fijo de competición sobre el mismo relieve y anchura que la pista.
(function(root){
const T=root.THREE,S=root.SIM,C=S.RACE,V=root.VIEW;
const colors={navy:0x34434c,white:0xe9ece9,metal:0x8e9697,dark:0x41494b,orange:0xd54d2e,red:0xbe3c37,blue:0x336ba2,wood:0x8a7863,glass:0x68828a,seat:0x48677a,deck:0x7d807d,stone:0x848582,roof:0x475354};
const linear=c=>new T.Color(c).convertSRGBToLinear(),mat=c=>new T.MeshStandardMaterial({color:linear(c),roughness:.82});
const y=q=>S.height(...q),v=(q,h)=>new T.Vector3(q[0],h,q[1]);
const plus=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k];
const angle=f=>Math.atan2(f.t[0],f.t[1]);
let group=null,key='',lastG=null;
// Mallas instanciadas: un lote por material, incluso en los trazados largos.
function batch(parent){
 const boxes=new Map(),tmp=new T.Object3D();
 const put=(q,h,w,z,d,color,rot=0)=>{if(!boxes.has(color))boxes.set(color,[]);tmp.position.set(q[0],h,q[1]);tmp.rotation.set(0,rot,0);tmp.scale.set(w,z,d);tmp.updateMatrix();boxes.get(color).push(tmp.matrix.clone());};
 const pole=(q,h,c,w=.065)=>put(q,y(q)+h/2,w,h,w,c);
 const out=()=>{for(const [c,a] of boxes){const m=new T.InstancedMesh(new T.BoxBufferGeometry(1,1,1),mat(c),a.length);a.forEach((v,i)=>m.setMatrixAt(i,v));m.instanceMatrix.needsUpdate=true;m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;parent.add(m);}};
 const beam=(a,b,w,c,d=w)=>{const dir=b.clone().sub(a);if(dir.length()<.001)return;if(!boxes.has(c))boxes.set(c,[]);tmp.position.copy(a).add(b).multiplyScalar(.5);tmp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());tmp.scale.set(w,dir.length(),d);tmp.updateMatrix();boxes.get(c).push(tmp.matrix.clone());};
 return {put,pole,beam,out};
}
function label(parent,q,h,w,high,rot,title,subtitle,background=colors.navy,kind='race-sign'){
 // No logos de federaciones; las mismas placas sirven en todos los idiomas.
 let material;
 if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');
   if(g){g.fillStyle='#'+background.toString(16).padStart(6,'0');g.fillRect(0,0,512,128);g.fillStyle='#fbfcff';g.font='bold 73px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(title,256,subtitle?45:64,482);if(subtitle){g.font='600 25px sans-serif';g.fillText(subtitle,256,98,480);}const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;material=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});}
 }
 if(!material)material=mat(background);
 const mesh=new T.Mesh(new T.PlaneBufferGeometry(w,high),material);mesh.position.copy(v(q,h));mesh.rotation.y=rot;mesh.name=kind;mesh.userData.label={title,subtitle,background};parent.add(mesh);
}
// Un metro de equipamiento usa la misma escala que las personas de view.js.
const M=.24, red=0xd42537, blue=0x1856bd, ink=0x162f46, teal=0x137677;

const towards=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
const mix=(a,b,u)=>a.map((x,j)=>x+(b[j]-x)*u);
const cloth=(parent,name)=>{
 const xyz=[],rgb=[],idx=[];
 function quad(a,b,c,d,col){
  const k=xyz.length/3,shade=linear(col);
  for(const p of [a,b,c,d]){xyz.push(p.x,p.y,p.z);rgb.push(shade.r,shade.g,shade.b);}
  idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 function out(){
  if(!idx.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89}));mesh.name=name;mesh.castShadow=true;parent.add(mesh);
 }
 return {quad,out};
};
function gates(parent,p,layout,active){
 if(!active)return;
 const group=new T.Group();group.name='race-slalom-gates';const B=batch(group),fabric=cloth(group,'gs-panels'),panels=[];
 // Separa las puertas por distancia recorrida, independientemente de la densidad de puntos.
 const last=layout.n-3,dist=[0];for(let j=1;j<=last;j++)dist.push(dist[j-1]+S.dist(...p.pts[j-1],...p.pts[j]));
 const from=dist[1]+2.7,to=dist[last]-3.2,count=Math.max(2,Math.floor((to-from)/(M*20))+1);
 let j=2;
 for(let k=0;k<count;k++){
   const u=k/(count-1),s=from+(to-from)*u;
   while(j<last&&dist[j]<s)j++;
   const i=j-1+(s-dist[j-1])/(dist[j]-dist[j-1]||1),f=C.frame(p,i);
   const color=k%2?blue:red,width=.75*M,high=.50*M;
   const gap=S.clamp(1.13+.14*Math.cos(k*1.6)+.14*(f.w-1.55),4*M,8*M);
   const swing=Math.max(0,Math.min(f.w-gap/2-width-.17,.64));
   const center=(k%2?1:-1)*swing*(k===count-1?.20:.93+.07*Math.sin(k*2));
   for(const side of [-1,1]){
     const x=center+side*gap/2,a=f.at(x),b=f.at(x+side*width);
     for(const q of [a,b]){
       B.pole(q,1.8*M,color,.008);B.put(q,y(q)+.025,.011,.05,.011,0xb6cf45);
     }
     // El paño se adapta al peralte y cede ligeramente entre los dos palos.
     const edge=(u,z)=>{const q=f.at(x+side*width*u,.009*Math.sin(Math.PI*u));return v(q,y(a)*(1-u)+y(b)*u+M+z*high-.005*Math.sin(Math.PI*u));};
     for(let j=0;j<4;j++){const u=j/4,t=u+.25;fabric.quad(edge(u,0),edge(t,0),edge(t,1),edge(u,1),color);}
     panels.push({a,b,color,gap,index:k,i});
   }
 }
 group.userData.panels=panels;B.out();fabric.out();parent.add(group);
}
// Tramos de red según el exterior de los virajes, los cruces y el recinto de llegada.
function net(parent,B,p,layout,active,others){
 const vs=[],uv=[],ix=[],n=layout.n,points=[],ads=[],finish=n-3;
 const f=i=>C.frame(p,i);
 for(const side of [-1,1]){
  const mask=new Set(),cross=new Set(),gaps=new Set();
  for(let i=2;i<=n-2;i++){
   const a=f(i-1),b=f(i+1),mid=f(i),turn=a.t[0]*b.t[1]-a.t[1]*b.t[0];
   const q=mid.at(side*(mid.w+.28)),edge=mid.at(side*(mid.w+1.35));
   if(C.netGap(p,i,side,others)||C.netGap(p,i-.5,side,others))cross.add(i);
   const risk=side*turn<-.12||y(q)-y(edge)>.72;
   if(risk)for(let k=i-1;k<=i+1;k++)mask.add(k);
   if(i>=finish-(side===layout.stand?.side?3:2))mask.add(i);
  }
  for(const i of cross)for(let k=i-1;k<=i+1;k++){if(active)mask.add(k);else gaps.add(k);}
  const end=n-2,edge=i=>{const a=f(i);return a.at(side*(a.w+.28));};
  let prev=-1,len=0,run=0;
  for(let i=2;i<end;i++){
   if(!mask.has(i)||gaps.has(i)||gaps.has(i+1)){prev=-1;run=0;continue;}
   const a=edge(i),b=edge(i+1),d=S.dist(...a,...b);
   const post=q=>{const h=y(q)+.012,k=vs.length/3;vs.push(q[0],h,q[1],q[0],h+.40,q[1]);uv.push(len/.37,0,len/.37,1);B.pole(q,.445,colors.orange,.021);return k;};
   if(prev<0)prev=post(a);const steps=Math.max(1,Math.ceil(d/1.26));
   for(let j=1;j<=steps;j++){len+=d/steps;const q=mix(a,b,j/steps),k=post(q);ix.push(prev,prev+1,k,k,prev+1,k+1);prev=k;}
   points.push({side,i});
   if(C.mode(p)==='race'&&d>1.05&&(i===finish-1||i===finish||i<finish-3&&run===0&&ads.length<6)){
     const q=mix(a,b,.5),r=towards(a,b)+side*Math.PI/2,along=towards(a,b),w=Math.min(1.6,d*.84);
     const face=[Math.sin(r),Math.cos(r)],h=Math.max(y(q),y(mix(a,b,.18)),y(mix(a,b,.82)))+.17;
     const center=plus(q,face,.046),idx=(ads.length+(side>0?1:0))%3;
     const brand=['SUMMIT  SEASON','PIPPIN','BOX BOX'][idx],bg=[ink,teal,0xaf2636][idx];
     B.put(center,h,w,.29,.032,bg,r);
     for(const t of [-.42,.42]){const k=plus(center,[Math.sin(along),Math.cos(along)],w*t);B.beam(v(k,y(k)),v(k,h),.025,colors.dark);}
     ads.push({q:plus(center,face,.019),h,w,r,brand,bg});
   }
   run++;
  }
 }
 for(const a of ads)label(parent,a.q,a.h,a.w,.286,a.r,a.brand,'',a.bg,'sponsor');
 if(!ix.length)return;
 const count=64,data=new Uint8Array(count*count*4);
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){
   const k=(j*count+i)*4,a=(i+j)%16,b=(i-j+count*2)%16;
   data[k]=255;data[k+1]=255;data[k+2]=255;data[k+3]=(a<3||b<3||j<3||j>60)?255:0;
 }
 const tex=new T.DataTexture(data,count,count,T.RGBAFormat);tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:linear(colors.orange),map:tex,side:T.DoubleSide,alphaTest:.42,roughness:.91}));m.name='safety-nets';m.userData.sections=points;parent.add(m);
}
function gantry(parent,B,f,title,finish=false,active=false){
 const r=angle(f),w=f.w+.18,c=f.q;
 const h=Math.max(...[-1,-.5,0,.5,1].map(x=>y(f.at(x*w))))+(finish?1.12:.94);
 const half=.051;
 for(const side of [-1,1]){
  const q=f.at(side*w),g=y(q);
  for(const d of [-half,half]){const a=f.at(side*w,d);B.beam(v(a,g),v(a,h+.08),.035,colors.metal);}
  B.put(q,g+.035,.24,.07,.25,colors.stone,r);
  B.put(q,g+.25,.17,.46,.17,active?red:ink,r);
  B.put(q,g+.43,.174,.022,.174,colors.white,r);
  const cell=f.at(side*(w-.12),.12);B.pole(cell,.26,colors.dark,.028);B.put(cell,y(cell)+.253,.057,.046,.048,ink,r);
  if(active){B.put(q,(g+h)/2,.155,h-g,.145,ink,r);B.put(q,g+.29,.18,.52,.18,red,r);}
 }
 for(const dh of [-.08,.08])B.put(c,h+dh,2*w+.035,.029,.105,colors.metal,r);
 const n=Math.ceil(w*6);for(let i=0;i<n;i++)B.beam(v(f.at(-w+i*2*w/n),h+(i%2?.08:-.08)),v(f.at(-w+(i+1)*2*w/n),h+(i%2?-.08:.08)),.021,colors.metal);
 const width=active?2*w+.17:Math.min(w,1.6),size=active?.32:.20;
 B.put(c,h,width,size,.14,ink,r);
 for(const side of [-1,1]){
   const face=side===1?r:r+Math.PI;
   label(parent,f.at(0,side*.074),h,Math.min(1.23,width),size,face,title,'',ink);
   if(active){
    for(const dir of [-1,1]){
     const span=(width-1.23)/2,offset=dir*(.615+span/2);
     B.put(f.at(offset,side*.074),h,span,size,.014,red,r);
     label(parent,f.at(offset,side*.084),h,Math.min(1.61,span-.02),size*.87,face,'SUMMIT SEASON','',red);
    }
   }
 }
 if(active&&finish){
  // La línea teñida de azul sigue exactamente el relieve entre las células.
  const stripe=cloth(parent,'finish-line'),pt=(x,z)=>{const q=f.at(x,z);return v(q,y(q)+.023);};
  for(let i=0;i<42;i++){const a=(w-.12)*(2*i/42-1),b=a+2*(w-.12)/42;stripe.quad(pt(a,-.032),pt(a,.032),pt(b,.032),pt(b,-.032),0x488dc1);}
  stripe.out();
 }
}
function hut(parent,B,f,area){
 if(!area)return;const q=area.q,r=angle(area),h=Math.max(...[-.64,.64].flatMap(a=>[-.78,.78].map(b=>y(plus(plus(q,area.n,a),area.t,b)))))+.035;
 const at=(a,b)=>plus(plus(q,area.n,a),area.t,b);
 // Local timber chalet with a pitched sheet-metal roof and glazed timing window.
 B.put(q,h+.43,1.32,.8,1.63,colors.wood,r);B.put(q,h+.06,1.46,.12,1.77,colors.stone,r);
 for(const a of [-.64,.64])for(const b of [-.78,.78]){const pos=at(a,b),g=y(pos); B.put(pos,(g+h)/2,.14,Math.max(.06,h-g),.14,colors.stone,r);}
 for(let j=0;j<7;j++)for(const a of [-.665,.665])B.put(at(a,0),h+.15+j*.10,.027,.014,1.63,colors.dark,r);
 B.put(at(-area.side*.674,0),h+.53,.035,.43,.94,colors.dark,r);B.put(at(-area.side*.696,0),h+.53,.026,.35,.85,colors.glass,r);
 B.put(at(0,.825),h+.42,.48,.67,.032,colors.dark,r); B.put(at(0,-.825),h+.53,.64,.34,.036,colors.glass,r);
 const vs=[];function tri(a,b,c){vs.push(...a.toArray(),...b.toArray(),...c.toArray());}
 const A=v(at(-.76,-.94),h+.83),B0=v(at(.76,-.94),h+.83),C0=v(at(0,-.94),h+1.15),D=v(at(-.76,.94),h+.83),E=v(at(.76,.94),h+.83),F=v(at(0,.94),h+1.15);
 tri(A,C0,D);tri(D,C0,F);tri(C0,B0,E);tri(C0,E,F);tri(A,B0,C0);tri(D,F,E);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.computeVertexNormals();const roof=mat(colors.roof);roof.side=T.DoubleSide;parent.add(new T.Mesh(geo,roof));
 for(let j=0;j<7;j++){const b=-.94+j*.31;for(const a of [-.76,.76])B.beam(v(at(a,b),h+.84),v(at(0,b),h+1.16),.018,colors.metal);}
}
function crossingBarrier(parent,B,f){
 const r=angle(f),w=f.w+.12,h=Math.max(y(f.at(-w)),y(f.at(0)),y(f.at(w)))+.5;
 for(const side of [-1,1]){const q=f.at(w*side),base=y(q);B.put(q,(base+h+.18)/2,.095,h+.18-base,.1,colors.orange,r);}
 const pieces=Math.max(6,Math.ceil(w*6));
 for(let i=0;i<pieces;i++){const q=f.at(-w+(i+.5)*2*w/pieces);B.put(q,h,2*w/pieces+.015,.21,.08,i%2?colors.white:colors.red,r);}
 label(parent,f.at(0,.06),h+.22,Math.min(w*1.6,2.4),.23,r,'CLOSED','RACE',colors.red);
 label(parent,f.at(0,-.06),h+.22,Math.min(w*1.6,2.4),.23,r+Math.PI,'CLOSED','RACE',colors.red);
}
function stand(parent,B,f,area,active,capacity,mode){
 if(!area)return;
 const {q,t,n,side,w,l,variant}=area,r=angle(area),at=(x,z)=>plus(plus(q,n,x*side),t,z);
 const rows=variant==='terrace'?2:variant==='compact'?3:5;
 const banks=variant==='full'?4:2,cols=capacity/(banks*rows),lane=variant==='full'?.34:.27;
 const length=(l-lane*(banks-1)-.12)/banks,depth=(w-.08)/rows,step=.115;
 const front=-w/2+.04,back=w/2-.04,bankHeights=[],crowd=[],flags=cloth(parent,'supporter-flags');
 const facing=Math.atan2(-n[0]*side,-n[1]*side);
 function flag(pos,h,k){
  const angle=r+.36+.14*Math.sin(k),len=.235,up=h+.55+.055*Math.sin(k*2),origin=plus(pos,n,-side*.065);
  B.beam(v(origin,h+.21),v(origin,up+.012),.008,colors.dark);
  const stripes=[[0xc72538,0xf5c63c,0xc72538],[0x154486,0xffffff,0xdb3740],[0x168359,0xffffff,0xbf253b],[0xe43b39,0xffffff,0xe43b39],[0x22252c,0xd53535,0xf6bc42]][k%5];
  const p=(u,a)=>{const a0=angle+.25*Math.sin(u*5+k),z=plus(origin,[Math.sin(a0),Math.cos(a0)],len*u);return v(z,up-.14*a-.027*u+.01*Math.sin(u*6));};
  const vert=k%5===1||k%5===2;
  for(let j=0;j<9;j++)for(let m=0;m<3;m++)flags.quad(p(j/9,m/3),p((j+1)/9,m/3),p((j+1)/9,(m+1)/3),p(j/9,(m+1)/3),stripes[vert?Math.floor(j/3):m]);
 }
 // Cada bancada se escalona por separado sobre una base de piedra con lamas de madera.
 for(let b=0;b<banks;b++){
  const z0=-l/2+.06+b*(length+lane),z1=z0+length,z=(z0+z1)/2;
  let base=-Infinity;
  for(let i=0;i<rows;i++)for(const dz of [z0,z,z1])for(const x of [front+i*depth,front+(i+1)*depth])base=Math.max(base,y(at(x,dz))-i*step);
  base+=.065;bankHeights.push(base);
  for(let i=0;i<rows;i++){
   const x=front+(i+.5)*depth,h=base+i*step;
   const bed=Math.min(...[z0,z,z1].flatMap(a=>[x-depth*.5,x+depth*.5].map(b=>y(at(b,a)))))-.045;
   B.put(at(x,z),(h+bed)/2,depth,h-bed,length,colors.stone,r);
   B.put(at(x,z),h,depth+.003,.038,length+.004,colors.deck,r);
   B.put(at(x-depth*.46,z),h-.022,.04,.07,length,colors.wood,r);
   for(const a of [z0,z1]){
    B.put(at(x,a),h+.14,.018,.28,.018,colors.dark,r);
    if(i)B.beam(v(at(x-depth,a),h+.28-step),v(at(x,a),h+.28),.018,colors.metal);
    for(let j=0;j<3;j++){
     const px=x+depth*(j-1)/3,ground=y(at(px,a));
     if(h-ground>.10)B.put(at(px,a),(ground+h)/2,depth*.29,h-ground,.022,colors.wood,r);
    }
   }
   for(let j=0;j<cols;j++){
    const zz=z0+(j+.5)*length/cols,idx=(i*banks+b)*cols+j;
    const seat=at(x+.026,zz),size=length/cols*.85;
    B.put(seat,h+.067,.13,.033,size,colors.seat,r);
    B.put(at(x+.09,zz),h+.12,.026,.13,size,ink,r);
    B.put(seat,h+.036,.055,.07,.045,colors.dark,r);
    if(mode==='race'&&(idx*37+13)%17>2){
     const pos=at(x-.092,zz);
     crowd.push([pos,h+.018,idx]);if((idx*13+1)%19<2)flag(pos,h+.018,idx);
    }
   }
  }
  const top=base+(rows-1)*step;
  for(const a of [z0,z,z1])B.put(at(back,a),top+.14,.016,.28,.021,colors.dark,r);
  B.put(at(back,z),top+.275,.026,.028,length,colors.metal,r);
  B.put(at(back,z),top+.14,.022,.023,length,colors.metal,r);
  if(b>0){
   const path=z0-lane/2,prior=bankHeights[b-1];
   for(let i=0;i<2*rows;i++){
    const x=front+(i+.5)*depth/2,ground=y(at(x,path)),h=Math.max(ground+.025,(prior+base)/2+i*step/2);
    B.put(at(x,path),(h+ground)/2,depth/2,h-ground+.02,lane-.014,colors.stone,r);
    B.put(at(x,path),h,depth/2,.022,lane-.012,colors.metal,r);
   }
  }
 }
 flags.out();
 if(crowd.length&&root.GENTE?.geo){
  // Las zonas de color de GENTE son máscaras del shader, no colores RGB finales.
  const coats=[0xae3132,0xd5a343,0x296984,0x23415a,0x1e544e,0x895369,0x425976,0xc3bca7,0x324454];
  for(let k=0;k<3;k++){
   const people=crowd.filter((a,i)=>i%3===k);if(!people.length)continue;
   const geo=root.GENTE.geo('paseo',M,2),attr=geo.attributes.color;
   for(let j=0;j<attr.count;j++){
    const zone=geo.attributes.zone.getX(j);
    if(zone>0&&zone<4){const c=linear([0,coats[k],0x293443,coats[7-k]][zone]).multiplyScalar(attr.getX(j));attr.setXYZ(j,c.r,c.g,c.b);}
   }
   const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),people.length),obj=new T.Object3D();m.name='race-spectators';m.castShadow=true;
   people.forEach(([pos,h,id],i)=>{obj.position.copy(v(pos,h));obj.rotation.y=facing+Math.sin(id*9)*.21;obj.scale.setScalar(.92+.08*Math.sin(id));obj.updateMatrix();m.setMatrixAt(i,obj.matrix);});
   m.instanceMatrix.needsUpdate=true;m.frustumCulled=false;parent.add(m);
  }
 }
 // Pantalla de tiempos anclada a la bancada superior, tras el público.
 const z=-l/2+.06+length/2,h=bankHeights[0]+(rows-1)*step,sw=Math.min(length*.9,1.22);
 for(const a of [-1,1])B.put(at(back,z+a*sw*.36),h+.38,.036,.76,.036,colors.dark,r);
 B.put(at(back,z),h+.73,.07,.43,sw,ink,r);
 label(parent,at(back-.04,z),h+.73,sw*.97,.38,facing,mode==='race'?'LIVE':active?'TRAINING':'TIMING','',ink);
}
// Cada posición de paso sale de los dos palos interiores reales. Se añaden
// puntos intermedios del eje para respetar los virajes de la propia pista.
function teamPath(p,panels){
 const end=p.pts.length-1,marks=[{i:1,x:0}];
 for(let k=0;k<panels.length;k+=2){
  const u=panels[k],f=C.frame(p,u.i),mid=mix(u.a,panels[k+1].a,.5);
  marks.push({i:u.i,x:(mid[0]-f.q[0])*f.n[0]+(mid[1]-f.q[1])*f.n[1]});
 }
 marks.push({i:end-3,x:0},{i:end-.5,x:0});
 let finishIndex;const points=[];
 for(let k=1;k<marks.length;k++){
  if(k===marks.length-1)finishIndex=points.length;
  const a=marks[k-1],b=marks[k],n=Math.max(1,Math.ceil(b.i-a.i));
  for(let j=0;j<n;j++){
   const t=j/n,q=C.frame(p,a.i+t*(b.i-a.i)).at(a.x+(b.x-a.x)*t*t*(3-2*t));
   points.push(new T.Vector3(q[0],0,q[1]));
  }
 }
 const last=C.frame(p,end-.5).q;points.push(new T.Vector3(last[0],0,last[1]));
 const path=new T.CatmullRomCurve3(points);
 // La meta es un punto de la curva. El tramo posterior es de frenada.
 const samples=Math.max(6,Math.ceil(100/(points.length-1)));
 path.arcLengthDivisions=(points.length-1)*samples;
 return {path,length:path.getLength(),finish:path.getLengths()[finishIndex*samples],p};
}
V.raceRiders=put=>{
 const G=S.G,p=C.booked();
 if(!p||!group||!C.active(p))return;
 const t=group.children.find(o=>o.userData.team?.p===p)?.userData.team;
 if(!t||!(t.finish>0))return;
 const session=G.raceSession,booking=G.camps?.booking;
 const r=booking?.started&&booking.id===session?.contract&&booking.pisteId===p.id?booking:null;
 const training=C.mode(p)==='training';
 // Las carreras locales tienen participantes propios. Solo un equipo con
 // reserva puede entrenar, y sus técnicos se sitúan al borde de la pista.
 if((training||session?.contract)&&!r)return;
 const {path,length,finish}=t,coaches=r?.coaches||0;
 for(let i=0;i<coaches;i++){
  const f=C.frame(p,2+(p.pts.length-6)*(i+.5)/coaches),q=f.at((i%2?-1:1)*(f.w-.14));
  put('paseo',q[0],y(q),q[1],towards(q,f.q),0,0,.4,4100+i,2);
 }
 // En carrera el siguiente sale al cruzar el anterior la meta. En entreno
 // se reparten varias salidas a lo largo del trazado, sin adelantar al resto.
 const count=training?Math.min(r.athletes,Math.max(2,Math.floor(finish/12))):1;
 const spacing=finish/count,elapsed=Math.max(0,G.t-(r?.since??session?.since??0));
 const distance=elapsed*(training?3.9:4.7),starts=Math.floor(distance/spacing);
 for(let j=0;j<=count;j++){
  const s=distance%spacing+j*spacing;
  if(s>length||(!training&&j>starts))break;
  const roster=r?.athletes||24,person=((starts-j)%roster+roster)%roster;
  const at=d=>path.getPointAt(S.clamp((s+d)/length,0,1));
  const a=at(-.32),b=at(.32),q=at(0),d=Math.hypot(b.x-a.x,b.z-a.z);
  const pitch=Math.atan2(S.height(a.x,a.z)-S.height(b.x,b.z),d||1);
  const bend=(q.x-a.x)*(b.z-q.z)-(q.z-a.z)*(b.x-q.x),lean=S.clamp(-bend*18,-.34,.34);
  put('ski',q.x,S.height(q.x,q.z),q.z,Math.atan2(b.x-a.x,b.z-a.z),lean,pitch,S.clamp(.5-lean*1.6,0,1),4200+person,3+(r?.tier??0));
 }
};
function build(p,parent){
 const l=C.inspect(p).layout||C.layout(p),B=batch(parent),active=C.active(p);
 const others=S.G.pistes.filter(q=>q!==p);
 net(parent,B,p,l,active,others);gantry(parent,B,l.start,'START',false,active);gantry(parent,B,l.finish,'FINISH',true,active);
 hut(parent,B,l.start,l.hut);gates(parent,p,l,active);stand(parent,B,l.finish,l.stand,active,C.capacity(p),C.mode(p));
 if(active){
  const doors=parent.getObjectByName('race-slalom-gates');
  if(doors)parent.userData.team=teamPath(p,doors.userData.panels);
 }
 if(active)for(const q of C.crossings(p))for(const f of C.barriers(p,q))crossingBarrier(parent,B,f);
 B.out();
 return parent;
}
function dispose(g){
 if(!g)return;g.parent?.remove(g);const geos=new Set(),mats=new Set(),tex=new Set();
 g.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);if(m.map)tex.add(m.map);}}});
 geos.forEach(o=>o.dispose());mats.forEach(o=>o.dispose());tex.forEach(o=>o.dispose());
}
V.raceBuild=p=>build(p,new T.Group()); // también para pruebas de geometría sin WebGL
V.raceSync=(force=false)=>{
 if(!V.scene||!S.G)return;
 const pistes=S.G.pistes.filter(p=>C.is(p)&&!p.ob?.plan&&p.ob?.k!=='nueva');
 const sig=JSON.stringify(pistes.map(p=>[p.id,p.pts.length,p.widths?.join(','),p.wide,p.race,C.mode(p),S.R.graph]));
 if(!force&&lastG===S.G&&key===sig)return;lastG=S.G;key=sig;dispose(group);group=new T.Group();
 for(const p of pistes)group.add(V.raceBuild(p));V.scene.add(group);
};


})(typeof window!='undefined'?window:globalThis);
