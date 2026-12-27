import { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { auth, db } from '@/utils/firebaseClient';
import { setDoc, doc } from 'firebase/firestore';
import Head from 'next/head';
import { motion } from 'framer-motion';
import {
  Play,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Star,
  Calendar,
  Clock,
  Film,
  Tv,
  Sparkles,
  Server as ServerIcon,
} from 'lucide-react';
import { getMovieDetails, getTvSeasons, getMediaLogo } from '@/services/tmdb';
import { resolveAnimeIds, getAniListById } from '@/services/anime';
import Player from '@/components/Player';
import Row from '@/components/Row';
import { AdsterraResponsiveBanner, AdsterraRectangle, AdsterraNativeBanner, AdsterraSmartLink, AdsterraSkyscraperRow } from '@/components/AdsterraUnits';

export default function Watch() {
  const router = useRouter();
  const [id, setId] = useState(router.query.id);
  const type = router.query.type || 'movie';
  const isTv = type === 'tv' || type === 'anime';

  const [details, setDetails] = useState(null);
  const [logoPath, setLogoPath] = useState(null);
  const [animeIds, setAnimeIds] = useState({ anilistId: null, malId: null });
  const [seasons, setSeasons] = useState([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [episodes, setEpisodes] = useState([]);
  const [currentEpisode, setCurrentEpisode] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);

  const isAnime = Boolean(
    type === 'anime' ||
      (details &&
        isTv &&
        details.original_language === 'ja' &&
        Array.isArray(details.genres) &&
        details.genres.some((g) => g.id === 16))
  );

  useEffect(() => {
    if (router.query.id && router.query.id !== id) {
      const timer = setTimeout(() => {
        setId(router.query.id);
        setIsPlaying(false);
        setCurrentEpisode(1);
        setLogoPath(null);
        setAnimeIds({ anilistId: null, malId: null });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [router.query.id, id]);

  // Sync watch history
  useEffect(() => {
    const syncData = async () => {
      if (!details) return;
      const user = auth.currentUser;
      if (user) {
        try {
          const historyId = `${user.uid}_${details.id}`;
          const historyRef = doc(db, 'history', historyId);
          await setDoc(
            historyRef,
            {
              user_id: user.uid,
              media_id: details.id.toString(),
              title: details.title || details.name,
              poster_path: details.poster_path,
              media_type: type,
              season: selectedSeason || 1,
              episode: currentEpisode || 1,
              updated_at: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (e) {
          console.error('History mapping error:', e);
        }
      } else {
        let savedHist = JSON.parse(localStorage.getItem('premium_ott_history') || '[]');
        savedHist = savedHist.filter((item) => item.id != details.id);
        savedHist.unshift({ ...details, watchedAt: new Date().toISOString() });
        localStorage.setItem('premium_ott_history', JSON.stringify(savedHist.slice(0, 30)));
      }
    };
    syncData();
  }, [details, type, selectedSeason, currentEpisode]);

  // Fetch details (AniList direct for al-* IDs, TMDB otherwise)
  useEffect(() => {
    if (!id || !type) return;
    let active = true;
    const isAniListRoute = String(id).startsWith('al-');

    const fetchDetailedData = async () => {
      try {
        if (isAniListRoute) {
          const rawAlId = String(id).replace(/^al-/, '');
          const al = await getAniListById(rawAlId);
          if (!active || !al) return;

          const epCount = al.episodes || al.nextAiringEpisode?.episode || 12;
          const cleanDesc = (al.description || '').replace(/<[^>]+>/g, '');
          const mappedDetails = {
            id: `al-${al.id}`,
            title: al.title?.english || al.title?.romaji || 'Anime',
            name: al.title?.english || al.title?.romaji || 'Anime',
            original_name: al.title?.native || al.title?.romaji || '',
            overview: cleanDesc,
            backdrop_path: al.bannerImage || al.coverImage?.extraLarge || al.coverImage?.large || '',
            poster_path: al.coverImage?.extraLarge || al.coverImage?.large || '',
            first_air_date: al.seasonYear ? `${al.seasonYear}-01-01` : '',
            episode_run_time: al.duration ? [al.duration] : [24],
            vote_average: al.averageScore ? al.averageScore / 10 : 0,
            status: al.status || '',
            number_of_episodes: al.episodes || epCount,
            genres: (al.genres || []).map((name, idx) => ({ id: idx + 1, name })),
            adult: Boolean(al.isAdult),
            original_language: 'ja',
            isAniList: true,
            seasons: [{ season_number: 1, name: 'Episodes' }],
            credits: {
              cast: (al.characters?.nodes || []).map((c) => ({
                id: c.id,
                name: c.name?.full || '',
                character: 'Character',
                profile_path: c.image?.medium || '',
              })),
            },
          };

          setDetails(mappedDetails);
          setLogoPath(null);
          setSeasons([{ season_number: 1, name: 'Episodes' }]);
          setSelectedSeason(1);
          setAnimeIds({ anilistId: al.id, malId: al.idMal || null });
          setEpisodes(
            Array.from({ length: Math.min(epCount, 2000) }, (_, i) => ({
              id: `${al.id}-ep-${i + 1}`,
              episode_number: i + 1,
              name: `Episode ${i + 1}`,
              overview: '',
              runtime: al.duration || 24,
              still_path:
                al.bannerImage || al.coverImage?.extraLarge || al.coverImage?.large || null,
            }))
          );
          return;
        }

        const tmdbType = type === 'anime' ? 'tv' : type;
        const [data, fetchedLogo] = await Promise.all([
          getMovieDetails(id, tmdbType),
          getMediaLogo(tmdbType, id),
        ]);

        if (!active || !data) return;

        setDetails(data);
        setLogoPath(fetchedLogo || null);

        if (isTv && data?.seasons) {
          const validSeasons = data.seasons.filter((s) => s.season_number > 0);
          setSeasons(validSeasons);
          if (validSeasons.length > 0) {
            setSelectedSeason(validSeasons[0].season_number);
          }
        }

        const detectedAnime =
          type === 'anime' ||
          (isTv &&
            data.original_language === 'ja' &&
            Array.isArray(data.genres) &&
            data.genres.some((g) => g.id === 16));

        if (detectedAnime) {
          const searchTitle = data.name || data.title || data.original_name || '';
          const yearStr = (data.first_air_date || data.release_date || '').substring(0, 4);
          const resolved = await resolveAnimeIds(searchTitle, yearStr);
          if (active) {
            setAnimeIds({ anilistId: resolved.anilistId, malId: resolved.malId });
          }
        }
      } catch (err) {
        console.error('Failed to fetch detailed data', err);
      }
    };
    fetchDetailedData();
    return () => {
      active = false;
    };
  }, [id, type, isTv]);

  useEffect(() => {
    if (!id || !isTv || !selectedSeason || String(id).startsWith('al-')) return;
    const fetchEps = async () => {
      try {
        const data = await getTvSeasons(id, selectedSeason);
        setEpisodes(data?.episodes || []);
      } catch (e) {
        console.error('Failed to fetch episodes:', e);
        setEpisodes([]);
      }
    };
    fetchEps();
  }, [id, selectedSeason, isTv]);

  if (!details) {
    return (
      <div className="min-h-screen pt-20 flex flex-col items-center justify-center p-6 bg-[#0f1014]">
        <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin mb-4" />
        <h2 className="text-lg font-medium text-gray-400">Loading...</h2>
      </div>
    );
  }

  const title = details?.title || details?.name || details?.original_name || 'Watch';
  const year =
    details?.release_date?.substring(0, 4) || details?.first_air_date?.substring(0, 4) || '';
  const rating =
    details.omdb?.imdbRating && details.omdb.imdbRating !== 'N/A'
      ? details.omdb.imdbRating
      : details.vote_average
      ? details.vote_average.toFixed(1)
      : null;
  const runtime = details?.runtime
    ? `${Math.floor(details.runtime / 60)}h ${details.runtime % 60}m`
    : details?.episode_run_time?.[0]
    ? `${details.episode_run_time[0]}m / Ep`
    : '';

  const backdropUrl = details?.backdrop_path
    ? details.backdrop_path.startsWith('http')
      ? details.backdrop_path
      : `https://image.tmdb.org/t/p/original${details.backdrop_path}`
    : '/placeholder-backdrop.jpg';
  const posterUrl = details?.poster_path
    ? details.poster_path.startsWith('http')
      ? details.poster_path
      : `https://image.tmdb.org/t/p/w500${details.poster_path}`
    : '/placeholder-poster.jpg';

  const mediaTypeLabel = isAnime ? 'Anime' : isTv ? 'Series' : 'Movie';
  const activeEpisodeObj = episodes.find((e) => e.episode_number === currentEpisode);
  const seoDesc = (
    details?.overview ||
    `Watch ${title} ${year ? `(${year})` : ''} online free in HD on Cineverse.`
  ).slice(0, 160);
  const seoTitle = isAnime
    ? `Watch ${title} in Hindi / Sub & Dub Free Online - Cineverse`
    : `Watch ${title} ${year ? `(${year})` : ''} Full ${mediaTypeLabel} Online Free - Cineverse`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': isTv ? 'TVSeries' : 'Movie',
    name: title,
    description: seoDesc,
    image: posterUrl.startsWith('http') ? posterUrl : undefined,
    datePublished: details?.release_date || details?.first_air_date || undefined,
    aggregateRating: rating
      ? {
          '@type': 'AggregateRating',
          ratingValue: rating,
          bestRating: '10',
        }
      : undefined,
  };

  const handlePrevEpisode = () => {
    if (currentEpisode > 1) {
      setCurrentEpisode((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNextEpisode = () => {
    if (episodes.length > 0 && currentEpisode < episodes.length) {
      setCurrentEpisode((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <Head>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDesc} />
        <meta
          name="keywords"
          content={`${title}, watch ${title} online free, ${title} ${year}, ${mediaTypeLabel.toLowerCase()}, ${
            isAnime ? `${title} in hindi, anime in hindi, ` : ''
          }free streaming, Cineverse`}
        />
        <meta property="og:title" content={seoTitle} />
        <meta property="og:description" content={seoDesc} />
        <meta property="og:type" content={isTv ? 'video.tv_show' : 'video.movie'} />
        {posterUrl.startsWith('http') && <meta property="og:image" content={posterUrl} />}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={seoTitle} />
        <meta name="twitter:description" content={seoDesc} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </Head>

      <div className="w-full relative min-h-screen bg-[#0f1014] pb-24 md:pb-12">
        {!isPlaying ? (
          <>
            {/* ================= MOBILE VIEW: Centered Poster Card + Full-Bleed Background ================= */}
            <div className="md:hidden relative w-full overflow-hidden bg-[#0f1014]">
              <div className="absolute inset-0">
                <Image
                  src={backdropUrl || posterUrl}
                  fill
                  className="object-cover object-center opacity-50 scale-105"
                  alt={title}
                  priority
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-[#0f1014]/45 to-[#0f1014]" />
              </div>

              <div className="relative z-20 flex items-center justify-between px-4 pt-5">
                <button
                  type="button"
                  onClick={() => router.back()}
                  aria-label="Go back"
                  className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-all active:scale-95"
                >
                  <ArrowLeft size={19} />
                </button>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="relative z-10 flex flex-col items-center text-center px-5 pt-4 pb-8 max-w-md mx-auto"
              >
                <div className="w-[215px] sm:w-[245px] aspect-[2/3] rounded-[24px] overflow-hidden bg-[#16181f] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.85)] relative mb-6">
                  <Image
                    src={posterUrl}
                    fill
                    className="object-cover"
                    alt={title}
                    priority
                    unoptimized
                  />
                </div>

                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug mb-3">
                  {title}
                </h1>

                <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs text-gray-200 font-medium mb-3">
                  {rating && (
                    <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-300 border border-amber-400/35 px-2.5 py-0.5 rounded-md font-bold text-xs">
                      <Star size={12} fill="currentColor" />
                      {rating}
                    </span>
                  )}
                  {year && <span className="text-gray-300">• {year}</span>}
                  {runtime && <span className="text-gray-300">• {runtime}</span>}
                </div>

                {details?.genres?.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                    {details.genres.slice(0, 3).map((g) => (
                      <span
                        key={g.id}
                        className="text-xs font-medium text-gray-200 bg-white/10 backdrop-blur-md border border-white/15 px-3 py-1 rounded-md"
                      >
                        {g.name}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setIsPlaying(true)}
                  className="w-full max-w-xs inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-200 text-black px-8 py-3 rounded-lg font-bold transition-all active:scale-[0.98] shadow-lg text-sm mb-5"
                >
                  <Play fill="currentColor" className="w-4 h-4" />
                  Watch {isTv ? `S${selectedSeason} E${currentEpisode}` : 'Now'}
                </button>

                {details?.overview && (
                  <p className="text-gray-300 text-xs leading-relaxed line-clamp-4">
                    {details.overview}
                  </p>
                )}
              </motion.div>
            </div>

            {/* ================= DESKTOP / WEBSITE VIEW: Wide Cinematic Banner Hero ================= */}
            <div className="hidden md:flex relative w-full h-[68vh] lg:h-[78vh] bg-[#0f1014] items-end overflow-hidden">
              <Image
                src={backdropUrl}
                fill
                className="object-cover object-top opacity-65"
                alt={title}
                priority
                unoptimized
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f1014] via-[#0f1014]/65 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0f1014] via-[#0f1014]/55 to-transparent" />

              <div className="container mx-auto pl-[110px] lg:pl-[130px] pr-12 relative z-10 pb-14">
                <motion.div
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                  className="max-w-4xl flex items-end gap-8"
                >
                  <div className="w-48 lg:w-60 shrink-0 rounded-xl overflow-hidden bg-[#16181f] border border-white/15 shadow-2xl relative aspect-[2/3]">
                    <Image
                      src={posterUrl}
                      fill
                      className="object-cover"
                      alt={title}
                      priority
                      unoptimized
                    />
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-gray-200">
                      {rating && (
                        <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-300 border border-amber-400/35 px-2.5 py-0.5 rounded-md font-bold text-xs">
                          <Star size={12} fill="currentColor" />
                          {rating}
                        </span>
                      )}
                      {year && <span>{year}</span>}
                      {runtime && <span>• {runtime}</span>}
                      <span className="bg-white/10 border border-white/15 px-2 py-0.5 rounded text-xs">
                        {details.adult ? '18+' : 'U/A'}
                      </span>
                      <span className="uppercase text-gray-400 text-xs">{mediaTypeLabel}</span>
                    </div>

                    <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                      {title}
                    </h1>

                    {details?.genres?.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-xs text-gray-200">
                        {details.genres.map((g) => (
                          <span
                            key={g.id}
                            className="bg-white/10 border border-white/10 px-3 py-1 rounded-md"
                          >
                            {g.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {details?.overview && (
                      <p className="text-gray-300 text-sm lg:text-base leading-relaxed line-clamp-3 max-w-2xl">
                        {details.overview}
                      </p>
                    )}

                    <div className="flex items-center gap-4 pt-2">
                      <button
                        onClick={() => setIsPlaying(true)}
                        className="inline-flex items-center gap-2 bg-white hover:bg-gray-200 text-black px-8 py-3 rounded-lg font-bold transition-all active:scale-[0.98] shadow-lg"
                      >
                        <Play fill="currentColor" className="w-5 h-5" />
                        Watch {isTv ? `S${selectedSeason} E${currentEpisode}` : 'Now'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </>
        ) : (
          /* ================= INSTANT PLAYER VIEW (NO 30s AD TIMER!) ================= */
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="container mx-auto px-3 sm:px-4 md:pl-[110px] lg:pl-[130px] lg:pr-12 pt-5 md:pt-16 pb-6 md:pb-8"
          >
            {/* Top Action Row: Back button on Left, Servers button opposite on Right */}
            <div className="mb-4 md:mb-5 flex items-center justify-between gap-3">
              <button
                onClick={() => setIsPlaying(false)}
                aria-label="Back to Details"
                className="group inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 active:scale-95 backdrop-blur-xl border border-white/15 px-3.5 py-2 md:px-5 md:py-2.5 rounded-lg text-sm text-white transition-all font-semibold shadow-lg"
              >
                <ArrowLeft size={17} className="group-hover:-translate-x-0.5 transition-transform" />
                <span className="md:hidden">Back</span>
                <span className="hidden md:inline">Back to Details</span>
              </button>

              <button
                type="button"
                onClick={() => setServerModalOpen(true)}
                className="inline-flex items-center gap-2 bg-white hover:bg-gray-200 active:scale-95 text-black px-4 py-2 md:px-5 md:py-2.5 rounded-lg text-sm font-bold transition-all shadow-lg"
              >
                <ServerIcon size={16} />
                <span>Servers</span>
              </button>
            </div>

            <Player
              mediaId={id}
              type={type === 'anime' ? 'tv' : type}
              season={selectedSeason}
              episode={currentEpisode}
              sourceUrl={details.video_url}
              imdbId={details?.external_ids?.imdb_id || details?.omdb?.imdbID || ''}
              anilistId={animeIds.anilistId}
              malId={animeIds.malId}
              isAnime={isAnime}
              serverModalOpen={serverModalOpen}
              onServerModalOpenChange={setServerModalOpen}
            />

            {/* Clean, non-cramped Previous / Next Episode Controls for Series & Anime */}
            {isTv && episodes.length > 0 && (
              <div className="mt-4 bg-[#16181f] border border-white/10 rounded-xl p-3.5 sm:p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    S{String(selectedSeason).padStart(2, '0')} E{String(currentEpisode).padStart(2, '0')}
                    {activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ''}
                  </p>
                  <span className="text-[11px] font-mono text-gray-400 shrink-0">
                    Ep {currentEpisode} / {episodes.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handlePrevEpisode}
                    disabled={currentEpisode <= 1}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-all"
                  >
                    <ChevronLeft size={16} />
                    <span>Previous Episode</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextEpisode}
                    disabled={currentEpisode >= episodes.length}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-gray-200 disabled:opacity-35 disabled:cursor-not-allowed text-black text-xs sm:text-sm font-bold transition-all"
                  >
                    <span>Next Episode</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ================= CAST & EPISODES ================= */}
        <div className="container mx-auto px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 py-10 space-y-12">
          {/* Clean non-intrusive ad placement below hero/player */}
          <div className="flex flex-col items-center gap-3">
            <AdsterraResponsiveBanner />
            <AdsterraSmartLink />
          </div>

          {/* Quick Specs Card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-[#16181f] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Type</p>
              <p className="text-sm sm:text-base font-bold text-white mt-1">{mediaTypeLabel}</p>
            </div>
            <div className="bg-[#16181f] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Release</p>
              <p className="text-sm sm:text-base font-bold text-white mt-1">{year || 'N/A'}</p>
            </div>
            <div className="bg-[#16181f] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Rating</p>
              <p className="text-sm sm:text-base font-bold text-amber-300 mt-1">
                {rating ? `★ ${rating} / 10` : 'N/A'}
              </p>
            </div>
            <div className="bg-[#16181f] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">
                {isTv ? 'Episodes' : 'Duration'}
              </p>
              <p className="text-sm sm:text-base font-bold text-white mt-1">
                {isTv ? details.number_of_episodes || episodes.length || 'N/A' : runtime || 'N/A'}
              </p>
            </div>
          </div>

          {/* Cast Details */}
          {details?.credits?.cast?.length > 0 && (
            <div>
              <h3 className="text-xl font-bold mb-5 text-white">Cast &amp; Characters</h3>
              <div className="flex gap-4 overflow-x-auto pb-3 hide-scrollbar">
                {details.credits.cast.slice(0, 12).map((actor) => (
                  <div key={actor.id} className="w-24 md:w-28 shrink-0 group text-center">
                    <div className="w-full aspect-square rounded-full overflow-hidden bg-[#16181f] border border-white/10 mb-2.5 flex items-center justify-center relative">
                      {actor.profile_path ? (
                        <Image
                          src={
                            actor.profile_path.startsWith('http')
                              ? actor.profile_path
                              : `https://image.tmdb.org/t/p/w185${actor.profile_path}`
                          }
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                          alt={actor.name}
                          unoptimized={actor.profile_path.startsWith('http')}
                        />
                      ) : (
                        <span className="text-gray-500 font-medium text-xs">No Photo</span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-white line-clamp-1">
                      {actor.name}
                    </p>
                    <p className="text-[11px] text-gray-400 line-clamp-1">{actor.character}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TV Shows / Anime Episodes Grid */}
          {isTv && seasons.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <h3 className="text-xl font-bold text-white">Episodes</h3>
                {seasons.length > 1 && (
                  <select
                    value={selectedSeason}
                    onChange={(e) => {
                      setSelectedSeason(parseInt(e.target.value, 10));
                      setCurrentEpisode(1);
                    }}
                    className="bg-[#16181f] border border-white/15 text-white rounded-full px-4 py-2 outline-none focus:border-white/40 cursor-pointer text-sm font-medium"
                  >
                    {seasons.map((s) => (
                      <option key={s.season_number} value={s.season_number}>
                        Season {s.season_number}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {episodes.map((ep) => {
                  const active = currentEpisode === ep.episode_number;
                  return (
                    <div
                      key={ep.id}
                      onClick={() => {
                        setCurrentEpisode(ep.episode_number);
                        setIsPlaying(true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`flex gap-3.5 p-3 rounded-xl cursor-pointer transition-all border ${
                        active
                          ? 'bg-white/10 border-white/40'
                          : 'bg-[#16181f] border-white/5 hover:bg-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="w-28 sm:w-36 shrink-0 aspect-video rounded-lg overflow-hidden relative group bg-[#0f1014]">
                        <Image
                          src={
                            ep.still_path
                              ? ep.still_path.startsWith('http')
                                ? ep.still_path
                                : `https://image.tmdb.org/t/p/w300${ep.still_path}`
                              : backdropUrl
                          }
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                          alt={ep.name || `Episode ${ep.episode_number}`}
                          unoptimized={Boolean(
                            ep.still_path?.startsWith('http') || backdropUrl.startsWith('http')
                          )}
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="bg-white text-black p-2 rounded-full">
                            <Play size={14} fill="currentColor" className="ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col justify-center overflow-hidden min-w-0">
                        <h4 className="text-sm font-bold text-white mb-1 truncate">
                          <span className="text-gray-400">E{ep.episode_number}</span> · {ep.name}
                        </h4>
                        <p className="text-xs text-gray-400 line-clamp-2">
                          {ep.overview || 'Tap to play this episode.'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Compact 300x250 + Native Banner before recommendations */}
        <div className="flex flex-col items-center gap-4 pb-8">
          <AdsterraRectangle />
          <AdsterraNativeBanner className="!px-4 sm:!px-6" />
        </div>

        {/* Recommendations */}
        {details?.recommendations?.results?.length > 0 && (
          <div className="pb-12">
            <Row
              title="Because you watched this"
              fetchMethod={() => Promise.resolve(details.recommendations.results)}
              id="recs"
            />
          </div>
        )}

        <AdsterraSkyscraperRow className="px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 pb-8" />
      </div>
    </>
  );
}
