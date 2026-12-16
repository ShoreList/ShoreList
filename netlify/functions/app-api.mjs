// ShoreList phone, watch and glasses app: one versioned JSON API at /api/app/v1/*.
// Dormant until the app ships: nothing on the website calls it, and it changes no existing function.
//   GET  locations                      cities the app can switch between (Wilmington first)
//   GET  places?city&kind&category&sort&limit
//   GET  places/:id?city&hide          one place, its live reviews and its rating; hide = block tags, comma separated
//   POST ask {q, city}                  concierge answer: Claude Haiku when APP_AI is on (mode "ai", labelled as AI by Claude),
//                                       else matched from ShoreList's own listings (mode "rules", labelled "Not AI")
//   POST reviews {city, placeId, rating, text}           needs a Sign in with Apple or Google ID token
//   POST reviews/:id/report {city, placeId}              needs a token; answers {block} to hide that author
//   GET  me                             the member's own reviews, live or held (token)
//   POST me/delete {confirm:'delete'}   deletes their reviews, booking links and account record (token)
//   GET  availability?city&tourId&year&month             delegates to get-availability
//   POST book {city, tourId, date, timeSlot, partySize, guestName, guestEmail, guestPhone, notes, platform}
//        delegates to create-checkout, so price, capacity, holds and Stripe stay in one place
//   GET  admin/queue?city   POST admin/moderate {city, placeId, reviewId, action}   X-Admin-Key = DASHBOARD_PASSWORD
// Functions 2.0 on purpose: the review store needs strongly consistent Blobs reads (see sync-supplier-orders.mjs).
// The routes live in _app/router.js; this file only connects them to Netlify Blobs.
import { getStore } from '@netlify/blobs';
import router from './_app/router.js';

export const config = { path: '/api/app/v1/*' };

export default async (req) => router.handle(req, (name) => getStore({ name, consistency: 'strong' }));
