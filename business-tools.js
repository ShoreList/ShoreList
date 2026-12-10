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

  /* After the end date, say so plainly and hide the founding offer instead of leaving it on the page. */
  if(ms<=0){
    d.documentElement.className+=' bz-ended';
    Array.prototype.forEach.call(d.querySelectorAll('[data-bz-founding-line]'),function(el){
      el.textContent='The Founding Client Program ended on January 31, 2027. Standard published rates apply.';
    });
    /* Standard wording and prices are written into the page next to each founding one. */
    Array.prototype.forEach.call(d.querySelectorAll('[data-bz-std]'),function(el){ el.textContent=el.getAttribute('data-bz-std'); });
    Array.prototype.forEach.call(d.querySelectorAll('[data-bz-std-html]'),function(el){ el.innerHTML=el.getAttribute('data-bz-std-html'); });
  }

  /* PageSpeed link: a plain GET form to Google's own tool, so it works without this script too. */
  var psi=d.querySelector('[data-bz-psi]');
  if(psi)psi.addEventListener('submit',function(){
    var u=psi.elements.url;if(u){u.value=u.value.replace(/^\s+|\s+$/g,'');if(u.value&&!/^https?:\/\//i.test(u.value))u.value='https://'+u.value;}
    track('pagespeed_check',{});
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
      else gaps.push({w:w,fix:fs.getAttribute('data-fix'),pkg:fs.getAttribute('data-pkg'),diy:fs.getAttribute('data-diy')||'',help:fs.getAttribute('data-help')||'',label:fs.getAttribute('data-help-label')||''});
    });
    if(missing){msg.textContent='Please answer all eight questions. '+missing+' left.';return}
    msg.textContent='';
    gaps.sort(function(a,b){return b.w-a.w});
    var pkg=gaps.length?gaps[0].pkg:'Featured Placement';
    var band=score>=80?'Strong base. Now put it in front of more people.':score>=50?'Solid base with clear gaps to close.':'Big gaps, and big room to grow.';
    var html='<p class="bz-r-score"><b>'+score+'</b><span>out of 100</span></p><p class="bz-r-band">'+esc(band)+'</p>';
    if(gaps.length){
      html+='<h3>Your fix plan, biggest gap first</h3><ol class="bz-r-fixes">';
      gaps.forEach(function(g){
        html+='<li><b>'+esc(g.fix)+'</b>';
        if(g.diy){
          html+='<span class="bz-r-diy"><em>Free way to start:</em> '+esc(g.diy);
          if(g.help)html+=' <a href="'+esc(g.help)+'" target="_blank" rel="noopener">'+esc(g.label)+'</a>';
          html+='</span>';
        }
        html+='</li>';
      });
      html+='</ol>';
    }else{
      html+='<p>Every basic is covered. The next step is reach: a labeled Featured Placement puts you in front of visitors planning their trip.</p>';
    }
    html+='<p class="bz-r-pkg">If you would rather we do it: <b>'+esc(pkg)+'</b></p>';
    html+='<div class="bz-r-acts"><a class="bz-btn" href="#start" data-bz-send>'+(gaps.length?'Ask us to do this':'Ask about Featured Placement')+'</a>';
    if(navigator.clipboard&&window.isSecureContext)html+='<button type="button" data-bz-copy>Copy plan</button>';
    if(window.print)html+='<button type="button" data-bz-print>Print</button>';
    html+='</div><p class="bz-r-note" data-bz-acts-msg role="status" aria-live="polite">Scored by fixed rules, not AI. Nothing has been sent.</p>';
    out.innerHTML=html;out.hidden=false;out.focus();
    last={score:score,pkg:pkg,gaps:gaps};
    track('scorecard_complete',{score:score,package:pkg});
  });

  function planText(){
    var t='ShoreList Local Visibility Scorecard: '+last.score+'/100\n';
    last.gaps.forEach(function(g,i){t+='\n'+(i+1)+'. '+g.fix+(g.diy?'\n   Free way to start: '+g.diy:'')+(g.help?'\n   '+g.help:'')+'\n'});
    return t+'\nshorelist.net/business#scorecard';
  }
  out.addEventListener('click',function(e){
    if(!e.target.closest)return;
    var note=out.querySelector('[data-bz-acts-msg]');
    if(e.target.closest('[data-bz-copy]')&&last){
      navigator.clipboard.writeText(planText()).then(function(){if(note)note.textContent='Plan copied. Paste it anywhere.';track('scorecard_copy',{score:last.score})},function(){if(note)note.textContent='Copy did not work here. Try Print instead.'});
      return;
    }
    if(e.target.closest('[data-bz-print]')){track('scorecard_print',{});window.print();return}
    var a=e.target.closest('[data-bz-send]');if(!a||!last)return;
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
