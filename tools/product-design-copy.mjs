// About-the-design copy for product pages. Every place named here is already
// on a ShoreList town or guide page. The sentence does not add a rating,
// a price, or a claim that the piece is made by a machine.
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const ESSAY = {
  crab: (t, w) => `The Atlantic blue crab lives in the creeks, marshes and sound around Wilmington, and a summer here means a trap off the dock, a bushel on the porch and newspaper spread across the table. Crabbing is one of the first things a child learns on this coast, and the blue crab is the one mark every beach town here shares. This piece draws it small and exact${w ? ', with the ' + t + ' name beside it' : ''}, a quiet reminder of long afternoons on the water and the best dinner of the season. From the first warm days in May until the water cools in the fall, the traps stay busy.`,
  oats: (t) => `Sea oats are the tall, pale grass that crowns the dunes along ${t}. Their roots hold the sand in place through every storm season, which is why North Carolina protects them and the beach towns ask visitors to walk around them, never through. In late summer the seed heads turn gold and lean with the wind off the ocean. This piece draws that grass in a few fine lines, the first thing you see from the top of the beach access, just before the water comes into view. Walk out at sunset in early fall and the whole dune line glows.`,
  guard: (t, w) => `The lifeguard stand is the landmark of a ${t} summer: white wood, a tall chair, a red flag raised when the surf turns rough, and the spot everyone uses to say where they set up for the day. Families choose their stretch of sand by it, and children learn to swim in sight of it. This piece draws one stand with its flag${w ? ' and the ' + t + ' name' : ''}, small and clean, the way you remember it from the walk down to the water. It feels as right in December as it does in July.`,
  oak: () => `The Airlie Oak stands at Airlie Gardens, off Airlie Road between downtown Wilmington and Wrightsville Beach. It is a southern live oak, centuries older than the gardens around it, with limbs that sweep low and wide and carry Spanish moss through the year. People plan walks, photographs and weddings around it, and locals tell visitors to see it before anything else in the gardens. This piece draws the tree broad and unhurried, a Wilmington landmark that has come through centuries of coastal storms. Visit in spring, when the azaleas bloom beneath it, and the whole garden seems to gather around one tree.`,
  pelican: (t, w) => `Brown pelicans glide in lines just above the breakers at ${t}, then fold and dive for fish in a single motion. You see them on the marina pilings, over the inlet and along the pier at first light, as much a part of this coast as the tide. They came back from the edge decades ago, and every flight over the surf still feels like good news. This piece draws one pelican${w ? ' with the ' + t + ' name' : ''}, clean and unfussy, for anyone who has stopped mid-sentence on the sand to watch a line of them pass.`,
  turtle: (t, w) => `Loggerhead sea turtles come ashore at ${t} on summer nights to nest, and local volunteers mark each nest and watch over it until the hatchlings make their run for the ocean. The town keeps lights low near the dunes in nesting season for exactly that reason. This piece draws the turtle${w ? ' with the ' + t + ' name' : ''}, a small mark for one of the quiet wonders of a Pleasure Island summer, and for everyone who has waited on the sand at dusk hoping to see a nest hatch. Nesting season runs from May into late summer, and hatchlings emerge into the fall.`,
  sailfish: () => `The sailfish is the prize of the offshore fleet out of Wrightsville Beach: fast, blue and silver, with a tall dorsal fin it raises like a sail when it hunts. Charter boats run out toward the Gulf Stream through the summer, leaving the docks before dawn, and a sailfish caught and released is the story told back at the marina that evening. This piece carries that fish, for the early starts, the long run offshore and the one bite that makes the whole day worth it. It is the fish every captain hopes to see on the first morning out.`,
  sloop: () => `Banks Channel runs between Wrightsville Beach and Harbor Island, the calm water behind the ocean beach where small boats sail on summer evenings. A sloop, one mast and two sails, is the boat you see most there, tacking slowly past the docks while the sun drops behind the mainland and the water turns gold. This piece carries that sailboat, small and understated, for anyone who has watched the channel at sunset from the causeway and thought there is nowhere they would rather be. On summer weeknights the channel fills with small sails and paddleboards, and the whole island slows down.`,
  flytrap: () => `The Venus flytrap grows wild in only one small corner of the world, within about seventy-five miles of Wilmington, and Carolina Beach State Park is one of the best places to see it. The Flytrap Trail there winds through longleaf pine and wet savanna, where the plants sit low in the sandy soil, easy to miss until you know the look. They are protected, so visitors look and leave them be. This piece is drawn from the plant that makes this stretch of coast unlike anywhere else. In late spring each plant sends up small white flowers on tall stems, held well above the traps.`,
  tooth: (t, w) => `Fossil shark teeth wash up along Carolina Beach and Kure Beach, black and glossy, pushed ashore from ancient beds offshore. Most are small, but now and then a beachcomber finds part of a megalodon tooth, from a shark far larger than any alive today. Early mornings after a storm are the best time to look, along the shell line at low tide. This piece draws one megalodon tooth${w ? ' with the ' + t + ' name' : ''}, for the collectors who walk the beach with their eyes on the sand. Each tooth is millions of years old and fits in the palm of a hand.`,
  azalea: () => `Every April, Wilmington blooms pink. Azaleas line the old neighborhoods, the gardens and the streets near the river, and the city has celebrated them since 1948 with the North Carolina Azalea Festival, a week of garden tours, parades and porch parties. This piece is printed with a painted branch of pink azaleas in full flower, soft and lifelike, for anyone who has walked the historic district in spring and stopped at every corner to look. It wears as easily at a garden party as at the Saturday market. The color peaks for only a few weeks each year, which is part of the charm.`,
  camellia: () => `Camellias are Wilmington's winter flower. When the rest of the garden goes quiet, their glossy leaves stay deep green and the blooms open from late fall into early spring, red, pink and white against the gray months. The city's older gardens are full of them, and Airlie Gardens keeps one of the area's best-known collections. This piece is printed with a painted branch of red camellia, bloom and leaves together, a garden favorite carried out of the garden and into everyday life. In January, when little else is in flower, they are the reason to take a slow walk through town.`,
  scallop: (t) => `Scallop shells are among the first treasures a beachcomber finds at ${t}, fanned and ribbed, in soft shades of coral, cream and slate along the tide line. Nearly every visitor brings one home in a pocket or a beach bag. This piece carries a single scallop shell in navy and coral, printed small, a quiet souvenir of a morning walk at low tide and the simple pleasure of finding something perfect in the sand, then keeping it on a windowsill long after the trip. The best finds come after a high tide, when the waves leave a fresh line of shells.`,
  oystercatcher: () => `The American oystercatcher is the shorebird people point out at Wrightsville Beach: black head, white chest and a long, bright orange bill made for prying open shellfish. Pairs nest on the open sand of the islands and inlets nearby, Masonboro Island among them, and feed along the oyster beds at low tide. This piece is printed with a painted oystercatcher on a sand flat, for anyone who has slowed down on a beach walk to watch one work the water's edge. Their sharp, piping call carries across the marsh long before you spot the bird, and the state ropes off their nesting areas each spring.`,
  sanderling: () => `Sanderlings are the small, pale shorebirds that race the waves at Kure Beach, sprinting down the wet sand as the water pulls back and dashing ahead of the next wave. They gather in quick, busy flocks along the surf line through much of the year and make every beach walk a little livelier. This piece is printed with a painted sanderling in spring plumage, running the wave edge on a Kure Beach sand flat, a small portrait of the busiest bird on the beach. Many of them nest in the high Arctic, one of the longest journeys of any bird on this coast.`,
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
    : /sloop|banks channel|daymark|varsity/i.test(n) ? 'sloop'
    : /flytrap|venus/i.test(n) ? 'flytrap'
    : /megalodon/i.test(n) ? 'tooth'
    : /azalea/i.test(n) ? 'azalea'
    : /camellia/i.test(n) ? 'camellia'
    : /scallop/i.test(n) ? 'scallop'
    : /oystercatcher/i.test(n) ? 'oystercatcher'
    : /sanderling/i.test(n) ? 'sanderling'
    : '';
  const factLine = (facts || []).filter((f) => f && f[0] && f[1]).slice(0, 4).map(([k, v]) => plain(k) + ': ' + plain(v)).join(' ');
  let text;
  if (key) {
    // The specs and the shipping terms sit above this text on the page, so the story does not repeat them.
    const place = /wilmington|carolina coast/i.test(townName) ? 'the Wilmington beaches' : townName;
    const named = n.toLowerCase().includes(String(townName).toLowerCase());
    return ESSAY[key](place, named).replace(/\s+/g, ' ').trim();
  } else if (digital && about) {
    // The listing's own description. A digital book is not made to order and does not ship.
    return plain(about).replace(/\s+/g, ' ').trim();
  } else if (house && about) {
    // Piece-specific copy from the maker's own description (shop-beach-house.json `about`), not the store blurb.
    // The Details list already shows the facts, so they are not repeated here.
    return plain(about).replace(/\s+/g, ' ').trim();
  } else if (house) {
    text = n + ' is a Gear and Home piece' + (maker ? ', from ' + maker : '') + '. It is not a ShoreList Original and it does not carry a town name. Gear and Home pieces come from independent makers and ship from those makers. They are not printed after you order. They go in the same bag as the Originals and check out together. Write to ShoreList before you send a Gear and Home piece back. How that return is handled depends on the maker. If it arrives damaged, write with the order number and photos. ' + plain(townBlurb) + (factLine ? ' ' + factLine + '.' : '');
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
