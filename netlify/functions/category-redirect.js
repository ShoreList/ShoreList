// /category?cat=<slug> is one 301 to /things-to-do/<slug>. The query string is dropped.
// A Netlify redirect rule kept ?cat= on the target when the path used that value.
exports.handler = async (event) => {
  const raw = event.queryStringParameters && event.queryStringParameters.cat;
  const cat = typeof raw === 'string' ? raw : '';
  const loc = /^[a-z0-9-]{1,80}$/.test(cat) ? '/things-to-do/' + cat : '/things-to-do';
  return {
    statusCode: 301,
    headers: {
      Location: loc,
      'Cache-Control': 'public, max-age=86400'
    },
    body: ''
  };
};
