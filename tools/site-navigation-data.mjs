// Canonical ShoreList navigation. Both native HTML and the shared-header installer
// are generated from this file. Individual products and articles stay in their hubs.
export const navigationGroups = [
  { id: 'explore', label: 'Explore', links: [
    ['/guide', 'Free local guides'], ['/beaches', 'Beaches'],
    ['/things-to-do', 'Things to do and bookings'], ['/shore-picks', 'Shore Picks'],
    ['/map', 'Local map'],
  ] },
  { id: 'plan', label: 'Plan your visit', links: [
    ['/plan-your-trip', 'Start planning'], ['/planner', 'Trip planner'],
    ['/where-to-stay', 'Where to stay'], ['/wilmington-nc-parking', 'Parking'],
    ['/wilmington-nc-faq', 'Visitor questions'], ['/wilmington-weather', 'Weather'],
    ['/surf', 'Surf conditions'], ['/cams', 'Live cameras'],
  ] },
  { id: 'events', label: 'Events', links: [
    ['/events', 'All events'], ['/this-weekend', 'Weekend picks'],
    ['/events/this-weekend', 'Weekend event calendar'], ['/events/by-month', 'Events by month'],
  ] },
  { id: 'shop', label: 'Shop and read', links: [
    ['/shop', 'Shop all'], ['/guides', 'Paid field guides'], ['/shop/books', 'Books'],
    ['/shop/home-decor', 'Gear and home'], ['/gift-guide', 'Gift guide'], ['/prints', 'Art prints'],
  ] },
  { id: 'business', label: 'For businesses', links: [
    ['/business', 'Business spotlight'], ['/why-shorelist', 'Why ShoreList'],
    ['/advertise', 'Advertising'], ['/join', 'List an experience'],
  ] },
  { id: 'newsletter', label: 'Stay in the loop', links: [
    ['/weekly', 'The Shore Report'],
  ] },
  { id: 'help', label: 'Help and trust', links: [
    ['/legal', 'Privacy and terms'], ['/shipping-returns', 'Shipping and returns'],
    ['/size-guide', 'Size guide'], ['/how-we-verify', 'How we verify'],
  ] },
];

// Preserve contextual destinations without adding more top-level menu controls.
export const navigationContext = {
  home: {}, shared: {},
  guide: {
    explore: [
      ['/things-to-do/river-cruises', 'Boat rentals and rides'],
      ['/guide/kids-families', 'Kids and families'],
      ['/guide/businesses', 'Local businesses'],
    ],
  },
  shop: {
    shop: [
      ['/shop/wrightsville-beach', 'Wrightsville Beach collection'],
      ['/shop/carolina-beach', 'Carolina Beach collection'],
      ['/shop/kure-beach', 'Kure Beach collection'],
      ['/shop/wilmington', 'Wilmington collection'],
      ['/shop#gift-card', 'Gift cards'],
    ],
    newsletter: [
      ['/shop#drops', 'Shop emails'],
      ['https://www.tiktok.com/@shorelist', 'ShoreList on TikTok'],
      ['https://www.instagram.com/shorelist', 'ShoreList on Instagram'],
    ],
  },
};

const escapeHTML = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function renderSiteNavigation(context = 'shared') {
  if (!Object.hasOwn(navigationContext, context)) throw new Error('Unknown navigation context: ' + context);
  const groups = navigationGroups.map((group) => {
    const extra = navigationContext[context][group.id] || [];
    const links = group.links.concat(extra).map(([href, label], index) =>
      '        <li' + (index === group.links.length ? ' class="sl-directory-extra"' : '') + '><a href="' + escapeHTML(href) + '"'
      + (href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '')
      + '>' + escapeHTML(label) + '</a></li>').join('\n');
    return '    <section class="sl-directory-group" data-nav-group="' + group.id + '">\n'
      + '      <h2>' + escapeHTML(group.label) + '</h2>\n      <ul>\n' + links + '\n      </ul>\n    </section>';
  }).join('\n');
  return '<!--SITE-NAVIGATION:' + context + '-->\n'
    + '<details class="sl-directory" data-site-navigation="' + context + '">\n'
    + '  <summary class="sl-directory-toggle"><span>Menu</span><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary>\n'
    + '  <div class="sl-directory-panel" role="navigation" aria-label="All ShoreList sections">\n'
    + '    <p class="sl-directory-kicker">Wilmington and its beaches</p>\n'
    + '    <div class="sl-directory-groups">\n' + groups + '\n    </div>\n'
    + '  </div>\n</details>\n<!--/SITE-NAVIGATION:' + context + '-->';
}

export const navigationAssets = '<link rel="stylesheet" href="/site-navigation.css">\n'
  + '<script src="/site-navigation.js" defer></script>\n';

export function renderGuideHeader(current = '') {
  const item = (href, label) => '<a href="' + href + '"'
    + (current === href ? ' aria-current="page"' : '') + '>' + label + '</a>';
  return '<header class="gnav sl-directory-header"><a class="gnav-logo" href="/" aria-label="ShoreList home">Shore<span>List</span></a>'
    + '<nav class="gnav-links" aria-label="Primary">'
    + item('/guide', 'Explore') + item('/where-to-stay', 'Where to stay')
    + item('/shop', 'Shop') + item('/events', 'Events')
    + '</nav>\n' + renderSiteNavigation('guide') + '\n</header>';
}
