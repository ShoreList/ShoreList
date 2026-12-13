// The ShoreList Gift Card band: one source for /shop (written by build-shop-static.mjs between the
// SHOP-STATIC:giftcard markers) and the Christmas and Gear and Gifts category pages (build-store-pages.mjs).
// The card is a Shopify gift card product (handle below). Its amounts are in shop-variants.json, so the inline
// picker on the page fills without a network call, and Add to bag puts it in the same Shopify bag and checkout
// as every other ShoreList shop piece. The fallback link opens the Shopify product page if the picker cannot load.
// Face photo: ShoreList's own shore photo (img/shop/credits.txt), leveled and cropped to a card shape.
export const GIFT_HANDLE = 'shorelist-gift-card';
export const GIFT_CATS = ['christmas', 'gear-and-gifts'];
const IMG = {
  avif: '/img/shop/shorelist-gift-card-480-e8e80673.avif 480w, /img/shop/shorelist-gift-card-960-5d792725.avif 960w',
  webp: '/img/shop/shorelist-gift-card-480-2f240377.webp 480w, /img/shop/shorelist-gift-card-960-98a92fb2.webp 960w',
  src: '/img/shop/shorelist-gift-card-960-98a92fb2.webp',
  w: 960, h: 605,
};
export const GIFT_IMG = IMG.src;
export const GIFT_ALT = 'The ShoreList Gift Card: waves under a peach and lavender sky with seabirds, photographed by ShoreList';

// h: heading level for the band's title (2 on every page that uses it today)
export function giftCardBlock({ h = 2 } = {}) {
  return `<section class="gcard" id="gift-card" aria-labelledby="gcardH"><div class="gcard-in">
<figure class="gcard-face"><picture><source type="image/avif" srcset="${IMG.avif}" sizes="(min-width:900px) 420px, 88vw"><img src="${IMG.src}" srcset="${IMG.webp}" sizes="(min-width:900px) 420px, 88vw" alt="${GIFT_ALT}" width="${IMG.w}" height="${IMG.h}" loading="lazy" decoding="async"></picture><span class="gcard-mark" aria-hidden="true"><b>ShoreList</b><i>Gift card</i></span></figure>
<div class="gcard-tx"><p class="gcard-eye">Delivered by email</p><h${h} id="gcardH">The ShoreList Gift Card</h${h}>
<p>A gift from the Wilmington NC coast with no shipping wait. Choose $25, $50, $100 or $200, and the card is emailed to you right after checkout, ready to forward or print, so it can be bought right up to Christmas.</p>
<div class="gcard-pick" data-slbag-pick data-handle="${GIFT_HANDLE}" data-name="ShoreList Gift Card" data-img="${IMG.src}"><a class="gcard-btn" href="https://shorelist.myshopify.com/products/${GIFT_HANDLE}">Choose an amount</a></div>
<p class="gcard-note">Checks out in the same bag as the rest of your order. Good on anything in the ShoreList shop, not on tour bookings or paid guides.</p>
<p class="gcard-guides"><a href="/guides">Want something smaller? Send a $14 printable Wilmington guide that downloads instantly</a>, or <a href="/guides#pick3-h">pick any 3 for $35</a>.</p></div>
</div></section>`;
}

// Styles for the band. Literal colors and fonts (the ShoreList navy, sail and sand) so it reads the same on /shop,
// whose styles are inline, and on the category pages, which use store-pages.css.
export const GIFT_CSS = `.gcard{margin:56px 0 8px;padding:40px 0 16px;border-top:1px solid rgba(14,31,51,.16);color:#0E1F33}
.gcard-in{display:grid;gap:28px;align-items:center}
@media(min-width:900px){.gcard-in{grid-template-columns:minmax(0,420px) minmax(0,1fr);gap:56px}}
.gcard-face{position:relative;margin:0;max-width:420px;aspect-ratio:960/605;border-radius:14px;overflow:hidden;background:#E9DCCB;box-shadow:0 1px 2px rgba(14,31,51,.10),0 18px 36px -18px rgba(14,31,51,.45)}
.gcard-face img{display:block;width:100%;height:100%;object-fit:cover}
.gcard-mark{position:absolute;inset:16px 18px auto 18px;display:flex;justify-content:space-between;align-items:baseline;color:#0E1F33;pointer-events:none}
.gcard-mark b{font:400 1.45rem/1 'Libre Caslon Display',Georgia,serif}
.gcard-mark i{font:500 .62rem/1 'DM Mono',ui-monospace,monospace;font-style:normal;letter-spacing:.2em;text-transform:uppercase}
.gcard .gcard-tx>.gcard-eye{font:500 .7rem/1.4 'DM Mono',ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;margin:0 0 10px}
.gcard .gcard-tx h2{font:400 clamp(1.7rem,3vw,2.2rem)/1.1 'Libre Caslon Display',Georgia,serif;margin:0 0 12px!important;font-size:clamp(1.7rem,3vw,2.2rem)!important}
.gcard-tx>p{max-width:54ch;margin:0 0 18px;font:400 1rem/1.6 'DM Sans',system-ui,sans-serif}
.gcard-tx .gcard-note{font-size:.85rem;margin:6px 0 0;opacity:.8}
.gcard-tx .gcard-guides{max-width:54ch;margin:14px 0 0;font:400 .92rem/1.5 'DM Sans',system-ui,sans-serif}
.gcard-tx .gcard-guides a{color:#0E1F33;text-underline-offset:3px}
.gcard .gcard-tx .slbag-msg:empty{min-height:0;margin:0}
.gcard-pick{max-width:440px}
.gcard-btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 30px;border:1px solid #0E1F33;border-radius:2px;background:#0E1F33;color:#F4F1EA;font:500 .8rem 'DM Sans',system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-decoration:none}
.gcard-btn:focus-visible{outline:2px solid #0E1F33;outline-offset:3px}`;
