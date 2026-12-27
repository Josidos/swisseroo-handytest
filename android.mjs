import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { _android } from 'playwright';
import { seiten, warte, lange, messen, knopfKlick, kontakt, ordner, melde } from './seiten.mjs';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 5e7 });
const bild = n => writeFileSync(`${ordner}/${n}.png`, adb('exec-out', 'screencap', '-p'));
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
adb('shell', 'pm', 'grant', 'com.android.chrome', 'android.permission.POST_NOTIFICATIONS');
try { adb('shell', 'pm', 'disable-user', '--user', '0', 'com.google.android.gm'); } catch {}
const drehen = async n => { await g.shell(`cmd window user-rotation lock ${n}`); };
const [g] = await _android.devices();
console.log('Gerät', g.model(), adb('shell', 'dumpsys package com.android.chrome | grep versionName').toString().trim());
let c, p, f = new Set();
const auf = async () => { await g.shell('am force-stop com.android.chrome'); c = await g.launchBrowser(); p = c.pages()[0] || await c.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', e => f.add('JS ' + e.message.slice(0, 160)));
  p.on('response', r => r.status() > 399 && f.add(r.status() + ' ' + r.url().slice(-90)));
  p.on('crash', () => f.add('SEITE ABGESTÜRZT')); };
await auf();
for (const s of await seiten()) {
  f.clear();
  try {
    const t0 = Date.now(); await p.goto(s.url, { waitUntil: 'load', timeout: 90000 }); const laden = Date.now() - t0;
    await warte(lange(s.id) ? 20000 : 9000); bild(`${s.id}-1`);
    let t, m = { text: -1 }; for (const y of p.frames()) { const n = await y.evaluate(messen).catch(() => null); if (n && (n.text > m.text || p.frames().length > 1 && y !== p.mainFrame() && n.webgl)) { t = y; m = n; } }
    await t.evaluate(() => scrollTo(0, document.documentElement.scrollHeight * .5)); await warte(2500); bild(`${s.id}-2`);
    await drehen(1); await warte(6000); bild(`${s.id}-q`);
    await drehen(0); await warte(4000);
    let k = ''; if (!s.id.startsWith('start')) for (const y of [...p.frames()].reverse()) { k = await y.evaluate(knopfKlick).catch(() => ''); if (k) break; }
    await warte(7000); bild(`${s.id}-3`); const ziel = await p.evaluate(kontakt).catch(() => null);
    melde({ id: s.id, laden, ...m, knopf: k ? JSON.parse(k) : null, ziel, danach: p.url().replace('https://swisseroo.ch', ''), fehler: [...f] });
  } catch (e) { try { bild(`${s.id}-fehler`); } catch {} melde({ id: s.id, abbruch: e.message.slice(0, 250), fehler: [...f] }); await drehen(0).catch(() => 0); await auf().catch(() => 0); continue; }
}
await g.close(); process.exit(0);
