// Shopify's SEO text can list sizes in lowercase ("sizes s, m, l, xl, 2xl, 3xl") or repeat the one capacity the line
// already gives ("a 20 oz tumbler ... sizes 20oz"). Pages write sizes the way the size picker shows them (S to 3XL)
// and drop the repeat. Used by build-product-pages.mjs and apply-shopify-seo.mjs, and by test-product-pages.mjs.
const ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const CODE = '(?:xs|s|m|l|xl|[2-5]xl)';
const SEP = '(?:,\\s*(?:and|or)\\s+|\\s+(?:and|or)\\s+|,\\s*)';
const END = '(?![\\w/-]|\\.\\w)';
const LIST = new RegExp(`\\b(sizes?:?)\\s+(${CODE}(?:${SEP}${CODE})*)${END}`, 'gi');
const ONE = new RegExp(`\\b${CODE}${END}`, 'gi');
const said = (n, before) => new RegExp(`\\b${n}[\\s-]?oz\\b`, 'i').test(before);

export function tidySizes(text) {
  return String(text ?? '')
    .replace(LIST, (all, word, list) => {
      const codes = list.match(ONE).map((x) => x.toUpperCase());
      const at = codes.map((x) => ORDER.indexOf(x));
      const run = codes.length > 2 && at.every((n, k) => k === 0 || n === at[k - 1] + 1);
      return `${word} ${run ? `${codes[0]} to ${codes[codes.length - 1]}` : list.replace(ONE, (x) => x.toUpperCase())}`;
    })
    // ", sizes 20oz" closing a sentence, after the line already named 20 oz.
    .replace(/,\s*sizes?\s+(\d+)[\s-]?oz\b(?=\s*[.!?]|\s*$)/gi, (all, n, at, str) => (said(n, str.slice(0, at)) ? '' : all))
    // A whole sentence that is only "Sizes 20oz", after the line already named 20 oz. The sentence before keeps its period.
    .replace(/([.!?])\s*sizes?\s+(\d+)[\s-]?oz\s*(?:[.!?](?=\s|$)|$)/gi, (all, end, n, at, str) => (said(n, str.slice(0, at)) ? end : all));
}
