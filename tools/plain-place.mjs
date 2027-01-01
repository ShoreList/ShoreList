// Customer-facing copy does not use the regional phrase. Official feed names
// are rewritten here so a nightly events refresh cannot put them back on the site.
const PAIRS = [
  ['Cape Fear Festival of Trees', 'Festival of Trees'],
  ['Wilson Center at Cape Fear Community College', 'Wilson Center'],
  ['Cape Fear Community College', 'the community college'],
  ['Cape Fear Memorial Bridge', 'the Memorial Bridge'],
  ['Cape Fear Museum of History and Science', 'the Museum of History and Science'],
  ['Cape Fear Museum', 'the history museum'],
  ['Lower Cape Fear LifeCare', 'LifeCare'],
  ['Cape Fear Riverboats', 'the Henrietta riverboat'],
  ['the Cape Fear River', 'the river'],
  ['Cape Fear River', 'the river'],
  ['Cape Fear riverfront', 'the riverfront'],
  ['Cape Fear region', 'Wilmington area'],
  ['lower Cape Fear', 'Wilmington area'],
  ['Lower Cape Fear', 'Wilmington area'],
  ['Cape Fear coast', 'coast'],
  ['Cape Fear averages', 'the Wilmington area averages'],
  ['across the Cape Fear', 'across the river'],
  ['on the Cape Fear', 'on the river'],
  ['of the Cape Fear', 'of the river'],
  ['in the Cape Fear', 'in the river'],
  ['the Cape Fear', 'the river'],
  ['Cape Fear', 'Wilmington'],
];

export function plainPlace(value) {
  let text = String(value ?? '');
  for (const [from, to] of PAIRS) text = text.split(from).join(to);
  return text;
}

export function plainEvent(event) {
  if (!event || typeof event !== 'object') return event;
  const out = { ...event };
  for (const key of ['title', 'venue', 'organizer', 'description', 'note', 'tickets', 'sched']) {
    if (typeof out[key] === 'string') out[key] = plainPlace(out[key]);
  }
  return out;
}
