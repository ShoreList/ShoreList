// Builds the static, indexable search pages from category.html (the template) and tools/seo-data.mjs:
//   /things-to-do/<slug>.html  one real page per category (was /things-to-do/<slug>)
//   /things-to-do/index.html   hub: things to do in Wilmington, NC and the beaches
//   /plan-your-trip.html       trip planning guide
// Run after editing category.html or the copy:  node tools/build-seo-pages.mjs
import { sharpenHtml } from './sharpen-images.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadOperators, toPublic } from './operators-lib.mjs';
import { CATS, TOWNS, PHOTO, PHOTO_CREDIT, creditUrl } from './seo-data.mjs';
import { PLACES } from './seo-places.mjs';
import { inlinePageCss } from './inline-home-css.mjs';

const SITE = 'https://shorelist.net';
const tpl = fs.readFileSync('category.html', 'utf8');
const app = fs.readFileSync('category-app.js', 'utf8'); // booking app + live data (CAT_DATA, OPS)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const strip = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
const today = new Date().toISOString().slice(0, 10);

// live data from the template
const a = app.indexOf('var CAT_DATA='), o = app.indexOf('var OPS={');
const rest = app.slice(o + 5), m = rest.search(/\n(var |function |const |let )/);
const ctx = {}; vm.createContext(ctx);
vm.runInContext(app.slice(a, o + 5 + m) + ';this.CAT_DATA=CAT_DATA;this.OPS=OPS;', ctx);
ctx.OPS = toPublic(loadOperators()).categories; // operators now live in data/operators.json
const CANCEL_H = toPublic(loadOperators()).cancellationHours ?? 24;
const slugs = Object.keys(ctx.CAT_DATA);
for (const s of slugs) if (!CATS[s]) throw new Error('missing copy for ' + s);

// Categories with no operators yet get the same Coming Soon card category-app.js draws, in the HTML itself,
// so the page has no blank band before the script runs. The script swaps it for an identical one.
function mcFallback(slug) {
  const d = ctx.CAT_DATA[slug];
  if (!d || slug === 'museums' || (ctx.OPS[slug] || []).length) return '';
  const t = esc(d.title), c = esc(slug);
  return '<div class="coming-soon"><span class="cs-ico">' + d.icon + '</span><h2 class="cs-title">' + t + ': Coming Soon</h2><p class="cs-sub">We\'re signing local operators right now. Sign up for email updates about this category.</p><div class="notify-form"><input class="notify-inp" type="email" id="ni-' + c + '" aria-label="Email address" placeholder="your@email.com" autocomplete="email"/><button class="btn-notify" onclick="window.doNotify?doNotify(\'' + c + '\',\'' + t + '\'):(this.dataset.q=1)">Notify Me</button></div><div class="notify-done" id="nd-' + c + '" role="status" aria-live="polite" tabindex="-1"></div></div>'
    + '<div class="list-cta"><div class="lc-text"><div class="lc-tag">For Local Operators</div><div class="lc-title">Run a ' + t + ' business in Wilmington?</div><div class="lc-sub">Get listed on ShoreList free. No upfront cost, no monthly fees. Commission only on completed bookings. We put your listing directly in front of visitors who are already looking for something to do.</div></div><a href="/join" class="lc-btn">List Your Business Free &rarr;</a></div>';
}

const og = (slug) => PHOTO(slug, '1200x630_crop_center');
const ld = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'ShoreList', url: SITE + '/', logo: SITE + '/icons/icon-512.png' };

function head(html, { url, title, desc, image, extraLd }) {
  html = html.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${url}"/>`)
    .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="index,follow"/>') // the category.html stub itself is noindex; generated pages are not
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}"/>`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}"/>`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}"/>\n<meta property="og:url" content="${SITE}${url}"/>`)
    .replace(/<meta property="og:image" content="[^"]*"\/>/, `<meta property="og:image" content="${image}"/>\n<meta name="twitter:image" content="${image}"/>`)
    .replace(/<script type="application\/ld\+json">\s*\{[^<]*"@type":"WebPage"[^<]*<\/script>/, extraLd.map(ld).join('\n'));
  if (!html.includes(`href="${SITE}${url}"`)) throw new Error('head rewrite failed ' + url);
  return html;
}

// Category styles are maintained in category.css.
const HERO_OPEN = '<section class="hero" aria-label="Page header">';
if (!tpl.includes(HERO_OPEN)) throw new Error('template hero missing');
// photo hero: a real <img> (so it can be prioritised and sized) under a navy overlay
const heroSet = (slug) => [800, 1280, 1920].map((w) => `${PHOTO(slug, w + 'x')} ${w}w`).join(', ');
// one small DM Mono credit line in the photo's corner (design standard section 9)
const credit = (slug) => { const [by, lic] = PHOTO_CREDIT[slug]; return `<a class="ph-credit" href="${esc(creditUrl(slug))}" rel="noopener">Photo: ${esc(by)}, ${lic}</a>`; };
// per-photo crop where the default centre misses the subject
const HERO_POS = { 'scooter-rentals': 'center 22%', 'beach-photography': 'center 28%' };
const heroOpen = (slug, extra = '') => `<section class="hero ph${extra}" aria-label="Page header">
  <img class="hero-photo"${HERO_POS[slug] ? ` style="object-position:${HERO_POS[slug]}"` : ''} src="${PHOTO(slug, '1920x')}" srcset="${heroSet(slug)}" sizes="100vw" width="1920" height="1072" alt="" fetchpriority="high" decoding="async"/>`;
// the credit goes last inside the hero, so it follows the heading in reading and tab order
const withCredit = (h, slug) => { const a = h.indexOf('<section class="hero ph'), b = h.indexOf('</section>', a); if (a < 0 || b < 0) throw new Error('hero for credit missing'); return h.slice(0, b) + '  ' + credit(slug) + '\n' + h.slice(b); };
const title = (slug) => strip(ctx.CAT_DATA[slug].title);
const crop = (slug, w, h) => PHOTO(slug, `${w}x${h}_crop_center`);
const thumb = (slug, w, h, alt, sizes) => `<img src="${crop(slug, w, h)}"${sizes ? ` srcset="${w >= 480 ? `${crop(slug, w / 2, h / 2)} ${w / 2}w, ` : ''}${crop(slug, w, h)} ${w}w, ${crop(slug, w * 2, h * 2)} ${w * 2}w" sizes="${sizes}"` : ''} width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"/>`;
const ico = (id) => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
const tile = ([u, name, small, icon, cls]) => `<li><a class="tile${cls ? ' ' + cls : ''}" href="${u}">${ico(icon)}<span><b>${esc(name)}</b><small>${esc(small)}</small></span></a></li>`;
const PHOTO_NOTE = '<p class="ph-credits"><a href="/things-to-do/photo-credits">Photo credits</a></p>';
// live weather chip: static link text first, replaced by a live reading when beachwx.js answers
const WX_CHIP = '<a class="wx-chip" id="wxchip" href="/wilmington-weather"><i aria-hidden="true"></i><span>Live weather and beach report</span><b aria-hidden="true">&rarr;</b></a>';
const WX_SCRIPT = `<script>
window.addEventListener('load',function(){var c=document.getElementById('wxchip');if(!c||!window.ShoreWX)return;
window.ShoreWX.get(0).then(function(x){if(x==null||x.temp==null)return;var t='Wrightsville Beach now: '+Math.round(x.temp)+'°F, wind '+Math.round(x.wind||0)+' mph'+(x.waveFt!=null?', surf '+x.waveFt.toFixed(1)+' ft':'');c.querySelector('span').textContent=t;}).catch(function(){});});
</script>`;

const chips = (links) => '<ul class="chips">' + links.map(([u, n]) => `<li><a href="${u}">${esc(n)}</a></li>`).join('') + '</ul>';
// FAQ answers may hold [label](/path) links: a link on the page, plain text in the JSON-LD.
const FAQ_LINK = /\[([^\]]+)\]\((\/[^)\s]*|#[\w-]+)\)/g;
const faqHtml = (faq) => faq.map(([q, ans]) => `<details><summary>${esc(q)}</summary><p>${esc(ans).replace(FAQ_LINK, '<a class="txt" href="$2">$1</a>')}</p></details>`).join('\n');
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans.replace(FAQ_LINK, '$1') } })) });
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });

fs.mkdirSync('things-to-do', { recursive: true });

// Things-to-do merch strips. tools/build-shop-static.mjs fills the marker.
// Regenerating a category page has to keep that marker, or the next static build cannot find it.
const GUIDE_MERCH = {
  'sailboat-rides': { shelf: 'ttd-sailboat', hid: 'bms-ttd-sail', heading: 'Shop the Wrightsville Beach Collection' },
  'paddleboard': { shelf: 'ttd-paddleboard', hid: 'bms-ttd-paddle', heading: 'Shop the Wrightsville Beach Collection' },
  'beach-chairs': { shelf: 'ttd-beach-chairs', hid: 'bms-ttd-chairs', heading: 'Shop the Beach Collections' },
  'beach-picnics': { shelf: 'ttd-beach-picnics', hid: 'bms-ttd-picnics', heading: 'Shop the Beach Collections' },
  'fishing-charters': { shelf: 'ttd-fishing', hid: 'bms-ttd-fishing', heading: 'Shop the Beach Collections' },
  'bike-tours': { shelf: 'ttd-bike', hid: 'bms-ttd-bike', heading: 'Shop the Beach Collections' },
  'ebike-rentals': { shelf: 'ttd-ebike', hid: 'bms-ttd-ebike', heading: 'Shop the Beach Collections' },
  'fat-bike-rentals': { shelf: 'ttd-fatbike', hid: 'bms-ttd-fatbike', heading: 'Shop the Carolina Beach Collection' },
  'film-tours': { shelf: 'ttd-film', hid: 'bms-ttd-film', heading: 'Shop the Wilmington Collection' },
  'golf-cart-rentals': { shelf: 'ttd-golfcart', hid: 'bms-ttd-golfcart', heading: 'Shop the Beach Collections' },
  'jet-ski-rentals': { shelf: 'ttd-jetski', hid: 'bms-ttd-jetski', heading: 'Shop the Beach Collections' },
  'museums': { shelf: 'ttd-museums', hid: 'bms-ttd-museums', heading: 'Shop the Wilmington Collection' },
  'scooter-rentals': { shelf: 'ttd-scooter', hid: 'bms-ttd-scooter', heading: 'Shop the Beach Collections' },
  'wellness': { shelf: 'ttd-wellness', hid: 'bms-ttd-wellness', heading: 'Shop the Beach Collections' },
};
function withGuideMerch(slug, html) {
  const spec = GUIDE_MERCH[slug];
  if (!spec) return html;
  const file = `things-to-do/${slug}.html`;
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const marker = `beach-merch-${spec.shelf}`;
  const found = prev.match(new RegExp(`<section class="bms"[\\s\\S]*?<!--SHOP-STATIC:${marker}-->[\\s\\S]*?<!--/SHOP-STATIC:${marker}-->[\\s\\S]*?</section>`));
  const section = found ? found[0] : `<section class="bms" aria-labelledby="${spec.hid}">
  <div class="bms-in">
    <p class="bms-eye">The shop</p>
    <h2 id="${spec.hid}">${esc(spec.heading)}</h2>
    <!--SHOP-STATIC:${marker}-->
<!--/SHOP-STATIC:${marker}-->
  </div>
</section>`;
  if (!html.includes('</main>')) throw new Error('guide merch: </main> missing on ' + slug);
  html = html.replace('</main>', section + '\n</main>');
  if (!html.includes('/shop-analytics.js')) html = html.replace('</body>', '<script src="/shop-analytics.js" data-ga-id="G-EN91RH3PZV" defer></script>\n</body>');
  return html;
}

// ---------- category pages ----------
// Named local places for each category (copy and sources in tools/seo-places.mjs).
const placesHtml = (slug) => {
  const p = PLACES[slug];
  if (!p) return '';
  return `<h2 id="places">Local places to know</h2>
      ${p.places.map(([n, t]) => `<h3>${esc(n)}</h3>\n      <p>${esc(t)}</p>`).join('\n      ')}
      <p>${esc(p.plan)}</p>`;
};
for (const slug of slugs) {
  const c = CATS[slug], d = ctx.CAT_DATA[slug], url = '/things-to-do/' + slug;
  const live = (ctx.OPS[slug] || []).filter((x) => x.live);
  const sub = strip(d.sub);
  const lds = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.h1, url: SITE + url, description: c.desc, inLanguage: 'en-US', dateModified: today, primaryImageOfPage: PHOTO(slug, '1920x'), isPartOf: { '@type': 'WebSite', name: 'ShoreList', url: SITE }, about: { '@type': 'Place', name: 'Wilmington, North Carolina' }, publisher: ORG },
    crumbs([['ShoreList', '/'], ['Things to Do in Wilmington, NC', '/things-to-do'], [strip(d.title), url]]),
    faqLd(c.faq),
  ];
  if (live.length) lds.push({ '@context': 'https://schema.org', '@type': 'ItemList', name: c.h1, itemListElement: live.map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: Object.assign({ '@type': 'TouristTrip', name: strip(x.business), description: strip(x.desc).slice(0, 400), url: SITE + url, provider: { '@type': 'LocalBusiness', name: strip(x.operator || x.business) } }, x.priceCents ? { offers: { '@type': 'Offer', price: (x.priceCents / 100).toFixed(2), priceCurrency: 'USD', url: SITE + url, availability: 'https://schema.org/InStock' } } : {}) })) });

  let h = head(tpl, { url, title: c.title.length > 50 ? c.title : c.title + ' | ShoreList', desc: c.desc, image: og(slug), extraLd: lds });
  h = h.replace('<body>', `<body data-cat="${slug}">`)
    .replace(HERO_OPEN, heroOpen(slug))
    .replace('<span id="hbc">Experiences</span>', `<a href="/things-to-do">Things to Do</a> &nbsp;&#8250;&nbsp; <span id="hbc">${esc(strip(d.title))}</span>`)
    .replace('<h1 class="hero-title" id="htitle">Loading...</h1>', `<h1 class="hero-title" id="htitle">${esc(c.h1)}</h1>`)
    .replace('<p class="hero-sub" id="hsub"></p>', `<p class="hero-sub" id="hsub">${esc(sub)}</p>`)
    .replace(/\n[ \t]*<div class="hero-meta" id="hmeta"><\/div>/, '')
    .replace('<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}</style>
</head>', `<script>window.__CAT=${JSON.stringify(slug)};window.__H1=${JSON.stringify(c.h1)};</script>\n</head>`);

  const ops = ctx.OPS[slug] || [];
  const firstRule = (x) => ((x.schedule && x.schedule.rules) || []).reduce((a, r) => (!a || r.from < a ? r.from : a), '');
  const thisSeason = (x) => { const f = firstRule(x); return !!(f && f <= '2027-01-15'); };
  const monthName = (iso) => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+iso.slice(5, 7) - 1];
  const li = (x, extra) => `<li><strong>${esc(strip(x.business))}</strong>${x.operator ? ' with ' + esc(strip(x.operator)) : ''}${x.price ? ' (' + esc(x.price) + ' ' + esc(x.priceLabel || '') + ')' : ''}: ${esc(strip(x.desc))}${extra || ''}</li>`;
  const liveHtml = slug === 'walking-tours' && live.length
    ? `<noscript><h2>Dates this winter</h2><ul>${live.filter(thisSeason).map((x) => li(x)).join('')}</ul>${live.some((x) => !thisSeason(x)) ? `<h2>Returns later</h2><ul>${live.filter((x) => !thisSeason(x)).map((x) => li(x, ' Returns in ' + monthName(firstRule(x)) + '.')).join('')}</ul>` : ''}</noscript>`
    : live.length ? `<noscript><h2>Book now on ShoreList</h2><ul>${live.map((x) => li(x)).join('')}</ul></noscript>` : '';
  const status = slug === 'walking-tours'
    ? `<p>Winter dates are listed above for the tours that are running now. The dive bar tour returns in April. Most tours cancel free up to ${CANCEL_H} hours before.</p>`
    : live.length
    ? `<p>${live.length === 1 ? 'One experience is' : live.length + ' experiences are'} bookable in this category on ShoreList right now, listed above with dates, times and secure checkout.</p>`
    : `<p>ShoreList is signing local operators in this category now. Add your email above and we will tell you when booking opens. In the meantime, the guide below will help you plan.</p>`;
  // facts row: status comes from the same live data the booking app renders
  const fact = slug === 'walking-tours'
    ? ['on', 'Winter dates open', 'History, candlelight, mural and the bar walks list their next dates above. Most tours cancel free up to ' + CANCEL_H + ' hours before. The candlelight walk offers a reschedule or credit instead, and the Historic Happy Hour has its own 72 hour window. The dive bar tour returns in April', 'See dates']
    : live.length
    ? ['on', 'Bookable now', (live.length === 1 ? '1 experience' : live.length + ' experiences') + ' with dates, times and secure checkout. Free cancellation up to ' + CANCEL_H + ' hours before your start time', 'Book']
    : slug === 'museums'
      ? ['', 'Visitor guide', 'Tickets, hours and events on the partner page', 'See listing']
      : ops.length
        ? ['', 'Waitlist open', 'Bookings open soon. Join the early list on this page', 'Join the list']
        : ['', 'Waitlist open', 'Not bookable yet. Leave your email to hear when it opens', 'Get notified'];
  const facts = `
<div class="facts" aria-label="At a glance">
  <div class="facts-in">
    <div class="fact"><span class="fact-k">Where it happens</span><span class="fact-v">${esc(c.where)}</span></div>
    <div class="fact"><span class="fact-k">On ShoreList</span><span class="fact-v"><span class="fact-s${fact[0] ? ' on' : ''}">${fact[1]}</span><small>${fact[2]}.</small></span></div>
    <div class="fact"><span class="fact-k">On this page</span><span class="fact-links"><a class="fl-go" href="#mc">${fact[3]}</a>${slug === 'walking-tours' || live.length ? '' : '<a href="/tours/history-architecture-walking-tour">Book a guided walk</a>'}<a href="#guide">Guide</a><a href="#faq">Questions</a></span></div>
  </div>
</div>
`;
  const guide = `
${liveHtml}
<section class="seo-band" id="guide" aria-label="Guide">
<div class="seo">
  <div class="seo-cols">
    <div>
      <p class="pg-eye">Local guide</p>
      <h2>${esc(strip(d.title))} near Wilmington, NC: what to know</h2>
      <p>${esc(c.intro)}</p>
      <p class="where">Where: ${esc(c.where)}</p>
      ${status}
      ${placesHtml(slug)}
    </div>
    <div id="faq">
      <p class="pg-eye">Before you go</p>
      <h2>Common questions</h2>
      ${faqHtml(c.faq)}
    </div>
  </div>
  <div class="seo-more">
    <p class="pg-eye">Keep exploring</p>
    <h2>More things to do nearby</h2>
    <ul class="rel">
      ${c.related.map((r) => `<li><a href="/things-to-do/${r}">${thumb(r, 480, 360, title(r) + ' near Wilmington, NC')}<span>${esc(title(r))}</span></a></li>`).join('\n      ')}
      <li><a class="all" href="/things-to-do"><span>All things to do</span></a></li>
    </ul>
    <h3>Explore by area</h3>
    ${chips(TOWNS.map((t) => [t.url, t.name]).concat([['/pleasure-island', 'Pleasure Island guide'], ['/plan-your-trip', 'Plan your trip'], ['/wilmington-nc-parking', 'Parking'], ['/events', 'Events this week']]))}
    ${PHOTO_NOTE}
  </div>
</div>
</section>`;
  if (!h.includes('<div class="main" id="mc"></div>')) throw new Error('template main missing');
  h = h.replace('<div class="main" id="mc"></div>', facts + '\n<div class="main" id="mc">' + mcFallback(slug) + '</div>\n' + guide);
  if (slug === 'ghost-tours') {
    // the speed-gated page: inline its CSS and preload the phone-sized hero
    h = inlinePageCss('things-to-do/ghost-tours.html', h
      .replace('',
        '<link rel="preconnect" href="https://cdn.shopify.com"/>\n')
      .replaceAll('&display=swap', '&display=optional')
      .replace('</head>', `<link rel="preload" as="image" imagesrcset="${heroSet(slug)}" imagesizes="100vw" fetchpriority="high"/>\n</head>`));
  }
  fs.writeFileSync(`things-to-do/${slug}.html`, sharpenHtml(withGuideMerch(slug, withCredit(h, slug))).html);
}

// ---------- shell for hub + guide (template without the booking app) ----------
function shell({ url, title, desc, image, lds, photo, short, heroExtra, breadcrumb, tag, h1, sub, main, scripts }) {
  let h = head(tpl, { url, title, desc, image, extraLd: lds });
  const s1 = h.indexOf('<script data-idle="/category-app.js">', h.indexOf('</footer>')), s2 = h.indexOf('<script data-idle="/sound.js"');
  if (s1 < 0 || s2 < 0) throw new Error('template scripts missing');
  h = h.slice(0, s1) + h.slice(s2);                       // drop the booking scripts
  h = h.replace(/<script (?:src|data-idle)="\/directory\.js"><\/script>\n/, (scripts || ''));   // local directory is for category pages only
  for (const [a, b] of [
    ['<body>', '<body class="pg">'],
    [HERO_OPEN, heroOpen(photo, short ? '' : ' tall')],
    ['<span id="hbc">Experiences</span>', breadcrumb],
    ['Wilmington, NC &amp; the Beaches</div>\n        <h1', `${tag}</div>\n        <h1`],
    ['<h1 class="hero-title" id="htitle">Loading...</h1>', `<h1 class="hero-title">${h1}</h1>`],
    ['<p class="hero-sub" id="hsub"></p>', `<p class="hero-sub">${sub}</p>`],
    ['<div class="hero-meta" id="hmeta"></div>', heroExtra || ''],
    ['<div class="main" id="mc"></div>', main],
  ]) { if (!h.includes(a)) throw new Error('template marker missing: ' + a.slice(0, 40)); h = h.replace(a, b); }
  h = h.replace(/<div class="hero-icon" id="hico">[\s\S]*?<\/div>\n/, '');
  if (/category-app\.js|directory\.js/.test(h)) throw new Error('shell must not load the booking app');
  return withCredit(h, photo);
}

// ---------- hub ----------
const hubFaq = [
  ['What are the best things to do in Wilmington, NC?', 'Walk the Riverwalk and the historic district downtown, tour the Battleship North Carolina, take a river cruise at sunset, and spend a day at Wrightsville Beach, Carolina Beach or Kure Beach. Ghost tours, film location tours, surf lessons, kayak trips and fishing charters are common guided experiences.'],
  ['How far are the beaches from downtown Wilmington?', 'Wrightsville Beach is about 20 minutes east of downtown. Carolina Beach is about 30 minutes south, and Kure Beach is just beyond it on the same island. Allow extra time on summer weekends.'],
  ['What is there to do in Wilmington when it rains?', 'Museums such as the Wilmington Railroad Museum, historic house tours, film location tours, and spa and wellness experiences all work in bad weather.'],
  ['What is there to do in Wilmington in December?', 'Holiday Victorians by Candlelight runs on selected December evenings, past the decorated Victorian homes of the downtown historic district. Museums and film location tours work in cooler weather, and the [events guide](/events) lists holiday happenings.'],
  ['Which beach near Wilmington should I choose?', 'Wrightsville Beach is closest and popular for surfing and paddleboarding. Carolina Beach has the boardwalk, a state park and a lively family atmosphere. Kure Beach is the quietest, with a fishing pier and Fort Fisher nearby.'],
];
// Directory groups: how visitors think about the day. Every category must appear exactly once.
const GROUPS = [
  ['tours-and-history', 'Tours and history', 'Walking tours, ghost tours, film locations and museums.', ['walking-tours', 'ghost-tours', 'film-tours', 'museums']],
  ['on-the-water', 'On the water', 'Surf, paddle, fish, sail and cruise.', ['surf-lessons', 'kayak-tours', 'paddleboard', 'fishing-charters', 'sailboat-rides', 'river-cruises', 'jet-ski-rentals']],
  ['on-the-sand', 'On the sand', 'Beach day setups, picnics, photos and wellness.', ['beach-chairs', 'beach-picnics', 'beach-photography', 'wellness']],
  ['nature-and-wildlife', 'Nature and wildlife', 'Dolphins, birds, marsh creeks and maritime forest.', ['wildlife-tours', 'nature-walks']],
  ['wheels', 'Wheels', 'Bikes, e-bikes, scooters and golf carts for getting around.', ['golf-cart-rentals', 'ebike-rentals', 'bike-tours', 'fat-bike-rentals', 'scooter-rentals']],
];
{
  const seen = GROUPS.flatMap((g) => g[3]);
  for (const s of slugs) if (seen.filter((x) => x === s).length !== 1) throw new Error('hub group must list exactly once: ' + s);
  for (const s of seen) if (!ctx.CAT_DATA[s]) throw new Error('hub group has unknown category: ' + s);
}
const isLive = (s) => (ctx.OPS[s] || []).some((x) => x.live);
const catCard = (s, wide) => `<a class="kc" href="/things-to-do/${s}">
        <span class="kc-ph">${thumb(s, 640, 400, title(s) + ' near Wilmington, NC', wide ? '(max-width:680px) 112px, (max-width:1000px) 94vw, 570px' : '(max-width:680px) 112px, (max-width:1000px) 46vw, 380px')}</span>
        <div class="kc-body">${isLive(s) ? '<span class="kc-live">Bookable now</span>' : ''}<h3>${esc(title(s))}</h3><p>${esc(strip(ctx.CAT_DATA[s].sub))}</p><span class="kc-go" aria-hidden="true">Explore &rarr;</span></div>
      </a>`;
const wideAt = (n, i) => (n === 7 && i === 0) || n === 2 || (n === 5 && i < 2);
const hubSections = GROUPS.map(([id, name, blurb, list]) => `
  <section class="hub-sec" id="${id}" aria-labelledby="h-${id}">
    <div class="hub-head"><div><p class="pg-eye">${list.length} ${list.length === 1 ? 'category' : 'categories'}</p><h2 id="h-${id}">${name}</h2></div><p class="pg-sub">${blurb}</p></div>
    <div class="cat-cards n${list.length}">
      ${list.map((s, i) => catCard(s, wideAt(list.length, i))).join('\n      ')}
    </div>
  </section>`).join('\n');
// Fallback shown inside the live strip until (or unless) today.js replaces it with ranked picks.
const fbCard = (u, fit, name, why, go) => `<a class="tp-card" href="${u}"><div class="tp-top"><span class="tp-fit">${fit}</span></div><h3>${name}</h3><p>${why}</p><span class="tp-go">${go} &rarr;</span></a>`;
const hubMain = `
<div class="tp-wrap">
<section id="today-plan" class="tp-strip" aria-label="Best things to do right now">
  <div class="tp-in tp-fallback">
    <div class="tp-eye"><i></i>Any-day ideas</div>
    <h2>Best bets <em>right now</em></h2>
    <p class="tp-now">Live picks load here, ranked from the wind, surf and weather at Wrightsville Beach. Until they do, these work in most conditions.</p>
    <div class="tp-grid">
      ${fbCard('/things-to-do/museums', 'Indoors', 'Museums', 'A good indoor option any day.', 'See options')}
      ${fbCard('/things-to-do/wellness', 'Any day', 'Wellness and spa', 'A calm option any day.', 'See options')}
      ${fbCard('/wilmington-weather', 'Check first', 'Live weather', 'Current conditions, forecast, surf, tides and water temperature.', 'Open the weather page')}
      ${fbCard('/events/this-weekend', 'This weekend', 'Events', 'What is happening in Wilmington and the beaches this weekend.', 'See the list')}
    </div>
    <p class="tp-note">These four are everyday suggestions, not a live ranking. Always follow posted beach flags and operator guidance.</p>
  </div>
</section>
</div>
<div class="pg-in">
${hubSections}
</div>
<div class="pg-in">
  <section class="tiles-sec" aria-labelledby="h-area">
    <p class="pg-eye">Plan around it</p>
    <h2 id="h-area">Explore by area</h2>
    <ul class="tiles">
      ${[['/downtown', 'Downtown Wilmington', 'Riverwalk, history, film locations', 'pin', 'dark'], ['/wrightsville-beach', 'Wrightsville Beach', 'Surf, paddle, island life', 'wave', 'dark'], ['/carolina-beach', 'Carolina Beach', 'Boardwalk, state park, fishing', 'wave', 'dark'], ['/kure-beach', 'Kure Beach', 'Quiet sand, pier, Fort Fisher', 'wave', 'dark'],
        ['/events/this-weekend', 'Events this weekend', 'What is on, Friday to Sunday', 'calendar'], ['/where-to-stay', 'Where to stay', 'Choosing your base', 'hotel'], ['/wilmington-weather', 'Weather', 'Live forecast and beach conditions', 'compass'], ['/plan-your-trip', 'Trip planning guide', 'When to go and a three-day plan', 'sparkle']].map(tile).join('\n      ')}
    </ul>
  </section>
</div>
<section class="seo-band" aria-label="Guide" style="margin-top:72px">
<div class="seo">
  <div class="seo-cols">
    <div>
      <p class="pg-eye">Local guide</p>
      <h2>Things to do in Wilmington, NC and the beaches</h2>
      <p>Wilmington is a river city with three ocean beaches within a half hour: Wrightsville Beach, Carolina Beach and Kure Beach. That mix is what makes it easy to plan. You can spend the morning on the sand, the afternoon in a 250-year-old historic district, and the evening on the river.</p>
      <p>ShoreList is the local guide and booking marketplace for the area. Every category above has its own page with what to expect, where it happens and whether it can be booked on ShoreList yet, and the live beach report on each beach page shows surf, tide, water temperature and an estimated flag.</p>
      <h3>By type of trip</h3>
      <ul>
        <li><strong>On the water:</strong> <a href="/things-to-do/surf-lessons">surf lessons</a>, <a href="/things-to-do/paddleboard">paddleboarding</a>, <a href="/things-to-do/kayak-tours">kayak tours</a>, <a href="/things-to-do/fishing-charters">fishing charters</a>, <a href="/things-to-do/sailboat-rides">sunset sails</a>, <a href="/things-to-do/river-cruises">river cruises</a> and <a href="/things-to-do/jet-ski-rentals">jet skis</a>.</li>
        <li><strong>History and stories:</strong> <a href="/things-to-do/walking-tours">walking tours</a>, <a href="/things-to-do/ghost-tours">ghost tours</a>, <a href="/things-to-do/film-tours">film and TV location tours</a> and <a href="/things-to-do/museums">museums</a>.</li>
        <li><strong>Nature:</strong> <a href="/things-to-do/wildlife-tours">dolphin and wildlife tours</a> and <a href="/things-to-do/nature-walks">nature walks</a>, including the wild Venus flytraps at Carolina Beach State Park.</li>
        <li><strong>Getting around:</strong> <a href="/things-to-do/golf-cart-rentals">golf carts</a>, <a href="/things-to-do/ebike-rentals">e-bikes</a>, <a href="/things-to-do/bike-tours">bike tours</a>, <a href="/things-to-do/fat-bike-rentals">fat bikes</a> and <a href="/things-to-do/scooter-rentals">scooters</a>.</li>
        <li><strong>Beach day extras:</strong> <a href="/things-to-do/beach-chairs">chair and umbrella rentals</a>, <a href="/things-to-do/beach-picnics">beach picnics</a>, <a href="/things-to-do/beach-photography">beach photographers</a> and <a href="/things-to-do/wellness">yoga and wellness</a>.</li>
      </ul>
      <p>Planning the whole visit? Start with the <a href="/plan-your-trip">Wilmington trip planning guide</a>, see <a href="/events">what is on this week</a>, read the <a href="/pleasure-island">Pleasure Island guide to Carolina Beach and Kure Beach</a>, find <a href="/shore-picks">where locals eat</a>, check <a href="/wilmington-nc-parking">where to park downtown and at the beaches</a>, or let the <a href="/planner">Trip Planner</a> build a day for you.</p>
    </div>
    <div id="faq">
      <p class="pg-eye">Before you go</p>
      <h2>Common questions</h2>
      ${faqHtml(hubFaq)}
      ${PHOTO_NOTE}
    </div>
  </div>
</div>
</section>`;
// The hub now carries a hand-written local's top 15 (title, meta, ItemList and section) that this
// generator does not know about. Never overwrite it: edit things-to-do/index.html by hand instead.
const HUB_HAND = fs.existsSync('things-to-do/index.html') && fs.readFileSync('things-to-do/index.html', 'utf8').includes('id="top-15"');
if (HUB_HAND) console.log('hub kept: things-to-do/index.html is hand-maintained (top 15)');
else fs.writeFileSync('things-to-do/index.html', shell({
  url: '/things-to-do', title: 'Wilmington NC Activities: Tours, Rentals & Water Sports',
  desc: 'Browse Wilmington, NC activities by type: ghost tours, kayaking, surf lessons, fishing charters, museums and rentals at Wrightsville, Carolina and Kure Beach.',
  image: SITE + '/og-category.jpg',
  lds: [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Things to Do in Wilmington, NC and the Beaches', url: SITE + '/things-to-do', inLanguage: 'en-US', dateModified: today, about: { '@type': 'TouristDestination', name: 'Wilmington, North Carolina', containsPlace: ['Wrightsville Beach', 'Carolina Beach', 'Kure Beach'].map((n) => ({ '@type': 'Place', name: n })) }, publisher: ORG },
    crumbs([['ShoreList', '/'], ['Things to Do in Wilmington, NC', '/things-to-do']]),
    { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Things to do in Wilmington, NC', itemListElement: slugs.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: CATS[s].h1, url: SITE + '/things-to-do/' + s })) },
    faqLd(hubFaq),
  ],
  photo: 'ebike-rentals',
  heroExtra: WX_CHIP + '\n    <div class="hero-jump" role="navigation" aria-label="Jump to a section">' + GROUPS.map(([id, name]) => `<a href="#${id}">${name}</a>`).join('') + '</div>',
  scripts: '<script data-idle="/today.js"></script>\n' + WX_SCRIPT + '\n',
  breadcrumb: '<span>Things to Do</span>', tag: 'Wilmington &middot; Wrightsville &middot; Carolina &middot; Kure',
  h1: 'Things to Do in Wilmington, NC <em>&amp; the Beaches</em>',
  sub: 'Tours, water sports, museums, rentals and local experiences across downtown Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach.',
  main: hubMain,
}));

// ---------- trip guide ----------
const tripFaq = [
  ['What is the best time of year to visit Wilmington, NC?', 'Late spring and early fall are the sweet spots: warm weather, swimmable water and thinner crowds. Summer is peak beach season. Spring brings the azaleas and the North Carolina Azalea Festival in April, and winter is quiet and mild, with holiday events downtown.'],
  ['How many days do you need in Wilmington?', 'Three days covers the essentials: one for downtown and the riverfront, one for Wrightsville Beach, and one for Carolina Beach, Kure Beach and Fort Fisher. A week lets you slow down and add fishing, paddling and day trips.'],
  ['Which airport do you fly into for Wilmington, NC?', 'Wilmington International Airport (ILM) is about 10 minutes from downtown and around 20 to 30 minutes from the beaches. Raleigh-Durham (RDU) is roughly two hours away by car on Interstate 40.'],
  ['Should I stay downtown or at the beach?', 'Stay downtown for restaurants, nightlife, history and walkability. Stay at Wrightsville Beach for an upscale beach base close to the city, at Carolina Beach for a classic family beach town with a boardwalk, or at Kure Beach for quiet.'],
  ['Do you need a car in Wilmington, NC?', 'Yes, for most trips. Downtown is walkable and the beach towns are easy to get around by bike or golf cart, but you will want a car to move between them.'],
  ['When is hurricane season on the North Carolina coast?', 'Atlantic hurricane season runs from June 1 to November 30, with the most activity usually in August, September and early October. Trip insurance is worth considering for those months.'],
  ['Is the ocean warm enough to swim?', 'Ocean water is warmest from June through September. ShoreList shows the current water temperature, surf and an estimated flag for each beach.'],
];
const dayCard = (n, slug, alt, h3, body) => `<article class="day">
        <div class="day-ph">${thumb(slug, 640, 400, alt, '(max-width:680px) 92vw, (max-width:1000px) 38vw, 360px')}<span class="day-n" aria-hidden="true"><small>Day</small>${n}</span></div>
        <div class="day-body"><h3>${h3}</h3><p>${body}</p></div>
      </article>`;
const tripMain = `
<div class="pg-in">
  <section class="trip-sec" aria-labelledby="h-glance">
    <p class="pg-eye">The short version</p>
    <h2 id="h-glance">Wilmington at a glance</h2>
    <p class="pg-sub" style="max-width:760px">Wilmington sits on the river in southeastern North Carolina, with the Atlantic a few miles east. Visitors get a historic river city and three distinct beach towns in one trip, all within about half an hour of each other.</p>
    <ul class="stats">
      <li><span>Fly into</span><b>ILM, about 10 minutes from downtown</b></li>
      <li><span>To the beaches</span><b>About 20 to 40 minutes from downtown</b></li>
      <li><span>How long</span><b>Three days covers the essentials</b></li>
      <li><span>Getting around</span><b>A car, for most trips</b></li>
    </ul>
    <table class="areas">
      <tr><th>Area</th><th>Best for</th><th>From downtown</th></tr>
      <tr><td><a href="/downtown">Downtown Wilmington</a></td><td>Riverwalk, historic district, restaurants, nightlife, film locations</td><td data-l="From downtown">You are here</td></tr>
      <tr><td><a href="/wrightsville-beach">Wrightsville Beach</a></td><td>Surfing, paddleboarding, clear water, an active island</td><td data-l="From downtown">About 20 minutes</td></tr>
      <tr><td><a href="/carolina-beach">Carolina Beach</a></td><td>Boardwalk, families, fishing charters, Carolina Beach State Park</td><td data-l="From downtown">About 30 minutes</td></tr>
      <tr><td><a href="/kure-beach">Kure Beach</a></td><td>Quiet beach days, the pier, Fort Fisher</td><td data-l="From downtown">About 35 to 40 minutes</td></tr>
    </table>
    <ul class="tiles t3" style="margin-top:14px">
      ${[['/where-to-stay', 'Where to stay', 'Downtown or one of the beach towns', 'hotel'], ['/events/this-weekend', 'Events this weekend', 'What is on, Friday to Sunday', 'calendar'], ['/wilmington-weather', 'Weather', 'Live forecast and beach conditions', 'compass']].map(tile).join('\n      ')}
    </ul>
  </section>

  <section class="trip-sec" aria-labelledby="h-when">
    <p class="pg-eye">Season by season</p>
    <h2 id="h-when">When to go</h2>
    <ul class="seasons">
      <li><strong>Spring (March to May):</strong> mild days, gardens in bloom and the North Carolina Azalea Festival in April. The ocean is still cool.</li>
      <li><strong>Summer (June to August):</strong> peak beach season, warm water and the busiest weekends. Book lodging and tours early, and expect afternoon thunderstorms.</li>
      <li><strong>Fall (September to November):</strong> warm water into October, fewer crowds and good fishing. It is also the heart of hurricane season, so keep plans flexible.</li>
      <li><strong>Winter (December to February):</strong> quiet and mild, with holiday events and lower lodging rates. A good time for downtown, museums and long beach walks.</li>
    </ul>
    <p class="pg-sub">See <a class="txt" href="/events">what is happening this week</a> before you pick dates.</p>
  </section>

  <section class="trip-sec" aria-labelledby="h-plan">
    <p class="pg-eye">Itinerary</p>
    <h2 id="h-plan">A simple three-day plan</h2>
    <div class="days seo-days">
      ${dayCard(1, 'walking-tours', 'Walking tour scene for a day in downtown Wilmington', 'Day 1: Downtown and the river', 'Start with a <a class="txt" href="/things-to-do/walking-tours">guided walking tour</a> of the historic district, visit the <a class="txt" href="/things-to-do/museums">Wilmington Railroad Museum</a> or cross the river to the Battleship North Carolina, then take a <a class="txt" href="/things-to-do/river-cruises">sunset river cruise</a>. After dark, try a <a class="txt" href="/things-to-do/ghost-tours">ghost tour</a>.')}
      ${dayCard(2, 'surf-lessons', 'Surf scene for a day at Wrightsville Beach', 'Day 2: Wrightsville Beach', 'Check the <a class="txt" href="/wrightsville-beach">live beach report</a>, then take a <a class="txt" href="/things-to-do/surf-lessons">surf lesson</a> or <a class="txt" href="/things-to-do/paddleboard">paddleboard</a> the sound side in the morning. In the afternoon, a <a class="txt" href="/things-to-do/kayak-tours">kayak</a> or <a class="txt" href="/things-to-do/wildlife-tours">wildlife tour</a> gets you out toward Masonboro Island, and a <a class="txt" href="/things-to-do/sailboat-rides">sunset sail</a> ends the day.')}
      ${dayCard(3, 'nature-walks', 'Nature walk scene for a day at Carolina Beach and Kure Beach', 'Day 3: Carolina Beach and Kure Beach', 'Walk the flytrap trail at Carolina Beach State Park on a <a class="txt" href="/things-to-do/nature-walks">nature walk</a>, spend midday on the sand and the boardwalk, then continue south to Kure Beach and Fort Fisher. Anglers can swap the morning for a <a class="txt" href="/things-to-do/fishing-charters">fishing charter</a>.')}
    </div>
    <p class="pg-sub" style="max-width:760px">Want a plan built around your group? The <a class="txt" href="/planner">ShoreList trip planner</a> builds one in seconds, and <a class="txt" href="/shore-picks">Shore Picks</a> covers where to eat.</p>
  </section>

  <section class="trip-sec trip-2" aria-label="Practical notes">
    <div class="pcard">
      <h2>Getting here and getting around</h2>
      <p>Wilmington International Airport (ILM) is about 10 minutes from downtown. By road, Interstate 40 ends in Wilmington, and Raleigh is roughly two hours away. Once you are here, downtown is walkable, and each beach town is easy by bike, <a class="txt" href="/things-to-do/ebike-rentals">e-bike</a> or <a class="txt" href="/things-to-do/golf-cart-rentals">golf cart</a>, but you will want a car to move between them. Beach parking is paid in season, and lots fill early on summer weekends. See <a class="txt" href="/wilmington-nc-parking">parking in Wilmington and at the beaches</a> for deck locations, meter hours and season dates.</p>
    </div>
    <div class="pcard">
      <h2>What to pack</h2>
      <p>Sun protection, a hat, sandals and a light layer for evenings on the water. For the beach, bring or rent chairs and shade: you can <a class="txt" href="/things-to-do/beach-chairs">rent a setup</a> or pick up chairs, umbrellas, towels and coolers from the <a class="txt" href="/shop">ShoreList Shop</a>.</p>
    </div>
  </section>
</div>
<section class="seo-band" aria-label="Trip planning questions" style="margin-top:72px">
<div class="seo">
  <div class="seo-cols">
    <div id="faq">
      <p class="pg-eye">Before you go</p>
      <h2>Trip planning questions</h2>
      ${faqHtml(tripFaq)}
    </div>
    <div>
      <p class="pg-eye">Next steps</p>
      <h2>Start planning</h2>
      ${chips([['/things-to-do', 'All things to do'], ['/where-to-stay', 'Where to stay'], ['/events', 'Events'], ['/wilmington-weather', 'Weather'], ['/map', 'Map'], ['/planner', 'Trip Planner'], ['/shore-picks', 'Where to eat'], ['/shop', 'Beach gear']])}
      ${PHOTO_NOTE}
    </div>
  </div>
</div>
</section>`;
fs.writeFileSync('plan-your-trip.html', shell({
  url: '/plan-your-trip', title: 'Plan a Trip to Wilmington, NC & the Beaches | ShoreList',
  desc: 'Plan a trip to Wilmington, NC: when to go, where to stay, how far the beaches are, a three-day itinerary and answers to common questions, from a local guide.',
  image: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat2-sailboat-rides_1200x630_crop_center.jpg',
  lds: [
    { '@context': 'https://schema.org', '@type': 'Article', headline: 'Planning a Trip to Wilmington, NC and the Beaches', url: SITE + '/plan-your-trip', inLanguage: 'en-US', datePublished: '2026-11-20', dateModified: today, author: ORG, publisher: ORG, about: { '@type': 'TouristDestination', name: 'Wilmington, North Carolina' } },
    crumbs([['ShoreList', '/'], ['Plan Your Trip', '/plan-your-trip']]),
    faqLd(tripFaq),
  ],
  photo: 'sailboat-rides',
  heroExtra: WX_CHIP,
  scripts: WX_SCRIPT + '\n',
  breadcrumb: '<span>Plan Your Trip</span>', tag: 'Local trip guide',
  h1: 'Planning a Trip to <em>Wilmington, NC</em>',
  sub: 'When to go, where to stay, how the beaches differ and a three-day plan for Wilmington, Wrightsville Beach, Carolina Beach and Kure Beach.',
  main: tripMain,
}));

// ---------- parking guide ----------
// Facts are limited to what the city, the towns and local news published (sources listed on the page). No rates: they change every year.
const PK_CHECKED = '2026-11-22';
const parkFaq = JSON.parse(fs.readFileSync('tools/parking-faq.json', 'utf8')); // shared with tools/build-llms.mjs
const parkMain = `
<div class="pg-in">
  <section class="trip-sec" aria-labelledby="h-pk-short">
    <p class="pg-eye">The short answer</p>
    <h2 id="h-pk-short">Where to park, in brief</h2>
    <p class="pg-sub" style="max-width:760px">Downtown Wilmington has five city parking decks, and its on-street meters are enforced Monday to Saturday until 6:30 p.m. Wrightsville Beach, Carolina Beach and Kure Beach charge for parking in a spring-to-fall season whose dates and hours each town sets. This page lists what was published for 2026 and links every source. Rates are left out on purpose because they change, so check the city or town before you go.</p>
    <ul class="stats">
      <li><span>Downtown meters</span><b>Mon to Sat, 9 a.m. to 6:30 p.m.</b></li>
      <li><span>Downtown decks</span><b>Five city decks</b></li>
      <li><span>Paid beach season, 2026</span><b>March to September or October</b></li>
      <li><span>Last checked</span><b>${PK_CHECKED}</b></li>
    </ul>
  </section>

  <section class="trip-sec" aria-labelledby="h-pk-dt">
    <p class="pg-eye">Downtown</p>
    <h2 id="h-pk-dt">Parking in downtown Wilmington</h2>
    <p class="pg-sub" style="max-width:760px">The City of Wilmington lists these decks. For tours that start near the river, such as the <a class="txt" href="/things-to-do/walking-tours">walking tours</a>, <a class="txt" href="/things-to-do/ghost-tours">ghost tours</a> and <a class="txt" href="/things-to-do/river-cruises">river cruises</a>, pick the deck closest to your meeting point.</p>
    <table class="areas">
      <tr><th>Deck</th><th>Address</th></tr>
      <tr><td>Skyline Deck</td><td data-l="Address">155 Brunswick St</td></tr>
      <tr><td>Wilmington Convention Center Deck</td><td data-l="Address">Entrance at N. Water St and Estell Lee Dr, next to the center at 515 Nutt St</td></tr>
      <tr><td>River Place Deck</td><td data-l="Address">14 Grace St</td></tr>
      <tr><td>2nd Street Deck</td><td data-l="Address">114 N. 2nd St</td></tr>
      <tr><td>Market Street Deck</td><td data-l="Address">115 Market St</td></tr>
    </table>
    <ul class="seasons" style="margin-top:18px">
      <li><strong>Meters:</strong> enforced Monday to Saturday, 9 a.m. to 6:30 p.m. Free after 6:30 p.m. daily and all day Sunday. Not enforced on listed city holidays.</li>
      <li><strong>Accessible parking:</strong> the city says accessible license plates and hang tags allow free metered street parking.</li>
      <li><strong>Coming in 2027:</strong> the city council approved a one-year paid parking pilot on 11 downtown residential blocks starting January 1, 2027. Check the city page for the blocks and rules before parking on a residential street.</li>
    </ul>
  </section>

  <section class="trip-sec" aria-labelledby="h-pk-bch">
    <p class="pg-eye">At the beaches</p>
    <h2 id="h-pk-bch">Beach parking seasons, 2026</h2>
    <table class="areas">
      <tr><th>Beach</th><th>Paid season</th><th>Hours</th></tr>
      <tr><td><a href="/wrightsville-beach">Wrightsville Beach</a></td><td data-l="Paid season">March 1 to October 31</td><td data-l="Hours">9 a.m. to 7 p.m., some locations to 8 p.m.</td></tr>
      <tr><td><a href="/carolina-beach">Carolina Beach</a></td><td data-l="Paid season">March 1 to October 31</td><td data-l="Hours">9 a.m. to 8 p.m.</td></tr>
      <tr><td><a href="/kure-beach">Kure Beach</a></td><td data-l="Paid season">March 15 to September 30</td><td data-l="Hours">8 a.m. to 6 p.m.</td></tr>
    </table>
    <ul class="seasons" style="margin-top:18px">
      <li><strong>Wrightsville Beach:</strong> beach accesses 2, 3, 4 and 8 are at the north end, and accesses 34, 36 and 44 at the south end. Other public parking is on streets, in designated lots and at Wrightsville Beach Park. Pay at a pay station or with Text2Park. A valid handicap placard or plate allows free parking in designated handicap spaces only, not in standard metered spaces.</li>
      <li><strong>Carolina Beach:</strong> the town's parking office answers questions at (910) 458-4614.</li>
      <li><strong>Any beach:</strong> lots fill early on summer weekends. Arriving in the morning, or skipping the car with a <a class="txt" href="/things-to-do/golf-cart-rentals">golf cart</a>, <a class="txt" href="/things-to-do/ebike-rentals">e-bike</a> or <a class="txt" href="/things-to-do/scooter-rentals">scooter</a> once you are on the island, makes the day easier.</li>
    </ul>
    <p class="pg-sub" style="max-width:760px">Heading to the sand? Check the <a class="txt" href="/wilmington-weather">live beach and tide report</a> first, and see <a class="txt" href="/things-to-do/beach-chairs">beach chair and umbrella rentals</a> to carry less from the car.</p>
  </section>
</div>
<section class="seo-band" aria-label="Parking questions" style="margin-top:72px">
<div class="seo">
  <div class="seo-cols">
    <div id="faq">
      <p class="pg-eye">Before you go</p>
      <h2>Parking questions</h2>
      ${faqHtml(parkFaq)}
    </div>
    <div>
      <p class="pg-eye">Sources</p>
      <h2>Where this comes from</h2>
      <ul class="seasons">
        <li><a class="txt" href="https://www.wilmingtonnc.gov/Services/Parking" rel="noopener">City of Wilmington: parking</a> (decks, meter hours, accessible parking), checked ${PK_CHECKED}.</li>
        <li><a class="txt" href="https://wect.com/2026/11/18/wilmington-approves-downtown-parking-pilot-with-7-hourly-rate-residential-blocks/" rel="noopener">WECT: downtown parking pilot approved</a>, November 18, 2026.</li>
        <li><a class="txt" href="https://wrightsville-beach.wilmingtonandbeaches.com/blog/post/parking-in-wrightsville-beach/" rel="noopener">Wilmington and Beaches: parking in Wrightsville Beach</a>, published February 2025 (accesses, payment, hours).</li>
        <li><a class="txt" href="https://www.wect.com/2026/03/01/paid-parking-begins-many-new-hanover-county-beaches-sunday/" rel="noopener">WECT: paid parking begins at many New Hanover County beaches</a>, March 2026.</li>
        <li><a class="txt" href="https://www.aol.com/articles/guide-beach-parking-rates-enforcement-090908784.html" rel="noopener">AOL News: beach parking rates and enforcement in the Wilmington area</a>, 2026 season.</li>
      </ul>
      <p class="pg-sub">Rates and rules change. Confirm with the City of Wilmington or the town before you park.</p>
      ${chips([['/plan-your-trip', 'Plan your trip'], ['/where-to-stay', 'Where to stay'], ['/things-to-do', 'Things to do'], ['/wilmington-nc-faq', 'Visitor FAQ']])}
    </div>
  </div>
</div>
</section>`;
fs.writeFileSync('wilmington-nc-parking.html', shell({
  url: '/wilmington-nc-parking', title: 'Parking in Wilmington, NC: Downtown Decks & Beach Lots',
  desc: 'Where to park in downtown Wilmington, NC and at Wrightsville, Carolina and Kure Beach: deck locations, meter hours and 2026 paid beach season dates, with sources.',
  image: 'https://cdn.shopify.com/s/files/1/0686/5213/8580/files/shorelist-cat2-golf-cart-rentals_1200x630_crop_center.jpg',
  lds: [
    { '@context': 'https://schema.org', '@type': 'Article', headline: 'Parking in Wilmington, NC and at the Beaches', url: SITE + '/wilmington-nc-parking', inLanguage: 'en-US', datePublished: PK_CHECKED, dateModified: PK_CHECKED, author: ORG, publisher: ORG, about: { '@type': 'TouristDestination', name: 'Wilmington, North Carolina' } },
    crumbs([['ShoreList', '/'], ['Plan Your Trip', '/plan-your-trip'], ['Parking in Wilmington, NC', '/wilmington-nc-parking']]),
    faqLd(parkFaq),
  ],
  photo: 'golf-cart-rentals',
  scripts: '',
  breadcrumb: '<a href="/plan-your-trip">Plan Your Trip</a> &nbsp;&#8250;&nbsp; <span>Parking</span>', tag: 'Local parking guide',
  h1: 'Parking in <em>Wilmington, NC</em> and at the Beaches',
  sub: 'Downtown decks, meter hours and the paid-parking seasons at Wrightsville Beach, Carolina Beach and Kure Beach.',
  main: parkMain,
}));

// ---------- Pleasure Island guide ----------
// Facts come only from the sources listed on the page (town and county tourism pages, NC State Parks, NC Historic Sites, NCDOT and the NC aquarium press release), read on PI_CHECKED.
// No prices or ticket rates (they change); every rule is attributed to the page that states it.
const PI_CHECKED = '2026-11-22';
const piFaq = JSON.parse(fs.readFileSync('tools/pleasure-island-faq.json', 'utf8')); // shared with tools/build-llms.mjs
const piMain = `
<div class="pg-in">
  <section class="trip-sec" aria-labelledby="h-pi-short">
    <p class="pg-eye">The short answer</p>
    <h2 id="h-pi-short">Pleasure Island in brief</h2>
    <p class="pg-sub" style="max-width:760px">Pleasure Island is the island south of Wilmington that holds <a class="txt" href="/carolina-beach">Carolina Beach</a> and <a class="txt" href="/kure-beach">Kure Beach</a>, with Fort Fisher at its southern end. Carolina Beach has the boardwalk and a state park known for wild Venus flytraps. Kure Beach has a long fishing pier and a quieter beach, and Fort Fisher has a Civil War historic site and a state recreation area. Wilmington International Airport is about 19 miles from Carolina Beach, according to the visitors bureau.</p>
    <ul class="stats">
      <li><span>Towns on the island</span><b>Carolina Beach, Kure Beach</b></li>
      <li><span>Southern end</span><b>Fort Fisher</b></li>
      <li><span>Beach access, Carolina Beach</span><b>No charge</b></li>
      <li><span>Last checked</span><b>${PI_CHECKED}</b></li>
    </ul>
  </section>

  <section class="trip-sec" aria-labelledby="h-pi-cb">
    <p class="pg-eye">North end</p>
    <h2 id="h-pi-cb">Carolina Beach</h2>
    <p class="pg-sub" style="max-width:760px">The island's busiest town has a boardwalk, a charter boat basin, Carolina Beach Lake Park and the beach itself. Weekly fireworks run on Thursday evenings from Memorial Day through Labor Day, per the visitors bureau. Browse <a class="txt" href="/carolina-beach">the Carolina Beach guide</a>, then see what is bookable: <a class="txt" href="/things-to-do/surf-lessons">surf lessons</a>, <a class="txt" href="/things-to-do/fishing-charters">fishing charters</a>, <a class="txt" href="/things-to-do/walking-tours">walking tours</a>, <a class="txt" href="/things-to-do/jet-ski-rentals">jet ski rentals</a> and <a class="txt" href="/things-to-do/golf-cart-rentals">golf cart rentals</a>.</p>
    <ul class="seasons" style="margin-top:18px">
      <li><strong>Lifeguards:</strong> on duty daily from Memorial Day weekend through Labor Day weekend.</li>
      <li><strong>Driving on the sand:</strong> only four-wheel-drive vehicles, and only at Freeman Park, which also allows overnight camping. A paid permit is required, and Freeman Park has its own rules on dogs, alcohol, glass and fires. Read the <a class="txt" href="https://www.carolinabeach.org/visitors/freeman-park" rel="noopener">town's Freeman Park page</a> before you go.</li>
      <li><strong>Carolina Beach State Park:</strong> at 1010 State Park Road, with the Flytrap Trail and a marina. Day use such as hiking, biking and fishing has no fee. The visitor center is open 8 a.m. to 5 p.m. daily except Christmas Day. See <a class="txt" href="/things-to-do/nature-walks">nature walks near Wilmington</a> for guided options.</li>
      <li><strong>Dogs:</strong> leashed on the beach, allowed before 9 a.m. and after 5 p.m. from April 1 to September 30 and at any hour from October 1 to March 31. Not allowed on the historic wooden boardwalk or in the Boardwalk Business District.</li>
    </ul>
  </section>

  <section class="trip-sec" aria-labelledby="h-pi-kb">
    <p class="pg-eye">Middle and south</p>
    <h2 id="h-pi-kb">Kure Beach and Fort Fisher</h2>
    <p class="pg-sub" style="max-width:760px">Kure Beach, pronounced "Cure-ee", has wide sandy beaches and a 700-foot fishing pier, and the town runs Ocean Front Park and Pavilion. Just past it, Fort Fisher holds two state sites. Read the <a class="txt" href="/kure-beach">Kure Beach guide</a> for more, or see <a class="txt" href="/things-to-do/fat-bike-rentals">fat bike rentals</a> and <a class="txt" href="/things-to-do/wildlife-tours">wildlife tours</a> in the area.</p>
    <table class="areas">
      <tr><th>Place</th><th>What to know</th></tr>
      <tr><td>Fort Fisher State Historic Site</td><td data-l="What to know">1610 Ft. Fisher Blvd. South, Kure Beach. Free general admission. Open Tuesday to Saturday, 9 a.m. to 5 p.m. A visitor center opened on October 30, 2024, and a half mile tour trail circles the fort remains. The state says less than ten percent of the original earthen fortification remains.</td></tr>
      <tr><td>Fort Fisher State Recreation Area</td><td data-l="What to know">1000 Loggerhead Road, Kure Beach, about 18 miles south of Wilmington. Hiking, paddling, swimming and fishing, and the only park in the state system that allows four-wheel-drive beach access. Day use is free except for a per-vehicle fee on the four-wheel-drive beach. Pets must be on a leash of 6 feet or shorter and are not allowed on the swim beach.</td></tr>
      <tr><td>North Carolina Aquarium at Fort Fisher</td><td data-l="What to know">Closed to the public since May 26, 2026 for construction expected to take 30 months. No reopening date has been announced.</td></tr>
    </table>
  </section>

  <section class="trip-sec" aria-labelledby="h-pi-get">
    <p class="pg-eye">Getting there</p>
    <h2 id="h-pi-get">Getting to Pleasure Island and around it</h2>
    <p class="pg-sub" style="max-width:760px">From downtown Wilmington, Carolina Beach is about 30 minutes by car and Kure Beach is just past it. Taxis, rental cars and the Fort Fisher to Southport ferry also serve the island. NCDOT runs the ferry for vehicles and passengers, and the crossing takes about 35 minutes. Its schedule changes by season, and the 2026 fall schedule runs September 8 to December 31, so confirm times with <a class="txt" href="https://www.ncdot.gov/travel-maps/ferry-tickets-services/Pages/default.aspx" rel="noopener">NCDOT Ferry</a> first.</p>
    <p class="pg-sub" style="max-width:760px">Parking is paid in a spring to fall season at both beaches, with different dates in each town. The <a class="txt" href="/wilmington-nc-parking">parking guide</a> lists 2026 dates and hours, and the <a class="txt" href="/wilmington-weather">live beach and tide report</a> helps you pick the day. Staying overnight? See <a class="txt" href="/where-to-stay">where to stay in Wilmington and at the beaches</a>. For dated happenings, see <a class="txt" href="/events/carolina-beach">Carolina Beach events</a> and <a class="txt" href="/events/kure-beach">Kure Beach events</a>.</p>
  </section>
</div>
<section class="seo-band" aria-label="Pleasure Island questions" style="margin-top:72px">
<div class="seo">
  <div class="seo-cols">
    <div id="faq">
      <p class="pg-eye">Before you go</p>
      <h2>Pleasure Island questions</h2>
      ${faqHtml(piFaq)}
    </div>
    <div>
      <p class="pg-eye">Sources</p>
      <h2>Where this comes from</h2>
      <ul class="seasons">
        <li><a class="txt" href="https://carolina-beach.wilmingtonandbeaches.com/about/island-info/faq/" rel="noopener">Wilmington and Beaches: Carolina Beach FAQ</a> (beach access, lifeguards, parking season, dogs, Freeman Park, airport distance), checked ${PI_CHECKED}.</li>
        <li><a class="txt" href="https://carolinabeach.org/visitors/pet-rules" rel="noopener">Town of Carolina Beach: dog rules</a>, checked ${PI_CHECKED}.</li>
        <li><a class="txt" href="https://carolina-beach.wilmingtonandbeaches.com/press-and-media/area-information" rel="noopener">Wilmington and Beaches: about Carolina Beach</a> (the island's towns, Fort Fisher, Kure Beach pier, Thursday fireworks).</li>
        <li><a class="txt" href="https://www.townofkurebeach.org/" rel="noopener">Town of Kure Beach</a> (location on Pleasure Island, pronunciation, Ocean Front Park and Pavilion).</li>
        <li><a class="txt" href="https://historicsites.nc.gov/all-sites/fort-fisher/plan-your-visit" rel="noopener">NC Historic Sites: Fort Fisher, plan your visit</a>.</li>
        <li><a class="txt" href="https://www.ncparks.gov/fort-fisher-state-recreation-area/home" rel="noopener">NC State Parks: Fort Fisher State Recreation Area</a>.</li>
        <li><a class="txt" href="https://www.ncparks.gov/state-parks/carolina-beach-state-park/general-information" rel="noopener">NC State Parks: Carolina Beach State Park</a>.</li>
        <li><a class="txt" href="https://www.dncr.nc.gov/news/press-releases/2026/05/28/north-carolina-aquarium-fort-fisher-breaks-ground-transformational-expansion" rel="noopener">NC Department of Natural and Cultural Resources: aquarium expansion</a>, May 28, 2026.</li>
        <li><a class="txt" href="https://www.ncbrunswick.com/islands-towns/southport/fort-fisher-ferry/" rel="noopener">Brunswick County tourism: Southport and Fort Fisher ferry</a> (crossing time).</li>
      </ul>
      <p class="pg-sub">Hours, rules and fees change. Confirm with the town or the agency before you go.</p>
      ${chips([['/carolina-beach', 'Carolina Beach'], ['/kure-beach', 'Kure Beach'], ['/wilmington-nc-parking', 'Parking'], ['/where-to-stay', 'Where to stay'], ['/things-to-do', 'Things to do']])}
    </div>
  </div>
</div>
</section>`;
fs.writeFileSync('pleasure-island.html', shell({
  url: '/pleasure-island', title: 'Pleasure Island, NC: Carolina Beach & Kure Beach Guide',
  desc: 'Plan a Pleasure Island, NC visit: Carolina Beach, Kure Beach and Fort Fisher. Beach and dog rules, state parks, the ferry and what is open, with official sources.',
  image: og('fishing-charters'),
  lds: [
    { '@context': 'https://schema.org', '@type': 'Article', headline: 'Pleasure Island, NC: Carolina Beach, Kure Beach and Fort Fisher', url: SITE + '/pleasure-island', inLanguage: 'en-US', datePublished: PI_CHECKED, dateModified: PI_CHECKED, author: ORG, publisher: ORG, about: { '@type': 'TouristDestination', name: 'Pleasure Island, North Carolina' } },
    crumbs([['ShoreList', '/'], ['Things to Do in Wilmington, NC', '/things-to-do'], ['Pleasure Island, NC', '/pleasure-island']]),
    faqLd(piFaq),
  ],
  photo: 'fishing-charters',
  scripts: '',
  breadcrumb: '<a href="/things-to-do">Things to Do</a> &nbsp;&#8250;&nbsp; <span>Pleasure Island</span>', tag: 'Local island guide',
  h1: 'Pleasure Island, NC: <em>Carolina Beach</em>, Kure Beach and Fort Fisher',
  sub: 'The beach towns south of Wilmington: where they are, how to get there, and what is open.',
  main: piMain,
}));

// ---------- photo credits (linked from every Things to Do page) ----------
// Link each license to its Creative Commons deed, as the BY and BY-SA licenses ask.
const LIC_URL = { 'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/' };
const licLink = (lic) => { const m = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(lic); const u = m ? `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/` : LIC_URL[lic]; return u ? `<a href="${u}" rel="noopener license">${lic}</a>` : lic; };
const creditRows = slugs.map((s) => { const [by, lic] = PHOTO_CREDIT[s]; return `<li><a href="/things-to-do/${s}">${esc(title(s))}</a><span>Photo: <a href="${esc(creditUrl(s))}" rel="noopener">${esc(by)}</a>, ${licLink(lic)}, via Wikimedia Commons</span></li>`; }).join('\n      ');
const creditsHtml = shell({
  url: '/things-to-do/photo-credits', title: 'Photo Credits | ShoreList Things to Do in Wilmington, NC',
  desc: 'Credits and licenses for the photographs of Wilmington, NC and its beaches used on ShoreList things to do pages.',
  image: og('photo-credits'),
  lds: [crumbs([['ShoreList', '/'], ['Things to Do in Wilmington, NC', '/things-to-do'], ['Photo credits', '/things-to-do/photo-credits']])],
  photo: 'photo-credits', short: true,
  scripts: '',
  breadcrumb: '<a href="/things-to-do">Things to Do</a> &nbsp;&#8250;&nbsp; <span>Photo credits</span>', tag: 'Photography',
  h1: 'Photo credits',
  sub: 'The photographers behind our Things to Do pages. Each one is shared by its photographer under the license shown.',
  main: `
<div class="pg-in credits-in">
  <section class="trip-sec" aria-labelledby="h-credits">
    <p class="pg-eye">${slugs.length} photographs</p>
    <h2 id="h-credits">Who took them</h2>
    <ul class="credit-list">
      ${creditRows}
    </ul>
  </section>
</div>`,
}).replace('<meta name="robots" content="index,follow"/>', '<meta name="robots" content="noindex,follow"/>');
if (!creditsHtml.includes('noindex,follow')) throw new Error('credits page must be noindex');
fs.writeFileSync('things-to-do/photo-credits.html', creditsHtml);

console.log('built', slugs.length, 'category pages + hub + trip guide + parking guide + Pleasure Island guide + photo credits');
