// Dynamic server list proxy for VidFast Official API
// Docs: https://docs.vidfast.vc/api/servers

let cachedServers = null;
let lastFetch = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'public, max-age=300');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    if (cachedServers && Date.now() - lastFetch < CACHE_TTL) {
      return res.status(200).json(cachedServers);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const response = await fetch('https://api.vidfast.vc/v1/servers', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    cachedServers = data;
    lastFetch = Date.now();
    return res.status(200).json(data);
  } catch (err) {
    if (cachedServers) {
      return res.status(200).json(cachedServers);
    }
    return res.status(502).json({
      error: 'Failed to fetch VidFast servers',
      details: err.message,
      servers: [],
    });
  }
}
