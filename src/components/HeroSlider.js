import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { getTrendingMovies, getMediaLogo } from '@/services/tmdb';
import { AdsterraRectangle, AdsterraSmartLink } from '@/components/AdsterraUnits';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

import Image from 'next/image';

const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w1280';
const TMDB_POSTER_URL = 'https://image.tmdb.org/t/p/w500';

const GENRE_MAP = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
  10759: 'Action & Adventure', 10762: 'Kids', 10765: 'Sci-Fi & Fantasy',
  10768: 'War & Politics', 10763: 'News', 10764: 'Reality', 10766: 'Soap', 10767: 'Talk'
};

const getGenreNames = (ids) => {
  if (!ids) return '';
  return ids.map(id => GENRE_MAP[id]).filter(Boolean).slice(0, 3).join(', ');
};

export default function HeroSlider({ initialData }) {
  const [movies, setMovies] = useState(initialData || []);
  const [logos, setLogos] = useState({});
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if ((!movies || movies.length === 0)) {
      const fetchMovies = async () => {
        const trending = await getTrendingMovies();
        setMovies(trending.slice(0, 10));
      };
      fetchMovies();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!movies || movies.length === 0) return;
    let cancelled = false;
    const loadLogos = async () => {
      const entries = await Promise.all(
        movies.map(async (m) => {
          const mediaType = m.media_type || (m.title ? 'movie' : 'tv');
          const logoPath = await getMediaLogo(mediaType, m.id);
          return [m.id, logoPath];
        })
      );
      if (!cancelled) {
        const map = {};
        for (const [id, path] of entries) {
          if (path) map[id] = path;
        }
        setLogos(map);
      }
    };
    loadLogos();
    return () => { cancelled = true; };
  }, [movies]);

  if (!movies || movies.length === 0) {
    return <div className="w-full h-[60vh] md:h-[85vh] bg-[#0f1014] animate-pulse"></div>;
  }

  return (
    <div className={`relative w-full overflow-hidden select-none hero-slider-container ${isMobile ? 'h-[65vh] hero-slider-mobile' : 'h-[85vh] md:h-[90vh]'}`}>
      <Swiper
        modules={[Autoplay, Pagination, Navigation]}
        grabCursor={true}
        allowTouchMove={true}
        autoplay={{ delay: 6000, disableOnInteraction: false }}
        pagination={{
          clickable: true,
          renderBullet: (index, className) => `<span class="${className} custom-bullet"></span>`
        }}
        loop={true}
        className="w-full h-full"
      >
        {movies.filter(m => m.backdrop_path || m.poster_path).flatMap((movie, index) => {
          const type = movie.media_type || (movie.title ? 'movie' : 'tv');
          const title = movie.title || movie.name || movie.original_name;
          const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'NR';
          const imagePath = movie.backdrop_path || movie.poster_path;

          const movieSlide = (
            <SwiperSlide key={movie.id}>
              <div className="absolute inset-0 w-full h-full">
                <Image
                  src={`${TMDB_IMAGE_BASE_URL}${imagePath}`}
                  alt={title}
                  fill
                  className="object-cover object-top"
                  priority={index < 2}
                  sizes="100vw"
                  quality={90}
                />

                {/* Cinevarse Gradients */}
                <div className="absolute inset-x-0 bottom-0 h-[75%] bg-gradient-to-t from-[#0f1014] via-[#0f1014]/70 to-transparent pointer-events-none" />
                {!isMobile && (
                  <div className="absolute inset-y-0 left-0 w-full md:w-[70%] bg-gradient-to-r from-[#0f1014] via-[#0f1014]/50 to-transparent pointer-events-none" />
                )}
              </div>

              <div className={`absolute inset-0 z-10 flex flex-col justify-end px-6 sm:px-10 pb-16 md:pb-24 ${isMobile ? 'items-start' : 'md:pl-[120px]'}`}>
                <div className="w-full flex md:items-center gap-6 lg:gap-14">

                  {/* Portrait Poster on Desktop */}
                  {!isMobile && movie.poster_path && (
                    <div className="hidden lg:block w-[180px] xl:w-[220px] shrink-0 shadow-[0_20px_50px_rgba(0,0,0,0.8)] rounded-2xl overflow-hidden mt-12 border border-white/10 ring-1 ring-white/20">
                      <Image
                        src={`${TMDB_POSTER_URL}${movie.poster_path}`}
                        alt={title}
                        width={220}
                        height={330}
                        className="w-full h-auto object-cover hover:scale-110 transition-transform duration-700 ease-out"
                        priority={index < 2}
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-4 max-w-full md:max-w-[700px]">
                    {logos[movie.id] ? (
                      <div className="relative mb-1">
                        <Image
                          src={`https://image.tmdb.org/t/p/w500${logos[movie.id]}`}
                          alt={title}
                          width={420}
                          height={150}
                          className="max-h-[85px] sm:max-h-[115px] md:max-h-[145px] w-auto object-contain object-left drop-shadow-[0_10px_25px_rgba(0,0,0,0.85)]"
                          priority={index < 2}
                        />
                      </div>
                    ) : (
                      <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-[4.8rem] font-black text-white leading-[1.1] tracking-tighter drop-shadow-2xl">
                        {title}
                      </h1>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-sm md:text-base text-gray-300 font-bold uppercase tracking-wide">
                      <span className={`px-2 py-0.5 rounded text-xs font-black shadow-lg ${parseFloat(rating) >= 7 ? 'bg-green-500 text-white' : 'bg-white/10 text-white'}`}>
                        {rating} ★
                      </span>
                      <span className="text-gray-600">•</span>
                      <span>{movie.release_date?.substring(0, 4) || movie.first_air_date?.substring(0, 4)}</span>
                      <span className="text-gray-600">•</span>
                      <span className="truncate">{getGenreNames(movie.genre_ids)}</span>
                    </div>

                    <p className="text-sm md:text-lg text-white/50 font-medium max-w-2xl line-clamp-3 leading-relaxed mt-1">
                      {movie.overview}
                    </p>

                    <div className="flex items-center gap-4 mt-6">
                      <Link
                        href={`/watch/${movie.id}?type=${type}`}
                        className="flex items-center justify-center gap-2 px-8 py-3.5 bg-gradient-to-r from-white to-gray-200 hover:from-white hover:to-white transition-all duration-300 rounded-md text-black font-black tracking-wider shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105 active:scale-95"
                      >
                        <Play className="w-5 h-5 fill-black" />
                        <span>WATCH NOW</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          );

          // Insert a clean, clearly labeled Sponsored ad slide after the 2nd hero slide
          if (index === 1) {
            return [
              movieSlide,
              <SwiperSlide key="hero-ad-slide">
                <div className="w-full h-full bg-gradient-to-br from-[#0f1014] via-[#161a26] to-[#0b0d13] flex flex-col items-center justify-center px-4 sm:px-8 md:pl-[120px] pt-12 pb-16 text-center gap-4">
                  <div className="w-full max-w-[680px] rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.65)] border border-white/10">
                    <AdsterraRectangle allowUpscale={true} maxScale={2.25} className="!py-0 !px-0 !max-w-full" />
                  </div>
                  <AdsterraSmartLink />
                </div>
              </SwiperSlide>,
            ];
          }

          return [movieSlide];
        })}
      </Swiper>

      <style jsx global>{`
        .custom-bullet {
          width: 8px !important;
          height: 8px !important;
          background: rgba(255, 255, 255, 0.2) !important;
          opacity: 1 !important;
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }
        .swiper-pagination-bullet-active.custom-bullet {
          background: #fff !important;
          width: 28px !important;
          border-radius: 4px !important;
        }
        .hero-slider-mobile .swiper-pagination { bottom: 30px !important; }
      `}</style>
    </div>
  );
}
