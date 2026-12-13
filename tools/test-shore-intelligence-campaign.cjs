const assert=require('node:assert/strict'),{test}=require('node:test');
const {build,init}=require('../shore-intelligence-campaign.js');

test('fixed ShoreList HTTPS routes use three interoperable tags',()=>{
  const r=new URL(build('/business','3','Winter Market 2027'));
  assert.equal(r.origin,'https://shorelist.net');
  assert.equal(r.pathname,'/business');
  assert.deepEqual([...r.searchParams],[['utm_source','instagram'],['utm_medium','paid_social'],['utm_campaign','winter-market-2027']]);
  assert.equal(new URL(build('/events','5','Café programme')).searchParams.get('utm_campaign'),'cafe-programme');
});
test('rejects non-allowlisted, empty, email-shaped or manipulated fields',()=>{
  for(const bad of ['https://example.org','//example.com','/business#enquire','/shop?x=bad','/shop/../business','javascript:alert(1)']) assert.throws(()=>build(bad,'0','market'));
  for(const bad of ['7','10','-1','00','x',0]) assert.throws(()=>build('/shop',bad,'market'));
  for(const bad of ['', '---', 'sam@example.com', 'https://shorelist.net', 'a'.repeat(61)]) assert.throws(()=>build('/shop','0',bad));
});
test('no form submission or storage; accessible controls generate, clear and handle manual copy', async()=>{
  const fields={};
  for(const k of ['destination','channel','name','generate','url','copy','result','status']){
    fields[k]={value:'',textContent:'',hidden:true,callbacks:{},options:[],appendChild(x){this.options.push(x);if(!this.value)this.value=x.value},addEventListener(s,f){this.callbacks[s]=f},focus(){this.focused=true},select(){this.selected=true}};
  }
  const root={hidden:true, ownerDocument:{createElement(){return {}}},querySelector(s){return fields[s.slice('[data-si-campaign-'.length,-1)];}};
  fields.destination.value='/shop';
  init(root);
  assert.equal(root.hidden,false);
  assert.equal(fields.channel.options.length,7);
  assert.equal(fields.result.hidden,true);
  fields.name.value='Harbor market';
  fields.generate.callbacks.click();
  assert.equal(fields.result.hidden,false);
  assert.match(fields.url.value,/utm_campaign=harbor-market$/);
  assert.equal(fields.name.callbacks.change, undefined, 'blur must not erase Enter-generated output');
  await fields.copy.callbacks.click();
  assert.equal(fields.url.selected,true);
  assert.match(fields.status.textContent,/Link selected/);
  fields.name.callbacks.input();
  assert.equal(fields.result.hidden,true);
  assert.equal(fields.url.value,'');
});
