// /category?cat=<slug> is one 301 to /things-to-do/<slug>. The query string is dropped.
// A redirect rule, and a function Location header, both kept ?cat= because Netlify
// appends the incoming query. This response sets an absolute Location with no search.
export default async (request) => {
  const url = new URL(request.url);
  const cat = url.searchParams.get('cat') || '';
  const dest = new URL(url.origin);
  dest.pathname = /^[a-z0-9-]{1,80}$/.test(cat) ? '/things-to-do/' + cat : '/things-to-do';
  dest.search = '';
  return new Response(null, {
    status: 301,
    headers: {
      Location: dest.toString(),
      'Cache-Control': 'public, max-age=86400'
    }
  });
};
