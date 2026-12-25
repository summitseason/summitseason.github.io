// Equipamiento fijo de competición sobre el mismo relieve y anchura que la pista.
(function(root){
const T=root.THREE,S=root.SIM,C=S.RACE,V=root.VIEW;
const colors={navy:0x263e57,white:0xf3f6f7,metal:0x8799aa,dark:0x333e48,orange:0xf36d35,red:0xd74743,blue:0x287ebc,wood:0x735b47,glass:0x64879a,seat:0x436d91};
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
 const out=()=>{for(const [c,a] of boxes){const m=new T.InstancedMesh(new T.BoxBufferGeometry(1,1,1),mat(c),a.length);a.forEach((v,i)=>m.setMatrixAt(i,v));m.instanceMatrix.needsUpdate=true;m.frustumCulled=false;parent.add(m);}};
 return {put,pole,out};
}
function label(parent,q,h,w,high,rot,title,subtitle,background=colors.navy){
 // No logos de federaciones; las mismas placas sirven en todos los idiomas.
 let material;
 if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');
   if(g){g.fillStyle='#'+background.toString(16).padStart(6,'0');g.fillRect(0,0,512,128);g.fillStyle='#fbfcff';g.font='800 52px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(title,256,subtitle?45:64,482);if(subtitle){g.font='600 25px sans-serif';g.fillText(subtitle,256,98,480);}g.fillStyle='#ee7646';g.fillRect(0,121,512,7);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;material=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});}
 }
 if(!material)material=mat(background);
 const mesh=new T.Mesh(new T.PlaneBufferGeometry(w,high),material);mesh.position.copy(v(q,h));mesh.rotation.y=rot;parent.add(mesh);
}
function net(parent, B,p,layout,active,others){
 const vs=[],uv=[],ix=[],n=layout.n;
 for(const side of [-1,1]){
  let length=0,last=null,prev=-1;
  // Fuera de una prueba se abren las redes donde pasa otra pista.
  // El acceso y el espacio de frenado quedan libres en ambos modos.
  for(let i=2;i<=n-3;i++){
   const f=C.frame(p,i),q=f.at(side*(f.w+.28)),h=y(q)+.04;
   if(!active&&C.netGap(p,i,side,others)){last=null;prev=-1;continue;}
   if(last&&!active&&C.netGap(p,i-.5,side,others)){last=null;prev=-1;}
   if(last)length+=S.dist(...last,...q);
   const j=vs.length/3;
   vs.push(q[0],h,q[1],q[0],h+.72,q[1]);uv.push(length/.56,0,length/.56,1);
   if(prev>=0)ix.push(prev,prev+1,j,j,prev+1,j+1);
   B.pole(q,.84,colors.orange,.08);last=q;prev=j;
  }
 }
 if(!ix.length)return;
 const count=64,data=new Uint8Array(count*count*4);
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){
   const k=(j*count+i)*4,a=(i+j)%16,b=(i-j+count*2)%16;
   data[k]=255;data[k+1]=255;data[k+2]=255;data[k+3]=(a<3||b<3||j<3||j>60)?255:0;
 }
 const tex=new T.DataTexture(data,count,count,T.RGBAFormat);tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:linear(colors.orange),map:tex,side:T.DoubleSide,alphaTest:.42,roughness:.91}));parent.add(m);
}
function gantry(parent,B,f,title,finish=false){
 const r=angle(f),w=f.w+.18,c=f.q,ground=y(c),h=Math.max(ground,y(f.at(-w)),y(f.at(w)))+(finish?1.48:1.26);
 for(const side of [-1,1]){
   const q=f.at(w*side),base=y(q);B.put(q,(base+h)/2,.18,h-base,.2,colors.navy,r);
   B.put(q,base+.34,.31,.68,.33,colors.red,r);
   B.put(q,base+.06,.57,.12,.49,colors.metal,r);
   B.put(f.at(side*(w-.12),.20),base+.30,.12,.60,.13,colors.dark,r); // cellule de chronométrage
 }
 B.put(c,h,2*w+.2,.38,.16,colors.navy,r);
 B.put(c,h-.13,2*w+.2,.055,.18,colors.orange,r);
 label(parent,f.at(0,-.091),h,Math.min(w*1.95,4.2),.34,r+Math.PI,title,'');
 label(parent,f.at(0,.091),h,Math.min(w*1.95,4.2),.34,r,title,'');
 // Petit trait de chronométrage au sol, suit le relief sans barrer la piste.
 for(let i=0;i<18;i++){
   const q=f.at((i/17-.5)*(2*w-.45));B.put(q,y(q)+.024,(2*w-.45)/18+.02,.035,.16,i%2?colors.white:finish?colors.dark:colors.red,r);
 }
}
function hut(parent,B,f,area){
 if(!area)return;
 const q=area.q,r=angle(f),h=Math.max(y(q),y(plus(q,area.t,-.7)),y(plus(q,area.t,.7)))+.05;
 B.put(q,h+.46,1.42,.84,1.76,colors.wood,r);
 B.put(q,h+.94,1.61,.14,1.93,colors.navy,r);
 B.put(plus(q,area.n,-area.side*.73),h+.54,.045,.45,1.12,colors.glass,r);
 B.put(plus(q,area.t,.9),h+.46,.55,.72,.045,colors.dark,r);
 B.put(plus(q,area.t,-.92),h+.5,.66,.42,.045,colors.glass,r);
 B.put(q,h+.065,1.63,.13,1.98,colors.metal,r);
 const f1=plus(q,area.t,.99);label(parent,f1,h+.9,.94,.18,r,'START','');
}
function gates(B,p,layout,active,others){
 const n=layout.n;
 // Alternancia rojo/azul, parejas de postes y panel, nunca una barra rígida cruzando el carril.
 for(let i=3,k=0;i<n-4;i+=2,k++){
   if(!active&&C.gateGap(p,i,others))continue;
   const f=C.frame(p,i),side=k%2?-1:1,c=k%2?colors.blue:colors.red,center=side*Math.min(f.w*.45,.95),half=Math.min(.36,f.w*.20),a=f.at(center-half),b=f.at(center+half),q=f.at(center),h=Math.max(y(a),y(b));
   B.pole(a,.72,c,.037);B.pole(b,.72,c,.037);
   B.put(q,h+.49,half*2,.24,.036,c,angle(f));
   B.put(q,h+.57,half*1.55,.032,.039,colors.white,angle(f));
 }
}
function crossingBarrier(parent,B,f){
 const r=angle(f),w=f.w+.12,h=Math.max(y(f.at(-w)),y(f.at(0)),y(f.at(w)))+.5;
 for(const side of [-1,1]){const q=f.at(w*side),base=y(q);B.put(q,(base+h+.18)/2,.095,h+.18-base,.1,colors.orange,r);}
 const pieces=Math.max(6,Math.ceil(w*6));
 for(let i=0;i<pieces;i++){const q=f.at(-w+(i+.5)*2*w/pieces);B.put(q,h,2*w/pieces+.015,.21,.08,i%2?colors.white:colors.red,r);}
 label(parent,f.at(0,.06),h+.22,Math.min(w*1.6,2.4),.23,r,'CLOSED','RACE',colors.red);
 label(parent,f.at(0,-.06),h+.22,Math.min(w*1.6,2.4),.23,r+Math.PI,'CLOSED','RACE',colors.red);
}
function compactStand(parent,B,area,active){
 const {q,t,n,side,w,l,variant}=area,r=angle(area),rows=variant==='terrace'?2:3;
 const at=(a,b)=>plus(plus(q,n,a*side),t,b);
 const h=Math.max(...[-w/2,w/2].flatMap(a=>[-l/2,0,l/2].map(b=>y(at(a,b)))))+.09;
 const depth=w/rows,step=.22,colorsSeats=[colors.blue,colors.navy,colors.red,colors.orange];
 for(let row=0;row<rows;row++){
   const x=-w/2+(row+.5)*depth,base=h+.12+row*step;
   B.put(at(x,0),base-.08,depth,.16,l,colors.metal,r);
   for(const z of [-l*.36,l*.36]){
     B.put(at(x,z),base+.12,depth*.62,.12,l*.24,colors.seat,r);
     B.put(at(x+depth*.26,z),base+.25,.055,.28,l*.24,colors.navy,r);
   }
   for(const z of [-l*.43,0,l*.43]){
     const pos=at(x,z),ground=y(pos);
     B.put(pos,(ground+base)/2,.09,Math.max(.09,base-ground),.09,colors.dark,r);
   }
   B.put(at(x,0),base+.015,depth,.07,l*.20,colors.white,r);
   for(const z of [-l*.49,l*.49]){
     B.put(at(x,z),base+.28,.055,.52,.06,colors.dark,r);
     B.put(at(x,z),base+.52,depth,.04,.05,colors.metal,r);
   }
   if(active)for(let k=0;k<Math.floor(l/.46);k++){
     const z=-l*.44+k*.46;if(Math.abs(z)<l*.115)continue;
     const pos=at(x-.05,z);B.put(pos,base+.29,.20,.27,.15,colorsSeats[(k+row)%4],r);
     B.put(pos,base+.49,.14,.14,.13,0xe5c1a6,r);B.put(pos,base+.56,.15,.07,.15,colors.dark,r);
   }
 }
 // Rear guardrail, visible entrance stair, elevated supports and race timing display.
 const back=at(w*.48,0);B.put(back,h+rows*step+.35,.065,.40,l,colors.navy,r);
 label(parent,at(w*.51,0),h+rows*step+.35,l*.86,.31,r-side*Math.PI/2,'SUMMIT SEASON','');
 const screen=at(w*.24,-l*.35);B.put(screen,h+rows*step+.82,.11,.62,l*.32,colors.dark,r);
 label(parent,at(w*.17,-l*.35),h+rows*step+.82,l*.29,.49,r+side*Math.PI/2,active?'RACE':'TIMING',active?'LIVE':'00:00.00');
 // Stairs on the approach side descend to terrain instead of leaving an elevated deck floating.
 const front=at(-w*.48,0),ground=y(front),rise=Math.max(0,h-ground);
 const steps=Math.max(1,Math.ceil(rise/.20));
 for(let k=0;k<Math.min(steps,10);k++){const d=(k+.5)*Math.min(.24,w*.38/steps),px=at(-w*.48+d,0);B.put(px,h-(k+.5)*rise/steps,.25,.13,l*.17,colors.metal,r);}
}
function stand(parent,B,f,area,active,capacity){
 if(!area)return;
 if(area.variant&&area.variant!=='full')return compactStand(parent,B,area,active);
 const q=area.q,side=area.side,t=area.t,n=area.n,r=angle(area),h=Math.max(y(q),...[-1.25,1.25].flatMap(a=>[-3.1,3.1].map(b=>y(plus(plus(q,n,a),t,b)))))+.06;
 const at=(a,b)=>plus(plus(q,n,a*side),t,b);
 // Grada modular metálica, cinco filas escalonadas, pasillo central y protección.
 for(let row=0;row<5;row++){
   const x=-1.05+row*.48,base=h+.15+row*.22,center=at(x,0);
   B.put(center,base-.12,.49,.20,6.52,colors.metal,r);
   for(const z of [-1.77,1.77]){
     const p=at(x,z);B.put(p,base+.11,.29,.12,2.95,colors.seat,r);
     B.put(at(x+.16,z),base+.26,.065,.30,2.95,colors.navy,r);
   }
   for(const z of [-3.02,0,3.02]){
     const p=at(x,z),g=y(p);B.put(p,(g+base)/2,.09,Math.max(.13,base-g),.09,colors.dark,r);
   }
   if(active){
     for(let j=0;j<12;j++){
       if(j===5||j===6)continue;
       const p=at(x-.045,-2.86+j*.52),k=(j*17+row*13)%6,c=[colors.orange,colors.blue,colors.navy,colors.red,0x829c68,0xddd5bb][k];
       if((j+row*3)%5===0)continue;
       B.put(p,base+.34,.20,.27,.15,c,r);B.put(p,base+.54,.135,.14,.13,0xe5c1a6,r);B.put(p,base+.61,.15,.07,.15,colors.dark,r);
     }
   }
 }
 // Stairway, handrails and back fascia.
 for(let i=0;i<5;i++){
   const c=at(-1.05+i*.48,0);B.put(c,h+.15+i*.22,.48,.12,.50,colors.white,r);
 }
 for(const zz of [-3.3,3.3]){
   for(let j=0;j<5;j++){const p=at(-1.05+j*.48,zz),base=h+.15+j*.22;B.put(p,base+.24,.055,.48,.055,colors.dark,r);B.put(p,base+.47,.50,.045,.05,colors.metal,r);}
 }
 const back=at(1.34,0);B.put(back,h+1.40,.08,.51,6.55,colors.navy,r);label(parent,at(1.397,0),h+1.40,6.15,.42,r-side*Math.PI/2,'SUMMIT SEASON','');
 // Écran du chronométrage adjacent aux tribunes, visuel à hauteur de piste.
 const screen=at(.7,-2.75);B.put(screen,h+1.98,.16,.9,1.7,colors.dark,r);
 label(parent,at(.60,-2.75),h+1.98,1.55,.76,r+side*Math.PI/2,active?'RACE':'TIMING',active?'LIVE':'00:00.00',colors.navy);
}
function build(p,parent){
 const l=C.inspect(p).layout||C.layout(p),B=batch(parent),active=C.active(p);
 const others=S.G.pistes.filter(q=>q!==p);
 net(parent,B,p,l,active,others);gantry(parent,B,l.start,'START');gantry(parent,B,l.finish,'FINISH',true);
 hut(parent,B,l.start,l.hut);gates(B,p,l,active,others);stand(parent,B,l.finish,l.stand,active,C.capacity(p));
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
 const sig=JSON.stringify(pistes.map(p=>[p.id,p.pts.length,p.widths?.join(','),p.wide,p.race,C.active(p),S.R.graph]));
 if(!force&&lastG===S.G&&key===sig)return;lastG=S.G;key=sig;dispose(group);group=new T.Group();
 for(const p of pistes)group.add(V.raceBuild(p));V.scene.add(group);
};

})(typeof window!='undefined'?window:globalThis);
