import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, AlertCircle, Search, X, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import HlsPlayer from '../components/HlsPlayer';

const CATEGORIES = [
  { id: 'all', name: 'All Channels' },
  { id: 'news', name: 'News' },
  { id: 'sports', name: 'Sports' },
  { id: 'entertainment', name: 'Entertainment' },
  { id: 'movies', name: 'Movies' },
  { id: 'music', name: 'Music' },
  { id: 'kids', name: 'Kids' },
  { id: 'documentary', name: 'Documentary' },
];

const REGIONS = [
  { code: 'all', name: 'All Regions' },
  { code: 'in', name: 'India' },
  { code: 'us', name: 'United States' },
  { code: 'gb', name: 'United Kingdom' },
  { code: 'ca', name: 'Canada' },
  { code: 'au', name: 'Australia' },
  { code: 'ae', name: 'Middle East' },
  { code: 'jp', name: 'Japan' },
  { code: 'kr', name: 'South Korea' },
];

const LANGUAGES = [
  { code: 'all', name: 'All Languages' },
  { code: 'hin', name: 'Hindi' },
  { code: 'eng', name: 'English' },
  { code: 'tam', name: 'Tamil' },
  { code: 'tel', name: 'Telugu' },
  { code: 'mal', name: 'Malayalam' },
  { code: 'kan', name: 'Kannada' },
  { code: 'ben', name: 'Bengali' },
  { code: 'mar', name: 'Marathi' },
  { code: 'pan', name: 'Punjabi' },
];

function handleLogoError(e, name) {
  const target = e.target;
  if (!target.src.includes('ui-avatars')) {
    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      name || 'TV'
    )}&background=16181f&color=ffffff&size=256&bold=true&font-size=0.35`;
  } else {
    target.src = 'https://upload.wikimedia.org/wikipedia/commons/4/41/Television_icon.png';
  }
}

export default function LiveTV() {
  const router = useRouter();
  const [channels, setChannels] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);

  const [category, setCategory] = useState('all');
  const [region, setRegion] = useState('all');
  const [language, setLanguage] = useState('all');
  const [search, setSearch] = useState('');
  const [activeChannel, setActiveChannel] = useState(null);
  const [playerError, setPlayerError] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const loadingRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem('cineverse_fav_channels') || '[]');
        if (Array.isArray(saved)) setFavorites(saved);
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (router.isReady && router.query.channel) {
      const q = String(router.query.channel);
      const timer = setTimeout(() => setSearch(q), 0);
      return () => clearTimeout(timer);
    }
  }, [router.isReady, router.query.channel]);

  const toggleFavorite = (e, ch) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.some((c) => c.id === ch.id && c.url === ch.url);
      const next = exists
        ? prev.filter((c) => !(c.id === ch.id && c.url === ch.url))
        : [ch, ...prev].slice(0, 30);
      try {
        localStorage.setItem('cineverse_fav_channels', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const isFavorite = (ch) =>
    Boolean(ch && favorites.some((c) => c.id === ch.id && c.url === ch.url));

  const fetchChannels = useCallback(
    async (pageNum, cat, reg, lang, q) => {
      if (loadingRef.current && pageNum !== 1) return;
      loadingRef.current = true;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          limit: '40',
          category: cat,
          country: reg,
          language: lang,
          search: q,
        });
        const res = await fetch(`/api/channels?${params.toString()}`);
        const data = await res.json();
        const results = data.results || [];
        if (pageNum === 1) {
          setChannels(results);
        } else {
          setChannels((prev) => [...prev, ...results]);
        }
        setHasMore(pageNum < (data.total_pages || 1));
      } catch (err) {
        console.error('Failed to fetch channels:', err);
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchChannels(1, category, region, language, search);
    }, 300);
    return () => clearTimeout(timer);
  }, [category, region, language, search, fetchChannels]);

  const loadMore = () => {
    if (!hasMore || loading) return;
    const next = page + 1;
    setPage(next);
    fetchChannels(next, category, region, language, search);
  };

  const handlePlay = (ch) => {
    setActiveChannel(ch);
    setPlayerError(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeIdx = activeChannel
    ? channels.findIndex((c) => c.id === activeChannel.id && c.url === activeChannel.url)
    : -1;

  const stepChannel = (delta) => {
    if (!channels.length) return;
    const cur = activeIdx === -1 ? 0 : activeIdx;
    const nextIdx = (cur + delta + channels.length) % channels.length;
    handlePlay(channels[nextIdx]);
  };

  return (
    <>
      <Head>
        <title>Live TV - Cineverse</title>
      </Head>

      {/* Matches exact Movies & Anime page container, spacing, and typography */}
      <div className="container mx-auto px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 py-8 md:py-12 pb-28 md:pb-12 min-h-screen">
        {/* Header Row + Horizontal Category Pills (exact Movies page pattern) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white shrink-0">
            Live TV
          </h1>

          <div className="flex overflow-x-auto gap-3 pb-2 hide-scrollbar">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`px-5 py-2 rounded-full whitespace-nowrap font-medium transition-all ${
                  category === c.id
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Secondary Filter Row: Search + Region + Language */}
        <div className="flex flex-wrap items-center gap-3 mb-10">
          <div className="flex items-center bg-[#16181f] border border-white/10 focus-within:border-white/30 rounded-full px-4 py-2 w-full sm:w-72 transition-colors">
            <Search size={15} className="text-gray-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search live channels..."
              className="bg-transparent border-none outline-none text-sm text-white placeholder-gray-500 px-2.5 w-full"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-gray-500 hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="bg-[#16181f] border border-white/10 text-gray-200 rounded-full px-4 py-2 text-sm font-medium outline-none focus:border-white/30 cursor-pointer"
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code} className="bg-[#16181f]">
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-[#16181f] border border-white/10 text-gray-200 rounded-full px-4 py-2 text-sm font-medium outline-none focus:border-white/30 cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-[#16181f]">
                {l.name}
              </option>
            ))}
          </select>
        </div>

        {/* Inline Live Player (appears cleanly above the grid when playing) */}
        <AnimatePresence>
          {activeChannel && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-12 bg-[#16181f] border border-white/10 rounded-xl overflow-hidden shadow-2xl"
            >
              <div className="relative w-full aspect-video bg-black">
                {playerError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0f1014] p-6 text-center">
                    <AlertCircle size={40} className="text-red-400 mb-3" />
                    <h3 className="text-lg font-bold text-white mb-1">Stream Unavailable</h3>
                    <p className="text-sm text-gray-400 mb-5">
                      {activeChannel.name} is offline or geo-restricted right now.
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPlayerError(false)}
                        className="px-5 py-2 rounded-full bg-white text-black text-sm font-semibold hover:bg-gray-200 transition-colors"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => stepChannel(1)}
                        className="px-5 py-2 rounded-full bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
                      >
                        Next Channel
                      </button>
                    </div>
                  </div>
                ) : (
                  <HlsPlayer
                    src={`/api/proxy?url=${encodeURIComponent(activeChannel.url)}`}
                    poster={activeChannel.logo}
                    autoPlay={true}
                    isLive={true}
                    onError={() => setPlayerError(true)}
                  />
                )}
              </div>

              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-9 rounded-lg bg-white/95 border border-white/20 p-1.5 flex items-center justify-center shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeChannel.logo}
                      alt={activeChannel.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleLogoError(e, activeChannel.name)}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-white truncate">{activeChannel.name}</h2>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        Live
                      </span>
                      <span>•</span>
                      <span>{activeChannel.category || 'General'}</span>
                      <span>•</span>
                      <span className="uppercase">{activeChannel.country || 'INT'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(e, activeChannel)}
                    className={`p-2 rounded-full border transition-colors ${
                      isFavorite(activeChannel)
                        ? 'bg-white text-black border-white'
                        : 'bg-white/10 text-gray-300 border-white/10 hover:bg-white/20'
                    }`}
                    title="Save channel"
                  >
                    <Star size={16} fill={isFavorite(activeChannel) ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepChannel(-1)}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                    title="Previous Channel"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepChannel(1)}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                    title="Next Channel"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveChannel(null)}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors"
                    title="Close Player"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Channel Card Grid (matches Movies & Anime 5-column spacing & hover style) */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 gap-y-10"
        >
          {channels.map((channel, index) => {
            const isPlaying =
              activeChannel?.id === channel.id && activeChannel?.url === channel.url;
            const fav = isFavorite(channel);
            return (
              <motion.div
                key={`${channel.id}-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: (index % 10) * 0.03 }}
                whileHover={{ y: -5 }}
                onClick={() => handlePlay(channel)}
                className={`group cursor-pointer rounded-xl overflow-hidden bg-[#16181f] border transition-all duration-300 ${
                  isPlaying
                    ? 'border-white shadow-lg'
                    : 'border-white/5 hover:border-white/25'
                }`}
              >
                <div className="relative w-full aspect-video bg-gradient-to-br from-[#e8ecf3] via-[#dde3ee] to-[#cbd3e1] flex items-center justify-center p-4 sm:p-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={channel.logo}
                    alt={channel.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => handleLogoError(e, channel.name)}
                    className="max-w-full max-h-full w-auto h-auto object-contain drop-shadow-sm group-hover:scale-105 transition-transform duration-300"
                  />

                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(e, channel)}
                    className={`absolute top-2.5 right-2.5 p-1.5 rounded-full backdrop-blur-sm transition-all ${
                      fav
                        ? 'bg-white text-black opacity-100'
                        : 'bg-black/60 text-gray-300 opacity-0 group-hover:opacity-100 hover:text-white'
                    }`}
                    aria-label="Favorite channel"
                  >
                    <Star size={12} fill={fav ? 'currentColor' : 'none'} />
                  </button>

                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-lg">
                      <Play size={16} fill="currentColor" className="ml-0.5" />
                    </div>
                  </div>
                </div>

                <div className="p-3.5">
                  <h3 className="text-white font-semibold text-sm truncate">{channel.name}</h3>
                  <div className="flex items-center justify-between text-xs text-gray-400 mt-1">
                    <span className="truncate">{channel.category || 'General'}</span>
                    <span className="uppercase font-medium text-gray-300 shrink-0 ml-2">
                      {channel.country || 'INT'}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        {!loading && channels.length === 0 && (
          <div className="text-center text-gray-400 py-20 text-lg font-medium">
            No live channels match your filters.
          </div>
        )}

        {loading && (
          <div className="flex justify-center my-12">
            <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
          </div>
        )}

        {hasMore && channels.length > 0 && (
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
      </div>
    </>
  );
}
