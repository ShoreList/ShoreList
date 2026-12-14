// Gift card lines end on a whole sentence, never partway through one.
// A period ends a sentence only before a space and a capital letter, digit,
// quote or bracket, never inside an open quote or bracket, never after a short form like "St." or an initial like "J. R.".
// A line that already fits and has an ending stays as it is. One with no ending
// gains a period, dropping only a dangling joining word like "and", or its last word when
// it is exactly at the limit.
const SHORT_WORDS = 'St|Ft|Mt|Dr|Mr|Mrs|Ms|Jr|Sr|Capt|No|Ave|Rd|Blvd|Hwy|vs|approx|Approx|ca|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
// Lowercase units like "6 ft." are short forms too, but a line may still end on them.
const SHORT = new RegExp(`\\b(?:${SHORT_WORDS}|ft|oz|lb|lbs)$`);
// Words a trimmed line should not end on (lowercase only, so "Size A" stays),
// and short forms, so a line never ends "near Ft."
const TAIL = new RegExp(`\\s+(?:and|or|but|nor|not|no|with|without|the|a|an|of|in|into|for|to|on|over|by|at|from|than|as|that|who|which|is|are|be|do|does|did|will|can|would|should|its|their|your|our|this|these|near|toward|through|past|around|about|under|between|within|like|per|very|never|only|&|${SHORT_WORDS})$`);
const MIN = 60;

// A straight quote right after a digit is an inch mark (18" square), not a quote.
const open = (t) => (t.split('(').length - t.split(')').length) > 0 || (t.replace(/(\d)"/g, '$1').split('"').length - 1) % 2 === 1 || (t.split('\u201c').length - t.split('\u201d').length) > 0;

export function fitLine(s, max = 180) {
  s = String(s || '').trim();
  if (s.length <= max && (!s || /(?:[.!?]["')\]\u201d\u2019]?|\u2026)$/.test(s))) return s;
  // A line that fits but has no ending keeps its words and gains a period (a
  // dangling "and" or the like goes); at exactly the limit only its last word goes.
  const fits = s.length <= max;
  if (fits) s = s.replace(/[,:;\s]+$/, '');
  let end = -1;
  if (!fits) for (const m of s.matchAll(/[.!?]["')\]\u201d\u2019]?(?=\s+["'(\[\u201c\u2018]?[\p{Lu}0-9])/gu)) {
    const stop = m.index + m[0].length;
    if (stop > max) break;
    const before = s.slice(0, m.index);
    if (m[0][0] === '.' && SHORT.test(before)) continue;
    // Dotted short forms like "N.C.", "U.S." or "p.m." never end a sentence.
    if (m[0][0] === '.' && /\.\p{L}$/u.test(before)) continue;
    if (m[0][0] === '.' && /(?:^|\s)\p{Lu}$/u.test(before) && (/^\s+\p{Lu}\./u.test(s.slice(stop)) || /(?:^|\s)\p{Lu}\.\s+\p{Lu}$/u.test(before))) continue;
    // A period inside an open quote or bracket, as in a quoted slogan, is not the end.
    if (open(s.slice(0, stop))) continue;
    end = stop;
  }
  if (end >= MIN) return s.slice(0, end);
  // No whole sentence fits: end at the last clause break outside brackets and
  // quotes, else at a word, leaving room for the period.
  let out = s.slice(0, max - 1);
  let comma = fits ? -1 : out.lastIndexOf(', ');
  while (comma >= MIN && open(out.slice(0, comma))) comma = out.lastIndexOf(', ', comma - 1);
  if (comma >= MIN) out = out.slice(0, comma);
  else {
    const sp = out.lastIndexOf(' ');
    if (sp >= MIN && !/\s/.test(s[max - 1] || ' ')) out = out.slice(0, sp);
  }
  const tidy = (t) => t.replace(/[,:;.\s]+$/, '');
  out = tidy(out);
  // A line that already fit only loses a dangling joining word; a cut line also
  // loses a dangling preposition or verb like "in" or "do".
  const tail = fits ? /\s+(?:and|or|but|nor|&|with|the|a|an)$/ : TAIL;
  while (tail.test(out) && out.replace(tail, '').length >= MIN) out = tidy(out.replace(tail, ''));
  return out + '.';
}
