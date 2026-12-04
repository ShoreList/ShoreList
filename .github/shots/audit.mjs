// Temporary: phone and desktop screenshots of homepage sections on a deploy preview. Not part of the site.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
const H = "https://deploy-preview-495--stellular-yeot-4f4d8a.netlify.app/", S = "https://deploy-preview-523--stellular-yeot-4f4d8a.netlify.app/";

const sleep = ms => new Promise(r => setTimeout(r, ms));
mkdirSync('out', { recursive: true });
const chrome = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=9222', '--no-sandbox', '--hide-scrollbars', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
let list;
for (let i = 0; i < 200; i++) { try { list = await (await fetch('http://127.0.0.1:9222/json/list')).json(); if (list.find(t => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); const evs = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method) evs.push(m); });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Page.enable'); await send('Runtime.enable');

const shot = async (n, full) => { await ev(`document.querySelectorAll('body > *').forEach(e=>{if(getComputedStyle(e).position==='fixed'&&(e.tagName==='IFRAME'||e.querySelector('iframe')))e.remove()})`); const s = await send('Page.captureScreenshot', full ? { format: 'png', captureBeyondViewport: true, clip: full } : { format: 'png' }); writeFileSync(`out/audit-${n}.png`, Buffer.from(s.result.data, 'base64')); };
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const hudTxt = `(()=>{const h=document.querySelector('.hero-hud');if(!h)return 'no hud';return (h.classList.contains('is-live')?'shown ':'hidden ')+[...h.querySelectorAll('.hud-cell')].map(c=>c.hidden?'':c.textContent.trim()).filter(Boolean).join(' | ')})()`;
for (const [w, hh, dpr, mobile] of [[390, 844, 3, true], [1440, 900, 1, false]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: dpr, mobile });
  await send('Emulation.setUserAgentOverride', { userAgent: mobile ? iphone : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  // homepage: HUD before the feed, after it, then a second visit with the saved reading
  await send('Page.navigate', { url: H + '?a=' + w }); await sleep(900);
  console.log(w, 'home first visit 0.9s:', await ev(hudTxt), '| raw dashes in HUD markup:', await ev(`[...document.querySelectorAll('[data-hud]')].some(b=>/^--/.test(b.textContent))`));
  await shot(`home-hero-${w}-0s`);
  await sleep(7000); console.log(w, 'home first visit 8s:', await ev(hudTxt)); await shot(`home-hero-${w}-8s`);
  await send('Page.navigate', { url: H + '?b=' + w }); await sleep(900);
  console.log(w, 'home second visit 0.9s:', await ev(hudTxt)); await shot(`home-hero-${w}-repeat-0s`);
  await sleep(3000);
  const top = await ev(`(()=>{const e=document.getElementById('chapters-h').closest('section')||document.getElementById('chapters-h').parentNode;e.scrollIntoView();return [e.getBoundingClientRect().top+scrollY,e.offsetHeight]})()`); await sleep(1500);
  console.log(w, 'chapter intro:', await ev(`document.getElementById('chapters-h').nextElementSibling.textContent`));
  await shot(`home-chapters-${w}`, { x: 0, y: top[0], width: w, height: Math.min(top[1], 1400), scale: 1 });
  // shop
  await send('Page.navigate', { url: S + 'shop?a=' + w }); await sleep(5000);
  console.log(w, 'shop xmas sentence in html:', await ev(`(document.documentElement.outerHTML.match(/ordering by December 8/g)||[]).length`), 'visible:', await ev(`[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&/ordering by December 8/.test(e.textContent)&&e.offsetParent!==null&&e.closest('dialog')===null).length`));
  console.log(w, 'shop dept links:', await ev(`[...document.querySelectorAll('.shop-depts a')].map(a=>a.textContent+'='+a.getAttribute('href')).join(', ')`), '| note:', await ev(`document.querySelector('.shop-depts-note').textContent`));
  await shot(`shop-top-${w}`);
  await ev(`document.querySelector('.shop-depts a').click()`); await sleep(6000);
  console.log(w, "Men's opens:", await ev('location.pathname+location.search+location.hash'), '| results title:', await ev(`(document.getElementById('flatH')||{}).textContent`));
  await shot(`shop-mens-${w}`);
  console.log(w, 'console errors:', JSON.stringify(evs.filter(m=>m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')).map(m=>(m.params.exceptionDetails?.exception?.description||m.params.args?.map(a=>a.value).join(' ')||'').slice(0,160)).slice(0,8))); evs.length=0;
}
ws.close(); chrome.kill();
