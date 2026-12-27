import Head from 'next/head';
import { motion } from 'framer-motion';
import HeroSlider from '@/components/HeroSlider';
import Row from '@/components/Row';
import { AdsterraResponsiveBanner, AdsterraNativeBanner, AdsterraSkyscraperRow } from '@/components/AdsterraUnits';
import { getTrendingMovies, getPopularMovies, getTopRatedMovies, getNetflixOriginals, getGenreMovies, getBollywoodMovies, getAnime } from '@/services/tmdb';

export async function getStaticProps() {
  try {
    const [trending, bollywood, popular, originals, topRated] = await Promise.all([
      getTrendingMovies(),
      getBollywoodMovies(),
      getPopularMovies(),
      getNetflixOriginals(),
      getTopRatedMovies()
    ]);

    return {
      props: {
        initialData: {
          trending: Array.isArray(trending) ? trending.slice(0, 10) : [],
          bollywood: Array.isArray(bollywood) ? bollywood.slice(0, 10) : [],
          popular: Array.isArray(popular) ? popular.slice(0, 10) : [],
          originals: Array.isArray(originals) ? originals.slice(0, 10) : [],
          topRated: Array.isArray(topRated) ? topRated.slice(0, 10) : []
        }
      },
      revalidate: 3600
    };
  } catch {
    return { props: { initialData: {} } };
  }
}

export default function Home({ initialData }) {
  return (
    <>
      <Head>
        <title>Cineverse - Best Movie Streaming Website | Free Movies, TV Series, Anime in Hindi &amp; Live TV</title>
        <meta
          name="description"
          content="Cineverse is the best movie streaming website to watch latest movies, Bollywood & Hollywood hits, TV series, anime in Hindi (sub & dub), and live TV channels online free in HD."
        />
        <meta
          name="keywords"
          content="best movie streaming website, Cineverse, online movie watch free, free movie streaming website, anime in hindi, watch anime free, hindi dubbed anime, watch tv series online free, bollywood movies hd, hollywood movies hd, live tv channels online"
        />
        <meta
          property="og:title"
          content="Cineverse - Best Movie Streaming Website | Free Movies, Series, Anime & Live TV"
        />
        <meta
          property="og:description"
          content="Stream movies, TV shows, Hindi-dubbed anime, and live TV channels online free in HD on Cineverse."
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Cineverse',
              description:
                'Best movie streaming website to watch movies, TV series, anime in Hindi, and live TV channels online free in HD.',
              potentialAction: {
                '@type': 'SearchAction',
                target: '/search?q={search_term_string}',
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
      </Head>

      <div className="relative w-full min-h-screen bg-[#0f1014] selection:bg-blue-500/20 text-white pb-20 overflow-x-hidden">
        
        {/* Main Hero View */}
        <div className="w-full">
          <HeroSlider initialData={initialData?.trending} />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="relative z-20 flex flex-col space-y-2 md:space-y-4 mt-[-40px] md:mt-[-80px]"
        >
          {/* Section rows with accurate category See All routes */}
          <Row title="Trending Now" fetchMethod={getTrendingMovies} id="trending" initialData={initialData?.trending} seeAllHref="/trending" />
          <AdsterraResponsiveBanner className="my-2" />
          <Row title="Bollywood Greats" fetchMethod={getBollywoodMovies} id="bollywood" initialData={initialData?.bollywood} seeAllHref="/movies" />
          <Row title="Original Hits" fetchMethod={getNetflixOriginals} id="originals" initialData={initialData?.originals} seeAllHref="/tvshows" />
          <Row title="Top Picks" fetchMethod={getTopRatedMovies} id="top-rated" initialData={initialData?.topRated} seeAllHref="/movies" />
          <AdsterraResponsiveBanner className="my-2" />
          <Row title="Popular Movies" fetchMethod={getPopularMovies} id="popular" initialData={initialData?.popular} seeAllHref="/movies" />
          <Row title="Anime Collection" fetchMethod={getAnime} id="anime" seeAllHref="/anime" />

          <AdsterraNativeBanner className="my-4" />

          <Row title="Action Stories" fetchMethod={() => getGenreMovies(28)} id="action" seeAllHref="/movies?genre=28" />
          <Row title="Comedy Night" fetchMethod={() => getGenreMovies(35)} id="comedy" seeAllHref="/movies?genre=35" />
          <AdsterraResponsiveBanner className="mt-4" />
          <AdsterraSkyscraperRow className="px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12" />
        </motion.div>
      </div>
    </>
  );
}
