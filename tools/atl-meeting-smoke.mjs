import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = new URL(process.env.SHORELIST_AUDIT_URL || 'https://shorelist.net');
if (base.protocol !== 'https:' && base.hostname !== 'localhost' && base.hostname !== '127.0.0.1') throw new Error('Use HTTPS or localhost');
const paths = ['/', '/shop', '/business', '/advertise', '/shore-picks', '/events', '/weekly', '/planner'];
const browser = await chromium.launch({headless:true});
const results = [];
try {
  for (const width of [390,1440]) {
    const context = await browser.newContext({viewport:{width,height:900}});
    // This is a read-only test, never send real forms or payment requests.
    await context.route('**/*', route => ['GET','HEAD','OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
    for (const path of paths) {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const result = {path,width,errors};
      try {
        const response = await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded',timeout:30000});
        await page.locator('main, h1').first().waitFor({state:'visible',timeout:10000});
        await page.waitForLoadState('load',{timeout:15000}).catch(()=>{});
        result.status = response?.status();
        result.finalUrl = page.url();
        Object.assign(result,await page.evaluate(()=>({
          title:document.title,
          heading:document.querySelector('h1')?.textContent?.trim() || '',
          overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
          brokenImages:[...document.images].filter(i=>i.complete && i.currentSrc && !i.naturalWidth && i.getBoundingClientRect().width>0).map(i=>i.currentSrc),
          shelves:document.querySelector('#shelves')?.children.length ?? null,
          chips:document.querySelector('#chips')?.children.length ?? null,
          forms:[...document.querySelectorAll('form')].map(f=>({method:f.method,action:f.getAttribute('action')}))
        })));
        if(path==='/shop' && (result.shelves===0 || result.chips===0)) throw Error('Shop catalog or filters are empty');
        assert.ok(result.status>=200 && result.status<300,'Non-success HTTP response');
        assert.equal(new URL(result.finalUrl).origin,base.origin,'Unexpected origin');
        assert.ok(result.title && result.heading,'Missing title or heading');
        assert.ok(result.overflow<=2,'Horizontal overflow');
        assert.equal(result.brokenImages.length,0,'Broken loaded images');
        assert.equal(errors.length,0,'Uncaught JavaScript errors');
        result.passed=true;
      } catch(e) {result.passed=false;result.failure=e.message;}
      results.push(result);
      await page.close();
    }
    await context.close();
  }
} finally {await browser.close();}
console.log(JSON.stringify({checkedAt:new Date().toISOString(),base:base.origin,results,limitations:['Read-only; mutating requests blocked. No payment, enquiry delivery, subscription enrollment, conversion lift or visual quality certification tested.','Initial viewport loaded images only; not a complete link or catalog audit.']},null,2));
if(results.some(r=>!r.passed)) process.exitCode=1;
