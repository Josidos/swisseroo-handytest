import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Builder, By } from 'selenium-webdriver';
import { seiten, warte, lange, messen, tippe, knopfKlick, kontakt, ordner, melde } from './seiten.mjs';
const sim = process.env.SIM;
const geraet = n => execFileSync('xcrun', ['simctl', 'io', sim, 'screenshot', `${ordner}/${n}.png`], { stdio: 'ignore' });
const bild = async n => writeFileSync(`${ordner}/${n}.png`, Buffer.from(await d.takeScreenshot(), 'base64'));
let d;
const auf = async () => { d = await new Builder().usingServer('http://127.0.0.1:5555').withCapabilities({ browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': sim }).build(); await d.manage().setTimeouts({ pageLoad: 90000, script: 30000 }); };
// Safari einmal von Hand öffnen: der erste Start dauert im frischen Simulator oft länger, als der Treiber wartet.
const safari = (...a) => { try { execFileSync('xcrun', ['simctl', ...a], { stdio: 'inherit', timeout: 180000 }); } catch (e) { console.log('Safari', a[0], e.message); } };
safari('openurl', sim, 'https://swisseroo.ch/'); await warte(45000); geraet('safari-vorab'); safari('terminate', sim, 'com.apple.mobilesafari'); await warte(5000);
// Langsame Macs bei GitHub: jeder Versuch hat drei Minuten. Danach Treiber und Simulator neu starten, nach vier Versuchen abbrechen statt bis zum Zeitlimit hängen.
const frist = (p, ms) => { let u; return Promise.race([p, new Promise((_, x) => { u = setTimeout(() => x(new Error('Frist ' + ms / 1000 + ' s')), ms); })]).finally(() => clearTimeout(u)); };
for (let i = 1; ; i++) try { await frist(auf(), 180000); break; } catch (e) {
  console.log('Sitzung', i, e.name, e.message); if (i === 4) { console.log('Safari startet auf diesem Mac nicht'); process.exit(1); }
  try { execFileSync('killall', ['safaridriver'], { stdio: 'ignore' }); } catch {}
  safari('shutdown', sim); await warte(5000); safari('boot', sim); safari('bootstatus', sim); await warte(20000);
  spawn('safaridriver', ['-p', '5555'], { stdio: 'ignore', detached: true }).unref(); await warte(4000);
  safari('openurl', sim, 'https://swisseroo.ch/'); await warte(30000); safari('terminate', sim, 'com.apple.mobilesafari'); await warte(5000); }
const neustart = async () => { for (let i = 1; i <= 5; i++) { try { execFileSync('killall', ['safaridriver'], { stdio: 'ignore' }); } catch {} safari('terminate', sim, 'com.apple.mobilesafari'); await warte(4000 * i);
  spawn('safaridriver', ['-p', '5555'], { stdio: 'ignore', detached: true }).unref(); await warte(4000); try { await frist(auf(), 180000); return; } catch (e) { console.log('Neustart', i, e.message); } } console.log('Kein Safari mehr, Lauf beendet'); process.exit(1); };
// Safari verliert nach einem Bild manchmal den Rahmen («no such window»), obwohl die Seite läuft. Darum bis zu vier Versuche mit Pause.
const tief = async () => { for (let v = 1; ; v++) try { await d.switchTo().defaultContent(); let n = 0; for (; n < 4; n++) { const f = await d.findElements(By.css('iframe')); if (!f.length) break; await d.switchTo().frame(f[f.length - 1]); } await d.executeScript('return 1'); return n; } catch (e) { if (v === 4) throw e; console.log('Rahmen verloren, Versuch', v, e.name); await warte(2500 * v); } };
if (/\[aureve /.test(process.env.TEXT || '')) { await (await import('./aureve.mjs')).aureve(d, sim, process.env.TEXT); await d.quit().catch(() => 0); process.exit(0); }
if (/\[abbruch /.test(process.env.TEXT || '')) await (await import('./aureve.mjs')).abbruch(d, sim, process.env.TEXT);
// Übergänge als Film des Simulators, dazu die längsten Bildabstände. Der Simulator rechnet ohne Grafikkarte: gut für Ablauf und Lage, nicht für Flüssigkeit.
async function filmen(name, url, fertig, schritte) {
  let film;
  try {
    await d.switchTo().defaultContent(); await d.get(url); await warte(12000);
    film = spawn('xcrun', ['simctl', 'io', sim, 'recordVideo', '--codec=h264', '--force', `${ordner}/${name}.mp4`], { stdio: 'ignore' }); await warte(3000);
    await d.executeScript('window.G=[];let v=performance.now();const f=t=>{G.push(Math.round(t-v));v=t;requestAnimationFrame(f)};requestAnimationFrame(f)');
    for (const [n, js] of schritte) {
      await d.executeScript('G.length=0;' + js); const t = Date.now(); await warte(800); let da = false;
      while (Date.now() - t < 60000 && !(da = await d.executeScript('return ' + fertig))) await warte(300);
      const g = await d.executeScript('return G.slice(1)'); melde({ id: `${name}-${n}`, dauer: Date.now() - t, fertig: da, erster: await d.executeScript('return G[0]'), zeiten: await d.executeScript('return window.Z||null'), laengster: Math.max(0, ...g), ueber50: g.filter(x => x > 50).length, bilder: g.length }); await warte(2500);
      await bild(`${name}-${n}`);
    }
  } catch (e) { melde({ id: name, abbruch: e.message.slice(0, 250) }); }
  film?.kill('SIGINT'); await warte(6000);
}
const klick = s => `document.querySelector('${s}').click()`;
const nur = (process.env.NUR || '').split(','), dabei = id => !process.env.NUR || nur.includes(id);
if (dabei('maison-aureve')) await filmen('film-aureve', 'https://josidos.github.io/swisseroo-touren-4/tour/maison-aureve/index.html?l=de', "(()=>{const s=__experience.state;return !s.entering&&!s.transitioning&&s.stage!=='video'&&s.stage!=='intro'})()", [
  ['vorspann', klick('#intro-cta')], ['karte', klick('.floor-rail-btn[data-level="3"]')], ['eintritt', klick('[data-enter]')],
  ['kueche', klick('.ma-weiter')], ['bad', klick('.ma-weiter')], ['zurueck1', klick('#pano-back')], ['zurueck2', klick('#pano-back')], ['fassade', klick('#pano-back')]]);
if (dabei('villa-serralba')) await filmen('film-serralba', 'https://josidos.github.io/swisseroo-touren-3/tour/villa-serralba/ansicht.html?l=de#film-1', "document.querySelector('#film-1 video').ended", [
  ['flugzeug', klick('#film-1 .deck button')]]);
// Hochhaus-Wohnung: Grundriss öffnen und schliessen, Infofeld öffnen und bis unten scrollen, Raum wechseln.
for (const [id, wohnung] of [['lindenquai', 't1-16/T1-1601'], ['sonnenried', '28/2801']]) if (nur.includes(id)) await filmen('plan-' + id, `https://josidos.github.io/swisseroo-touren-1/tour/${id}/?l=de#blick/floors/${wohnung}`, "!!document.querySelector('.hoch-plan-knopf')", [
  ['start', '0'], ['offen', klick('.hoch-plan-knopf')], ['zu', klick('.hoch-plan-zu')], ['info', klick('.walk__tools>*')],
  ['infounten', "document.querySelector('.walk__info').scrollTop=99999"], ['infozu', klick('.walk__tools>*')], ['plan2', klick('.hoch-plan-knopf')], ['raum', klick('.walk__stop:not(.is-here)')]]);
// Sonnenried, Balkon der Wohnung 2003: öffnen und wieder in einen Raum wechseln.
if (nur.includes('sonnenried')) await filmen('balkon-sonnenried', 'https://josidos.github.io/swisseroo-touren-1/tour/sonnenried/?l=de#blick/floors/20/2003', "!!document.querySelector('.walk__stop')", [
  ['start', '0'], ['balkon', klick('.walk__stop[aria-label="Balkon"]')], ['zurueck', klick('.walk__stop:not([aria-label="Balkon"])')]]);
// Angebotsseite: Punkt im Grundriss, drehen (auch während des Ladens), zweiter Raum, Film und zurück zum Plan.
// Messuhr: Wie lange dauern Laden, Dekodieren und die einzelnen WebGL-Aufrufe beim ersten Raum? Zeiten in ms ab dem Tippen.
const messuhr = `window.Z=[];{const t0=performance.now(),um=(o,n)=>{const f=o[n];o[n]=function(...x){const s=performance.now(),r=f.apply(this,x),ab=e=>Z.push([n,Math.round(s-t0),Math.round(performance.now()-s)]);r&&r.then?r.then(ab,ab):ab();return r}};um(HTMLCanvasElement.prototype,'getContext');um(HTMLImageElement.prototype,'decode');for(const n of ['compileShader','linkProgram','getProgramParameter','texImage2D','getError','drawArrays'])um(WebGLRenderingContext.prototype,n);new PerformanceObserver(l=>l.getEntries().forEach(e=>/360/.test(e.name)&&Z.push(['netz',Math.round(e.startTime-t0),Math.round(e.duration)]))).observe({type:'resource'});setTimeout(()=>Z.push(['uhr100',Math.round(performance.now()-t0),0]),100);}`;
const lw = (a, dann = '') => `document.querySelector('#lw-beispiel').scrollIntoView();document.querySelector('[data-ansicht="${a}"]').click();${dann}`, rechts = klick('#rechts') + ';';
if (nur.includes('letzte-wohnungen')) for (const nr of ['angebot', 'angebot2', 'angebot3']) await filmen(nr, 'https://swisseroo.ch/letzte-wohnungen/', "(()=>{const a=document.querySelector('[data-ansicht][aria-pressed=true]').dataset.ansicht,f=document.querySelector('#film');return a==='plan'?!document.querySelector('#plan').hidden:a==='film'?f.readyState>2&&!f.error:!/geladen/.test(document.querySelector('#hilfe').textContent)})()", [
  ['punkt', messuhr + "document.querySelector('#lw-beispiel').scrollIntoView();" + klick('.lw-punkt[data-raum="wohnen"]') + ';' + rechts + rechts], ['gedreht', rechts + rechts + rechts],
  ['schlafen', lw('schlafen', rechts)], ['film', lw('film', "document.querySelector('#film').play().catch(()=>0);")], ['wohnen2', lw('wohnen')], ['plan', lw('plan')]]);
// Hängt eine Seite, bricht der Wächter sie nach sieben Minuten ab, statt den ganzen Lauf zu blockieren.
for (const s of await seiten()) {
  const uhr = setTimeout(() => { console.log('Zeitgrenze', s.id); try { execFileSync('killall', ['safaridriver'], { stdio: 'ignore' }); } catch {} }, 420000);
  try {
    await d.switchTo().defaultContent(); const t0 = Date.now(); await d.get(s.url); const laden = Date.now() - t0;
    await warte(lange(s.id) ? 20000 : 9000); await bild(`${s.id}-1`);
    const n = await tief(); const m = await d.executeScript('return ' + messen);
    const fehlertext = await d.executeScript("const t = document.body.innerText, f = document.querySelector('[data-fehler]'); return f ? 'FEHLER ' + f.dataset.fehler : /Unexpected Application Error|Hey developer|Etwas ist schief|konnte nicht geladen werden/.test(t) ? t.slice(0, 900) : ''"); if (fehlertext) { m.fehlertext = fehlertext; await d.executeScript('scrollTo(0, 0)'); await bild(`${s.id}-absturz`); }
    await d.executeScript('scrollTo(0, document.documentElement.scrollHeight * .5)'); await warte(2500); await d.switchTo().defaultContent(); await bild(`${s.id}-2`); await tief(); // nach einem Bild den Rahmen neu betreten, sonst meldet Safari «no such window»
    // Messprobe auf der echten Seite: probe/<id>.js misst und ändert nur im Browser des Simulators.
    if (existsSync(`probe/${s.id}.js`)) { melde({ id: s.id + '-probe', ...await d.executeScript(readFileSync(`probe/${s.id}.js`, 'utf8')) }); await warte(1500); await d.switchTo().defaultContent(); await bild(`${s.id}-probe`); await tief(); }
    const gang = []; let gangfehler;
    if (!s.id.startsWith('start') && /\/demo\//.test(s.url)) try {
      await tief(); await d.executeScript('scrollTo(0, 0)');
      for (let i = 1; i <= 5; i++) { let t; try { t = await d.executeScript('return ' + tippe(gang)); } catch (e) { console.log('Tippen neu', s.id, e.name); await tief(); t = await d.executeScript('return ' + tippe(gang)); } if (!t) break; gang.push(t); await warte(5500); await d.switchTo().defaultContent(); await bild(`${s.id}-g${i}`); await tief(); }
    } catch (e) { // Verliert der Treiber den Rahmen, geht die Seite frisch auf. Die Bilder bis dahin bleiben.
      gangfehler = e.name + ' nach «' + gang.at(-1) + '»'; await d.switchTo().defaultContent().catch(() => 0); await d.get(s.url); await warte(8000); await tief();
    }
    let k = s.id.startsWith('start') ? '' : await d.executeScript('return ' + knopfKlick);
    for (let i = n; !k && i > 0 && !s.id.startsWith('start'); i--) { await d.switchTo().defaultContent(); for (let j = 1; j < i; j++) { const f = await d.findElements(By.css('iframe')); await d.switchTo().frame(f[f.length - 1]); } k = await d.executeScript('return ' + knopfKlick); }
    await warte(7000); await d.switchTo().defaultContent(); await bild(`${s.id}-3`); const ziel = await d.executeScript('return ' + kontakt);
    melde({ id: s.id, laden, ...m, gang, gangfehler, knopf: k ? JSON.parse(k) : null, ziel, danach: (await d.getCurrentUrl()).replace('https://swisseroo.ch', '') });
  } catch (e) { try { geraet(`${s.id}-fehler`); } catch {} melde({ id: s.id, abbruch: e.name + ' ' + e.message.slice(0, 250) }); await d.quit().catch(() => 0); await warte(3000); await neustart(); }
  clearTimeout(uhr);
}
await d.quit().catch(() => 0); process.exit(0);
