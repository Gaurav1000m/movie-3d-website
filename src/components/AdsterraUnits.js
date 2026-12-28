import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useShouldShowAds } from '@/contexts/AdContext';

// All provided Adsterra unit keys
export const ADSTERRA_KEYS = {
  POPUNDER_SRC: 'https://aarems.org/1/e05cccd63238adeb08e40092db751fc4',
  SOCIAL_BAR_SRC: 'https://bancadeltempoidea.org/14/d61fbe0eaea49b94365ba9ed744cf2ce',
  NATIVE_SRC: 'https://bancadeltempoidea.org/21/f40cf882bffd493f3c963bd54651801a',
  NATIVE_CONTAINER: 'container-f40cf882bffd493f3c963bd54651801a',
  DIRECT_LINK: 'https://directyp.org/4/8ad576ba81c2a80e81f1414385b74ac3',
  BANNER_728x90: 'f8bdfd6c3f033812120b83fd308df985',
  BANNER_468x60: '129a2e87dca8db2e7acfc039c211e42b',
  BANNER_320x50: 'b3e526935d4359fd5a48c3c14165427c',
  RECTANGLE_300x250: '3c5a164a47e6fe2bccff08bacf845ea5',
  SKYSCRAPER_160x600: 'c6ad9bf35a743d1e92af034eea3131d0',
  SKYSCRAPER_160x300: 'a7f41fb2256ba395b523aff8844a22a7',
};

/**
 * Isolated real-origin iframe banner with automatic responsive scaling.
 * Uses `iframe.contentDocument.write()` instead of `srcDoc` so Adsterra sees
 * the real site origin/referrer (proper ad fill) while keeping every banner's
 * global `window.atOptions` completely isolated.
 */
export function AdsterraIframeBanner({
  unitKey,
  width,
  height,
  allowUpscale = false,
  maxScale = 2.5,
  className = '',
}) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  const wrapperRef = useRef(null);
  const iframeRef = useRef(null);
  const loadedKeyRef = useRef('');
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [scale, setScale] = useState(1);

  // Lazy-activate banners just before they enter the viewport to avoid network congestion
  useEffect(() => {
    if (isLoading || !shouldShowAds || isNearViewport) return;
    const el = wrapperRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      const t = setTimeout(() => setIsNearViewport(true), 0);
      return () => clearTimeout(t);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: '500px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isNearViewport, shouldShowAds, isLoading]);

  // Auto-scale banner to match its container width cleanly
  useEffect(() => {
    if (isLoading || !shouldShowAds) return;
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableW = el.clientWidth || width;
      const wScale = availableW / width;
      const cap = allowUpscale ? maxScale : 1;
      setScale(Math.min(cap, Math.max(0.35, wScale)));
    };

    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [width, allowUpscale, maxScale, shouldShowAds, isLoading]);

  // Write real Adsterra script inside an isolated same-origin iframe once near viewport
  useEffect(() => {
    if (isLoading || !shouldShowAds) {
      loadedKeyRef.current = '';
      return;
    }
    if (!isNearViewport) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    const signature = `${unitKey}-${width}x${height}`;
    if (loadedKeyRef.current === signature) return;

    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;
      doc.open();
      doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  </style>
</head>
<body>
  <script type="text/javascript">
    var atOptions = {
      'key' : '${unitKey}',
      'format' : 'iframe',
      'height' : ${height},
      'width' : ${width},
      'params' : {}
    };
  </script>
  <script type="text/javascript" data-cfasync="false" src="https://bancadeltempoidea.org/22/${unitKey}"></script>
</body>
</html>`);
      doc.close();
      loadedKeyRef.current = signature;
    } catch {
      // Ignore cross-origin edge cases
    }
  }, [unitKey, width, height, shouldShowAds, isLoading, isNearViewport]);

  if (isLoading || !shouldShowAds) return null;

  return (
    <div
      ref={wrapperRef}
      className={`w-full flex justify-center overflow-hidden ${className}`}
      style={{ height: Math.ceil(height * scale) }}
    >
      <div
        style={{
          width,
          height,
          transform: `scale(${scale})`,
          transformOrigin: 'top center',
          flexShrink: 0,
        }}
      >
        <iframe
          ref={iframeRef}
          title={`Banner ${width}x${height}`}
          width={width}
          height={height}
          scrolling="no"
          loading="eager"
          referrerPolicy="no-referrer-when-downgrade"
          style={{ width, height, border: 'none', background: 'transparent', display: 'block' }}
        />
      </div>
    </div>
  );
}

/**
 * Responsive Banner that automatically matches the display size:
 * - Desktop (>=768px): 728x90 Leaderboard
 * - Tablet (480px–767px): 468x60 Banner
 * - Mobile (<480px): 320x50 Mobile Banner
 * Scales smoothly inside any narrow container.
 */
export function AdsterraResponsiveBanner({ className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  const [bp, setBp] = useState(null);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      if (w >= 768) setBp('desktop');
      else if (w >= 480) setBp('tablet');
      else setBp('mobile');
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (isLoading || !shouldShowAds || !bp) return null;

  const config =
    bp === 'desktop'
      ? { key: ADSTERRA_KEYS.BANNER_728x90, width: 728, height: 90 }
      : bp === 'tablet'
      ? { key: ADSTERRA_KEYS.BANNER_468x60, width: 468, height: 60 }
      : { key: ADSTERRA_KEYS.BANNER_320x50, width: 320, height: 50 };

  return (
    <div className={`w-full flex flex-col items-center justify-center py-3 px-2 ${className}`}>
      <AdsterraIframeBanner
        key={config.key}
        unitKey={config.key}
        width={config.width}
        height={config.height}
      />
    </div>
  );
}

/**
 * 300x250 Medium Rectangle (auto-scales smoothly to fit or fill container).
 */
export function AdsterraRectangle({ allowUpscale = false, maxScale = 2.4, className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (isLoading || !shouldShowAds) return null;

  return (
    <div
      className={`w-full ${
        allowUpscale ? 'max-w-[720px]' : 'max-w-[340px]'
      } flex flex-col items-center justify-center py-2 px-2 ${className}`}
    >
      <AdsterraIframeBanner
        unitKey={ADSTERRA_KEYS.RECTANGLE_300x250}
        width={300}
        height={250}
        allowUpscale={allowUpscale}
        maxScale={maxScale}
      />
    </div>
  );
}

/**
 * High-CTR Native Banner (blends naturally like recommendations).
 */
export function AdsterraNativeBanner({ className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    if (isLoading || !shouldShowAds || isNearViewport) return;
    const el = wrapperRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      const t = setTimeout(() => setIsNearViewport(true), 0);
      return () => clearTimeout(t);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: '500px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isNearViewport, shouldShowAds, isLoading]);

  useEffect(() => {
    if (isLoading || !shouldShowAds || !isNearViewport) return;
    const container = containerRef.current;
    if (!container) return;

    const existing = container.parentElement?.querySelector('script[data-adsterra-native="true"]');
    if (existing) return;

    container.innerHTML = '';
    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-adsterra-native', 'true');
    script.setAttribute('fetchpriority', 'high');
    script.src = ADSTERRA_KEYS.NATIVE_SRC;
    container.parentElement?.insertBefore(script, container);

    return () => {
      script.remove();
    };
  }, [shouldShowAds, isLoading, isNearViewport]);

  if (isLoading || !shouldShowAds) return null;

  return (
    <div ref={wrapperRef} className={`w-full px-4 sm:px-6 md:pl-[110px] lg:pl-[130px] lg:pr-12 py-4 ${className}`}>
      <div className="bg-[#16181f]/70 border border-white/[0.08] rounded-xl p-3 sm:p-4 overflow-hidden">
        <div
          ref={containerRef}
          id={ADSTERRA_KEYS.NATIVE_CONTAINER}
          className="w-full min-h-[100px]"
        />
      </div>
    </div>
  );
}

/**
 * Skyscraper banners for extra-wide desktop viewports (160x600 / 160x300).
 */
export function AdsterraSkyscraper({ variant = '600', className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (isLoading || !shouldShowAds) return null;

  const isTall = variant === '600';
  return (
    <div className={`flex flex-col items-center w-[160px] ${className}`}>
      <AdsterraIframeBanner
        unitKey={isTall ? ADSTERRA_KEYS.SKYSCRAPER_160x600 : ADSTERRA_KEYS.SKYSCRAPER_160x300}
        width={160}
        height={isTall ? 600 : 300}
      />
    </div>
  );
}

/**
 * Row of 10 long vertical 160x600 skyscraper banners placed at the end of pages and sections.
 */
export function AdsterraSkyscraperRow({ className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (isLoading || !shouldShowAds) return null;

  return (
    <div className={`w-full py-6 px-2 ${className}`}>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-5 xl:grid-cols-10 gap-2 xl:gap-3 justify-items-center items-start">
        {Array.from({ length: 10 }, (_, idx) => (
          <div key={`sky-row-${idx}`} className="w-full max-w-[160px] flex justify-center">
            <AdsterraIframeBanner
              unitKey={ADSTERRA_KEYS.SKYSCRAPER_160x600}
              width={160}
              height={600}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Clearly-labeled optional Sponsored Direct Link (never mimics a fake Play button).
 */
export function AdsterraSmartLink({ className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (isLoading || !shouldShowAds) return null;

  return (
    <a
      href={ADSTERRA_KEYS.DIRECT_LINK}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16181f] hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-300 hover:text-white transition-colors ${className}`}
    >
      <span>Recommended Link</span>
      <ExternalLink size={12} className="text-gray-400" />
    </a>
  );
}

/**
 * In-feed ad block styled to sit cleanly between movie/series/anime/channel cards.
 * Uses the 160x300 skyscraper for portrait cards and 300x250 rectangle for wide cards.
 */
export function AdsterraCardTile({ variant = 'poster', isGrid = false, className = '' }) {
  const { shouldShowAds, isLoading } = useShouldShowAds();
  if (isLoading || !shouldShowAds) return null;

  if (variant === 'wide') {
    return (
      <div
        className={`rounded-xl overflow-hidden bg-[#16181f] border border-white/10 flex flex-col items-center justify-center ${className}`}
      >
        <div className="w-full flex items-center justify-center overflow-hidden">
          <AdsterraIframeBanner
            unitKey={ADSTERRA_KEYS.RECTANGLE_300x250}
            width={300}
            height={250}
            allowUpscale={true}
            maxScale={1.8}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative ${
        isGrid ? 'w-full' : 'w-[130px] sm:w-[160px] md:w-[190px] lg:w-[210px]'
      } shrink-0 h-full p-2 ${className}`}
    >
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#16181f] border border-white/10 flex items-center justify-center">
        <AdsterraIframeBanner
          unitKey={ADSTERRA_KEYS.SKYSCRAPER_160x300}
          width={160}
          height={300}
          allowUpscale={false}
        />
      </div>
    </div>
  );
}
