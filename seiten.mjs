import { mkdirSync, writeFileSync } from 'node:fs';
export const warte = ms => new Promise(r => setTimeout(r, ms));
export async function seiten() {
  const x = await (await fetch('https://swisseroo.ch/sitemap.xml')).text();
  const alle = [...x.matchAll(/<loc>([^<]+)/g)].map(m => m[1]);
  const liste = alle.filter(u => /\/(demo|projekte)\//.test(u) && !/\/(fr|it|en)\//.test(u));
  liste.unshift('https://swisseroo.ch/', ...['fr', 'it', 'en'].map(l => `https://swisseroo.ch/${l}/`));
  const [i, n] = (process.env.TEIL || '0/1').split('/').map(Number);
  // NUR="sonnenried,sonnenried" testet nur diese Seiten, auch mehrfach.
  const nur = (process.env.NUR || '').split(',').filter(Boolean);
  const wahl = nur.length ? nur.map(x => liste.find(u => u.endsWith('/' + x + '/'))).filter(Boolean) : liste.filter((_, k) => k % n === i);
  return wahl.map(url => {
    const t = new URL(url).pathname.split('/').filter(Boolean);
    return { url, id: t.length ? t[t.length - 1] : 'start-de', lang: /^(fr|it|en)$/.test(t[0]) };
  }).map(s => ({ ...s, id: s.lang ? 'start-' + s.id : s.id }));
}
export const lange = id => /riveclaire|encre|belrive|lacora|ondara|montlumiere|obsidia|selva|daveline|montevia|sonnenried|cristal|arena|stadion/.test(id);
export const messen = `(() => { const d = document.documentElement; const im = [...document.images];
  return { breiter: d.scrollWidth - innerWidth, breite: innerWidth, hoehe: innerHeight, seite: d.scrollHeight, sprache: d.lang,
    kaputteBilder: im.filter(i => i.complete && !i.naturalWidth && i.src).length,
    filme: [...document.querySelectorAll('video')].map(v => v.readyState + (v.error ? 'F' : '')).join(' '),
    webgl: document.querySelectorAll('canvas').length,
    zeiger: ['(pointer:coarse)', '(any-pointer:coarse)', '(pointer:fine)', '(hover:hover)'].filter(q => matchMedia(q).matches).join(' '),
    grafik: (() => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'kein WebGL2'; const x = g.getExtension('WEBGL_debug_renderer_info'); const n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch (e) { return String(e); } })(), text: (document.body.innerText || '').trim().length }; })()`;
export const knopf = `(() => { const e = [...document.querySelectorAll('button,a')].filter(e => e.getBoundingClientRect().width > 0 &&
  /^(kontakt|so etwas f|anfrage|anfragen|offerte|demande|richiesta|enquiry|enquire)/i.test(e.textContent.trim())).pop();
  if (!e) return ''; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect();
  return JSON.stringify({ text: e.textContent.trim().slice(0, 40), b: Math.round(r.width), h: Math.round(r.height) }); })()`;
export const knopfKlick = knopf.replace("return JSON", "setTimeout(() => e.click(), 150); return JSON");
// Abstand des Abschnitts Kontakt oder Offerte vom oberen Bildrand, nach dem Tippen auf «Anfrage»
export const kontakt = `(() => { const e = location.hash && document.querySelector(location.hash); return e ? Math.round(e.getBoundingClientRect().top) : null; })()`;
export const ordner = `aus/${process.env.GERAET || 'geraet'}`;
mkdirSync(ordner, { recursive: true });
const zeilen = [];
export function melde(z) { zeilen.push(z); console.log(JSON.stringify(z)); writeFileSync(`${ordner}/messung-${(process.env.TEIL || '0').replace('/', 'von')}.json`, JSON.stringify(zeilen, null, 1)); }
