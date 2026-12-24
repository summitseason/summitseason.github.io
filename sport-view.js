// Outdoor areas: surface mesh conforms to the real terrain; equipment and gates are distinct 3D objects.
(function(){
 const V=VIEW,S=SIM,T=THREE,X=S.EXP;let group=null,key='',lastMap=null;
 const mat=(color)=>new T.MeshStandardMaterial({color,roughness:.93});
 const remove=()=>{if(!group)return;group.parent?.remove(group);group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});group=null;};
 const block=(parent,x,y,z,w,h,d,c,rot=0)=>{const o=new T.Mesh(new T.BoxBufferGeometry(w,h,d),mat(c));o.position.set(x,y,z);o.rotation.y=rot;parent.add(o);return o;};
 const post=(p,x,z,h,color)=>block(p,x,S.height(x,z)+h/2,z,.085,h,.085,color);
 const bar=(p,x,z,x2,z2,y,color,r=.075)=>{const a=new T.Vector3(x,y,z),b=new T.Vector3(x2,y,z2),v=b.clone().sub(a),o=new T.Mesh(new T.CylinderBufferGeometry(r,r,v.length(),6),mat(color));o.position.copy(a.add(b).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());p.add(o);};
 function surface(a,p){const nx=Math.max(2,Math.ceil(a.w/.7)),nz=Math.max(2,Math.ceil(a.l/.7)),vs=[],ix=[],colors=[],depth=X.depth(a),d=X.facilities[a.t],snow=d.dry?0:Math.min(1,depth/36);
  const c0=new T.Color(d.dry?0x727d86:0x84917d),c1=new T.Color(0xf0f6ff),cc=c0.clone().lerp(c1,snow);
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=a.x0+a.w*i/nx,z=a.z0+a.l*j/nz;vs.push(x,S.height(x,z)+.065,z);const c=cc.clone().lerp(new T.Color(d.color),i===0||j===0||i===nx||j===nz?.58:.035);colors.push(c.r,c.g,c.b);}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;ix.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));p.add(m);
 }
 function equipment(a,p){const def=X.facilities[a.t],c=def.color,x=a.x,z=a.z,h=(x,z)=>S.height(x,z);
  for(const [xx,zz] of [[a.x0,a.z0],[a.x1,a.z0],[a.x1,a.z1],[a.x0,a.z1]])post(p,xx,zz,.8,c);
  if(['beginner','sled','race','cross','nordic','park','halfpipe'].includes(a.t))for(let i=1;i<5;i++){const zz=a.z0+a.l*i/5;post(p,a.x0+.35,zz,.45,c);post(p,a.x1-.35,zz,.45,c);}
  if(a.t==='beginner'){for(let i=0;i<5;i++){const xx=x+(i%2?.2:-.2),zz=a.z0+(i+1)*a.l/6;post(p,xx,zz,.35,0xfcce62);}}
  if(a.t==='sled'){for(let i=1;i<=3;i++){const xx=a.x0+i*a.w/4;block(p,xx,h(xx,a.z0+.8)+.11,a.z0+.8,.55,.18,.65,0xe16843);}}
  if(['park','halfpipe','jump','cross'].includes(a.t)){for(let i=0;i<3;i++){const xx=x+(i-1)*a.w*.24,zz=z+(i-1)*a.l*.18;const m=block(p,xx,h(xx,zz)+.26,zz,Math.min(1.6,a.w*.16),a.t==='jump'?.8:.45,Math.min(2,a.l*.18),i===1?0xf9fcff:0x9ea9c8);m.rotation.x=-.22;if(a.t==='park')bar(p,xx-.55,zz+.9,xx+.55,zz+.9,h(xx,zz+.9)+.55,0xe7be63,.055);}
   if(a.t==='halfpipe'){for(const sign of [-1,1])for(let i=0;i<7;i++){const xx=x+sign*a.w*.31,zz=a.z0+(i+.5)*a.l/7;const q=block(p,xx,h(xx,zz)+.45,zz,1,.9,a.l/7,0xf5f8ff);q.rotation.z=sign*.23;}}
  }
  if(a.t==='stadium'||a.t==='village'){ const n=a.t==='stadium'?2:3;for(let i=0;i<n;i++){const xx=a.x0+(i+.5)*a.w/n,zz=z;block(p,xx,h(xx,zz)+.7,zz,a.w/n*.78,1.4,a.l*.45,0x40516a);block(p,xx,h(xx,zz)+1.55,zz,a.w/n*.86,.3,a.l*.5,0xc3d1db);} }
  if(a.t==='ice'){for(let i=1;i<6;i++){const zz=a.z0+i*a.l/6;bar(p,a.x0+.25,zz,a.x1-.25,zz,h(x,zz)+.25,0x7bc7ed,.09);}}
  if(a.guns){for(let i=0;i<2;i++){const xx=i?a.x1-.4:a.x0+.4,zz=z;post(p,xx,zz,.55,0x6c7784);const q=block(p,xx,h(xx,zz)+.6,zz,.28,.26,.45,0xf0c247);q.rotation.x=-.35;}}
  if(a.lit){for(const xx of [a.x0+.4,a.x1-.4]){post(p,xx,z,1.9,0x64748b);block(p,xx,h(xx,z)+1.9,z,.35,.13,.25,(S.G.h>=17.5&&S.G.h<22)?0xffee9e:0xe6edf3);}}
 }
 V.sportSync=(force=false)=>{if(!V.scene||!S.G?.areas)return;const sig=JSON.stringify(S.G.areas.map(a=>[a.id,a.x0,a.x1,a.z0,a.z1,a.guns,a.lit,Math.round(X.depth(a)/5),S.G.h>=17.5&&S.G.h<22]));if(!force&&sig===key&&lastMap===S.G)return;key=sig;lastMap=S.G;remove();group=new T.Group();for(const a of S.G.areas){const p=new T.Group();surface(a,p);equipment(a,p);group.add(p);}V.scene.add(group);};
 const sync=V.sync;V.sync=(...args)=>{sync(...args);V.sportSync(true);};
})();
