// Música de fondo. Usa el mismo AudioContext que los efectos (en iPhone no se crea otro ni un <audio>).
// Las piezas suenan enteras y una tras otra, con un rato de solo viento entre ellas. Solo hay una en memoria:
// la siguiente se descarga cuando acaba la anterior.
const MUSICA = (() => {
  const RITMO = 24000, PAUSA = [15, 25]; // Hz en memoria (no hay agudos: ocupa la mitad) y segundos de viento entre piezas
  let ac, gan, duck, src, buf, lista = [], n = 0, vol = .6, quiere = false, esqui = false, pos = 0, ini = 0, vez = 0, reloj, cambio = () => { };
  const nivel = () => quiere && !esqui ? vol * vol * .9 : 0;
  const rampa = (p, v, s) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setTargetAtTime(v, t, s / 3); };
  function prepara(ctx) { if (ac) return; ac = ctx; gan = ac.createGain(); duck = ac.createGain(); gan.gain.value = 0; gan.connect(duck).connect(ac.destination); }
  async function carga(u) {
    const r = await fetch(u); if (!r.ok) throw Error('música ' + r.status); const d = await r.arrayBuffer();
    try { return await new Promise((ok, no) => { const p = new (window.OfflineAudioContext || webkitOfflineAudioContext)(2, 1, RITMO).decodeAudioData(d.slice(0), ok, no); p && p.catch && p.catch(no); }); }
    catch { return new Promise((ok, no) => ac.decodeAudioData(d, ok, no)); }
  }
  async function trae() { const v = ++vez, b = await carga(lista[n]); if (v != vez) return false; buf = b; return true; }
  // Al acabar una pieza: suelta su memoria, baja la siguiente y la hace sonar tras la pausa. Sin red, lo vuelve a intentar.
  function siguiente() {
    n = (n + 1) % lista.length; buf = null; pos = 0;
    const hasta = Date.now() + 1000 * (PAUSA[0] + Math.random() * (PAUSA[1] - PAUSA[0]));
    const prueba = () => trae().then(si => { if (si) reloj = setTimeout(arranca, Math.max(0, hasta - Date.now())); }, () => { if (quiere) reloj = setTimeout(prueba, 30000); });
    prueba();
  }
  function arranca() {
    if (src || !buf || !quiere || esqui) return; clearTimeout(reloj);
    const s = src = ac.createBufferSource(); s.buffer = buf; s.connect(gan); s.start(0, pos); ini = ac.currentTime - pos;
    s.onended = () => { if (src != s) return; src = null; siguiente(); };
    rampa(gan.gain, nivel(), 1.5); cambio(n);
  }
  function para(seg = 1.2) { if (!ac) return; clearTimeout(reloj); rampa(gan.gain, 0, seg); const s = src; if (!s) return; pos = Math.min(ac.currentTime - ini, buf.duration - .1); src = null; s.onended = null; s.stop(ac.currentTime + seg * 1.6); }
  return {
    /** Llamar dentro de un toque: MUSICA.pon(ac, [direcciones]). Repetida sin `i`, reanuda donde estaba. `i`: por qué pieza empezar; `desde`: segundo. */
    async pon(ctx, urls, i, desde) {
      prepara(ctx); quiere = true; const otra = urls.join() != lista.join() || i != null && i != n;
      if (otra) { para(.4); lista = urls; n = (i || 0) % urls.length; buf = null; pos = 0; }
      if (!buf && !await trae()) return;
      if (desde != null) { para(.15); pos = desde; } arranca();
    },
    quita() { quiere = false; vez++; para(); },
    volumen(v) { vol = v; if (ac) rampa(gan.gain, nivel(), .2); },
    /** true al empezar una bajada: la música se retira y solo quedan viento y nieve */
    esqui(si) { if (si == esqui) return; esqui = si; if (!ac) return; if (si) para(2); else if (quiere) arranca(); },
    /** se aparta un momento para que se oiga un efecto */
    aparta(seg = .7) { if (!ac) return; const g = duck.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.4, t, .03); g.setTargetAtTime(1, t + seg, .35); },
    /** avisa con el número de la pieza cada vez que empieza una (para guardarlo y seguir por ahí en la próxima visita) */
    set alCambiar(f) { cambio = f; },
    get sonando() { return !!src; }, get pieza() { return n; }, get tiempo() { return src ? Math.min(ac.currentTime - ini, buf.duration) : pos; }, get dura() { return buf ? buf.duration : 0; }
  };
})();
