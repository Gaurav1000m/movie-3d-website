import '@/styles/globals.css';
import Script from 'next/script';
import Layout from '@/components/Layout';
import { useState, useEffect } from 'react';
import SplashScreen from '@/components/SplashScreen';
import TelegramPopup from '@/components/TelegramPopup';
import { AdProvider, useShouldShowAds } from '@/contexts/AdContext';
import { ADSTERRA_KEYS } from '@/components/AdsterraUnits';

function GlobalAdsterraScripts() {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (process.env.NODE_ENV !== 'production' || isLoading || !shouldShowAds) {
    return null;
  }
  return (
    <>
      {/* Adsterra Popunder — loaded asynchronously after hydration */}
      <Script
        id="adsterra-popunder"
        src={ADSTERRA_KEYS.POPUNDER_SRC}
        strategy="afterInteractive"
        data-cfasync="false"
      />
      {/* Adsterra Social Bar — lightweight non-blocking floating unit */}
      <Script
        id="adsterra-social-bar"
        src={ADSTERRA_KEYS.SOCIAL_BAR_SRC}
        strategy="afterInteractive"
        data-cfasync="false"
      />
    </>
  );
}

export default function App({ Component, pageProps, router }) {
  const [splashFinished, setSplashFinished] = useState(false);

  // Client-side anti-inspect deterrence (active in production only)
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    const handleKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && ['u', 's'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // Lightweight debugger pause trap when DevTools is opened
    const trap = setInterval(() => {
      const start = performance.now();
      debugger;
      if (performance.now() - start > 150) {
        document.body.style.filter = 'blur(8px)';
      } else {
        document.body.style.filter = '';
      }
    }, 2000);

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      clearInterval(trap);
      document.body.style.filter = '';
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  return (
    <AdProvider>
      {!splashFinished && <SplashScreen onComplete={() => setSplashFinished(true)} />}
      <Layout>
        <Component {...pageProps} key={router.route} />
      </Layout>
      <GlobalAdsterraScripts />
      {splashFinished && <TelegramPopup />}
    </AdProvider>
  );
}


