// Dibujo en 3D (three.js r128). Lee el estado de SIM y no cambia ninguna regla.
// Escalas: una unidad son 20-24 m de montaña. Las personas, coches y sillas van algo agrandados para que se vean.
(function () {
const S = window.SIM, V = window.VIEW = {}, T = THREE, { HALF, Z0, Z1, FAR, FZ, FC, height, clamp, smooth, dist } = S;
const small = Math.min(innerWidth, innerHeight) < 560 || matchMedia('(pointer:coarse)').matches; // teléfonos y tabletas
const AC = window.ACABADO, KB = .34, KP = .24, KC = .24; // edificios, personas, sillas
const lin = c => new T.Color(c).convertSRGBToLinear();
let snowT, uSnow, vilT, vctx, VS, nite = 0, ren, scene, cam, sun, hemi, sky, ground, far, maskT, mctx, dirT, dctx, localT, localCtx, treeT, noiseT, TS, clock = 0;
const M4 = new T.Matrix4(), Q = new T.Quaternion(), P3 = new T.Vector3(), S3 = new T.Vector3(1, 1, 1), E = new T.Euler(), Y = new T.Vector3(0, 1, 0);
const rnd = i => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };

/* ---------- Geometría combinada ---------- */
const SH = {
  box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 10), tap: new T.CylinderGeometry(.34, .5, 1, 10), ball: new T.SphereGeometry(.5, 12, 8), cone: new T.ConeGeometry(.5, 1, 10),
  half: new T.CylinderGeometry(.5, .5, 1, 16, 1, false, 0, Math.PI),
  roof: (() => { const s = new T.Shape(); s.moveTo(-.5, 0); s.lineTo(0, .5); s.lineTo(.5, 0); s.lineTo(.47, -.04); s.lineTo(0, .43); s.lineTo(-.47, -.04); s.lineTo(-.5, 0); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })(),
  gable: (() => { const s = new T.Shape(); s.moveTo(-.5, 0); s.lineTo(0, .5); s.lineTo(.5, 0); s.lineTo(-.5, 0); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })()
};
const prof = (pts, w) => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new T.ExtrudeGeometry(s, { depth: w - .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 1 }); g.translate(0, 0, -(w - .12) / 2); g.rotateY(-Math.PI / 2); return g; };
SH.body = prof([[-2.1, .38], [2.1, .38], [2.14, .72], [1.95, .92], [1, 1.02], [-1.95, 1.06], [-2.12, .85]], 1.8); SH.cab = prof([[1.05, 1], [.3, 1.5], [-1.45, 1.54], [-1.98, 1.04]], 1.56); SH.top = prof([[.34, 1.48], [.2, 1.56], [-1.4, 1.6], [-1.52, 1.52]], 1.5);
SH.pyr = new T.ConeGeometry(.707, 1, 4).rotateY(Math.PI / 4); SH.mound = new T.SphereGeometry(.5, 8, 5, 0, 6.283, 0, 1.6); SH.disc = new T.CylinderGeometry(.5, .5, 1, 24);
const ROUND = { mound: 1, disc: 1, ball: 1, cyl: 1, tap: 1, cone: 1, half: 1 }; for (const k in SH) if (SH[k].index) SH[k] = SH[k].toNonIndexed();
const MATS = { '#eef3f8': 5, '#837a6d': 1, '#6d675f': 1, '#54402f': 2, '#6b523b': 2, '#c9bfad': 3, '#3b3e44': 4 }; // 1 piedra, 2 madera, 3 revoco, 4 pizarra, 5 nieve de tejado
function geo(parts, k = 1) { // partes: [forma, color, [x,y,z], [sx,sy,sz], [rx,ry,rz]]
  let n = 0; const shp = q => typeof q == 'string' ? SH[q] : q; for (const p of parts) n += shp(p[0]).attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mt = new Float32Array(n); let o = 0;
  for (const [s, c, t = [0, 0, 0], z = [1, 1, 1], r = [0, 0, 0]] of parts) {
    const g = shp(s).clone(); g.applyMatrix4(M4.compose(P3.set(...t), Q.setFromEuler(E.set(...r)), S3.set(...z)));
    if (typeof s == 'string' && !ROUND[s]) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    const [c0, m0] = c.split('!'), l = lin(c0); mt.fill(+m0 || MATS[c0] || 0, o, o + g.attributes.position.count); const cu = g.attributes.cu; if (cu) col.set(cu.array, o * 3); else for (let i = 0; i < g.attributes.position.count; i++) col.set([l.r, l.g, l.b], (o + i) * 3); o += g.attributes.position.count;
  }
  if (k != 1) for (let i = 0; i < pos.length; i++) pos[i] *= k;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('mt', new T.BufferAttribute(mt, 1)); return g;
}
// material con suciedad y veta suaves para que nada parezca plástico
function solid(rough = .85, metal = 0, grain = 1) { const K = metal ? '.24' : '.34', liso = grain < 1 && !metal; // K: metros por unidad de lo que se pinta
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = s => { s.uniforms.tNoise = { value: noiseT }; Object.assign(s.uniforms, uSnow, AC.U);
    s.vertexShader = 'attribute float mt;varying float vMt;varying vec3 vO;varying vec3 vON;varying float vWY;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vON=normal;vMt=mt;vWY=(modelMatrix*vec4(position,1.)).y;');
    s.fragmentShader = AC.CIELO + `uniform sampler2D tNoise,tSnow,tLet;uniform vec2 uLH;varying float vMt;varying vec3 vO;varying vec3 vON;varying float vWY;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 a=abs(vON);vec2 q=a.y>.6?vO.xz:(a.x>a.z?vO.zy:vO.xy);float n=texture2D(tNoise,q*.9).r*.6+texture2D(tNoise,q*3.7).g*.4;
      diffuseColor.rgb*=mix(1.,.8+n*.4,${grain.toFixed(2)});
      ${liso ? '' : `vec2 m=q/${K};int k=int(vMt+.5);vec3 c=diffuseColor.rgb;
      // pizarras: hiladas que siguen la pendiente del tejado, con juntas, líquenes y piezas de distinto tono
      vec3 pz=vec3(.06,.064,.071);if(k==4||k==5){vec3 on=normalize(vON);float sl=sqrt(max(1.-on.y*on.y,.0005));vec2 g=(a.y>.985?vO.xz:a.y<.06?vec2(a.x>a.z?vO.z:vO.x,vO.y):vec2(dot(vO.xz,normalize(vec2(-on.z,on.x))),vO.y/sl))/${K}/vec2(.46,.3);float fw=fwidth(g.y),fade=1.-smoothstep(.3,1.,fw);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g);float id=h2(floor(g));
       pz*=mix(1.,(.62+.76*id)*(.45+.55*smoothstep(0.,.2,f.y))*smoothstep(0.,.05,min(f.x,1.-f.x)*.9+.02),fade);float li=texture2D(tNoise,g*.021).r;pz*=.72+.6*li;pz=mix(pz,vec3(.1,.098,.07),smoothstep(.6,.85,li)*.4);}
      if(k==1){vec2 g=vec2(m.x/.72,m.y/.36);float rw=floor(g.y);g.x+=h2(vec2(rw,3.))*3.;g.x+=.25*sin(g.x*2.1+rw);vec2 f=fract(g),e=min(f,1.-f);float fade=1.-smoothstep(.25,.9,max(fwidth(m.y)/.36,fwidth(m.x)/.72));float mort=smoothstep(.02,.1,e.x)*smoothstep(.03,.15,e.y);c*=mix(1.,(.66+.68*h2(floor(g)))*mix(1.35,1.,mort),fade);c*=mix(vec3(1.),vec3(1.08,1.,.9),h2(floor(g)+9.)*fade);}
      else if(k==2){float b=m.x/.23,f=fract(b);float fade=1.-smoothstep(.2,.55,fwidth(b));c*=mix(1.,(.72+.5*h2(vec2(floor(b),1.)))*smoothstep(.0,.09,min(f,1.-f)),fade);c*=.7+.6*texture2D(tNoise,vec2(m.x*.9,m.y*.05)).r;c=mix(c,vec3(dot(c,vec3(.4,.4,.2)))*vec3(1.05,1.,.94),.32*smoothstep(.35,.8,texture2D(tNoise,m*.037+.3).g));}
      else if(k==3){float ch=texture2D(tNoise,vec2(m.x*.35,m.y*.018)).r;c*=.9+.2*texture2D(tNoise,m*.045).r;c*=mix(1.,.86+.2*ch,.7);c=mix(c*vec3(.72,.71,.68),c,smoothstep(0.,1.6+ch*1.5,vO.y/${K}));}
      else if(k==4)c=pz;
      else if(k==5){float sn=texture2D(tSnow,vec2(((vWY-uLH.x)/(uLH.y-uLH.x)*19.+.5)/20.,.5)).r*120.;float w=smoothstep(-6.,6.,sn-6.-texture2D(tNoise,m*.03).r*22.+(1.-smoothstep(0.,.8,vO.y/.34))*3.);c*=mix(vec3(.9,.94,1.),vec3(1.),n*1.3);c=mix(pz,c,w);}
      else if(k==9){float lm=m.y/.1,fd=1.-smoothstep(.3,.9,fwidth(lm));c*=mix(.82,.5+.62*smoothstep(0.,.75,fract(lm)),fd);}
      else if(k==10){if(texture2D(tLet,vColor.xy).r<.45)discard;c=vec3(.78,.73,.62);}
      else if(k==11){float lm=m.y/.55,fd=1.-smoothstep(.2,.6,fwidth(lm)),f=fract(lm);c*=mix(1.,.55+.45*smoothstep(0.,.06,min(f,1.-f)),fd)*(.9+.2*texture2D(tNoise,m*.06).r);c*=mix(.72,1.,smoothstep(0.,1.2,m.y));}
      else if(k==6){vec3 rn=normalize(vON),fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float fr=pow(1.-abs(dot(normalize(vViewPosition),fn)),2.);c=vec3(.014,.018,.022)+vec3(.02,.026,.032)*fr*smoothstep(-.4,.9,rn.y);}
      else if(k==8){float sn=texture2D(tSnow,vec2(((vWY-uLH.x)/(uLH.y-uLH.x)*19.+.5)/20.,.5)).r*120.;c=mix(vec3(.13,.125,.075)*(.6+.8*texture2D(tNoise,m*.09).r),vec3(.7,.755,.83)*(.93+.1*texture2D(tNoise,m*.06).g),smoothstep(1.,14.,sn+texture2D(tNoise,m*.05).r*8.-4.));}
      diffuseColor.rgb=c;`}
      diffuseColor.rgb*=mix(1.,smoothstep(-.1,.5,vO.y)*.3+.7,step(a.y,.6)*step(vMt,5.5)*${grain.toFixed(2)});}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMt>5.5&&vMt<6.5?.07:vMt>7.5&&vMt<8.5?.92:vMt>.5&&vMt<5.5?.9:roughness;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMt>.5?0.:metalness;').replace('#include <emissivemap_fragment>', `if(vMt>5.5&&vMt<6.5${metal ? '||vMt<.5' : ''}){float F;vec3 r=cieloR(normal,normalize(vViewPosition),vMt>5.5?.1:.04,F);totalEmissiveRadiance+=r*F*(vMt>5.5?1.:.4);}`); };
  m.customProgramCacheKey = () => 'solid' + grain; return m;
}
let matte, metal, cloth, glow;
const mesh = (parts, k = KB, mat = matte) => { const m = new T.Mesh(geo(parts, k), mat); m.castShadow = m.receiveShadow = true; return m; };

/* ---------- Edificios ---------- */
const SNOW = '#eef3f8', STONE = '#837a6d', STONE2 = '#6d675f', TIMBER = '#54402f', TIMBER2 = '#6b523b', PLASTER = '#c9bfad', SLATE = '#3b3e44', CONC = '#9a9a98', DARK = '#26292e', STEEL = '#8d949b';
// casa pirenaica: zócalo de piedra, plantas de madera o revoco, contraventanas, tejado de pizarra con nieve
const SHUT = ['#434f3d!9', '#4a3224!9', '#36454f!9', '#58302a!9', '#6a5d47!9'], WALL = ['#c4baa8!3', '#b7a68c!3', '#cdc6b9!3', '#aa9c86!3', TIMBER, TIMBER2, STONE];
function house(w, d, h, o = {}) {
  const up = o.up || TIMBER, floors = Math.max(1, Math.round(h / 2.7)), side = o.side, span = side ? d : w, len = side ? w : d, R = side ? [0, Math.PI / 2, 0] : [0, 0, 0], rh = span * (o.pitch || .42), p = [], win = [], sh = o.shut || SHUT[1], base = o.base || STONE, bh = o.shop ? 3.1 : 2.4;
  p.push(['box', base, [0, bh / 2 - .5, 0], [w, bh + 1, d]], ['box', up, [0, bh + (h - bh) / 2, 0], [w * .985, h - bh, d * .985]], ...remates(w, d, h, bh, span, len, side, rh, up, o), ['gable', o.gab || up, [0, h, 0], [span * .985, rh * 1.9, len * .985], R]);
  p.push(['roof', SLATE, [0, h - .1, 0], [span + 1.7, (rh + .32) * 2, len + 1.5], R], ['roof', SNOW, [0, h + .13, 0], [span + 1.45, (rh + .28) * 2, len + 1.36], R]);
  for (const s of [1, -1]) p.push(['box', TIMBER, side ? [0, h - .32, s * (d / 2 + .5)] : [s * (w / 2 + .5), h - .32, 0], side ? [w + 1.3, .16, .16] : [.16, .16, d + 1.3]]);
  const cols = Math.max(2, Math.round(w / 2.5)), rows = Math.max(2, Math.round(d / 2.8));
  for (let f = 0; f < floors; f++) {
    const y = f ? bh + 1.25 + (f - 1) * 2.7 : 1.4; if (y > h - .7) break; for (const s of [1, -1]) {
      for (let i = 0; i < cols; i++) {
        const x = (i + .5) / cols * w * .9 - w * .45; if (f == 0 && s == 1 && i == (cols >> 1)) { p.push(['box', '#2f241a!2', [x, 1.1, d / 2], [1.15, 2.2, .14]], ['box', STONE2, [x, .05, d / 2 + .5], [1.7, .22, .9]], ...puerta(x, d / 2, !o.shop && !o.cart)); continue; }
        if (f == 0 && s == 1 && o.shop) { win.push([x, 1.5, d / 2, 1.95, 1.9, 0]); p.push(['box', '#2c2620', [x, 1.5, d / 2 - .02], [2.15, 2.15, .1]]); continue; }
        win.push([x, y, s * d / 2, .85, 1.25, 0]); p.push(['box', '#d9d2c4', [x, y, s * (d / 2 - .02)], [1, 1.42, .08]], ['box', '#a59c8c', [x, y - .78, s * (d / 2 + .06)], [1.2, .1, .24]]);
        for (const k of [-1, 1]) p.push(['box', sh, [x + k * .75, y, s * (d / 2 + .035)], [.46, 1.4, .06]]);
      }
      for (let i = 0; i < rows; i++) { const z = (i + .5) / rows * d * .86 - d * .43; win.push([s * w / 2, y, z, .8, 1.1, 1]); p.push(['box', '#d9d2c4', [s * (w / 2 - .02), y, z], [.08, 1.28, .98]], ['box', '#a59c8c', [s * (w / 2 + .05), y - .68, z], [.22, .09, 1.1]]); }
    }
    if (f > 0 && o.balcony !== 0 && (f + (o.k | 0)) % 2 == 1) { const bw = w * (o.bw || .92); p.push(['box', TIMBER2, [0, y - 1.15, d / 2 + .55], [bw, .12, 1.1]], ['box', TIMBER, [0, y - .3, d / 2 + 1.05], [bw, .1, .08]], ...Array.from({ length: cols * 3 }, (_, i) => ['box', TIMBER, [(i + .5) / (cols * 3) * bw - bw / 2, y - .72, d / 2 + 1.05], [.07, .75, .05]]), ...[-1, 1].map(k => ['box', TIMBER, [k * bw * .46, y - 1.45, d / 2 + .5], [.14, .14, 1], [-.5, 0, 0]])); }
  }
  if (!side && rh > 2.2) { win.push([0, h + rh * .3, d / 2, .8, 1, 0]); p.push(['box', '#d9d2c4', [0, h + rh * .3, d / 2 - .02], [.96, 1.16, .08]]); }
  if (side && o.dorm !== 0) for (let i = 0, n = Math.max(1, Math.round(w / 4.6)); i < n; i++) { const x = (i + .5) / n * w * .84 - w * .42, z = d * .27, y = h + rh * .32; p.push(['box', up, [x, y, z], [1.7, 1.7, 2.4]], ['gable', up, [x, y + .85, z], [1.7, 1.1, 2.4]], ['roof', SLATE, [x, y + .8, z], [2.2, 1.6, 2.9]], ['roof', SNOW, [x, y + .95, z], [2.05, 1.6, 2.8]]); win.push([x, y, z + 1.2, .8, 1.1, 0]); }
  if (o.shop) { const c = o.awn || '#6e2f2b'; p.push(['box', c, [0, 2.75, d / 2 + .65], [w * .94, .08, 1.35], [.28, 0, 0]], ['box', '#241f1a', [0, 3.25, d / 2 + .06], [w * .7, .5, .1]], AC.letra(o.txt || ['SPORT', 'BAKERY', 'BAR', 'MARKET', 'CAFÉ'][Math.round(w * 3 + (o.k | 0) + (o.awn || '').charCodeAt(2)) % 5], 0, 3.25, d / 2 + .125, .42)); for (let i = 0; i < 5; i++) p.push(['box', '#d8d0c0', [((i + .5) / 5 - .5) * w * .94, 2.795, d / 2 + .65], [w * .094, .02, 1.36], [.28, 0, 0]]); }
  const cx = side ? w * .3 : w * .22, cz = side ? -d * .12 : -d * .18; p.push(['box', STONE2, [cx, h + rh * .75, cz], [.9, rh * .95, .9]], ['box', SLATE, [cx, h + rh * 1.225 + .05, cz], [1.12, .1, 1.12]], ...[-.32, .32].flatMap(u => [-.32, .32].map(v => ['box', STONE2, [cx + u, h + rh * 1.225 + .22, cz + v], [.16, .26, .16]])), ['box', SLATE, [cx, h + rh * 1.225 + .39, cz], [1.2, .09, 1.2]], ['box', SNOW, [cx, h + rh * 1.225 + .48, cz], [1.05, .12, 1.05]]);
  const out = [p, win]; out.smoke = [cx, h + rh * 1.35, cz]; return out;
}
// remates: esquinas, imposta, aleros con canecillos, testeros, canalones y bajantes
function remates(w, d, h, bh, span, len, side, rh, up, o) {
  const p = [], mad = up == TIMBER || up == TIMBER2, R = side ? Math.PI / 2 : 0, en = (u, y, v) => side ? [v, y, -u] : [u, y, v], H = rh + .32, A = (span + 1.7) / 2, L = Math.hypot(H, A), an = Math.atan2(H, A), y0 = h - .1, zinc = '#5f6468', ch = h - bh;
  if (up != STONE && ch > .3) for (const s of [-1, 1]) for (const t of [-1, 1]) p.push(['box', mad ? '#443324!2' : '#8f8577!1', [s * (w / 2 - .16), bh + ch / 2, t * (d / 2 - .16)], [.42, ch, .42]]); // esquinas
  if (up != STONE) p.push(['box', mad ? '#443324!2' : '#a2998a', [0, bh, 0], [w + .14, .16, d + .14]]);
  const n = Math.max(3, Math.round(len / 1.5)); for (const s of [-1, 1]) { // canecillos y canalón en cada alero
    for (let i = 0; i <= n; i++) p.push(['box', '#443324!2', en(s * (A - .62), y0 + H * .62 / A - .3, (i / n - .5) * (len + .9)), [1.05, .15, .12], [0, R, -s * an]]);
    p.push(['cyl', zinc, en(s * (A + .05), y0 - .1, 0), [.2, len + 1.4, .2], side ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]], ['box', zinc, en(s * (span / 2 + .09), h / 2 - .1, len / 2 - .5), [.1, h, .1]], ['box', zinc, en(s * (span / 2 + .45), h - .2, len / 2 - .5), [.86, .09, .09], [0, R, s * .22]]);
    for (const t of [-1, 1]) p.push(['box', '#443324!2', en(s * A / 2, y0 + H / 2 - .17, t * (len / 2 + .73)), [L - .05, .3, .08], [0, R, -s * an]]); // testeros
    if (o.pitch != .22) p.push(['box', '#4d5256', en(s * A * .8, y0 + H * .2 + .33, 0), [.03, .07, len + .5], [0, R, 0]]); } // paranieves
  return p;
}
const puerta = (x, z, tejadillo) => [['box', '#d9d2c4', [x, 1.14, z - .02], [1.4, 2.36, .1]], ['box', '#10171d!6', [x, 1.62, z + .075], [.68, .8, .02]], ['box', '#b9a05a', [x + .42, 1.05, z + .1], [.05, .22, .05]], ['box', '#2b2e31', [x + .9, 2.05, z + .12], [.14, .3, .16]], ['box', '#ffe3ae', [x + .9, 2.03, z + .13], [.1, .2, .17]], ...(tejadillo ? [['box', '#443324!2', [x, 2.55, z + .5], [1.9, .1, 1.1], [.2, 0, 0]], ['box', SNOW, [x, 2.65, z + .5], [1.8, .1, 1.05], [.2, 0, 0]]] : [])];
const add = (a, parts, win = []) => { const o = [a[0].concat(parts), a[1].concat(win)]; o.smoke = a.smoke; return o; };
// terraza: tarima, mesas con bancos corridos y sombrillas
const terrace = (w, z, y = .25) => [['box', '#75604a!2', [0, y, z], [w, .18, 3]], ['box', '#443324!2', [0, y - .08, z + 1.5], [w, .3, .08]], ...[-1, 0, 1].flatMap(i => { const x = i * w * .3; return [['cone', i ? '#a89a82' : '#6d2b28', [x, y + 2.42, z], [2.5, .5, 2.5]], ['cyl', i ? '#94866f' : '#5c2320', [x, y + 2.14, z], [2.48, .1, 2.48]], ['cyl', STEEL, [x, y + 1.2, z], [.06, 2.4, .06]],
  ['box', '#8a6f50!2', [x, y + .8, z], [1.9, .07, .75]], ...[-.62, .62].flatMap(k => [['box', '#7d6448!2', [x, y + .48, z + k], [1.9, .06, .28]], ['box', '#443324!2', [x + k, y + .44, z], [.08, .72, .5]], ['box', '#443324!2', [x + k, y + .4, z], [.07, .07, 1.4]]])]; })];
const sign = (x, y, z, c, w = 2, txt) => [['box', '#2b211a!2', [x, y, z - .01], [w + .14, .69, .09]], ['box', c, [x, y, z + .01], [w, .55, .1]], ...(txt ? [AC.letra(txt, x, y, z + .068, Math.min(.5, w / 4.1))] : [['box', '#e9e7e1', [x, y, z + .06], [w * .8, .12, .02]]])];
const B = {
  taquilla: () => add(house(6, 4.6, 3, { up: PLASTER, balcony: 0 }), [['box', SLATE, [0, 2.75, 3], [6.4, .14, 1.9]], ['box', SNOW, [0, 2.9, 3], [6.3, .18, 1.8]], ['box', STEEL, [-2.9, 1.35, 3.8], [.12, 2.7, .12]], ['box', STEEL, [2.9, 1.35, 3.8], [.12, 2.7, .12]], ...sign(0, 2.35, 3.95, '#7a2126', 3, 'SKI PASS')]),
  cafe: () => add(house(7, 5.4, 3.2, { cart: 1 }), [...terrace(7.6, 4.6), ...sign(0, 2.8, 2.85, '#3b3027', 2, 'CAFÉ')]),
  aseos: () => add(house(3.6, 2.8, 2.5, { up: STONE, balcony: 0 }), sign(-1, 2.05, 1.5, '#23415c', .9, 'WC')),
  alquiler: () => add(house(7.4, 5, 3.4, { up: PLASTER, balcony: 0 }), [...sign(0, 3, 2.62, '#24394c', 3.4, 'SKI RENTAL'), ['box', TIMBER, [-2.6, .9, 3.2], [1.9, .1, .3]], ...[0, 1, 2, 3, 4, 5].map(i => ['box', ['#99332f', '#2f4a63', '#c8c4ba', '#33363b', '#b08a3a', '#4f6b58'][i], [-3.3 + i * .3, 1, 3.15], [.11, 1.8, .05], [-.15, 0, 0]])]),
  escuela: () => add(house(8.4, 5.4, 5.4, { up: TIMBER2, cart: 1 }), sign(0, 2.75, 2.85, '#7a2126', 3, 'SKI SCHOOL')),
  socorro: () => add(house(5.4, 4.2, 3, { up: '#d5d1c7', balcony: 0 }), [['box', '#a3232b', [1.6, 2.5, 2.2], [.95, .3, .06]], ['box', '#a3232b', [1.6, 2.5, 2.2], [.3, .95, .06]]]),
  garaje: () => { // nave baja con tres portones y una máquina delante
    const p = [['box', STONE, [0, .6, 0], [11.6, 1.2, 7]], ['box', TIMBER2, [0, 2.7, 0], [11.5, 3.2, 6.9]], ['roof', SLATE, [0, 4.2, 0], [8.4, 2.6, 12.8], [0, Math.PI / 2, 0]], ['roof', SNOW, [0, 4.42, 0], [8.1, 2.5, 12.5], [0, Math.PI / 2, 0]], ['gable', TIMBER2, [0, 4.25, 0], [6.9, 2.2, 11.4], [0, Math.PI / 2, 0]]];
    for (const i of [-1, 0, 1]) { p.push(['box', '#2a2f35', [i * 3.7, 1.75, 3.5], [3.1, 3.3, .12]]); for (let k = 0; k < 4; k++) p.push(['box', i ? '#848b90' : '#1b1f24', [i * 3.7, .5 + k * .8, 3.58], [2.85, .76, .06]]); }
    p.push(...[-1.85, 1.85].flatMap(x => foco(x, 3.75, 3.6)));
    return [p, [[-5.75, 2.9, 0, 1.6, .8, 1], [5.75, 2.9, 0, 1.6, .8, 1]]]; },
  taller: () => add(house(8.4, 5.4, 3.4, { up: '#a8a79f', balcony: 0, side: 1, dorm: 0 }), [['box', '#2a2f35', [1.9, 1.55, 2.74], [3.2, 2.9, .14]], ['box', '#848b90!11', [1.9, 1.5, 2.83], [2.9, 2.6, .06]], ...sign(-1.9, 3, 2.8, '#7d5a20', 2.6, 'SKI SERVICE'), ['cyl', STEEL, [-3, .45, 3.7], [1.3, .3, 1.3]], ['cyl', DARK, [-3, .7, 3.7], [.5, .3, .5]], ['box', TIMBER, [-1.2, .4, 3.8], [1.2, .8, .9]]]),
  canon: () => [AC.canon(), []],
  restaurante: () => add(house(10, 6.6, 5.4), [...terrace(10.6, 5.2), ...sign(-2.6, 2.75, 3.4, '#3b3027', 3, 'RESTAURANT')]),
  terraza: () => add(house(5, 3.4, 2.7, { balcony: 0 }), [...terrace(8.8, 3.6), ...terrace(8.8, 6.4)]),
  hotel: () => { const a = house(15, 7.4, 10.8, { up: PLASTER, pitch: .3 }), b = house(6.4, 9.4, 8.2, { pitch: .45 }); return [a[0].concat(b[0].map(p => [p[0], p[1], [p[2][0] - 2, p[2][1], p[2][2] + .6], ...p.slice(3)])), a[1].concat(b[1].map(w => [w[0] - 2, w[1], w[2] + .6, ...w.slice(3)]))]; },
  spa: () => add(house(9.4, 5, 3, { up: '#b7aa97', pitch: .22, balcony: 0 }), [['box', STONE2, [0, .35, 4.6], [9.4, .7, 4.2]], ['box', '#1f5560!6', [0, .72, 4.6], [8.4, .06, 3.3]], ...sign(-2.8, 2.6, 2.6, '#3b3a37', 1.8, 'SPA')]),
  parking: () => { const p = [['box', '#4b4d50', [0, -.62, 0], [19.6, 1.4, 11.6]]]; for (let i = 0; i <= 10; i++) for (const s of [1, -1]) p.push(['box', '#c9cbca', [(i - 5) * 1.853, .09, s * 3.7], [.09, .02, 3.6]]); p.push(['box', STEEL, [9.9, 1.4, 5.4], [.1, 2.8, .1]], ['box', '#23415c', [9.9, 2.6, 5.4], [.9, .9, .06]]); return [p, []]; },
  acceso: () => { // aparcamiento de montaña con su caseta de forfaits, panel de pistas y banderas
    const h = house(8.4, 4.6, 3.4, { up: TIMBER2, balcony: 0, k: 1 }), dz = 13.6, giro = q => [-q[0], q[1], dz - q[2]], p = [['box', '#4b4d50', [0, -.9, 0], [27, 2, 11.6]], ['box', '#55575a', [0, -.9, 9.4], [22, 1.9, 8]]];
    for (let i = 0; i <= 14; i++) for (const s of [1, -1]) p.push(['box', '#c9cbca', [(i - 7) * 1.853, .11, s * 3.7], [.09, .02, 3.6]]);
    for (const q of h[0]) p.push([q[0], q[1], giro(q[2]), q[3], [-(q[4] || [0, 0, 0])[0], (q[4] || [0, 0, 0])[1], -(q[4] || [0, 0, 0])[2]], ...q.slice(5)]);
    p.push(['box', '#7a2126', [0, 3.1, 11.1], [4.4, .8, .1]], [AC.letra('SKI PASS', 0, 0, 0, .66)[0].rotateY(Math.PI), '#ece6d6!10', [0, 3.1, 11.04]], ['box', TIMBER, [-7, 1.5, 8.6], [.2, 3, .2]], ['box', TIMBER, [-11, 1.5, 8.6], [.2, 3, .2]], ['box', '#d9dcda', [-9, 2, 8.6], [4.2, 2.2, .12]], ['box', '#23415c', [-9, 2.9, 8.53], [4.2, .4, .06]], ['box', SNOW, [-9, 3.2, 8.6], [4.6, .16, .4]]);
    for (let i = 0; i < 3; i++) p.push(['cyl', '#c9ccce', [7 + i * 2, 3.4, 8.8], [.1, 7, .1]], ['box', ['#8c1f27', '#d8d3c6', '#23415c'][i], [7.7 + i * 2, 5.9, 8.8], [1.4, 1.8, .04]]);
    p.push(['box', STEEL, [13.2, 1.4, 5.6], [.1, 2.8, .1]], ['box', '#23415c', [13.2, 2.6, 5.6], [.9, .9, .06]]);
    for (const w of h[1]) p.push(['box', '#1a222a', [-w[0], w[1], dz - w[2]], w[5] ? [.12, w[4], w[3]] : [w[3], w[4], .12]]); return [p, []]; }
};
// cómo crece cada edificio: [nivel 2, nivel 3]; el nivel 1 es el de B
const foco = (x, y, z) => [['box', '#2b2e31', [x, y, z + .2], [.3, .1, .5]], ['box', '#ffe9c0', [x, y - .06, z + .32], [.22, .04, .22]]];
const GLASS = '#10171d!6', mira = (w, y, z) => [...Array.from({ length: Math.round(w / 1.3) + 1 }, (_, i) => ['box', '#7a6248!2', [(i / Math.round(w / 1.3) - .5) * w, y + 1.3, z + 1.13], [.09, 2.5, .12]]), ['box', '#7a6248!2', [0, y + .55, z + 1.14], [w, .07, .1]], ['box', '#7a6248!2', [0, y + .06, z + 1.14], [w + .1, .16, .14]], ['box', TIMBER, [0, y, z], [w, .2, 2.4]], ['box', GLASS, [0, y + 1.3, z + 1.1], [w, 2.4, .1]], ['box', GLASS, [-w / 2, y + 1.3, z], [.1, 2.4, 2.3]], ['box', GLASS, [w / 2, y + 1.3, z], [.1, 2.4, 2.3]], ['box', DARK, [0, y + 2.6, z], [w + .5, .18, 2.9]], ['box', SNOW, [0, y + 2.78, z], [w + .4, .2, 2.8]], ...[-1, 1].map(k => ['box', TIMBER, [k * (w / 2 - .3), y / 2, z + .9], [.24, y, .24]])]; // mirador acristalado
const estufa = (x, z) => [['cyl', STEEL, [x, 1.3, z], [.12, 2.2, .12]], ['cyl', '#c2a53a', [x, 2.5, z], [.9, .16, .9]]], esquis = (x0, n, z) => Array.from({ length: n }, (_, i) => ['box', ['#99332f', '#2f4a63', '#c8c4ba', '#33363b', '#b08a3a', '#4f6b58'][i % 6], [x0 + i * .3, 1, z], [.11, 1.8, .05], [-.15, 0, 0]]);
const cruz = (x, y, z, k = 1) => [['box', '#a3232b', [x, y, z], [.95 * k, .3 * k, .06]], ['box', '#a3232b', [x, y, z], [.3 * k, .95 * k, .06]]], maquina = (x, z) => AC.pisapistas().map(([g, c, t, s, r]) => [typeof g == 'string' ? g : g.clone().scale(.68, .68, .68), c, [t[0] * .68 + x, t[1] * .68, t[2] * .68 + z], typeof g == 'string' ? s.map(v => v * .68) : s, r || [0, 0, 0]]);
const moto = (x, z) => AC.moto(x, z), nave = (w, d, h, n) => [['box', STONE, [0, .6, 0], [w, 1.2, d]], ['box', TIMBER2, [0, h / 2 + .6, 0], [w - .1, h - 1, d - .1]], ['box', DARK, [0, h + .2, 0], [w + .8, .3, d + .8]], ['box', SNOW, [0, h + .45, 0], [w + .6, .22, d + .6]], ...Array.from({ length: n }, (_, i) => { const x = (i + .5) / n * w - w / 2; return [['box', '#2a2f35', [x, 1.75, d / 2], [w / n - .7, 3.3, .12]], ['box', i % 2 ? '#7d858a!11' : '#3a4147!11', [x, 1.65, d / 2 + .08], [w / n - 1, 2.9, .06]], ...foco(x, 3.65, d / 2)]; }).flat(), ['cyl', '#5f6468', [0, h + .06, d / 2 + .46], [.18, w + .7, .18], [0, 0, Math.PI / 2]], ...[-1, 1].map(s => ['box', '#5f6468', [s * (w / 2 - .2), h / 2, d / 2 + .1], [.12, h, .12]]), ...[-.3, .28].map(k => ['box', '#8d949b', [k * w, h + .75, -d * .2], [.9, .7, .9]])];
const nivelB = {
  garaje: [() => [[...nave(12.6, 7.4, 4.4, 4)], [[-6.3, 3, 0, 1.6, .8, 1], [6.3, 3, 0, 1.6, .8, 1]]], () => { const a = house(5, 6.4, 8, { up: TIMBER2, balcony: 0 }); return [[...nave(13.4, 7.8, 5, 5), ...a[0].map(p => [p[0], p[1], [p[2][0] + 4, p[2][1], p[2][2] - .4], ...p.slice(3)])], a[1].map(w => [w[0] + 4, w[1], w[2] - .4, ...w.slice(3)])]; }],
  socorro: [() => add(house(6.6, 4.8, 3.4, { up: '#d5d1c7', balcony: 0 }), [...cruz(2, 2.7, 2.5), ...moto(-2.2, 4), ...moto(-1, 4)]), () => add(house(8.4, 5.4, 6, { up: '#d5d1c7', balcony: 0 }), [...cruz(2.6, 4.4, 2.8, 1.5), ['box', '#a3232b', [0, 2.75, 3.5], [4, .16, 1.7]], ...moto(-3.4, 4.2), ...moto(-2.2, 4.2), ...moto(3, 4.2), ['cyl', '#4b4d50', [0, .06, 7], [4.6, .12, 4.6]], ['box', '#e9e7e1', [-.6, .14, 7], [.25, .04, 1.8]], ['box', '#e9e7e1', [.6, .14, 7], [.25, .04, 1.8]], ['box', '#e9e7e1', [0, .14, 7], [1, .04, .25]]])],
  taller: [() => add(house(10, 6, 3.8, { up: '#a8a79f', balcony: 0, side: 1, dorm: 0 }), [...[.8, 3.6].flatMap(x => [['box', '#2a2f35', [x, 1.6, 3.04], [2.5, 3, .14]], ['box', '#848b90!11', [x, 1.55, 3.13], [2.2, 2.7, .06]]]), ...sign(-2.6, 3, 3.1, '#7d5a20', 2.8, 'SKI SERVICE'), ['cyl', STEEL, [-3.6, .45, 4.2], [1.5, .3, 1.5]], ['cyl', STEEL, [-1.9, .45, 4.2], [1.5, .3, 1.5]]]), () => [[...nave(12.6, 7.2, 5.6, 4), ...sign(0, 4.6, 3.75, '#7d5a20', 4, 'SKI SERVICE'), ['cyl', STEEL, [-5, .45, 5.4], [1.7, .3, 1.7]], ['cyl', STEEL, [-3, .45, 5.4], [1.7, .3, 1.7]], ['box', '#23415c', [4, 1.2, 5.8], [1.7, 1.3, 3.6]], ['box', DARK, [4, .4, 5.8], [1.9, .5, 3.2]]], [[-6.3, 4, 0, 1.8, .9, 1], [6.3, 4, 0, 1.8, .9, 1]]]],
  cafe: [() => add(house(8.6, 6, 5.4, { cart: 1 }), [...terrace(9.2, 4.9), ...estufa(-4, 5.9), ...estufa(4, 5.9), ...sign(0, 2.95, 3.15, '#3b3027', 2.6, 'CAFÉ')]), () => add(house(9.6, 6.2, 5.6, { up: TIMBER2, balcony: 0 }), [...mira(7.4, 3, 4.4), ...terrace(9.8, 5), ...terrace(9.8, 8), ...estufa(-4.6, 6.5), ...estufa(4.6, 6.5)])],
  aseos: [() => add(house(5, 3.2, 2.8, { up: TIMBER2, balcony: 0 }), [['box', TIMBER, [0, 2.45, 2.2], [3, .12, 1.3]], ['box', SNOW, [0, 2.6, 2.2], [2.9, .14, 1.2]]]), () => add(house(6.4, 3.8, 3, { up: PLASTER, balcony: 0 }), [['box', TIMBER, [0, 2.5, 2.6], [6.4, .14, 1.5]], ['box', SNOW, [0, 2.65, 2.6], [6.3, .16, 1.4]], ['box', TIMBER, [-3, 1.25, 3.2], [.14, 2.5, .14]], ['box', TIMBER, [3, 1.25, 3.2], [.14, 2.5, .14]]])],
  alquiler: [() => add(house(8.6, 5.6, 3.6, { up: PLASTER, balcony: 0, shop: 1, txt: 'SKI RENTAL', awn: '#23415c' }), [...esquis(-4, 6, 3.9), ...esquis(2.4, 6, 3.9)]), () => add(house(9.8, 6, 6, { up: PLASTER, shop: 1, txt: 'SKI RENTAL', awn: '#23415c' }), [...esquis(-4.6, 8, 4.1), ...esquis(2.4, 8, 4.1), ['box', '#23415c', [5.4, 2.4, 3.4], [.1, 3.2, 1.1]]])],
  escuela: [() => add(house(9.4, 5.8, 5.4, { up: TIMBER2, cart: 1 }), [...sign(0, 2.75, 3.05, '#7a2126', 3.2, 'SKI SCHOOL'), ...esquis(-4.4, 6, 3.3), ...terrace(9.4, 5)]), () => add(house(10, 6.2, 8.1, { up: TIMBER2, cart: 1 }), [...sign(0, 2.75, 3.25, '#7a2126', 3.4, 'SKI SCHOOL'), ...esquis(-4.6, 6, 3.5), ...[-3.4, 0, 3.4].flatMap(x => [['cyl', '#b08a3a', [x - .9, .9, 6], [.12, 1.8, .12]], ['cyl', '#b08a3a', [x + .9, .9, 6], [.12, 1.8, .12]], ['box', '#8c1f27', [x, 1.75, 6], [1.9, .3, .1]]])])],
  restaurante: [() => add(house(11, 7, 5.4, { up: PLASTER, gab: TIMBER2, balcony: 0 }), [...mira(8, .35, 4.7), ...terrace(11.4, 7.6), ...estufa(-5, 8.6), ...estufa(5, 8.6)]), () => add(house(11.6, 7.4, 8.1, { balcony: 0 }), [...mira(9.6, 3.1, 5), ...terrace(12, 5.6), ...terrace(12, 8.6), ...estufa(-5.6, 7.1), ...estufa(5.6, 7.1)])],
  terraza: [() => add(house(6.4, 3.8, 2.9, { balcony: 0 }), [...terrace(10, 3.8), ...terrace(10, 6.8), ...estufa(-4.6, 5.3), ...estufa(4.6, 5.3)]), () => add(house(7.4, 4.2, 3.2, { balcony: 0 }), [...terrace(11, 4), ...terrace(11, 7), ...estufa(-5, 5.5), ...estufa(5, 5.5), ['box', DARK, [0, .5, 10], [5, .8, 2.6]], ['box', DARK, [0, 4.1, 10], [5.4, .16, 3]], ['box', SNOW, [0, 4.26, 10], [5.3, .16, 2.9]], ...[[-2.5, 9], [2.5, 9], [-2.5, 11], [2.5, 11]].map(([x, z]) => ['box', STEEL, [x, 2.4, z], [.14, 3.6, .14]]), ['box', '#1d2024', [-1.9, 1.7, 9.6], [.8, 1.6, .7]], ['box', '#1d2024', [1.9, 1.7, 9.6], [.8, 1.6, .7]]])],
  hotel: [() => { const a = house(15.4, 7.6, 13.5, { up: PLASTER, pitch: .3 }), b = house(6.6, 9.6, 10.8, { pitch: .45 }); return add(a, [...b[0].map(p => [p[0], p[1], [p[2][0] - 2, p[2][1], p[2][2] + .6], ...p.slice(3)]), ['box', '#23415c', [4.6, 2.9, 4.6], [5.4, .12, 1.8], [.22, 0, 0]], ['box', '#2b211a', [4.6, 3.6, 3.86], [3, .74, .08]], AC.letra('HOTEL', 4.6, 3.6, 3.91, .66), ...terrace(6, 5.6).map(q => [q[0], q[1], [q[2][0] + 4.8, q[2][1], q[2][2]], ...q.slice(3)])], b[1].map(w => [w[0] - 2, w[1], w[2] + .6, ...w.slice(3)])); }, () => { const a = house(16, 8, 16.2, { up: PLASTER, pitch: .3 }), mv = (h, x, z) => [h[0].map(p => [p[0], p[1], [p[2][0] + x, p[2][1], p[2][2] + z], ...p.slice(3)]), h[1].map(w => [w[0] + x, w[1], w[2] + z, ...w.slice(3)])], b = mv(house(6.2, 10.4, 13.5, { pitch: .45 }), -4.6, .9), c = mv(house(6.2, 10.4, 13.5, { pitch: .45 }), 4.6, .9); return add(a, [...b[0], ...c[0], ['box', DARK, [0, 3.4, 5.6], [4.4, .22, 3.4]], ['box', SNOW, [0, 3.6, 5.6], [4.3, .2, 3.3]], ...[-1.9, 1.9].map(x => ['cyl', STONE, [x, 1.7, 6.9], [.4, 3.4, .4]]), ['box', '#2b211a', [0, 3.75, 7.3], [3, .74, .08]], AC.letra('HOTEL', 0, 3.75, 7.35, .66)], [...b[1], ...c[1]]); }],
  spa: [() => add(house(10.4, 5.4, 3.2, { up: '#b7aa97', pitch: .22, balcony: 0 }), [['box', STONE2, [0, .35, 5.4], [11, .7, 5.4]], ['box', '#1f5560!6', [0, .72, 5.4], [10, .06, 4.4]], ...sign(-3, 2.7, 2.8, '#3b3a37', 1.8, 'SPA'), ...[-4.4, 4.4].map(x => ['box', TIMBER, [x, 1, 8.6], [1.8, .3, 1]])]), () => add(house(11.4, 5.8, 5.9, { up: '#b7aa97', pitch: .22 }), [...mira(8, 3, 4.2), ['box', STONE2, [0, .35, 7.6], [11.6, .7, 5]], ['box', '#1f5560!6', [-2, .72, 7.6], [6.8, .06, 4]], ['cyl', '#1f5560!6', [3.9, .72, 7.6], [3, .08, 3]]])],
  parking: [2, 3].map(n => () => { const p = B.parking(); for (let k = 1; k < n; k++) p[0] = p[0].concat([['box', CONC, [0, 2.9 * k, 0], [19, .4, 11]], ['box', STEEL, [0, 2.9 * k + .9, 5.4], [19, .12, .08]], ['box', STEEL, [0, 2.9 * k + .9, -5.4], [19, .12, .08]]], [-9, 0, 9].flatMap(x => [-5, 5].map(z => ['box', CONC, [x, 2.9 * k - 1.5, z], [.5, 3, .5]]))); p[0] = p[0].concat([['box', SNOW, [0, 2.9 * (n - 1) + .25, 0], [18.6, .14, 10.6]]]); return p; })
};
V.nivelB = nivelB; const defB = (t, n = 1) => n > 1 && nivelB[t] ? nivelB[t][n - 2]() : B[t]();
function winGeo(win, k = KB) {
  const v = [], lit = [], tam = []; for (const [x, y, z, a, b, side] of win) { const s = Math.sign(side ? x : z) || 1, e = .05 * s, c = (side ? [[-a, -b], [a, -b], [a, b], [-a, b]].map(q => [x + e, y + q[1] / 2, z - q[0] * s / 2]) : [[-a, -b], [a, -b], [a, b], [-a, b]].map(q => [x + q[0] * s / 2, y + q[1] / 2, z + e])); const r0 = rnd(x * 7.1 + y * 3.3 + z * 1.7), L = (r0 < .4 ? .02 : .45 + rnd(x + y * 5 + z) * .6) + r0 * .02; for (const i of [0, 1, 2, 0, 2, 3]) { lit.push(L, i == 1 || i == 2 ? 1 : 0, i > 1 ? 1 : 0); tam.push(Math.round(b * 100) + Math.min(.95, a / 10)); } for (const i of [0, 1, 2, 0, 2, 3]) v.push(...c[i].map(n => n * k)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(lit, 3)); g.setAttribute('mt', new T.Float32BufferAttribute(tam, 1)); g.computeVertexNormals(); return g;
}
function building(t, ghost, def, k = KB) { const [parts, win] = def || B[t](), g = new T.Group(); g.add(mesh(parts, k)); if (win.length) g.add(new T.Mesh(winGeo(win, k), glow)); return g; }

/* ---------- Suelo ---------- */
// ruido repetible: r y g son dos octavas, b y a su pendiente
function makeNoise() {
  const n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), per = (x, y, f) => { const X = x / n * f, Yy = y / n * f, i = Math.floor(X), j = Math.floor(Yy), u = smooth(X - i), v = smooth(Yy - j), g = (a, b) => rnd((a % f + f) % f * 57.3 + (b % f + f) % f * 131.9 + f); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = per(x, y, 6) * .42 + per(x, y, 13) * .26 + per(x, y, 29) * .17 + per(x, y, 61) * .1 + per(x, y, 120) * .05;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4, a = h[y * n + x], q = clamp((a - .5) * 1.9 + .5, 0, 1); d[k] = q * 255; d[k + 1] = per(x, y, 40) * 160 + per(x, y, 90) * 95; d[k + 2] = clamp(.5 + (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * 7, 0, 1) * 255; d[k + 3] = clamp(.5 + (h[(y + 1) % n * n + x] - h[(y + n - 1) % n * n + x]) * 7, 0, 1) * 255; }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// tono de la roca y la pedrera de cada montaña; el resto del suelo sale de img/<id>-suelo.png (R verdor, G bosque, B agua-nada-hielo)
const ROCA = {aspen:[1.202,1.032,0.766],baqueira:[1.154,1.048,0.797],catedral:[1.166,1.023,0.811],cerler:[1.158,1.042,0.8],chamonix:[1.106,1.035,0.859],cortina:[1.122,1.02,0.858],garmisch:[1.05,1.031,0.918],grandvalira:[1.135,1.054,0.81],jackson:[1.115,1.023,0.861],kitzbuhel:[1.13,1.05,0.82],masella:[1.139,1.043,0.817],nevado:[1.204,1.005,0.791],niseko:[1.129,1.063,0.808],sierranevada:[1.169,1.032,0.799],stanton:[1.121,1.032,0.847],vail:[1.194,1.042,0.764],valdisere:[1.131,1.034,0.836],valgardena:[1.115,1.018,0.868],valthorens:[1.12,1.039,0.841],verbier:[1.132,1.034,0.834],whistler:[1.111,1.04,0.849],zermatt:[1.12,1.037,0.843]};
const TERRAIN = `
vec3 wn=normalize(vWN);float hgt=vW.y-12.;vec2 p=vW.xz;float dcam=length(vViewPosition);
vec4 n1=texture2D(tNoise,p*.013),n2=texture2D(tNoise,p*.083),n3=texture2D(tNoise,p*.47),n4=texture2D(tNoise,p*2.3);
float near1=1.-smoothstep(60.,220.,dcam),near2=1.-smoothstep(6.,34.,dcam);vec2 suv=(p-uO)/uS;
vec3 sat=pow(texture2D(tSat,suv).rgb,vec3(2.2)),su=texture2D(tVer,suv).rgb;float lum=dot(sat,vec3(.33));
float steep=1.-wn.y+(n2.r-.5)*.12+(n3.r-.5)*.07*near1;
vec4 sn=texture2D(tSnow,vec2((clamp((vW.y-uLH.x)/(uLH.y-uLH.x),0.,1.)*19.+.5)/20.,.5));float dep=sn.r*120.;
#ifdef NEAR
vec4 localSnow=texture2D(tLocal,suv);dep=max(dep,localSnow.r*60.);
#endif
float snow0=smoothstep(0.,12.,dep);
#ifdef NEAR
float wood=texture2D(tTree,suv).r;
#else
float wood=max(su.g*(1.-snow0),smoothstep(-.004,.012,sat.g-sat.r)*(1.-smoothstep(.1,.3,lum))*snow0);
#endif
float pe=texture2D(tNoise,vec2(p.x+p.y*.6,vW.y*1.6+p.y*.4)*.16).r;float rock=smoothstep(.31,.54,steep)*smoothstep(.34,.56,pe+steep*.18),seen=smoothstep(.12,.42,lum+(n2.r-.5)*.16);
// la nieve se queda antes donde la foto de invierno la enseña y en lo llano
float cover=smoothstep(3.,20.,dep+(seen-.6)*16.*(1.-smoothstep(25.,60.,dep)*.8)+(n2.r-.5)*20.+(n3.r-.5)*12.-steep*10.);
cover=max(cover,smoothstep(.04,.4,sn.g+(n3.r-.5)*.12)*(1.-rock*.5))*smoothstep(0.,7.,dep);
float snow=cover*(1.-rock*mix(.4,.2,smoothstep(40.,110.,dep)));
vec3 stone=mix(vec3(.105,.098,.092),vec3(.3,.285,.265),n3.r*.6+n2.g*.4)*(.7+n1.r*.6)*mix(vec3(1.),uRoca,.55);
// suelo sin nieve: del verdor sale pedrera, pasto seco o prado, con manchas, matas y sendas de ganado propias
vec3 soil=stone*.6;if(snow<.995){float vj=su.r+(n1.r-.5)*.34+(n2.r-.5)*.34+(n3.r-.5)*.22*near1-steep*.22,mata=n3.r*.55+n4.r*.45;
vec3 seco=mix(vec3(.105,.092,.04),vec3(.215,.18,.088),n2.g*.5+mata*.5),prado=mix(vec3(.032,.062,.016),vec3(.088,.128,.04),n2.g*.45+mata*.55);prado=mix(prado,vec3(.125,.135,.05),smoothstep(.5,.8,n1.g*.5+n2.r*.5)*.5);
vec3 grava=mix(vec3(.115,.108,.1),vec3(.29,.275,.255),n3.g*.5+mata*.5)*uRoca*(.72+.5*smoothstep(.25,.75,n1.r*.6+n2.r*.4));
float verde=smoothstep(.1,.36,vj+(n4.r-.5)*.3*near1);soil=mix(grava,mix(seco,prado,smoothstep(.34,.72,vj)),verde);
if(near1>0.)soil*=1.-.2*near1*verde*smoothstep(.06,.16,steep)*smoothstep(.45,.95,sin(hgt*7.+n2.r*9.+n3.r*2.));
float canto=smoothstep(.5,.66,pe*.6+n2.g*.25+n3.r*.15+steep*.35)*(1.-verde*.8);soil=mix(soil,stone*.8,max(rock*.85,canto*.75));
soil=mix(soil,stone*.95,smoothstep(.82,.88,n4.g*.55+n3.g*.45+(1.-vj)*.12)*near2*.6);soil=mix(soil,vec3(.5,.56,.6)*(.8+.3*n2.r),smoothstep(.62,.86,su.b+(n2.r-.5)*.3+(n3.r-.5)*.2)*.7);}
vec3 white=vec3(.68,.735,.81)*(.9+.1*n2.r)*mix(1.,clamp(lum*1.35,.8,1.04),.4);white*=mix(vec3(1.),vec3(.84,.86,.87),smoothstep(.3,.9,sn.b));white=mix(white,vec3(.5,.62,.72),smoothstep(.4,.9,sn.a)*smoothstep(.5,.75,n2.g*.5+n3.r*.5)*.6);
vec3 floorc=mix(vec3(.028,.032,.014),soil*.6,.35)*(.6+.8*n3.r);vec3 under=mix(floorc,white*.72,smoothstep(.4,.7,n3.r*.5+n4.g*.5)*.8*snow);
vec3 alb=mix(soil,white,snow);
#ifdef NEAR
alb=mix(alb,mix(mix(vec3(.034,.05,.016)*(.7+.6*n2.r),sat*.9,snow),under,near1*.6),wood*mix(.8,.66,snow));
#else
alb=mix(alb,mix(vec3(.026,.04,.014)*(.45+n3.r*.6+n2.r*.5),mix(sat*.75,white,smoothstep(.45,.85,n2.r*.5+n3.r*.5)*.45),snow),wood);
#endif
float agua=(1.-smoothstep(.12,.34,su.b))*(1.-snow);alb=mix(alb,vec3(.018,.042,.055),agua);
float rough=mix(mix(.95,.22,agua),.72,snow);vec2 g=(1.-agua)*((n2.ba-.5)*.16+(n3.ba-.5)*.3*near1+(n4.ba-.5)*.3*near2)*mix(1.4,.55,snow);
#ifdef NEAR
vec4 m=texture2D(tMask,suv);vec4 dd=texture2D(tDir,suv);
float edge=(n3.r-.5)*.25*near1;float gr=smoothstep(.35,.62,m.r+edge);
if(gr>.001){vec2 d=normalize(dd.rg*2.-1.+1e-4),q=vec2(-d.y,d.x);float c=dot(p,q);
 float al=dot(p,d),mia=uRide*step(0.,vPe.y);if(mia>.5){c=vPe.x*4.*1.2;al=vPe.y*500.;}float wornv=clamp(dd.b,0.,1.);float fw=fwidth(c)*105.;float cor=sin(c*105.)*(1.-smoothstep(.6,2.4,fw))*(1.-wornv)*(.75+.5*n4.r)*mix(1.,mix(.3,1.,mia),uRide);
 float t1=texture2D(tNoise,vec2(c*1.7+sin(al*.9)*.22+sin(al*.37)*.3,al*.035)).r,t2=texture2D(tNoise,vec2(c*1.3-sin(al*.7+2.)*.3,al*.03+.4)).r;float cut=max(smoothstep(.66,.72,t1)*(1.-smoothstep(.76,.84,t1)),smoothstep(.66,.72,t2)*(1.-smoothstep(.76,.84,t2)))*near2;cor*=1.-cut*.8;
 float band=smoothstep(.42,.5,abs(fract(c*.72)-.5))*.5;
 vec3 pw=vec3(.74,.785,.845)*(1.-.075*cor-.05*band*(1.-wornv));
 pw*=1.-cut*vec3(.13,.09,.05);
 pw=mix(pw,mix(vec3(.62,.72,.82),vec3(.76,.79,.83),smoothstep(.35,.65,n3.r)),wornv*.75);
 // La máscara azul guarda nieve (no tierra) premultiplicada por la cobertura roja.
 // En un cruce conserva el tramo con más nieve; el borde se funde con la nieve fabricada de alrededor.
 float pisteSnow=clamp(m.b/max(m.r,.001),0.,1.);
 pisteSnow=max(pisteSnow,.8*smoothstep(0.,28.,localSnow.r*60.));
 float dirt=1.-pisteSnow;
 float bare=smoothstep(.05,.95,dirt+(n3.r*.55+n2.g*.45-.5)*.65*step(.02,dirt)*step(dirt,.98));
 pw=mix(pw,soil*(.72+.28*n3.r),bare);
 alb=mix(alb,pw,gr);g=mix(g,q*cor*.42*(1.-bare)+(n3.ba-.5)*max(wornv*.9,bare*.5),gr);rough=mix(rough,mix(.58,.95,bare),gr);}
{float o=1.1/3840.*4.;vec2 gm=vec2(texture2D(tMask,suv+vec2(o,0.)).r-texture2D(tMask,suv-vec2(o,0.)).r,texture2D(tMask,suv+vec2(0.,o)).r-texture2D(tMask,suv-vec2(0.,o)).r);g+=gm*.55*snow*near1*(.6+.8*n3.r);}
{vec4 n5=texture2D(tNoise,p*7.3);float near3=1.-smoothstep(1.5,9.,dcam);g+=(n5.ba-.5)*.22*near3*snow*(1.-gr*.45);}
if(uRide>0.&&dcam<26.){float nr=1.-smoothstep(5.,26.,dcam),fr=1.-smoothstep(1.2,6.,dcam),fuera=1.-gr*.85;
 vec2 e1=vec2(.83,.56),e2=vec2(-.56,.83);float a1=dot(p,e1),a2=dot(p,e2);vec4 o1=texture2D(tNoise,vec2(a1*1.15,a2*.3)),o2=texture2D(tNoise,vec2(a1*3.7+.4,a2*1.1));
 float cresta=o1.r*.65+o2.r*.35;g+=(e1*((o1.b-.5)*.95+(o2.b-.5)*.55)+e2*((o1.a-.5)*.3+(o2.a-.5)*.2))*nr*snow*fuera;
 vec3 gn=texture2D(tNoise,p*19.).rgb;alb*=mix(1.,(.9+.16*cresta)*mix(1.,.9+.18*gn.r,fr),nr*snow);g+=(gn.gb-.5)*.16*fr*snow;}
float vs=smoothstep(2.,26.,dep);
float rd=smoothstep(.4,.6,m.g+edge*1.1+(n4.g-.5)*.12);if(rd>.001){vec3 as=mix(vec3(.05,.052,.056),vec3(.095,.096,.1),n4.r)*(.85+.3*n2.r);as=mix(as,vec3(.6,.64,.7),smoothstep(.5,.85,n3.r*.45+n2.r*.35+n4.g*.2+(1.-smoothstep(.5,.95,m.g))*.3)*.6*vs);alb=mix(alb,as,rd);rough=mix(rough,.8,rd);g*=1.-rd*.7;}
vec2 vu=(p-vec2(-50.,78.))/96.;if(vu.x>0.&&vu.x<1.&&vu.y>0.&&vu.y<1.){vec4 vt=texture2D(tVil,vu);if(vt.a>.02){float res=smoothstep(.56,.8,n3.r*.5+n2.r*.35+n4.g*.15+(1.-smoothstep(.5,1.,vt.a))*.35)*.62*vs;vec3 vc=pow(vt.rgb,vec3(2.2))*(.78+.3*n4.r+.2*n2.r);alb=mix(alb,mix(vc,vec3(.6,.64,.7),res),vt.a);rough=mix(rough,.74,vt.a);g*=1.-vt.a*.85;}}
#endif
#ifdef NEAR
if(uFlat>0.){float sl=length(wn.xz)/max(wn.y,.05);float okf=1.-smoothstep(uFlat*.82,uFlat*1.05,sl);alb=mix(alb*vec3(.72,.66,.68),mix(alb,vec3(.1,.55,.25),.62),okf);}
#endif
diffuseColor.rgb=alb*mix(1.,max(vAO,.68*(1.-snow)),.95-.7*snow)*mix(1.,.93+.14*n1.g,snow);
`;
V.nightSki = { value: 0 }; V.uRide = { value: 0 }; V.flat = { value: 0 }; // pendiente máxima de lo que se está colocando: tiñe de verde el terreno que sirve
function terrainMat(near, sat, ver, id) {
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tSat: { value: sat }, tVer: { value: ver }, uRoca: { value: new T.Vector3(...(ROCA[id] || [1.12, 1.04, .84])) }, tNoise: { value: noiseT }, uO: { value: near ? new T.Vector2(-HALF, Z0) : new T.Vector2(-FAR, FZ) }, uS: { value: near ? HALF * 2 : FAR * 2 } }, uSnow, near ? { tVil: { value: vilT }, tMask: { value: maskT }, tLocal: { value: localT }, uNightSki: V.nightSki, tDir: { value: dirT }, tTree: { value: treeT }, uFlat: V.flat, uRide: V.uRide } : {});
    s.vertexShader = (near ? '#define NEAR\nattribute vec2 pei;varying vec2 vPe;\n' : '') + 'attribute float ao;varying vec3 vW;varying vec3 vWN;varying float vAO;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;vAO=ao;\n#ifdef NEAR\nvPe=pei;\n#endif');
    s.fragmentShader = (near ? '#define NEAR\nuniform sampler2D tMask,tDir,tTree,tVil,tLocal;uniform float uFlat,uRide,uNightSki;varying vec2 vPe;\n' : '') + 'uniform sampler2D tSat,tVer,tNoise,tSnow;uniform vec3 uRoca;uniform vec2 uLH;uniform vec2 uO;uniform float uS;varying vec3 vW;varying vec3 vWN;varying float vAO;\n' + s.fragmentShader.replace('#include <map_fragment>', TERRAIN)
      .replace('#include <tonemapping_fragment>', near ? '{vec2 gc=floor(p*170.);float gh=fract(sin(dot(gc,vec2(12.99,78.23)))*43758.54);float gv=fract(gh*7.+dot(normalize(vViewPosition),vec3(31.,17.,23.)));gl_FragColor.rgb+=vec3(1.,1.02,1.06)*smoothstep(.9965,1.,gh)*smoothstep(.55,1.,gv)*snow*(1.-smoothstep(1.,7.,dcam))*dot(gl_FragColor.rgb,vec3(.4));}\n#include <tonemapping_fragment>' : '#include <tonemapping_fragment>').replace('#include <emissivemap_fragment>', near ? '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=alb*localSnow.g*uNightSki*.65;' : '#include <emissivemap_fragment>').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(wn-vec3(g.x,0.,g.y)),0.)).xyz);');
  };
  m.extensions = { derivatives: true }; m.customProgramCacheKey = () => near ? 'cerca' : 'lejos'; return m;
}
const px = v => (v + HALF) / (HALF * 2) * TS, pz = v => (v - Z0) / (HALF * 2) * TS;
V.calva = d => Math.round(clamp((28 - d) / 28, 0, 1) * 16) / 16; // cuánta tierra asoma en una pista con d cm, en seis pasos
// Misma máscara que las pistas originales; el ancho cambia sin añadir otra capa de terreno.
const pisteWidth = (p,i) => S.widthAt?.(p,i) ?? (p.wide ? 1.35 : 1);
V.paint = nieve => { // máscaras (con «nieve», solo lo que cambia al nevar o fundirse: ni bordes ni cañones): pistas, carretera y aparcamientos
  if (!mctx || !S.G) return; const u = TS / (HALF * 2), c = mctx, d = dctx; for (const x of [c, d]) { x.globalCompositeOperation = 'source-over'; x.fillStyle = x == c ? '#000' : 'rgb(128,255,0)'; x.fillRect(0, 0, TS, TS); x.lineCap = x.lineJoin = 'round'; }
  const path = (x, pts) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(px(p[0]), pz(p[1])) : x.moveTo(px(p[0]), pz(p[1]))); };
  c.globalCompositeOperation = 'lighter'; c.filter = 'none';
  const G0 = S.G; for (const p of enteras()) {
    const w0 = pisteWidth(p,0), worn = Math.round(clamp((66 - p.q) / 60, 0, 1) * 255), ns = p.sec.length, nn = p.pts.length, trozos = [], q = p.sec.map(V.calva);
    for (let k = 0; k < ns; k++) { const v = q[k], i0 = q[k - 1] ?? v, i1 = q[k + 1] ?? v, m = i0 == v && i1 == v ? 1 : 4; for (let j = 0; j < m; j++) { const f = (j + .5) / m - .5, e = m == 1 ? v : v + (f < 0 ? i0 - v : i1 - v) * Math.abs(f); trozos.push([Math.floor((k + j / m) / ns * (nn - 1)), Math.ceil((k + (j + 1) / m) / ns * (nn - 1)), Math.round(e * 255)]); } } // el paso de nieve a tierra es gradual
    const variable=(a,b,draw)=>{let j=a;while(j<b){const f=pisteWidth(p,j);let k=j+1;while(k<b&&Math.abs(pisteWidth(p,k)-f)<.025)k++;draw(p.pts.slice(j,k+1),pisteWidth(p,(j+k)/2));j=k;}};
    c.globalCompositeOperation = 'lighten'; for (const [w, v] of [[3.3, 70], [3, 130], [2.7, 200], [2.35, 255]]) for (const [a, b, bare] of trozos) { c.strokeStyle = `rgb(${v},0,${Math.round(v * (1 - bare / 255))})`; variable(a,b,(pts,f)=>{path(c,pts);c.lineWidth=w*f*u;c.stroke();}); }
    d.lineCap = 'round'; for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[Math.max(0, i - 1)], b = p.pts[Math.min(p.pts.length - 1, i + 2)], l = dist(a[0], a[1], b[0], b[1]) || 1; d.lineWidth=4*pisteWidth(p,i+.5)*u; d.strokeStyle = `rgb(${Math.round(128 + (b[0] - a[0]) / l * 127)},${Math.round(128 + (b[1] - a[1]) / l * 127)},${worn})`; path(d, [p.pts[i], p.pts[i + 1]]); d.stroke(); }
  }
  c.globalCompositeOperation = 'lighter'; const via = (pts, w) => S.VIA.abierta(pts).forEach(q => road(q, w)), road = (pts, w) => { for (const [k, v] of [[1.25, 90], [1, 165]]) { path(c, pts); c.strokeStyle = `rgb(0,${v},0)`; c.lineWidth = w * k * u; c.stroke(); } };
  via(S.ROAD, 1.9); c.globalCompositeOperation = 'lighten';
  for (const p of S.lots()) if (!p.ob) { const l = S.lane(p.x, p.z, p); p.road ? via(p.road, 1.4) : road(l.slice(-6), 1.4); c.save(); c.translate(px(p.x), pz(p.z)); c.rotate(-(p.a || 0)); c.fillStyle = 'rgb(0,255,0)'; const w = p == S.LOT ? 9.2 : p.road ? 10.2 : 7.8; c.fillRect(-w / 2 * u, -2.1 * u, w * u, 4.2 * u); c.restore(); }
  c.globalCompositeOperation = 'source-over'; maskT.needsUpdate = true; dirT.needsUpdate = true;
  // Máscara local adicional: rojo = profundidad fabricada fuera de la pista / remonte; verde = alcance de focos.
  // Se pinta con máximos y bordes suaves, sin sustituir el mapa de nieve natural por alturas.
  const sp = localCtx, sc = sp.canvas.width / TS, lu = u * sc, lp = (x,z) => [px(x)*sc,pz(z)*sc];
  sp.globalCompositeOperation = 'source-over'; sp.fillStyle='#000';sp.fillRect(0,0,sp.canvas.width,sp.canvas.height);
  sp.globalCompositeOperation = 'lighten';sp.lineCap=sp.lineJoin='round';
  const line = (pts,w,col) => {if(!pts.length)return;sp.beginPath();pts.forEach((q,i)=>i?sp.lineTo(...lp(...q)):sp.moveTo(...lp(...q)));sp.strokeStyle=col;sp.lineWidth=w*lu;sp.stroke();};
  const shade = (depth, f=1) => Math.round(clamp(depth/60*f,0,1)*255);
  const patch = (x,z,depth,rad) => {if(depth<=0)return;const [a,b]=lp(x,z),g=sp.createRadialGradient(a,b,0,a,b,rad*lu);g.addColorStop(0,'rgb('+shade(depth)+',0,0)');g.addColorStop(.4,'rgb('+shade(depth,.65)+',0,0)');g.addColorStop(1,'#000');sp.fillStyle=g;sp.fillRect(a-rad*lu,b-rad*lu,2*rad*lu,2*rad*lu);};
  for(const p of enteras()){
    const localLine=(a,b,w,col)=>{let j=a;while(j<b){let k=j+1;const f=pisteWidth(p,j);while(k<b&&Math.abs(pisteWidth(p,k)-f)<.025)k++;line(p.pts.slice(j,k+1),w*pisteWidth(p,(j+k)/2),col);j=k;}};
    if(p.spill) for(let k=0;k<p.spill.length;k++){const a=Math.floor(k/p.spill.length*(p.pts.length-1)),b=Math.ceil((k+1)/p.spill.length*(p.pts.length-1));if(!p.spill[k])continue; for(const [w,f] of [[10,.22],[7,.48],[4.5,.85]])localLine(a,b,w,'rgb('+shade(p.spill[k],f)+',0,0)');}
    if(S.nightEligible?.(p)) for(const [w,v] of [[14,35],[10,115],[6,220]])localLine(0,p.pts.length-1,w,'rgb(0,'+v+',0)');
  }
  for(const b of G0.blds)if(b.t=='canon'&&!b.ob)patch(...S.gunPatch(b),b.snowMade||0,8);
  for(const l of G0.lifts){const dep=S.towSnow(l);if(dep){const p=[[l.ax,l.az],[l.bx,l.bz]];line(p,3.8,'rgb('+shade(dep,.38)+',0,0)');line(p,2.1,'rgb('+shade(dep)+',0,0)');}}
  sp.globalCompositeOperation='source-over';localT.needsUpdate=true;
  if (nieve === true) return; edges(); guns(); nightLights(); bocas();
};
let bocaM; function bocas() { // bocas de los túneles de carretera
  const l = S.VIA.bocas.filter(b => !b.b || !b.b.ob); if (bocaM && bocaM.count != l.length) { scene.remove(bocaM); bocaM.geometry.dispose(); bocaM = null; } if (!l.length) return;
  if (!bocaM) { bocaM = new T.InstancedMesh(geo(CARRETERAS.boca({ STONE, CONC, SNOW }), KP), matte, l.length); bocaM.frustumCulled = false; bocaM.castShadow = bocaM.receiveShadow = true; scene.add(bocaM); }
  l.forEach((b, i) => bocaM.setMatrixAt(i, M4.compose(P3.set(b.x, b.y, b.z), Q.setFromAxisAngle(Y, b.a), S3.set(1, 1, 1)))); bocaM.instanceMatrix.needsUpdate = true;
}
// bordes de color de cada pista: discretos de cerca, claros desde lejos
let edgeM = [], sticks; const edgeMat = [...S.DIFF,{}].map((d, i) => new T.MeshBasicMaterial({ color: lin(['#1c8a4c', '#1f63c4', '#c3252f', '#101114','#c88930'][i]), transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), selMat = new T.MeshBasicMaterial({ color: lin('#ffd76a'), transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const stickMat = new T.MeshStandardMaterial({ roughness: .6 });
function strip(pts, o0, o1, lift = .06, scale = () => 1) { const v = [], ix = []; let L = 0; const q = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 2; k++) q.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / 2, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / 2]); q.push(pts[pts.length - 1]); q.forEach((p, i) => { const a = q[Math.max(0, i - 2)], b = q[Math.min(q.length - 1, i + 2)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (const base of [o0, o1]) { const o=base*scale(i/2); const x = p[0] - dz / l * o, z = p[1] + dx / l * o; v.push(x, height(x, z) + lift, z); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); return [v, ix]; }
function edges() {
  for (const m of edgeM) { scene.remove(m); m.geometry.dispose(); } edgeM = []; if (sticks) { scene.remove(sticks); sticks.geometry.dispose(); sticks = null; }
  // rejilla con los ejes de las pistas: donde una cruza o se une a otra no se dibuja el borde, y así forman una sola superficie
  const cells = new Map(), key = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2); enteras().forEach(p => { for (let i = 0; i < p.pts.length; i++) for (const f of [0, .5]) { const a = p.pts[i], b = p.pts[Math.min(i + 1, p.pts.length - 1)], x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, c = key(x, z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z, p, pisteWidth(p,i+f)]); } });
  const inOther = (x, z, p, r) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const c of cells.get(key(x + i * 2, z + j * 2)) || []) if (c[2] != p && dist(c[0], c[1], x, z) < r*c[3]) return true; return false; };
  const st = []; for (let k = 0; k < 5; k++) { const v = [], ix = []; for (const p of enteras()) if ((p.use==='sled'?4:p.diff) == k) { for (const o of [-1.45, 1.3]) { const [a, b] = strip(p.pts, o, o + .15,.06,i=>pisteWidth(p,i)), n = v.length / 3; for (const q of a) v.push(q); for (let t = 0; t < b.length; t += 6) { let w = 0; for (const c of [b[t], b[t + 5]]) if (inOther(a[c * 3], a[c * 3 + 2], p, 1.32)) w++; if (!w) for (let c = 0; c < 6; c++) ix.push(b[t + c] + n); } } for (let i = 1; i < p.pts.length - 1; i += 3) { const a = p.pts[i - 1], b = p.pts[i + 1], l = dist(...a, ...b) || 1; for (const side of [-1,1]) { const o=side*1.5*pisteWidth(p,i); const x = p.pts[i][0] - (b[1] - a[1]) / l * o, z = p.pts[i][1] + (b[0] - a[0]) / l * o; if (!inOther(x, z, p, 1.7)) st.push([x, z, k]); } } } if (v.length) edgeM.push(ribbonMesh(v, ix, edgeMat[k])); }
  if (V.sel) { const [v, ix] = strip(V.sel.pts, -1.3, 1.3,.06,i=>pisteWidth(V.sel,i)); edgeM.push(ribbonMesh(v, ix, selMat)); }
  if (st.length) { sticks = new T.InstancedMesh(new T.CylinderGeometry(.008, .009, .46, 6), stickMat, st.length); st.forEach(([x, z, k], i) => { sticks.setMatrixAt(i, M4.makeTranslation(x, height(x, z) + .25, z)); sticks.setColorAt(i, lin(['#1c8a4c', '#1f63c4', '#c3252f', '#101114','#c88930'][k])); }); sticks.frustumCulled = false; scene.add(sticks); }
}
function ribbonMesh(v, ix, mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; }

/* ---------- Bosque ---------- */
const TR = []; V.trees = TR; let grid = {}, chunks = [], AR, closeM = [];
const clearing = (x, z) => S.roadD(x, z) < 1.9 || Math.abs(x) < 34 && z > 81 && z < 98.6 || Math.abs(x - S.LOT.x) < 5.8 && Math.abs(z - S.LOT.z) < 3.4 || Math.abs(z - S.CALLE.at(x)) < 2 && x > S.CALLE.a - 1 && x < S.CALLE.b + 1 || Math.abs(z - S.ATRAS.at(x)) < 1.8 && x > S.ATRAS.a - 1 && x < S.ATRAS.b + 1 || z > 90 && z < 142 && S.DECOR.some(d => dist(x, z, d[0], d[1]) < (d[3] == 'iglesia' ? 3 : 2)) || S.SOLAR.some(s => dist(x, z, s.x, s.z) < s.r + .6);
const CH = 80; // lado de cada trozo de bosque
function plantTrees() {
  const want = small ? 110000 : 230000; TR.length = 0; grid = {}; for (const m of chunks) scene.remove(m); chunks = [];
  let area = 0; for (let x = 4 - HALF; x < HALF; x += 8) for (let z = Z0 + 4; z < Z1; z += 8) area += S.forest(x, z); const step = small ? 1.15 : .88, dens = Math.min(.95, want / (area * 64 / (step * step)) * 1.02), n = Math.floor(HALF * 2 / step), by = {}, put = t => { const c = Math.min(11, Math.floor((t.x + HALF) / CH)) + ',' + Math.min(11, Math.floor((t.z - Z0) / CH)); TR.push(t); (by[c] = by[c] || []).push(t); };
  for (let j = 0; j < n && TR.length < want * 1.1; j++) for (let i = 0; i < n; i++) {
    const h = j * n + i, x = (i + .1 + rnd(h) * .8) * step - HALF, z = (j + .1 + rnd(h + .5) * .8) * step + Z0, f = S.forest(x, z); if (f < .03) continue; const q = rnd(h * 1.7 + 9); if (q > f * dens && !(f < .3 && q < .02)) continue;
    if (S.slope(x, z) > 2.7 || clearing(x, z)) continue;
    const t = { x, z, y: 0, y0: height(x, z), s: Math.max(.5, .95 + rnd(h * 2.3) * 1.05 - Math.max(0, height(x, z) - 70) * .012), a: rnd(h * 3.1) * 6.3, on: true, c: rnd(h * 5.3) }; put(t);
    const g = (Math.floor(x + HALF) >> 2) * 1000 + (Math.floor(z - Z0) >> 2); (grid[g] = grid[g] || []).push(t);
  }
  for (const [x, z, q] of [[-8.2, 93, 3.6], [-22, 99.2, 1.7], [-27.3, 99.3, 1.5], [15.6, 92.4, 1.8], [-12.6, 92, 1.8]]) { const t = { x, z, y: 0, y0: 0, s: q, a: 1, on: true, c: .4, keep: 1 }, g = (Math.floor(x + HALF) >> 2) * 1000 + (Math.floor(z - Z0) >> 2); put(t); (grid[g] = grid[g] || []).push(t); }
  S.CASAS.forEach(([x, z, a, k], i) => { for (let j = 0; j < 4; j++) { const q = i * 9 + j * 2.3, w = a + (j < 2 ? Math.PI / 2 * (j ? 1 : -1) : Math.PI + (rnd(q) - .5) * 1.6), d = 2.05 + rnd(q + 4) * 1.5, X = x + Math.sin(w) * d, Z = z + Math.cos(w) * d; if (rnd(q + 7) < .62 && !clearing(X, Z) && !S.CASAS.some(d => dist(X, Z, d[0], d[1]) < 1.9) && S.roadD(X, Z) > 2.4 && !TR.some(t => t.jar && dist(t.x, t.z, X, Z) < 1)) { const t = { x: X, z: Z, y: 0, y0: height(X, Z), s: .75 + rnd(q + 2) * .95, a: q, on: true, c: rnd(q + 5), jar: 1 }; put(t); const g = (Math.floor(X + HALF) >> 2) * 1000 + (Math.floor(Z - Z0) >> 2); (grid[g] = grid[g] || []).push(t); } } }); // jardines entre las casas
  for (const id in by) { const l = by[id].sort(() => Math.random() - .5), [i, j] = id.split(',').map(Number), cx = (i + .5) * CH - HALF, cz = (j + .5) * CH + Z0, lod = o => { const g = new T.BufferGeometry(); for (const a in o.attributes) g.setAttribute(a, o.attributes[a]); g.setIndex(o.index); g.boundingSphere = new T.Sphere(new T.Vector3(cx, height(cx, cz), cz), 88); return g; };
    const g = lod(AR.quad), tk = new Float32Array(l.length * 3), m = new T.InstancedMesh(g, AR.far, l.length); g.setAttribute('tk', new T.InstancedBufferAttribute(tk, 3)); m.customDepthMaterial = AR.depth; m.castShadow = true; m.receiveShadow = true; l.forEach((t, q) => { t.m = m; t.i = q; t.k = rnd(t.x * 3.3 + t.z) < clamp((t.y0 - 40) / 90, .12, .6) ? 3 : Math.floor(t.c * 2.99); t.f = rnd(t.z * 5.1 + t.x) < .5 ? -1 : 1; tk.set([t.k, t.f, t.c], q * 3); }); m.userData = { n: l.length, x: cx, z: cz, y: height(cx, cz) }; scene.add(m); chunks.push(m); }
}
// los árboles que rodean la cámara se dibujan con el modelo completo
const NEARN = small ? 150 : 420;
function nearTrees() {
  if (!closeM.length) for (const g of AR.near) { const q = g.clone(); q.setAttribute('tk', new T.InstancedBufferAttribute(new Float32Array(NEARN * 3), 3)); const m = new T.InstancedMesh(q, AR.close, NEARN); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); closeM.push(m); }
  const c = cam.position, r = V.ride ? small ? 9 : 17 : small ? 8 : 15, n = [0, 0, 0, 0], i0 = Math.floor(c.x + HALF) >> 2, j0 = Math.floor(c.z - Z0) >> 2, w = Math.ceil(r / 4); AR.u.uEye.value.copy(c); AR.u.uSun.value.copy(SD); AR.u.uK.value = V.ride ? 1.5 : 1; let lim = r; const l = [], fx = new T.Vector3(); cam.getWorldDirection(fx);
  if (c.y - height(c.x, c.z) < r) for (let a = -w; a <= w; a++) for (let b = -w; b <= w; b++) for (const t of grid[(i0 + a) * 1000 + j0 + b] || []) if (t.on) { const d = Math.hypot(t.x - c.x, t.y - .03 - c.y, t.z - c.z); if (d < r) l.push([d, t]); }
  if (l.length > NEARN * 1.6) { l.sort((a, b) => a[0] - b[0]); lim = l[Math.floor(NEARN * 1.6)][0]; } AR.u.uNear.value = lim;
  for (const [d, t] of l) if (d < lim && (d < 2.5 || (t.x - c.x) * fx.x + (t.y - c.y) * fx.y + (t.z - c.z) * fx.z > d * .3) && n[t.k] < NEARN) { const m = closeM[t.k], q = n[t.k]++; m.setMatrixAt(q, M4.compose(P3.set(t.x, t.y - .03, t.z), Q.setFromAxisAngle(Y, t.a), S3.set(t.s, t.s, t.s))); m.geometry.attributes.tk.setXYZ(q, t.k, t.f, t.c); }
  closeM.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = m.geometry.attributes.tk.needsUpdate = true; });
}
V.treesNear = (x, z) => { const o = [], i = Math.floor(x + HALF) >> 2, j = Math.floor(z - Z0) >> 2; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of grid[(i + a) * 1000 + j + b] || []) if (t.on) o.push(t); return o; };
function clearTrees() {
  const G = S.G; for (const t of TR) t.on = true; const cut = (x, z, r) => { for (const t of V.treesNear(x, z)) if (!t.keep && dist(t.x, t.z, x, z) < r) t.on = false; };
  for(const p of G.pistes)if(S.RACE.is(p)){const l=S.RACE.inspect(p).layout;for(const b of [l?.hut,l?.stand])if(b)for(let k=-b.l/2;k<=b.l/2;k+=1)cut(b.q[0]+b.t[0]*k,b.q[1]+b.t[1]*k,b.w*.65+.5);}
  for (const p of tramos()) for (let i = 0; i < p.pts.length; i++) { cut(...p.pts[i], 1.95*pisteWidth(p,i)); if (i) cut((p.pts[i][0] + p.pts[i - 1][0]) / 2, (p.pts[i][1] + p.pts[i - 1][1]) / 2, 1.95*pisteWidth(p,i-.5)); }
  for (const l of hechas(G.lifts)) { const n = Math.ceil(dist(l.ax, l.az, l.bx, l.bz)); for (let i = 0; i <= n; i++) cut(l.ax + (l.bx - l.ax) * i / n, l.az + (l.bz - l.az) * i / n, i < 4 || i > n - 4 ? (S.LIFTS[l.t].cls == 'suelo' ? 1.9 : S.LIFTS[l.t].cls == 'silla' ? 2.7 : 3.2) : 1.15); }
  for (const b of hechas(G.blds)) cut(b.x, b.z, Math.min(3.9, (S.BLDS[b.t]?.r || 1.6) * 1.25 + .5)); for (const d of S.DECOR) cut(d[0], d[1], d[3] == 'iglesia' ? 3 : 1.9); for (const p of S.lots()) { for (const q of S.lane(p.x, p.z, p).slice(-8)) cut(...q, 1.3); cut(p.x - 2, p.z, 3); cut(p.x + 2, p.z, 3); }
  for (const t of TR) { const s = t.on ? t.s : 0, y = height(t.x, t.z); if (t.w === s && Math.abs(t.y - y) < .02) continue; t.w = s; t.y = y; t.m.userData.ch = 1; t.m.setMatrixAt(t.i, M4.compose(P3.set(t.x, y - .03, t.z), Q.set(0, 0, 0, 1), S3.set(s, s, s))); } for (const m of chunks) if (m.userData.ch) { m.userData.ch = 0; m.instanceMatrix.needsUpdate = true; }
}

/* ---------- Remontes ---------- */
let tagT = 0; const bubMat = new T.MeshStandardMaterial({ color: 0x2a3d50, transparent: true, opacity: .42, roughness: .06, metalness: .3, side: T.DoubleSide, depthWrite: false });
const liftV = {}, bldV = {}, poles = {}, siteV = {}, SEAT = '#23272c', SUB = { cinta: 1, telecuerda: 1, telesqui: 2, ancla: 2, biplaza: 3, telesilla: 3, cuatro: 3, rapido: 3, burbuja: 2, telemix: 2, cabina: 3, tricable: 1, funicular: 1, teleferico: 1 };
const RM = REMONTE, SILLA = { biplaza: [2, '#5b3f2c'], telesilla: [3, '#3f4850'], cuatro: [4, '#3c4a3b'], rapido: [6, '#2b4560'], burbuja: [8, '#7d1f26'], telemix: [6, '#31454a'] };
const box = (w, h, l, y, body, k) => [['box', '#1a222a', [0, y, 0], [w, h * .5, l]], ['box', body, [0, y + h * .3, 0], [w * 1.03, h * .1, l * 1.03]], ['box', body, [0, y - h * .33, 0], [w * 1.03, h * .2, l * 1.03]], ['box', k, [0, y - h * .45, 0], [w, h * .09, l]], ...[-1, 1].flatMap(a => { const n = Math.max(2, Math.round(l / 1.1)); return Array.from({ length: n + 1 }, (_, i) => ['box', body, [a * w / 2, y, (i / n - .5) * (l - .1)], [.07, h * .52, .1]]); })];
const CAR = { telecuerda: () => [['cyl', '#2b2f33', [0, -.05, 0], [.12, .5, .12], [Math.PI / 2, 0, 0]]], telesqui: () => [['cyl', '#4a4f55', [0, -1.1, 0], [.05, 2.2, .05]], ['cyl', '#2b2f33', [0, -.12, 0], [.32, .3, .32]], ['cyl', '#2b2f33', [0, -2.2, 0], [.42, .07, .42]]],
  ancla: () => [['cyl', '#4a4f55', [0, -1, 0], [.05, 2, .05]], ['cyl', '#2b2f33', [0, -.12, 0], [.36, .34, .36]], [RM.tube([[-.72, -2.02, .05], [-.6, -2.12, 0], [0, -2.1, 0], [.6, -2.12, 0], [.72, -2.02, .05]], .04), TIMBER2]],
  ...Object.fromEntries(Object.entries(SILLA).map(([k, [n, c]]) => [k, f => f ? RM.chairFar(n, c) : RM.chair(n, c, k == 'biplaza')])), cabina: f => f ? RM.gondolaFar() : RM.gondola(),
  tricable: () => [['box', '#30353b', [0, .1, 0], [2.2, .35, 3.4]], ...[-1, 1].map(s => [RM.tube([[0, 0, s * 1.2], [0, -1, s * 1], [0, -2.1, s * .9], [0, -2.75, s * 1.3]], .11), STEEL]), ...RM.cabin(3.6, 2.9, 4.6, 2.75, '#d6d9da', '#22405a', { posts: 4, skis: 0, seg: 36 })],
  teleferico: () => [['box', '#30353b', [0, .15, 0], [1.4, .4, 6.4]], ...[-1, 1].map(s => [RM.tube([[0, 0, s * 1.5], [0, -2, s * .6], [0, -4, s * .6], [0, -5.2, s * 1.9]], .14), STEEL]), ...[-2.4, -.8, .8, 2.4].map(z => ['cyl', '#1d2024', [0, .1, z], [.6, 1.6, .6], [0, 0, Math.PI / 2]]), ...RM.cabin(4.4, 3.4, 7.4, 5.2, '#d9d4c8', '#8c1f27', { posts: 6, skis: 0, seg: 40, e: 7 })],
  funicular: () => [0, 1, 2].flatMap(i => box(3.1, 3.2, 4.3, 2 + 0 * i, i % 2 ? '#d9d4c8' : '#8c1f27', '#2b2f33').map(q => [q[0], q[1], [q[2][0], q[2][1], q[2][2] + (i - 1) * 4.6], ...q.slice(3)])) };
// estaciones: modelo completo de cerca y sencillo de lejos, en metros a la escala de sillas y personas (KC)
const station = (t, low, far) => { const K = S.LIFTS[t], cls = K.cls, acc = { cabina: '#7d1f26', rapido: '#1f4a7a', burbuja: '#8a4a1f', telemix: '#2f5a50', tricable: '#22405a', biplaza: '#5b3f2c', teleferico: '#7d1f26', telesilla: '#2f5a50', cuatro: '#1f4a7a' }[t] || '#4b5359', w = GAPX[t] / KC, y = S.estY(t) / KC, n = SILLA[t] ? SILLA[t][0] : 0;
  if (t == 'cinta') return RM.extremoCinta(acc, low);
  if (t == 'telecuerda') return [['cyl', STEEL, [0, .9, 0], [.22, 1.9, .22]], ['cyl', '#33383d', [0, 1.25, 0], [1, .1, 1]], ['cyl', STEEL, [0, 1.25, 0], [.4, .16, .4]], ['box', acc, [0, 1.65, 0], [.6, .5, .6]], ['box', CONC, [0, 0, 0], [.9, .3, .9]]];
  if (cls == 'suelo') return (far ? RM.arrastreLejos : RM.arrastre)(acc, w, low, y);
  if (cls == 'tren') return [['box', STONE, [0, 1, -3], [9.5, 6, 12]], ['box', TIMBER, [0, 5.2, -3], [9.4, 2.6, 11.9]], ['gable', TIMBER, [0, 6.5, -3], [9.4, 7, 11.9]], ['roof', SLATE, [0, 6.4, -3], [11.2, 7.6, 13.6]], ['roof', SNOW, [0, 6.65, -3], [10.9, 7.5, 13.4]], ['box', '#14181c', [0, 2, 3.05], [6.6, 4, .1]], ['box', '#e4d9bd', [0, 4.9, 3.1], [4, .5, .1]]];
  if (cls == 'vaiven') return (far ? RM.terminalLejos : RM.terminal)(acc, w, low, y);
  if (t == 'biplaza' || t == 'telesilla' || t == 'cuatro') return (far ? RM.fijaLejos : RM.fija)(acc, w, low, n, y);
  return (far ? RM.desembragableLejos : RM.desembragable)(acc, w, low, { y, n: n || 8, L: NAVE[t], cab: cls == 'cabina' || t == 'telemix', col: { burbuja: '#5b6268', cabina: '#cfd3d4', tricable: '#c4c9cb' }[t] }); };
const NAVE = { rapido: 11, burbuja: 12.5, telemix: 13, cabina: 13, tricable: 19 }, ROT = { rapido: 1, burbuja: 1, telemix: 1, cabina: 1, tricable: 1, biplaza: 2, telesilla: 2, cuatro: 2 };
// el nombre del remonte, rotulado en los costados de la estación
function rotulo(l, low, g) { const k = ROT[l.t]; if (!k || k == 2 && !low) return; const w = GAPX[l.t] / KC, y = S.estY(l.t) / KC, c = document.createElement('canvas'); c.width = 512; c.height = 72; const x = c.getContext('2d'); x.fillStyle = k == 1 ? '#23282d' : '#dde1e2'; x.fillRect(0, 0, 512, 72); x.fillStyle = k == 1 ? '#fff' : '#23282d'; let f = 46; do x.font = `700 ${f}px Archivo, system-ui, sans-serif`; while (x.measureText(S.nom(l)).width > 480 && (f -= 2) > 18); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(S.nom(l), 256, 38);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const m = new T.MeshStandardMaterial({ map: t, roughness: .6 }), X = k == 1 ? w + 1.35 + .07 : 1.42, Y = k == 1 ? y + .57 : y + .74 + 1.72, z = k == 1 ? NAVE[l.t] * .52 : 1; for (const s of [-1, 1]) { const q = new T.Mesh(new T.PlaneGeometry((k == 1 ? 5.4 : 3.4) * KC, (k == 1 ? .76 : .48) * KC), m); q.position.set(s * X * KC, Y * KC, (k == 1 ? z : z - .6) * KC); q.rotation.y = s * Math.PI / 2; g.add(q); } }
const GAPX = { cinta: 0, telecuerda: .12, telesqui: .22, ancla: .24, biplaza: .42, telesilla: .55, cuatro: .55, rapido: .62, burbuja: .7, telemix: .64, cabina: .62, tricable: 1, funicular: 0, teleferico: 1.1 };
// recorrido de una silla en media vuelta, desde el centro de una polea hasta el de la otra. Con pinza fija va a velocidad constante;
// con estación desembragable (Z: largo de la nave) se suelta, frena, da la vuelta despacio y acelera antes de volver a agarrarse
function lazo(L, w, Z) {
  const A = Math.PI * w, H = L + A; if (!Z) return d => d * H / L; const u1 = Math.min(A / 2 + Z, H / 2 - .05), u0 = Math.min(A / 2 + Z * .35, u1 * .7), n = 28, I = [0], g = u => .24 + .76 * smooth((u - u0) / (u1 - u0));
  for (let i = 1; i <= n; i++) I.push(I[i - 1] + u1 / n / g(u1 * (i - .5) / n)); const T = I[n], c = (2 * T + H - 2 * u1) / L, s = t => { let i = 0; while (i < n - 1 && I[i + 1] < t) i++; return u1 / n * (i + (t - I[i]) / (I[i + 1] - I[i])); };
  return d => { const t = d * c, e = 2 * T + H - 2 * u1; return t < T ? s(t) : t > e - T ? H - s(Math.max(0, e - t)) : u1 + t - T; };
}
function buildLift(l) {
  const tipo = tipoDe(l); let r = S.R.lift[l.id]; if (tipo != l.t) { l = { ...l, t: tipo }; const p = S.liftPath(l); r = { path: p, L: p.L, n: 1 }; }
  const g = new T.Group(), tw = [], K = S.LIFTS[l.t], path = r.path, a = Math.atan2(l.bx - l.ax, l.bz - l.az), parts = [], w = GAPX[l.t], at = f => [l.ax + (l.bx - l.ax) * f, l.az + (l.bz - l.az) * f], nx = Math.cos(a), nz = -Math.sin(a);
  const ends = []; for (const [x, z, q] of [[l.ax, l.az, a], [l.bx, l.bz, a + Math.PI]]) { const low = x == l.ax && z == l.az, m = new T.Group(), kk = K.cls == 'tren' ? .3 : KC; m.near = new T.Group(); m.near.add(mesh(station(l.t, low), kk, metal)); rotulo(l, low, m.near); m.far = K.cls == 'tren' || l.t == 'telecuerda' || l.t == 'cinta' ? null : mesh(station(l.t, low, 1), kk, metal); m.add(m.near); if (m.far) m.add(m.far); m.position.set(x, height(x, z), z); m.rotation.y = q; g.add(m); ends.push(m); }
  E.order = 'YXZ'; const seg = (c, x0, y0, z0, x1, y1, z1, w, h) => { const d = Math.hypot(x1 - x0, z1 - z0); parts.push(['box', c, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [w, h, Math.hypot(d, y1 - y0) * 1.01], [-Math.atan2(y1 - y0, d), a, 0]]); };
  if (K.cls == 'tren') { // vía sobre traviesas y viaducto, con un cruce en el centro
    for (let i = 0; i < path.n; i++) { const f0 = path.f[i], f1 = path.f[i + 1], [x0, z0] = at(f0), [x1, z1] = at(f1), y0 = path.y[i], y1 = path.y[i + 1], mid = smooth(1 - Math.abs((f0 + f1) / 2 - .5) * 7), gap = y0 - height(x0, z0);
      seg(gap > .5 ? CONC : '#6b6459', x0, y0 - .1, z0, x1, y1 - .1, z1, .95 + mid * .9, .12); for (const t of mid > .03 ? [-.45 * mid, .45 * mid] : [0]) for (const o of [-.22, .22]) seg('#7b7f84', x0 + nx * (t + o), y0, z0 + nz * (t + o), x1 + nx * (t + o), y1, z1 + nz * (t + o), .035, .05);
      if (gap > .5) for (const o of [-.35, .35]) parts.push(['box', '#8d8a84!1', [x0 + nx * o, y0 - gap / 2 - .2, z0 + nz * o], [.3, gap + .3, .3], [0, a, 0]]); }
  } else if (l.t == 'cinta') { const n = Math.ceil(r.L / .8); for (let i = 0; i < n; i++) { const [x, z] = at((i + .5) / n), [x2, z2] = at((i + 1) / n), [x1, z1] = at(i / n), t = -Math.atan2(height(x2, z2) - height(x1, z1), r.L / n); parts.push(['box', i % 2 ? '#303338' : '#383c42', [x, height(x, z) + .05, z], [.34, .1, r.L / n + .03], [t, a, 0]]); for (const o of [-.26, .26]) parts.push(['box', '#8a9096', [x + nx * o, height(x, z) + .1, z + nz * o], [.05, .16, r.L / n + .03], [t, a, 0]]); } }
  else {
    const big = l.t == 'teleferico' || l.t == 'tricable', th = K.cls == 'suelo' ? .1 : l.t == 'cabina' ? .26 : l.t == 'biplaza' ? .15 : .19;
    for (let i = 1; i < path.n; i++) { const ff = path.f[i], [x, z] = at(ff), y0 = height(x, z), y = path.cable(ff), h = y - y0; if (l.t == 'telecuerda') continue;
      if (big) { const W = l.t == 'tricable' ? .55 : .7, leg = (y, u, v) => { const k = 1.5 - .75 * (y - y0) / h; return [x + nx * u * W * k - nz * v * W * k * .7, y, z + nz * u * W * k + nx * v * W * k * .7]; }, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], q = Math.max(3, Math.round(h / .9)); // celosía
        for (const [u, v] of C) parts.push([RM.tube([leg(y0 - .3, u, v), leg(y + .1, u, v)], .05, 6, 0), '#a7aeb3']); for (let e = 0; e < q; e++) for (let k = 0; k < 4; k++) { const A = C[k], B2 = C[(k + 1) % 4], ya = y0 + h * e / q, yb = y0 + h * (e + 1) / q; parts.push([RM.tube([leg(ya, ...A), leg(yb, ...B2)], .022, 4, 0), '#98a0a6'], [RM.tube([leg(yb, ...A), leg(yb, ...B2)], .022, 4, 0), '#98a0a6']); }
        parts.push(['box', '#8d949b', [x, y + .16, z], [w * 2 + 1, .16, .5], [0, a, 0]], ...[w, -w].map(o => ['box', '#4b5257', [x + nx * o, y + .02, z + nz * o], [.5, .1, 1.6], [0, a, 0]]), ['box', CONC, [x, y0 - .1, z], [W * 3.4, .5, W * 2.6], [0, a, 0]]); continue; }
      const s0 = path.cable(ff - .5 / r.L), s1 = path.cable(ff + .5 / r.L); tw.push([x, y0, z, y, h, -Math.atan2(s1 - s0, 1), ff]); }
    const fs = new Set([0, 1]), q = big ? .9 : K.cls == 'suelo' ? .25 : .5; for (let i = 0; i < path.n; i++) for (let k = 0; k < (big ? 16 : 6); k++) fs.add(path.f[i] + (path.f[i + 1] - path.f[i]) * k / (big ? 16 : 6)); for (let i = 1; i < path.n; i++) for (const o of [-1, -.8, -.6, -.4, -.2, .2, .4, .6, .8, 1]) fs.add(path.f[i] + o * q / r.L); const ez = (NAVE[l.t] ? NAVE[l.t] * KC : 1.4) / r.L; if (K.cls != 'suelo') for (const o of [ez, 1 - ez]) fs.add(clamp(o, 0, 1)); const F = [...fs].filter(f => f >= 0 && f <= 1).sort((a, b) => a - b); // más puntos donde el cable se curva
    g.add(g.cab = RM.cable((big ? [w - .16, w + .16, -w - .16, -w + .16] : [w, -w]).map(o => F.map(f => { const [x, z] = at(f); return [x + nx * o, path.cable(f), z + nz * o]; })), .0095, scene.fog)); g.cab.lineas = big ? 4 : 2;
  }
  if (parts.length) g.add(g.lat = mesh(parts, 1, metal)); E.order = 'XYZ';
  let tower = null; if (tw.length) { // torres: fuste estirado a su altura y cabeza inclinada como el cable, con detalle solo cerca
    const kk = K.cls == 'suelo' ? .2 : .3, mk = (p, sh) => { const m = new T.InstancedMesh(geo(p, 1), metal, tw.length); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }, sc = q => q.map(e => [typeof e[0] == 'string' ? e[0] : e[0].clone().scale(kk, kk, kk), e[1], e[2].map(v => v * kk), typeof e[0] == 'string' ? e[3].map(v => v * kk) : e[3], e[4]]);
    const wh = K.cls == 'suelo' ? 2 : K.cls == 'cabina' || K.star > 2 ? 8 : l.t == 'biplaza' ? 4 : 6, th = l.t == 'cabina' ? 1.25 : 1, shaft = mk(RM.shaft().map(e => [typeof e[0] == 'string' ? e[0] : e[0].clone().scale(kk * th, 1, kk * th), e[1], e[2].map((v, i) => i == 1 ? v : v * kk * th), typeof e[0] == 'string' ? e[3].map((v, i) => i == 1 ? v : v * kk * th) : e[3], e[4]]), true), foot = mk(sc(RM.foot()), false), hi = mk(sc(RM.head(w / kk, wh)), true), lo = mk(sc(RM.head(w / kk, wh, 1)), true);
    tw.forEach(([x, y0, z, y, h], i) => { shaft.setMatrixAt(i, M4.compose(P3.set(x, y0 - .15, z), Q.setFromAxisAngle(Y, a), S3.set(1, h + .15 - .2 * kk, 1))); foot.setMatrixAt(i, M4.compose(P3.set(x, y0, z), Q, S3.set(1, 1, 1))); }); const nb = wh / 2, rod = [1, -1].map(s => { const m = new T.InstancedMesh(geo(sc(RM.balancin(s)), 1), metal, tw.length * nb); m.frustumCulled = false; m.count = 0; m.receiveShadow = true; g.add(m); return m; }); tower = { tw, hi, lo, foot, shaft, rod, max: tw.length, nb, path, kk, w, L: r.L, dx: Math.sin(a), dz: Math.cos(a), last: '' }; }
  let car = null, far = null, bub = null; const big1 = CAR[l.t] && (SILLA[l.t] || l.t == 'cabina'); if (CAR[l.t]) { car = new T.InstancedMesh(geo(CAR[l.t](), KC), metal, r.n * SUB[l.t]); if (big1) { far = new T.InstancedMesh(geo(CAR[l.t](1), KC), metal, r.n * SUB[l.t]); far.frustumCulled = false; far.castShadow = false; g.add(far); } if (l.t == 'burbuja') { bub = new T.InstancedMesh(RM.bubble(8).scale(KC, KC, KC).translate(0, -2.45 * KC, -.02 * KC), bubMat, r.n * SUB[l.t]); bub.frustumCulled = false; bub.instanceMatrix = car.instanceMatrix; g.add(bub); } if (l.t == 'telemix') { g.car2 = new T.InstancedMesh(geo(CAR.cabina(), KC), metal, r.n * SUB[l.t]); g.car2.frustumCulled = false; g.add(g.car2); } car.frustumCulled = false; car.castShadow = false; g.add(car); }
  scene.add(g); liftV[l.id] = { lazo: K.dwell || K.cls == 'tren' || l.t == 'cinta' ? null : lazo(r.L, w, NAVE[l.t] ? NAVE[l.t] * KC : 0), sx: Math.sin(a), sz: Math.cos(a), g, ends, car, far, bub, tower, car2: g.car2, cab: g.cab, lat: g.lat, partes: parts, a, nx, nz, w, t: l.t, ob: !!l.ob, tr: K.cls == 'tren', sh: K.dwell };
}
function towers(t, a) { // reparte las cabezas de torre entre el modelo completo y el sencillo
  const c = cam.position, k = Math.round(c.x / 5) + ',' + Math.round(c.y / 5) + ',' + Math.round(c.z / 5); if (t.last == k) return; t.last = k; let h = 0, l = 0, b = 0; const R = small ? 32 : 70; E.order = 'YXZ';
  let i0 = 0; for (const [x, , z, y, , p, f] of t.tw) { if (i0++ >= t.max) break; const n = Math.abs(x - c.x) + Math.abs(z - c.z) + Math.abs(y - c.y) < R; M4.compose(P3.set(x, y, z), Q.setFromEuler(E.set(p, a, 0)), S3.set(1, 1, 1)); const pre = t.pre && t.pre[0] == i0 - 1 ? t.pre[1] : null; if (pre) M4.premultiply(pre); n ? t.hi.setMatrixAt(h++, M4) : t.lo.setMatrixAt(l++, M4);
    if (n) for (let i = 0; i < t.nb; i++, b++) { const u = (i - (t.nb - 1) / 2) * .6 * t.kk, y0 = t.path.cable(f + u / t.L), q = -Math.atan2(t.path.cable(f + (u + .06) / t.L) - t.path.cable(f + (u - .06) / t.L), .12); Q.setFromEuler(E.set(q, a, 0)); for (const [k, s] of [[0, 1], [1, -1]]) { M4.compose(P3.set(x + t.dx * u + t.dz * t.w * s, y0, z + t.dz * u - t.dx * t.w * s), Q, S3); if (pre) M4.premultiply(pre); t.rod[k].setMatrixAt(b, M4); } } }
  E.order = 'XYZ'; t.hi.count = h; t.lo.count = l; t.foot.visible = h > 0; for (const m of t.rod) { m.count = b; m.instanceMatrix.needsUpdate = true; } t.hi.instanceMatrix.needsUpdate = t.lo.instanceMatrix.needsUpdate = true;
}
const drop = (m, id) => { const o = m[id].g || m[id]; obras().quita(o); scene.remove(o); o.traverse(k => { if (k.geometry && !k.comun) k.geometry.dispose(); if (k.material && k.material.map && k.material != sticks) { k.material.map.dispose(); k.material.dispose(); } }); delete m[id]; };
function label(p, n) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = ['#1c8a4c', '#1f63c4', '#c3252f', '#101114','#c88930'][p.use==='sled'?4:p.diff]; x.beginPath(); x.arc(48, 48, 42, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.font = '600 46px Archivo,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 48, 51);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, fog: false, sizeAttenuation: false, toneMapped: false, depthTest: false })); s.center.set(.5, -.5); s.renderOrder = 6; return s;
}
// Lo encargado que aún no ha empezado: solo el trazado, a rayas
const hechas = l => l.filter(o => !o.ob?.plan);
// Obras a la vista: q va de 0 a 1 y dice cuánto hay ya montado
const tr01 = (q, a, b) => clamp((q - a) / (b - a), 0, 1), DESM = .35;
const aLaVista = o => { const w = o.ob; if (!w) return 1; const p = S.hecho(w); return w.k == 'nueva' ? p : w.k == 'mod' ? p < DESM ? 1 - p / DESM : (p - DESM) / (1 - DESM) : 1; };
const tipoDe = l => l.ob?.k == 'mod' && S.hecho(l.ob) >= DESM ? l.ob.to : l.t; // al cambiar un remonte se desmonta el viejo y luego sube el nuevo
let trozo = new Map(); const TRZ = 14, quinto = p => p.ob?.k == 'nueva' ? Math.ceil(tr01(S.hecho(p.ob), .06, .94) * TRZ) : TRZ;
const enteras = () => hechas(S.G.pistes).filter(p => p.ob?.k != 'nueva');
const tramos = () => { // la parte de cada pista que ya está abierta en el bosque, de abajo arriba
  const o = [], m = new Map(); for (const p of hechas(S.G.pistes)) { const q = quinto(p); if (q >= TRZ) { o.push(p); continue; } const k = Math.round((1 - q / TRZ) * (p.pts.length - 1)); if (p.pts.length - k < 3) continue; let c = trozo.get(p.id); if (!c || c.pts.length != p.pts.length - k || c.pts[0] != p.pts[k]) c = { ...p, pts: p.pts.slice(k), widths:p.widths?.slice(k) }; m.set(p.id, c); o.push(c); } trozo = m; return o; };
function ordena(g) { // triángulos de abajo arriba, para poder enseñar solo lo que ya se ha levantado
  const p = g.attributes.position.array, n = p.length / 9, y = new Float32Array(n), ix = new Uint32Array(n); for (let i = 0; i < n; i++) { y[i] = Math.min(p[i * 9 + 1], p[i * 9 + 4], p[i * 9 + 7]); ix[i] = i; } ix.sort((a, b) => y[a] - y[b] || a - b); const o = new Uint32Array(n * 3); ix.forEach((t, i) => { o[i * 3] = t * 3; o[i * 3 + 1] = t * 3 + 1; o[i * 3 + 2] = t * 3 + 2; }); g.setIndex(new T.BufferAttribute(o, 1)); g.ord = 1; }
const crece = (m, u, orden) => { const g = m.geometry; if (orden && !g.ord) { if (u >= 1) return; ordena(g); } const n = g.index ? g.index.count : g.attributes.position.count; g.setDrawRange(0, u >= 1 ? Infinity : Math.floor(n * u / 3) * 3); m.visible = u > 0; };
let obrasSig = '', obrasT = 0, sombraT = 0;
let OB = null, vivoObra = false; const obras = () => OB || (OB = OBRAS({ T, S, SH, solid, scene, geo, metal: () => metal, noise: () => noiseT, KB, KC, colores: { SNOW, SLATE, CONC, STEEL }, estacion: station, def: defB, small, cam })); V.recien = (k, o) => obras().recien(k, o);
V.obras = (ya, pocas) => { // pocas: avance rápido, se repinta menos el terreno
  const G = S.G, t = performance.now(); for (const l of G.lifts) { const v = liftV[l.id]; if (v && l.ob && !l.ob.plan && v.t != tipoDe(l)) { drop(liftV, l.id); buildLift(l); vivoObra = true; } }
  if (ya) vivoObra = obras().anda(0, liftV, bldV, pocas, 1) || vivoObra;
  const sg = G.pistes.map(p => p.ob?.plan ? 'p' : quinto(p)).join() + '|' + G.lifts.map(l => +!!l.ob?.plan).join(); if (sg != obrasSig && (ya || t - obrasT > (pocas ? 2600 : 900))) { const n = obrasSig; obrasSig = sg; obrasT = t; if (!ya || n) { clearTrees(); planos(); vivoObra = true; } }
  if (vivoObra && (ya || t - sombraT > 1500)) { sombraT = t; vivoObra = false; shadows(); }
};
let planM = null, verPlanos = true;
// Las marcas de planificación no existen en la montaña: se ocultan durante toda la bajada, incluso si se reconstruye la escena.
const muestraPlanos = () => { if (planM) planM.visible = verPlanos && !V.ride; };
V.planos = on => { verPlanos = on; muestraPlanos(); };
const planMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .92, side: T.DoubleSide, depthTest: false, toneMapped: false });
function planos() {
  if (planM) { scene.remove(planM); planM.geometry.dispose(); planM = null; } const G = S.G, v = [], ix = [], c = [];
  const raya = (pts, w, col) => { // rayas de 3 y huecos de 2, siguiendo el terreno
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + dist(...pts[i - 1], ...pts[i])); const T0 = L[L.length - 1], en = s => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const f = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0], b[1] - a[1]]; }, q = lin(col);
    for (let s = 0; s < T0 - .5; s += 5) for (let k = 0; k < 4; k++) { const [x, z, dx, dz] = en(Math.min(T0, s + k)), l = Math.hypot(dx, dz) || 1; for (const o of [-w, w]) { const X = x - dz / l * o, Z = z + dx / l * o; v.push(X, height(X, Z) + .16, Z); c.push(q.r, q.g, q.b); } if (k) { const n = v.length / 3; ix.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2); } } };
  for (const p of G.pistes) if (p.ob?.plan || quinto(p) < TRZ - 1) raya(p.ob.plan ? p.pts : p.pts.slice(0, Math.max(2, Math.round((1 - quinto(p) / TRZ) * (p.pts.length - 1)))), .55, ['#2fae66', '#3f86ea', '#e0444e', '#20242a','#e5a545'][p.use==='sled'?4:p.diff]);
  for (const l of G.lifts) if (l.ob?.plan) raya([[l.ax, l.az], [l.bx, l.bz]], .3, '#ffffff');
  for (const b of G.blds) if (b.ob?.plan) { const r = (S.BLDS[b.t]?.r || 1.6) * 1.1; raya(Array.from({ length: 33 }, (_, i) => [b.x + Math.cos(i / 16 * Math.PI) * r, b.z + Math.sin(i / 16 * Math.PI) * r]), .16, '#ffffff'); }
  if (v.length) { planM = ribbonMesh(v, ix, planMat); planM.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 3)); planM.renderOrder = 7; muestraPlanos(); }
}
V.sync = () => { // pone en escena lo que dice el estado
  const G = S.G; V.setMap(); reshape();
  for (const id in liftV) if (!G.lifts.some(l => l.id == id && tipoDe(l) == liftV[id].t) || V.reset) drop(liftV, id); for (const id in bldV) if (!G.blds.some(l => l.id == id && (l.lv || 1) == bldV[id].lv && l.x == bldV[id].position.x && l.z == bldV[id].position.z && (l.a || 0) == bldV[id].rotation.y) || V.reset) drop(bldV, id);
  for (const id in poles) { scene.remove(poles[id]); poles[id].material.map.dispose(); poles[id].material.dispose(); delete poles[id]; } V.reset = false;
  for (const l of hechas(G.lifts)) if (!liftV[l.id]) buildLift(l);
  for (const b of hechas(G.blds)) if (!bldV[b.id]) { const L = b.lv || 1, def = defB(b.t, L), g = building(b.t, 0, def); g.position.set(b.x, height(b.x, b.z), b.z); g.rotation.y = b.a || 0; g.lv = L; g.smoke = def.smoke; scene.add(g); bldV[b.id] = g; }
  sites(); signs(); obrasSig = '';
  G.pistes.forEach((p, i) => { const s = label(p, i + 1), k = p.pts[Math.floor(p.pts.length * .3)]; s.position.set(k[0], height(...k) + .3, k[1]); scene.add(s); poles[p.id] = s; });
  clearTrees(); planos(); V.paint(); V.obras(true); V.raceSync?.(true); shadows(1);
};
const shadows = ya => SOMBRAS.pide(ya);

/* ---------- Gente y coches ---------- */
const MAXG = 700, MAXC = 240, JK = ['#8d2b2f', '#b98a35', '#2d5b5c', '#2c4a75', '#7f4560', '#40395c', '#a0552b', '#4a6a45', '#c9c8c2', '#22303f'].map(lin), CC = ['#c9cccf', '#2a2d31', '#5b6167', '#7a1f24', '#24364f', '#e2e2df', '#3f4a42', '#8b8f93'].map(lin);
let PM, cats, flakes, me, meS, carB, carP, buses;
const TIPOS = ['suv', 'familiar', 'suv', 'familiar', 'furgo'], TALLA = { suv: [1, 1.06, 1], familiar: [1, .93, 1], furgo: [1.04, 1.26, 1.08] }; let carS;
const CERCA = 70, CI = new T.Color(), M5 = new T.Matrix4(); let nCar = 0; // de cerca, cada tipo con su modelo; de lejos, uno sencillo para todos
function coche(m, k, id, quieto) { // m: dónde va; k: color; id: qué coche es; quieto: aparcado, puede tener nieve encima
  const c = cam.position, e = m.elements, t = TIPOS[id % 5], n = Math.abs(e[12] - c.x) + Math.abs(e[13] - c.y) + Math.abs(e[14] - c.z) < (small ? 17 : 30), o = n && carP[t].count < CERCA ? carP[t] : carB; carS.setMatrixAt(nCar++, m);
  CI.copy(CC[k]); CI.r += (quieto && id % 7 < 4 ? 4 : 0) + (id % 9 < 3 ? 8 : 0); if (o == carB) M5.copy(m).scale(S3.set(...TALLA[t])); o.setMatrixAt(o.count, o == carB ? M5 : m); o.setColorAt(o.count++, CI);
}
function people() {
  const inst = (p, n, k, mat, tint) => { const m = new T.InstancedMesh(geo(p, k), mat, n); if (tint) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = false; m.count = 0; scene.add(m); return m; };
  PM = {}; const mat = GENTE.material(noiseT); for (const k in GENTE.KIND) PM[k] = [0, 1].map(lo => { const g = GENTE.geo(k, KP, lo), cap = lo ? MAXG : 160; g.setAttribute('look', new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); const m = new T.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = !lo; m.count = 0; m.cap = cap; if (lo) { m.gc = g; m.gl = GENTE.geo(k, KP, 2); m.gl.setAttribute('look', g.attributes.look); } scene.add(m); return m; });
  const chapa = AC.chapa(noiseT, uSnow); carP = {}; for (const t of ['suv', 'familiar', 'furgo']) carP[t] = inst(AC.coche(t), CERCA, KP, chapa, 1); carB = inst(AC.coche('suv', 1), MAXC, KP, chapa, 1); buses = inst(AC.bus(), 8, KP, AC.chapa(noiseT, uSnow)); { const [g, m] = AC.sombraCoche(); carS = new T.InstancedMesh(g.scale(KP, KP, KP), m, MAXC); carS.frustumCulled = false; carS.count = 0; scene.add(carS); }
  V.ruido = noiseT; V.heroe = GENTE.materialHeroe(noiseT); GENTE.sombraHeroe(sombraMat); me = ['ski', 'tabla'].map(k => { const g = GENTE.heroe(k, KP), m = new T.Mesh(g, V.heroe); m.receiveShadow = true; m.frustumCulled = false; m.castShadow = false; m.visible = false; scene.add(m); return m; });
  // en la bajada el esquiador lleva su propia sombra, aplastada sobre la pendiente: sigue el paso sin rehacer el mapa de sombras
  meS = me.map(q => { const m = new T.Mesh(q.geometry, sombraMat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 3; scene.add(m); return m; });
  cats = inst(AC.pisapistas(), 12, KP, AC.chapa(noiseT, uSnow));
}
let nAll = 0;
const tab = g => g.board; // hace snowboard
function put(kind, x, y, z, dir, lean, pitch, mix, id, col) { if (nAll++ >= MAXG) return; if (kind != 'sillaS' && kind != 'sillaT') SOMBRAS.persona(x, y, z, lean > 1 ? .16 : .43, lean > 1 ? .42 : .2); const c = cam.position, lo = Math.abs(x - c.x) + Math.abs(y - c.y) + Math.abs(z - c.z) > (small ? 13 : 26) ? 1 : 0; let m = PM[kind][lo]; if (m.count >= m.cap) m = PM[kind][1]; if (m.count >= m.cap) return; E.set(pitch, dir, lean, 'YXZ'); Q.setFromEuler(E); E.order = 'XYZ'; const i = m.count++; m.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q, S3.setScalar(.93 + id * 37 % 13 * .01))); m.geometry.attributes.look.setXYZW(i, mix, (col + (id % 2) * 5 + id * 3) % GENTE.NJ, (id * 7 + 3 * (id >> 3)) % 11 < 6 ? id % 3 : id % GENTE.NP, (id * 5 + (id >> 2)) % GENTE.NH); }
const shadowOnly = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const sombraMat = new T.MeshBasicMaterial({ color: 0x2c4468, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: T.DoubleSide, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp }), SM = new T.Matrix4();
function sombra(q, m) { // proyección plana según el sol sobre el plano de la nieve que pisa
  const e = .12, gx = (V.ground(m.x + e, m.z) - V.ground(m.x - e, m.z)) / (2 * e), gz = (V.ground(m.x, m.z + e) - V.ground(m.x, m.z - e)) / (2 * e), l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l; let lx = SD.x, ly = SD.y, lz = SD.z, d = nx * lx + ny * ly + nz * lz;
  if (d < .3) { const k = .3 - d; lx += nx * k; ly += ny * k; lz += nz * k; d = .3; } const w = nx * m.x + ny * (V.ground(m.x, m.z) + .006) + nz * m.z; lx /= d; ly /= d; lz /= d;
  SM.set(1 - lx * nx, -lx * ny, -lx * nz, lx * w, -ly * nx, 1 - ly * ny, -ly * nz, ly * w, -lz * nx, -lz * ny, 1 - lz * nz, lz * w, 0, 0, 0, 1); q.matrix.multiplyMatrices(SM, me[meS.indexOf(q)].matrixWorld); q.matrixWorldNeedsUpdate = true;
} let parked = []; const GENTE_W = .53 * KC;
function drawPeople() {
  const G = S.G, R = S.R; SOMBRAS.empieza(SD, cam.position, small); nAll = 0; for (const k in PM) for (const m of PM[k]) { m.count = 0; if (m.gl) m.geometry = V.cam.d > 75 && !V.ride ? m.gl : m.gc; } MOV.sigue(cam, small ? 95 : 140);
  // Los participantes tienen sitio incluso si el público agota el límite de personajes.
  V.raceRiders?.(put);
  for (const l of G.lifts) {
    const v = liftV[l.id], r = R.lift[l.id]; if (!v) continue; for (const e of v.ends) if (e.far) { const n = dist(e.position.x, e.position.z, cam.position.x, cam.position.z) + Math.abs(e.position.y - cam.position.y) < (small ? 42 : 85); if (e.near.visible != n || e.far.visible == n) { e.near.visible = n; e.far.visible = !n; } } const eo = obras().enObra(l); if (v.car) v.car.visible = !eo; if (v.car2) v.car2.visible = !eo; if (v.bub) v.bub.visible = !eo; if (eo) { if (v.far) v.far.visible = false; if (v.tower) towers(v.tower, v.a); continue; } if (v.far) v.far.visible = true; const L2 = r.L * 2, sp = L2 / r.n, sub = SUB[l.t], lodC = small ? 26 : 60, K = S.LIFTS[l.t], floor = K.cls == 'suelo', inside = K.dwell || K.cls == 'cabina'; let nc1 = 0, nc2 = 0; if (v.tower) towers(v.tower, v.a);
    for (let i = 0; i < r.n; i++) for (let k = 0; k < sub; k++) {
      const d = (MOV.fase(l) + i * sp - k * sp / sub + L2) % L2, up = d < r.L; let f, o, x, z, a, ar = false; // a: rumbo; ar: dando la vuelta a la polea
      if (v.lazo) { const w = v.w, h = Math.PI * w / 2, s = v.lazo(up ? d : d - r.L); let m, q, t = 0; if (s < h) { t = s / w; m = -Math.cos(t) * w; q = Math.sin(t) * w; t = Math.PI / 2 - t; ar = true; } else if (s > h + r.L) { t = (s - h - r.L) / w; m = r.L + Math.sin(t) * w; q = Math.cos(t) * w; t = -t; ar = true; } else { m = s - h; q = w; } if (!up) { m = r.L - m; q = -q; t += Math.PI; } f = clamp(m / r.L, 0, 1); a = v.a + t; o = q; x = l.ax + v.sx * m + v.nx * q; z = l.az + v.sz * m + v.nz * q; }
      else { f = up ? d / r.L : 2 - d / r.L; o = v.tr ? (i ? 1 : -1) * .45 * smooth(1 - Math.abs(f - .5) * 7) : (v.sh ? (i ? 1 : -1) : up ? 1 : -1) * v.w; x = l.ax + (l.bx - l.ax) * f + v.nx * o; z = l.az + (l.bz - l.az) * f + v.nz * o; a = v.a + (up || v.sh ? 0 : Math.PI); }
      const y = r.path.cable(f);
      if (v.car) { const nearC = !v.far || Math.abs(x - cam.position.x) + Math.abs(z - cam.position.z) + Math.abs(y - cam.position.y) < lodC, M = nearC ? v.car : v.far, ci = v.far ? nearC ? nc1++ : nc2++ : i * sub + k; if (v.tr) { E.set(-Math.atan2(r.path.cable(Math.min(1, f + .03)) - r.path.cable(Math.max(0, f - .03)), r.L * .06), a, 0, 'YXZ'); Q.setFromEuler(E); E.order = 'XYZ'; } else if (v.lazo && !ar && !floor) { E.set(Math.sin(clock * 1.25 + i * 2.1 + k) * .03 * clamp(Math.min(f, 1 - f) * r.L / 4 - .7, 0, 1), a, 0, 'YXZ'); Q.setFromEuler(E); E.order = 'XYZ'; } else Q.setFromAxisAngle(Y, a); const mx = v.car2 && k, z0 = mx ? 0 : 1; if (!floor && !v.tr) { if (inside || mx) SOMBRAS.colgado(x, y, z, 2.9 * KC, l.t == 'tricable' ? .9 : .62); else SOMBRAS.colgado(x, y, z, 2.7 * KC, Math.max(.3, .52 * K.cap / sub * KC), 1); } M.setMatrixAt(ci, M4.compose(P3.set(x, y, z), Q, S3.set(z0, z0, z0))); if (v.car2) v.car2.setMatrixAt(i * sub + k, M4.compose(P3, Q, S3.set(1 - z0, 1 - z0, 1 - z0))); }
      const c = MOV.car(l, i); if (up && ar && !k && !inside && d < r.L / 2) for (const g of c) { g.vy = height(g.x, g.z); put(tab(g) ? 'tabla' : 'cola', g.x, g.vy, g.z, v.a, 0, 0, .5, g.id, g.col); } if (!up || ar) continue; for (let s = k; s < c.length; s += sub) { const g = c[s], q = Math.ceil((c.length - k) / sub), j = (s - k) / sub, chairs = !floor && !inside && !(v.car2 && k), off = floor ? 0 : (j - (Math.round(K.cap / sub * (sub > 1 && K.cls == 'silla' ? sub : 1)) - 1) / 2) * GENTE_W, gy = floor ? height(x, z) + (l.t == 'cinta' ? .1 : 0) : y - 2.7 * KC; g.x = x; g.z = z; g.vy = gy; if (chairs) put(tab(g) ? 'sillaT' : 'sillaS', x + v.nx * off, gy, z + v.nz * off, a, 0, 0, .5 + .5 * Math.sin(clock * .8 + g.id), g.id, g.col); else if (floor) put(l.t == 'cinta' || !tab(g) ? 'cola' : 'tabla', x, gy, z, a, 0, -Math.atan2(r.path.cable(Math.min(1, f + .02)) - r.path.cable(Math.max(0, f - .02)), r.L * .04), .5, g.id, g.col); }
    }
    if (v.far) { v.car.count = nc1; v.far.count = nc2; v.far.instanceMatrix.needsUpdate = true; if (v.bub) v.bub.count = nc1; } if (v.car) v.car.instanceMatrix.needsUpdate = true; if (v.car2) v.car2.instanceMatrix.needsUpdate = true;
  }
  for (const g of MOV.gente) { const y = g.vy = height(g.x, g.z), st = g.pose || g.st, on = st == 'ski' || st == 'queue' || st == 'hurt', w = st == 'walk'; if (!w && !on) { put(st != 'espera' || !g.gear ? 'paseo' : tab(g) ? 'andaT' : 'andaS', g.x, y, g.z, g.dir, 0, 0, .5 + .12 * Math.sin(clock + g.id), g.id, g.col); continue; }
    if (w) put(g.family?.use==='sled'?'andaTrineo':!g.gear ? 'paseo' : tab(g) ? 'andaT' : 'andaS', g.x, y + Math.abs(Math.sin(clock * 5.5 + g.id)) * .008, g.z, g.dir, 0, 0, .5 + .5 * Math.sin(clock * 5.5 + g.id), g.id, g.col);
    else if (st == 'ski') { const c = Math.cos(g.w), sn = Math.sin(g.dir), cs = Math.cos(g.dir), sl = Math.atan((height(g.x - sn * .3, g.z - cs * .3) - height(g.x + sn * .3, g.z + cs * .3)) / .6); put(g.family?.use==='sled'?'trineo':tab(g) ? 'tabla' : 'ski', g.x, y, g.z, g.dir, -Math.sin(g.w) * .0 + c * .2, sl, clamp(.5 - c * .62, 0, 1), g.id, g.col); }
    else put(st == 'queue' && S.snowAt(g.x,g.z)<5 ? (tab(g)?'andaT':'andaS') : tab(g) && st != 'queue' ? 'tabla' : 'cola', g.x, y, g.z, g.dir, g.st == 'hurt' ? 1.35 : 0, 0, .5 + .5 * Math.sin(clock * .4 + g.id * 2), g.id, g.col); }
  NOCHE.gente(put, clock); if (!V.ride) obras().gente(put, clock);
  for (const k in PM) for (const m of PM[k]) if (m.count) m.instanceMatrix.needsUpdate = m.geometry.attributes.look.needsUpdate = true;
  let c = 0, b = 0; nCar = 0; carB.count = 0; for (const t in carP) carP[t].count = 0; for (const q of MOV.coches) { if (S.VIA.dentro(q.x, q.z)) continue; const e = [Math.sin(q.dir), Math.cos(q.dir)], y = height(q.x, q.z), t = -Math.atan2(height(q.x + e[0] * .5, q.z + e[1] * .5) - height(q.x - e[0] * .5, q.z - e[1] * .5), 1); E.set(t, q.dir, 0, 'YXZ'); Q.setFromEuler(E); E.order = 'XYZ'; const side = q.st == 'park' || q.bus && q.st == 'stop' ? 0 : -q.lat, m = M4.compose(P3.set(q.x + e[1] * side, y + .05, q.z - e[0] * side), Q, S3.set(1, 1, 1)); SOMBRAS.vehiculo(m.elements[12], y, m.elements[14], q.dir, (q.bus ? 11 : 4.4) * KP, (q.bus ? 2.5 : 1.9) * KP, (q.bus ? 3 : 1.6) * KP); if (q.bus) { if (b < 8) buses.setMatrixAt(b++, m); } else if (c < MAXC) { c++; coche(m, q.col % 8, q.col, q.st == 'park'); } }
  for (const [x, z, a, k] of parked) if (c < MAXC) { SOMBRAS.vehiculo(x, height(x, z), z, a, 4.4 * KP, 1.9 * KP, 1.6 * KP); M4.compose(P3.set(x, height(x, z) + .04, z), Q.setFromAxisAngle(Y, a), S3.set(1, 1, 1)); c++; coche(M4, k, Math.round(Math.abs(x * 13 + z * 7)), 1); }
  carS.count = nCar; buses.count = b; for (const m of [carP.suv, carP.familiar, carP.furgo, carB, buses, carS]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  let n = 0; NOCHE.maquinas((x, z, dir, pit) => { if (n > 11) return; E.set(pit, dir, 0, 'YXZ'); Q.setFromEuler(E); E.order = 'XYZ'; SOMBRAS.vehiculo(x, height(x, z), z, dir, 6 * KP, 3.6 * KP, 2.8 * KP); cats.setMatrixAt(n++, M4.compose(P3.set(x, height(x, z), z), Q, S3.set(1, 1, 1))); });
  cats.count = n; cats.instanceMatrix.needsUpdate = true; SOMBRAS.acaba();
}

/* ---------- Cielo y luz ---------- */
const KEY = [ // hora, cénit, horizonte, sol, fuerza sol, fuerza cielo
  [0, '#050a16', '#111c30', '#8ea6d8', .34, .2], [6.6, '#0f1c38', '#3a3f58', '#c98f7a', .3, .3], [8.1, '#2d5288', '#cdbfb4', '#ffd9b8', 2.3, .66], [10, '#1f4f92', '#a9c4dc', '#fff3e2', 2.8, .8], [15, '#1f4f92', '#b2c9dd', '#fff0da', 2.8, .8], [17, '#28497c', '#d9ab82', '#ffb076', 2, .55], [18.5, '#141f42', '#7a5666', '#d98a74', .5, .32], [20, '#050a16', '#111c30', '#8ea6d8', .34, .2], [24, '#050a16', '#111c30', '#8ea6d8', .34, .2]];
const c1 = new T.Color(), c2 = new T.Color(), GREY = new T.Color('#a9b3bf'), GREYT = new T.Color('#79879a'), SD = new T.Vector3(); let shR = 0, lastSun = -9;
let ldt = 0; function light() {
  const G = S.G, h = G.sum ? 14 + Math.sin(clock * .05) : G.h % 24, k = KEY.findIndex(a => a[0] > h), a = KEY[k - 1], b = KEY[k], f = (h - a[0]) / (b[0] - a[0]), day = h > 7.5 && h < 18, fl = S.falling(), wx = G.sum ? 'sol' : G.fc[0]?.k, cl = G.sum ? .22 : wx == 'sol' ? .12 : wx == 'nubes' ? .6 : fl ? wx == 'ventisca' ? 1 : .88 : .55;
  V.cloud = (V.cloud ?? cl) + (cl - (V.cloud ?? cl)) * Math.min(1, ldt * .7); const q = V.cloud, dark = day ? 1 : .25, u = sky.material.uniforms;
  c1.set(a[1]).lerp(c2.set(b[1]), f).lerp(c2.copy(GREYT).multiplyScalar(dark), q * .75); u.a.value.copy(c1); c1.set(a[2]).lerp(c2.set(b[2]), f).lerp(c2.copy(GREY).multiplyScalar(dark), q * .7); u.b.value.copy(c1); u.cl.value = q; u.t.value = clock;
  scene.fog.color.copy(c1).convertSRGBToLinear(); AC.luz(u.a.value, u.b.value, !G.sum); scene.fog.density = .00034 + q * q * .0013;
  sun.color.copy(c1.set(a[3]).lerp(c2.set(b[3]), f)).convertSRGBToLinear(); u.s.value.copy(sun.color); const si = a[4] + (b[4] - a[4]) * f; sun.intensity = si * (1 - q * .78); hemi.intensity = (a[5] + (b[5] - a[5]) * f) * (1 + q * .55) * (V.ride ? .5 : 1.12);
  // el sol va por el sur: detrás de la montaña en estas caras norte, alto y rasante
  const ang = clamp((h - 8) / 10, 0, 1), az = -1.25 + ang * 2.5, el = (G.sum ? .75 : .34) + Math.sin(ang * Math.PI) * .4; SD.set(Math.sin(-az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * .45 + .18).normalize(); u.sd.value.copy(SD); u.si.value = day ? 1 - q * .85 : .1;
  const R = clamp(V.ride ? 20 : C.d * .95, 8, 300), tx = V.ride ? V.ride.x + Math.sin(V.ride.dir) * 9 : C.x, tz = V.ride ? V.ride.z + Math.cos(V.ride.dir) * 9 : C.z - (R > 120 ? 0 : C.d * .12);
  if (lastSun < -1 || !shR) { shR = 1; lastSun = ang; shadows(1); } SOMBRAS.sol(ldt, ang, R, tx, height(tx, tz), tz, SD, !!V.ride);
  nite = 1 - smooth((si - .5) / 1.1); V.nightSki.value = !G.sum && G.noc?.ski && G.h >= S.CLOSE && G.h < S.nightEnd + 1 ? nite : 0; AR.u.uGlow.value = (1 - nite) * .22; glow.color.set('#1b2730').lerp(c2.set('#c98f45'), nite).convertSRGBToLinear(); glow.emissive.set('#e09a45').convertSRGBToLinear(); glow.emissiveIntensity = nite * NOCHE.ventanas(); pools.opacity = nite * .5; hemi.groundColor.copy(c2.set(G.sum ? '#6f7d58' : '#a3aabb')).convertSRGBToLinear(); const lh = uSnow.uLH.value, sn = V.sf ? 1 - clamp(V.sf[clamp(Math.round((height(C.x, C.z) - lh.x) / (lh.y - lh.x) * 19), 0, 19) * 4] * 7, 0, 1) : 0; V.osc = (V.osc ?? sn) + (sn - (V.osc ?? sn)) * Math.min(1, ldt * .6); // de noche y sin nieve que refleje, la vista se adapta
  ren.toneMappingExposure = (V.ride ? .56 : .72) + nite * (.5 + V.osc * .75);
}

/* ---------- Cámara ---------- */
const C = V.cam = { x: 0, z: 30, d: 150, yaw: 0, pitch: .55, tx: 0, tz: 30, td: 150 };
V.extra = []; V.ground = (x, z) => S.height(x, z); V.near = on => { shR = 0; if (on && V.ride) V.peina(V.ride.p); }; V.posts = () => { const o = []; for (const k in liftV) if (liftV[k].tower) for (const t of liftV[k].tower.tw) o.push(t); return o; };
V.person = (k, fp) => { const m = new T.Mesh(GENTE.heroe(k, KP, fp), V.heroe); m.frustumCulled = false; m.receiveShadow = !fp; return m; };
V.fly = (x, z, d) => { C.tx = clamp(x, 20 - HALF, HALF - 20); C.tz = clamp(z, Z0 + 20, Z1 - 20); if (d) C.td = d; };
const gh = (x, z) => S.dentro(x, z) < 0 ? S.farH(x, z) : height(x, z);
function camera(dt) {
  if (V.ride) return BAJADA.camera(cam, dt, clock);
  const k0 = cam.aspect < .8 ? 54 : 38; if (cam.fov != k0) cam.fov = k0;
  const k = Math.min(1, dt * 7); C.x += (C.tx - C.x) * k; C.z += (C.tz - C.z) * k; C.d += (C.td - C.d) * k; const y = height(C.x, C.z), cp = Math.cos(C.pitch); C.gy = (C.gy ?? y) + (y - (C.gy ?? y)) * k;
  const x = C.x + Math.sin(C.yaw) * cp * C.d, z = C.z + Math.cos(C.yaw) * cp * C.d, h = Math.max(C.gy + Math.sin(C.pitch) * C.d, gh(x, z) + 1 + C.d * .05); cam.position.set(x, h, z); cam.near = clamp(C.d * .03, .12, 3); cam.updateProjectionMatrix(); cam.lookAt(C.x, C.gy + C.d * .012, C.z);
}
const rc = new T.Raycaster();
V.pick = (sx, sy) => {
  rc.setFromCamera({ x: sx / innerWidth * 2 - 1, y: 1 - sy / innerHeight * 2 }, cam); const o = rc.ray.origin, d = rc.ray.direction; let a = 0;
  for (let t = .5; t < 2200; t += Math.max(.25, t * .008)) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (S.dentro(x, z) < 0) { a = t; continue; } if (y < height(x, z)) { let b = t; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; o.y + d.y * m < height(o.x + d.x * m, o.z + d.z * m) ? b = m : a = m; } return [o.x + d.x * a, o.z + d.z * a]; } a = t; }
};
V.screen = (x, y, z) => { P3.set(x, y, z).project(cam); return P3.z > 1 ? null : [(P3.x + 1) / 2 * innerWidth, (1 - P3.y) / 2 * innerHeight]; };

/* ---------- Vistas previas ---------- */
let ghost, gkey, ribbon, rings = [], guide; const gm = new T.MeshBasicMaterial({ color: 0x1f9d55, transparent: true, opacity: .7, side: T.DoubleSide, depthTest: false, toneMapped: false });
V.ribbon = (pts, col, w = 2.6, widths) => { if (ribbon) { scene.remove(ribbon); ribbon.geometry.dispose(); ribbon = null; } if (!pts || pts.length < 2) return; const [v, ix] = strip(pts, -w / 2, w / 2, .15,i=>pisteWidth({widths},i)); gm.color.copy(lin(col)); ribbon = ribbonMesh(v, ix, gm); ribbon.renderOrder = 9; };
let cerco, cercoK = ''; const cercoM = new T.MeshBasicMaterial({ color: lin('#f0b23c'), transparent: true, opacity: .85, side: T.DoubleSide, depthTest: false, toneMapped: false });
V.cerco = (x, z, r) => { // hasta dónde llega un remonte que sale de aquí: una línea sobre el terreno
  const k = r ? [x.toFixed(1), z.toFixed(1), r].join() : ''; if (k == cercoK) return; cercoK = k; if (cerco) { scene.remove(cerco); cerco.geometry.dispose(); cerco = null; } if (!r) return;
  const n = clamp(Math.round(r * 1.5), 48, 360), v = [], ix = [], w = clamp(r * .013, .15, 3); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; for (const q of [r - w, r]) { const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; v.push(X, height(X, Z) + .15, Z); } if (i < n && S.dentro(x + Math.cos(a) * r, z + Math.sin(a) * r) > 0) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  cerco = ribbonMesh(v, ix, cercoM); cerco.renderOrder = 7; };
const ringMesh = (x, z, r, col) => { const p = [], ix = [], t = Math.max(.05, r * .014); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; for (const k of [r - t, r + t]) { const X = x + Math.cos(a) * k, Z = z + Math.sin(a) * k; p.push(X, height(X, Z) + .12, Z); } if (i < 64) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const m = ribbonMesh(p, ix, new T.MeshBasicMaterial({ color: lin(col), transparent: true, opacity: .9, side: T.DoubleSide, depthTest: false, toneMapped: false })); m.renderOrder = 8; return m; };
let gring; V.ghost = (t, x, z, a, ok) => {
  if (gring) { scene.remove(gring); gring.geometry.dispose(); gring = null; }
  if (gkey != t) { if (ghost) scene.remove(ghost); ghost = null; gkey = t; if (t) { ghost = building(t, true); scene.add(ghost); } }
  if (ghost && x != null) { ghost.position.set(x, height(x, z) + .03, z); ghost.rotation.y = a; gring = ringMesh(x, z, S.alcance({ t, lv: V.lvGhost || 1 }) || S.BLDS[t].r * 1.15, ok ? '#35c878' : '#e2434c'); }
};
// zonas de servicio: cada pista en verde donde llega alguien y en rojo donde no. La malla se hace una vez y al mover el edificio solo cambian los colores
let zona = null; const zonaMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .85, side: T.DoubleSide, depthTest: false, toneMapped: false }), ZC = ['#e2434c', '#35c878', '#b6f5cf'].map(c => lin(c).clone());
V.zonas = (t, casas = [], nuevo) => {
  const fuera = () => { if (!zona) return; scene.remove(zona.m); zona.m.geometry.dispose(); for (const r of zona.r) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); } zona = null; }; if (!t) return fuera();
  const l = S.PER.abiertas(), key = [t, S.R.graph, ...l.map(p => p.id), ...casas.map(b => [b.id, b.lv, b.x, b.z])].join();
  if (!zona || zona.key != key) { fuera(); const v = [], ix = [], c = []; for (const p of l) { const q = p.pts.filter((_, i) => i % 3 == 0 || i == p.pts.length - 1), her = p.her?.includes(t) && casas.length; q.forEach((a, i) => { const f = q[Math.max(0, i - 1)], g = q[Math.min(q.length - 1, i + 1)], d = dist(...f, ...g) || 1, k = v.length / 3; for (const o of [-2.1, 2.1]) { const x = a[0] - (g[1] - f[1]) / d * o, z = a[1] + (g[0] - f[0]) / d * o; v.push(x, height(x, z) + .2, z); } if (i) ix.push(k - 2, k - 1, k, k - 1, k + 1, k); c.push([a[0], a[1], her || casas.some(b => dist(a[0], a[1], b.x, b.z) < S.alcance(b)) ? 1 : 0]); }); }
    const m = ribbonMesh(v, ix, zonaMat); m.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(v.length), 3)); m.renderOrder = 6; zona = { key, m, c, r: casas.map(b => ringMesh(b.x, b.z, S.alcance(b), '#d9e4ec')) }; for (const r of zona.r) r.material.opacity = .55; }
  zonaMat.opacity = clamp(C.td / 260, .35, .85); const a = zona.m.geometry.attributes.color, R2 = nuevo && S.alcance(nuevo); zona.c.forEach(([x, z, si], i) => { const q = ZC[si ? 1 : nuevo && dist(x, z, nuevo.x, nuevo.z) < R2 ? 2 : 0]; for (const k of [i * 2, i * 2 + 1]) a.setXYZ(k, q.r, q.g, q.b); }); a.needsUpdate = true;
};
V.rings = list => { for (const r of rings) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); } rings = (list || []).map(q => ringMesh(...q)); };
V.guide = on => { if (guide) { scene.remove(guide); guide.geometry.dispose(); guide = null; } if (!on) return; const p = []; for (const q of S.MAP.real) { if (S.G.lifts.some(l => l.name == q[0])) continue; const n = 40; for (let i = 0; i < n; i++) for (const f of [(i + .15) / n, (i + .75) / n]) { const x = q[2] + (q[4] - q[2]) * f, z = q[3] + (q[5] - q[3]) * f; p.push(x, height(x, z) + 1.2, z); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); guide = new T.LineSegments(g, new T.LineBasicMaterial({ color: lin('#f0b23c'), depthTest: false, transparent: true, fog: false, toneMapped: false })); guide.renderOrder = 7; guide.frustumCulled = false; scene.add(guide); };

// fotos del catálogo: se hacen con los mismos modelos del juego
const shots = {}; V.thumb = (t, big, n) => { const id = t + (big || '') + (n > 1 ? '#' + n : '');
  if (shots[id]) return shots[id]; const L = S.LIFTS[t], W = big ? 680 : 184, HH = big ? 340 : 168, E = Math.min(big ? 1 : 1.5, ren.domElement.width / W, ren.domElement.height / HH), sc = new T.Scene(), m = new T.Group(), c2 = document.createElement('canvas'); c2.width = W; c2.height = HH; sc.background = lin('#b9cfe2');
  const car = L && CAR[t] && L.cls != 'suelo'; if (car) { const g = new T.Mesh(geo(CAR[t](), KC), metal); m.add(g); if (t == 'burbuja') m.add(new T.Mesh(RM.bubble(8).scale(KC, KC, KC).translate(0, -2.45 * KC, -.02 * KC), bubMat)); } else m.add(L ? mesh(station(t, true), t == 'funicular' ? .3 : KC, metal) : building(t, true, defB(t, n)));
  sc.add(m); const bx = new T.Box3().setFromObject(m), o = bx.getCenter(new T.Vector3()), z = bx.getSize(new T.Vector3()), r = Math.max(z.y * 1.05, Math.hypot(z.x, z.z) * .8), k = new T.PerspectiveCamera(26, W / HH, .01, 200), d = r / 2 / Math.tan(.2269) * 1.12; k.position.set(o.x + d * .56, o.y + d * .3, o.z + d * .78); k.lookAt(o);
  if (!car) { const f = new T.Mesh(new T.CircleGeometry(r * 9, 40), new T.MeshStandardMaterial({ color: lin('#dfe8f0'), roughness: 1 })); f.rotation.x = -Math.PI / 2; f.position.y = .01; sc.add(f); sc.fog = new T.Fog(sc.background, d * 1.6, d * 4); }
  const s = new T.DirectionalLight(0xfff1dc, 2.6); s.position.set(3, 4, 2.5); sc.add(s, new T.HemisphereLight(lin('#c4dbf6'), lin('#8d98a6'), 1.1));
  const pr = ren.getPixelRatio(), ex = ren.toneMappingExposure, au = ren.shadowMap.autoUpdate; ren.toneMappingExposure = 1; const v = ren.getViewport(new T.Vector4()); ren.setViewport(0, 0, W * E / pr, HH * E / pr); ren.setScissor(0, 0, W * E / pr, HH * E / pr); ren.setScissorTest(true); ren.render(sc, k); const D = ren.domElement; c2.getContext('2d').drawImage(D, 0, D.height - HH * E, W * E, HH * E, 0, 0, W, HH); ren.setScissorTest(false); ren.setViewport(v); ren.toneMappingExposure = ex; ren.shadowMap.autoUpdate = au;
  V.dirty = true; return shots[id] = c2.toDataURL('image/jpeg', .86);
};

/* ---------- Pueblo ---------- */
let banks, lamps = [], smokes = [], signTex, pools;
const vx = x => (x + 50) / 96 * VS, vz = z => (z - 78) / 96 * VS;
function paintVillage() { // calles, aceras, plaza y señales pintadas a buena resolución
  const c = vctx, u = VS / 96, R = (() => { let k = 3; return () => rnd(k++); })(); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, VS, VS); c.lineCap = 'butt'; c.lineJoin = 'round';
  const line = (pts, w, col, dash) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(vx(p[0]), vz(p[1])) : c.moveTo(vx(p[0]), vz(p[1]))); c.strokeStyle = col; c.lineWidth = w * u; c.setLineDash((dash || []).map(d => d * u)); c.stroke(); c.setLineDash([]); };
  const rect = (x, z, w, h, col) => { c.fillStyle = col; c.fillRect(vx(x), vz(z), w * u, h * u); };
  const via = (st, a = st.a, b = st.b) => Array.from({ length: Math.ceil(b - a) + 1 }, (_, i) => [Math.min(b, a + i), st.at(Math.min(b, a + i))]), CA = via(S.CALLE), AT = via(S.ATRAS), main = S.ROAD.filter(q => q[1] < 176), town = main.filter(q => q[1] < 120), sts = [[CA, 1.9], [AT, 1.5]];
  const pave = (x, z, w, h, s, a, b) => { rect(x, z, w, h, a); for (let j = 0; j < h / s; j++) for (let i = -1; i < w / s; i++) { const X = Math.max(x, x + (i + (j % 2) * .5) * s), W = Math.min(x + w, x + (i + 1 + (j % 2) * .5) * s) - X - .025; if (W > 0) { const t = R(); c.fillStyle = t < .5 ? `rgba(40,34,28,${.05 + t * .28})` : `rgba(235,226,210,${(t - .5) * .34})`; c.fillRect(vx(X), vz(z + j * s), W * u, (s - .025) * u); } } };
  line(main, 1.95, '#4d4f52'); for (const q of S.CAM.desvios()) { line(q, 1.7, '#7f7a72'); line(q, 1.36, '#4b4d50'); } // desvíos a los aparcamientos for (const [x, z, a, k, e] of S.DECOR) if (k != 'iglesia') { const s = Math.sin(a), q = Math.cos(a); line([[x + s * .9, z + q * .9], [x + s * 2.1, z + q * 2.1], [x + s * 2.9, z + q * 2.9]], .75, '#8a8073'); }
  for (const [p, w] of sts) line(p, w + 1.25, '#7f7a72'); line(town, 2.9, '#7f7a72');
  // plaza, atrio de la iglesia y paso hacia la nieve
  pave(-14, 90.6, 31, 5.5, .42, '#8a8073'); pave(-28, 99.3, 7.2, 7.6, .4, '#83796c'); pave(1, 86.6, 9, 4, .42, '#8a8073');
  c.strokeStyle = 'rgba(60,52,44,.5)'; c.lineWidth = .07 * u; for (const q of [2.2, 1.7, 1.2]) { c.beginPath(); c.arc(vx(2), vz(93.2), q * u, 0, 7); c.stroke(); }
  for (const [p, w] of sts) { line(p, w + .12, '#a39d92'); line(p, w, '#45474a'); } line(town, 2.02, '#a39d92'); line(town, 1.9, '#45474a'); for (const [p, w] of sts) line(p, w - .02, '#45474a');
  // losas de las aceras
  c.fillStyle = 'rgba(40,36,30,.35)'; for (const [st, w] of [[S.CALLE, 1.9], [S.ATRAS, 1.5]]) for (let x = st.a; x < st.b; x += .5) for (const s of [-1, 1]) if (Math.abs(x + 5) > 2.4) c.fillRect(vx(x), vz(st.at(x) + s * (w / 2 + .32)) - .28 * u, .03 * u, .56 * u);
  line(main.filter(q => q[1] > 99), .055, 'rgba(228,228,222,.85)', [.9, .8]); for (const [x0, x1] of [[S.CALLE.a, -9.5], [1, S.CALLE.b]]) line(via(S.CALLE, x0, x1), .055, 'rgba(228,228,222,.85)', [.9, .8]);
  for (const s of [-1, 1]) line(main.map((q, i) => { const a = main[Math.max(0, i - 1)], b = main[Math.min(main.length - 1, i + 1)], l = dist(...a, ...b) || 1; return [q[0] + (b[1] - a[1]) / l * s * .82, q[1] - (b[0] - a[0]) / l * s * .82]; }).filter((_, i) => main[i][1] > 119), .05, 'rgba(228,228,222,.7)');
  for (const x of [-9, 2.6, 19.5]) for (let i = 0; i < 6; i++) rect(x, S.CALLE.at(x) - .86 + i * .3, .85, .16, 'rgba(232,232,226,.88)'); for (let i = 0; i < 6; i++) rect(-6.1 + i * .3, 101.6, .16, .85, 'rgba(232,232,226,.88)');
  // parada de autobús y plazas de aparcamiento en la calle
  c.fillStyle = 'rgba(214,178,70,.75)'; c.font = `600 ${.5 * u}px Archivo,Arial`; c.textAlign = 'center'; c.save(); c.translate(vx(-1.6), vz(96.45)); c.fillText('BUS', 0, .18 * u); c.restore(); c.strokeStyle = 'rgba(214,178,70,.7)'; c.lineWidth = .05 * u; c.strokeRect(vx(-3.2), vz(96.12), 3.3 * u, .75 * u);
  // aparcamiento
  const L = S.LOT; rect(L.x - 4.6, L.z - 2.15, 9.2, 4.3, '#4b4d50'); rect(L.x + 3.8, L.z - .75, 6, 1.5, '#4b4d50'); for (let i = 0; i <= 12; i++) for (const s of [1, -1]) rect(L.x + (i - 6) * .63 - .025, L.z + s * 1.25 - .6, .05, 1.2, 'rgba(226,228,226,.85)');
  c.fillStyle = 'rgba(226,228,226,.6)'; for (const x of [-2.4, 1.4]) { c.beginPath(); c.moveTo(vx(L.x + x), vz(L.z)); c.lineTo(vx(L.x + x + .7), vz(L.z - .16)); c.lineTo(vx(L.x + x + .7), vz(L.z + .16)); c.fill(); }
  c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 900; i++) { const q = R(), x = R() * VS, y = R() * VS * .5, w = (.2 + R() * 1.4) * u; const g = c.createRadialGradient(x, y, 0, x, y, w); g.addColorStop(0, q < .6 ? 'rgba(18,18,20,.16)' : 'rgba(210,205,196,.1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - w, y - w, w * 2, w * 2); }
  c.globalCompositeOperation = 'source-over'; vilT.needsUpdate = true;
}
const VK = {
  casa: i => house(8.8, 8.2, i % 3 ? 7.8 : 5.4, { up: WALL[i % 7], shut: SHUT[i % 5], side: i % 2, k: i, pitch: .4, gab: i % 3 ? TIMBER : 0 }),
  tienda: i => house(10, 8.6, 8.4, { up: WALL[(i + 2) % 4], shop: 1, shut: SHUT[(i + 1) % 5], side: 1, k: 0, awn: ['#6e2f2b', '#2f4a3b', '#2d425a', '#8a6b34'][i % 4], pitch: .38 }),
  bloque: i => house(13.6, 8.6, 13.6, { up: WALL[(i * 3) % 4], side: 1, shut: SHUT[(i + 3) % 5], k: i, pitch: .36, shop: i % 2, awn: '#3b3a37' }),
  torre: i => house(11.6, 8.6, 11, { up: i % 2 ? TIMBER : WALL[1], base: STONE, shut: SHUT[i % 5], k: 1, pitch: .44, gab: TIMBER2 }),
  borda: i => house(7.4, 7.2, 4.8, { up: STONE, base: STONE, balcony: 0, shut: SHUT[(i + 2) % 5], gab: TIMBER, pitch: .5, side: i % 2, dorm: 0 }),
  iglesia: () => { const a = house(6.6, 12.5, 5.6, { up: STONE, balcony: 0, pitch: .5, dorm: 0 }), p = a[0].filter(q => !(q[1] == STONE2 && q[2][1] > 6) && !SHUT.includes(q[1]) && !(q[1] == SLATE && q[3][1] == .1) && !(q[1] == SNOW && q[3][1] == .12)), w = []; const T1 = [-5.2, 0, 2.6];
    p.push(['box', STONE, [T1[0], 9.6, T1[2]], [4.3, 20, 4.3]], ['pyr', SLATE, [T1[0], 21.4, T1[2]], [5.4, 3.8, 5.4]], ['pyr', SNOW, [T1[0], 21.65, T1[2]], [5.1, 3.6, 5.1]], ['cyl', STEEL, [T1[0], 24, T1[2]], [.09, 1.9, .09]], ['box', STEEL, [T1[0], 24.2, T1[2]], [.8, .09, .09]], ['cyl', STONE, [0, 2.2, -6.4], [5.4, 5, 5.4]], ['cone', SLATE, [0, 5.6, -6.4], [6.2, 2, 6.2]]);
    for (let f = 0; f < 4; f++) { const y = 7.2 + f * 3.1; p.push(['box', '#9a9083', [T1[0], y - 1.35, T1[2]], [4.55, .22, 4.55]]); for (const [dx, dz, s] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) for (const o of f ? [-.75, .75] : [0]) { const X = T1[0] + dx * 2.16 + (s ? 0 : o), Z = T1[2] + dz * 2.16 + (s ? o : 0); p.push(['box', '#17140f', [X, y, Z], s ? [.06, 1.3, .8] : [.8, 1.3, .06]], ['cyl', '#17140f', [X, y + .65, Z], [.8, .06, .8], s ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]]); } }
    const o = [p, a[1].slice(0, 5)]; return o; }
};
// Las casas del pueblo van juntas en muy pocas mallas; se separan solo por la altura de su suelo
function casas() {
  const gr = {}, m4 = new T.Matrix4(), une = (l, mat, y, sh) => { let n = 0; for (const g of l) n += g.attributes.position.count; const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'mt']) { const a = l[0].attributes[k]; if (!a) continue; const v = new Float32Array(n * a.itemSize); let i = 0; for (const g of l) { v.set(g.attributes[k].array, i); i += g.attributes[k].array.length; g.deleteAttribute(k); } o.setAttribute(k, new T.BufferAttribute(v, a.itemSize)); } const m = new T.Mesh(o, mat); m.position.y = y; m.castShadow = m.receiveShadow = !!sh; decor.add(m); };
  for (const d of S.DECOR) { const [x, z, a, k, e = 1] = d, i = S.CASAS.indexOf(d), def = VK[k](i), y = height(x, z), q = Math.round((y - S.H0) / 1.2) * 1.2 + S.H0, g = gr[q.toFixed(1)] = gr[q.toFixed(1)] || { y: q, p: [], w: [] };
    m4.compose(new T.Vector3(x, y - q, z), new T.Quaternion().setFromAxisAngle(Y, a), new T.Vector3(e, e * (.92 + rnd(i * 3.7) * .2), e * (.95 + rnd(i * 5.1) * .12))); g.p.push(geo(def[0], KB).applyMatrix4(m4)); if (def[1].length) g.w.push(winGeo(def[1], KB).applyMatrix4(m4));
    if (def.smoke && i % 5 < 3) { const [u, v, w] = def.smoke.map(q => q * KB), c = Math.cos(a), s = Math.sin(a); smokes.push([x + u * c + w * s, y + v, z - u * s + w * c]); } }
  for (const k in gr) { une(gr[k].p, matte, gr[k].y, 1); if (gr[k].w.length) une(gr[k].w, glow, gr[k].y); }
}
// Solares libres: estacas con cuerda y un cartel junto a la calle
let plotM, plotK; function solares() {
  const l = S.solares().filter(s => s.ok), k = S.pueblo + '|' + l.map(s => s.i); if (k == plotK && plotM) return; plotK = k; if (plotM) { scene.remove(plotM); plotM.geometry.dispose(); plotM = null; } const p = [];
  for (const s of l) { const r = s.r - .15, c = Math.cos(s.a), q = Math.sin(s.a), en = (u, v) => [s.cx + u * c + v * q, s.cz - u * q + v * c], C4 = [[-r, r], [-r, -r - s.f], [r, -r - s.f], [r, r]].map(o => en(...o));
    C4.forEach(([x, z], i) => { const y = height(x, z); p.push(['cyl', TIMBER2, [x, y + .27, z], [.09, .6, .09]], ['cyl', '#b5532f', [x, y + .52, z], [.1, .1, .1]]); if (i < 3) { const [X, Z] = C4[i + 1], Y1 = height(X, Z), L = dist(x, z, X, Z); p.push(['box', '#cfc7b4', [(x + X) / 2, (y + Y1) / 2 + .44, (z + Z) / 2], [.025, .025, L], [0, Math.atan2(X - x, Z - z), 0]]); } });
    const [x, z] = en(r * .62, r), y = height(x, z); p.push(['box', TIMBER, [x, y + .35, z], [.07, .7, .07], [0, s.a, 0]], ['box', TIMBER2, [x, y + .68, z], [.9, .44, .06], [0, s.a, 0]], ['box', '#e4ddcb', [x + q * .035, y + .68, z + c * .035], [.76, .3, .02], [0, s.a, 0]]); }
  if (p.length) { plotM = mesh(p, 1); scene.add(plotM); }
}
// Al elegir un edificio se marcan los solares: en ámbar donde cabe y, con una línea tenue, los que aún no se abren o se quedan pequeños
let marcaM; const marcaMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .92, side: T.DoubleSide, depthTest: false, toneMapped: false }), rellMat = new T.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: .42, side: T.DoubleSide, depthTest: false, toneMapped: false });
V.solares = list => {
  if (marcaM) { scene.remove(marcaM); marcaM.traverse(m => m.geometry && m.geometry.dispose()); marcaM = null; } const l = (list || []).filter(s => !s.b); if (!l.length) return; const v = [], c = [], ix = [], f = [], fx = [];
  for (const s of l) { const co = Math.cos(s.a), si = Math.sin(s.a), R = s.r, P = [], w = s.ok ? .11 : .05, q = lin(s.ok ? '#ffd27a' : '#c9d2da'); for (const [a, b, t0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 5; k++) { const t = (t0 + k / 5) * Math.PI / 2; P.push([a * (R - .7) + Math.cos(t) * .7, b * (R - .7) + Math.sin(t) * .7 - (b < 0 ? s.f : 0)]); }
    const D = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.max(1, Math.round(dist(...a, ...b) / 1)); for (let k = 0; k < n; k++) D.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); const en = (u, z, h) => { const X = s.cx + u * co + z * si, Z = s.cz - u * si + z * co; return [X, height(X, Z) + h, Z]; }, o = v.length / 3;
    D.forEach(([u, z], i) => { for (const m of [1 - w / R, 1 + w / R]) { v.push(...en(u * m, z * m, .14)); c.push(q.r, q.g, q.b); } const j = o + i * 2, n = o + (i + 1) % D.length * 2; ix.push(j, j + 1, n, j + 1, n + 1, n); }); if (s.ok) { const o = f.length / 3; f.push(...en(0, -s.f / 2, .12)); D.forEach(([u, z], i) => { f.push(...en(u, z, .12)); fx.push(o, o + 1 + i, o + 1 + (i + 1) % D.length); }); } }
  marcaM = new T.Group(); const add = (v, ix, mat, o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); if (o == 7) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.renderOrder = o; m.frustumCulled = false; marcaM.add(m); }; if (f.length) add(f, fx, rellMat, 6); add(v, ix, marcaMat, 7); scene.add(marcaM);
};
function village() {
  decor = new T.Group(); smokes = []; lamps = []; const H = (x, z) => height(x, z), pr = [];
  casas();
  const put = (x, z, list, a = 0) => { const c = Math.cos(a), s = Math.sin(a), y = H(x, z); for (const q of list) pr.push([q[0], q[1], [x + (q[2][0] * c + q[2][2] * s) * KB, y + q[2][1] * KB, z + (-q[2][0] * s + q[2][2] * c) * KB], q[3].map(v => v * KB), [(q[4] || [0, 0, 0])[0], (q[4] || [0, 0, 0])[1] + a, (q[4] || [0, 0, 0])[2]]]); };
  const IRON = '#23262a', desv = S.CAM.desvios(), libre = (x, z, r) => !desv.some(p => p.some((q, i) => i && S.segDist(x, z, ...p[i - 1], ...q) < r)), lamp = (x, z) => { if (!libre(x, z, .95)) return; put(x, z, [['cyl', IRON, [0, .3, 0], [.34, .6, .34]], ['cyl', IRON, [0, 2.1, 0], [.12, 4, .12]], ['box', IRON, [0, 4.15, 0], [.5, .1, .5]], ['box', '#ffe3ae', [0, 4.45, 0], [.34, .5, .34]], ['pyr', IRON, [0, 4.85, 0], [.62, .35, .62]]]); lamps.push([x, H(x, z) + 4.45 * KB, z]); };
  const bench = (x, z, a) => put(x, z, [['box', TIMBER2, [0, .5, 0], [2, .1, .55]], ['box', TIMBER2, [0, .95, -.25], [2, .4, .08]], ['box', IRON, [-.8, .25, 0], [.1, .5, .5]], ['box', IRON, [.8, .25, 0], [.1, .5, .5]]], a);
  const rack = (x, z, a) => put(x, z, [['box', TIMBER, [0, 1.05, 0], [4, .12, .3]], ['box', TIMBER, [-1.9, .5, 0], [.14, 1, .5]], ['box', TIMBER, [1.9, .5, 0], [.14, 1, .5]], ...Array.from({ length: 9 }, (_, i) => ['box', ['#99332f', '#2f4a63', '#c8c4ba', '#33363b', '#b08a3a', '#4f6b58'][(i * 5 + (x | 0)) % 6 & 7] || '#555', [-1.6 + i * .4, 1, .12], [.1, 1.8, .06], [-.16, 0, 0]])], a);
  const wall = (x0, z0, x1, z1) => { const L = dist(x0, z0, x1, z1), n = Math.ceil(L / 1.2), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; put(x, z, [['box', STONE2, [0, .3, 0], [.55, 1.5, L / n / KB + .05]], ['box', SNOW, [0, 1.1, 0], [.62, .16, L / n / KB + .05]]], a); } };
  for (let x = -40; x < 38; x += 6.2) if (Math.abs(x + 4.5) > 2.6) { lamp(x, S.CALLE.at(x) + 1.35); lamp(x + 3, S.CALLE.at(x + 3) - 1.28); } for (let x = -39; x < 36; x += 7) if (S.roadD(x, S.ATRAS.at(x) + 1) > 2) lamp(x, S.ATRAS.at(x) + 1.1); for (let z = 100; z < 130; z += 6) { const q = S.ROAD.find(q => q[1] <= z); if (q) lamp(q[0] + 1.35, z); } lamp(-19.6, 104); lamp(-14.5, 101.5); lamp(-10, 106.6);
  // plaza: fuente, bancos, portaesquís, marquesina, mapa de pistas y banderas
  put(2, 93.2, [['disc', STONE, [0, .4, 0], [6.4, .9, 6.4]], ['disc', '#a9c3cf', [0, .87, 0], [5.6, .05, 5.6]], ['tap', STONE, [0, 1.3, 0], [1, 1.9, 1]], ['disc', STONE, [0, 2.2, 0], [2.4, .25, 2.4]], ['mound', SNOW, [0, 2.3, 0], [2.1, .7, 2.1]]]);
  bench(-1.6, 92, .5); bench(5.4, 92.6, -.4); bench(-5.4, 94.9, Math.PI); bench(-10.8, 94.9, Math.PI); bench(9.6, 95, Math.PI); rack(-1, 90.4, 0); rack(10.2, 90.4, 0); rack(12.2, 90.4, 0); rack(-4, 90.4, 0);
  put(1.4, 95.55, [['box', STONE, [0, .6, -.9], [5.2, 1.6, .2]], ['box', '#1b2329', [0, 1.9, -.9], [5, 1.1, .08]], ['box', TIMBER, [-2.5, 1.3, 0], [.18, 2.8, .18]], ['box', TIMBER, [2.5, 1.3, 0], [.18, 2.8, .18]], ['box', SLATE, [0, 2.85, -.2], [6, .16, 2.4], [.08, 0, 0]], ['box', SNOW, [0, 3, -.2], [5.8, .16, 2.3], [.08, 0, 0]], ['box', TIMBER2, [0, .5, -.6], [4.4, .1, .5]]]);
  for (let i = 0; i < 5; i++) put(12.6 + i * .9, 95.1, [['cyl', '#c9ccce', [0, 3.4, 0], [.1, 7, .1]], ['box', ['#8c1f27', '#d8d3c6', '#23415c', '#d8b04a', '#33553f'][i], [.72, 5.9, 0], [1.4, 1.8, .04], [0, .15 * (i % 3), 0]]]);
  // iglesia: muro y cipreses; valla de la pista; contenedores; montones de nieve de la quitanieves
  wall(-28.3, 99.8, -28.3, 106.8); wall(-20.6, 101.6, -20.6, 106.8); for (const x of S.CAM.valla()) put(x, 87.6 + Math.sin(x) * .05, [['cyl', TIMBER, [0, .6, 0], [.13, 1.3, .13]], ['box', TIMBER2, [1.75, .85, 0], [3.5, .13, .07]], ['box', TIMBER2, [1.75, .45, 0], [3.5, .13, .07]]]);
  for (const [x, z] of [[-9.9, 101.6], [-9.9, 102.4], [24, S.CALLE.at(24) + 1.4], [-34, S.CALLE.at(-34) + 1.4]]) put(x, z, [['box', x % 1 ? '#2f4a3b' : '#39434d', [0, .65, 0], [1.5, 1.3, 1.1]], ['box', IRON, [0, 1.35, 0], [1.6, .12, 1.2]]]);
  for (const x of [-7.4, 9.5]) put(x, 98.3, [['cyl', STEEL, [0, 1.4, 0], [.08, 2.8, .08]], ['box', '#1f4f8f', [0, 2.6, .05], [.7, .7, .05]]]); put(-8.9, 105.9, [['cyl', STEEL, [0, 1.5, 0], [.1, 3, .1]], ['box', '#1f4f8f', [0, 2.9, .05], [1, 1, .05]]]);
  // árboles de Navidad y pórtico de entrada
  const gi = S.ROAD.findIndex(q => q[1] < 117.5), ga = S.ROAD[gi - 1], gb = S.ROAD[gi], gr = Math.atan2(gb[0] - ga[0], gb[1] - ga[1]); put(gb[0], gb[1], [...[-1, 1].flatMap(s => [['box', STONE, [s * 4.6, 1.4, 0], [1.4, 3.6, 1.4]], ['box', TIMBER, [s * 4.6, 4.2, 0], [.5, 3, .5]], ['box', TIMBER, [s * 3.7, 4.9, 0], [.3, 1.9, .3], [0, 0, -s * .8]]]), ['box', TIMBER, [0, 5.6, 0], [11.5, .5, .5]], ['box', TIMBER2, [0, 6.9, 0], [8.6, 1.9, .3]], ['roof', SLATE, [0, 7.9, 0], [2.2, 1.1, 10.4], [0, Math.PI / 2, 0]], ['roof', SNOW, [0, 8.1, 0], [2, 1.1, 10.2], [0, Math.PI / 2, 0]]], gr);
  if (!signTex) { const c = document.createElement('canvas'); c.width = 1024; c.height = 208; signTex = new T.CanvasTexture(c); signTex.encoding = T.sRGBEncoding; signTex.anisotropy = 8; signTex.ctx = c.getContext('2d'); }
  const sm = new T.MeshStandardMaterial({ map: signTex, roughness: .8 }); for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(8.2 * KB, 1.66 * KB), sm); m.position.set(gb[0] + Math.sin(gr) * .06 * s, H(...gb) + 6.9 * KB, gb[1] + Math.cos(gr) * .06 * s); m.rotation.y = gr + (s < 0 ? Math.PI : 0); decor.add(m); }
  if (S.G.vil > 1) { // pista de hielo y mercadillo
    put(-7.8, 88.4, [['box', '#c9dbe4', [0, .12, 0], [15, .16, 9]], ...[-1, 1].flatMap(s => [['box', TIMBER2, [0, .6, s * 4.6], [15.4, .9, .16]], ['box', TIMBER2, [s * 7.6, .6, 0], [.16, .9, 9.2]]])]);
    for (let i = 0; i < 6; i++) { const x = 11.5 + i * 1.45; put(x, 93, [['box', TIMBER2, [0, .9, 0], [3.2, 1.6, 2.2]], ['box', TIMBER, [-1.5, 2.1, 1], [.14, 1.4, .14]], ['box', TIMBER, [1.5, 2.1, 1], [.14, 1.4, .14]], ['box', '#ffdf9e', [0, 2.1, -.9], [2.9, 1, .1]], ['roof', ['#7a2c2c', '#e2dccd', '#2f4a3b'][i % 3], [0, 2.8, 0], [3.9, 1.7, 3]], ['roof', SNOW, [0, 3, 0], [3.5, 1.5, 2.7]]]); lamps.push([x, H(x, 93) + .8, 93.2]); } }
  if (S.G.vil > 2) for (let x = -38; x < 36; x += 6.2) if (Math.abs(x + 4.5) > 3) { const cz = S.CALLE.at(x) - 97, y0 = H(x, 97 + cz) + 1.95; for (let k = 0; k <= 9; k++) { const f = k / 9, z = 95.8 + cz + f * 2.5, y = y0 - Math.sin(f * Math.PI) * .32; pr.push(['ball', '#ffdf9e', [x, y, z], [.05, .05, .05]]); if (k % 3 == 1) lamps.push([x, y, z, .35]); } }
  // coches de los vecinos
  parked = []; for (let i = 0, x = S.ATRAS.a + 2; x < S.ATRAS.b - 1; x += 1.5 + rnd(i) * 2.4, i++) if (S.roadD(x, S.ATRAS.at(x)) > 3 && rnd(i + 30) < .75) parked.push([x, S.ATRAS.at(x) + (i % 2 ? .52 : -.52), (i % 2 ? Math.PI / 2 : -Math.PI / 2) - Math.atan(S.ATRAS.dir(x)), i * 5 % 8]); for (const x of [8.5, 13, 15, 24, 26.4, 31, -31, -33.2, -38]) parked.push([x, S.CALLE.at(x) + .8, Math.PI / 2 - Math.atan(S.CALLE.dir(x)), Math.abs(x * 3 | 0) % 8]);
  decor.add(mesh(pr, 1)); scene.add(decor);
  // cordones de nieve apartada en los bordes
  const bk = [], bank = (x, z, w, h, a) => libre(x, z, 1 + w / 2) && bk.push(['mound', '#dfe6ee', [x, H(x, z) - .02, z], [w, h, w * (.45 + rnd(x + z) * .25)], [0, a, 0]]); let q = 0;
  for (const st of [S.CALLE, S.ATRAS]) for (let x = st.a; x < st.b; x += .75) for (const s of [-1, 1]) if (rnd(q++) < .72 && S.roadD(x, st.at(x) + s * 1.7) > 2 && !(st == S.CALLE && s < 0 && x > -15 && x < 18) && !(x > -19.5 && x < -9.8 && s > 0 && st == S.CALLE)) bank(x + rnd(q) * .4, st.at(x) + s * (st == S.CALLE ? 1.78 : 1.6), .7 + rnd(q + 3) * .8, .22 + rnd(q + 7) * .3, rnd(q) * .5 - Math.atan(st.dir(x)));
  S.ROAD.forEach((p, i) => { if (i && p[1] > 111 && p[1] < 176) { const b = S.ROAD[i - 1], a = Math.atan2(p[0] - b[0], p[1] - b[1]); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const f = k / 4, o = s * 1.32; bank(b[0] + (p[0] - b[0]) * f + Math.cos(a) * o, b[1] + (p[1] - b[1]) * f - Math.sin(a) * o, .9 + rnd(q++) * .5, .28 + rnd(q) * .25, a + Math.PI / 2); } } });
  for (const [x, z, w] of [[-19.7, 102.4, 1.3], [-18.9, 106.7, 1.5], [-9.4, 106.8, 1.2], [18, 95.5, 1.1]]) bank(x, z, w, w * .4, x);
  banks = new T.Mesh(geo(bk, 1), solid(.7, 0, .3)); banks.castShadow = banks.receiveShadow = true; scene.add(banks);
  // charcos de luz de las farolas
  if (!pools) pools = new T.MeshBasicMaterial({ color: lin('#ffb968'), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, map: dotTex, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const v = [], uv = [], ix = []; for (const [x, , z, k] of lamps) if (!k) { const n = v.length / 3, R = 2.3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.push(x + a * R, H(x + a * R, z + b * R) + .06, z + b * R); uv.push((a + 1) / 2, (b + 1) / 2); } ix.push(n, n + 2, n + 1, n, n + 3, n + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const pm = new T.Mesh(g, pools); pm.renderOrder = 3; decor.add(pm); decor.vil = S.G.vil + S.pueblo + cara; plotK = null;
}
let signN, caraK = -1, cara = ''; function signs() { solares(); if (S.CAM.mira() != caraK) { caraK = S.CAM.mira(); cara = S.CAM.cara(); } if (decor && decor.vil != S.G.vil + S.pueblo + cara) { paintVillage(); scene.remove(decor); scene.remove(banks); decor.traverse(k => k.geometry && k.geometry.dispose()); village(); signN = null; solares(); } if (signN == S.G.name || !signTex) return; signN = S.G.name; const c = signTex.ctx; c.fillStyle = '#4a3726'; c.fillRect(0, 0, 1024, 208); for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(0,0,0,${.08 + rnd(i) * .1})`; c.fillRect(0, i * 42, 1024, 38); } c.strokeStyle = '#d9c9a3'; c.lineWidth = 5; c.strokeRect(12, 12, 1000, 184); c.fillStyle = '#f0e4c6'; c.textAlign = 'center'; c.textBaseline = 'middle'; let z = 112; do { c.font = `600 ${z}px Archivo,Arial,sans-serif`; z -= 6; } while (c.measureText(signN).width > 930 && z > 30); c.fillText(signN, 512, 110); signTex.needsUpdate = true; }

/* ---------- Humo, cañones y halos ---------- */
let puffG, dotTex, gunL = [], gunMesh, skiLightMesh, skiLights = []; const PN = 2600;
function quads(n) { // cuadrados que miran a la cámara: humo, halos, nieve fabricada y copos
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('pos', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('dat', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = 0; return g;
}
function quadMesh(g) {
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { b: { value: 1 } }, vertexShader: 'attribute vec3 pos;attribute vec4 dat;varying vec4 v;varying vec2 q;void main(){v=dat;q=position.xy;vec4 p=modelViewMatrix*vec4(pos,1.);p.xy+=q*dat.x*.5;v.y*=smoothstep(.08,.5,-p.z)*mix(1.,smoothstep(1.,4.,-p.z),step(dat.x,.16)*step(.88,dat.y));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float b;varying vec4 v;varying vec2 q;void main(){float a=1.-smoothstep(0.,1.,length(q));a*=v.y*mix(1.,a,.5);vec3 c=v.z>.5?vec3(1.,.72,.36):vec3(v.w*b)*mix(vec3(1.),vec3(.93,.97,1.03),step(.1,v.z));gl_FragColor=vec4(c,a);}' }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m;
}
function puffInit() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dotTex = new T.CanvasTexture(c);
  puffG = quads(PN); V.puff = quadMesh(puffG);
}
function guns() { // cañones a lo largo de las pistas que los tienen
  if (gunMesh) { scene.remove(gunMesh); gunMesh.geometry.dispose(); } gunMesh = null; gunL = []; const pr = [];
  for (const p of enteras()) if (p.gun) for (let i = 3; i < p.pts.length - 2; i += 5) { const a = p.pts[i - 1], b = p.pts[i + 1], l = dist(...a, ...b) || 1, s = (i % 10 < 5 ? 1 : -1) * (1.85*pisteWidth(p,i)), x = p.pts[i][0] - (b[1] - a[1]) / l * s, z = p.pts[i][1] + (b[0] - a[0]) / l * s, y = height(x, z), an = Math.atan2(p.pts[i][0] - x, p.pts[i][1] - z); gunL.push([x, y + .85, z, Math.sin(an), Math.cos(an), [p.id], S.secIndex(p,i)]);
    pr.push(['cyl', STEEL, [x, y + .38, z], [.05, .85, .05]], ['cyl', p.gun == 2 ? '#a5402a' : '#c2a53a', [x, y + .85, z], [.26, .36, .26], [1.25, an, 0]], ['box', '#2b2f33', [x, y + .55, z], [.14, .2, .1], [0, an, 0]], ['box', '#39434d', [x, y + .06, z], [.3, .14, .3], [0, an, 0]]); }
  for (const b of S.G.blds) if (b.t == 'canon' && !b.ob) gunL.push([b.x,height(b.x,b.z)+.95,b.z,Math.sin(b.a||0),Math.cos(b.a||0),['b'+b.id]]);
  if (pr.length) { E.order = 'YXZ'; gunMesh = mesh(pr, 1, metal); E.order = 'XYZ'; scene.add(gunMesh); }
}
function nightLights(){
  if(skiLightMesh){scene.remove(skiLightMesh);skiLightMesh.geometry.dispose();skiLightMesh=null;}skiLights=[];const pr=[];
  for(const p of enteras())if(p.lit)for(let i=2;i<p.pts.length-1;i+=7){const a=p.pts[i-1],b=p.pts[i+1],len=dist(...a,...b)||1,o=(i%2?1:-1)*(2.25*pisteWidth(p,i)),x=p.pts[i][0]-(b[1]-a[1])/len*o,z=p.pts[i][1]+(b[0]-a[0])/len*o,y=height(x,z),an=Math.atan2(p.pts[i][0]-x,p.pts[i][1]-z);
    pr.push(['cyl',STEEL,[x,y+1.35,z],[.09,2.7,.09]],['box','#dce6ea',[x,y+2.7,z],[.43,.2,.24],[.24,an,0]]);skiLights.push([x,y+2.7,z,p.id,p.pts[i]]);
  }
  if(pr.length){skiLightMesh=mesh(pr,1,metal);scene.add(skiLightMesh);}
}
function puffs(dt) {
  const a = puffG.attributes.pos, d = puffG.attributes.dat, G = S.G, br = Math.max(.12, 1 - nite * .86); let n = 0; const add = (x, y, z, s, al, w, c) => { if (n < PN) { a.setXYZ(n, x, y, z); d.setXYZW(n++, s, al, w, c); } };
  if (C.d < 170) for (let i = 0; i < smokes.length; i++) { const [x, y, z] = smokes[i]; if (!G.sum) for (let k = 0; k < 7; k++) { const f = (clock * .11 + k / 7 + rnd(i)) % 1; add(x + f * 1.5 + Math.sin(f * 7 + i) * .12, y + f * 2.1, z + f * .3, .18 + f * .75, .6 * (1 - f) * Math.min(1, f * 9), 0, .82 * br); } }
  if (nite > .05) for (const [x, y, z, k] of lamps) add(x, y, z, (k || 1) * 1.15, nite * .62, 1, 1); if (nite > .05 && !G.sum && G.season) for (let i = 0; i < 46; i++) { const f = i / 46, r = (1 - f) * .95, q = i * 2.4; add(-8.2 + Math.cos(q) * r, height(-8.2, 93) + .45 + f * 2.9, 93 + Math.sin(q) * r, .26, nite * (.6 + .3 * Math.sin(clock * 2 + i)), 1, 1); }
  if (nite > .05 && !G.sum) NOCHE.luces(add, nite, clock, C.d); NOCHE.canones(add, gunL, nite, clock, br, C, cam);
  if(V.nightSki.value>.01)for(const [x,y,z,id,q] of skiLights)if(S.R.nightPistes?.has(id)){add(x,y,z,.85,.85*V.nightSki.value,0,1);add(q[0],height(...q)+.08,q[1],4.6,.24*V.nightSki.value,0,1);}
  if (!V.ride) obras().polvo(add, br); for (const f of V.extra) f(add, br);
  puffG.instanceCount = n; a.needsUpdate = d.needsUpdate = true;
}

/* ---------- Obras ---------- */
const CRANE = () => { const p = [['box', CONC, [0, .3, 0], [3, .8, 3]]], y = '#c79a2c'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(['box', y, [a * .55, 9, b * .55], [.14, 18, .14]]); for (let i = 0; i < 14; i++) p.push(['box', y, [0, 1 + i * 1.25, .55], [1.5, .1, .1], [0, 0, i % 2 ? .75 : -.75]], ['box', y, [.55, 1 + i * 1.25, 0], [.1, .1, 1.5], [i % 2 ? .75 : -.75, 0, 0]]); p.push(['box', y, [5.5, 18.6, 0], [17, .16, .7]], ['box', y, [4.5, 19.5, 0], [13, .1, .1]], ['box', CONC, [-3.4, 18, 0], [1.4, 1.6, 1.2]], ['box', '#e9e6dc', [.9, 17.4, .3], [1.2, 1.6, 1.2]], ['cyl', '#2b2f33', [9, 14, 0], [.06, 9, .06]], ['box', '#8b6b45!2', [9, 9.3, 0], [2, .5, 1]]); return p; };
const DIGGER = [['box', '#26282b', [-1, .4, 0], [.6, .8, 3.4]], ['box', '#26282b', [1, .4, 0], [.6, .8, 3.4]], ['box', '#c79a2c', [0, 1.4, -.3], [2.3, 1.1, 2.6]], ['box', '#1b2329', [-.5, 2.4, .2], [1.1, 1.3, 1.3]], ['box', '#c79a2c', [.5, 2.7, 2], [.35, .4, 3.4], [-.6, 0, 0]], ['box', '#c79a2c', [.5, 2.6, 4], [.3, .35, 2.4], [.9, 0, 0]], ['box', '#33363a', [.5, 1.3, 4.4], [1, .8, .8]]];
function sites() {
  const want = {}; for (const [o, w, k] of S.pending()) if (w.plan) continue; else if (o) want[k + o.id + w.k] = [o, w, k]; else want['g' + w.k] = [w.k == 'vil' ? { x: 4, z: 89.5 } : null, w, 'g'];
  for (const id in siteV) if (!want[id] || V.reset || id[0] != 'g' && (siteV[id].userData.o != want[id][0] || siteV[id].userData.w != want[id][1])) { if (!V.reset) obras().acaba(id, siteV[id]); drop(siteV, id); }
  for (const id in want) if (!siteV[id] && want[id][0]) scene.add(siteV[id] = obras().sitio(...want[id]));
}
V.snow = now => { // lleva la nieve de cada altura a la textura que usan suelo, árboles y tejados
  const q = S.G.snow; if (!q || !surf) return; const d = snowT.image.data, k = now ? 1 : .08; V.sf = V.sf || new Float32Array(80); let ch = false; for (let b = 0; b < 20; b++) for (const [i, v] of [[0, (q.d[b] + q.f[b]) / 120], [1, q.f[b] / 16], [2, q.w[b]], [3, q.i[b]]]) { const n = b * 4 + i; V.sf[n] += (clamp(v, 0, 1) - V.sf[n]) * k; const t = Math.round(V.sf[n] * 255); if (d[n] != t) { d[n] = t; ch = true; } } if (ch) snowT.needsUpdate = true;
  const h = S.depth(S.H0); if (banks) { banks.visible = h > 4; banks.scale.y = 1; }
};

/* ---------- Cada montaña ---------- */
let decor, shown; const imgs = {};
const photo = f => imgs[f] || (imgs[f] = new Promise((ok, no) => new T.TextureLoader().load('img/' + f + (f.endsWith('-suelo') ? '.png' : '.jpg'), t => { t.flipY = false; t.anisotropy = f.endsWith('-suelo') ? 1 : small ? 4 : 8; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; ok(t); }, undefined, e => { delete imgs[f]; no(e); })));
const datos = {}, ficha = id => S.MAPS[id].hm ? Promise.resolve() : datos[id] || (datos[id] = new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'maps/' + id + '.js'; e.onload = ok; e.onerror = () => { delete datos[id]; e.remove(); no(); }; document.head.append(e); }));
const generada = (id, avisa) => MUNDO.trae(id, avisa).then(m => { // montaña creada en el navegador: sus texturas no son archivos
  V.sat = V.sat || {}; for (const t of V.sat[id] || []) t.dispose(); V.sat[id] = m.tex.map(([d, n], i) => { const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = i < 2 ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = i < 2; t.anisotropy = i < 2 ? small ? 4 : 8 : 1; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; }); shown = null; });
V.load = (id, avisa) => window.MUNDO?.es(id) ? generada(id, avisa) : Promise.all([ficha(id), photo(id), photo(id + '-lejos'), photo(id + '-suelo'), photo(id + '-lejos-suelo')]).then(t => { V.sat = V.sat || {}; V.sat[id] = t.slice(1); });
// Malla por trozos que comparten vértices, para no dibujar lo que queda fuera de cámara
function surface(n, cell, x0, z0, f, parts, lods = [1]) {
  const w = n + 1, p = new Float32Array(w * w * 3); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * w + i; p[k * 3] = i * cell + x0; p[k * 3 + 1] = f(i, j, k); p[k * 3 + 2] = j * cell + z0; }
  const pos = new T.BufferAttribute(p, 3), nor = new T.BufferAttribute(new Float32Array(p.length), 3), ao = new T.BufferAttribute(new Float32Array(w * w), 1), out = { pos, nor, ao, n, cell, list: [] }, q = n / parts; shade(out);
  const index = (a, b, s) => { const ix = []; if (s == 1) { for (let j = a * q; j < (a + 1) * q; j++) for (let i = b * q; i < (b + 1) * q; i++) { const k = j * w + i; ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); } }
    else for (let j = a * q; j < (a + 1) * q; j += s) for (let i = b * q; i < (b + 1) * q; i += s) { // abanico desde el centro; en el borde del trozo usa todos los vértices para que no queden rendijas
      const c = (j + s / 2) * w + i + s / 2, r = [], side = (x, y, dx, dy, e) => { for (let t = 0; t < s; t += e ? 1 : s) r.push((y + dy * t) * w + x + dx * t); }; side(i, j, 0, 1, i == b * q); side(i, j + s, 1, 0, j + s == (a + 1) * q); side(i + s, j + s, 0, -1, i + s == (b + 1) * q); side(i + s, j, -1, 0, j == a * q); r.forEach((k, t) => ix.push(c, k, r[(t + 1) % r.length])); }
    return new T.BufferAttribute(new Uint32Array(ix), 1); };
  for (let a = 0; a < parts; a++) for (let b = 0; b < parts; b++) { const m = Math.floor((a + .5) * q) * w + Math.floor((b + .5) * q), c = new T.Vector3(p[m * 3], p[m * 3 + 1], p[m * 3 + 2]); let lo = 1e9, hi = -1e9; for (let j = a * q; j <= (a + 1) * q; j += 4) for (let i = b * q; i <= (b + 1) * q; i += 4) { const y = p[(j * w + i) * 3 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } c.y = (lo + hi) / 2;
    out.list.push(lods.map(s => { const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('ao', ao); g.setIndex(index(a, b, s)); g.boundingSphere = new T.Sphere(c, Math.hypot(q * cell * .71, (hi - lo) / 2 + 3)); return g; })); }
  return out;
}
function shade({ pos, nor, ao, n, cell }) { // normales, y hondonadas algo más oscuras que las crestas
  const w = n + 1, p = pos.array, N = nor.array, a = ao.array, at = (i, j) => p[((j < 0 ? 0 : j > n ? n : j) * w + (i < 0 ? 0 : i > n ? n : i)) * 3 + 1]; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * w + i, h = at(i, j), dx = (at(i - 1, j) - at(i + 1, j)) / (2 * cell), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * cell), l = 1 / Math.sqrt(dx * dx + dz * dz + 1); N[k * 3] = dx * l; N[k * 3 + 1] = l; N[k * 3 + 2] = dz * l; let s = 0; for (const r of [2, 5]) s += ((at(i - r, j) + at(i + r, j) + at(i, j - r) + at(i, j + r)) / 4 - h) / (r * cell); a[k] = clamp(1 - s * 2.1, .42, 1.14); } pos.needsUpdate = nor.needsUpdate = ao.needsUpdate = true;
}
function reshape() { const a = surf.pos.array; let ch = false; for (let k = 0; k < S.HM.length; k++) if (Math.abs(a[k * 3 + 1] - S.HM[k]) > 1e-4) { a[k * 3 + 1] = S.HM[k]; ch = true; } if (ch) shade(surf); }
const meshes = (sf, mat, sh) => { const g = new T.Group(); for (const q of sf.list) { const m = new T.Mesh(q[0], mat); m.lods = q; m.receiveShadow = sh; m.castShadow = sh; g.add(m); } return g; };
let surf; let peiA = null; V.peina = p => { // para cada vértice junto a la pista que se baja, distancia a su eje y metros recorridos: con eso la pana sigue la curva sin saltos
  if (!p) return; const w = S.N + 1; if (!peiA || peiA.count != w * w || peiA.surf != surf) { peiA = new T.BufferAttribute(new Int16Array(w * w * 2), 2, true); peiA.surf = surf; for (const l of surf.list) for (const g of l) g.setAttribute('pei', peiA); }
  const A = peiA.array, R = 3.4, best = new Map(); for (let k = 1; k < A.length; k += 2) A[k] = -32767;
  let q = p.pts.map(a => [a[0], a[1]]); for (let n = 0; n < 3; n++) { const r = [q[0]]; for (let i = 0; i < q.length - 1; i++) { const a = q[i], b = q[i + 1]; r.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } r.push(q[q.length - 1]); q = r; }
  let L = 0; for (let i = 0; i < q.length - 1; i++) { const a = q[i], b = q[i + 1], l = dist(a[0], a[1], b[0], b[1]); if (l < 1e-4) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let z = Math.ceil(Math.min(a[1], b[1]) - R); z <= Math.max(a[1], b[1]) + R; z++) for (let x = Math.ceil(Math.min(a[0], b[0]) - R); x <= Math.max(a[0], b[0]) + R; x++) { const j = z - Z0, i2 = x + HALF; if (j < 0 || i2 < 0 || j >= w || i2 >= w) continue; const t = clamp((x - a[0]) * dx + (z - a[1]) * dz, 0, l), d = dist(a[0] + dx * t, a[1] + dz * t, x, z), k = j * w + i2; if (d > R || d >= (best.get(k) ?? 9)) continue; best.set(k, d); A[k * 2] = ((z - a[1]) * dx - (x - a[0]) * dz < 0 ? -d : d) / 4 * 32767; A[k * 2 + 1] = Math.min(1, (L + t) / 500) * 32767; } L += l; }
  peiA.needsUpdate = true;
};
V.setMap = () => {
  if (shown == S.MAP.id && V.cual == S.cual) return; V.cual = S.cual; shown = S.MAP.id; for (const k in V.sat) if (k != shown) { for (const t of V.sat[k]) t.dispose(); delete V.sat[k]; for (const f in imgs) if (f == k || f.startsWith(k + '-')) delete imgs[f]; } V.reset = true; for (const o of [ground, far, decor, banks]) if (o) { scene.remove(o); o.traverse(k => k.geometry && k.geometry.dispose()); }
  if (treeT) treeT.dispose(); const floor = new Uint8Array(S.MAP.treeA); const tw = HALF / 2 + 1; for (let j = 158; j < tw; j++) for (let i = 0; i < tw; i++) if (clearing(i * 4 - HALF, j * 4 + Z0)) floor[j * tw + i] = 0; treeT = new T.DataTexture(floor, tw, tw, T.LuminanceFormat); treeT.unpackAlignment = 1; treeT.magFilter = treeT.minFilter = T.LinearFilter; treeT.needsUpdate = true;
  const [a, b, a2, b2] = V.sat[shown]; uSnow.uLH.value.set(S.lo, S.hi); surf = surface(S.N, S.CELL, -HALF, Z0, (i, j, k) => S.HM[k], 16, [1, 2, 4]); paintVillage(); ground = meshes(surf, terrainMat(true, a, a2, shown), true); scene.add(ground);
  far = meshes(surface(S.FN, FC, -FAR, FZ, (i, j, k) => { const x = i * FC - FAR, z = j * FC + FZ, m = S.dentro(x, z); return m > 10 ? S.FM[k] - 60 : m >= 0 ? height(x, z) - .2 : S.FM[k]; }, 4), terrainMat(false, b, b2, shown), false); scene.add(far);
  plantTrees(); village(); lastSun = -9; V.snow(true);
};
/* ---------- Arranque ---------- */
V.init = canvas => {
  ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); V.ren = ren; V.pr = V.pr0 = Math.min(devicePixelRatio || 1, small ? 1.9 : 2); try { RITMO.n = clamp((+localStorage.getItem('estacion-nitidez') || 0) - 1, 0, NIVEL.length - 1); V.pr *= NIVEL[RITMO.n][0]; } catch { } ren.setPixelRatio(V.pr);
  ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.physicallyCorrectLights = false; ren.shadowMap.enabled = true; ren.shadowMap.type = small ? T.PCFShadowMap : T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
  scene = V.scene = new T.Scene(); scene.fog = new T.FogExp2(0xffffff, .0007); cam = V.ojo = new T.PerspectiveCamera(38, 1, .5, 5600); noiseT = makeNoise(); const sd = new Uint8Array(80); snowT = new T.DataTexture(sd, 20, 1, T.RGBAFormat); snowT.magFilter = snowT.minFilter = T.LinearFilter; snowT.needsUpdate = true; uSnow = { tSnow: { value: snowT }, uLH: { value: new T.Vector2(0, 60) } }; VS = small ? 2048 : 4096; { const c = document.createElement('canvas'); c.width = c.height = VS; vctx = c.getContext('2d'); vilT = new T.CanvasTexture(c); vilT.flipY = false; vilT.anisotropy = 8; vilT.premultiplyAlpha = false; }
  matte = solid(.88); metal = solid(.5, .25, .5); cloth = solid(.8, 0, .3); AC.letras(); glow = AC.ventana(noiseT);
  sky = new T.Mesh(new T.SphereGeometry(5000, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, s: { value: new T.Color() }, sd: { value: new T.Vector3() }, si: { value: 1 }, cl: { value: 0 }, t: { value: 0 }, n: { value: noiseT } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b,s,sd;uniform float si,cl,t;uniform sampler2D n;varying vec3 v;void main(){vec3 d=normalize(v);float h=max(d.y,0.);vec3 c=mix(b,a,pow(smoothstep(0.,.75,h),.55));float k=max(dot(d,normalize(sd)),0.);c+=s*(pow(k,900.)*2.5+pow(k,40.)*.22+pow(k,6.)*.1)*si;
      vec2 p=d.xz/(d.y+.16)*.11+vec2(t*.0006,0.);float f=texture2D(n,p).r*.55+texture2D(n,p*2.7+.3).r*.3+texture2D(n,p*7.1).r*.15;float m=smoothstep(.74-cl*.5,.98-cl*.38,f)*smoothstep(.0,.16,h);vec3 w=mix(b*1.05,vec3(1.),.35)*(.72+.28*texture2D(n,p*1.4+.02*sd.xz).r)*mix(1.,.8,cl);w=mix(w*.25,w,clamp(dot(b,vec3(.6)),0.,1.));gl_FragColor=vec4(mix(c,w,m*.85),1.);}` })); sky.frustumCulled = false; scene.add(sky);
  hemi = new T.HemisphereLight(lin('#a9c6ee'), lin('#a3aabb'), .7); sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096); scene.add(hemi, sun, sun.target); SOMBRAS.arranca(ren, sun, small); SOMBRAS.movil(scene, height);
  TS = Math.min(small ? 2048 : 4096, ren.capabilities.maxTextureSize); const cvs = () => { const c = document.createElement('canvas'); c.width = c.height = TS; const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return [t, c.getContext('2d')]; };[maskT, mctx] = cvs();[dirT, dctx] = cvs();
  {const c=document.createElement('canvas');c.width=c.height=Math.min(2048,TS);localT=new T.CanvasTexture(c);localT.flipY=false;localT.anisotropy=4;localCtx=c.getContext('2d');} dirT.generateMipmaps = false; dirT.minFilter = T.LinearFilter;
  AR = ARBOL.make(ren, small, uSnow); people();
  const fp = new Float32Array(2600 * 3); for (let i = 0; i < fp.length; i++) fp[i] = Math.random() * 40 - 20; const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'), gr = dx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 32, 32);
  flakes = quadMesh(quads(3000)); { const a = flakes.geometry.attributes; for (let i = 0; i < 3000; i++) { a.pos.setXYZ(i, Math.random() * 40 - 20, Math.random() * 40 - 20, Math.random() * 40 - 20); a.dat.setXYZW(i, .07 + Math.random() * .08, .9, 0, 1); } } const rp = new Float32Array(5400); for (let i = 0; i < 900; i++) { rp[i * 6] = Math.random() * 30 - 15; rp[i * 6 + 1] = Math.random() * 32 - 16; rp[i * 6 + 2] = Math.random() * 30 - 15; rp[i * 6 + 3] = rp[i * 6]; rp[i * 6 + 5] = rp[i * 6 + 2]; } const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0x9fb0c0, transparent: true, opacity: .35, fog: false, depthWrite: false })); rain.frustumCulled = false; scene.add(rain); puffInit(); V.size();
};
V.size = () => { ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? 54 : 38; cam.updateProjectionMatrix(); };
let rain;
// Fluidez y nitidez. Con la cámara en movimiento manda la fluidez: si el equipo no llega a 50 imágenes por segundo se quitan primero árboles lejanos y luego definición, y se recupera cuando sobra.
// Con la cámara quieta se dibuja con toda la definición que el equipo aguante
const NIVEL = [[1, 1], [1, .6], [.88, .5], [.78, .42], [.68, .38], [.52, .34]], RITMO = { n: 0, t: [], lento: 0, bien: 0, techo: 0, espera: 60, base: 0, fijo: false, foto: 0, fn: 0, quieta: 0, cam: '' }, FINO = [2.6, 2.2, 1.9];
let prN = 0; const pone = v => { prN = Math.min(v, devicePixelRatio || 1); }; // se cambia justo antes de dibujar, para que no parpadee
const nivel = n => { const q = RITMO; q.n = n; q.t = []; q.lento = q.bien = 0; q.espera = 12; q.foto = 0; pone(V.pr0 * NIVEL[n][0]); try { localStorage.setItem('estacion-nitidez', n); } catch { } };
function ritmo(dt) {
  const q = RITMO, c = cam.position, k = [c.x, c.y, c.z, cam.quaternion.x, cam.quaternion.y].map(v => v.toFixed(3)).join(); if (k != q.cam || V.ride) { q.cam = k; q.quieta = 0; if (q.foto) { q.foto = 0; q.t = []; q.espera = 6; pone(V.pr0 * NIVEL[q.n][0]); } } else q.quieta += dt;
  if (!q.foto && q.quieta > .3 && q.fn < FINO.length) { q.foto = 1; q.t = []; q.espera = 4; pone(Math.max(V.pr0 * NIVEL[q.n][0], FINO[q.fn])); }
  if (q.espera > 0) { q.espera--; return; } q.t.push(dt); if (q.t.length < 40) return; const m = q.t.sort((a, b) => a - b)[20]; q.t = [];
  if (q.foto) { if (m > .027 && !V.pausa && !(q.fijo && m < q.base * 1.1)) { q.fn++; q.foto = 0; if (q.fn >= FINO.length) pone(V.pr0 * NIVEL[q.n][0]); } return; } // quieta se nota menos: basta con 37 imágenes por segundo
  if (m < .0205) { q.lento = 0; if (m < .0175 && q.n > q.techo && ++q.bien > 14) nivel(q.n - 1); return; } q.bien = 0; if (q.fijo && m < q.base * 1.1 || ++q.lento < 2) return; // un tirón suelto no cuenta
  q.techo = Math.max(q.techo, Math.min(q.n + 1, NIVEL.length - 1)); if (!q.base) { q.base = m; q.de = q.n; } else if ((q.n - q.de >= 4 || q.n == NIVEL.length - 1) && m > q.base * .93) { q.fijo = true; q.base = m; q.techo = q.de; nivel(q.de); return; } // no mejora: el navegador limita las imágenes (ahorro de batería) y bajar más no sirve
  if (q.n < NIVEL.length - 1) nivel(q.n + 1); else { q.fijo = true; q.base = m; }
}
V.ritmo = RITMO;
V.frame = dt => {
  if (prN && Math.abs(V.pr - prN) >= .02) { V.pr = prN; ren.setPixelRatio(prN); } prN = 0;
  clock += dt; ldt = dt; light(); if (!V.ride && S.G) vivoObra = obras().anda(Math.min(dt, .1), liftV, bldV, V.corre, V.quieto) || vivoObra; drawPeople(); camera(dt); sky.position.copy(cam.position);
  const m = V.ride; for (const [i, q] of me.entries()) if (q.visible = !!m && !!m.board == !!i) { const fp = BAJADA.first; q.material = fp ? shadowOnly : V.heroe; q.position.set(m.x, m.y, m.z); q.rotation.set(m.pit, m.dir + m.yaw, m.roll, 'YXZ'); q.updateMatrixWorld(); sombra(meS[i], m); }
  sombraMat.opacity = .5 * (1 - nite * .9) * (1 - V.cloud * .8); SOMBRAS.fuerza.value = (1 - nite * .75) * (1 - V.cloud * .85); for (const [i, q] of meS.entries()) q.visible = me[i].visible;
  V.snow(); puffs(dt); V.uRide.value = m ? 1 : 0; if (m) BAJADA.lum(1 - nite * .75, SD);
  const fl = S.falling(), top = S.metres(cam.position.y - (m ? 0 : C.d * .25)), rainy = fl && top < S.cota(); flakes.visible = !!fl && !rainy; rain.visible = !!rainy;
  if (fl) { const wd = S.G.fc[0].k == 'ventisca' ? 15 : 2.5, b = rainy ? rain : flakes, a = rainy ? b.geometry.attributes.position : b.geometry.attributes.pos, n = Math.round((rainy ? 900 : 3000) * Math.min(1, .35 + fl * .6)); b.position.copy(cam.position); if (rainy) b.geometry.setDrawRange(0, n * 2); else { b.geometry.instanceCount = n; b.material.uniforms.b.value = 1 - nite * .35; b.scale.setScalar(.62); }
    if (rainy) { for (let i = 0; i < n; i++) { let y = a.getY(i * 2) - Math.min(dt, .1) * 26; if (y < -16) y += 32; const x = a.getX(i * 2), z = a.getZ(i * 2); a.setXYZ(i * 2, x, y, z); a.setXYZ(i * 2 + 1, x + .03, y + .55, z); } }
    else for (let i = 0; i < n; i++) { let y = a.getY(i) - dt * (2.6 + i % 5 * .4), x = a.getX(i) + dt * wd * (.6 + (i % 7) / 10); if (y < -20) y += 40; if (x > 20) x -= 40; a.setXYZ(i, x, y, a.getZ(i)); }
    a.needsUpdate = true; }
  for (const q of ground.children) { const c = q.geometry.boundingSphere, d = cam.position.distanceTo(c.center) - 42; q.geometry = q.lods[d > (small ? 170 : 260) ? 2 : d > (small ? 60 : 110) ? 1 : 0]; }
  nearTrees(); for (const q of chunks) { const u = q.userData, d = dist(u.x, u.z, cam.position.x, cam.position.z); q.count = Math.round(u.n * (d > 700 ? .55 : d > 480 ? .75 : 1) * (d > 150 ? NIVEL[RITMO.n][1] : 1)); }
  const o = clamp((C.d - 35) / 90, .12, .85); for (const e of edgeMat) e.opacity = m ? 0 : o; const ls = cam.aspect < .8 ? .034 : .026; for (const id in poles) { poles[id].scale.set(ls, ls, 1); if (m || C.d <= 26 || V.limpio) poles[id].visible = false; }
  if (!m && !V.limpio && C.d > 26 && tagT++ % 8 == 0) { const taken = [], gap = innerHeight * ls * .62; for (const p of S.G.pistes) { const q = poles[p.id]; if (!q) continue; const c = V.screen(q.position.x, q.position.y, q.position.z); q.visible = !!c && !taken.some(t => Math.abs(t[0] - c[0]) < gap && Math.abs(t[1] - c[1]) < gap); if (q.visible) taken.push(c); } } // los números que se taparían entre sí se esconden hasta acercarse
  if (RM.cableMat) { const u = RM.cableMat.uniforms; u.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (innerHeight * V.pr); u.fd.value = scene.fog.density; u.lum.value = 1 - nite * .6; }
  muestraPlanos(); if (sticks) sticks.visible = C.d < 110 || !!m; ren.render(scene, cam);
  if (!window.HOLD && dt > 0) ritmo(dt);
};
})();

