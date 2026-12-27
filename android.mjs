import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { _android } from 'playwright';
import { seiten, warte, lange, messen, knopfKlick, ordner, melde } from './seiten.mjs';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 5e7 });
const bild = n => writeFileSync(`${ordner}/${n}.png`, adb('exec-out', 'screencap', '-p'));
adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0');
const [g] = await _android.devices();
console.log('Gerät', g.model(), adb('shell', 'dumpsys package com.android.chrome | grep versionName').toString().trim());
let c;
const auf = async () => { await g.shell('am force-stop com.android.chrome'); c = await g.launchBrowser(); };
await auf();
for (const s of await seiten()) {
  const f = new Set(); let p;
  try {
    p = await c.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => f.add('JS ' + e.message.slice(0, 160)));
    p.on('response', r => r.status() > 399 && f.add(r.status() + ' ' + r.url().slice(-90)));
    p.on('crash', () => f.add('SEITE ABGESTÜRZT'));
    const t0 = Date.now(); await p.goto(s.url, { waitUntil: 'load', timeout: 90000 }); const laden = Date.now() - t0;
    await warte(lange(s.id) ? 20000 : 9000); bild(`${s.id}-1`);
    const fr = p.frames(), t = fr[fr.length - 1];
    const m = await t.evaluate(messen);
    await t.evaluate(() => scrollTo(0, document.documentElement.scrollHeight * .5)); await warte(2500); bild(`${s.id}-2`);
    await g.shell('settings put system user_rotation 1'); await warte(5000); bild(`${s.id}-q`);
    await g.shell('settings put system user_rotation 0'); await warte(3000);
    let k = ''; for (const y of [...p.frames()].reverse()) { k = await y.evaluate(knopfKlick).catch(() => ''); if (k) break; }
    await warte(3000); bild(`${s.id}-3`);
    melde({ id: s.id, laden, ...m, knopf: k ? JSON.parse(k) : null, danach: p.url().replace('https://swisseroo.ch', ''), fehler: [...f] });
  } catch (e) { try { bild(`${s.id}-fehler`); } catch {} melde({ id: s.id, abbruch: e.message.slice(0, 250), fehler: [...f] }); await g.shell('settings put system user_rotation 0').catch(() => 0); await auf().catch(() => 0); continue; }
  await p.close().catch(() => 0);
}
await g.close(); process.exit(0);
