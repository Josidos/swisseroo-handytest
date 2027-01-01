// Maison Aurève, Wiederholungstest alt gegen neu. Commit mit «[aureve alt=<sha> neu=<sha>]». Beide Stände liegen lokal auf dem Mac, kein Cache.
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname } from 'node:path';
import { warte, ordner, melde } from './seiten.mjs';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const holen = (name, sha) => {
  const g = (...a) => execFileSync('git', a, { stdio: 'inherit' });
  g('clone', '-q', '--filter=blob:none', '--no-checkout', 'https://github.com/Josidos/swisseroo-touren-4.git', `stand/${name}`);
  g('-C', `stand/${name}`, 'sparse-checkout', 'set', 'tour/maison-aureve', 'tour/_s'); g('-C', `stand/${name}`, 'checkout', '-q', sha);
};
let halten = false; const offen = [];
const server = () => createServer((q, a) => {
  // Für den Abbruchtest: Einflugfilme zurückhalten, als käme die Leitung nicht nach.
  if (halten && /entry-\d/.test(q.url)) { offen.push(a); return; }
  let p = 'stand' + decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  if (p.includes('..') || !existsSync(p) || statSync(p).isDirectory()) { a.writeHead(404); return a.end(); }
  const n = statSync(p).size, k = { 'content-type': TYP[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' }, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
  if (m) { const von = +m[1], bis = m[2] ? Math.min(+m[2], n - 1) : n - 1; a.writeHead(206, { ...k, 'content-range': `bytes ${von}-${bis}/${n}`, 'content-length': bis - von + 1 }); return createReadStream(p, { start: von, end: bis }).pipe(a); }
  a.writeHead(200, { ...k, 'content-length': n }); createReadStream(p).pipe(a);
}).listen(8901);
// Zeichnet je Bild auf: Zeit, Filmzeit, Sichtbarkeit der Karte und des Ladetexts.
const spur = `window.S=[];window.A=performance.now();if(!window.L){window.L=1;const f=()=>{const v=[...document.querySelectorAll('.entry-video')].find(x=>x.classList.contains('is-selected')),h=document.getElementById('ma-laden'),k=document.querySelector('[data-enter]');S.push([Math.round(performance.now()-A),v?+v.currentTime.toFixed(2):-1,v?v.readyState:-1,v?+getComputedStyle(v).opacity:-1,k&&k.checkVisibility({opacityProperty:true})?1:0,h&&!h.hidden?1:0]);requestAnimationFrame(f)};requestAnimationFrame(f)}`;
const ruhig = "return (()=>{const s=__experience.state;return !s.entering&&!s.transitioning&&s.stage!=='video'&&s.stage!=='intro'})()";
const klick = s => `document.querySelector('${s}').click()`;
export async function aureve(d, sim, text) {
  const [, alt, neu] = /\[aureve alt=([0-9a-f]+) neu=([0-9a-f]+)\]/.exec(text); holen('alt', alt); holen('neu', neu); server();
  for (let i = 1; i <= 5; i++) for (const s of i % 2 ? ['neu', 'alt'] : ['alt', 'neu']) {
    const name = `aureve-${s}-${i}`; let film;
    try {
      await d.get(`http://127.0.0.1:8901/${s}/tour/maison-aureve/index.html?l=de`); await warte(9000);
      film = spawn('xcrun', ['simctl', 'io', sim, 'recordVideo', '--codec=h264', '--force', `${ordner}/${name}.mp4`], { stdio: 'ignore' }); await warte(3000);
      for (const [n, js] of [['vorspann', klick('#intro-cta')], ['karte', klick(`.floor-rail-btn[data-level="${i % 2 ? 3 : 1}"]`)], ['eintritt', klick('[data-enter]')], ['kueche', klick('.ma-weiter')], ['bad', klick('.ma-weiter')], ['zurueck1', klick('#pano-back')], ['zurueck2', klick('#pano-back')], ['fassade', klick('#pano-back')]]) {
        const t = Date.now(); await d.executeScript(spur + ';' + js); await warte(700); let da = false;
        while (Date.now() - t < 70000 && !(da = await d.executeScript(ruhig))) await warte(250);
        const p = await d.executeScript('return S'); const erst = p.find(x => x[1] > .04), abst = p.slice(1).map((x, j) => x[0] - p[j][0]);
        melde({ id: `${name}-${n}`, dauer: Date.now() - t, fertig: da, bilder: p.length, laengster: Math.max(0, ...abst), ...(n === 'eintritt' ? { ersteBewegung: erst?.[0], filmEnde: Math.max(...p.map(x => x[1])), karteWeg: p.find(x => !x[4])?.[0], filmSichtbar: p.find(x => x[3] > .5)?.[0], ladetext: p.filter(x => x[5]).length, spur: p.filter((x, j) => j % 12 === 0) } : {}) });
        await warte(1500);
      }
    } catch (e) { melde({ id: name, abbruch: e.message.slice(0, 250) }); }
    film?.kill('SIGINT'); await warte(5000);
  }
}

// Abbruch beim Laden: «[abbruch sha=<sha>]». Filme zurückhalten, eintreten, Zurück antippen, Filme freigeben, nochmals eintreten.
export async function abbruch(d, sim, text) {
  holen('ab', /\[abbruch sha=([0-9a-f]+)\]/.exec(text)[1]); const s = server();
  for (let i = 1; i <= 8; i++) try {
    const name = `abbruch-${i}`, etage = i % 2 ? 3 : 1, lang = ['de', 'fr', 'it', 'en'][(i - 1) % 4]; halten = true;
    await d.get(`http://127.0.0.1:8901/ab/tour/maison-aureve/index.html?l=${lang}`); await warte(9000);
    await d.executeScript(klick('#intro-cta')); await warte(700); for (let t = Date.now(); Date.now() - t < 60000 && !(await d.executeScript(ruhig));) await warte(250);
    await d.executeScript(klick(`.floor-rail-btn[data-level="${etage}"]`)); await warte(3000);
    // Alles in der Seite messen: Auf langsamen Macs vergehen zwischen zwei Treiberbefehlen sonst mehr als die 15 s Ladefrist.
    await d.executeScript(`window.R=null;const t0=performance.now();document.querySelector('[data-enter]').click();const s=__experience.state,k=document.getElementById('ma-zurueck'),w=[];
      const u=setInterval(()=>{w.push([Math.round(performance.now()-t0),s.stage,s.entering?1:0,k.hidden?0:1]);if(!k.hidden||performance.now()-t0>20000){clearInterval(u);const r=k.getBoundingClientRect(),q={knopf:!k.hidden,knopfNach:Math.round(performance.now()-t0),text:k.textContent,hoehe:r.height,frei:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===k};const t1=performance.now();k.click();
      const z=setInterval(()=>{const e=document.querySelector('[data-enter]');const da=s.stage==='exterior'&&!s.entering&&e&&e.checkVisibility({opacityProperty:true});if(da||performance.now()-t1>5000){clearInterval(z);window.R={...q,karteNach:Math.round(performance.now()-t1),karte:!!da,stufe:s.stage,anfang:w.slice(0,3),schluss:w.slice(-2)}}},16)}},50)`);
    let r = null; for (let t = Date.now(); Date.now() - t < 90000 && !(r = await d.executeScript('return window.R'));) await warte(500);
    execFileSync('xcrun', ['simctl', 'io', sim, 'screenshot', `${ordner}/${name}-karte.png`], { stdio: 'ignore' });
    halten = false; offen.splice(0).forEach(a => a.destroy());
    const t = Date.now(); await d.executeScript(spur + ';' + klick('[data-enter]')); await warte(700); let da = false;
    while (Date.now() - t < 70000 && !(da = await d.executeScript(ruhig))) await warte(250);
    const p = await d.executeScript('return S');
    melde({ id: name, etage, ...r, neuFertig: da, neuDauer: Date.now() - t, filmEnde: Math.max(...p.map(x => x[1])), ohneFilmWeg: await d.executeScript("const s=performance.getEntriesByType('resource').filter(e=>/first\\.jpg|facade-/.test(e.name));return s.map(e=>[e.name.split('/').pop(),e.transferSize,Math.round(e.responseEnd-e.responseStart)])"), stufeNeu: await d.executeScript('return __experience.state.stage') });
  } catch (e) { melde({ id: `abbruch-${i}`, abbruch: e.message.slice(0, 250) }); }
  halten = false; s.close(); s.closeAllConnections?.();
}
