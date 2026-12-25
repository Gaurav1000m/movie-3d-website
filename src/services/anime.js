// Free AniList GraphQL API & MyAnimeList (Jikan v4) API Service
// Docs: https://docs.anilist.co/guide/introduction
// Public API, no API key required (90 req/min). Always filters isAdult: false per docs.

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const JIKAN_BASE_URL = 'https://api.jikan.moe/v4';

const animeIdCache = new Map();
const catalogCache = new Map();
const CATALOG_TTL = 5 * 60 * 1000;

async function anilistRequest(query, variables = {}) {
  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`AniList HTTP ${res.status}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0].message || 'AniList GraphQL Error');
  }
  return json.data;
}

/**
 * Fetch AniList catalog with sorting, genre filter, search & pagination.
 */
export async function getAniListCatalog({
  sort = 'TRENDING_DESC',
  genre = '',
  search = '',
  status = '',
  page = 1,
  perPage = 24,
} = {}) {
  const cacheKey = JSON.stringify({ sort, genre, search, status, page, perPage });
  const cached = catalogCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CATALOG_TTL) {
    return cached.data;
  }

  const query = `
    query ($page: Int, $perPage: Int, $sort: [MediaSort], $genre: String, $search: String, $status: MediaStatus) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          total
          currentPage
          lastPage
          hasNextPage
        }
        media(
          type: ANIME
          isAdult: false
          sort: $sort
          genre: $genre
          search: $search
          status: $status
        ) {
          id
          idMal
          episodes
          duration
          season
          seasonYear
          averageScore
          format
          status
          genres
          description(asHtml: false)
          title {
            romaji
            english
            native
          }
          coverImage {
            large
            extraLarge
            color
          }
          bannerImage
        }
      }
    }
  `;

  const variables = {
    page,
    perPage,
    sort: [search ? 'SEARCH_MATCH' : sort],
  };
  if (genre && genre !== 'All') variables.genre = genre;
  if (search && search.trim()) variables.search = search.trim();
  if (status) variables.status = status;

  try {
    const data = await anilistRequest(query, variables);
    const result = {
      items: data?.Page?.media || [],
      pageInfo: data?.Page?.pageInfo || { hasNextPage: false, currentPage: page },
    };
    catalogCache.set(cacheKey, { data: result, ts: Date.now() });
    return result;
  } catch {
    return { items: [], pageInfo: { hasNextPage: false, currentPage: page } };
  }
}

/**
 * Fetch full single anime details by AniList ID (includes MAL ID, episodes, trailer, recommendations).
 */
export async function getAniListById(anilistId) {
  const numId = parseInt(anilistId, 10);
  if (!numId) return null;

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        idMal
        episodes
        duration
        season
        seasonYear
        averageScore
        format
        status
        genres
        isAdult
        description(asHtml: false)
        title {
          romaji
          english
          native
        }
        coverImage {
          large
          extraLarge
          color
        }
        bannerImage
        nextAiringEpisode {
          episode
          airingAt
        }
        characters(sort: ROLE, perPage: 10) {
          nodes {
            id
            name {
              full
            }
            image {
              medium
            }
          }
        }
      }
    }
  `;

  try {
    const data = await anilistRequest(query, { id: numId });
    return data?.Media || null;
  } catch {
    return null;
  }
}

/**
 * Search anime on AniList (returns both AniList ID and MyAnimeList ID `idMal`).
 */
export async function searchAniList(title, page = 1, perPage = 10) {
  if (!title) return [];
  const res = await getAniListCatalog({ search: title, page, perPage });
  return res.items;
}

/**
 * Search anime on MyAnimeList via the free Jikan v4 API.
 */
export async function searchMyAnimeList(title, limit = 10) {
  if (!title) return [];
  try {
    const url = `${JIKAN_BASE_URL}/anime?q=${encodeURIComponent(title)}&limit=${limit}&sfw=true`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json?.data || [];
  } catch {
    return [];
  }
}

/**
 * Fetch trending anime from AniList.
 */
export async function getTrendingAniList(page = 1, perPage = 20) {
  const res = await getAniListCatalog({ sort: 'TRENDING_DESC', page, perPage });
  return res.items;
}

/**
 * Resolve both AniList ID and MyAnimeList ID for a TMDB anime title (with caching).
 */
export async function resolveAnimeIds(title, year = '') {
  if (!title) return { anilistId: null, malId: null, source: null };

  const cacheKey = `${title.toLowerCase().trim()}_${year || ''}`;
  if (animeIdCache.has(cacheKey)) {
    return animeIdCache.get(cacheKey);
  }

  let anilistId = null;
  let malId = null;
  let source = null;

  const aniResults = await searchAniList(title, 1, 6);
  if (aniResults.length > 0) {
    const yearNum = year ? parseInt(year, 10) : null;
    const match =
      (yearNum && aniResults.find((m) => m.seasonYear === yearNum)) ||
      aniResults.find(
        (m) =>
          m.title?.english?.toLowerCase() === title.toLowerCase() ||
          m.title?.romaji?.toLowerCase() === title.toLowerCase()
      ) ||
      aniResults[0];

    if (match) {
      anilistId = match.id || null;
      malId = match.idMal || null;
      source = 'anilist';
    }
  }

  if (!malId) {
    const malResults = await searchMyAnimeList(title, 5);
    if (malResults.length > 0) {
      const match =
        malResults.find(
          (m) =>
            m.title?.toLowerCase() === title.toLowerCase() ||
            m.title_english?.toLowerCase() === title.toLowerCase()
        ) || malResults[0];

      if (match?.mal_id) {
        malId = match.mal_id;
        source = source || 'mal';
      }
    }
  }

  const resolved = { anilistId, malId, source };
  animeIdCache.set(cacheKey, resolved);
  return resolved;
}
