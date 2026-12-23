// Bosque: cada árbol se modela rama a rama. Los cercanos se dibujan con ese modelo y los demás con una vista
// del mismo modelo, fotografiada al arrancar desde cuatro alturas con su relieve, para que la luz les dé igual.
'use strict';
window.ARBOL = (() => {
const T = THREE, KINDS = 4, ELEV = [0, 28, 52, 78].map(a => a * Math.PI / 180), HW = .33, HH = .62; // medio ancho y medio alto de cada vista, en alturas de árbol
const A = { KINDS }; let seed = 1; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, lerp = (a, b, f) => a + (b - a) * f;

/* Una rama: R claridad, G nieve posada, B corteza, A hueco. Arriba la de abeto, plana; abajo la de pino negro, en penachos */
function fronds() {
  const W = 512, H = 256, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const x = c.getContext('2d'); x.lineCap = 'round'; return x; }, a = mk(), s = mk(), b = mk(); seed = 77;
  const line = (x, c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); p.length > 4 ? x.quadraticCurveTo(p[2], p[3], p[4], p[5]) : x.lineTo(p[2], p[3]); x.stroke(); };
  const needles = (x0, y0, x1, y1, len, n) => { const an = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i <= n; i++) { const f = i / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f); for (const sd of [-1, 1]) { const q = an + sd * (.62 + R() * .4), l = len * (.7 + R() * .5) * (1 - f * .35), g = 95 + R() * 120 | 0; line(a, `rgb(${g},${g},${g})`, 2.4 + R() * 1.6, x, y, x + Math.cos(q) * l, y + Math.sin(q) * l); } } };
  const twig = (x0, y0, an, L, d) => { const x1 = x0 + Math.cos(an) * L, y1 = y0 + Math.sin(an) * L; line(a, '#777', 2.6, x0, y0, x1, y1); line(b, '#fff', 2.4, x0, y0, lerp(x0, x1, .5), lerp(y0, y1, .5)); needles(x0, y0, x1, y1, 11, Math.round(L / 4.6)); if (R() < .62) { const f = .1 + R() * .4, w = 4 + R() * 7; line(s, `rgba(255,255,255,${.35 + R() * .65})`, w, lerp(x0, x1, f), lerp(y0, y1, f), lerp(x0, x1, .72 + R() * .25), lerp(y0, y1, .85)); } if (d) for (let k = 0; k < 4; k++) { const f = .22 + k * .19, sd = k % 2 ? 1 : -1; twig(lerp(x0, x1, f), lerp(y0, y1, f), an + sd * (.6 + R() * .2), L * (.5 - f * .22), 0); } };
  // abeto
  let my = H / 2; line(a, '#666', 7, 2, my, W - 40, my); line(b, '#fff', 7, 2, my, W * .7, my); for (let i = 0; i < 9; i++) line(s, `rgba(255,255,255,${.4 + R() * .6})`, 5 + R() * 7, 60 + i * 42, my + (R() - .5) * 6, 60 + i * 42 + 16 + R() * 26, my + (R() - .5) * 6); needles(150, my, W - 14, my, 14, 70);
  for (let k = 0; k < 30; k++) { const f = k / 30, x = 26 + f * (W - 70), L = (W * .27) * Math.pow(Math.sin(Math.PI * (.2 + f * .76)), .8) * (.75 + R() * .4); for (const sd of [-1, 1]) twig(x + R() * 8, my, sd * (.86 - f * .26 + R() * .16), L, L > 70 ? 1 : 0); }
  // pino negro: ramillas desnudas acabadas en penachos
  my = H * 1.5; line(a, '#777', 9, 2, my, W * .62, my - 10); line(b, '#fff', 9, 2, my, W * .62, my - 10);
  const tuft = (x, y, r, an) => { for (let i = 0; i < 170; i++) { const q = an + (R() - .5) * 4.4, l = r * (.55 + R() * .5), g = 80 + R() * 135 | 0, ox = (R() - .5) * r * .5, oy = (R() - .5) * r * .5; line(a, `rgb(${g},${g},${g})`, 1.3 + R() * 1.1, x + ox, y + oy, x + ox + Math.cos(q) * l, y + oy + Math.sin(q) * l); } for (let i = 0; i < 9; i++) if (R() < .6) { s.fillStyle = `rgba(255,255,255,${.3 + R() * .7})`; s.beginPath(); s.ellipse(x + (R() - .4) * r, y + (R() - .5) * r, r * (.12 + R() * .17), r * (.07 + R() * .08), an + (R() - .5), 0, 7); s.fill(); } };
  for (let k = 0; k < 19; k++) { const f = .16 + k / 19 * .74, x = f * W, sd = k % 2 ? 1 : -1, off = sd * (18 + R() * 78) * Math.sin(Math.PI * Math.min(1, f + .1)), tx = Math.min(W - 42, x + 44 + R() * 22), ty = my + off; line(a, '#777', 4, x - 20, my - 4, x, my + off * .4, tx, ty); line(b, '#fff', 4, x - 20, my - 4, x, my + off * .4, tx, ty); tuft(tx, ty, 34 + R() * 10, sd * .35); }
  const da = a.getImageData(0, 0, W, H * 2).data, ds = s.getImageData(0, 0, W, H * 2).data, db = b.getImageData(0, 0, W, H * 2).data, out = new Uint8Array(W * H * 8);
  for (let i = 0; i < out.length; i += 4) { const v = da[i + 3]; out[i] = v > 8 ? da[i] : 150; out[i + 1] = v ? ds[i + 3] : 0; out[i + 2] = v > 8 ? db[i + 3] * (da[i] < 130 ? 1 : .3) : 0; out[i + 3] = v; }
  const t = new T.DataTexture(out, W, H * 2, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* Modelo de una unidad de alto. ao: luz que llega al interior de la copa */
function model(kind, low) {
  seed = 1000 + kind * 131; const p = [], n = [], uv = [], ao = [], ix = [], pine = kind == 3, wide = [.2, .155, .235, .27][kind], base = [.05, .09, .03, .2][kind], v3 = (a = 0, b = 0, c = 0) => new T.Vector3(a, b, c), up = v3(0, 1, 0);
  const vert = (q, m, u, v, o) => { p.push(q.x, q.y, q.z); n.push(m.x, m.y, m.z); uv.push(u, v); ao.push(o); return p.length / 3 - 1; };
  // tronco, algo curvado
  const bend = (R() - .5) * (pine ? .09 : .02), bz = (R() - .5) * (pine ? .08 : .02), axis = y => v3(Math.sin(y * 2.4) * bend, y, Math.sin(y * 3.1) * bz), sides = 5, rings = pine ? 5 : 3, r0 = pine ? .021 : .015;
  for (let j = 0; j <= rings; j++) { const y = j / rings * .96, c = axis(y), r = lerp(r0, .002, j / rings); for (let i = 0; i < sides; i++) { const a = i / sides * 6.283, m = v3(Math.cos(a), .1, Math.sin(a)); vert(v3(c.x + m.x * r, y - (j ? 0 : .06), c.z + m.z * r), m, -1, .5, .5); if (j) { const k = (j - 1) * sides, i2 = (i + 1) % sides; ix.push(k + i, k + sides + i, k + i2, k + i2, k + sides + i, k + sides + i2); } } }
  const card = (o, dir, L, W, droop, o0, o1) => { // rama doblada a dos aguas, con caída
    const st = low ? 2 : 3, side = v3().crossVectors(dir, up).normalize(), vm = pine ? .5 : 0, first = p.length / 3, flat = v3(dir.x, 0, dir.z).normalize(), roll = (R() - .5) * .7;
    for (let k = 0; k < st; k++) { const f = k / (st - 1), c = o.clone().addScaledVector(dir, L * f); c.y -= droop * L * f * f; for (const e of [-1, 0, 1]) { const q = c.clone().addScaledVector(side, e * W * .5); q.y -= Math.abs(e) * W * (pine ? .1 : .2) + e * roll * W * .5; if (q.y < .015) q.y = .015 + R() * .01; const m = v3().copy(flat).multiplyScalar(.25 + .6 * f).addScaledVector(up, .62).addScaledVector(side, e * .55).normalize(); vert(q, m, lerp(.01, .99, f), vm + .25 + e * .245, lerp(o0, o1, Math.pow(f, .8)) * (e ? 1 : .94)); } if (k) { const a = first + (k - 1) * 3; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } }
  };
  if (!pine) { const W = low ? 17 : 25; for (let i = 0; i < W; i++) { const t = Math.pow(i / (W - 1), .92), y0 = base + (.985 - base) * t, len0 = wide * (Math.pow(1 - t, .82) * (1 + .1 * Math.sin(i * 2.3 + kind)) + .035), cnt = Math.round(lerp(low ? 6 : 8, 3, t)), a0 = R() * 6.3; for (let k = 0; k < cnt; k++) { if (kind == 2 && R() < .08) continue; const a = a0 + k / cnt * 6.283 + (R() - .5) * .5, len = len0 * (.74 + R() * .42), rise = lerp(-.3, 1.1, Math.pow(t, 1.4)) + (R() - .5) * .2, d = v3(Math.cos(a), rise, Math.sin(a)).normalize(); card(axis(y0 + (R() - .5) * .022), d, len * 1.06, Math.min(len * .8, .2) + .016, lerp(.32, 0, t), .3 + t * .25, .82 + t * .18); } } }
  else { const W = low ? 34 : 60; for (let i = 0; i < W; i++) { const t = Math.pow(i / (W - 1), .85), y0 = lerp(base, .95, t), prof = Math.pow(Math.sin(Math.PI * lerp(.24, .97, t)), .62), len = wide * prof * (.5 + R() * .75) + .03, a = i * 2.4 + R() * 1.1, rise = lerp(.1, 1.3, t) + (R() - .5) * .35, d = v3(Math.cos(a), rise, Math.sin(a)).normalize(); card(axis(y0), d, len, len * .85 + .05, -.05, .34 + t * .2, .85 + t * .15); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('ao', new T.Float32BufferAttribute(ao, 1)); g.setIndex(ix); return g;
}
// verde propio de cada especie, en lineal
const GREEN = `vec3 verde(float k,float l){vec3 c=k<.5?vec3(.030,.052,.027):k<1.5?vec3(.034,.057,.032):k<2.5?vec3(.027,.046,.029):vec3(.043,.057,.028);return c*mix(.45,1.75,l);}
const vec3 CORTEZA=vec3(.085,.062,.047);`;

A.make = (ren, small, uSnow) => {
  const tex = fronds(), TW = small ? 128 : 256, TH = small ? 256 : 512, W = TW * KINDS, H = TH * ELEV.length, near = Array.from({ length: KINDS }, (_, k) => model(k, small));
  const opt = { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, format: T.RGBAFormat, depthBuffer: true }, rt = [0, 1].map(() => { const r = new T.WebGLRenderTarget(W, H, opt); r.texture.anisotropy = 2; return r; });
  const bake = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: tex }, pass: { value: 0 }, kind: { value: 0 } }, blending: T.NoBlending,
    vertexShader: 'attribute float ao;varying vec2 u;varying vec3 n;varying float o;void main(){u=uv;o=ao;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GREEN + 'uniform sampler2D map;uniform float pass,kind;varying vec2 u;varying vec3 n;varying float o;void main(){vec4 t=u.x<0.?vec4(.5,0.,1.,1.):texture2D(map,u);if(t.a<.42)discard;vec3 m=normalize(n);if(pass<.5)gl_FragColor=vec4(sqrt(mix(verde(kind,t.r),CORTEZA,t.b)),1.);else gl_FragColor=vec4(m.xy*.5+.5,t.g,o);}' });
  const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { c: { value: new T.Vector3() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,0.);}' })); back.frustumCulled = false;
  const sc = new T.Scene(), bs = new T.Scene(), cm = new T.OrthographicCamera(-HW, HW, HH, -HH, .1, 10), old = ren.getRenderTarget(), au = ren.autoClear, enc = ren.toneMapping; bs.add(back); ren.autoClear = false; ren.toneMapping = T.NoToneMapping;
  for (let f = 0; f < 2; f++) { const r = rt[f]; ren.setRenderTarget(r); r.scissorTest = false; ren.clear();
    for (let k = 0; k < KINDS; k++) for (let e = 0; e < ELEV.length; e++) { r.viewport.set(k * TW, e * TH, TW, TH); r.scissor.copy(r.viewport); r.scissorTest = true; ren.setRenderTarget(r); back.material.uniforms.c.value.set(...f ? [.5, .7, .25] : k == 3 ? [.21, .25, .16] : [.17, .22, .165]); if (f) back.material.uniforms.c.value.z = .25; ren.render(bs, cm); const m = new T.Mesh(near[k], bake); m.frustumCulled = false; m.position.y = -.5; bake.uniforms.pass.value = f; bake.uniforms.kind.value = k; sc.add(m); cm.position.set(0, Math.sin(ELEV[e]) * 4, Math.cos(ELEV[e]) * 4); cm.up.set(0, 1, 0); cm.lookAt(0, 0, 0); cm.updateMatrixWorld(); ren.render(sc, cm); sc.remove(m); } r.viewport.set(0, 0, W, H); r.scissorTest = false; }
  ren.setRenderTarget(old); ren.autoClear = au; ren.toneMapping = enc;

  const U = A.u = { uEye: { value: new T.Vector3() }, uSun: { value: new T.Vector3(0, 1, 0) }, uNear: { value: 10 }, uK: { value: 1 }, uGlow: { value: .3 }, tA: { value: rt[0].texture }, tB: { value: rt[1].texture }, map2: { value: tex } }, share = s => Object.assign(s.uniforms, U, uSnow);
  // tk: especie, espejo (±1), tono
  const PLACE = eye => `
vec3 base=instanceMatrix[3].xyz;float hs=length(instanceMatrix[1].xyz)*uK;vec3 cen=base+vec3(0.,hs*.5,0.),dv=${eye};float dd=length(dv);dv/=dd;
float el=asin(clamp(dv.y,-.2,.98)),row=clamp(floor(el/.4538+.5),0.,3.);
vec3 rt3=normalize(vec3(dv.z,0.,-dv.x)),up3=cross(dv,rt3);`,
  FACE = `vec3 wpos=cen+(rt3*position.x*${(HW * 2).toFixed(3)}+up3*position.y*${(HH * 2).toFixed(3)})*hs;`,
  LOCAL = 'transformed=(wpos-base)/length(instanceMatrix[1].xyz);',
  UVS = `vT=vec2((tk.x+.5+position.x*tk.y*.985)*${(1 / KINDS).toFixed(4)},(row+.5+position.y*.99)*${(1 / ELEV.length).toFixed(4)});`,
  SNOW = `vec3 nieve(vec3 c,float sn1,float ao,float up,float wy){vec4 sn=texture2D(tSnow,vec2((clamp((wy-uLH.x)/(uLH.y-uLH.x),0.,1.)*19.+.5)/20.,.5));float k=clamp(sn.g*1.9+sn.r*.95-sn.b*.45,0.,1.);float w=smoothstep(.72-k*.42,.95-k*.34,sn1*.85+up*.15)*smoothstep(0.,.18,k);w=max(w,k*(.03+.3*up*up)*ao);c*=mix(vec3(1.15,1.2,.95),vec3(1.),smoothstep(0.,.3,sn.r));return mix(c*mix(.3,1.05,ao),vec3(.66,.72,.8)*mix(.55,1.,ao),w*.93);}\n`;
  const LIGHT = s => s.fragmentShader.replace('#include <specularmap_fragment>', 'float specularStrength=0.;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=diffuseColor.rgb*uGlow;');
  // de lejos: una lámina por árbol que mira a la cámara
  A.far = new T.MeshPhongMaterial({ alphaTest: .18, shininess: 1 }); A.far.alphaToCoverage = true; A.far.extensions = { derivatives: true }; A.far.shadowSide = T.DoubleSide;
  A.far.onBeforeCompile = s => { share(s);
    s.vertexShader = 'attribute vec3 tk;uniform vec3 uEye,uSun;uniform float uNear,uK;varying vec2 vT;varying vec3 vR,vF,vP;varying vec4 vI;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed;{${PLACE('uEye-cen')}${FACE}if(distance(uEye,base)<uNear)wpos=base-vec3(0.,50.,0.);${LOCAL}${UVS}vR=rt3*tk.y;vF=dv;vP=up3;vI=vec4(base.y,tk.z,tk.x,position.y+.5);}`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP)\nworldPosition.xyz+=uSun*length(instanceMatrix[1].xyz)*uK*.34;\n#endif');
    s.fragmentShader = 'uniform sampler2D tA,tB,tSnow;uniform vec2 uLH;uniform float uGlow;varying vec2 vT;varying vec3 vR,vF,vP;varying vec4 vI;\n' + SNOW + LIGHT(s).replace('#include <map_fragment>', `vec4 ta=texture2D(tA,vT),tb=texture2D(tB,vT);
      {vec3 c=ta.rgb*ta.rgb*(.72+vI.y*.6);vec3 wn=normalize(vR*(tb.x*2.-1.)+vP*(tb.y*2.-1.)+vF*.5);diffuseColor.rgb=nieve(c,tb.z*1.15,tb.w,clamp(wn.y,0.,1.),vI.x);diffuseColor.a=clamp((ta.a-.36)/max(fwidth(ta.a),.08)+.5,0.,1.);}`)
      .replace('#include <normal_fragment_begin>', 'vec2 nq=tb.xy*2.-1.;float nz=sqrt(max(.02,1.-dot(nq,nq)));vec3 normal=normalize((viewMatrix*vec4(vR*nq.x+vP*nq.y+vF*nz,0.)).xyz);vec3 geometryNormal=normal;').replace('#include <normal_fragment_maps>', ''); };
  A.far.customProgramCacheKey = () => 'arbol-lejos';
  A.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, alphaTest: .4 });
  A.depth.onBeforeCompile = s => { share(s); s.vertexShader = 'attribute vec3 tk;uniform vec3 uSun;uniform float uK;varying vec2 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed;{${PLACE('uSun')}${FACE}${LOCAL}${UVS}}`); s.fragmentShader = 'uniform sampler2D tA;varying vec2 vT;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a=texture2D(tA,vT).a;'); };
  A.quad = new T.BufferGeometry(); A.quad.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); A.quad.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); A.quad.setIndex([0, 1, 2, 0, 2, 3]);
  // de cerca: el modelo completo
  A.close = new T.MeshPhongMaterial({ alphaTest: .18, shininess: 1, side: T.DoubleSide }); A.close.alphaToCoverage = true; A.close.extensions = { derivatives: true };
  A.close.onBeforeCompile = s => { share(s);
    s.vertexShader = 'attribute float ao;attribute vec3 tk;uniform vec3 uSun;uniform float uK;varying vec2 vT;varying vec4 vI;varying vec3 vN2;varying float vO;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*uK;vT=uv;vO=ao;vI=vec4(instanceMatrix[3].y,tk.z,tk.x,position.y);vN2=normalize(mat3(instanceMatrix)*normal);')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP)\nworldPosition.xyz+=uSun*length(instanceMatrix[1].xyz)*uK*.3;\n#endif');
    s.fragmentShader = GREEN + 'uniform sampler2D map2,tSnow;uniform vec2 uLH;uniform float uGlow;varying vec2 vT;varying vec4 vI;varying vec3 vN2;varying float vO;\n' + SNOW + LIGHT(s).replace('#include <map_fragment>', `vec4 ta=vT.x<0.?vec4(.5,0.,1.,1.):texture2D(map2,vT);
      diffuseColor.rgb=nieve(mix(verde(vI.z,ta.r),CORTEZA,ta.b)*(.72+vI.y*.6),ta.g*1.15,vO,clamp(vN2.y,0.,1.),vI.x);diffuseColor.a=clamp((ta.a-.42)/max(fwidth(ta.a),.1)+.5,0.,1.);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(vN2,0.)).xyz);vec3 geometryNormal=normal;').replace('#include <normal_fragment_maps>', ''); };
  A.close.customProgramCacheKey = () => 'arbol-cerca';
  A.near = near; A.rt = rt; return A;
};
return A;
})();
