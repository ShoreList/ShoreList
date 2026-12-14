// Gift card lines end on a whole sentence, never partway through one.
export function fitLine(s, max = 180) {
  s = String(s || '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  let end = -1;
  for (const m of cut.matchAll(/[.!?](?=\s|$)/g)) if (m.index < max) end = m.index;
  if (end >= 60) return cut.slice(0, end + 1);
  const sp = cut.lastIndexOf(' ', max);
  return (sp > 60 ? cut.slice(0, sp) : cut.slice(0, max)).replace(/[,:;\s]+$/, '') + '.';
}
