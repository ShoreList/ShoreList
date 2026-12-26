# ShoreList expansion playbook

This is the data-driven path for adding a destination or promoting one from a coming soon preview to a live ShoreList market. Do not copy Wilmington HTML by hand.

## Files

- `destinations.json` is the public registry: slug, display name, region, status (`live` or `coming-soon`), shop URL, page URL and data file.
- `destination-data/<slug>.json` holds refreshable city data: weather station config, events source, seasonal picks, dining and tour highlights, shop featured item ids, module flags and `lastUpdated`.
- `tools/build-destinations.mjs` writes `destinations.html`, `destinations/index.html` and `destinations/<slug>.html`.
- `destinations.js` and `destinations.css` render the hub, city pages, homepage gateway and shop city picker.

## Add a future destination

1. Add one object to `destinations.json` with a unique slug, `status: "coming-soon"`, and honest editorial copy. Do not invent restaurants, events or city merchandise.
2. Add `destination-data/<slug>.json` with `lastUpdated`, `refreshCadence: "twice-daily"`, empty local highlights, and `shopFeatured` set to universal coastal essentials only.
3. Run `node tools/build-destinations.mjs`.
4. Add the clean URL to `sitemap.xml` and a Netlify rewrite if the pretty path is new.
5. Run `node tools/test-destinations.mjs` and `node tools/check-site.mjs`.

The shop city picker and destinations hub read the registry, so a new slug appears without a second storefront template.

## Promote a destination to live

1. Set `status` to `live` in `destinations.json`.
2. Fill `destination-data/<slug>.json` with real sources only:
   - weather: latitude, longitude and NOAA station if a station exists
   - events: the city events file and page
   - dining and tours: only verified ShoreList pages
   - shop featured: live catalog ids tagged for that destination
3. Tag shop items with `"destinations": ["<slug>"]` for city pieces, or `["all"]` for universal coastal essentials.
4. Keep existing Wilmington URLs unchanged. A new live city gets its own destination page and shop query (`/shop?destination=<slug>`).
5. Point a twice-daily refresh job at the city data file, stamp `lastUpdated`, and fail CI if the registry and data files drift.
6. Rebuild destination pages, bump `sw.js`, and verify the live page. Coming soon pages must keep showing lastUpdated only, never invented weather numbers.

## Shop rules

- `/shop` keeps the Wilmington catalog as the default live shelf, with a city picker at the top.
- `/shop?destination=wilmington` is the Wilmington shop view.
- `/shop?destination=<coming-soon-slug>` shows universal essentials, gift cards and a Formspree launch note.
- `/shop/products/...` and `/shop/books` stay unchanged.
- Never publish unapproved city merchandise.
