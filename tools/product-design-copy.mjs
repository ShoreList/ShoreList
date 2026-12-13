// About-the-design copy for product pages. Every place named here is already
// on a ShoreList town or guide page. The sentence does not add a rating,
// a price, or a claim that the piece is made by a machine.
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const ESSAY = {
  crab: 'The Atlantic blue crab is the crab from the creeks and the sound around Wilmington. This piece carries that crab, drawn small, with the town name beside it. It is not a club mark. Wrightsville Beach is the ocean beach east of downtown, about twenty minutes across the Intracoastal, the beach people here associate with Johnnie Mercer\'s Pier and Banks Channel. Carolina Beach is the boardwalk town about thirty minutes south. Kure Beach is the quieter town just past it on Pleasure Island, with its own pier and Fort Fisher nearby. The same crab is used on Wrightsville, Carolina Beach, and Kure pieces because people here catch it and eat it. The town printed on the piece is the town in the product name. Airlie Gardens and the Riverwalk are on other ShoreList pieces, not on this one. The studio photo is the piece you receive.',
  oats: 'Sea oats are the tall grass on the dunes. They hold the sand, and the towns ask people not to pick them. This piece uses that grass as the drawing, not a palm tree and not a sunset clip art. Wrightsville Beach is where most visitors first see the dunes, on the walk from the parking to the strand, with Banks Channel and Johnnie Mercer\'s Pier as the other landmarks of that town. The oats on the piece are the plant from those dunes. The studio photo shows the print or the embroidery that ships. Nothing on the piece is a map of a trail ShoreList invented.',
  guard: 'Each of these beach towns has a lifeguard stand on the sand, and the stand is the landmark people photograph. This piece uses that stand, with the town name, rather than a generic umbrella. Carolina Beach has the boardwalk and the stand on the strand. Kure Beach has its own stand, south of Carolina Beach on Pleasure Island, near the pier. Wrightsville Beach has the strand east of downtown. The stand on the cloth is the one named in the product title. The studio photo is the color and the mark you receive.',
  oak: 'The Airlie Oak is the old live oak at Airlie Gardens, on Airlie Road in Wilmington, between downtown and Wrightsville Beach. The gardens are the place, and the oak is the tree people go to see. This piece uses that tree, not a generic oak. Airlie is not on the beach. It is the garden on the way to Wrightsville. The print or the embroidery is the tree from that garden, and the studio photo is the piece that ships.',
  pelican: 'The brown pelican is the bird on the pilings and over the inlets here. Carolina Beach and the Pleasure Island towns see them along the boardwalk and the marina. This piece uses that bird, with the town name, rather than a cartoon gull. Carolina Beach is about thirty minutes south of downtown Wilmington. The pelican on the piece is the bird from that water. The studio photo shows the color and the mark you receive.',
  turtle: 'Sea turtles nest on these beaches in summer, and Kure Beach is the town people connect with that, next to the Fort Fisher historic site and the aquarium, which is closed for renovation. This piece uses the turtle, with the Kure name, not a generic shell. Kure is the quiet town at the south end of Pleasure Island, past Carolina Beach. The studio photo is the piece that ships.',
  sailfish: 'The sailfish is the billfish on the Wrightsville Beach pieces that are not the sloop and not the sea oats. Wrightsville Beach is the ocean beach east of downtown Wilmington, about twenty minutes across the Intracoastal, with Johnnie Mercer\'s Pier and Banks Channel as the other landmarks of the town. The fish on the piece is that mark, and the studio photo is what you receive. It is not a chart of a fishing spot.',
  sloop: 'The sloop is the small sailboat used on the Wrightsville Beach pieces, the boat on Banks Channel more than the ocean beach itself. Wrightsville Beach sits east of downtown, with the channel behind the island and Johnnie Mercer\'s Pier on the strand. The boat on the cloth is that sloop, with the Wrightsville name, not a yacht club crest. The studio photo is the piece that ships.',
  flytrap: 'The Venus flytrap grows wild in a few places on this coast, and Carolina Beach State Park, on Pleasure Island, has a short trail where people go to see them. The plants are protected. This piece uses that plant because it is local to the park, not because it is a houseplant. Carolina Beach is about thirty minutes south of downtown Wilmington. The studio photo is the piece you receive. Do not take a plant from the park.',
  tooth: 'Megalodon teeth wash up on these beaches, and Carolina Beach is one of the towns people associate with finding them in the shell piles. This piece uses that tooth as the drawing, with the Carolina Beach name. Carolina Beach is the boardwalk town about thirty minutes south of downtown Wilmington. The studio photo is the piece that ships. It is not a fossil ShoreList sells as a specimen.',
  boardwalk: 'The Carolina Beach boardwalk is the wooden walk above the strand, the landmark of that town, about thirty minutes south of downtown Wilmington. This piece uses the boardwalk, not a generic pier. Kure Beach is the next town south, and Wrightsville Beach is the other ocean beach, east of downtown. The town on the piece is the one in the product name. The studio photo is what you receive.',
};

function words(s) {
  return plain(s).split(/\s+/).filter(Boolean).length;
}

export function designEssay({ name, townName, townBlurb, facts, house, maker, about, digital }) {
  const n = plain(name);
  const key = /blue crab/i.test(n) ? 'crab'
    : /sea oat/i.test(n) ? 'oats'
    : /lifeguard/i.test(n) ? 'guard'
    : /airlie/i.test(n) ? 'oak'
    : /pelican/i.test(n) ? 'pelican'
    : /sea turtle|turtle/i.test(n) ? 'turtle'
    : /sailfish/i.test(n) ? 'sailfish'
    : /sloop|banks channel/i.test(n) ? 'sloop'
    : /flytrap|venus/i.test(n) ? 'flytrap'
    : /megalodon/i.test(n) ? 'tooth'
    : /boardwalk/i.test(n) ? 'boardwalk'
    : '';
  const factLine = (facts || []).filter((f) => f && f[0] && f[1]).slice(0, 4).map(([k, v]) => plain(k) + ': ' + plain(v)).join(' ');
  let text;
  if (key) {
    text = n + ' is a ShoreList piece for ' + townName + '. ' + ESSAY[key] + (factLine ? ' ' + factLine + '.' : '');
  } else if (digital && about) {
    // The listing's own description. A digital book is not made to order and does not ship.
    return plain(about).replace(/\s+/g, ' ').trim();
  } else if (house && about) {
    // Piece-specific copy from the maker's own description (shop-beach-house.json `about`), not the store blurb.
    // The Details list already shows the facts, so they are not repeated here.
    return plain(about).replace(/\s+/g, ' ').trim();
  } else if (house) {
    text = n + ' is a Gear and Home piece' + (maker ? ', from ' + maker : '') + '. It is not a ShoreList Original and it does not carry a town name. Gear and Home pieces come from independent makers and ship from those makers. They are not printed after you order. They go in the same bag as the Originals and check out together. Returns depend on the maker, so write to ShoreList before you send a piece back. If it arrives damaged, write with the order number and photos. ' + plain(townBlurb) + (factLine ? ' ' + factLine + '.' : '');
  } else {
    text = n + ' is a ShoreList Original for ' + townName + '. ' + plain(townBlurb) + ' The mark on the piece is the one in the product name and in the studio photo. That photo is the piece you receive. ' + (factLine ? factLine + '. ' : '') + 'It is made after you order. The town named on the piece is the town in the title, and the studio photo is the color and the artwork that ship.';
  }
  const closer = house
    ? ' Free US shipping applies on orders of $75 or more, Gear and Home included, to any shipping rate up to $25. Below $75 the cost for the address is shown at checkout before you pay. The piece is the one in the studio photo, in the color shown there. ShoreList does not add a town name to a Gear and Home piece. If the listing names a size or a color, that is the choice on the product page.'
    : ' ShoreList Originals are made after you order. Most ship within 2 to 7 business days, then transit, and the delivery estimate for the address is shown at checkout. Free US shipping applies on orders of $75 or more, Gear and Home included, to any shipping rate up to $25. Below $75 the cost is shown before you pay. A damaged, defective, misprinted, or wrong-size piece is replaced when reported within 30 days of delivery. A change of mind is not a return, because the Original was made for that order.';
  if (words(text) < 150) text += closer;
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

export function designWordCount(text) {
  return words(text);
}
