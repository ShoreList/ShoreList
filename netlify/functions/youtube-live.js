// Public, read-only check: is the ShoreList YouTube channel live right now?
// Uses YouTube oEmbed for the channel live URL. No API key, no paid quota.
// 200 means a live broadcast is available. 404 means the channel is offline.
const CHANNEL = 'UCXNGNIsA6ngyP32xa62wYyA';
const OEMBED = 'https://www.youtube.com/oembed?format=json&url='
  + encodeURIComponent('https://www.youtube.com/channel/' + CHANNEL + '/live');

const headers = {
  'Content-Type': 'application/json',
  'Cache-Control': 'public, max-age=30',
  'Access-Control-Allow-Origin': 'https://shorelist.net',
};

exports.handler = async function () {
  try {
    const res = await fetch(OEMBED, { headers: { Accept: 'application/json' } });
    if (res.status === 404) {
      return { statusCode: 200, headers, body: JSON.stringify({ live: false, channel: CHANNEL }) };
    }
    if (!res.ok) {
      return { statusCode: 200, headers, body: JSON.stringify({ live: false, channel: CHANNEL, unknown: true }) };
    }
    const data = await res.json();
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        live: true,
        channel: CHANNEL,
        title: data && data.title ? String(data.title).slice(0, 140) : 'ShoreList Live',
      }),
    };
  } catch (e) {
    return { statusCode: 200, headers, body: JSON.stringify({ live: false, channel: CHANNEL, unknown: true }) };
  }
};
