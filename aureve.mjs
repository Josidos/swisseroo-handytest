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
const server = () => createServer((q, a) => {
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
