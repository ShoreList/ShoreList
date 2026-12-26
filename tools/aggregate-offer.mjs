// AggregateOffer JSON-LD for shop pages. Google Product snippets require highPrice
// whenever offers is an AggregateOffer. highPrice comes from the product's active
// variant prices, or equals lowPrice when every active variant shares one price.
import fs from 'node:fs';

export function handleOf(url) {
  const m = /\/products\/([a-z0-9-]+)/i.exec(String(url || ''));
  return m ? m[1].toLowerCase() : '';
}

export function loadVariantBook(root) {
  const base = root instanceof URL ? root : new URL(String(root).endsWith('/') ? root : root + '/', 'file://');
  const file = root instanceof URL || String(root).startsWith('file:')
    ? new URL('shop-variants.json', base)
    : new URL('shop-variants.json', 'file://' + (String(root).endsWith('/') ? root : root + '/'));
  const path = file.pathname;
  if (!fs.existsSync(path)) return {};
  return JSON.parse(fs.readFileSync(path, 'utf8'));
}

export function priceRange(item, book) {
  const handle = handleOf(item && item.url) || (item && item.id) || '';
  const rows = (book && handle && book[handle] && Array.isArray(book[handle].variants)) ? book[handle].variants : [];
  const active = rows.filter((v) => v && v.available !== false && Number(v.price) > 0).map((v) => Number(v.price));
  const listed = rows.filter((v) => v && Number(v.price) > 0).map((v) => Number(v.price));
  const prices = active.length ? active : listed;
  const low = prices.length ? Math.min(...prices) : Number(item && item.price);
  let high = prices.length ? Math.max(...prices) : (item && item.highPrice != null ? Number(item.highPrice) : low);
  if (!(high >= low)) high = low;
  const offerCount = (item && item.variantCount) || rows.length || 1;
  return { lowPrice: low, highPrice: high, offerCount };
}

export function aggregateOffer(item, opts = {}) {
  const range = opts.range || priceRange(item, opts.book);
  const offer = {
    '@type': 'AggregateOffer',
    priceCurrency: 'USD',
    lowPrice: range.lowPrice,
    highPrice: range.highPrice,
    offerCount: opts.offerCount != null ? opts.offerCount : range.offerCount,
    url: opts.url || item.url,
  };
  if (opts.availability) offer.availability = opts.availability;
  return offer;
}
