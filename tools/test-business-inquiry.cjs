// Offline, dependency-free; run from the repo root: node --test tools/test-business-inquiry.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { setImmediate } = require('node:timers/promises');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const endpoint='https://formspree.io/f/xeevzzqd';
const script=readFileSync('business.js','utf8');
for (const page of ['business','advertise']) {
  const html=readFileSync(page+'.html','utf8');
  const form=html.match(/<form\b[^>]*data-bz-form\b[^>]*>[\s\S]*?<\/form>/)[0];
  const tag=form.slice(0,form.indexOf('>'));
  const options=[...form.matchAll(/<option value="([^"]+)"/g)].map(match=>({value:match[1]}));
  const optionDefaults=[...form.matchAll(/<option value="([^"]+)"[^>]*\bselected\b/g)].map(match=>match[1]);
  const choice=page==='business'?'Starter Website':'Event Boost';

  test(page+': native privacy, fields and offer-to-form links', () => {
    assert.match(tag,/\bmethod="post"/);
    assert.ok(tag.includes('action="'+endpoint+'"'));
    assert.doesNotMatch(tag,/\bnovalidate\b/);
    assert.deepEqual([...form.matchAll(/<input name="([^"]+)"[^>]*\brequired\b/g)].map(m=>m[1]),['name','email']);
    assert.deepEqual(optionDefaults,['Not sure yet']);
    assert.ok(form.includes('name="source" value="/'+page+'"'));
    assert.match(form,/name="list" value="Business inquiry"/);
    assert.match(form,/mailto:rj@shorelist\.net/);
    const picks=[...html.matchAll(/<a\b[^>]*href="#start" data-bz-pick="([^"]+)"/g)].map(m=>m[1]);
    assert.ok(picks.includes(choice));
    for(const p of picks)assert.ok(options.some(o=>o.value===p),p);
  });

  function init(stubFetch=true) {
    const elements={
      name:{value:'',required:true},
      email:{value:'',required:true},
      business:{value:'',required:false},
      message:{value:''},
      service:{value:'Not sure yet',options}
    };
    const button={textContent:'Send my request',disabled:false};
    const message={textContent:''};
    const listeners={};
    const requests=[];
    const events=[];
    let success=false;
    let preventCount=0;
    const node={
      elements,
      querySelector:q=>q==='.bz-msg'?message:button,
      addEventListener:(n,cb)=>listeners[n]=cb,
      hasAttribute:n=>tag.includes(' '+n),
      getAttribute:n=>n==='action'?endpoint:null,
      reset:()=>{elements.service.value='Not sure yet';elements.email.value='';}
    };
    const document={
      addEventListener:(n,cb)=>listeners[n]=cb,
      querySelectorAll:()=>[node],
      querySelector:()=>elements.service
    };
    const context={document,location:{pathname:'/'+page},gtag:(...args)=>events.push(args)};
    if(stubFetch)context.fetch=(url,options)=>{requests.push({url,...options});return Promise.resolve({ok:success});};
    runInNewContext(script,context);
    return {
      elements,button,message,requests,events,
      submit:()=>{listeners.submit({preventDefault:()=>preventCount++});return preventCount;},
      pick:value=>listeners.click({target:{closest:()=>({getAttribute:()=>value})}}),
      succeed:()=>{success=true;}
    };
  }

  test(page+': selection, validation, private POST, retry, and email confirmation', async () => {
    const h=init();
    h.pick(choice);
    h.pick('not a service');
    assert.equal(h.elements.service.value,choice);
    h.submit();
    assert.equal(h.requests.length,0);
    h.elements.name.value='Mock Visitor';
    h.elements.email.value='invalid';
    h.submit();
    assert.equal(h.requests.length,0);
    h.elements.email.value='visitor@example.invalid';
    h.submit();
    h.submit();
    assert.equal(h.requests.length,1,'no duplicate while pending');
    await setImmediate();
    assert.match(h.message.textContent,/couldn’t confirm/i);
    assert.equal(h.elements.email.value,'visitor@example.invalid');
    assert.equal(h.button.disabled,false);
    assert.equal(h.events.length,0);
    h.succeed();
    h.submit();
    await setImmediate();
    assert.match(h.message.textContent,/We’ll email you with next steps\. Nothing was charged\./);
    assert.equal(h.elements.email.value,'');
    assert.equal(h.button.disabled,true);
    h.submit();
    assert.equal(h.requests.length,2,'no duplicate after success');
    for(const r of h.requests) {
      assert.equal(r.method,'POST');
      assert.equal(r.url,endpoint);
      const data=JSON.parse(r.body);
      assert.equal(data.email,'visitor@example.invalid');
      assert.equal(data.service,choice);
      assert.equal(data.source,'/'+page);
      assert.equal(data.list,'Business inquiry');
    }
    assert.equal(JSON.stringify(h.events),JSON.stringify([['event','generate_lead',{form:'business_inquiry',service:choice,page:'/'+page}]]));
  });

  test(page+': the native POST is not canceled if fetch is unavailable', () => {
    assert.equal(init(false).submit(),0);
  });
}
