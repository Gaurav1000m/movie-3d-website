import { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { SearchIcon, X, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { searchContent } from '@/services/tmdb';
import { searchAniList } from '@/services/anime';
import MovieCard from '@/components/MovieCard';
import { AdsterraResponsiveBanner, AdsterraNativeBanner, AdsterraCardTile, AdsterraSkyscraperRow } from '@/components/AdsterraUnits';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
  { id: 'anime', label: 'Anime' },
  { id: 'livetv', label: 'Live TV' },
];

export default function Search() {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [movies, setMovies] = useState([]);
  const [tvShows, setTvShows] = useState([]);
  const [anime, setAnime] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fn = setTimeout(async () => {
      const trimmed = query.trim();
      if (trimmed.length >= 2) {
        setLoading(true);
        try {
          const [tmdbRes, animeRes, chRes] = await Promise.allSettled([
            searchContent(trimmed),
            searchAniList(trimmed, 1, 12),
            fetch(`/api/channels?search=${encodeURIComponent(trimmed)}&limit=15`).then((r) =>
              r.json()
            ),
          ]);

          const tmdbItems = tmdbRes.status === 'fulfilled' ? tmdbRes.value || [] : [];
          setMovies(tmdbItems.filter((x) => x.media_type === 'movie'));
          setTvShows(tmdbItems.filter((x) => x.media_type === 'tv'));

          const alItems = animeRes.status === 'fulfilled' ? animeRes.value || [] : [];
          setAnime(
            alItems.map((a) => ({
              id: `al-${a.id}`,
              title: a.title?.english || a.title?.romaji || 'Anime',
              name: a.title?.english || a.title?.romaji || 'Anime',
              poster_path: a.coverImage?.extraLarge || a.coverImage?.large || '',
              first_air_date: a.seasonYear ? `${a.seasonYear}-01-01` : '',
              vote_average: a.averageScore ? a.averageScore / 10 : 0,
              media_type: 'anime',
            }))
          );

          const chData = chRes.status === 'fulfilled' ? chRes.value : {};
          setChannels(chData?.results || []);
        } catch (err) {
          console.error('Search error:', err);
        } finally {
          setLoading(false);
        }
      } else {
        setMovies([]);
        setTvShows([]);
        setAnime([]);
        setChannels([]);
      }
    }, 400);

    return () => clearTimeout(fn);
  }, [query]);

  const counts = {
    all: movies.length + tvShows.length + anime.length + channels.length,
    movie: movies.length,
    tv: tvShows.length,
    anime: anime.length,
    livetv: channels.length,
  };

  const hasAnyResult = counts.all > 0;

  return (
    <>
      <Head>
        <title>Search - Cineverse</title>
      </Head>

      <div className="container mx-auto px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 py-8 md:py-12 pb-28 md:pb-12 min-h-screen">
        {/* Search Input */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative max-w-3xl mx-auto mb-8"
        >
          <SearchIcon className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-500 w-6 h-6" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, TV shows, anime, or live TV channels..."
            className="w-full bg-[#16181f] border border-[#2b3040] rounded-xl py-4 pl-16 pr-16 text-lg font-medium text-white outline-none focus:border-gray-400 transition-all font-sans"
          />
          {query.length > 0 && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              title="Clear Search"
            >
              <X className="w-6 h-6" />
            </button>
          )}
        </motion.div>

        {/* Category Filter Tabs (matches Movies/Anime pill UI) */}
        {query.trim().length >= 2 && (
          <div className="flex items-center justify-center overflow-x-auto gap-3 pb-2 mb-10 hide-scrollbar">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2 rounded-full whitespace-nowrap text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {tab.label}
                {hasAnyResult && (
                  <span className={`ml-2 text-xs ${activeTab === tab.id ? 'text-black/60' : 'text-gray-400'}`}>
                    {counts[tab.id]}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <AnimatePresence>
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex justify-center my-16"
            >
              <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
            </motion.div>
          ) : query.trim().length >= 2 && !hasAnyResult ? (
            <div className="text-center text-gray-400 text-lg font-medium mt-16">
              No matching results found for &quot;<span className="text-white font-bold">{query}</span>&quot;
            </div>
          ) : (
            <div className="space-y-12">
              {/* Movies */}
              {(activeTab === 'all' || activeTab === 'movie') && movies.length > 0 && (
                <section>
                  <h2 className="text-xl font-bold text-white mb-6">
                    Movies <span className="text-sm font-normal text-gray-400">({movies.length})</span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 gap-y-10">
                    {movies.flatMap((item, idx) => {
                      const card = (
                        <div key={`m-${item.id}`} className="flex justify-center w-full">
                          <MovieCard movie={{ ...item, media_type: 'movie' }} isGrid={true} index={idx} />
                        </div>
                      );
                      if ((idx + 1) % 4 === 0 && idx !== movies.length - 1) {
                        return [card, <AdsterraCardTile key={`search-m-ad-${idx}`} variant="poster" isGrid={true} />];
                      }
                      return [card];
                    })}
                  </div>
                </section>
              )}

              {/* TV Shows & Series */}
              {(activeTab === 'all' || activeTab === 'tv') && tvShows.length > 0 && (
                <section>
                  <h2 className="text-xl font-bold text-white mb-6">
                    TV Shows &amp; Series <span className="text-sm font-normal text-gray-400">({tvShows.length})</span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 gap-y-10">
                    {tvShows.flatMap((item, idx) => {
                      const card = (
                        <div key={`tv-${item.id}`} className="flex justify-center w-full">
                          <MovieCard movie={{ ...item, media_type: 'tv' }} isGrid={true} index={idx} />
                        </div>
                      );
                      if ((idx + 1) % 4 === 0 && idx !== tvShows.length - 1) {
                        return [card, <AdsterraCardTile key={`search-tv-ad-${idx}`} variant="poster" isGrid={true} />];
                      }
                      return [card];
                    })}
                  </div>
                </section>
              )}

              {/* Anime (AniList) */}
              {(activeTab === 'all' || activeTab === 'anime') && anime.length > 0 && (
                <section>
                  <h2 className="text-xl font-bold text-white mb-6">
                    Anime <span className="text-sm font-normal text-gray-400">({anime.length})</span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 gap-y-10">
                    {anime.flatMap((item, idx) => {
                      const card = (
                        <div key={`al-${item.id}`} className="flex justify-center w-full">
                          <MovieCard movie={{ ...item, media_type: 'anime' }} isGrid={true} index={idx} />
                        </div>
                      );
                      if ((idx + 1) % 4 === 0 && idx !== anime.length - 1) {
                        return [card, <AdsterraCardTile key={`search-al-ad-${idx}`} variant="poster" isGrid={true} />];
                      }
                      return [card];
                    })}
                  </div>
                </section>
              )}

              {/* Live TV Channels */}
              {(activeTab === 'all' || activeTab === 'livetv') && channels.length > 0 && (
                <section>
                  <h2 className="text-xl font-bold text-white mb-6">
                    Live TV Channels <span className="text-sm font-normal text-gray-400">({channels.length})</span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                    {channels.flatMap((ch, idx) => {
                      const card = (
                        <Link
                          key={`ch-${ch.id}-${idx}`}
                          href={`/livetv?channel=${encodeURIComponent(ch.name)}`}
                          className="group rounded-xl overflow-hidden bg-[#16181f] border border-white/5 hover:border-white/25 transition-all"
                        >
                          <div className="relative w-full aspect-video bg-gradient-to-br from-[#e8ecf3] via-[#dde3ee] to-[#cbd3e1] flex items-center justify-center p-4">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={ch.logo}
                              alt={ch.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={({ target }) => {
                                target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.name || 'TV')}&background=16181f&color=ffffff&size=200&bold=true`;
                              }}
                              className="max-w-full max-h-full w-auto h-auto object-contain drop-shadow-sm group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center">
                                <Play size={14} fill="currentColor" className="ml-0.5" />
                              </div>
                            </div>
                          </div>
                          <div className="p-3">
                            <h3 className="text-sm font-semibold text-white truncate">{ch.name}</h3>
                            <p className="text-xs text-gray-400 truncate mt-0.5">
                              {ch.category || 'Live TV'} · {(ch.country || 'INT').toUpperCase()}
                            </p>
                          </div>
                        </Link>
                      );
                      if ((idx + 1) % 4 === 0 && idx !== channels.length - 1) {
                        return [card, <AdsterraCardTile key={`search-ch-ad-${idx}`} variant="wide" isGrid={true} />];
                      }
                      return [card];
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </AnimatePresence>

        <AdsterraNativeBanner className="mt-10 !px-0" />
        <AdsterraResponsiveBanner className="mt-4" />
        <AdsterraSkyscraperRow className="mt-4" />
      </div>
    </>
  );
}
