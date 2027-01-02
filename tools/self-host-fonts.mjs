// Replace Google Fonts requests with the latin subset files already in /fonts.
// Run: node tools/self-host-fonts.mjs
import fs from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['node_modules', '.git', '.claude', 'docs', 'mobile']);
const FACE = '@font-face{font-family:"DM Sans";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-sans-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Sans";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-sans-500-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Display";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-display-400-latin.woff2") format("woff2")}@font-face{font-family:"Libre Caslon Text";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/libre-caslon-text-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/dm-mono-400-latin.woff2") format("woff2")}@font-face{font-family:"DM Mono";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/dm-mono-500-latin.woff2") format("woff2")}';
const BLOCK = '<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-400-latin.woff2" crossorigin/><link rel="preload" as="font" type="font/woff2" href="/fonts/libre-caslon-display-400-latin.woff2" crossorigin/><style id="sl-fonts">' + FACE + '</style>';

const GOOGLE_FONT_LINK = /<link\b[^>]*(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>/gi;
const GOOGLE_PRECONNECT = /<link\b[^>]*rel="preconnect"[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"[^>]*>\s*/gi;
const GOOGLE_PRECONNECT_FLIPPED = /<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"[^>]*rel="preconnect"[^>]*>\s*/gi;
const NOSCRIPT_GOOGLE = /<noscript>\s*<link\b[^>]*fonts\.googleapis\.com[^>]*>\s*<\/noscript>/gi;
const FONT_LOADER = /<script>\s*\(function\s*\(\)\s*\{\s*function load\(\)\s*\{\s*var l = document\.createElement\('link'\);\s*l\.rel = 'stylesheet';\s*l\.href = 'https:\/\/fonts\.googleapis\.com\/css2\?[^']+';\s*document\.head\.appendChild\(l\);\s*\}\s*requestAnimationFrame\(function \(\) \{ requestAnimationFrame\(function \(\) \{ setTimeout\(load, 50\); \}\); \}\);\s*\}\)\(\);\s*<\/script>\s*/g;

export function selfHostFonts(source) {
  let html = source;
  html = html.replace(NOSCRIPT_GOOGLE, '');
  html = html.replace(GOOGLE_PRECONNECT, '');
  html = html.replace(GOOGLE_PRECONNECT_FLIPPED, '');
  html = html.replace(GOOGLE_FONT_LINK, '');
  html = html.replace(FONT_LOADER, '');
  html = html.replace(/https:\/\/fonts\.gstatic\.com\/s\/dmsans\/[^"' ]+\.woff2/g, '/fonts/dm-sans-400-latin.woff2');
  html = html.replace(/https:\/\/fonts\.gstatic\.com\/s\/librecaslondisplay\/[^"' ]+\.woff2/g, '/fonts/libre-caslon-display-400-latin.woff2');
  html = html.replace(/https:\/\/fonts\.gstatic\.com\/s\/dmmono\/v16\/aFTU7PB1QTsUX8KYthqQBK6PYK0\.woff2/g, '/fonts/dm-mono-400-latin.woff2');
  html = html.replace(/https:\/\/fonts\.gstatic\.com\/s\/dmmono\/v16\/aFTR7PB1QTsUX8KYvumzEYOtbYf-Vlg\.woff2/g, '/fonts/dm-mono-500-latin.woff2');
  html = html.replace(/https:\/\/fonts\.gstatic\.com\/s\/dmmono\/[^"' ]+\.woff2/g, '/fonts/dm-mono-400-latin.woff2');
  if (/fonts\.(googleapis|gstatic)\.com/.test(html)) {
    throw new Error('Google Fonts reference remained after rewrite');
  }
  const isHtml = /<\/head>/i.test(html);
  if (isHtml && !html.includes('/fonts/dm-sans-400-latin.woff2')) {
    html = html.replace(/<\/head>/i, BLOCK + '\n</head>');
  } else if (isHtml && !html.includes('id="sl-fonts"') && !html.includes('id="home-fonts"') && !html.includes('id="shop-critical"')) {
    html = html.replace(/<\/head>/i, '<style id="sl-fonts">' + FACE + '</style>\n</head>');
  }
  return html;
}

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(html|mjs|js)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk('.', []);
let changed = 0;
for (const file of files) {
  const before = fs.readFileSync(file, 'utf8');
  if (!/fonts\.(googleapis|gstatic)\.com/.test(before)) continue;
  const after = selfHostFonts(before);
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed += 1;
  }
}
console.log('self-hosted fonts in ' + changed + ' files');
