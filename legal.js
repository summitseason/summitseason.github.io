// Muestra un documento cada vez, según la dirección: legal.html#es-privacidad, #en-cookies…
{
  const DOCS = ['privacidad', 'cookies', 'creditos'], $ = s => document.querySelector(s);
  const elegido = () => { try { return localStorage.getItem('estacion-idioma'); } catch { return null; } };
  const pinta = () => {
    const [l, d] = location.hash.slice(1).split('-');
    const idioma = l === 'es' || l === 'en' ? l : (elegido() || navigator.language || '').startsWith('es') ? 'es' : 'en';
    const doc = DOCS.includes(d) ? d : DOCS.includes(l) ? l : 'privacidad';
    document.documentElement.lang = idioma;
    for (const e of document.querySelectorAll('[data-l]')) e.hidden = e.dataset.l !== idioma;
    for (const a of document.querySelectorAll('article')) a.hidden = a.id !== 'doc-' + idioma + '-' + doc;
    for (const a of document.querySelectorAll('#docs a')) { if (a.hash === '#' + idioma + '-' + doc) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    for (const a of document.querySelectorAll('#lenguas a')) { a.hash = a.lang + '-' + doc; if (a.lang === idioma) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
    document.title = $('article:not([hidden]) h1').textContent + ' | The Pippin Company';
    scrollTo(0, 0);
  };
  addEventListener('hashchange', pinta);
  pinta();
}
