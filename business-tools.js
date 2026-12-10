/* ShoreList for Business: founding program day count and the Local Visibility Scorecard.
   Rules-based and local: answers stay in the browser until the visitor chooses to send them. No AI, no network calls. */
(function(){
  'use strict';
  var d=document;
  function track(n,p){try{if(typeof gtag==='function')gtag('event',n,p||{})}catch(e){}}

  /* Days left in the Founding Client Program. The end date is real: January 31, 2027, 11:59 PM Eastern. */
  var END=Date.UTC(2027,1,1,4,59,59);
  var ms=END-Date.now(),left=Math.floor(ms/864e5);
  Array.prototype.forEach.call(d.querySelectorAll('[data-bz-days]'),function(el){
    if(left>1)el.textContent=' '+left+' days left.';
    else if(left===1)el.textContent=' 1 day left.';
    else if(ms>0)el.textContent=' Final day.';
  });

  var f=d.querySelector('[data-bz-score]');if(!f)return;
  var msg=f.querySelector('[data-bz-score-msg]'),out=f.querySelector('[data-bz-result]');
  var sets=f.querySelectorAll('fieldset');
  var last=null;

  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

  f.addEventListener('submit',function(e){
    e.preventDefault();
    var score=0,gaps=[],missing=0;
    Array.prototype.forEach.call(sets,function(fs){
      var on=fs.querySelector('input:checked'),w=+fs.getAttribute('data-w');
      if(!on){missing++;return}
      if(on.value==='1')score+=w;
      else gaps.push({w:w,fix:fs.getAttribute('data-fix'),pkg:fs.getAttribute('data-pkg')});
    });
    if(missing){msg.textContent='Please answer all eight questions. '+missing+' left.';return}
    msg.textContent='';
    gaps.sort(function(a,b){return b.w-a.w});
    var pkg=gaps.length?gaps[0].pkg:'Featured Placement';
    var band=score>=80?'Strong base. Now put it in front of more people.':score>=50?'Solid base with clear gaps to close.':'Big gaps, and big room to grow.';
    var html='<p class="bz-r-score"><b>'+score+'</b><span>out of 100</span></p><p class="bz-r-band">'+esc(band)+'</p>';
    if(gaps.length){
      html+='<h3>Your top fixes, in order</h3><ol>';
      gaps.slice(0,3).forEach(function(g){html+='<li>'+esc(g.fix)+'</li>'});
      html+='</ol>';
    }else{
      html+='<p>Every basic is covered. The next step is reach: a labeled Featured Placement puts you in front of visitors planning their trip.</p>';
    }
    html+='<p class="bz-r-pkg">Package that fits best: <b>'+esc(pkg)+'</b></p>';
    html+='<a class="bz-btn" href="#start" data-bz-send>Send me this fix plan</a>';
    html+='<p class="bz-r-note">Scored by fixed rules, not AI. Nothing has been sent.</p>';
    out.innerHTML=html;out.hidden=false;out.focus();
    last={score:score,pkg:pkg,gaps:gaps};
    track('scorecard_complete',{score:score,package:pkg});
  });

  out.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('[data-bz-send]');if(!a||!last)return;
    var form=d.querySelector('[data-bz-form]');if(!form)return;
    var s=form.querySelector('select[name="service"]');if(s)s.value=last.pkg;
    var t=form.querySelector('textarea[name="message"]');
    if(t&&!t.value){
      t.value='Local Visibility Scorecard: '+last.score+'/100.'+(last.gaps.length?' Gaps: '+last.gaps.map(function(g){return g.fix}).join(' '):'');
    }
    track('scorecard_to_form',{score:last.score,package:last.pkg});
    var n=form.querySelector('input[name="name"]');if(n)setTimeout(function(){n.focus({preventScroll:true})},350);
  });
})();
