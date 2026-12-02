// Scheduled hourly (netlify.toml): retries failed supplier orders, polls supplier status, emails tracking to customers.
// This is a Functions 2.0 handler on purpose. The order store uses strongly consistent Netlify Blobs reads, which need the
// uncached Blobs URL. Netlify gives a 2.0 function the full Blobs context; a Lambda-style handler only gets what
// connectLambda(event) sets (no uncached URL), so every read threw BlobsConsistencyError and this job answered 500 each hour.
// @netlify/blobs is imported here, not only required inside _shared.js, so the 2.0 bundler ships it with this function.
import { getStore } from '@netlify/blobs';
import S from './_shared.js';
import F from './_fulfill.js';

export default async () => {
  try {
    S.setBlobStoreFactory((name) => getStore({ name, consistency: 'strong' }));
    const s = await F.syncTracking(null);
    console.log('sync-supplier-orders:', JSON.stringify(s));
    return new Response(JSON.stringify(s), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    console.error('sync-supplier-orders error:', (err && err.name) || 'Error', (err && err.message) || String(err));
    return new Response('error', { status: 500 });
  }
};
