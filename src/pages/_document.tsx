import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta charSet="utf-8" />
        <meta name="theme-color" content="#0f1014" />
        <meta name="robots" content="index, follow" />
        <meta
          name="description"
          content="Cineverse — The best movie streaming website to watch free movies, TV series, anime in Hindi, and live TV channels online in HD."
        />
        <meta
          name="keywords"
          content="best movie streaming website, Cineverse, watch movies online free, free movie streaming website, watch TV series online, anime in Hindi, anime sub dub free, live TV channels online, Hindi dubbed movies, Bollywood movies online, HD streaming"
        />
        <meta property="og:site_name" content="Cineverse" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="preconnect" href="https://image.tmdb.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />
        <link rel="preconnect" href="https://s4.anilist.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://s4.anilist.co" />
        <link rel="preconnect" href="https://player.videasy.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://player.videasy.net" />
        <link rel="preconnect" href="https://api.videasy.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.videasy.net" />
        <link rel="preconnect" href="https://bancadeltempoidea.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://bancadeltempoidea.org" />
        <link rel="preconnect" href="https://aarems.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://aarems.org" />
        <link rel="preconnect" href="https://directyp.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://directyp.org" />
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

