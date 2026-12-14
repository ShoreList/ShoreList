// Gift card lines end on a whole sentence, never partway through one.
// A period ends a sentence only at the end of the text, or before a space and
// a capital letter, digit or quote, and never after a short form like "St."
const SHORT = /\b(?:St|Ft|Mt|Dr|Mr|Mrs|Ms|Jr|Sr|No|Ave|Rd|Blvd|Hwy|vs|approx|ca)$/;
// Words a trimmed line should not end on (lowercase only, so "Size A" stays).
const TAIL = /\s+(?:and|or|but|nor|with|the|a|an|of|in|into|for|to|on|over|by|at|from|than|as|that|who|which|is|are|&)$/;
const MIN = 60;

export function fitLine(s, max = 180) {
  s = String(s || '').trim();
  if (s.length <= max) return s;
  let end = -1;
  for (const m of s.matchAll(/[.!?]["')\]]?(?=$|\s+["'(\[]?[A-Z0-9])/g)) {
    const stop = m.index + m[0].length;
    if (stop > max) break;
    if (m[0][0] === '.' && SHORT.test(s.slice(0, m.index))) continue;
    end = stop;
  }
  if (end >= MIN) return s.slice(0, end);
  // No whole sentence fits: end at the last clause break, else at a word,
  // leaving room for the period.
  let out = s.slice(0, max - 1);
  const comma = out.lastIndexOf(', ');
  if (comma >= MIN) out = out.slice(0, comma);
  else {
    const sp = out.lastIndexOf(' ');
    if (sp >= MIN && !/\s/.test(s[max - 1] || ' ')) out = out.slice(0, sp);
  }
  const tidy = (t) => t.replace(/[,:;.\s]+$/, '');
  out = tidy(out);
  while (TAIL.test(out) && out.replace(TAIL, '').length >= MIN) out = tidy(out.replace(TAIL, ''));
  return out + '.';
}
