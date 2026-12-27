import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, AlertCircle, Search, X, ChevronLeft, ChevronRight, Star, Plus } from 'lucide-react';
import HlsPlayer from '../components/HlsPlayer';
import { AdsterraResponsiveBanner, AdsterraNativeBanner, AdsterraCardTile, AdsterraSkyscraperRow } from '@/components/AdsterraUnits';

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
  const [source, setSource] = useState('all');
  const [sources, setSources] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [activeChannel, setActiveChannel] = useState(null);
  const [activeStreamIdx, setActiveStreamIdx] = useState(0);
  const [fallbackToast, setFallbackToast] = useState('');
  const [playerError, setPlayerError] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [favorites, setFavorites] = useState([]);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [xtreamHost, setXtreamHost] = useState('');
  const [xtreamUser, setXtreamUser] = useState('');
  const [xtreamPass, setXtreamPass] = useState('');
  const [customChannels, setCustomChannels] = useState([]);
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const loadingRef = useRef(false);

  // Restore saved favorites & browser-only custom playlist
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem('cineverse_fav_channels') || '[]');
        if (Array.isArray(saved)) setFavorites(saved);
        const savedCustom = JSON.parse(localStorage.getItem('cineverse_custom_channels') || '[]');
        if (Array.isArray(savedCustom)) setCustomChannels(savedCustom);
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const parseM3uText = (text) => {
    const lines = text.split('\n');
    const list = [];
    let attrs = {};
    let name = '';
    for (const raw of lines) {
      const line = raw.trim();
      if (line.startsWith('#EXTINF')) {
        const parts = line.match(/([a-zA-Z0-9_-]+)="([^"]*)"/g);
        attrs = {};
        if (parts) {
          parts.forEach((p) => {
            const idx = p.indexOf('=');
            if (idx !== -1) attrs[p.slice(0, idx)] = p.slice(idx + 1).replace(/^"|"$/g, '');
          });
        }
        const comma = line.lastIndexOf(',');
        name = comma !== -1 ? line.slice(comma + 1).trim() : 'Channel';
      } else if (line && !line.startsWith('#') && (line.startsWith('http://') || line.startsWith('https://'))) {
        list.push({
          id: `custom-${list.length}`,
          name: name || `Channel ${list.length + 1}`,
          logo:
            attrs['tvg-logo'] ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'TV')}&background=16181f&color=ffffff&size=256&bold=true`,
          category: attrs['group-title'] || 'Custom',
          country: attrs['tvg-country'] || 'EXT',
          url: line,
        });
        attrs = {};
        name = '';
      }
    }
    return list;
  };

  const handleAddCustomPlaylist = async (e) => {
    e.preventDefault();
    setCustomError('');
    let targetUrl = customUrl.trim();
    if (!targetUrl && xtreamHost.trim() && xtreamUser.trim() && xtreamPass.trim()) {
      const cleanHost = xtreamHost.trim().replace(/^h\s+ttp/i, 'http').replace(/\/+$/, '');
      targetUrl = `${cleanHost}/get.php?username=${encodeURIComponent(xtreamUser.trim())}&password=${encodeURIComponent(xtreamPass.trim())}&type=m3u_plus`;
    }
    if (!targetUrl) {
      setCustomError('Enter an M3U playlist URL or Xtream Codes host, username & password.');
      return;
    }

    setCustomLoading(true);
    try {
      const res = await fetch(`/api/proxy?url=${encodeURIComponent(targetUrl)}`);
      if (!res.ok) throw new Error(`Playlist returned HTTP ${res.status} (offline, expired, or blocked)`);
      const text = await res.text();
      const parsed = parseM3uText(text);
      if (parsed.length === 0) {
        throw new Error('No playable streams found in this playlist.');
      }
      setCustomChannels(parsed);
      localStorage.setItem('cineverse_custom_channels', JSON.stringify(parsed.slice(0, 500)));
      setShowCustom(true);
      setCustomModalOpen(false);
    } catch (err) {
      setCustomError(err.message || 'Failed to load custom playlist.');
    } finally {
      setCustomLoading(false);
    }
  };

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
    async (pageNum, cat, reg, lang, src, q) => {
      if (loadingRef.current && pageNum !== 1) return;
      loadingRef.current = true;
      setLoading(true);
      setLoadError('');
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          limit: '40',
          category: cat,
          country: reg,
          language: lang,
          source: src,
          search: q,
        });
        const res = await fetch(`/api/channels?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const results = data.results || [];
        if (Array.isArray(data.sources) && data.sources.length > 0) {
          setSources(data.sources);
        }
        if (pageNum === 1) {
          setChannels(results);
        } else {
          setChannels((prev) => [...prev, ...results]);
        }
        setHasMore(pageNum < (data.total_pages || 1));
      } catch (err) {
        console.error('Failed to fetch channels:', err);
        setLoadError('Could not load channels right now. Tap Retry to try again.');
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
      fetchChannels(1, category, region, language, source, search);
    }, 300);
    return () => clearTimeout(timer);
  }, [category, region, language, source, search, fetchChannels]);

  const loadMore = () => {
    if (!hasMore || loading) return;
    const next = page + 1;
    setPage(next);
    fetchChannels(next, category, region, language, source, search);
  };

  const handlePlay = (ch) => {
    setActiveChannel(ch);
    setActiveStreamIdx(0);
    setFallbackToast('');
    setPlayerError(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getChannelStreams = (ch) => {
    if (!ch) return [];
    return Array.isArray(ch.urls) && ch.urls.length > 0 ? ch.urls : [ch.url];
  };

  const handleStreamError = () => {
    const streams = getChannelStreams(activeChannel);
    if (activeStreamIdx + 1 < streams.length) {
      const nextIdx = activeStreamIdx + 1;
      setFallbackToast(`Stream ${activeStreamIdx + 1} unavailable — switching to Stream ${nextIdx + 1}/${streams.length}...`);
      setActiveStreamIdx(nextIdx);
      setPlayerError(false);
    } else {
      setFallbackToast('');
      setPlayerError(true);
    }
  };

  useEffect(() => {
    if (!fallbackToast) return;
    const t = setTimeout(() => setFallbackToast(''), 4000);
    return () => clearTimeout(t);
  }, [fallbackToast]);

  const switchNextBackupStream = () => {
    const streams = getChannelStreams(activeChannel);
    if (streams.length <= 1) return;
    setActiveStreamIdx((prev) => (prev + 1) % streams.length);
    setPlayerError(false);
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
            <button
              type="button"
              onClick={() => {
                setShowCustom(false);
                setShowFavoritesOnly((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-full whitespace-nowrap font-medium transition-all ${
                showFavoritesOnly
                  ? 'bg-white text-black'
                  : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
              }`}
            >
              <Star size={14} fill={showFavoritesOnly ? 'currentColor' : 'none'} />
              Favorites {favorites.length > 0 ? `(${favorites.length})` : ''}
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setShowFavoritesOnly(false);
                  setShowCustom(false);
                  setCategory(c.id);
                }}
                className={`px-5 py-2 rounded-full whitespace-nowrap font-medium transition-all ${
                  !showFavoritesOnly && !showCustom && category === c.id
                    ? 'bg-white text-black'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Secondary Filter Row: Box-shaped Search + Region + Language */}
        <div className="flex flex-wrap items-center gap-3 mb-10">
          <div className="flex items-center bg-[#16181f] border border-white/10 focus-within:border-white/30 rounded-lg px-4 py-2.5 w-full sm:w-80 transition-colors">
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
            className="bg-[#16181f] border border-white/10 text-gray-200 rounded-lg px-4 py-2.5 text-sm font-medium outline-none focus:border-white/30 cursor-pointer"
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
            className="bg-[#16181f] border border-white/10 text-gray-200 rounded-lg px-4 py-2.5 text-sm font-medium outline-none focus:border-white/30 cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-[#16181f]">
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={source}
            onChange={(e) => {
              setShowFavoritesOnly(false);
              setShowCustom(false);
              setSource(e.target.value);
            }}
            className="bg-[#16181f] border border-white/10 text-gray-200 rounded-lg px-4 py-2.5 text-sm font-medium outline-none focus:border-white/30 cursor-pointer"
          >
            <option value="all" className="bg-[#16181f]">
              All Playlists
            </option>
            {sources.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#16181f]">
                {s.name} ({s.count})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors"
          >
            <Plus size={15} />
            Add M3U / Xtream
          </button>

          {customChannels.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustom((v) => !v)}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold border transition-colors ${
                showCustom
                  ? 'bg-white text-black border-white'
                  : 'bg-[#16181f] text-gray-200 border-white/10 hover:bg-white/10'
              }`}
            >
              My Playlist ({customChannels.length})
            </button>
          )}
        </div>

        {loadError && (
          <div className="mb-8 bg-red-500/10 border border-red-500/25 rounded-lg p-4 flex items-center justify-between gap-3 text-sm text-red-200">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => fetchChannels(1, category, region, language, source, search)}
              className="px-4 py-1.5 rounded-lg bg-white text-black font-semibold text-xs shrink-0"
            >
              Retry
            </button>
          </div>
        )}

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
                  <>
                    {fallbackToast && (
                      <div className="absolute top-3 left-3 right-3 sm:right-auto z-30 px-3.5 py-2 rounded-lg bg-black/80 backdrop-blur-md border border-white/15 text-xs font-semibold text-white shadow-lg">
                        {fallbackToast}
                      </div>
                    )}
                    <HlsPlayer
                      key={`${activeChannel.id}-${activeStreamIdx}`}
                      src={`/api/proxy?url=${encodeURIComponent(getChannelStreams(activeChannel)[activeStreamIdx] || activeChannel.url)}`}
                      poster={activeChannel.logo}
                      autoPlay={true}
                      isLive={true}
                      hasBackup={activeStreamIdx + 1 < getChannelStreams(activeChannel).length}
                      onError={handleStreamError}
                    />
                  </>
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
                  {getChannelStreams(activeChannel).length > 1 && (
                    <button
                      type="button"
                      onClick={switchNextBackupStream}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-colors"
                      title="Try alternate stream for this channel"
                    >
                      Stream {activeStreamIdx + 1}/{getChannelStreams(activeChannel).length}
                    </button>
                  )}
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
          {(() => {
            const list = showFavoritesOnly ? favorites : showCustom ? customChannels : channels;
            return list.flatMap((channel, index) => {
            const isPlaying =
              activeChannel?.id === channel.id && activeChannel?.url === channel.url;
            const fav = isFavorite(channel);
            const card = (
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
            if ((index + 1) % 5 === 0 && index !== list.length - 1) {
              return [card, <AdsterraCardTile key={`livetv-ad-card-${index}`} variant="wide" isGrid={true} />];
            }
            return [card];
          });
          })()}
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

        {hasMore && !showCustom && !showFavoritesOnly && channels.length > 0 && (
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

      {/* Private Browser-Only Custom M3U / Xtream Codes Modal */}
      <AnimatePresence>
        {customModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCustomModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddCustomPlaylist}
              className="w-full max-w-md bg-[#16181f] border border-white/10 rounded-xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Add Private Playlist</h3>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-xs text-gray-400">
                Stored only in your browser (never uploaded to GitHub).
              </p>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="M3U / M3U_PLUS Playlist URL"
                  className="w-full bg-[#0f1014] border border-white/10 focus:border-white/30 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-gray-500 outline-none"
                />
                <div className="text-[11px] text-gray-500 text-center">— OR Xtream Codes —</div>
                <input
                  type="text"
                  value={xtreamHost}
                  onChange={(e) => setXtreamHost(e.target.value)}
                  placeholder="Server URL (e.g. http://host:80)"
                  className="w-full bg-[#0f1014] border border-white/10 focus:border-white/30 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-gray-500 outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={xtreamUser}
                    onChange={(e) => setXtreamUser(e.target.value)}
                    placeholder="Username"
                    className="w-full bg-[#0f1014] border border-white/10 focus:border-white/30 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-gray-500 outline-none"
                  />
                  <input
                    type="password"
                    value={xtreamPass}
                    onChange={(e) => setXtreamPass(e.target.value)}
                    placeholder="Password"
                    className="w-full bg-[#0f1014] border border-white/10 focus:border-white/30 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-gray-500 outline-none"
                  />
                </div>
              </div>

              {customError && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {customError}
                </p>
              )}

              <button
                type="submit"
                disabled={customLoading}
                className="w-full bg-white hover:bg-gray-200 disabled:opacity-50 text-black font-bold py-2.5 rounded-lg text-sm transition-colors"
              >
                {customLoading ? 'Loading Playlist...' : 'Load Channels'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
