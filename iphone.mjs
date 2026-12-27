import { execFileSync } from 'node:child_process';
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
