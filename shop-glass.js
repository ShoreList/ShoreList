/* Progressive-enhancement: one local, consent-safe ShoreList Shop widget.
   Uses the EXISTING featured product cards as its source of truth. No new feeds or network. */
(function () {
  'use strict';
  var host=document.getElementById('shopCompass');
  if(!host) return;
  var buttons=[].slice.call(host.querySelectorAll('button[data-compass]'));
  var result=host.querySelector('#shopCompassResult'), name=host.querySelector('#shopCompassName');
  var detail=host.querySelector('#shopCompassDetail'), link=host.querySelector('#shopCompassLink');
  var catalog=document.getElementById('wbFeat');
  function cardFor(match) {
    if(!catalog) return null;
    return [].slice.call(catalog.querySelectorAll('.card')).find(function(card){
      var title=(card.querySelector('h3')||{}).textContent||'';
      return match.test(title);
    });
  }
  function show(key) {
    var card=key==='art'?cardFor(/art print|framed/i):cardFor(/crewneck|hoodie|tee/i);
    var target=card&&card.querySelector('h3 a[href^="/shop/products/"]');
    var price=card&&card.querySelector('.price');
    var items={
      apparel:{name:'Coastal apparel',href:'/shop',detail:'Explore real ShoreList pieces, colors and sizes.'},
      art:{name:'Coastal art',href:'/prints',detail:'Original wall art for a beach-inspired home.'},
      gift:{name:'ShoreList gift cards',href:'#gift-card',detail:'An instant-delivery gift when you want them to choose.'}
    };
    var data=items[key]||items.apparel;
    var href=data.href;
    if(key!=='gift'&&target&&/^\/shop\/products\/[a-z0-9-]+$/.test(target.getAttribute('href')||'')){
      data={name:target.textContent.trim(),detail:(price?price.textContent.trim()+' · ':'')+'Choose your options before checkout.'};
      href=target.getAttribute('href');
    }
    if(name)name.textContent=data.name;
    if(detail)detail.textContent=data.detail;
    if(link){link.setAttribute('href',href);link.textContent=key==='gift'?'See gift cards':'View this item';}
    buttons.forEach(function(button){button.setAttribute('aria-pressed',String(button.getAttribute('data-compass')===key));});
  }
  buttons.forEach(function(button){button.addEventListener('click',function(){show(button.getAttribute('data-compass'));});});
  show('apparel');
  // Accessible status changes remain local; no email, cart contents, or browsing history is sent.
})();
