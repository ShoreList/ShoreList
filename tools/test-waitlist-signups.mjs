import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../waitlist.html', import.meta.url), 'utf8');
const category = readFileSync(new URL('../category-app.js', import.meta.url), 'utf8');
const waitlistCode = html.slice(html.indexOf('function getSelectedExperiences'), html.indexOf('function shareShoreList'));
const categoryCode = category.slice(category.indexOf('function submitCategorySignup'), category.indexOf('var OPS_FAILED='));
const tick = () => new Promise(resolve => setImmediate(resolve));

function el(value='') {
  return { value, style:{}, focused:false, disabled:false, classes:new Set(),
    focus(){ this.focused=true; }, querySelector(){ return this.child; },
    classList:{ add() {}, remove() {} } };
}

function makeTest(kind) {
  const main = kind==='main';
  const nodes = new Map();
  const node = id => nodes.has(id) ? nodes.get(id) : (nodes.set(id,el()),nodes.get(id));
  const input = node(main ? 'wl-email' : kind==='operator' ? 'plc-item' : 'ni-cat');
  input.value='test@example.invalid';
  const status = node(main ? 'wl-err' : kind==='operator' ? 'plcd-item' : 'nd-cat');
  status.style.display='none';
  const form = node('wl-form');
  const success = node('wl-success');
  success.child=el();
  success.classList.add=key => success.classes.add(key);
  const row = el();
  const button=main ? node('wl-submit') : el();
  row.child=button;
  input.parentElement=row;
  node('wl-fname').value='Test';
  const requests=[];
  const context=runInNewContext((main ? waitlistCode : categoryCode)+'\n;({run:'+(main ? 'submitWaitlist' : kind==='operator' ? 'function(){doPrelaunch("item","Tour");}' : 'function(){doNotify("cat","Category");}')+'})',{
    document:{getElementById:node,querySelectorAll:()=>[{getAttribute:()=> 'Ghost Tours'}]},
    window:{scrollTo(){}},location:{search:''}, URLSearchParams, AbortController,
    setTimeout:fn=>{context.timeout=fn;return 1;},clearTimeout(){},
    fetch:(url,options)=>new Promise((resolve,reject)=>{
      options.signal.addEventListener('abort',()=>reject(new Error('timeout')));
      requests.push({url,options,resolve,reject});
    })
  });
  const isSuccess=()=>main ? success.classes.has('show') : status.textContent==='Your signup was received.';
  return {context,input,status,form,button,requests,isSuccess,hidden:()=>main?form.style.display:kind==='operator'?input.style.display:row.style.display};
}

for(const kind of ['main','operator','category']){
  test(`${kind}: checks email and sends no network request if invalid`,()=>{
    const t=makeTest(kind); t.input.value='bad@email';
    t.context.run(); assert.equal(t.requests.length,0); assert.match(t.status.textContent,/valid email/);
  });
  test(`${kind}: no confirmation while pending; one request; success only after acceptance`,async()=>{
    const t=makeTest(kind); t.context.run(); t.context.run();
    assert.equal(t.requests.length,1); assert.equal(t.button.disabled,true); assert.equal(t.isSuccess(),false);
    assert.notEqual(t.hidden(),'none');
    const sent=JSON.parse(t.requests[0].options.body);
    assert.equal(sent.email,'test@example.invalid'); assert.equal(Object.hasOwn(sent,'phone'),false);
    t.requests[0].resolve({ok:true,status:200}); await tick();
    assert.equal(t.isSuccess(),true);assert.equal(t.hidden(),'none');
  });
  for(const failure of [422,429,'offline','timeout']){
    test(`${kind}: ${failure} keeps inputs and allows a retry`,async()=>{
      const t=makeTest(kind); t.context.run();
      if(failure==='offline') t.requests[0].reject(new Error('network'));
      else if(failure==='timeout') t.context.timeout();
      else t.requests[0].resolve({ok:false,status:failure});
      await tick();
      assert.equal(t.isSuccess(),false); assert.match(t.status.textContent,/try again/);
      assert.equal(t.input.value,'test@example.invalid'); assert.equal(t.button.disabled,false);
      assert.notEqual(t.hidden(),'none');
      t.context.run(); assert.equal(t.requests.length,2);
      t.requests[1].resolve({ok:true,status:200}); await tick(); assert.equal(t.isSuccess(),true);
    });
  }
}
test('the waitlist no longer offers an unverified text signup',()=>assert.doesNotMatch(html,/wl-phone|text big news/));
