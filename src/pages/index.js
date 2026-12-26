import Head from 'next/head';
import { motion } from 'framer-motion';
import HeroSlider from '@/components/HeroSlider';
import Row from '@/components/Row';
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
        <title>Cinevarse | Premium Streaming</title>
        <meta name="description" content="A simple, clean streaming platform for all your favorite content." />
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
          <Row title="Bollywood Greats" fetchMethod={getBollywoodMovies} id="bollywood" initialData={initialData?.bollywood} seeAllHref="/movies" />
          <Row title="Original Hits" fetchMethod={getNetflixOriginals} id="originals" initialData={initialData?.originals} seeAllHref="/tvshows" />
          <Row title="Top Picks" fetchMethod={getTopRatedMovies} id="top-rated" initialData={initialData?.topRated} seeAllHref="/movies" />
          <Row title="Popular Movies" fetchMethod={getPopularMovies} id="popular" initialData={initialData?.popular} seeAllHref="/movies" />
          <Row title="Anime Collection" fetchMethod={getAnime} id="anime" seeAllHref="/anime" />
          
          <div className="h-12 md:h-20" />

          <Row title="Action Stories" fetchMethod={() => getGenreMovies(28)} id="action" seeAllHref="/movies?genre=28" />
          <Row title="Comedy Night" fetchMethod={() => getGenreMovies(35)} id="comedy" seeAllHref="/movies?genre=35" />
        </motion.div>
      </div>
    </>
  );
}
