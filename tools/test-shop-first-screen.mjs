// Browser regression for the ShoreList shop's first-screen merchandise path.
// Run: node tools/test-shop-first-screen.mjs (uses Puppeteer installed by site-check)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.avif':'image/avif','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  let u=decodeURIComponent(req.url.split('?')[0]);
  if(u.endsWith('/'))u+='index.html';
  if(u==='/shop')u='/shop.html';
  const p=path.resolve(root,'.'+u);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end('not found');return;}
  res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});
  res.end(fs.readFileSync(p));
}).listen(0);
await new Promise(ok=>server.once('listening',ok));
let browser;
try{
  const puppeteer=(await import('puppeteer')).default;
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
  for(const width of [320,390,1440]){
    const page=await browser.newPage();
    await page.setViewport({width,height:900,deviceScaleFactor:1});
    await page.goto('http://127.0.0.1:'+server.address().port+'/shop.html',{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForSelector('.hero-start-grid .card',{timeout:15000});
    const m=await page.evaluate(()=>{
      const rect=sel=>{const el=document.querySelector(sel),r=el?.getBoundingClientRect();return r?{x:r.left,y:r.top,w:r.width,h:r.height}:null};
      const hero=rect('.hero-img'),feature=rect('.hero-start-grid .card'),photo=rect('.hero-start-grid .card .ph img'),shopLink=document.querySelector('#heroShop');
      return {hero,feature,photo,width:document.documentElement.scrollWidth,viewport:innerWidth,heroHref:shopLink?.getAttribute('href'),productHref:document.querySelector('.hero-start-grid .card a[href^="/shop/products/"]')?.getAttribute('href'),priceBottom:(()=>{const p=document.querySelector('.hero-start-grid .card .price,.hero-start-grid .card [class*=price]');return p?p.getBoundingClientRect().bottom:null})(),priceText:document.querySelector('.hero-start-grid .card .price,.hero-start-grid .card [class*=price]')?.textContent.trim(),headline:document.querySelector('.hero h1')?.textContent.trim(),palHidden: !document.querySelector('.cpal') || getComputedStyle(document.querySelector('.cpal')).display === 'none'};
    });
    assert.ok(m.hero&&m.feature&&m.photo,'shop hero and first real product present');
    assert.ok(m.hero.h <= (width>=900?440:155),'hero is compact, not fullscreen');
    assert.ok(m.feature.y < (width>=900?750:600), 'first real product must appear much sooner in the shop');
    assert.match(m.priceText||'',/\$\d/,'first product shows a real price');
    if(width===390) assert.ok(m.priceBottom!==null&&m.priceBottom<=844,'on a 390x844 phone the first product, its price and its link fit on the first screen');
    assert.ok(m.palHidden, 'the coastal guide launcher must never overlay shop products');
    assert.ok(m.photo.w>=95&&m.photo.h>=140,'product photo is readable');
    assert.ok(m.width<=m.viewport+2,'no horizontal overflow');
    assert.equal(m.heroHref,'#featured','main CTA points at real products');
    assert.match(m.productHref||'',/^\/shop\/products\//,'featured product has a real item path');
    assert.match(m.headline,/Coastal apparel and gifts/,'headline clearly communicates the shop');
    // Functional controls: widgets use real catalog links; marketing consent cannot be implicit.
    await page.click('[data-compass="art"]');
    const art=await page.evaluate(()=>({
      selected:document.querySelector('[data-compass="art"]').getAttribute('aria-pressed'),
      href:document.querySelector('#shopCompassLink').getAttribute('href'),
      copy:document.querySelector('#shopCompassName').textContent.trim()
    }));
    assert.equal(art.selected,'true','art choice selected');
    assert.match(art.href,/^(\/shop\/products\/|\/prints)/,'art choice goes to a real product or directory');
    await page.click('[data-compass="gift"]');
    assert.equal(await page.$eval('#shopCompassLink',el=>el.getAttribute('href')),'#gift-card','gift-card link is real');
    await page.click('[data-compass="apparel"]');
    assert.match(await page.$eval('#shopCompassLink',el=>el.getAttribute('href')),/^\/shop\/products\//,'apparel recommendations come from existing cards');
    const form=await page.evaluate(()=>{
      const c=document.getElementById('dropConsent'),f=document.getElementById('dropForm');
      return {unchecked:!c.checked,required:c.required,method:f.method,action:f.action,hasPolicy:!!f.querySelector('.sl-optin-consent a[href="/legal"]'),
        text:document.getElementById('dropH').textContent.trim(),hasGlossary:!!document.getElementById('shopCompass')};
    });
    assert.ok(form.unchecked && form.required && form.hasPolicy && form.hasGlossary, 'honest optional marketing request with explicit consent');
    assert.equal(form.method,'post','no personal data in a GET URL');
    assert.ok(form.action.startsWith('https://formspree.io/'),'lead request still has configured provider');
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    assert.equal(await page.$eval('.hero-img',el=>getComputedStyle(el,'::after').animationName),'none','motion adapts to accessibility setting');
    console.log('GLASS_PASS '+width+'px '+JSON.stringify({art:art.href,consent:form.required,widget:true}));
    if(width===390){
      const marketing=await page.evaluate(async ()=>{
        const form=document.querySelector('#dropForm'),email=document.querySelector('#dropEmail'),consent=document.querySelector('#dropConsent'),status=document.querySelector('#dropMsg');
        const prev=window.fetch,requests=[];let tracked=0;form.addEventListener('sl:shop-signup-complete',()=>{tracked++;});
        window.fetch=(url,options)=>{if(String(url).includes('formspree.io')){requests.push({url:String(url),options});return Promise.resolve({ok:true});}return prev(url,options);};
        email.value='test@example.invalid';
        let invalidBefore=form.checkValidity();
        consent.checked=true;
        form.requestSubmit();
        await new Promise(resolve=>setTimeout(resolve,25));
        const state={invalidBefore,count:requests.length,request:requests[0]?JSON.parse(requests[0].options.body):null,
          status:status.textContent.trim(),tracked,cleared:email.value==='',checkboxReset:!consent.checked};
        window.fetch=prev;return state;
      });
      assert.equal(marketing.invalidBefore,false,'no marketing signup without explicit opt-in');
      assert.equal(marketing.count,1,'one consented lead request; no duplicates');
      assert.equal(marketing.request.email_marketing_consent,'yes','consent is recorded');
      assert.equal(marketing.request.source,'/shop.html','shop source is recorded');
      assert.match(marketing.status,/Request received/,'do not falsely claim Shopify email enrollment');
      assert.ok(marketing.cleared&&marketing.checkboxReset,'successful request clears personal input');
      assert.equal(marketing.tracked,1,'shore-plus generate_lead listener still receives sl:shop-signup-complete');
      console.log('MARKETING_PASS '+JSON.stringify({count:marketing.count,explicitConsent:true,honestCopy:true}));
      await page.evaluate(() => {
        const handle = 'test-refresh-item';
        localStorage.setItem('slBag', JSON.stringify([
          { id: '1234', handle, qty: 1, price: 79, name: 'Test crewneck' },
          { id: '48825679806548', handle: 'waterproof-floating-backpack-dry-bag-ocean-blue', qty: 1, price: 99.99, name: 'Ocean Blue backpack' }
        ]));
        const fetchProduct = window.fetch;
        const priceUpdate = new Promise(resolve => { window.releaseBagPriceUpdate = resolve; });
        window.fetch = (url, options) => String(url).includes('shop-product?handle=' + handle)
          ? priceUpdate
          : fetchProduct(url, options);
      });
      await page.click('nav button.sl-bag');
      await page.click('.slbag-gift summary');
      await page.$eval('#slbagGiftNote', note => {
        note.focus();
        note.value = '\nMock gift note';
        note.dispatchEvent(new Event('input', { bubbles: true }));
        note.setSelectionRange(2, 6, 'forward');
      });
      await page.evaluate(() => window.releaseBagPriceUpdate({
        ok: true,
        json: async () => ({ variants: [{ id: '1234', price: 80, available: true }] })
      }));
      await page.waitForFunction(() => document.querySelector('.slbag-sum')?.textContent.includes('$179.99'));
      const giftAfterRefresh = await page.$eval('#slbagGiftNote', note => ({
        open: note.closest('details').open,
        focused: document.activeElement === note,
        value: note.value,
        selection: [note.selectionStart, note.selectionEnd, note.selectionDirection],
        checkoutPath: new URL(document.querySelector('#slbagPay').href).pathname
      }));
      assert.deepEqual(giftAfterRefresh, {
        open: true, focused: true, value: '\nMock gift note', selection: [2, 6, 'forward'], checkoutPath: '/cart/1234:1,48825679806548:1'
      }, 'a passive price update preserves gift editing and updates the bag');
      const timingText = await page.$eval('#slbagPay', link => document.getElementById(link.getAttribute('aria-describedby'))?.textContent);
      assert.match(timingText, /Ocean Blue backpack.*preorder only.*ship date unconfirmed/);
      await page.click('.slbag-line:nth-child(2) button.rm');
      assert.equal(await page.$('#slbagOceanBlueTiming'), null, 'removing Ocean Blue removes its checkout timing');
      assert.equal(await page.$eval('#slbagPay', link => new URL(link.href).pathname), '/cart/1234:1');

      await page.keyboard.press('Escape');
    }
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await new Promise(resolve=>setTimeout(resolve,90));
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
    console.log('PASS '+width+'px '+JSON.stringify(m));
    // PR-only evidence: exact viewport screenshot from the same Chromium QA run.
    // Never logs a screenshot on the main-branch CI run.
    if (process.env.GITHUB_EVENT_NAME === 'pull_request' && (width === 390 || width === 1440)) {
      await page.evaluate(async () => { await document.fonts.ready; });
      await page.waitForFunction(() => {
        const image = document.querySelector('.hero-start-grid .card img');
        return !!image && image.complete && image.naturalWidth > 0;
      }, { timeout: 10000 }).catch(() => {});
      const jpeg = await page.screenshot({type:'jpeg',quality:38,fullPage:false});
      console.log('SHOP_SCREEN_' + width + '_BEGIN' + Buffer.from(jpeg).toString('base64') + 'SHOP_SCREEN_' + width + '_END');
    }

    await page.close();
  }
  // Product pages: the buy box must not jump when the main photo arrives. Shopify photos are swapped for a square local
  // stand-in served late, so the check is the same on every runner and never depends on the CDN being reachable.
  const stand=fs.readFileSync(path.join(root,'icons/icon-192.png'));
  for(const [file,frame] of [['banks-channel-sunset-sail-crewneck','square'],['the-sloop-embroidered-crewneck-wrightsville-beach','square']]){
    for(const width of [320,390,768]){
      const page=await browser.newPage();
      await page.setViewport({width,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
      await page.setRequestInterception(true);
      page.on('request',rq=>{const u=rq.url();
        if(u.startsWith('http://127.0.0.1:'))return rq.continue();
        if(rq.resourceType()==='image'&&/cdn\.shopify\.com/.test(u))return setTimeout(()=>rq.respond({status:200,contentType:'image/png',body:stand}).catch(()=>{}),700);
        rq.abort().catch(()=>{});});
      await page.evaluateOnNewDocument(()=>{window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value;}).observe({type:'layout-shift',buffered:true});});
      await page.goto('http://127.0.0.1:'+server.address().port+'/shop/products/'+file+'.html',{waitUntil:'domcontentloaded',timeout:60000});
      const early=await page.$eval('.pp-buy',el=>el.getBoundingClientRect().top);
      await page.waitForFunction(()=>{const i=document.getElementById('ppImg');return i&&i.complete&&i.naturalWidth>0;},{timeout:15000});
      await new Promise(r=>setTimeout(r,300));
      const m=await page.evaluate(()=>{const f=document.querySelector('.pp-main').getBoundingClientRect();return{cls:window.__cls,buy:document.querySelector('.pp-buy').getBoundingClientRect().top,fw:f.width,fh:f.height,over:document.documentElement.scrollWidth-innerWidth};});
      assert.ok(Math.abs(m.buy-early)<1,`${file} at ${width}px: title, price and buy button stay put when the photo loads (moved ${Math.round(m.buy-early)}px)`);
      assert.ok(m.cls<0.01,`${file} at ${width}px: layout shift ${m.cls.toFixed(3)} must stay under 0.01`);
      assert.ok(m.fh>=200&&m.fh<=0.58*844+1,`${file} at ${width}px: photo is large but leaves the price in reach`);
      if(frame==='4:5')assert.ok(Math.abs(m.fh/m.fw-1.25)<0.02,'Gear and Home pages keep their 4:5 photo frame');
      assert.ok(m.over<=2,'no horizontal overflow on product pages');
      console.log('PRODUCT_PHOTO_PASS '+width+'px '+file+' '+JSON.stringify({cls:+m.cls.toFixed(4),frame:[Math.round(m.fw),Math.round(m.fh)]}));
      await page.close();
    }
  }
}finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
