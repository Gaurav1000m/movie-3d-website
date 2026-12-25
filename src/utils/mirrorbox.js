// Mirror-Box Anime Streaming & Download API Helper
// Base URL: https://mirrorboxapi.web.app

export const MIRRORBOX_BASE_URL = 'https://mirrorboxapi.web.app';

/**
 * Resolve the best supported ID for Mirror-Box:
 * - For anime: prefers AniList (`al-{id}`), then MyAnimeList (`mal-{id}`)
 * - For movies/TV: prefers IMDb (`tt...`), then numeric TMDB ID
 */
export function resolveMirrorBoxId({ mediaId, imdbId, anilistId, malId, isAnime = false, mode = 'auto' }) {
  if (mode === 'anilist' && anilistId) {
    return `al-${String(anilistId).replace(/^al-/, '')}`;
  }
  if (mode === 'mal' && malId) {
    return `mal-${String(malId).replace(/^mal-/, '')}`;
  }

  const rawId = mediaId ? String(mediaId) : '';
  if (rawId.startsWith('al-') || rawId.startsWith('mal-')) {
    return rawId;
  }

  if (isAnime) {
    if (anilistId) return `al-${String(anilistId).replace(/^al-/, '')}`;
    if (malId) return `mal-${String(malId).replace(/^mal-/, '')}`;
  }

  if (imdbId && String(imdbId).startsWith('tt')) {
    return String(imdbId);
  }

  return rawId;
}

/**
 * Build Mirror-Box streaming embed URL.
 * - Movie / Anime Movie: https://mirrorboxapi.web.app/movie/{id}
 * - TV / Anime Episode:  https://mirrorboxapi.web.app/tv/{id}/{season}/{episode}
 */
export function buildMirrorBoxEmbedUrl({
  type = 'movie',
  mediaId,
  season = 1,
  episode = 1,
  imdbId,
  anilistId,
  malId,
  isAnime = false,
  mode = 'auto',
}) {
  const id = resolveMirrorBoxId({ mediaId, imdbId, anilistId, malId, isAnime, mode });
  if (!id) return '';

  if (type === 'movie') {
    return `${MIRRORBOX_BASE_URL}/movie/${encodeURIComponent(id)}`;
  }

  return `${MIRRORBOX_BASE_URL}/tv/${encodeURIComponent(id)}/${season}/${episode}`;
}

/**
 * Build Mirror-Box download endpoint URL.
 * - Movie / Anime Movie: https://mirrorboxapi.web.app/download/movie/{id}
 * - TV / Anime Episode:  https://mirrorboxapi.web.app/download/tv/{id}/{season}/{episode}
 */
export function buildMirrorBoxDownloadUrl({
  type = 'movie',
  mediaId,
  season = 1,
  episode = 1,
  imdbId,
  anilistId,
  malId,
  isAnime = false,
  mode = 'auto',
}) {
  const id = resolveMirrorBoxId({ mediaId, imdbId, anilistId, malId, isAnime, mode });
  if (!id) return '';

  if (type === 'movie') {
    return `${MIRRORBOX_BASE_URL}/download/movie/${encodeURIComponent(id)}`;
  }

  return `${MIRRORBOX_BASE_URL}/download/tv/${encodeURIComponent(id)}/${season}/${episode}`;
}
