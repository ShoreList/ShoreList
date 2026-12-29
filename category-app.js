var CAT_DATA={
  'ghost-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-ghost" xlink:href="#i-ghost"/></svg>',title:'Ghost Tours',sub:'Guided walks through Wilmington\'s historic streets with local guides.'},
  'museums':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-train" xlink:href="#i-train"/></svg>',title:'Museums & Attractions',sub:'Wilmington\'s museums and historic attractions, with hours, links and local events.'},
  'walking-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-compass" xlink:href="#i-compass"/></svg>',title:'Walking & History Tours',sub:'Guided historic strolls through downtown Wilmington and Carolina Beach: architecture, art, prohibition history, and coastal stories with Founding Partner Amanda Leese.'},
  'film-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-film" xlink:href="#i-film"/></svg>',title:'Film & TV Location Tours',sub:'Explore the real sets and locations behind Wilmington\'s film and TV history, guided by someone from the local industry.'},
  'fishing-charters':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-fish" xlink:href="#i-fish"/></svg>',title:'Fishing Charters',sub:'Half and full-day offshore charters from Carolina Beach and Wrightsville Beach.'},
  'kayak-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-kayak" xlink:href="#i-kayak"/></svg>',title:'Kayak Tours',sub:'Guided paddle adventures through tidal creeks, salt marshes, and barrier islands of coastal NC.'},
  'river-cruises':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-ship" xlink:href="#i-ship"/></svg>',title:'River Cruises',sub:'Sunset and sightseeing cruises along the Wilmington waterfront and Cape Fear River.'},
  'surf-lessons':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-surf" xlink:href="#i-surf"/></svg>',title:'Surf Lessons',sub:'Learn to surf at Wrightsville Beach with local instructors.'},
  'paddleboard':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-paddleboard" xlink:href="#i-paddleboard"/></svg>',title:'Paddleboard & SUP',sub:'Stand-up paddleboard rentals and guided lessons on the calm coastal waterways.'},
  'bike-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-bike" xlink:href="#i-bike"/></svg>',title:'Bike Tours',sub:'Guided rides through Wilmington\'s historic districts, riverfront, and beachfront communities.'},
  'wildlife-tours':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-dolphin" xlink:href="#i-dolphin"/></svg>',title:'Wildlife Tours',sub:'Dolphin watches, birding excursions, and guided nature tours along the NC coast.'},
  'ebike-rentals':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-ebike" xlink:href="#i-ebike"/></svg>',title:'E-Bike Rentals',sub:'Explore the islands and beach communities on electric bikes. No sweat required.'},
  'scooter-rentals':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-scooter" xlink:href="#i-scooter"/></svg>',title:'Scooter Rentals',sub:'Zip around the beach towns at your own pace.'},
  'fat-bike-rentals':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-bike" xlink:href="#i-bike"/></svg>',title:'Fat Bike Rentals',sub:'Wide-tire bikes built for the sand. Ride the beach the way the locals do.'},
  'sailboat-rides':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-sailboat" xlink:href="#i-sailboat"/></svg>',title:'Sailboat Rides',sub:'Private and group sailing experiences along the North Carolina coastline.'},
  'nature-walks':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-leaf" xlink:href="#i-leaf"/></svg>',title:'Nature Walking Tours',sub:'Guided walks through maritime forests, cypress swamps, and coastal trails.'},
  'beach-photography':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-camera" xlink:href="#i-camera"/></svg>',title:'Beach Photography',sub:'Family portraits, engagement sessions, and couples photos on the beach at golden hour.'},
  'beach-picnics':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-basket" xlink:href="#i-basket"/></svg>',title:'Beach Picnics',sub:'Fully set-up private picnic experiences delivered to the beach. You just show up.'},
  'beach-chairs':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-umbrella" xlink:href="#i-umbrella"/></svg>',title:'Beach Chair Rentals',sub:'Chairs, umbrellas, and beach gear delivered and set up before you arrive.'},
  'jet-ski-rentals':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-jetski" xlink:href="#i-jetski"/></svg>',title:'Jet Ski Rentals',sub:'Hit the open water on a jet ski. Rentals available at Carolina Beach and Wrightsville Beach.'},
  'golf-cart-rentals':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-golf" xlink:href="#i-golf"/></svg>',title:'Golf Cart Rentals',sub:'Cruise the beach communities in a golf cart. The most fun way to explore the island.'},
  'wellness':{icon:'<svg class="ico-lg cd-svg" aria-hidden="true" focusable="false"><use href="#i-lotus" xlink:href="#i-lotus"/></svg>',title:'Wellness & Spa',sub:'Yoga on the beach, reiki, massage, spas, and mindful coastal retreats on the NC coast.'}
};

/* Bookable experiences come from /operators-public.json (built from data/operators.json by
   tools/build-operators-public.mjs; see data/README.md). Prices are display-only: the server prices every order. */
var OPS={};
var CANCEL_H=24; // overwritten from the data file

/* CALENDAR ENGINE */
var SLOT_CAP=25; // max guests per tour time slot, enforced again server-side
var CS={};
var MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
var DW=['Su','Mo','Tu','We','Th','Fr','Sa'];

/* First date the schedule runs, from tomorrow on (null if none within a year). Display only: real seats come from get-availability. */
function nextRun(sched){
  if(!sched||!sched.days) return null;
  var d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()+1);
  for(var i=0;i<370;i++){
    var ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    if(sched.days.indexOf(d.getDay())!==-1&&(!sched.months||sched.months.indexOf(d.getMonth())!==-1)&&getSlots(sched,ds).length) return new Date(d);
    d.setDate(d.getDate()+1);
  }
  return null;
}
function bookLbl(op){return 'Check Dates &amp; Book <span class="ob-price">'+esc(op.price)+' '+esc(op.priceLabel)+'</span>';}
/* A tour whose next real date is more than a month away is not running this season. */
function seasonLater(sched){
  var nd=nextRun(sched); if(!nd) return null;
  var soon=new Date(); soon.setHours(0,0,0,0); soon.setDate(soon.getDate()+31);
  return nd>soon?nd:null;
}
function openLbl(op){
  var nd=seasonLater(op.schedule);
  return nd?'See '+MN[nd.getMonth()]+' dates':bookLbl(op);
}
/* Map link for a meeting point named in the note ("Starts at Front Street Inn."). Search only: no coordinates are invented. */
/* The note with the map link placed right after the meeting-point sentence. */
function noteHtml(op){
  var n=String(op.note||''), m=/\b(?:starts|meets?) at [^.]+\./i.exec(n); if(!m) return esc(n);
  var end=m.index+m[0].length-1; // just before the period: "Starts at Front Street Inn (map)."
  return esc(n.slice(0,end))+' ('+mapLink(op)+')'+esc(n.slice(end));
}
function mapLink(op){
  var m=/\b(?:starts|meets?) at ([^.]+)\./i.exec(op.note||''); if(!m) return '';
  var town=(op.tags||[]).indexOf('Carolina Beach')!==-1?'Carolina Beach, NC':'Wilmington, NC';
  return '<a class="op-map" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(m[1]+', '+town)+'" target="_blank" rel="noopener">map<span class="op-sr"> of '+esc(m[1])+' (opens in a new tab)</span></a>';
}
function ico(n){return '<svg class="ico-sm" aria-hidden="true" focusable="false"><use href="#i-'+n+'" xlink:href="#i-'+n+'"/></svg>';}
function calInit(id,sched){
  var n=new Date(), nr=nextRun(sched);
  if(nr&&(nr.getFullYear()>n.getFullYear()||nr.getMonth()>n.getMonth())) n=nr;
  CS[id]={y:n.getFullYear(),m:n.getMonth(),date:null,slot:null,sched:sched,booked:{},loaded:{}};
  calDraw(id);
  calLoad(id,n.getFullYear(),n.getMonth()+1);
}

function calDraw(id){
  var s=CS[id]; if(!s) return;
  var ml=document.getElementById('cm-'+id); if(ml) ml.textContent=MN[s.m]+' '+s.y;
  var g=document.getElementById('cg-'+id); if(!g) return;
  var today=new Date(); today.setHours(0,0,0,0);
  var tmrw=new Date(today); tmrw.setDate(tmrw.getDate()+1);
  var first=new Date(s.y,s.m,1);
  var dim=new Date(s.y,s.m+1,0).getDate();
  var fdow=first.getDay();
  var ae=document.activeElement, keep=ae&&g.contains(ae)?ae.getAttribute('data-date'):null;
  var h=''; DW.forEach(function(d){h+='<div class="cal-dh" aria-hidden="true">'+d+'</div>';}); 
  for(var i=0;i<fdow;i++) h+='<div class="cal-d empty" aria-hidden="true"></div>';
  for(var day=1;day<=dim;day++){
    var dt=new Date(s.y,s.m,day); dt.setHours(0,0,0,0);
    var ds=pad(s.y)+'-'+pad(s.m+1)+'-'+pad(day);
    var dow=dt.getDay();
    var past=dt<tmrw;
    var daySlots=getSlots(s.sched,ds);
    var avail=!past&&s.sched.days.indexOf(dow)!==-1&&(!s.sched.months||s.sched.months.indexOf(s.m)!==-1)&&daySlots.length>0;
    var sel=s.date===ds;
    var tod=dt.getTime()===today.getTime();
    var cls='cal-d'+(past?' past':avail?' yes':' no')+(sel?' picked':'')+(tod&&!sel?' today-ring':'');
    var oc=avail?' onclick="cpick(\''+id+'\',\''+ds+'\')\"':' disabled';
    var al=dt.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})+(avail?(sel?', selected':', available'):', unavailable');
    h+='<button type="button" class="'+cls+'" data-date="'+ds+'" aria-label="'+al+'"'+(avail?' tabindex="-1" aria-pressed="'+(sel?'true':'false')+'"':'')+oc+'>'+day+'</button>';
  }
  g.innerHTML=h;
  if(!g.getAttribute('data-kb')){g.setAttribute('data-kb','1');g.addEventListener('keydown',calKey);}
  // one Tab stop in the grid (roving tabindex): the focused day, else the picked day, else the first available day
  var kb=(keep&&g.querySelector('button[data-date="'+keep+'"]:not([disabled])'))||(s.date&&g.querySelector('button[data-date="'+s.date+'"]:not([disabled])'))||g.querySelector('button.cal-d:not([disabled])');
  if(kb){kb.setAttribute('tabindex','0');if(keep)kb.focus({preventScroll:true});}
  else if(keep){var ar=g.parentNode.querySelectorAll('.cal-arrow');if(ar[1])ar[1].focus({preventScroll:true});}
  if(s.date) slotDraw(id);
}

// arrow keys move between available days (Tab, Enter and Space work natively on the buttons)
function calKey(e){
  var b=e.target&&e.target.closest?e.target.closest('button.cal-d'):null; if(!b) return;
  if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();var cid=this.id.slice(3);if(e.key==='PageDown')cnext(cid);else cprev(cid);return;}
  var step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
  if(!step) return;
  var all=[].slice.call(this.querySelectorAll('button.cal-d')), i=all.indexOf(b)+step;
  while(i>=0&&i<all.length&&all[i].disabled) i+=step;
  e.preventDefault();
  if(i>=0&&i<all.length){b.setAttribute('tabindex','-1');all[i].setAttribute('tabindex','0');all[i].focus();}
}
function cpick(id,ds){
  var s=CS[id]; if(!s) return;
  s.date=ds; s.slot=null;
  document.getElementById('hd-'+id).value='';
  document.getElementById('ht-'+id).value='';
  sumHide(id);
  calDraw(id);
  slotDraw(id);
}

function getSlots(sched,dateStr){
  if(sched.rules&&dateStr){
    for(var i=0;i<sched.rules.length;i++){var r=sched.rules[i];
      if(r.mdFrom&&r.mdUntil){
        var md=dateStr.slice(5);
        var hit=r.mdFrom<=r.mdUntil?(md>=r.mdFrom&&md<=r.mdUntil):(md>=r.mdFrom||md<=r.mdUntil);
        if(hit)return r.slots;
      } else {
        if(r.from&&dateStr<r.from)continue;
        if(r.until&&dateStr>r.until)continue;
        return r.slots;
      }
    }
  }
  return sched.slots;
}
function slotDraw(id){
  var s=CS[id]; if(!s||!s.date) return;
  var w=document.getElementById('sw-'+id); if(!w) return;
  var taken=s.booked[s.date]||{};
  var do2=new Date(s.date+'T12:00:00');
  var lbl=do2.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  var ae=document.activeElement, keep=ae&&w.contains(ae)?ae.getAttribute('data-slot'):null;
  var h='<div class="slots-area"><div class="slots-for" id="sf-'+id+'">Available times for <strong>'+lbl+'</strong></div><div class="slots-row" role="group" aria-labelledby="sf-'+id+'">';
  var slotsForDate=getSlots(s.sched,s.date);
  var slotCap=s.sched.cap||SLOT_CAP;
  slotsForDate.forEach(function(sl){
    var tk=(taken[sl]||0)>=slotCap;
    var pk=s.slot===sl;
    var cls='slt'+(tk?' slt-taken':'')+(pk?' slt-picked':'');
    var oc=tk?' disabled':' onclick="spick(\''+id+'\',\''+sl.replace(/'/g,"\\'")+'\')"';
    h+='<button type="button" class="'+cls+'" data-slot="'+esc(sl)+'"'+(tk?'':' aria-pressed="'+(pk?'true':'false')+'"')+oc+'>'+sl+(tk?'<span class="slt-sub">Sold Out</span>':'')+'</button>';
  });
  h+='</div></div>';
  w.innerHTML=h;
  if(keep){var bs=w.querySelectorAll('button.slt');for(var k=0;k<bs.length;k++){if(bs[k].getAttribute('data-slot')===keep&&!bs[k].disabled){bs[k].focus({preventScroll:true});break;}}}
}

function spick(id,sl){
  var s=CS[id]; if(!s) return;
  s.slot=sl;
  document.getElementById('hd-'+id).value=s.date;
  document.getElementById('ht-'+id).value=sl;
  sumShow(id);
  slotDraw(id);
  var sum=document.getElementById('ss-'+id);
  if(sum) setTimeout(function(){sum.scrollIntoView({behavior:'smooth',block:'nearest'});},60);
}

function sumShow(id){
  var s=CS[id]; var el=document.getElementById('ss-'+id); if(!el||!s||!s.date||!s.slot) return;
  var do2=new Date(s.date+'T12:00:00');
  var fmt=do2.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  el.innerHTML='&#10003;&nbsp; <strong>'+fmt+' at '+s.slot+'</strong> selected, tap below to confirm';
  el.classList.add('on');
}
function sumHide(id){var el=document.getElementById('ss-'+id); if(el) el.classList.remove('on');}

function cprev(id){var s=CS[id];if(!s)return;if(s.m===0){s.m=11;s.y--;}else s.m--;s.date=null;s.slot=null;var sw=document.getElementById('sw-'+id);if(sw)sw.innerHTML='';sumHide(id);calDraw(id);calLoad(id,s.y,s.m+1);}
function cnext(id){var s=CS[id];if(!s)return;if(s.m===11){s.m=0;s.y++;}else s.m++;s.date=null;s.slot=null;var sw=document.getElementById('sw-'+id);if(sw)sw.innerHTML='';sumHide(id);calDraw(id);calLoad(id,s.y,s.m+1);}

function calLoad(id,y,m){
  var key=y+'-'+m; var s=CS[id]; if(!s||s.loaded[key]) return;
  s.loaded[key]=true;
  fetch('/.netlify/functions/get-availability?operatorId='+encodeURIComponent(id)+'&year='+y+'&month='+m)
    .then(function(r){return r.json();})
    .then(function(data){
      (data.booked||[]).forEach(function(b){
        if(!b.date||!b.timeSlot) return;
        if(!s.booked[b.date]) s.booked[b.date]={};
        s.booked[b.date][b.timeSlot]=(s.booked[b.date][b.timeSlot]||0)+(parseInt(b.guests,10)||1);
      });
      calDraw(id);
    }).catch(function(){});
}

function pad(n){return String(n).padStart(2,'0');}

/* FORM */
  // Calendar init - bookings coming soon
function getCat(){return window.__CAT||new URLSearchParams(window.location.search).get('cat')||'';}
var TOUR_PAGE={'wwt-candlelight':'/tours/holiday-victorians-by-candlelight','wwt-original':'/tours/history-architecture-walking-tour','wwt-happyhour':'/tours/historic-happy-hour-tour','wwt-speakeasy':'/tours/speakeasy-walking-tour','cbt-mural':'/tours/carolina-beach-mural-tour','cbt-divebar':'/tours/carolina-beach-dive-bar-tour'};
function rich(s){return esc(s).replace(/&lt;(\/?)(em|strong)&gt;/g,'<$1$2>');}
function esc(s){return String(s).replace(/&(?!#?\w+;)/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

function renderMuseumsCategory(){
  var container=document.getElementById('mc');
  if(!container) return;
  var h='';
  h+='<div class="section-label">Downtown Museum</div>';
  h+='<h2 class="section-title">Wilmington\u2019s <em>Museums</em></h2>';
  h+='<p class="section-sub">Real local institutions: explore what makes this coast worth remembering.</p>';
  h+='<div class="operator-grid">';
  h+='<div class="op-card" id="card-railroad-museum"><div class="op-card-body">';
  h+='<div class="op-card-header"><div><div class="op-live-badge"><span class="op-live-dot"></span>Downtown Museum</div><div class="op-business-name">Wilmington Railroad Museum</div><div class="op-operator-name">505 Nutt Street &nbsp;&middot;&nbsp; Downtown Wilmington &nbsp;&middot;&nbsp; Since 1979</div></div><div class="op-price-tag"><div class="op-price">From $8</div><div class="op-price-label">per person</div></div></div>';
  h+='<p class="op-desc">Climb aboard a real 1911 Baldwin steam locomotive, walk through a life-size caboose, and watch 20+ model trains run through a 1,600 sq ft layout, all inside an authentic 1883 freight warehouse from Wilmington\u2019s days as headquarters of the Atlantic Coast Line Railroad. A 501(c)(3) nonprofit, fun for every age, and open rain or shine.</p>';
  h+='<div class="op-tags"><span class="op-tag">All Ages</span><span class="op-tag">Rain or Shine</span><span class="op-tag">1911 Steam Locomotive</span><span class="op-tag">20+ Model Trains</span><span class="op-tag">Downtown</span></div>';
  h+='<div class="op-divider"></div>';
  h+='<div style="display:flex;flex-wrap:wrap;gap:16px;font-size:0.78rem;color:#0E1F33;font-weight:500;margin:0 0 14px;"><span>&#10003; Tickets at the door</span><span>&#10003; Supports a local nonprofit</span></div>';
  h+='<div class="op-book-row"><a href="/wilmington-railroad-museum" class="btn-sub" style="width:100%;font-size:1rem;display:block;text-align:center;text-decoration:none;box-sizing:border-box;">View Tickets, Hours &amp; Events &#8594;</a></div>';
  h+='</div></div>';
  h+='</div>';
  h+='<div style="margin-top:28px;text-align:center;background:var(--cream,#D9C7A3);border:1.5px dashed var(--coral,#B5362F);border-radius:14px;padding:22px 24px;">';
  h+='<div style="font-weight:500;color:var(--teal,#0E1F33);font-size:1.02rem;margin-bottom:6px;">More museums &amp; attractions joining soon</div>';
  h+='<div style="font-size:0.9rem;color:#0E1F33;line-height:1.7;max-width:520px;margin:0 auto;">Run a museum, historic site, or attraction in Wilmington or at the beaches? <a href="/join" style="color:var(--coral,#B5362F);font-weight:500;">Partner with ShoreList &#8594;</a></div>';
  h+='</div>';
  container.innerHTML=h;
}
function renderPage(){
  var cat=getCat(); var d=CAT_DATA[cat]; if(!d){window.location.replace('/things-to-do');return;}
  if(!window.__CAT)document.title=d.title+' | ShoreList Wilmington, NC';
  document.body.setAttribute('data-cat',cat);
  document.getElementById('hico').innerHTML=d.icon;
  document.getElementById('htitle').textContent=window.__H1||d.title;
  if(!window.__CAT)document.getElementById('hsub').textContent=String(d.sub).replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(+n);});
  document.getElementById('hbc').textContent=d.title;
  if(cat==='museums'){renderMuseumsCategory();return;}
  var ops=OPS[cat]||[];
  var liveOps=ops.filter(function(o){return o.live;});

  var h='';
  if(ops.length>0){
    h+='<div class="section-label">Book an Experience</div>';
    h+='<h2 class="section-title">Our <em>Local Operators</em></h2>';
    h+= liveOps.length>0
      ? '<p class="section-sub">Pick an experience, choose a date and time, and check out securely with Stripe.</p>'
      : '<p class="section-sub">Bookings open soon. Drop your email below or <a href="/waitlist" style="color:var(--coral);font-weight:500;">join the full waitlist</a> to tell us more about your trip.</p>';
    h+='<div class=\"guarantee-bar\">';
    h+='<div class=\"gb-text\">ShoreList Guarantee: <span>Operators we know personally. Full refund if you cancel '+CANCEL_H+'+ hours before your experience.</span></div>';
    h+='</div>';
    h+='<div class=\"operator-grid\">';
    var nr={}; ops.forEach(function(o){nr[o.id]=o.live?nextRun(o.schedule):null;});
    var soon=new Date(); soon.setHours(0,0,0,0); soon.setDate(soon.getDate()+31);
    ops.slice().sort(function(a,b){
      if(!!a.live!==!!b.live) return a.live?-1:1;
      var x=nr[a.id], y=nr[b.id]; if(!x||!y) return (x?-1:y?1:0);
      return x-y;
    }).forEach(function(op){
      var oid=esc(op.id), nd=nr[op.id], later=nd&&nd>soon;
      var dur=''; (op.tags||[]).forEach(function(t){if(!dur&&/\b(hours?|hrs?|minutes?|mins?)\b/i.test(t))dur=t;});
      h+='<div class="op-card" id="card-'+oid+'">';
      h+='<div class="op-card-body">';
      h+='<div class="op-card-header"><div><div class="op-live-badge'+(later?' later':'')+'">'+(later?'':'<span class="op-live-dot"></span>')+(op.live?(later?'Season opens '+MN[nd.getMonth()]:'Booking now'):'Waitlist Open')+'</div><div class="op-business-name">'+esc(op.business)+'</div><div class="op-operator-name">'+esc(op.operator)+' &nbsp;&middot;&nbsp; '+esc(op.title)+'</div></div><div class="op-price-tag"><div class="op-price">'+esc(op.price)+'</div><div class="op-price-label">'+esc(op.priceLabel)+'</div></div></div>';
      h+='<p class="op-desc">'+rich(op.desc)+'</p>';
      h+='<div class="op-tags">'; op.tags.forEach(function(t){if(t!==dur)h+='<span class="op-tag">'+esc(t)+'</span>';}); h+='</div>';
      h+='<div class="op-divider"></div>';
      h+='<ul class="op-facts">';
      if(op.note) h+='<li>'+(/\b(starts|meets?) at\b/i.test(op.note)?ico('pin'):'<span class="op-dot" aria-hidden="true"></span>')+'<span>'+noteHtml(op)+'</span></li>';
      if(dur) h+='<li>'+ico('clock')+'<span>'+esc(dur)+'</span></li>';
      if(op.live) h+='<li>'+ico('check')+'<span>Free cancellation up to '+CANCEL_H+' hours before</span></li>';
      h+='</ul>';
      if(op.live){
        h+='<div class="op-book-row"><button type="button" class="btn-sub" style="width:100%;font-size:1rem;" id="ob-'+oid+'" aria-expanded="false" aria-controls="bf-'+oid+'" onclick="toggleBook(\''+oid+'\')">'+openLbl(op)+'</button></div>';
        if(TOUR_PAGE[op.id]) h+='<p class="op-desc"><a href="'+TOUR_PAGE[op.id]+'">Read the tour page</a></p>';
      } else {
        h+='<div class="op-book-row"><div class="op-book-note-pre">Bookings open <strong>soon</strong>. Join the early list to lock your spot before we open to the public.</div></div>';
      }
      h+='</div>'; // end op-card-body
      if(op.live){
        h+='<div class="book-form-wrap" id="bf-'+oid+'">';
        h+='<div class="book-form-title">Book: '+esc(op.business)+'</div>';
        h+='<div class="cal-section"><div class="cal-lbl">1 &middot; Pick a Date</div>';
        h+='<div class="cal-box">';
        h+='<div class="cal-hd"><button type="button" class="cal-arrow" onclick="cprev(\''+oid+'\')" aria-label="Previous month">&#8592;</button><div class="cal-mlbl" id="cm-'+oid+'" aria-live="polite"></div><button type="button" class="cal-arrow" onclick="cnext(\''+oid+'\')" aria-label="Next month">&#8594;</button></div>';
        h+='<div class="cal-g" id="cg-'+oid+'" role="group" aria-label="Choose a date. Arrow keys move between available days, Page Up and Page Down change the month."></div><div class="cal-kb" aria-hidden="true">Arrow keys move between days &middot; Enter selects</div>';
        h+='<div id="sw-'+oid+'" aria-live="polite"></div>';
        h+='<div class="bk-sel-summary" id="ss-'+oid+'" role="status"></div>';
        h+='</div></div>';
        h+='<input type="hidden" id="hd-'+oid+'"/><input type="hidden" id="ht-'+oid+'"/>';
        h+='<div class="cal-lbl" style="margin:22px 0 12px;">2 &middot; Your Details</div>';
        h+='<div class="bk-row">';
        h+='<div class="bk-field"><label class="bk-label" for="bn-'+oid+'">Full Name *</label><input class="bk-input" type="text" id="bn-'+oid+'" placeholder="Your name" autocomplete="name"/></div>';
        h+='<div class="bk-field"><label class="bk-label" for="be-'+oid+'">Email *</label><input class="bk-input" type="email" id="be-'+oid+'" placeholder="your@email.com" autocomplete="email"/></div>';
        h+='</div>';
        h+='<div class="bk-row">';
        h+='<div class="bk-field"><label class="bk-label" for="bp-'+oid+'">Phone (optional)</label><input class="bk-input" type="tel" id="bp-'+oid+'" placeholder="(910) 555-0100" autocomplete="tel"/></div>';
        h+='<div class="bk-field"><label class="bk-label" for="bs-'+oid+'">Party Size</label><select class="bk-input" id="bs-'+oid+'" onchange="updTotal(\''+oid+'\')">';
        for(var g=1;g<=8;g++){h+='<option value="'+g+'">'+g+' Guest'+(g>1?'s':'')+'</option>';}
        h+='</select></div>';
        h+='</div>';
        h+='<div class="bk-row full"><div class="bk-field"><label class="bk-label" for="bo-'+oid+'">Notes for Your Guide (optional)</label><textarea class="bk-input" id="bo-'+oid+'" placeholder="Anything we should know? Mobility needs, celebrations, questions&hellip;"></textarea></div></div>';
        h+='<div class="dep-row"><div><div class="dep-lbl">Total: <span id="bqty-'+oid+'">1 guest</span></div><div class="dep-note">Includes 7% NC sales tax &middot; Paid securely via Stripe &middot; Full refund if you cancel '+CANCEL_H+'+ hours before</div></div><div class="dep-amt" id="btot-'+oid+'">'+esc(op.price)+'</div></div>';
        h+='<p class="bk-legal">By booking through ShoreList you acknowledge activities involve inherent risks and agree to our <a href="/legal#risk">Terms &amp; Assumption of Risk</a>. Full refunds available with '+CANCEL_H+'+ hours cancellation notice. Operators are independent contractors, not employees of ShoreList.</p>';
        h+='<div class="bk-err" id="berr-'+oid+'" role="alert"></div>';
        h+='<div class="bk-acts"><button type="button" class="btn-sub" id="bb-'+oid+'" onclick="doBook(\''+oid+'\')">Confirm &amp; Pay '+esc(op.price)+' &#8594;</button></div>';
        h+='</div>';
      } else {
        h+='<div style="padding:0 40px 32px;">';
        h+='<div class="prelaunch-card">';
        h+='<div class="plc-left"><div class="plc-tag">&#10022; Email Waitlist</div><div class="plc-title">Get updates from '+esc(op.business)+'</div><div class="plc-sub">Sign up for email updates. This does not reserve a spot.</div></div>';
        h+='<div class="plc-form"><input class="plc-input" type="email" id="plc-'+oid+'" aria-label="Email address" placeholder="your@email.com" autocomplete="email"/><button class="plc-btn" onclick="doPrelaunch(\''+oid+'\',\''+esc(op.business)+'\')">Notify Me &#8594;</button><div class="plc-done" id="plcd-'+oid+'" role="status" aria-live="polite" tabindex="-1"></div></div>';
        h+='</div>';
        h+='</div>';
      }
      h+='</div>'; // end op-card
    });
    h+='</div>'; // end operator-grid
  } else {
    h+='<div class="coming-soon"><span class="cs-ico">'+d.icon+'</span><h2 class="cs-title">'+esc(d.title)+': Coming Soon</h2><p class="cs-sub">We\'re signing local operators right now. Sign up for email updates about this category.</p><div class="notify-form"><input class="notify-inp" type="email" id="ni-'+esc(cat)+'" aria-label="Email address" placeholder="your@email.com" autocomplete="email"/><button class="btn-notify" onclick="doNotify(\''+esc(cat)+'\',\''+esc(d.title)+'\')">Notify Me</button></div><div class="notify-done" id="nd-'+esc(cat)+'" role="status" aria-live="polite" tabindex="-1"></div></div>';
  }

  h+='<div class="list-cta"><div class="lc-text"><div class="lc-tag">For Local Operators</div><div class="lc-title">Run a '+esc(d.title)+' business in Wilmington?</div><div class="lc-sub">Get listed on ShoreList free. No upfront cost, no monthly fees. Commission only on completed bookings. We put your listing directly in front of visitors who are already looking for something to do.</div></div><a href="/join" class="lc-btn">List Your Business Free &rarr;</a></div>';

  // Generated pages already end with photo cards for related categories (.seo-more), so the icon tiles only show where those are missing.
  if(!document.querySelector('.seo-more')){
  h+='<div class="more-sec"><div class="section-label">Keep Exploring</div><h2 class="section-title">More Adventures Await</h2><div class="more-grid">';
  var shown=0; var keys=Object.keys(CAT_DATA);
  for(var i=0;i<keys.length&&shown<8;i++){
    var k=keys[i]; if(k===cat) continue;
    var cd=CAT_DATA[k]; var hasOps=OPS[k]&&OPS[k].length>0; var liveNow=hasOps&&OPS[k].some(function(o){return o.live;});
    h+='<a class="more-card" href="/things-to-do/'+esc(k)+'"><div class="more-ico">'+cd.icon+'</div><div class="more-name">'+esc(cd.title)+'</div>'+(liveNow?'<div class="more-live">Live Now</div>':hasOps?'<div class="more-live">Live Soon</div>':'')+'</a>';
    shown++;
  }
  h+='</div></div>';
  }

  var ni=document.getElementById('ni-'+cat),nv=ni&&ni.value,nf=ni&&document.activeElement===ni; // keep an email typed into the prerendered card
  var nq=document.querySelector('#mc .btn-notify[data-q]'); // Notify pressed before this script loaded
  var mcEl=document.getElementById('mc'),ld=mcEl.querySelector('section.ld'); // the local directory may have landed in the prerendered card first
  var gb=document.getElementById('ghost-banner'),fp=document.getElementById('fp-banner'); // the ghost tours and partner banners are added before this redraw
  mcEl.innerHTML=h;
  if(fp)mcEl.insertBefore(fp,mcEl.firstChild);
  if(gb)mcEl.insertBefore(gb,mcEl.firstChild);
  if(ld){var lc=mcEl.querySelector('.list-cta');if(lc)mcEl.insertBefore(ld,lc);else mcEl.appendChild(ld);}
  if(nv||nf){ni=document.getElementById('ni-'+cat);if(ni){ni.value=nv||'';if(nf)ni.focus();}}
  if(nq&&nv)doNotify(cat,d.title);
}

function getOp(id){
  var ops=OPS[getCat()]||[]; for(var i=0;i<ops.length;i++){if(ops[i].id===id)return ops[i];} return null;
}
function toggleBook(id){
  var f=document.getElementById('bf-'+id); if(!f)return;
  var open=f.classList.toggle('open');
  var b=document.getElementById('ob-'+id);
  if(b)b.setAttribute('aria-expanded',open?'true':'false');
  var op=getOp(id);
  if(b&&op)b.innerHTML=open?'Hide dates &#8593;':openLbl(op);
  if(open){
    if(!CS[id]&&op)calInit(id,op.schedule);
    updTotal(id);
    setTimeout(function(){f.scrollIntoView({behavior:'smooth',block:'nearest'});},80);
  }
}
function fmtUsd(c){return '$'+(c%100===0?(c/100):(c/100).toFixed(2));}
var TAX_RATE=0.07; // overwritten from the data file (NC: 4.75% state + 2.25% New Hanover County)
function updTotal(id){
  var op=getOp(id); if(!op)return;
  var sel=document.getElementById('bs-'+id);
  var n=sel?parseInt(sel.value,10)||1:1;
  var sub=op.priceCents*n;
  var tax=Math.round(sub*TAX_RATE);
  var tot=sub+tax;
  var q=document.getElementById('bqty-'+id); if(q)q.textContent=n+' guest'+(n>1?'s':'')+' \u00d7 '+op.price+' + '+fmtUsd(tax)+' tax';
  var t=document.getElementById('btot-'+id); if(t)t.textContent=fmtUsd(tot);
  var bb=document.getElementById('bb-'+id); if(bb&&!bb.disabled)bb.innerHTML='Confirm &amp; Pay '+fmtUsd(tot)+' &#8594;';
}
function doBook(id){
  var op=getOp(id); if(!op)return;
  var err=document.getElementById('berr-'+id);
  function fail(m){if(err){err.textContent=m;err.style.display='block';}}
  if(err)err.style.display='none';
  var s=CS[id]||{};
  var date=(document.getElementById('hd-'+id)||{}).value||s.date||'';
  var slot=(document.getElementById('ht-'+id)||{}).value||s.slot||'';
  if(!date||!slot){fail('Pick a date and time slot on the calendar above first.');return;}
  var name=(document.getElementById('bn-'+id)||{}).value||''; name=name.trim();
  var email=(document.getElementById('be-'+id)||{}).value||''; email=email.trim();
  if(!name){fail('Please enter your full name.');return;}
  if(!email||email.indexOf('@')===-1||email.indexOf('.')===-1){fail('Please enter a valid email. Your confirmation and tickets go there.');return;}
  var phone=((document.getElementById('bp-'+id)||{}).value||'').trim();
  var size=parseInt((document.getElementById('bs-'+id)||{}).value,10)||1;
  var notes=((document.getElementById('bo-'+id)||{}).value||'').trim();
  var btn=document.getElementById('bb-'+id);
  if(btn){btn.disabled=true;btn.textContent='Opening secure checkout\u2026';}
  fetch('/.netlify/functions/create-checkout',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({operatorId:id,operatorName:op.operator,category:getCat(),categoryLabel:op.business,guestName:name,guestEmail:email,guestPhone:phone,date:date,timeSlot:slot,partySize:size,notes:notes,priceInCents:op.priceCents,attrib:window.ShoreAttrib?window.ShoreAttrib.get():undefined})
  }).then(function(r){return r.json().then(function(d){return {ok:r.ok,d:d};});})
  .then(function(res){
    if(res.ok&&res.d&&res.d.url){window.location.href=res.d.url;}
    else{throw new Error((res.d&&res.d.error)||'Checkout could not be started');}
  }).catch(function(e){
    if(btn){btn.disabled=false;updTotal(id);}
    fail('Something went wrong opening checkout. Please try again in a moment. ('+e.message+')');
  });
}

function submitCategorySignup(inputId,statusId,buttonSelector,data,hideRow){
  var inp=document.getElementById(inputId);
  var status=document.getElementById(statusId);
  if(!inp||!status)return;
  var row=inp.parentElement;
  var btn=row.querySelector(buttonSelector);
  if(!btn||btn.disabled)return;
  var email=inp.value.trim();
  function message(text){status.textContent=text;status.style.display='block';}
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){
    message('Please enter a valid email address.');
    inp.focus();
    return;
  }
  btn.disabled=true;
  inp.readOnly=true;
  message('Sending your signup…');
  data.email=email;
  var controller=new AbortController();
  var timeout=setTimeout(function(){controller.abort();},12000);
  fetch('https://formspree.io/f/xeevzzqd',{
    method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json'},
    signal:controller.signal,body:JSON.stringify(data)
  }).then(function(response){
    if(!response.ok)throw new Error('Signup not accepted');
    message('Your signup was received.');
    if(hideRow)row.style.display='none';
    else{inp.style.display='none';btn.style.display='none';}
    status.focus();
  }).catch(function(){
    message('We couldn’t confirm your signup. Please try again.');
    status.focus();
  }).finally(function(){
    clearTimeout(timeout);
    inp.readOnly=false;
    btn.disabled=false;
  });
}
function doPrelaunch(id,business){
  submitCategorySignup('plc-'+id,'plcd-'+id,'.plc-btn',{type:'guest-waitlist',experience:business},false);
}
function doNotify(cat,title){
  submitCategorySignup('ni-'+cat,'nd-'+cat,'.btn-notify',{type:'coming-soon-notify',category:title},true);
}

var OPS_FAILED=false;
var OPS_READY=fetch('/operators-public.json',{credentials:'omit'}).then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.json();}).then(function(d){
  OPS=d.categories||{};
  if(d.cancellationHours>=0)CANCEL_H=d.cancellationHours;
  if(d.taxRate>=0&&d.taxRate<1)TAX_RATE=d.taxRate;
}).catch(function(e){OPS_FAILED=true;if(window.console)console.warn('operators-public.json failed',e);});
function tourBookForm(op){
  var oid=esc(op.id);
  var h='<div class="book-form-wrap open" id="bf-'+oid+'">';
  h+='<div class="book-form-title">Book: '+esc(op.business||op.title||'this walk')+'</div>';
  h+='<div class="cal-section"><div class="cal-lbl">1 · Pick a Date</div>';
  h+='<div class="cal-box">';
  h+='<div class="cal-hd"><button type="button" class="cal-arrow" onclick="cprev(\''+oid+'\')" aria-label="Previous month">←</button><div class="cal-mlbl" id="cm-'+oid+'" aria-live="polite"></div><button type="button" class="cal-arrow" onclick="cnext(\''+oid+'\')" aria-label="Next month">→</button></div>';
  h+='<div class="cal-g" id="cg-'+oid+'" role="group" aria-label="Choose a date. Arrow keys move between available days, Page Up and Page Down change the month."></div><div class="cal-kb" aria-hidden="true">Arrow keys move between days · Enter selects</div>';
  h+='<div id="sw-'+oid+'" aria-live="polite"></div>';
  h+='<div class="bk-sel-summary" id="ss-'+oid+'" role="status"></div>';
  h+='</div></div>';
  h+='<input type="hidden" id="hd-'+oid+'"/><input type="hidden" id="ht-'+oid+'"/>';
  h+='<div class="cal-lbl" style="margin:22px 0 12px;">2 · Your Details</div>';
  h+='<div class="bk-row">';
  h+='<div class="bk-field"><label class="bk-label" for="bn-'+oid+'">Full Name *</label><input class="bk-input" type="text" id="bn-'+oid+'" placeholder="Your name" autocomplete="name"/></div>';
  h+='<div class="bk-field"><label class="bk-label" for="be-'+oid+'">Email *</label><input class="bk-input" type="email" id="be-'+oid+'" placeholder="your@email.com" autocomplete="email"/></div>';
  h+='</div>';
  h+='<div class="bk-row">';
  h+='<div class="bk-field"><label class="bk-label" for="bp-'+oid+'">Phone (optional)</label><input class="bk-input" type="tel" id="bp-'+oid+'" placeholder="(910) 555-0100" autocomplete="tel"/></div>';
  h+='<div class="bk-field"><label class="bk-label" for="bs-'+oid+'">Party Size</label><select class="bk-input" id="bs-'+oid+'" onchange="updTotal(\''+oid+'\')">';
  for(var g=1;g<=8;g++){h+='<option value="'+g+'">'+g+' Guest'+(g>1?'s':'')+'</option>';}
  h+='</select></div>';
  h+='</div>';
  h+='<div class="bk-row full"><div class="bk-field"><label class="bk-label" for="bo-'+oid+'">Notes for Your Guide (optional)</label><textarea class="bk-input" id="bo-'+oid+'" placeholder="Anything we should know? Mobility needs, celebrations, questions"></textarea></div></div>';
  h+='<div class="dep-row"><div><div class="dep-lbl">Total: <span id="bqty-'+oid+'">1 guest</span></div><div class="dep-note">Includes 7% NC sales tax · Paid securely via Stripe</div></div><div class="dep-amt" id="btot-'+oid+'">'+esc(op.price)+'</div></div>';
  h+='<p class="bk-legal">By booking through ShoreList you acknowledge activities involve inherent risks and agree to our <a href="/legal#risk">Terms and Assumption of Risk</a>.</p>';
  h+='<div class="bk-err" id="berr-'+oid+'" role="alert"></div>';
  h+='<div class="bk-acts"><button type="button" class="btn-sub" id="bb-'+oid+'" onclick="doBook(\''+oid+'\')">Confirm and Pay '+esc(op.price)+'</button></div>';
  h+='</div>';
  return h;
}
function openTourBook(){
  var id=document.body.getAttribute('data-tour-page')||'';
  var form=document.getElementById('bf-'+id);
  var panel=document.getElementById('tour-book');
  if(form){
    form.classList.add('open');
    if(!CS[id]){var op=getOp(id); if(op) calInit(id,op.schedule);}
    updTotal(id);
  }
  if(panel) panel.scrollIntoView({behavior:'smooth',block:'start'});
}
function renderTourPage(){
  var id=document.body.getAttribute('data-tour-page')||'';
  var mount=document.getElementById('tour-book-form');
  if(!id||!mount) return;
  window.__CAT='walking-tours';
  var op=getOp(id);
  if(!op||!op.live){
    mount.innerHTML='<p>This walk is not open for booking. <a href="/waitlist">Join the waitlist</a>.</p>';
    return;
  }
  mount.innerHTML=tourBookForm(op);
  calInit(id,op.schedule);
  updTotal(id);
  var openers=document.querySelectorAll('[data-tour-book]');
  for(var i=0;i<openers.length;i++) openers[i].addEventListener('click',function(e){e.preventDefault();openTourBook();});
  var bar=document.getElementById('tour-book-bar');
  var panel=document.getElementById('tour-book');
  if(bar&&panel&&'IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      var vis=entries[0]&&entries[0].isIntersecting;
      bar.hidden=!!vis;
      bar.setAttribute('aria-hidden',vis?'true':'false');
    },{threshold:0.15});
    io.observe(panel);
  }
}
function startPage(){
  OPS_READY.then(function(){
    if(document.body.getAttribute('data-tour-page')){
      renderTourPage();
      if(OPS_FAILED){var mount=document.getElementById('tour-book-form');if(mount)mount.insertAdjacentHTML('afterbegin','<p role="alert">We could not load the booking calendar just now. Please refresh the page to try again.</p>');}
      return;
    }
    renderPage();
    var want=new URLSearchParams(window.location.search).get('tour')||'';
    if(/^[a-z0-9-]+$/.test(want)&&document.getElementById('bf-'+want))toggleBook(want);
    if(OPS_FAILED){var mc=document.getElementById('mc');if(mc)mc.insertAdjacentHTML('afterbegin','<p class="section-sub" role="alert">We could not load the experiences just now. Please refresh the page to try again.</p>');}
  });
}
if(document.readyState!=='loading')startPage();else document.addEventListener('DOMContentLoaded',startPage);
/* Ghost Tours cross-promo: the haunted museum */
(function(){
  function injectMuseumPromo(n){
    try{
      var params=new URLSearchParams(window.location.search);
      if((params.get('cat')||'')!=='ghost-tours') return;
      var container=document.getElementById('mc');
      if(!container||!container.querySelector('.op-card')){ if(n<20){setTimeout(function(){injectMuseumPromo(n+1);},150);} return; }
      if(document.getElementById('museum-cross-promo')) return;
      var x=document.createElement('div');
      x.className='cat-ghost-banner';
      x.id='museum-cross-promo';
      x.innerHTML='<div class="cgb-inner">'
        +'<span class="cgb-ico"><svg class="cgb-svg"><use href="#i-train" xlink:href="#i-train"/></svg></span>'
        +'<div class="cgb-body">'
        +'<div class="cgb-title">Also Haunted: The Wilmington Railroad Museum</div>'
        +'<div class="cgb-sub">An authentic 1883 freight warehouse with a haunted reputation of its own: explore the steam locomotive and model trains by day, and keep an eye out for after-dark events. <a href="/wilmington-railroad-museum">View tickets, hours &amp; events &#8599;</a></div>'
        +'<div class="cgb-badges"><span class="cgb-badge">1883 Freight Warehouse</span><span class="cgb-badge">Downtown</span><span class="cgb-badge">Seasonal Hours</span></div>'
        +'</div></div>';
      container.appendChild(x);
    }catch(e){}
  }
  if(document.readyState!=='loading'){injectMuseumPromo(0);}
  else{document.addEventListener('DOMContentLoaded',function(){injectMuseumPromo(0);});}
})();

/* Show paranormal banner when ghost-tours loaded */
(function(){
  var cat=getCat();
  if(cat==='ghost-tours'){
    var container=document.getElementById('mc')||document.getElementById('op-container')||document.querySelector('.sec-inner');
    if(container){
      var banner=document.createElement('div');
      banner.className='cat-ghost-banner';
      banner.id='ghost-banner';
      banner.innerHTML='<div class="cgb-inner">'
        +'<span class="cgb-ico" aria-hidden="true"><svg class="cgb-svg" focusable="false"><use href="#i-ghost" xlink:href="#i-ghost"/></svg></span>'
        +'<div class="cgb-body">'
        +'<div class="cgb-title">A Ghost Walk Through Wilmington&rsquo;s Haunted&nbsp;Heart</div>'
        +'<div class="cgb-sub">The city&rsquo;s most haunted streets, antebellum mansions and burial grounds, walked after dark. <a href="https://www.seandaustin.com" target="_blank" rel="noopener noreferrer">About Sean&nbsp;Austin<span class="op-sr"> (opens in a new tab)</span></a></div>'
        +'</div>'
        +'</div>'
        +'</div>';
      container.insertBefore(banner,container.firstChild);
    }
  }
})();

/* Founding Partner banner when walking-tours loaded */
(function(){
  var cat=getCat();
  if(cat!=='walking-tours')return;
  function inject(tries){
    var container=document.getElementById('mc')||document.getElementById('op-container')||document.querySelector('.sec-inner');
    if(!container){if((tries||0)<10){setTimeout(function(){inject((tries||0)+1);},150);}return;}
    if(document.getElementById('fp-banner'))return;
    var b=document.createElement('div');
    b.id='fp-banner';
    b.style.cssText='background:#F4F1EA;border:1px solid rgba(14,31,51,0.14);border-radius:2px;padding:24px 32px;margin-bottom:48px;';
    b.innerHTML='<div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;">'
      +'<div style="display:flex;gap:16px;align-items:center;flex:none;">'
      +'<img src="/wilmington-walking-tours.webp" width="440" height="366" alt="Wilmington Walking Tours" style="height:76px;width:auto;" loading="lazy"/>'
      +'<img src="/carolina-beach-tours.webp" width="440" height="371" alt="Carolina Beach Tours" style="height:76px;width:auto;" loading="lazy"/>'
      +'</div>'
      +'<div style="flex:1;min-width:250px;">'
      +'<div style="font-family:var(--sl-font-mono,\'DM Mono\',ui-monospace,monospace);font-size:0.7rem;font-weight:500;letter-spacing:0.16em;text-transform:uppercase;color:#1F6E73;margin-bottom:8px;">ShoreList Founding Partner</div>'
      +'<div style="font-family:\'Libre Caslon Display\',serif;font-size:1.4rem;font-weight:500;color:#0E1F33;line-height:1.15;margin-bottom:8px;">Wilmington Walking Tours &amp; Carolina Beach Tours</div>'
      +'<div style="font-size:0.9rem;color:#0E1F33;line-height:1.6;">Hosted by historian Amanda Leese. History, candlelight, mural, and selected bar walks have dates this winter. The dive bar tour returns in April.</div>'+'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;">'+'<span style="font-size:0.7rem;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:#0E1F33;">Follow along</span>'+'<a href="https://www.instagram.com/wilmingtonwalkingtours" target="_blank" rel="noopener noreferrer" aria-label="Wilmington Walking Tours on Instagram" style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:2px;background:rgba(14,31,51,0.06);color:#0E1F33;text-decoration:none;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg></a>'+'<a href="https://www.facebook.com/wilmingtonwalkingtours" target="_blank" rel="noopener noreferrer" aria-label="Wilmington Walking Tours on Facebook" style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:2px;background:rgba(14,31,51,0.06);color:#0E1F33;text-decoration:none;"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M13.5 21v-7h2.3l.4-2.9h-2.7V9.3c0-.8.3-1.4 1.5-1.4h1.3V5.3c-.6-.1-1.4-.2-2.3-.2-2.3 0-3.8 1.4-3.8 3.9v1.9H7.7V14h2.2v7h3.6z"/></svg></a>'+'<a href="https://www.tiktok.com/@wilmingtonwalkingtours" target="_blank" rel="noopener noreferrer" aria-label="Wilmington Walking Tours on TikTok" style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:2px;background:rgba(14,31,51,0.06);color:#0E1F33;text-decoration:none;"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M16.5 3c.3 2 1.6 3.6 3.5 3.9v2.4c-1.3 0-2.5-.4-3.5-1.1v5.9a5.3 5.3 0 1 1-5.3-5.3c.3 0 .6 0 .9.1v2.5a2.8 2.8 0 1 0 2 2.7V3h2.4z"/></svg></a>'+'</div>'
      +'</div>'
      +'</div>';
    container.insertBefore(b,container.firstChild);
  }
  if(document.readyState!=='loading')inject(0);else document.addEventListener('DOMContentLoaded',function(){inject(0);});
})();

/* Booking button paranormal effect */
function seanEffect(e){
  try{
    var AC=window.AudioContext||window.webkitAudioContext;
    if(AC){
      var ctx=new AC();var osc=ctx.createOscillator();var gain=ctx.createGain();
      osc.connect(gain);gain.connect(ctx.destination);osc.type='sawtooth';
      osc.frequency.setValueAtTime(85,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(35,ctx.currentTime+1.0);
      gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(0.08,ctx.currentTime+0.06);
      gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+1.0);
      osc.start(ctx.currentTime);osc.stop(ctx.currentTime+1.0);
    }
  }catch(err){}
  var g=['✨','✦','✧'];
  for(var i=0;i<5;i++){(function(idx){setTimeout(function(){
    var p=document.createElement('div');p.className='ghost-p';p.innerHTML=g[idx%g.length];
    var x=(e?e.clientX:window.innerWidth/2)+(Math.random()-0.5)*60;var y=e?e.clientY:window.innerHeight/2;
    p.style.cssText='position:fixed;left:'+x+'px;top:'+y+'px;pointer-events:none;font-size:1.3rem;z-index:9999;animation:gRise 1.4s ease-out forwards;';
    document.body.appendChild(p);setTimeout(function(){if(p.parentNode)p.parentNode.removeChild(p);},1500);
  },idx*90);})(i);}
  if(navigator.vibrate)navigator.vibrate([40,20,40]);
}
