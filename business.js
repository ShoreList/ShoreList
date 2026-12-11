/* ShoreList for Business: inquiry form on /business, /advertise and the studio pages.
   Posts to the same Formspree inbox as the old advertiser form, with its own subject line. */
(function(){
  'use strict';
  var d=document;
  function track(n,p){try{if(typeof gtag==='function')gtag('event',n,p||{})}catch(e){}}
  d.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('[data-bz-pick]');if(!a)return;
    var s=d.querySelector('[data-bz-form] select[name="service"]');if(s)s.value=a.getAttribute('data-bz-pick');
  });
  var forms=d.querySelectorAll('[data-bz-form]');
  Array.prototype.forEach.call(forms,function(f){
    var m=f.querySelector('.bz-msg'),b=f.querySelector('button[type="submit"]'),busy=false;
    f.addEventListener('submit',function(e){
      e.preventDefault();if(busy)return;
      var v=function(n){var el=f.elements[n];return el?String(el.value).trim():''};
      var email=v('email'),name=v('name'),biz=v('business');
      var bizReq=f.elements.business&&f.elements.business.required;
      if(!name||(bizReq&&!biz)||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){m.textContent=bizReq?'Please add your name, business name and a valid email.':'Please add your name and a valid email.';return}
      if(v('_gotcha')){m.textContent='Thank you. We will be in touch soon.';f.reset();return}
      var label=b.textContent;busy=true;b.disabled=true;b.textContent='Sending...';m.textContent='';
      var data={name:name,business:biz,email:email,phone:v('phone'),service:v('service'),budget:v('budget'),message:v('message'),
        list:'Business inquiry',source:location.pathname,_subject:'ShoreList business inquiry: '+v('service')+' ('+(biz||name)+')'};
      fetch('https://formspree.io/f/xeevzzqd',{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json'},body:JSON.stringify(data)})
        .then(function(r){if(!r.ok)throw 0;
          m.textContent='Thank you. We got it and will reply within two business days.';
          track('generate_lead',{form:'business_inquiry',service:data.service,page:location.pathname});
          f.reset();b.textContent='Sent';})
        .catch(function(){m.textContent='That did not send. Please email rj@shorelist.net and we will reply.';b.disabled=false;b.textContent=label;})
        .then(function(){busy=false;});
    });
  });
})();
