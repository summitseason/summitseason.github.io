// Idiomas. La clave de cada texto es la frase en español; {0}, {1}… son los huecos. Los textos están en lang-*.js.
(function (root) {
const L = root.LANG = { ids: ['en', 'es', 'fr', 'de', 'it', 'pt'], names: { es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português' }, loc: { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR' }, dict: {}, id: 'es', miss: {} };
// en el hemisferio sur la temporada empieza en junio: se cambian los meses que nombran los textos
const MES = { es: ['diciembre', 'junio', 'noviembre', 'mayo', 'abril', 'octubre', 'marzo', 'septiembre'], en: ['December', 'June', 'November', 'May', 'April', 'October', 'March', 'September'], fr: ['décembre', 'juin', 'novembre', 'mai', 'avril', 'octobre', 'mars', 'septembre'], de: ['Dezember', 'Juni', 'November', 'Mai', 'April', 'Oktober', 'März', 'September'], it: ['dicembre', 'giugno', 'novembre', 'maggio', 'aprile', 'ottobre', 'marzo', 'settembre'], pt: ['dezembro', 'junho', 'novembro', 'maio', 'abril', 'outubro', 'março', 'setembro'] };
const mes = t => { if (!L.sur) return t; const m = MES[L.id]; for (let i = 0; i < 8; i += 2) t = t.replaceAll(m[i], m[i + 1]); return t; };
const D = () => L.dict[L.id];
// tx`Quedan ${n} hasta la temporada` o tx('Guardar ahora'); si falta la traducción sale el español
L.tx = (s, ...a) => { const raw = typeof s == 'string', k = raw ? s : s.reduce((o, p, i) => o + (i ? `{${i - 1}}` : '') + p, ''); let r = k; if (L.id != 'es') { const d = D(); if (d && d[k] != null) r = d[k]; else L.miss[k] = 1; } r = mes(r); return raw ? r : r.replace(/\{(\d)\}/g, (m, i) => a[i]); };
// traduce los textos fijos que haya en un trozo de HTML
L.html = h => { if (L.id == 'es') return mes(h); const d = D() || {}, one = x => { const k = x.trim(); if (!k) return x; if (d[k] == null) { if (/[a-záéíóúñ]{3}/i.test(k)) L.miss['≈' + k] = 1; return x; } return x.replace(k, mes(d[k])); }; return h.replace(/>([^<>]+)(?=<)/g, (m, x) => '>' + one(x)).replace(/(aria-label|title)="([^"]+)"/g, (m, a, x) => `${a}="${one(x)}"`); };
L.low = s => L.id == 'de' ? s : s.toLowerCase();
L.guess = () => { let s; try { s = localStorage.getItem('estacion-idioma'); } catch { } if (L.ids.includes(s)) return s; const n = typeof navigator != 'undefined' && (navigator.languages?.[0] || navigator.language) || 'en', c = n.slice(0, 2).toLowerCase(); if (L.ids.includes(c)) return c; return 'en'; };
L.set = id => { L.id = id; try { localStorage.setItem('estacion-idioma', id); } catch { } };
if (typeof module != 'undefined') module.exports = L;
})(typeof window != 'undefined' ? window : globalThis);
