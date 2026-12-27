import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { motion } from 'framer-motion';
import { getAniListCatalog } from '@/services/anime';
import MovieCard from '@/components/MovieCard';
import { useRouter } from 'next/router';
import { AdsterraResponsiveBanner, AdsterraNativeBanner, AdsterraCardTile, AdsterraSkyscraperRow } from '@/components/AdsterraUnits';

// Genre chips matching the exact Movies page layout & spacing
const GENRES = [
  { id: 'all', name: 'All Anime' },
  { id: 'Action', name: 'Action' },
  { id: 'Adventure', name: 'Adventure' },
  { id: 'Comedy', name: 'Comedy' },
  { id: 'Drama', name: 'Drama' },
  { id: 'Fantasy', name: 'Fantasy' },
  { id: 'Horror', name: 'Horror' },
  { id: 'Mystery', name: 'Mystery' },
  { id: 'Romance', name: 'Romance' },
  { id: 'Sci-Fi', name: 'Sci-Fi' },
  { id: 'Slice of Life', name: 'Slice of Life' },
  { id: 'Supernatural', name: 'Supernatural' },
  { id: 'Thriller', name: 'Thriller' },
];

export default function Anime() {
  const router = useRouter();
  const [shows, setShows] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState('all');

  const fetchShows = useCallback(async (pageNumber, genreId) => {
    setLoading(true);
    try {
      const { items, pageInfo } = await getAniListCatalog({
        sort: 'TRENDING_DESC',
        genre: genreId === 'all' ? '' : genreId,
        page: pageNumber,
        perPage: 20,
      });

      // Map AniList entries into the exact shape MovieCard expects
      const mapped = (items || []).map((a) => ({
        id: `al-${a.id}`,
        title: a.title?.english || a.title?.romaji || 'Anime',
        name: a.title?.english || a.title?.romaji || 'Anime',
        poster_path: a.coverImage?.extraLarge || a.coverImage?.large || '',
        first_air_date: a.seasonYear ? `${a.seasonYear}-01-01` : '',
        vote_average: a.averageScore ? a.averageScore / 10 : 0,
        media_type: 'anime',
      }));

      if (pageNumber === 1) {
        setShows(mapped);
      } else {
        setShows((prev) => [...prev, ...mapped]);
      }
      setHasNextPage(Boolean(pageInfo?.hasNextPage));
    } catch (err) {
      console.error('Failed to fetch anime:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (router.isReady) {
      const g = router.query.genre;
      if (g && g !== 'all') {
        setSelectedGenre(String(g));
      } else {
        setSelectedGenre('all');
      }
    }
  }, [router.isReady, router.query.genre]);

  useEffect(() => {
    Promise.resolve().then(() => {
      setPage(1);
      fetchShows(1, selectedGenre);
    });
  }, [selectedGenre, fetchShows]);

  const loadMore = () => {
    if (!hasNextPage || loading) return;
    const next = page + 1;
    setPage(next);
    fetchShows(next, selectedGenre);
  };

  return (
    <>
      <Head>
        <title>Anime - Cineverse</title>
        <link rel="preconnect" href="https://s4.anilist.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://s4.anilist.co" />
      </Head>

      <div className="container mx-auto px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 py-12 min-h-screen">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white">Anime</h1>

          <div className="flex overflow-x-auto gap-3 pb-2 hide-scrollbar">
            {GENRES.map((g) => (
              <button
                key={g.id}
                onClick={() => {
                  router.push(
                    { pathname: '/anime', query: g.id === 'all' ? {} : { genre: g.id } },
                    undefined,
                    { shallow: true }
                  );
                }}
                className={`px-5 py-2 rounded-full whitespace-nowrap font-medium transition-all ${
                  selectedGenre === g.id
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-8 gap-y-14"
        >
          {shows.flatMap((show, index) => {
            const card = (
              <div key={show.id} className="flex justify-center w-full">
                <MovieCard movie={{ ...show, media_type: 'anime' }} isGrid={true} index={index} />
              </div>
            );
            if ((index + 1) % 5 === 0 && index !== shows.length - 1) {
              return [card, <AdsterraCardTile key={`anime-ad-card-${index}`} variant="poster" isGrid={true} />];
            }
            return [card];
          })}
        </motion.div>

        {loading && (
          <div className="flex justify-center my-12">
            <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
          </div>
        )}

        {hasNextPage && shows.length > 0 && (
          <div className="flex justify-center mt-12 mb-8">
            <button
              onClick={loadMore}
              disabled={loading}
              className="btn-primary px-10 py-3 disabled:opacity-50 text-white border border-white/20 rounded-md"
            >
              {loading ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}

        <AdsterraNativeBanner className="mt-6 !px-0" />
        <AdsterraResponsiveBanner className="mt-4" />
        <AdsterraSkyscraperRow className="mt-4" />
      </div>
    </>
  );
}
