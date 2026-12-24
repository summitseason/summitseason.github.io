// Sombras: dos mapas que se funden entre sí (el sol avanza sin saltos) y sombras ligeras para lo que se mueve.
// Se carga antes de view.js. No toca reglas ni partidas.
(() => {
const T = THREE, C = T.ShaderChunk, N = window.SOMBRAS = {};
// ---------- Sombreador ----------
// Cada píxel mira 5 puntos del mapa y solo en el borde de la sombra gasta 16. El segundo mapa solo se lee mientras se funden.
C.shadowmap_pars_fragment += `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
float unaSombra(sampler2D m,vec2 tam,float b,vec4 c){
  vec2 u=c.xy,e=abs(u-.5);float z=c.z+b,borde=max(e.x,e.y);if(borde>=.5||z>1.)return 1.;
  vec2 t=1./tam,f=fract(u*tam-.5),o=(floor(u*tam-.5)+.5)*t;
  #define Q(x,y) texture2DCompare(m,o+t*vec2(x,y),z)
  float a=Q(-1.,-1.),d=Q(2.,-1.),g=Q(-1.,2.),h=Q(2.,2.),k=texture2DCompare(m,u,z),s=a+d+g+h+k,r;
  if(s<.5)r=0.;else if(s>4.5)r=1.;else{
    vec4 px=vec4(1.-f.x,1.,1.,f.x),py=vec4(1.-f.y,1.,1.,f.y);
    r=(dot(px,vec4(a,Q(0.,-1.),Q(1.,-1.),d))*py.x+dot(px,vec4(Q(-1.,0.),Q(0.,0.),Q(1.,0.),Q(2.,0.)))+dot(px,vec4(Q(-1.,1.),Q(0.,1.),Q(1.,1.),Q(2.,1.)))+dot(px,vec4(g,Q(0.,2.),Q(1.,2.),h))*py.w)/9.;}
  return mix(r,1.,smoothstep(.43,.5,borde)); }
float sombraSol(){
  float w=directionalLightShadows[1].shadowRadius,a=1.,b=1.;
  if(w<.999)a=unaSombra(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,vDirectionalShadowCoord[0]);
  if(w>.001)b=unaSombra(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,vDirectionalShadowCoord[1]);
  return mix(a,b,w); }
#endif
`;
const cambia = (k, a, b) => { if (C[k].split(a).length != 2) console.error('SOMBRAS: no encaja ' + k); C[k] = C[k].replace(a, () => b); };
const viejo = C.lights_fragment_begin.match(/#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS \)[\s\S]*?#endif\s*RE_Direct\([^)]*\);/)[0];
// la segunda luz solo lleva su mapa: no se calcula como luz. En la sombra queda algo de luz rebotada (LUZ)
N.LUZ = .18;
cambia('lights_fragment_begin', viejo, `#if NUM_DIR_LIGHT_SHADOWS > 1
		#if UNROLLED_LOOP_INDEX == 0
		if(receiveShadow&&dot(geometry.normal,directLight.direction)>0.)directLight.color*=mix(vec3(${(N.LUZ * .9).toFixed(3)},${N.LUZ.toFixed(3)},${(N.LUZ * 1.12).toFixed(3)}),vec3(1.),sombraSol());
		RE_Direct( directLight, geometry, material, reflectedLight );
		#endif
		#else
		${viejo}
		#endif`);
cambia('shadowmask_pars_fragment', 'float shadow = 1.0;', `float shadow = 1.0;
	#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
	return receiveShadow?sombraSol():1.;
	#endif`);

// ---------- Mapas ----------
let ren, L, small, w = 0, cur = 0, pide = 0, dura = .4, ang0 = -9, R0 = 0, x0 = 1e9, z0 = 0, montada = 0; const X = new T.Vector3(), Yv = new T.Vector3(), O = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
N.arranca = (r, sol, movil) => { ren = r; small = movil; const b = sol.clone(); b.intensity = 0; L = [sol, b]; for (const l of L) { l.castShadow = true; l.shadow.autoUpdate = false; l.shadow.radius = 0; } sol.parent.add(b, b.target); return b; };
N.pide = ya => { pide = Math.max(pide, ya ? 2 : 1); };
N.hechos = 0;
function dibuja(i, tx, ty, tz, R, SD) { const l = L[i], c = l.shadow.camera, m = l.shadow.mapSize.x, t = 2 * R / m; // t: lo que mide un punto del mapa
  X.crossVectors(UP, SD).normalize(); Yv.crossVectors(SD, X); O.set(tx, ty, tz); const a = O.dot(X), b = O.dot(Yv); O.addScaledVector(X, Math.round(a / t) * t - a).addScaledVector(Yv, Math.round(b / t) * t - b); // encajado en la rejilla: al mover la cámara los bordes no tiemblan
  l.target.position.copy(O); l.position.copy(O).addScaledVector(SD, 500); c.left = c.bottom = -R; c.right = c.top = R; c.near = 100; c.far = 1000; c.updateProjectionMatrix(); l.shadow.bias = -(.006 + t * .7) / 900; l.shadow.normalBias = t * 1.1; l.shadow.needsUpdate = true; ren.shadowMap.needsUpdate = true; N.hechos++; }
// ang: hora del sol; R: radio que cubre; ride: esquiando
N.sol = (dt, ang, R, tx, ty, tz, SD, ride) => {
  const meta = cur; if (w != meta) w = meta > w ? Math.min(meta, w + dt / dura) : Math.max(meta, w - dt / dura); const d = Math.hypot(tx - x0, tz - z0), lejos = !montada || pide > 1 || Math.abs(R - R0) > R0 * .8 || d > R0 * .75;
  const mueve = Math.abs(R - R0) > R0 * .14 || d > R0 * (ride ? .3 : .16), gira = Math.abs(ang - ang0) > (small ? .006 : .0035);
  if (lejos || w == cur && (mueve || gira || pide)) { cur = 1 - cur; dibuja(cur, tx, ty, tz, R, SD); dura = mueve ? .25 : small ? .6 : .4; if (lejos) w = cur; ang0 = ang; R0 = R; x0 = tx; z0 = tz; pide = 0; montada = 1; }
  if (!L[0].shadow.needsUpdate) L[0].position.copy(L[0].target.position).addScaledVector(SD, 500); // la luz sí avanza en cada imagen
  L[0].target.updateMatrixWorld(); L[1].target.updateMatrixWorld(); L[1].shadow.radius = w; };

// ---------- Lo que se mueve: una sola llamada de dibujo ----------
const CAP = 1500, FORMA = { gente: 0, caja: 1, silla: 2, coche: 3 }; let M, dat, n = 0, sd = new T.Vector3(), H, ojo, lim = 60; const e = new Float32Array(16);
function dibujos() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff'; const re = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.fill(); };
  x.filter = 'blur(1.6px)'; // los pies abajo
  re(17, 36, 12, 26, 3); re(35, 36, 12, 26, 3); re(14, 17, 36, 25, 9); x.beginPath(); x.arc(32, 11, 8, 0, 7); x.fill();
  re(72, 8, 48, 48, 9); re(134, 26, 52, 10, 4); re(140, 32, 40, 14, 4); re(156, 6, 5, 24, 2);
  x.filter = 'blur(4px)'; re(203, 11, 42, 42, 9); const g = x.getImageData(0, 0, 256, 64).data, o = new Uint8Array(256 * 64); let s = 0; for (let i = 0; i < o.length; i++) s += o[i] = g[i * 4]; const t = new T.DataTexture(o, 256, 64, T.LuminanceFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
N.movil = (scene, altura) => { H = altura; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 0, 1, -.5, 0, 1], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); dat = new T.InstancedBufferAttribute(new Float32Array(CAP * 2), 2); dat.setUsage(T.DynamicDrawUsage); g.setAttribute('fo', dat);
  const m = new T.ShadowMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, fog: false, toneMapped: false });
  m.onBeforeCompile = s => { s.uniforms.tF = { value: dibujos() }; s.uniforms.uF = N.fuerza; s.vertexShader = 'attribute vec2 fo;varying vec3 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=vec3((fo.x+.02+.96*(position.x+.5))*.25,position.z,fo.y);');
    s.fragmentShader = 'uniform sampler2D tF;uniform float uF;varying vec3 vF;\n' + s.fragmentShader.replace(/gl_FragColor = [^\n]*\n[\s\S]*$/, 'float a=texture2D(tF,vec2(vF.x,1.-vF.y)).r*vF.z*uF;if(a<.01)discard;a*=getShadowMask();gl_FragColor=vec4(mix(vec3(1.),vec3(.36,.41,.5),a),1.);}'); };
  M = new T.InstancedMesh(g, m, CAP); M.instanceMatrix.setUsage(T.DynamicDrawUsage); M.frustumCulled = false; M.receiveShadow = true; M.castShadow = false; M.renderOrder = 2; M.count = 0; scene.add(M); N.malla = M; };
N.fuerza = { value: 1 };
N.empieza = (SD, camara, corto) => { n = 0; sd.copy(SD); ojo = camara; lim = corto ? 55 : 120; };
let gx, gz, gy; function plano(x, z) { const d = .15; gy = H(x, z); gx = (H(x + d, z) - gy) / d; gz = (H(x, z + d) - gy) / d; }
// de (ax, az) sale el lado de los pies y hacia (vx, vz) crece la sombra; (ux, uz) es el ancho. Se apoya en la pendiente
function pon(ax, az, vx, vz, ux, uz, f, k) { if (n >= CAP) return; const a = M.instanceMatrix.array, o = n * 16, y = gy + gx * (ax - px) + gz * (az - pz) + .012; a[o] = ux; a[o + 1] = ux * gx + uz * gz; a[o + 2] = uz; a[o + 3] = 0; a[o + 4] = -gx; a[o + 5] = 1; a[o + 6] = -gz; a[o + 7] = 0; a[o + 8] = vx; a[o + 9] = vx * gx + vz * gz; a[o + 10] = vz; a[o + 11] = 0; a[o + 12] = ax; a[o + 13] = y; a[o + 14] = az; a[o + 15] = 1; dat.array[n * 2] = f; dat.array[n * 2 + 1] = k; n++; }
let px, pz; const cae = () => 1 / Math.max(.3, sd.y - gx * sd.x - gz * sd.z); // cuánto avanza la sombra por unidad de altura sobre esta pendiente
const cerca = (x, y, z, q) => Math.abs(x - ojo.x) + Math.abs(y - ojo.y) + Math.abs(z - ojo.z) < lim * q;
const borde = (x, y, z, q) => Math.min(1, 5 * (1 - (Math.abs(x - ojo.x) + Math.abs(y - ojo.y) + Math.abs(z - ojo.z)) / (lim * q)));
N.persona = (x, y, z, h, a) => { if (!cerca(x, y, z, 1)) return; px = x; pz = z; plano(x, z); if (Math.abs(y - gy) > .12) return; const k = cae() * h, vx = -sd.x * k, vz = -sd.z * k, l = Math.hypot(sd.x, sd.z) || 1; pon(x + sd.x / l * .03, z + sd.z / l * .03, vx, vz, sd.z / l * a, -sd.x / l * a, 0, borde(x, y, z, 1)); };
N.colgado = (x, y, z, h, a, silla) => { if (sd.y < .1 || !cerca(x, y, z, 1.6)) return; let t = 0; const cy = y - h; for (let i = 0; i < 4; i++) t = Math.max(0, (cy - H(x - sd.x * t, z - sd.z * t)) / sd.y) * (i ? .5 : 1) + (i ? t * .5 : 0); if (t > 40) return; px = x - sd.x * t; pz = z - sd.z * t; plano(px, pz); const k = cae() * h, l = Math.hypot(sd.x, sd.z) || 1; pon(px, pz, -sd.x * k, -sd.z * k, sd.z / l * a, -sd.x / l * a, silla ? 2 : 3, borde(x, y, z, 1.6) * Math.max(.45, 1 - t * .035)); };
N.vehiculo = (x, y, z, dir, L1, W, h) => { if (!cerca(x, y, z, 1.3)) return; px = x; pz = z; plano(x, z); const s = Math.sin(dir), c = Math.cos(dir), k = cae() * h * .8, ex = -sd.x * k, ez = -sd.z * k, ll = Math.abs(ex * s + ez * c), ww = Math.abs(ex * c - ez * s), a = (L1 + ll) * 1.3, b = (W + ww) * 1.3; pon(x + ex / 2 - s * a / 2, z + ez / 2 - c * a / 2, s * a, c * a, c * b, -s * b, 3, borde(x, y, z, 1.3)); };
N.acaba = () => { M.count = n; M.visible = n > 0; const a = M.instanceMatrix; a.updateRange.count = n * 16; a.needsUpdate = true; dat.updateRange.count = n * 2; dat.needsUpdate = true; };
})();
