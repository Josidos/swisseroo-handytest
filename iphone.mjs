import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { Builder, By } from 'selenium-webdriver';
import { seiten, warte, lange, messen, knopfKlick, kontakt, ordner, melde } from './seiten.mjs';
const sim = process.env.SIM;
const geraet = n => execFileSync('xcrun', ['simctl', 'io', sim, 'screenshot', `${ordner}/${n}.png`], { stdio: 'ignore' });
const bild = async n => writeFileSync(`${ordner}/${n}.png`, Buffer.from(await d.takeScreenshot(), 'base64'));
let d;
const auf = async () => { d = await new Builder().usingServer('http://127.0.0.1:5555').withCapabilities({ browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': sim }).build(); await d.manage().setTimeouts({ pageLoad: 90000, script: 30000 }); };
for (let i = 1; ; i++) try { await auf(); break; } catch (e) { console.log('Sitzung', i, e.name, e.message); try { geraet('sitzung-' + i); } catch {} if (i === 4) process.exit(1); await warte(20000); }
const tief = async () => { await d.switchTo().defaultContent(); let n = 0; for (; n < 4; n++) { const f = await d.findElements(By.css('iframe')); if (!f.length) break; await d.switchTo().frame(f[f.length - 1]); } return n; };
// Tour Auralis: alle Übergänge als Film des Simulators, dazu die längsten Bildabstände
try {
  await d.get('https://josidos.github.io/swisseroo-touren-3/tour/tour-auralis/ansicht.html?l=de'); await warte(12000);
  const film = spawn('xcrun', ['simctl', 'io', sim, 'recordVideo', '--codec=h264', '--force', `${ordner}/auralis.mp4`], { stdio: 'ignore' }); await warte(3000);
  await d.executeScript('window.G=[];let v=performance.now();const f=t=>{G.push(Math.round(t-v));v=t;requestAnimationFrame(f)};requestAnimationFrame(f)');
  const schritt = async (n, js) => {
    await d.executeScript('G.length=0;' + js); const t = Date.now(); await warte(500);
    while (Date.now() - t < 40000 && await d.executeScript("return document.querySelector('#app').hasAttribute('aria-busy')")) await warte(300);
    const g = await d.executeScript('return G.slice(1)'); melde({ id: 'auralis-' + n, dauer: Date.now() - t, sicht: await d.executeScript("return document.querySelector('#app').dataset.view"), laengster: Math.max(...g), ueber50: g.filter(x => x > 50).length, bilder: g.length }); await warte(2500);
  };
  for (const e of ['19', '33']) {
    await schritt(e + '-auf', `const w=document.querySelector('#floorChoice');w.value='${e}';w.dispatchEvent(new Event('change',{bubbles:true}))`);
    await schritt(e + '-rein', "document.querySelector('#pRooms button').click()");
    await schritt(e + '-wechsel', "document.querySelectorAll('#rbChips button')[1].click()");
    await schritt(e + '-raus', "document.querySelector('#roomBar [data-action=back]').click()");
    await schritt(e + '-zu', "document.querySelector('#unitPanel [data-action=back]').click()");
  }
  film.kill('SIGINT'); await warte(6000);
} catch (e) { melde({ id: 'auralis', abbruch: e.message.slice(0, 250) }); }
for (const s of await seiten()) {
  try {
    await d.switchTo().defaultContent(); const t0 = Date.now(); await d.get(s.url); const laden = Date.now() - t0;
    await warte(lange(s.id) ? 20000 : 9000); await bild(`${s.id}-1`);
    const n = await tief(); const m = await d.executeScript('return ' + messen);
    await d.executeScript('scrollTo(0, document.documentElement.scrollHeight * .5)'); await warte(2500); await bild(`${s.id}-2`);
    let k = s.id.startsWith('start') ? '' : await d.executeScript('return ' + knopfKlick);
    for (let i = n; !k && i > 0 && !s.id.startsWith('start'); i--) { await d.switchTo().parentFrame(); k = await d.executeScript('return ' + knopfKlick); }
    await warte(7000); await bild(`${s.id}-3`); await d.switchTo().defaultContent(); const ziel = await d.executeScript('return ' + kontakt);
    melde({ id: s.id, laden, ...m, knopf: k ? JSON.parse(k) : null, ziel, danach: (await d.getCurrentUrl()).replace('https://swisseroo.ch', '') });
  } catch (e) { try { geraet(`${s.id}-fehler`); } catch {} melde({ id: s.id, abbruch: e.message.slice(0, 250) }); await d.quit().catch(() => 0); await warte(3000); await auf().catch(e => console.log('Neustart', e.message)); }
}
await d.quit().catch(() => 0); process.exit(0);
