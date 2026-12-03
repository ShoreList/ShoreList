// Temporary: phone and desktop screenshots of homepage sections on a deploy preview. Not part of the site.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
const URL_ = readFileSync('shots-url.txt','utf8').trim();
const PFX = URL_.includes('deploy-preview') ? '' : 'live-';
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
// Smoke checks: key pages and checkout endpoints answer (no session is created, nothing is bought)
for (const [u, m] of [['', 'GET'], ['shop', 'GET'], ['events', 'GET'], ['things-to-do', 'GET'], ['photo-credits', 'GET'], ['.netlify/functions/shop-product?handle=wrightsville-beach-sloop-printed-mug', 'GET'], ['.netlify/functions/create-goods-checkout', 'OPTIONS']]) {
  try { const r = await fetch(URL_ + u, { method: m }); console.log('smoke', m, '/' + u, r.status); } catch (e) { console.log('smoke', m, '/' + u, 'ERR', String(e)); }
}
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
for (const [w, h, dpr, mobile] of [[390, 844, 3, true], [320, 640, 2, true], [1440, 900, 1, false]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await send('Emulation.setUserAgentOverride', { userAgent: mobile ? iphone : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await send('Page.navigate', { url: URL_ + '?shot=' + w }); await sleep(6000); await ev('document.fonts.ready.then(()=>1)');
  const drop = await ev(`(()=>{const out=[];document.querySelectorAll('body > *').forEach(e=>{const cs=getComputedStyle(e);if(cs.position==='fixed'&&(e.tagName==='IFRAME'||e.querySelector('iframe'))){out.push(e.tagName+'#'+e.id+' '+(e.querySelector('iframe')||e).src);e.remove()}});return out})()`);
  console.log(w, 'removed preview-only fixed iframes:', JSON.stringify(drop));
  // scroll the whole page slowly so reveals and lazy images run, like a visitor would
  await ev(`(async()=>{for(let y=0;y<document.body.scrollHeight;y+=${Math.round(h * 0.6)}){scrollTo(0,y);await new Promise(r=>setTimeout(r,250))}scrollTo(0,0)})()`); await sleep(2500);
  for (const sel of ['#plan-visit', '#tonight-rails', '#this-week']) {
    const name = sel.slice(1);
    // viewport frames as the visitor sees them, from the section top
    const top = await ev(`(()=>{const e=document.querySelector('${sel}');return e.getBoundingClientRect().top+scrollY})()`);
    const hgt = await ev(`document.querySelector('${sel}').offsetHeight`);
    let k = 0;
    for (let y = top - 64; y < top + hgt && k < 6; y += h - 120, k++) {
      await ev(`scrollTo(0,${Math.max(0, y)})`); await sleep(1200);
      const s = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(`out/${PFX}${name}-${w}-frame${k + 1}.png`, Buffer.from(s.result.data, 'base64'));
    }
    // the whole section in one image
    await ev(`scrollTo(0,${Math.max(0, top - 64)})`); await sleep(800);
    const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: top, width: w, height: Math.min(hgt, 6000), scale: 1 } });
    writeFileSync(`out/${PFX}${name}-${w}-full.png`, Buffer.from(s.result.data, 'base64'));
  }
  await send('Page.navigate', { url: URL_ + 'photo-credits?shot=' + w }); await sleep(5000); await ev('document.fonts.ready.then(()=>1)');
  { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(await ev('document.body.scrollHeight'), 5000), scale: 1 } }); writeFileSync(`out/${PFX}credits-${w}-full.png`, Buffer.from(s.result.data, 'base64')); }
  await send('Page.navigate', { url: URL_ + '?shot=' + w + 'b' }); await sleep(5000);
  const ov = await ev(`[...document.querySelectorAll('#plan-visit *,#tonight-rails *,#this-week *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>e.tagName+'.'+e.className).slice(0,10)`);
  console.log(w, 'overflow:', JSON.stringify(ov));
  const info = await ev(`(()=>{const sz=new Set();document.querySelectorAll('#tonight-rails *,#plan-visit *,#this-week *').forEach(e=>{if(e.children.length===0&&e.textContent.trim()&&e.offsetParent)sz.add(getComputedStyle(e).fontSize)});const n=document.querySelector('.tn-night'),l=document.querySelector('.tn-week');const ids=[...document.querySelectorAll('#tonight-rails a.tn-row')].map(a=>a.textContent.trim().slice(0,40));const nx=[...document.querySelectorAll('#hx-events .tn-what b')].map(h=>h.textContent.trim().slice(0,40));return {sizes:[...sz].sort(),nightBottom:n&&Math.round(n.getBoundingClientRect().bottom),listBottom:l&&Math.round(l.getBoundingClientRect().bottom),dupes:nx.filter(t=>ids.some(i=>i.includes(t.slice(0,20)))),plan:document.querySelector('[data-plan=weekend]')?.textContent,fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight)}})()`);
  console.log(w, 'info:', JSON.stringify(info));
  console.log(w, 'console errors:', JSON.stringify(evs.filter(m=>m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')).map(m=>(m.params.exceptionDetails?.exception?.description||m.params.args?.map(a=>a.value).join(' ')||'').slice(0,160)).slice(0,8))); evs.length=0;
}
ws.close(); chrome.kill();
