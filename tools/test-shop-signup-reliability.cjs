'use strict';
// ATL-SHOP-SIGNUP-RELIABILITY-02. Test-only; no real provider or browser network.
// node --test tools/test-shop-signup-reliability.cjs (baseline + candidate)
// SL_SIGNUP_MODE=current node --test tools/test-shop-signup-reliability.cjs (integration gate)
// SL_SHOP_HTML can point to an extracted, hash-verified source fixture.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const mode = process.env.SL_SIGNUP_MODE || 'baseline';
const html = fs.readFileSync(process.env.SL_SHOP_HTML || 'shop.html', 'utf8');
const form = html.match(/<form id="dropForm"[\s\S]*?<\/form>/)?.[0];
const original = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => m[1]).find(s => s.includes("document.getElementById('dropForm')") && s.includes("addEventListener('submit'"));
assert.ok(form && original, 'shop signup form and inline handler must exist');
// Proposed isolated controller. Do not install until shop.html ownership is cleared.
function installSignup(){
  'use strict';
  var f=document.getElementById('dropForm');
  if(!f || typeof fetch!=='function')return; // Native POST remains available.
  var m=document.getElementById('dropMsg'),input=document.getElementById('dropEmail'),consent=document.getElementById('dropConsent');
  var submit=f.querySelector('button[type="submit"]');
  if(!m||!input||!consent||!submit)return;
  var active=0,sequence=0,timer=0;
  function finish(id,message,accepted){
    if(active!==id)return;
    active=0;clearTimeout(timer);m.textContent=message;
    submit.disabled=false;submit.textContent='Request my 10% code';
    if(accepted){
      f.reset();
      try{f.dispatchEvent(new CustomEvent('sl:shop-signup-complete',{bubbles:true}));f.dispatchEvent(new CustomEvent('sl:shop-signup-request-accepted',{bubbles:true}));}catch(e){}
    }
  }
  var uncertain='We could not confirm receipt. Subscription is not confirmed. Please try again later if needed.';
  f.addEventListener('submit',function(e){
    e.preventDefault();if(active)return;
    var email=(input.value||'').trim();
    if(email.length>254||!(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))){m.textContent='Enter a valid email address.';input.focus();return;}
    if(!consent.checked){m.textContent='Choose whether you want promotional email before sending.';consent.focus();return;}
    var id=++sequence;active=id;submit.disabled=true;submit.textContent='Sending request\u2026';m.textContent='Sending your email request\u2026';
    var ctl=typeof AbortController==='function'?new AbortController():null;
    timer=setTimeout(function(){finish(id,uncertain,false);if(ctl)ctl.abort();},9000);
    Promise.resolve().then(function(){
      if(active!==id)return null;
      return fetch(f.action,{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json'},body:JSON.stringify({email:email,email_marketing_consent:'yes',consent_captured_at:new Date().toISOString(),list:'ShoreList shop email requests',source:location.pathname,_subject:'ShoreList email permission and welcome code request'}),signal:ctl?ctl.signal:undefined});
    }).then(function(res){
      if(active!==id)return;
      if(!res||!res.ok){finish(id,res&&res.status===429?'Too many requests. Wait before retrying. Subscription is not confirmed.':uncertain,false);return;}
      finish(id,'Request received. Subscription is not confirmed. Use SHOREWELCOME10 for 10% off one eligible Shopify order.',true);
    }).catch(function(){finish(id,uncertain,false);});
  });
}
const candidate='('+installSignup.toString()+')();';
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function harness(code,options={}){
  const input={value:'fixture@example.invalid',focus(){this.focused=true;}};
  const consent={checked:true,focus(){this.focused=true;}};
  const status={textContent:''},button={disabled:false,textContent:'Request my 10% code'};
  const events=[],requests=[],timers=new Map();let listener,next=0,aborts=0,resets=0;
  const f={action:'https://formspree.io/f/xeevzzqd',querySelector:()=>button,addEventListener:(type,fn)=>{if(type==='submit')listener=fn;},reset(){resets++;input.value='';consent.checked=false;},dispatchEvent:e=>events.push(e)};
  const nodes={dropForm:f,dropMsg:status,dropEmail:input,dropConsent:consent};
  const ctx={document:{getElementById:id=>nodes[id]||null},location:{pathname:'/shop'},setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail;}},AbortController:options.noAbort?undefined:class{constructor(){this.signal={aborted:false};}abort(){this.signal.aborted=true;aborts++;}},fetch:options.noFetch?undefined:(url,opts)=>{if(options.throwFetch)throw Error('mock synchronous exception');return new Promise((resolve,reject)=>requests.push({url,opts,resolve,reject}));}};
  vm.runInNewContext(code,ctx,{timeout:1000});
  return {input,consent,status,button,events,requests,timers,get aborts(){return aborts;},get resets(){return resets;},submit(){let prevented=false;if(listener)listener({preventDefault(){prevented=true;}});return prevented;},expire(){const jobs=[...timers.values()];timers.clear();jobs.forEach(fn=>fn());}};
}
const accept=async h=>{await flush();h.requests.at(-1).resolve({ok:true,status:200});await flush();};
const reject=async(h,status)=>{await flush();h.requests.at(-1).resolve({ok:false,status});await flush();};
const notice=h=>h.status.textContent;
test('native form keeps POST, required opt-in and live status',()=>{
  assert.match(form,/method="post"/i);assert.match(form,/name="email"[^>]*required/);assert.match(form,/name="email_marketing_consent"[^>]*required/);assert.doesNotMatch(form.match(/<input id="dropConsent"[^>]*>/)[0],/\bchecked\b/);assert.match(form,/role="status"[^>]*aria-live="polite"/);
  if(mode==='current')assert.match(form,/<input id="dropEmail"[^>]*maxlength="254"/);
});
if(mode==='baseline'){
  test('baseline reproduces unbounded length',async()=>{const h=harness(original);h.input.value='x'.repeat(255)+'@example.invalid';h.submit();await flush();assert.equal(h.requests.length,1);});
  test('baseline reproduces no bounded recovery without AbortController',async()=>{const h=harness(original,{noAbort:true});h.submit();await flush();assert.equal(h.timers.size,0);assert.equal(h.button.disabled,true);});
  test('baseline reproduces late success after abort if transport ignores signal',async()=>{const h=harness(original);h.submit();await flush();h.expire();assert.equal(h.aborts,1);assert.equal(h.button.disabled,true);await accept(h);assert.match(notice(h),/Request received/);assert.equal(h.events.length,2);});
  test('baseline reproduces unsupported certainty on transport failure',async()=>{const h=harness(original);h.submit();await flush();h.requests[0].reject(Error('mock response lost'));await flush();assert.match(notice(h),/You have not been subscribed/);});
  test('baseline reproduces missing-fetch exception and locked button',()=>{const h=harness(original,{noFetch:true});assert.throws(()=>h.submit(),/fetch/);assert.equal(h.button.disabled,true);});
  test('baseline reproduces generic 429 failure',async()=>{const h=harness(original);h.submit();await reject(h,429);assert.match(notice(h),/please retry/);});
}
const code=mode==='current'?original:candidate;
test('missing Fetch leaves native submission unblocked',()=>{const h=harness(code,{noFetch:true});assert.equal(h.submit(),false);assert.equal(h.button.disabled,false);});
test('invalid email, overlong email and unchecked consent do not send',async()=>{const h=harness(code);h.input.value='invalid';h.submit();assert.equal(h.input.focused,true);h.input.value='x'.repeat(255)+'@example.invalid';h.submit();h.input.value='fixture@example.invalid';h.consent.checked=false;h.submit();await flush();assert.equal(h.requests.length,0);assert.equal(h.consent.focused,true);});
test('valid POST carries consent only in body, with no PII in URL or events',async()=>{const h=harness(code);h.submit();await flush();const r=h.requests[0],b=JSON.parse(r.opts.body);assert.equal(r.url,'https://formspree.io/f/xeevzzqd');assert.equal(r.opts.method,'POST');assert.equal(b.email,'fixture@example.invalid');assert.equal(b.email_marketing_consent,'yes');assert.equal(b.source,'/shop');assert.ok(Number.isFinite(Date.parse(b.consent_captured_at)));await accept(h);assert.match(notice(h),/Subscription is not confirmed/);assert.equal(h.resets,1);assert.deepEqual(h.events.map(e=>e.type),['sl:shop-signup-complete','sl:shop-signup-request-accepted']);assert.ok(h.events.every(e=>e.detail===undefined));assert.equal(h.button.disabled,false);assert.equal(h.timers.size,0);});
test('in-flight duplicate sends once; explicit later retry is possible',async()=>{const h=harness(code);h.submit();h.submit();await flush();assert.equal(h.requests.length,1);await reject(h,500);h.submit();await flush();assert.equal(h.requests.length,2);await accept(h);assert.equal(h.events.length,2);});
for(const status of [400,429,500])test('HTTP '+status+' does not announce confirmed enrollment',async()=>{const h=harness(code);h.submit();await reject(h,status);assert.match(notice(h),/Subscription is not confirmed/);if(status===429)assert.match(notice(h),/Wait before retrying/);assert.equal(h.button.disabled,false);assert.equal(h.events.length,0);assert.equal(h.resets,0);});
test('offline or lost response retains inputs and avoids false certainty',async()=>{const h=harness(code);h.submit();await flush();h.requests[0].reject(Error('offline'));await flush();assert.match(notice(h),/could not confirm receipt/i);assert.equal(h.input.value,'fixture@example.invalid');assert.equal(h.consent.checked,true);assert.equal(h.button.disabled,false);assert.equal(h.events.length,0);});
test('synchronous fetch failure recovers',async()=>{const h=harness(code,{throwFetch:true});h.submit();await flush();assert.equal(h.button.disabled,false);assert.match(notice(h),/could not confirm receipt/i);});
for(const noAbort of [false,true])test('timeout and stale responses cannot overwrite retry; AbortController='+!noAbort,async()=>{const h=harness(code,{noAbort});h.submit();await flush();h.expire();assert.equal(h.button.disabled,false);assert.match(notice(h),/could not confirm receipt/i);assert.equal(h.aborts,noAbort?0:1);h.submit();await flush();assert.equal(h.requests.length,2);h.requests[0].resolve({ok:true,status:200});await flush();assert.equal(h.events.length,0);assert.equal(h.button.disabled,true);await accept(h);assert.equal(h.events.length,2);assert.equal(h.button.disabled,false);});
