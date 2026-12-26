let channelsCache = null;
let lastFetch = 0;
let fetchInProgress = false;
let fetchPromise = null;
const CACHE_DURATION = 1000 * 60 * 60 * 6; // 6 hours
const MAX_RETRIES = 1; // Fast failover on cold start
const FETCH_TIMEOUT = 8000; // 8s timeout so slow mirrors never stall responses

const PLAYLIST_SOURCES = [
  { id: 'india', name: 'Indian TV', url: 'https://iptv-org.github.io/iptv/countries/in.m3u' },
  { id: 'india', name: 'Indian TV', url: 'https://raw.githubusercontent.com/iptv-org/iptv/refs/heads/master/streams/in.m3u' },
  { id: 'sports', name: 'Sports', url: 'https://iptv-org.github.io/iptv/categories/sports.m3u' },
  { id: 'movies', name: 'Movies', url: 'https://iptv-org.github.io/iptv/categories/movies.m3u' },
  { id: 'entertainment', name: 'Entertainment', url: 'https://iptv-org.github.io/iptv/categories/entertainment.m3u' },
  { id: 'news', name: 'News', url: 'https://iptv-org.github.io/iptv/categories/news.m3u' },
  { id: 'music', name: 'Music', url: 'https://iptv-org.github.io/iptv/categories/music.m3u' },
  { id: 'kids', name: 'Kids', url: 'https://iptv-org.github.io/iptv/categories/kids.m3u' },
  { id: 'documentary', name: 'Documentary', url: 'https://iptv-org.github.io/iptv/categories/documentary.m3u' },
  { id: 'us', name: 'USA', url: 'https://iptv-org.github.io/iptv/countries/us.m3u' },
  { id: 'uk', name: 'UK', url: 'https://iptv-org.github.io/iptv/countries/uk.m3u' },
  { id: 'ca', name: 'Canada', url: 'https://iptv-org.github.io/iptv/countries/ca.m3u' },
  { id: 'au', name: 'Australia', url: 'https://iptv-org.github.io/iptv/countries/au.m3u' },
  { id: 'vn', name: 'Vietnam', url: 'https://iptv-org.github.io/iptv/countries/vn.m3u' },
  { id: 'global', name: 'Global Index', url: 'https://iptv-org.github.io/iptv/index.m3u' },
  { id: 'freetv', name: 'Free-TV', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8' },
  // Verified public FAST TV playlists (all HTTP 200)
  { id: 'tubi', name: 'Tubi TV', url: 'https://raw.githubusercontent.com/BuddyChewChew/app-m3u-generator/refs/heads/main/playlists/tubi_all.m3u' },
  { id: 'roku', name: 'The Roku Channel', url: 'https://raw.githubusercontent.com/BuddyChewChew/app-m3u-generator/refs/heads/main/playlists/roku_all.m3u' },
  { id: 'distro', name: 'Distro TV', url: 'https://www.apsattv.com/distro.m3u' },
  { id: 'freelivesports', name: 'FreeLiveSports', url: 'https://www.apsattv.com/freelivesports.m3u' },
  { id: 'sportstv', name: 'Sportstv', url: 'https://www.apsattv.com/sportstv.m3u' },
  { id: 'cineverse', name: 'Cineverse FAST', url: 'https://www.apsattv.com/cineverse.m3u' },
  { id: 'whaletv', name: 'Whale TV Plus', url: 'https://www.apsattv.com/whaletvplus_all.m3u' },
  { id: 'vizio', name: 'Vizio TV', url: 'https://www.apsattv.com/vizio.m3u' },
  { id: 'vidaa', name: 'Vidaa TV', url: 'https://www.apsattv.com/vidaa.m3u' },
  { id: 'tclplus', name: 'TCL TV Plus', url: 'https://www.apsattv.com/tclplus.m3u' },
  { id: 'xumo', name: 'Xumo', url: 'https://www.apsattv.com/xumo.m3u' },
  { id: 'uslg', name: 'LG Channels US', url: 'https://www.apsattv.com/uslg.m3u' },
  { id: 'tablo', name: 'Tablo', url: 'https://www.apsattv.com/tablo.m3u' },
  { id: 'firetv', name: 'Fire TV', url: 'https://www.apsattv.com/firetv.m3u' },
  { id: 'klowd', name: 'Klowd TV', url: 'https://www.apsattv.com/klowd.m3u' },
  // Public GitHub M3U sources (verified HTTP 200)
  { id: 'yupptvfast', name: 'YuppTV FAST', url: 'https://raw.githubusercontent.com/incognitobrothers/YuppTV-Hls-Fetcher/main/yupptvfast.m3u' },
  { id: 'dangalplay', name: 'Dangal Play', url: 'https://raw.githubusercontent.com/kunwarxshashank/rogplay_addons/main/livetv/data/dangalplay.m3u' },
  { id: 'strx', name: 'STRX Live', url: 'https://raw.githubusercontent.com/pocket-tamil/m3u_source/main/strx.m3u' },
];

export default async function handler(req, res) {
  const { country, limit = 50, page = 1, search = '', category, language, source } = req.query;

  // Validate inputs
  const numLimit = Math.min(Math.max(parseInt(limit) || 50, 1), 200);
  const numPage = Math.max(parseInt(page) || 1, 1);

  try {
    // Check if we need to fetch fresh data
    const needsFetch = !channelsCache || Date.now() - lastFetch > CACHE_DURATION;
    
    if (needsFetch) {
      if (fetchInProgress && fetchPromise) {
        // Wait for the in-progress fetch to complete
        await fetchPromise;
      } else {
        // Start a new fetch
        fetchInProgress = true;
        fetchPromise = fetchChannelsData().finally(() => {
          fetchInProgress = false;
          fetchPromise = null;
        });
        await fetchPromise;
      }
    }
    
    async function fetchChannelsData() {
      // Enhanced fetch with timeout and retry logic
      const fetchWithRetry = async (url, retries = MAX_RETRIES) => {
        for (let i = 0; i < retries; i++) {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
            
            const response = await fetch(url, { 
              signal: controller.signal,
              headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; IPTV-Proxy/1.0)',
                'Accept': '*/*',
                'Cache-Control': 'no-cache'
              }
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
              const nonRetryable = [400, 401, 403, 404, 410].includes(response.status);
              const err = new Error(`HTTP ${response.status}`);
              err.nonRetryable = nonRetryable;
              throw err;
            }
            
            return url.endsWith('.json') ? response.json() : response.text();
          } catch (error) {
            if (error.nonRetryable || i === retries - 1) {
              console.warn(`Fetch failed for ${url}:`, error.message);
              throw error;
            }
            console.warn(`Fetch attempt ${i + 1} failed for ${url}:`, error.message);
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1))); // Exponential backoff
          }
        }
      };

      // Optional private playlists from .env.local (comma-separated, never committed to git)
      const envPersonal = (process.env.PERSONAL_IPTV_URLS || '')
        .split(',')
        .map((u) => u.trim())
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
        .map((url, i) => ({ id: `personal-${i + 1}`, name: `Personal ${i + 1}`, url }));

      const activeSources = [...envPersonal, ...PLAYLIST_SOURCES];

      const allUrls = [
        'https://iptv-org.github.io/api/channels.json',
        ...activeSources.map((p) => p.url),
      ];

      const settled = await Promise.allSettled(allUrls.map((u) => fetchWithRetry(u)));
      const channelsData = settled[0].status === 'fulfilled' ? settled[0].value : [];

      const channelsMap = new Map();
      const channelsByName = new Map();
      if (Array.isArray(channelsData)) {
         channelsData.forEach((c) => {
           if (c.id) channelsMap.set(c.id, c);
           if (c.name) channelsByName.set(c.name.toLowerCase().trim(), c);
         });
      }

      const combined = [];
      for (let pIdx = 0; pIdx < activeSources.length; pIdx++) {
        const resItem = settled[pIdx + 1];
        if (resItem.status !== 'fulfilled' || typeof resItem.value !== 'string') continue;
        const srcMeta = activeSources[pIdx];
        const lines = resItem.value.split('\n');
        let currentAttrs = {};
        let currentName = '';

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith('#EXTINF')) {
            const attrParts = line.match(/([a-zA-Z0-9_-]+)="([^"]*)"/g);
            currentAttrs = {};
            if (attrParts) {
              attrParts.forEach((part) => {
                const eqIndex = part.indexOf('=');
                if (eqIndex !== -1) {
                  const key = part.slice(0, eqIndex);
                  const value = part.slice(eqIndex + 1).replace(/^"|"$/g, '');
                  currentAttrs[key] = value;
                }
              });
            }
            const commaIndex = line.lastIndexOf(',');
            currentName = commaIndex !== -1 ? line.substring(commaIndex + 1).trim() : 'Unknown';
          } else if (line !== '' && !line.startsWith('#')) {
            const tvgId = currentAttrs['tvg-id'];
            const cleanId = tvgId ? tvgId.split('@')[0] : null;
            let cInfo = cleanId ? channelsMap.get(cleanId) : null;
            if (!cInfo && currentName) {
              cInfo = channelsByName.get(currentName.toLowerCase().trim());
            }
            cInfo = cInfo || {};

            const finalName = currentName || cInfo.name || 'Unknown Channel';
            const providedLogo = currentAttrs['tvg-logo'];
            const dbLogo = cInfo.logo;
            let finalLogo = '';

            if (providedLogo && providedLogo.trim().startsWith('http')) {
              finalLogo = providedLogo.trim();
            } else if (dbLogo && dbLogo.trim().startsWith('http')) {
              finalLogo = dbLogo.trim();
            } else {
              finalLogo = `https://ui-avatars.com/api/?name=${encodeURIComponent(finalName)}&background=1f2430&color=ffffff&size=256&bold=true&font-size=0.35`;
            }

            const rawLangs = Array.isArray(cInfo.languages) ? cInfo.languages : [];
            const attrLang = currentAttrs['tvg-language']
              ? currentAttrs['tvg-language'].toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
              : [];
            const languages = Array.from(new Set([...rawLangs, ...attrLang]));

            combined.push({
              id: cleanId || `${srcMeta.id}-${combined.length}`,
              name: finalName,
              logo: finalLogo,
              category:
                currentAttrs['group-title'] ||
                (Array.isArray(cInfo.categories) && cInfo.categories[0]) ||
                srcMeta.name,
              country: cInfo.country || currentAttrs['tvg-country'] || 'Int',
              languages,
              source: srcMeta.id,
              sourceName: srcMeta.name,
              url: line,
            });
            currentAttrs = {};
            currentName = '';
          }
        }
      }

      // Merge duplicate channels across playlists & keep ALL unique stream URLs for auto-failover!
      const normalizeChannelKey = (ch) => {
        const cleanedName = (ch.name || '')
          .toLowerCase()
          .replace(/\(\s*\d+p\s*\)/g, '')
          .replace(/\[\s*[^\]]*geo[^\]]*\]/gi, '')
          .replace(/\b(hd|fhd|uhd|sd|4k|live|backup|alt)\b/g, '')
          .replace(/[^a-z0-9]+/g, '')
          .trim();
        return cleanedName || (ch.id || '').toLowerCase();
      };

      const uniqueMap = new Map();
      combined.forEach((c) => {
        if (!c.url) return;
        const key = normalizeChannelKey(c);
        if (!key) return;

        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, { ...c, urls: [c.url] });
        } else {
          const existing = uniqueMap.get(key);
          if (!existing.urls.includes(c.url)) {
            existing.urls.push(c.url);
          }
          // Prefer a real logo over ui-avatars fallback
          if (existing.logo?.includes('ui-avatars') && c.logo && !c.logo.includes('ui-avatars')) {
            existing.logo = c.logo;
          }
        }
      });

      // Sort channels with multiple backup streams slightly higher within the same set
      channelsCache = Array.from(uniqueMap.values()).map((c) => ({
        ...c,
        url: c.urls[0],
        streamCount: c.urls.length,
      }));
      lastFetch = Date.now();
    }

    let results = channelsCache || [];

    // Compute available playlist source counts for the UI dropdown
    const sourceCounts = new Map();
    results.forEach((c) => {
      if (c.source) {
        const prev = sourceCounts.get(c.source) || { id: c.source, name: c.sourceName || c.source, count: 0 };
        prev.count += 1;
        sourceCounts.set(c.source, prev);
      }
    });
    const sources = Array.from(sourceCounts.values()).sort((a, b) => b.count - a.count);

    if (source && source !== 'all') {
      results = results.filter((c) => c.source === source);
    }

    if (country && country !== 'all') {
       const normalizedCountry = country.toLowerCase() === 'uk' ? 'gb' : country.toLowerCase();
       results = results.filter(c => c.country?.toLowerCase() === normalizedCountry);
    }

    if (language && language !== 'all') {
       const langLower = language.toLowerCase();
       results = results.filter(c =>
         (Array.isArray(c.languages) && c.languages.some(l => l.toLowerCase().includes(langLower))) ||
         c.name?.toLowerCase().includes(langLower)
       );
    }

    if (category && category !== 'all') {
       results = results.filter(c => c.category?.toLowerCase().includes(category.toLowerCase()));
    }

    if (search) {
       results = results.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
    }

    // Pagination with validated limits
    const startIndex = (numPage - 1) * numLimit;
    const paginated = results.slice(startIndex, startIndex + numLimit);

    // Strong CDN / browser caching for snappy Live TV loads
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    res.status(200).json({
       total: results.length,
       total_pages: Math.ceil(results.length / numLimit) || 1,
       page: numPage,
       limit: numLimit,
       cached: !!channelsCache,
       last_updated: lastFetch,
       sources,
       results: paginated
    });
  } catch (err) {
    console.error('Failed to parse IPTV content:', err);
    fetchInProgress = false; // Reset on error
    
    // Return cached data if available, otherwise error
    if (channelsCache && channelsCache.length > 0) {
      const fallbackLimit = Math.min(numLimit, 50);
      const results = channelsCache.slice(0, fallbackLimit);
      return res.status(200).json({
        total: channelsCache.length,
        total_pages: Math.ceil(channelsCache.length / fallbackLimit) || 1,
        page: 1,
        limit: fallbackLimit,
        cached: true,
        error: "Using cached data due to fetch error",
        results
      });
    }
    
    res.status(500).json({ 
      error: "Failed to fetch channels", 
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
}


