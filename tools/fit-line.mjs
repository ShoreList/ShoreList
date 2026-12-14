// Gift card lines end on a whole sentence, never partway through one.
// A period after a short form like "St." or "Ft." is not a sentence end.
const ABBR = /\b(?:St|Ft|Mt|No|Dr|Mr|Mrs|Ms|Jr|Sr|vs|approx|[A-Z](?:\.[A-Z])*)$/;
// Words a trimmed line should not end on.
const TAIL = /\s+(?:and|or|but|nor|with|the|a|an|of|in|into|for|to|on|over|by|at|from|than|as|that|who|which|is|are)$/i;

export function fitLine(s, max = 180) {
  s = String(s || '').trim();
  if (s.length <= max) return s;
  let end = -1;
  for (const m of s.matchAll(/[.!?]["')\]]?(?=\s|$)/g)) {
    const stop = m.index + m[0].length;
    if (stop > max) break;
    if (m[0][0] === '.' && ABBR.test(s.slice(0, m.index))) continue;
    end = stop;
  }
  if (end >= 60) return s.slice(0, end);
  // No whole sentence fits: cut at a word, leaving room for the period.
  let out = s.slice(0, max - 1);
  const sp = out.lastIndexOf(' ');
  if (sp > 60 && !/\s/.test(s[max - 1] || ' ')) out = out.slice(0, sp);
  out = out.replace(/[,:;\s]+$/, '');
  while (TAIL.test(out)) out = out.replace(TAIL, '').replace(/[,:;\s]+$/, '');
  return out + '.';
}
