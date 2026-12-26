let channelsCache = null;
let lastFetch = 0;
let fetchInProgress = false;
let fetchPromise = null;
const CACHE_DURATION = 1000 * 60 * 60 * 6; // 6 hours
const MAX_RETRIES = 1; // Fast failover on cold start
const FETCH_TIMEOUT = 8000; // 8s timeout so slow mirrors never stall responses

export default async function handler(req, res) {
  const { country, limit = 50, page = 1, search = '', category, language } = req.query;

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

      const playlistUrls = [
        'https://iptv-org.github.io/api/channels.json',
        'https://iptv-org.github.io/iptv/countries/in.m3u',
        'https://raw.githubusercontent.com/iptv-org/iptv/refs/heads/master/streams/in.m3u',
        'https://iptv-org.github.io/iptv/categories/sports.m3u',
        'https://iptv-org.github.io/iptv/categories/movies.m3u',
        'https://iptv-org.github.io/iptv/regions/sas.m3u',
        'https://iptv-org.github.io/iptv/countries/us.m3u',
        'https://iptv-org.github.io/iptv/countries/uk.m3u',
      ];

      const settled = await Promise.allSettled(playlistUrls.map((u) => fetchWithRetry(u)));
      const channelsData = settled[0].status === 'fulfilled' ? settled[0].value : [];
      const m3uTexts = settled
        .slice(1)
        .filter((r) => r.status === 'fulfilled' && typeof r.value === 'string')
        .map((r) => r.value);

      const channelsMap = new Map();
      const channelsByName = new Map();
      if (Array.isArray(channelsData)) {
         channelsData.forEach((c) => {
           if (c.id) channelsMap.set(c.id, c);
           if (c.name) channelsByName.set(c.name.toLowerCase().trim(), c);
         });
      }

      const m3uRes = m3uTexts.join('\n');
      const lines = m3uRes.split('\n');
      const combined = [];
      let currentAttrs = {};
      let currentName = '';

      for (let i = 0; i < lines.length; i++) {
         const line = lines[i].trim();
         if (line.startsWith('#EXTINF')) {
            const attrParts = line.match(/([a-zA-Z0-9_-]+)="([^"]*)"/g);
            currentAttrs = {};
            if (attrParts) {
               attrParts.forEach(part => {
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
            
            // Try looking up by ID, then gracefully fallback to searching by exact Name
            let cInfo = cleanId ? channelsMap.get(cleanId) : null;
            if (!cInfo && currentName) {
               cInfo = channelsByName.get(currentName.toLowerCase().trim());
            }
            cInfo = cInfo || {};
            
            const finalName = currentName || cInfo.name || "Unknown Channel";
            
            // Cascading logo resolution: 1. Playlist logo, 2. JSON DB logo, 3. Web Logo Generator (Clearbit/Google Favicon), 4. UI Avatar (In Player onError)
            const providedLogo = currentAttrs['tvg-logo'];
            const dbLogo = cInfo.logo;
            let finalLogo = '';
            
            if (providedLogo && providedLogo.trim().startsWith('http')) {
               finalLogo = providedLogo.trim();
            } else if (dbLogo && dbLogo.trim().startsWith('http')) {
               finalLogo = dbLogo.trim();
            } else {
               // Reliable fallback avatar instead of dead clearbit.com domain guessing
               finalLogo = `https://ui-avatars.com/api/?name=${encodeURIComponent(finalName)}&background=1f2430&color=ffffff&size=256&bold=true&font-size=0.35`;
            }
            
            const rawLangs = Array.isArray(cInfo.languages) ? cInfo.languages : [];
            const attrLang = currentAttrs['tvg-language'] ? currentAttrs['tvg-language'].toLowerCase().split(',').map(s => s.trim()).filter(Boolean) : [];
            const languages = Array.from(new Set([...rawLangs, ...attrLang]));

            combined.push({
               id: cleanId || `unknown-${combined.length}`,
               name: finalName,
               logo: finalLogo,
               category: currentAttrs['group-title'] || (Array.isArray(cInfo.categories) && cInfo.categories[0]) || "General",
               country: cInfo.country || (currentAttrs['tvg-country'] || "Int"),
               languages,
               url: line
            });
            // Reset state
            currentAttrs = {};
            currentName = '';
         }
      }

      // Filter out duplicate or unplayable entries based on url, if any
      const uniqueMap = new Map();
      combined.forEach(c => {
         // Prefer keeping channels that have an explicit logo provided rather than generated text
         if (!uniqueMap.has(c.id) || (c.logo && !c.logo.includes('ui-avatars'))) {
            uniqueMap.set(c.id, c);
         }
      });

      channelsCache = Array.from(uniqueMap.values());
      lastFetch = Date.now();
    }

    let results = channelsCache || [];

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


