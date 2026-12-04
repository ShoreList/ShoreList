# Guide hub data

Each Explore hub is a static page under `/guide/`. The page is generated from one JSON file in `data/guide/`. `/data/*` is blocked on the public site, so the browser never fetches the JSON. `node tools/build-guide-hubs.mjs` reads the files and writes the HTML.

The files checked on December 3, 2026 are JSON arrays. Do not wrap them. Add a verified object to the array, then run the builder.

## Fields

Every object uses these names:

| Field | Rule |
| --- | --- |
| `name` | The name on the official page. Do not invent a place, business, or event. |
| `category` | The kind of listing, in plain words. |
| `area` | Town or district from the source. |
| `address` | The address or place line from the source. Venue names for events belong here. |
| `hours` | Published hours, a schedule, or a closure note from the source. Use `null` when hours were not published. Do not guess. |
| `website` | The public site for the listing. |
| `source_url` | The page the row was checked against. |
| `last_verified` | ISO date `YYYY-MM-DD` for the day that page was read. |

`events.json` also has:

| Field | Rule |
| --- | --- |
| `start_date` | ISO date the event starts, or the first date in the published run. |
| `end_date` | ISO date the event ends. Same as `start_date` for a one-day event. |

## Files

| File | Hub URL |
| --- | --- |
| `events.json` | `/guide/events` |
| `things-to-do.json` | `/guide/things-to-do` |
| `kids-families.json` | `/guide/kids-families` |
| `running.json` | `/guide/running` |
| `biking.json` | `/guide/biking` |
| `boat-rentals-rides.json` | `/guide/boat-rentals-rides` |
| `beaches.json` | `/guide/beaches` |
| `businesses.json` | `/guide/businesses` |

A hub with fewer than 5 entries is generated with `noindex` and left out of `sitemap.xml`. The December 3 files each have at least 10 entries, so those hubs are indexable.

Visible page copy cannot contain an em dash or an en dash. The builder refuses to write a page that has one.

The biking file names WMPO Bicycle Route 1 and the WMPO signed bikeway map without the route's three-word map title. That title matches the site content guard, so it is not stored in the repo. The source links still open the city and WMPO maps.

## Notes the pages keep visible

These are printed on the hub, not only inside a card:

- Things to Do and Kids and Families: the North Carolina Aquarium at Fort Fisher is closed for renovation.
- Beaches: Freeman Park's north end is closed to vehicles.
- Boat Rentals and Rides: winter hours are thin, and unpublished winter schedules were left out.
