const k = [...document.querySelectorAll('.film__play')].find(e => !e.hidden); if (!k) return { kein: 1 };
k.scrollIntoView({ block: 'center' });
const mass = () => { const r = k.getBoundingClientRect(), c = getComputedStyle(k); return [r.width, r.height, c.height, c.minHeight, c.maxHeight, c.display, c.position, c.alignSelf, c.inset].join(' '); };
const o = { rahmen: k.parentElement.getBoundingClientRect().height, vorher: mass() };
for (const [n, css] of [['auto', 'height:auto'], ['fit', 'height:fit-content'], ['flex', 'display:flex'], ['start', 'align-self:start'], ['fest', 'height:46px;min-height:0;max-height:46px;align-items:center']]) { const a = k.style.cssText; k.style.cssText = css.split(';').map(x => x + '!important').join(';'); o[n] = mass(); if (n !== 'fest') k.style.cssText = a; }
return o;
