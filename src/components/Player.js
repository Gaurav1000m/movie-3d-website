import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cloud,
  Sparkles,
  Palette,
  Play,
  Server as ServerIcon,
  Globe,
  Code,
  Search,
  ChevronLeft,
  ChevronRight,
  Check,
  Zap,
  ShieldCheck,
  AlertTriangle,
  LayoutGrid,
  RefreshCw,
  X,
  SkipForward,
  Radio,
  Download,
} from 'lucide-react';
import { db } from '@/utils/firebaseClient';
import { collection, query, where, getDocs } from 'firebase/firestore';
import Hls from 'hls.js';
import { buildMirrorBoxEmbedUrl, buildMirrorBoxDownloadUrl } from '@/utils/mirrorbox';

// Verified Working Servers (Movies, TV Series & Anime)
// VidFast params: https://docs.vidfast.vc/parameters
// VidBolt routes: https://vidbolt.xyz/#docs & https://vidbolt.st/#docs
const buildVidFastUrl = (t, tmdbId, s, e, imdb, serverName = '') => {
  const id = imdb || tmdbId;
  const base =
    t === 'movie'
      ? `https://player.vidfast.vc/movie/${id}`
      : `https://player.vidfast.vc/tv/${id}/${s}/${e}`;
  const params = new URLSearchParams({
    autoPlay: 'true',
    theme: '3B82F6',
    title: 'true',
    poster: 'true',
  });
  if (t !== 'movie') {
    params.set('nextButton', 'true');
    params.set('autoNext', 'true');
  }
  if (serverName) params.set('server', serverName);
  return `${base}?${params.toString()}`;
};

const buildVidBoltUrl = (domain, mode, t, tmdbId, s, e, anilistId, malId) => {
  const params = new URLSearchParams({
    theme: '3B82F6',
    autoPlay: 'true',
  });
  if (t !== 'movie') {
    params.set('nextEpisodeButton', 'true');
    params.set('episodesButton', 'true');
  }
  if (mode === 'anilist' && anilistId) {
    return `https://${domain}/anime/${anilistId}/${e}?${params.toString()}`;
  }
  if (mode === 'mal' && malId) {
    return `https://${domain}/anime/mal/${malId}/${e}?${params.toString()}`;
  }
  if (t === 'movie') {
    return `https://${domain}/movie/${tmdbId}?${params.toString()}`;
  }
  return `https://${domain}/tv/${tmdbId}/${s}/${e}?${params.toString()}`;
};

// Nxsha is configured as the PRIMARY default server (SERVERS[0])
const SERVERS = [
  {
    id: 'nxsha',
    name: 'Nxsha',
    quality: '4K',
    category: 'recommended',
    badge: 'Primary',
    ping: '426ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) =>
      t === 'movie'
        ? `https://nxsha.space/embed/movie/${imdb || id}?disable_app_ad=true`
        : `https://nxsha.space/embed/tv/${imdb || id}/${s}/${e}?disable_app_ad=true`,
  },
  {
    id: 'mirrorbox',
    name: 'Mirror-Box',
    quality: '4K',
    category: 'recommended',
    badge: 'Stream + DL',
    status: 'online',
    animeMode: 'anilist',
    checkable: true,
    getUrl: (t, id, s, e, imdb, ctx = {}) =>
      buildMirrorBoxEmbedUrl({
        type: t,
        mediaId: id,
        season: s,
        episode: e,
        imdbId: imdb,
        anilistId: ctx.anilistId,
        malId: ctx.malId,
        isAnime: ctx.isAnime,
      }),
  },
  {
    id: 'mirrorbox-al',
    name: 'Mirror-Box (AniList)',
    quality: '4K',
    category: 'anime',
    badge: 'AniList + DL',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (t, id, s, e, imdb, ctx = {}) =>
      buildMirrorBoxEmbedUrl({
        type: t,
        mediaId: id,
        season: s,
        episode: e,
        imdbId: imdb,
        anilistId: ctx.anilistId,
        malId: ctx.malId,
        isAnime: true,
        mode: 'anilist',
      }),
  },
  {
    id: 'mirrorbox-mal',
    name: 'Mirror-Box (MAL)',
    quality: '4K',
    category: 'anime',
    badge: 'MAL + DL',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (t, id, s, e, imdb, ctx = {}) =>
      buildMirrorBoxEmbedUrl({
        type: t,
        mediaId: id,
        season: s,
        episode: e,
        imdbId: imdb,
        anilistId: ctx.anilistId,
        malId: ctx.malId,
        isAnime: true,
        mode: 'mal',
      }),
  },
  {
    id: 'vidfast-official',
    name: 'VidFast',
    quality: '4K',
    category: 'recommended',
    badge: 'API Doc',
    ping: '335ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb),
  },
  {
    id: 'vidbolt-xyz',
    name: 'VidBolt.xyz',
    quality: '4K',
    category: 'recommended',
    badge: 'AniList/MAL',
    status: 'online',
    animeMode: 'anilist',
    checkable: false,
    getUrl: (t, id, s, e, _imdb, ctx = {}) =>
      buildVidBoltUrl(
        'vidbolt.xyz',
        ctx.isAnime && ctx.anilistId ? 'anilist' : 'tmdb',
        t,
        id,
        s,
        e,
        ctx.anilistId,
        ctx.malId
      ),
  },
  {
    id: 'vidbolt-st',
    name: 'VidBolt.st',
    quality: '4K',
    category: 'recommended',
    badge: 'AniList/MAL',
    status: 'online',
    animeMode: 'anilist',
    checkable: false,
    getUrl: (t, id, s, e, _imdb, ctx = {}) =>
      buildVidBoltUrl(
        'vidbolt.st',
        ctx.isAnime && ctx.anilistId ? 'anilist' : 'tmdb',
        t,
        id,
        s,
        e,
        ctx.anilistId,
        ctx.malId
      ),
  },
  {
    id: 'tgvid',
    name: 'TGVID',
    quality: '4K',
    category: 'recommended',
    badge: 'Fastest',
    ping: '164ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://tgvid.lovable.app/embed/movie/${id}?back=false`
        : `https://tgvid.lovable.app/embed/tv/${id}/${s}/${e}?back=false&episodeSelector=true&autoplayNextEp=true`,
  },
  {
    id: '0vidads',
    name: '0VidAds',
    quality: '4K',
    category: 'recommended',
    badge: 'Low Ads',
    ping: '243ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://0vidads.top/embed/movie/${id}?overlay=true&color=3B82F6&branding=false`
        : `https://0vidads.top/embed/tv/${id}/${s}/${e}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&overlay=true&color=3B82F6&branding=false`,
  },
  {
    id: 'vidlink',
    name: 'VidLink Pro',
    quality: '4K',
    category: 'recommended',
    badge: 'Popular',
    ping: '269ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidlink.pro/movie/${id}?primaryColor=3b82f6&autoplay=true`
        : `https://vidlink.pro/tv/${id}/${s}/${e}?primaryColor=3b82f6&autoplay=true`,
  },
  {
    id: 'vidfast-vrapid',
    name: 'VidFast · vRapid',
    quality: '4K',
    category: 'recommended',
    badge: '100% Up',
    ping: '320ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb, 'vRapid'),
  },
  {
    id: 'vidfast-vblaze',
    name: 'VidFast · vBlaze',
    quality: '4K',
    category: '4k',
    badge: '100% Up',
    ping: '340ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb, 'vBlaze'),
  },
  {
    id: 'vidbolt-xyz-mal',
    name: 'VidBolt.xyz (MAL)',
    quality: '4K',
    category: 'anime',
    badge: 'MAL ID',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (t, id, s, e, _imdb, ctx = {}) =>
      buildVidBoltUrl(
        'vidbolt.xyz',
        ctx.malId ? 'mal' : ctx.anilistId ? 'anilist' : 'tmdb',
        t,
        id,
        s,
        e,
        ctx.anilistId,
        ctx.malId
      ),
  },
  {
    id: 'vidbolt-st-mal',
    name: 'VidBolt.st (MAL)',
    quality: '4K',
    category: 'anime',
    badge: 'MAL ID',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (t, id, s, e, _imdb, ctx = {}) =>
      buildVidBoltUrl(
        'vidbolt.st',
        ctx.malId ? 'mal' : ctx.anilistId ? 'anilist' : 'tmdb',
        t,
        id,
        s,
        e,
        ctx.anilistId,
        ctx.malId
      ),
  },

  // --- Verified Multi-Language Dedicated Anime Servers (Hindi / Tamil / Telugu / Dub / Sub) ---
  {
    id: 'aniflow-hindi',
    name: 'AniFlow (Hindi)',
    quality: '1080p',
    category: 'anime',
    badge: 'Hindi Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=hindi`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=hindi`,
  },
  {
    id: 'aniflow-mal-hindi',
    name: 'AniFlow MAL (Hindi)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL Hindi',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || ctx.anilistId || _id}/${e}/audio=hindi`,
  },
  {
    id: 'vidbolt-xyz-hindi',
    name: 'VidBolt.xyz (Hindi)',
    quality: '4K',
    category: 'anime',
    badge: 'Hindi Audio',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (_t, id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://vidbolt.xyz/anime/${ctx.anilistId}/${e}?theme=3B82F6&autoPlay=true&audio=hindi&nextEpisodeButton=true&episodesButton=true`
        : `https://vidbolt.xyz/anime/mal/${ctx.malId || id}/${e}?theme=3B82F6&autoPlay=true&audio=hindi&nextEpisodeButton=true&episodesButton=true`,
  },
  {
    id: 'vidbolt-st-hindi',
    name: 'VidBolt.st (Hindi)',
    quality: '4K',
    category: 'anime',
    badge: 'Hindi Audio',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (_t, id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://vidbolt.st/anime/${ctx.anilistId}/${e}?theme=3B82F6&autoPlay=true&audio=hindi&nextEpisodeButton=true&episodesButton=true`
        : `https://vidbolt.st/anime/mal/${ctx.malId || id}/${e}?theme=3B82F6&autoPlay=true&audio=hindi&nextEpisodeButton=true&episodesButton=true`,
  },
  {
    id: 'vidlink-anime-hindi',
    name: 'VidLink (Hindi)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL Hindi',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidlink.pro/anime/${ctx.malId || ctx.anilistId || _id}/${e}/hindi?fallback=true&primaryColor=3b82f6`,
  },
  {
    id: 'aniflow-tamil',
    name: 'AniFlow (Tamil)',
    quality: '1080p',
    category: 'anime',
    badge: 'Tamil Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=tamil`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=tamil`,
  },
  {
    id: 'aniflow-telugu',
    name: 'AniFlow (Telugu)',
    quality: '1080p',
    category: 'anime',
    badge: 'Telugu Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=telugu`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=telugu`,
  },
  {
    id: 'aniflow-sub',
    name: 'AniFlow (Sub)',
    quality: '1080p',
    category: 'anime',
    badge: 'Japanese',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=japanese`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=japanese`,
  },
  {
    id: 'aniflow-dub',
    name: 'AniFlow (Dub)',
    quality: '1080p',
    category: 'anime',
    badge: 'English Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=english`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=english`,
  },
  {
    id: 'aniflow-spanish',
    name: 'AniFlow (Español)',
    quality: '1080p',
    category: 'anime',
    badge: 'Spanish',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=spanish`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=spanish`,
  },
  {
    id: 'aniflow-french',
    name: 'AniFlow (Français)',
    quality: '1080p',
    category: 'anime',
    badge: 'French',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      ctx.anilistId
        ? `https://api.aniflow.cc/embed/anime/ani/${ctx.anilistId}/${e}/audio=french`
        : `https://api.aniflow.cc/embed/anime/mal/${ctx.malId || _id}/${e}/audio=french`,
  },
  {
    id: 'vidlink-anime-sub',
    name: 'VidLink Anime (Sub)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL Sub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidlink.pro/anime/${ctx.malId || ctx.anilistId || _id}/${e}/sub?fallback=true&primaryColor=3b82f6`,
  },
  {
    id: 'vidlink-anime-dub',
    name: 'VidLink Anime (Dub)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidlink.pro/anime/${ctx.malId || ctx.anilistId || _id}/${e}/dub?fallback=true&primaryColor=3b82f6`,
  },
  {
    id: 'vidnest-anime-sub',
    name: 'VidNest (Sub)',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList Sub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidnest.fun/anime/${ctx.anilistId || _id}/${e}/sub`,
  },
  {
    id: 'vidnest-anime-dub',
    name: 'VidNest (Dub)',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList Dub',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidnest.fun/anime/${ctx.anilistId || _id}/${e}/dub`,
  },
  {
    id: 'megaplay-sub',
    name: 'MegaPlay (MAL Sub)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL · tcdn',
    status: 'online',
    animeOnly: true,
    checkable: false, // Direct non-iframe fetch returns 410 per MegaPlay docs
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://megaplay.buzz/stream/mal/${ctx.malId || ctx.anilistId || _id}/${e}/sub?s=tcdn`,
  },
  {
    id: 'megaplay-dub',
    name: 'MegaPlay (MAL Dub)',
    quality: '1080p',
    category: 'anime',
    badge: 'MAL · tcdn',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://megaplay.buzz/stream/mal/${ctx.malId || ctx.anilistId || _id}/${e}/dub?s=tcdn`,
  },
  {
    id: 'megaplay-ani-sub',
    name: 'MegaPlay (AniList Sub)',
    quality: '1080p',
    category: 'anime',
    badge: 'AL · tcdn',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://megaplay.buzz/stream/ani/${ctx.anilistId || ctx.malId || _id}/${e}/sub?s=tcdn`,
  },
  {
    id: 'megaplay-ani-dub',
    name: 'MegaPlay (AniList Dub)',
    quality: '1080p',
    category: 'anime',
    badge: 'AL · tcdn',
    status: 'online',
    animeOnly: true,
    checkable: false,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://megaplay.buzz/stream/ani/${ctx.anilistId || ctx.malId || _id}/${e}/dub?s=tcdn`,
  },
  {
    id: 'vidsrc-su-anime',
    name: 'Vidsrc.su Anime',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidsrc.su/embed/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'vidora-anime',
    name: 'Vidora Anime',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidora.ac/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'cinezo-anime',
    name: 'Cinezo Anime',
    quality: '4K',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://player.cinezo.live/embed/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'vidstuck-anime',
    name: 'VidStuck Anime',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://vidstuck.st/embed/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'zxcstream-anime',
    name: 'ZXCStream Anime',
    quality: '4K',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://zxcstream.cc/player/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'fprime-anime',
    name: 'FPrime Anime',
    quality: '4K',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://fprime.at/watch/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: '0vidads-anime',
    name: '0VidAds Anime',
    quality: '1080p',
    category: 'anime',
    badge: 'AniList',
    status: 'online',
    animeOnly: true,
    checkable: true,
    getUrl: (_t, _id, _s, e, _imdb, ctx = {}) =>
      `https://0vidads.top/embed/anime/${ctx.anilistId || _id}/${e}`,
  },
  {
    id: 'vidfast-cobra',
    name: 'VidFast · Cobra',
    quality: '1080p',
    category: 'standard',
    ping: '350ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb, 'Cobra'),
  },
  {
    id: 'vidfast-bravo',
    name: 'VidFast · Bravo',
    quality: '1080p',
    category: 'standard',
    ping: '360ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb, 'Bravo'),
  },
  {
    id: 'vidfast-delta',
    name: 'VidFast · Delta',
    quality: '1080p',
    category: 'standard',
    ping: '370ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) => buildVidFastUrl(t, id, s, e, imdb, 'Delta'),
  },
  {
    id: 'fprime',
    name: 'Horizon 4K',
    quality: '4K',
    category: '4k',
    ping: '203ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://fprime.at/watch/movie/${id}`
        : `https://fprime.at/watch/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidora',
    name: 'Aura 4K',
    quality: '4K',
    category: '4k',
    ping: '250ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidora.ac/movie/${id}?colour=3B82F6`
        : `https://vidora.ac/tv/${id}/${s}/${e}?colour=3B82F6`,
  },
  {
    id: 'cinezo',
    name: 'Cinezo 4K',
    quality: '4K',
    category: '4k',
    ping: '205ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://player.cinezo.live/embed/movie/${id}?autoplay=true&poster=true&primarycolor=3B82F6&secondarycolor=0a0a12&iconcolor=ffffff`
        : `https://player.cinezo.live/embed/tv/${id}/${s}/${e}?autoplay=true&poster=true&primarycolor=3B82F6&secondarycolor=0a0a12&iconcolor=ffffff`,
  },
  {
    id: 'viduki-1',
    name: 'Viduki 1 (Multi)',
    quality: '4K',
    category: 'multi',
    ping: '320ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://www.viduki.net/1/movie/${id}`
        : `https://www.viduki.net/1/tv/${id}/${s}/${e}`,
  },
  {
    id: 'viduki-2',
    name: 'Viduki 2 (Lang)',
    quality: '1080p',
    category: 'multi',
    ping: '296ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://www.viduki.net/2/movie/${id}`
        : `https://www.viduki.net/2/tv/${id}/${s}/${e}`,
  },
  {
    id: 'viduki-3',
    name: 'Viduki 3 (Embed)',
    quality: '1080p',
    category: 'multi',
    ping: '217ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://www.viduki.net/3/movie/${id}`
        : `https://www.viduki.net/3/tv/${id}/${s}/${e}`,
  },
  {
    id: 'viduki-4',
    name: 'Viduki 4 (Pro)',
    quality: '4K',
    category: 'multi',
    ping: '285ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://www.viduki.net/4/movie/${id}`
        : `https://www.viduki.net/4/tv/${id}/${s}/${e}`,
  },
  {
    id: '111movies',
    name: '111Movies',
    quality: '4K',
    category: '4k',
    badge: 'API Doc',
    ping: '502ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) =>
      t === 'movie'
        ? `https://111movies.net/movie/${imdb || id}`
        : `https://111movies.net/tv/${imdb || id}/${s}/${e}`,
  },
  {
    id: 'vidstuck-st',
    name: 'VidStuck.st',
    quality: '4K',
    category: '4k',
    ping: '268ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidstuck.st/embed/movie/${id}?overlay=true&color=3B82F6&branding=false`
        : `https://vidstuck.st/embed/tv/${id}/${s}/${e}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&overlay=true&color=3B82F6&branding=false`,
  },
  {
    id: 'vidstuck-cc',
    name: 'VidStuck.cc',
    quality: '1080p',
    category: 'standard',
    ping: '282ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidstuck.cc/embed/movie/${id}?overlay=true&color=3B82F6&branding=false`
        : `https://vidstuck.cc/embed/tv/${id}/${s}/${e}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&overlay=true&color=3B82F6&branding=false`,
  },
  {
    id: 'vidqueen',
    name: 'Queen 4K',
    quality: '4K',
    category: '4k',
    ping: '271ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidqueen.st/embed/movie/${id}`
        : `https://vidqueen.st/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'maple',
    name: 'Maple 4K',
    quality: '4K',
    category: '4k',
    ping: '555ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://mapple.fun/watch/movie/${id}`
        : `https://mapple.fun/watch/tv/${id}-${s}-${e}`,
  },
  {
    id: 'zxcstream',
    name: 'Pulse 4K',
    quality: '4K',
    category: '4k',
    ping: '232ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://zxcstream.cc/player/movie/${id}`
        : `https://zxcstream.cc/player/tv/${id}/${s}/${e}`,
  },
  {
    id: 'screenscape',
    name: 'ScreenScape',
    quality: '4K',
    category: '4k',
    ping: '504ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://web.screenscape.fun/embed?tmdb=${id}&type=movie&lan=`
        : `https://web.screenscape.fun/embed?tmdb=${id}&type=tv&s=${s}&e=${e}&lan=`,
  },
  {
    id: 'framex-pro',
    name: 'FrameX Pro',
    quality: '4K',
    category: '4k',
    ping: '318ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://framextv.pro/embed/movie/${id}`
        : `https://framextv.pro/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidsrc-mov',
    name: 'Vidsrc.mov',
    quality: '1080p',
    category: 'standard',
    ping: '203ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e, imdb) =>
      t === 'movie'
        ? `https://vidsrc.mov/embed/movie/${imdb || id}`
        : `https://vidsrc.mov/embed/tv/${imdb || id}/${s}/${e}`,
  },
  {
    id: 'vidsrc-su',
    name: 'Solar Edge',
    quality: '1080p',
    category: 'standard',
    ping: '307ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidsrc.su/embed/movie/${id}`
        : `https://vidsrc.su/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidsrc-pm',
    name: 'Prism',
    quality: '1080p',
    category: 'standard',
    ping: '763ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidsrc.pm/embed/movie/${id}`
        : `https://vidsrc.pm/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'videasy-xyz',
    name: 'Vortex',
    quality: '1080p',
    category: 'standard',
    ping: '259ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://videasy.xyz/movie/${id}`
        : `https://videasy.xyz/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidrock',
    name: 'VidRock',
    quality: '1080p',
    category: 'standard',
    ping: '559ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidrock.net/embed/movie/${id}`
        : `https://vidrock.net/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'superflix',
    name: 'SuperFlix',
    quality: '1080p',
    category: 'standard',
    ping: '740ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://superflix.to/embed/movie/${id}`
        : `https://superflix.to/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidup-to',
    name: 'UpStream HD',
    quality: '1080p',
    category: 'standard',
    ping: '344ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidup.to/movie/${id}`
        : `https://vidup.to/tv/${id}/${s}/${e}`,
  },
  {
    id: 'movisu',
    name: 'Orbit HD',
    quality: '1080p',
    category: 'standard',
    ping: '239ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://movisu.app/video-player/?tmdb=${id}`
        : `https://movisu.app/video-player/?tmdb=${id}&season=${s}&episode=${e}`,
  },
  {
    id: 'vidspeed',
    name: 'Velocity HD',
    quality: '1080p',
    category: 'standard',
    ping: '761ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://ww1.vidspeed.sbs/embed/movie/${id}/`
        : `https://ww1.vidspeed.sbs/embed/tv/${id}/${s}/${e}/`,
  },
  {
    id: 'vidy-st',
    name: 'Prism Edge',
    quality: '1080p',
    category: 'standard',
    ping: '330ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://www.vidy.st/movie/${id}?color=3B82F6&autoplay=true`
        : `https://www.vidy.st/tv/${id}/${s}/${e}?color=3B82F6&autoplay=true`,
  },
  {
    id: 'vidcore-net',
    name: 'CoreStream',
    quality: '1080p',
    category: 'standard',
    ping: '734ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidcore.net/movie/${id}`
        : `https://vidcore.net/tv/${id}/${s}/${e}`,
  },
  {
    id: 'cinevu',
    name: 'CineVu HD',
    quality: '1080p',
    category: 'standard',
    ping: '237ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://embed.cinevu.icu/embed/movie/${id}`
        : `https://embed.cinevu.icu/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'waystream',
    name: 'WayStream',
    quality: '1080p',
    category: 'standard',
    ping: '225ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://player.way2movies.xyz/embed/movie/${id}`
        : `https://player.way2movies.xyz/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'xpass',
    name: 'XPass HD',
    quality: '1080p',
    category: 'standard',
    ping: '296ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://play.xpass.top/e/movie/${id}`
        : `https://play.xpass.top/e/tv/${id}/${s}/${e}`,
  },
  {
    id: 'vidly',
    name: 'Lyra HD',
    quality: '1080p',
    category: 'standard',
    ping: '320ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidly.pro/movie/${id}`
        : `https://vidly.pro/tv/${id}/${s}/${e}`,
  },
  {
    id: 'playapi',
    name: 'PlayNode HD',
    quality: '1080p',
    category: 'standard',
    ping: '607ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://playapi.cyou/movie/${id}`
        : `https://playapi.cyou/tv/${id}/${s}/${e}`,
  },
  {
    id: 'drive-movie',
    name: 'Galaxy HD',
    quality: '1080p',
    category: 'standard',
    ping: '216ms',
    status: 'online',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://drive.movie/embed/movie/${id}`
        : `https://drive.movie/embed/tv/${id}/${s}/${e}`,
  },
  {
    id: 'cinesrc',
    name: 'CineSrc',
    quality: '4K',
    category: 'backup',
    status: 'partial',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://cinesrc.st/embed/movie/${id}?color=%233B82F6`
        : `https://cinesrc.st/embed/tv/${id}/${s}/${e}?color=%233B82F6`,
  },
  {
    id: 'vidsrc-wtf-1',
    name: 'Titan API 1',
    quality: '1080p',
    category: 'backup',
    status: 'partial',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidsrc.wtf/api/1/movie/?id=${id}&color=3B82F6`
        : `https://vidsrc.wtf/api/1/tv/?id=${id}&s=${s}&e=${e}&color=3B82F6`,
  },
  {
    id: 'vidsrc-wtf-2',
    name: 'Titan API 2',
    quality: '1080p',
    category: 'backup',
    status: 'partial',
    checkable: true,
    getUrl: (t, id, s, e) =>
      t === 'movie'
        ? `https://vidsrc.wtf/api/2/movie/?id=${id}&color=3B82F6`
        : `https://vidsrc.wtf/api/2/tv/?id=${id}&s=${s}&e=${e}&color=3B82F6`,
  },
];

const SERVER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'recommended', label: 'Top Picks' },
  { id: 'anime', label: 'Anime' },
  { id: '4k', label: '4K' },
  { id: 'multi', label: 'Multi-Lang' },
  { id: 'backup', label: 'Backup' },
];

const MAX_AUTO_FALLBACKS = 6;

export default function Player({
  mediaId,
  type = 'movie',
  season = 1,
  episode = 1,
  sourceUrl,
  imdbId: propImdbId,
  anilistId,
  malId,
  isAnime: propIsAnime = false,
}) {
  const isAnime = propIsAnime || type === 'anime';
  // Prefer AniFlow (Hindi/Sub/Dub) & MegaPlay & VidBolt for anime routes — never hide them!
  const isAniListOnly = String(mediaId || '').startsWith('al-');
  const availableServers = useMemo(() => {
    const filtered = SERVERS.filter((s) => {
      if (isAniListOnly) return s.animeOnly || Boolean(s.animeMode);
      return s.animeOnly ? isAnime : true;
    });
    // Put dedicated anime servers (incl. MegaPlay, AniFlow, VidBolt, VidLink) right at the front when watching anime
    if (isAnime) {
      const animeFirst = filtered.filter((s) => s.animeOnly || s.category === 'anime');
      const rest = filtered.filter((s) => !(s.animeOnly || s.category === 'anime'));
      return [...animeFirst, ...rest];
    }
    return filtered;
  }, [isAnime, isAniListOnly]);

  const [activeServer, setActiveServer] = useState(
    isAnime || isAniListOnly
      ? SERVERS.find((s) => s.id === 'mirrorbox-al') || SERVERS.find((s) => s.id === 'mirrorbox') || SERVERS[0]
      : SERVERS[0]
  );
  const [customSources, setCustomSources] = useState([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [serverSearch, setServerSearch] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [videoUrl, setVideoUrl] = useState(sourceUrl || '');
  const [embedCode, setEmbedCode] = useState('');
  const [sourceType, setSourceType] = useState('server');
  const [fetchedImdbId, setFetchedImdbId] = useState(null);
  const [watchProgress, setWatchProgress] = useState(null);

  // Auto-fallback state
  const [autoFallback, setAutoFallback] = useState(true);
  const [failedServerIds, setFailedServerIds] = useState({});
  const [fallbackNotice, setFallbackNotice] = useState(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const autoFallbackCountRef = useRef(0);
  const stripRef = useRef(null);
  const iframeRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  const imdbId = propImdbId || fetchedImdbId;

  const allSelectableServers = useMemo(
    () => [...customSources, ...availableServers],
    [customSources, availableServers]
  );

  const activeIndex = allSelectableServers.findIndex((s) => s.id === activeServer?.id);

  // Reset to primary (Nxsha) whenever media/season/episode changes
  const [mediaKey, setMediaKey] = useState(`${mediaId}-${season}-${episode}`);
  const currentMediaKey = `${mediaId}-${season}-${episode}`;

  useEffect(() => {
    if (currentMediaKey !== mediaKey) {
      const timer = setTimeout(() => {
        setMediaKey(currentMediaKey);
        setActiveServer(
          isAnime || String(mediaId || '').startsWith('al-')
            ? SERVERS.find((s) => s.id === 'mirrorbox-al') || SERVERS.find((s) => s.id === 'mirrorbox') || SERVERS[0]
            : SERVERS[0]
        );
        setFailedServerIds({});
        setFallbackNotice(null);
        autoFallbackCountRef.current = 0;
        if (sourceUrl) {
          setVideoUrl(sourceUrl);
          setSourceType('server');
        } else {
          setVideoUrl('');
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [currentMediaKey, mediaKey, sourceUrl]);

  // Switch to next non-failed server automatically on failure
  const triggerFallback = useCallback(
    (reason = 'Stream unavailable', failedServer = activeServer) => {
      if (!failedServer || failedServer.tmdb_id) return;
      const failedId = failedServer.id;

      setFailedServerIds((prev) => ({ ...prev, [failedId]: reason }));

      if (!autoFallback || autoFallbackCountRef.current >= MAX_AUTO_FALLBACKS) {
        setFallbackNotice({
          type: 'error',
          text: `${failedServer.name}: ${reason}. Pick another server below.`,
        });
        return;
      }

      const currentIdx = availableServers.findIndex((s) => s.id === failedId);
      let nextServer = null;
      for (let offset = 1; offset < availableServers.length; offset++) {
        const candidate = availableServers[(currentIdx + offset) % availableServers.length];
        if (candidate.id !== failedId && !failedServerIds[candidate.id]) {
          nextServer = candidate;
          break;
        }
      }

      if (nextServer) {
        autoFallbackCountRef.current += 1;
        setFallbackNotice({
          type: 'switch',
          text: `${failedServer.name} failed (${reason}) → Switched to ${nextServer.name}`,
        });
        setActiveServer(nextServer);
      }
    },
    [activeServer, autoFallback, availableServers, failedServerIds]
  );

  // Auto-hide switch toast after 5s
  useEffect(() => {
    if (!fallbackNotice || fallbackNotice.type === 'error') return;
    const t = setTimeout(() => setFallbackNotice(null), 5000);
    return () => clearTimeout(t);
  }, [fallbackNotice]);

  // Fetch custom sources from Firestore
  useEffect(() => {
    if (!mediaId) return;
    const fetchCustomSources = async () => {
      try {
        const q = query(
          collection(db, 'movie_sources'),
          where('tmdb_id', '==', mediaId.toString()),
          where('media_type', '==', type)
        );
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setCustomSources(data || []);
      } catch {
        // silent
      }
    };
    fetchCustomSources();
  }, [mediaId, type]);

  // Fetch IMDB ID if missing
  useEffect(() => {
    let isMounted = true;
    const fetchImdbId = async () => {
      try {
        const TMDB_API_KEY = 'f36507198e7cb992d3012d8cf70ad609';
        const tmdbType = type === 'anime' ? 'tv' : type;
        const res = await fetch(
          `https://api.themoviedb.org/3/${tmdbType}/${mediaId}/external_ids?api_key=${TMDB_API_KEY}`
        );
        const data = await res.json();
        if (isMounted && data.imdb_id) setFetchedImdbId(data.imdb_id);
      } catch {
        // silent
      }
    };
    if (mediaId && !imdbId && type !== 'anime' && !String(mediaId).startsWith('al-')) {
      fetchImdbId();
    }
    return () => {
      isMounted = false;
    };
  }, [mediaId, type, imdbId]);

  useEffect(() => {
    if (sourceUrl && videoUrl !== sourceUrl) {
      const t = setTimeout(() => {
        setVideoUrl(sourceUrl);
        setSourceType('server');
      }, 0);
      return () => clearTimeout(t);
    }
  }, [sourceUrl, videoUrl]);

  // Build active video URL
  useEffect(() => {
    if (!activeServer || !mediaId) return;
    const timer = setTimeout(() => {
      if (activeServer.tmdb_id) {
        if (sourceType !== activeServer.source_type) setSourceType(activeServer.source_type);
        if (activeServer.source_type === 'embed') {
          if (embedCode !== activeServer.embed_code) setEmbedCode(activeServer.embed_code);
          if (videoUrl !== '') setVideoUrl('');
        } else {
          if (videoUrl !== activeServer.url) setVideoUrl(activeServer.url);
          if (embedCode !== '') setEmbedCode('');
        }
      } else {
        const effectiveType = type === 'anime' ? 'tv' : type;
        const url = activeServer.getUrl(effectiveType, mediaId, season, episode, imdbId, {
          isAnime,
          anilistId,
          malId,
        });
        if (sourceType !== 'server') setSourceType('server');
        if (embedCode !== '') setEmbedCode('');
        if (url && videoUrl !== url) setVideoUrl(url);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [
    mediaId,
    type,
    season,
    episode,
    activeServer,
    imdbId,
    sourceUrl,
    anilistId,
    malId,
    isAnime,
    sourceType,
    videoUrl,
    embedCode,
  ]);

  // Health-check checkable servers in the background for "Media not found" / HTTP failures
  useEffect(() => {
    if (!videoUrl || sourceType !== 'server' || sourceUrl) return;
    if (!activeServer || activeServer.tmdb_id || activeServer.checkable === false) return;
    if (!autoFallback) return;

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCheckingServer(true);
      try {
        const res = await fetch(`/api/check-video?url=${encodeURIComponent(videoUrl)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && data.ok === false) {
          triggerFallback(data.reason || 'Media not found', activeServer);
        }
      } catch {
        // Ignore network abort
      } finally {
        if (!cancelled) setCheckingServer(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [videoUrl, sourceType, sourceUrl, activeServer, autoFallback, triggerFallback]);

  // HLS Setup for direct sources
  useEffect(() => {
    if (sourceType === 'direct' && videoUrl && videoUrl.includes('.m3u8')) {
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(videoUrl);
        hls.attachMedia(videoRef.current);
        hlsRef.current = hls;
        return () => hls.destroy();
      } else if (videoRef.current?.canPlayType('application/vnd.apple.mpegurl')) {
        videoRef.current.src = videoUrl;
      }
    }
  }, [sourceType, videoUrl]);

  // Watch Progress Tracking (Videasy, VidBolt & MegaPlay postMessage events)
  useEffect(() => {
    const handleMessage = (event) => {
      const origin = event.origin || '';
      const isVideasy = origin.includes('videasy.net');
      const isVidBolt = origin.includes('vidbolt.xyz') || origin.includes('vidbolt.st');
      const isMegaPlay = origin.includes('megaplay.buzz');
      if (!isVideasy && !isVidBolt && !isMegaPlay) return;

      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== 'object') return;

        // Official MegaPlay events (https://megaplay.buzz/api)
        if (isMegaPlay) {
          if (data.channel === 'megacloud') {
            if (data.event === 'error') {
              triggerFallback('MegaPlay playback error', activeServer);
              return;
            }
            if (data.event === 'time' && typeof data.time === 'number') {
              const updated = {
                timestamp: Math.floor(data.time),
                duration: data.duration || 0,
                progress: typeof data.percent === 'number' ? data.percent : 0,
              };
              setWatchProgress(updated);
              localStorage.setItem(
                `watch-progress-${mediaId}-${season}-${episode}`,
                JSON.stringify({ ...updated, savedAt: new Date().toISOString() })
              );
              return;
            }
          }
          if (data.type === 'watching-log' && typeof data.currentTime === 'number') {
            const duration = data.duration || 0;
            const progress = duration > 0 ? Math.min(100, (data.currentTime / duration) * 100) : 0;
            const updated = { timestamp: Math.floor(data.currentTime), duration, progress };
            setWatchProgress(updated);
            localStorage.setItem(
              `watch-progress-${mediaId}-${season}-${episode}`,
              JSON.stringify({ ...updated, savedAt: new Date().toISOString() })
            );
          }
          return;
        }

        if (isVidBolt) {
          if (data.type === 'timeupdate' && typeof data.time === 'number') {
            setWatchProgress((prev) => {
              const duration = prev?.duration || 0;
              const progress = duration > 0 ? Math.min(100, (data.time / duration) * 100) : 0;
              const updated = { timestamp: Math.floor(data.time), duration, progress };
              localStorage.setItem(
                `watch-progress-${mediaId}-${season}-${episode}`,
                JSON.stringify({ ...updated, savedAt: new Date().toISOString() })
              );
              return updated;
            });
          } else if (data.type === 'durationchange' && typeof data.duration === 'number') {
            setWatchProgress((prev) => ({ ...(prev || {}), duration: data.duration }));
          }
          return;
        }
        if (data.progress || data.timestamp) {
          setWatchProgress(data);
          localStorage.setItem(
            `watch-progress-${mediaId}-${season}-${episode}`,
            JSON.stringify({ ...data, savedAt: new Date().toISOString() })
          );
        }
      } catch {
        // silent
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [mediaId, season, episode, activeServer, triggerFallback]);

  const handleManualSelect = (server) => {
    autoFallbackCountRef.current = 0;
    setFallbackNotice(null);
    setActiveServer(server);
    setPaletteOpen(false);
  };

  const cycleServer = (direction) => {
    if (!allSelectableServers.length) return;
    const current = activeIndex === -1 ? 0 : activeIndex;
    const nextIdx = (current + direction + allSelectableServers.length) % allSelectableServers.length;
    autoFallbackCountRef.current = 0;
    setFallbackNotice(null);
    setActiveServer(allSelectableServers[nextIdx]);
  };

  const scrollStrip = (dir) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  const filteredServers = useMemo(() => {
    const q = serverSearch.trim().toLowerCase();
    return availableServers.filter((s) => {
      if (activeTab === 'all' && s.category === 'backup' && !q) return false;
      if (activeTab === 'recommended' && s.category !== 'recommended') return false;
      if (activeTab === 'anime' && s.category !== 'anime' && !s.animeMode) return false;
      if (activeTab === '4k' && s.quality !== '4K') return false;
      if (activeTab === 'multi' && s.category !== 'multi') return false;
      if (activeTab === 'backup' && s.category !== 'backup') return false;
      if (q && !s.name.toLowerCase().includes(q) && !(s.quality || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeTab, serverSearch, availableServers]);

  const mediaLabel = isAnime ? 'Anime' : type === 'movie' ? 'Movie' : 'Series';

  const getServerIcon = (server) => {
    if (server.tmdb_id) {
      switch (server.source_type) {
        case 'direct':
          return <Play size={13} className="text-red-400" />;
        case 'embed':
          return <Code size={13} className="text-purple-400" />;
        case 'external':
          return <Globe size={13} className="text-green-400" />;
        default:
          return <ServerIcon size={13} className="text-blue-400" />;
      }
    }
    if (server.id === 'nxsha') return <Zap size={13} className="text-blue-400" />;
    if (server.status === 'partial') return <AlertTriangle size={13} className="text-amber-400" />;
    if (server.category === 'multi') return <Sparkles size={13} className="text-indigo-400" />;
    return <Cloud size={13} className="text-gray-300" />;
  };

  const downloadUrl = useMemo(
    () =>
      buildMirrorBoxDownloadUrl({
        type: type === 'anime' ? 'tv' : type,
        mediaId,
        season,
        episode,
        imdbId,
        anilistId,
        malId,
        isAnime,
      }),
    [type, mediaId, season, episode, imdbId, anilistId, malId, isAnime]
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full flex flex-col gap-3.5">
      {/* Main 16:9 Cinema Frame */}
      <div
        className="w-full relative bg-black rounded-2xl overflow-hidden border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
        style={{ paddingBottom: '56.25%' }}
      >
        {/* Subtle Auto-Fallback Floating Toast */}
        <AnimatePresence>
          {fallbackNotice && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className={`absolute top-3 left-3 right-3 sm:right-auto z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-xl backdrop-blur-xl border text-xs font-semibold shadow-2xl ${
                fallbackNotice.type === 'error'
                  ? 'bg-red-950/90 border-red-500/40 text-red-200'
                  : 'bg-[#16181f]/95 border-white/20 text-white'
              }`}
            >
              <RefreshCw
                size={13}
                className={fallbackNotice.type === 'switch' ? 'animate-spin shrink-0' : 'shrink-0'}
              />
              <span className="truncate">{fallbackNotice.text}</span>
              <button
                type="button"
                onClick={() => setFallbackNotice(null)}
                className="ml-1 text-white/60 hover:text-white shrink-0"
              >
                <X size={13} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {sourceType === 'embed' ? (
          <div className="absolute inset-0 w-full h-full" dangerouslySetInnerHTML={{ __html: embedCode }} />
        ) : sourceType === 'direct' ? (
          <video
            ref={videoRef}
            src={videoUrl.includes('.m3u8') ? undefined : videoUrl}
            controls
            autoPlay
            onError={() => triggerFallback('Direct video playback error', activeServer)}
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : videoUrl ? (
          <iframe
            key={videoUrl}
            ref={iframeRef}
            src={videoUrl}
            allowFullScreen
            onError={() => triggerFallback('Iframe failed to load', activeServer)}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              border: 'none',
              borderRadius: '12px',
              background: '#000',
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen; screen-wake-lock; orientation-lock; screen-orientation"
            className="w-full h-full"
            referrerPolicy="origin"
            loading="eager"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 bg-[#0d1017]">
            <div className="flex flex-col items-center gap-3">
              <div className="w-11 h-11 border-[3px] border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
              <span className="text-xs font-semibold tracking-wide text-gray-300">
                Connecting to {activeServer?.name || 'Nxsha'}...
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Watch Progress Bar */}
      {watchProgress && watchProgress.progress > 0 && (
        <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-cyan-300 font-semibold">
            <Palette size={14} />
            <span>Watched {Math.round(watchProgress.progress)}%</span>
            {watchProgress.timestamp > 0 && (
              <span className="text-gray-400 font-mono">
                ({Math.floor(watchProgress.timestamp / 60)}:
                {String(watchProgress.timestamp % 60).padStart(2, '0')})
              </span>
            )}
          </div>
          <button
            onClick={() => {
              localStorage.removeItem(`watch-progress-${mediaId}-${season}-${episode}`);
              setWatchProgress(null);
            }}
            className="text-gray-400 hover:text-white transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      {/* CINEVERSE-MATCHED SERVER CONTROL BAR & STRIP */}
      {!sourceUrl && (
        <div className="w-full rounded-xl bg-[#16181f] border border-white/10 shadow-xl overflow-hidden">
          {/* Upper Action Strip */}
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-gray-200 text-[10px] font-bold uppercase tracking-wider shrink-0">
                <Radio size={11} className={checkingServer ? 'animate-spin' : 'text-blue-400'} />
                <span>{mediaLabel}</span>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-bold text-white truncate">
                  {activeServer.name || activeServer.title}
                </span>
                {activeServer.quality && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-gray-200 border border-white/10 shrink-0">
                    {activeServer.quality}
                  </span>
                )}
                {activeServer.badge && (
                  <span className="hidden sm:inline text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25 shrink-0">
                    {activeServer.badge}
                  </span>
                )}
              </div>

              {isAnime && (anilistId || malId) && (
                <div className="hidden md:flex items-center gap-1.5 shrink-0">
                  {anilistId && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-gray-300 border border-white/10">
                      AL:{anilistId}
                    </span>
                  )}
                  {malId && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-gray-300 border border-white/10">
                      MAL:{malId}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {/* Auto-Fallback Toggle */}
              <button
                type="button"
                onClick={() => setAutoFallback((v) => !v)}
                title="Automatically switch to the next working server if playback fails"
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${
                  autoFallback
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'
                }`}
              >
                <ShieldCheck size={13} />
                <span>Auto-Switch</span>
              </button>

              {/* Mirror-Box Download Button */}
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Download via Mirror-Box"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-blue-600 border border-white/10 hover:border-blue-500 text-xs font-semibold text-white transition-all"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">Download</span>
                </a>
              )}

              {/* Quick Skip to Next Working Server */}
              <button
                type="button"
                onClick={() => cycleServer(1)}
                title="Switch to next server"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-all"
              >
                <SkipForward size={13} />
                <span className="hidden sm:inline">Next</span>
              </button>

              {/* Open Full Source Palette */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-gray-200 text-black text-xs font-bold transition-all"
              >
                <LayoutGrid size={13} />
                <span>All ({allSelectableServers.length})</span>
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Server Strip (shows ALL servers, incl. MegaPlay!) */}
          <div className="relative flex items-center px-2.5 py-3 gap-1.5 bg-[#0f1014]/60">
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              className="hidden sm:flex w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 items-center justify-center text-gray-300 hover:text-white shrink-0 transition-colors"
              aria-label="Scroll servers left"
            >
              <ChevronLeft size={15} />
            </button>

            <div
              ref={stripRef}
              className="flex items-center gap-2 overflow-x-auto hide-scrollbar scroll-smooth flex-1 px-1"
            >
              {allSelectableServers.map((server) => {
                const isActive = activeServer?.id === server.id;
                const isFailed = Boolean(failedServerIds[server.id]);
                return (
                  <button
                    key={server.id}
                    type="button"
                    onClick={() => handleManualSelect(server)}
                    className={`group flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap text-xs font-semibold transition-all shrink-0 border ${
                      isActive
                        ? 'bg-white text-black border-white shadow-sm'
                        : isFailed
                        ? 'bg-red-500/10 border-red-500/25 text-red-300/80 hover:bg-red-500/15'
                        : 'bg-white/10 border-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isActive
                          ? 'bg-blue-600'
                          : isFailed
                          ? 'bg-red-400'
                          : 'bg-emerald-400/80'
                      }`}
                    />
                    <span>{server.name || server.title}</span>
                    {server.quality === '4K' && (
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          isActive
                            ? 'bg-black/10 text-black'
                            : 'bg-white/10 text-gray-300'
                        }`}
                      >
                        4K
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollStrip(1)}
              className="hidden sm:flex w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 items-center justify-center text-gray-300 hover:text-white shrink-0 transition-colors"
              aria-label="Scroll servers right"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Command-Palette Style Full Server Modal */}
      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPaletteOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-[#16181f] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-white/10 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <ServerIcon size={18} className="text-blue-400" />
                    Choose Streaming Source
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Primary: <span className="text-white font-semibold">Nxsha</span> · Auto-fallback enabled on stream errors
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(false)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Search & Tabs */}
              <div className="p-4 border-b border-white/10 space-y-3 bg-[#0f1014]">
                <div className="flex items-center bg-[#16181f] border border-white/10 focus-within:border-white/30 rounded-xl px-3.5 py-2.5 transition-colors">
                  <Search size={15} className="text-gray-400 shrink-0" />
                  <input
                    type="text"
                    value={serverSearch}
                    onChange={(e) => setServerSearch(e.target.value)}
                    placeholder="Search server name or quality (e.g. Nxsha, MegaPlay, AniFlow, 4K)..."
                    className="bg-transparent border-none outline-none text-sm text-white placeholder-gray-500 px-2.5 w-full"
                    autoFocus
                  />
                  {serverSearch && (
                    <button
                      type="button"
                      onClick={() => setServerSearch('')}
                      className="text-gray-500 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar">
                  {SERVER_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-1.5 rounded-full whitespace-nowrap text-xs font-medium transition-all border ${
                        activeTab === tab.id
                          ? 'bg-white text-black border-white'
                          : 'bg-white/10 text-gray-300 border-white/10 hover:bg-white/20 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Server Matrix */}
              <div className="p-4 overflow-y-auto flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 bg-[#0f1014]/50">
                {customSources.map((server) => {
                  const isActive = activeServer?.id === server.id;
                  return (
                    <button
                      key={server.id}
                      type="button"
                      onClick={() => handleManualSelect(server)}
                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-all ${
                        isActive
                          ? 'bg-white text-black border-white'
                          : 'bg-[#16181f] border-white/10 text-gray-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {getServerIcon(server)}
                        <span className="text-xs font-bold truncate">{server.title}</span>
                      </div>
                      {isActive && <Check size={14} className="text-black shrink-0" />}
                    </button>
                  );
                })}

                {filteredServers.map((server) => {
                  const isActive = activeServer?.id === server.id;
                  const failedReason = failedServerIds[server.id];
                  return (
                    <button
                      key={server.id}
                      type="button"
                      onClick={() => handleManualSelect(server)}
                      className={`flex flex-col gap-1.5 p-3.5 rounded-xl border text-left transition-all ${
                        isActive
                          ? 'bg-white text-black border-white shadow-sm'
                          : failedReason
                          ? 'bg-red-500/10 border-red-500/25 text-red-200 hover:bg-red-500/15'
                          : 'bg-[#16181f] border-white/10 text-gray-200 hover:bg-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-2 min-w-0">
                          {getServerIcon(server)}
                          <span className="text-xs font-bold truncate">{server.name}</span>
                        </div>
                        {isActive && <Check size={14} className="text-black shrink-0" />}
                      </div>

                      <div className="flex items-center justify-between gap-2 w-full text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-bold px-1.5 py-0.5 rounded ${
                              isActive
                                ? 'bg-black/10 text-black'
                                : server.quality === '4K'
                                ? 'bg-white/10 text-amber-300'
                                : 'bg-white/10 text-gray-300'
                            }`}
                          >
                            {server.quality}
                          </span>
                          {server.badge && (
                            <span className={isActive ? 'text-black/70 font-semibold' : 'text-gray-400 font-medium'}>
                              {server.badge}
                            </span>
                          )}
                        </div>
                        <span className={`font-mono ${isActive ? 'text-black/60' : 'text-gray-500'}`}>
                          {failedReason ? 'Failed' : server.ping || 'Live'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
