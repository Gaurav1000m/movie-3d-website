import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Maximize, Minimize, Smartphone } from 'lucide-react';

export default function HlsPlayer({ src, poster, autoPlay = true, className = "", onError, isLive = true, hasBackup = false }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const onErrorRef = useRef(onError);
  const retryCount = useRef(0);
  const loadTimeoutRef = useRef(null);
  const manifestReloadRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOrientationLocked, setIsOrientationLocked] = useState(false);
  const [showControls, setShowControls] = useState(true);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  // Screen orientation handling for mobile
  const lockOrientation = async () => {
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
        setIsOrientationLocked(true);
      }
    } catch (err) {
      console.log('Orientation lock not supported:', err);
    }
  };

  const unlockOrientation = async () => {
    try {
      if (screen.orientation && screen.orientation.unlock) {
        await screen.orientation.unlock();
        setIsOrientationLocked(false);
      }
    } catch (err) {
      console.log('Orientation unlock not supported:', err);
    }
  };

  const toggleFullscreen = async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      if (!document.fullscreenElement) {
        await video.requestFullscreen();
        await lockOrientation();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        await unlockOrientation();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.log('Fullscreen error:', err);
    }
  };

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) {
        unlockOrientation();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const initPlayer = () => {
      // Clean up previous HLS instance if any
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      // Clear any existing timeouts
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
      if (manifestReloadRef.current) {
        clearInterval(manifestReloadRef.current);
      }

      // Reset retry count on new source
      retryCount.current = 0;

      if (Hls.isSupported()) {
        // Smooth, fluent HLS configuration optimized for Live TV playback
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          startLevel: -1,
          // Generous buffer prevents stuttering on fluctuating networks
          maxBufferLength: isLive ? 30 : 45,
          maxMaxBufferLength: isLive ? 60 : 90,
          backBufferLength: 30,
          maxBufferSize: 60 * 1000 * 1000,
          maxBufferHole: 0.5,
          highBufferWatchdogPeriod: 2,
          // Keep live edge steady without jumping or reloading constantly
          liveSyncDurationCount: 3,
          liveMaxLatencyDurationCount: 10,
          fragLoadingTimeOut: 15000,
          manifestLoadingTimeOut: 10000,
          levelLoadingTimeOut: 10000,
          fragLoadingMaxRetry: 3,
          manifestLoadingMaxRetry: 2,
          levelLoadingMaxRetry: 2,
          backBufferLength: isLive ? 30 : 90,
          
          // Live sync settings - critical for continuous streaming
          liveSyncDurationCount: 3,
          liveMaxLatencyDurationCount: 10,
          liveDurationInfinity: true,
          
          // Better error recovery
          highBufferWatchdogPeriod: 1,
          nudgeOffset: 0.1,
          nudgeMaxOffset: 1,
          maxFragLookUpTolerance: 0.5,
          
          // Enable worker for better performance
          enableWorker: true,
          
          // Manifest loading - critical for live streams
          manifestLoadingTimeOut: 20000,
          manifestLoadingMaxRetry: 5,
          manifestLoadingRetryDelay: 1000,
          
          // Level/Fragment loading
          levelLoadingTimeOut: 20000,
          levelLoadingMaxRetry: 5,
          fragLoadingTimeOut: 20000,
          fragLoadingMaxRetry: 5,
          
          debug: false,
        });

        hlsRef.current = hls;

        hls.loadSource(src);
        hls.attachMedia(video);
        
        // Force live tracking
        if (isLive) {
          hls.config.liveBackBufferLength = 0;
        }
        
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (autoPlay) {
            video.play().catch(() => {});
          }
        });

        // Handle level switching for better quality adaptation
        hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
          console.log('Quality level switched to:', data.level);
        });

        hls.on(Hls.Events.ERROR, (event, data) => {
          console.log('HLS Error:', data.type, data.details, 'Fatal:', data.fatal);
          
          if (data.fatal) {
            const httpStatus = data.response?.code;
            const isDeadHttp = [400, 401, 403, 404, 410, 451, 502, 503].includes(httpStatus);
            const maxNetRetries = hasBackup ? (isDeadHttp ? 0 : 1) : 2;
            const maxMediaRetries = hasBackup ? 1 : 2;

            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                if (retryCount.current < maxNetRetries) {
                   retryCount.current += 1;
                   if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
                   const delay = Math.min(800 * retryCount.current, 2000);
                   loadTimeoutRef.current = setTimeout(() => {
                     if (hlsRef.current) hlsRef.current.startLoad();
                   }, delay);
                } else {
                   hls.destroy();
                   if (onErrorRef.current) onErrorRef.current({ ...data, retriesExhausted: true });
                }
                break;
                
              case Hls.ErrorTypes.MEDIA_ERROR:
                if (retryCount.current < maxMediaRetries) {
                  retryCount.current += 1;
                  hls.recoverMediaError();
                } else {
                  hls.destroy();
                  if (onErrorRef.current) onErrorRef.current({ ...data, retriesExhausted: true });
                }
                break;
                
              default:
                hls.destroy();
                if (onErrorRef.current) onErrorRef.current(data);
                break;
            }
          } else if (data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR && video.paused === false) {
            // Gently recover from brief buffer stall without resetting the manifest
            hls.recoverMediaError();
          }
        });

      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Native HLS support (Safari)
        video.src = src;
        video.addEventListener('loadedmetadata', () => {
          if (autoPlay) {
            video.play().catch(e => console.log("Auto-play prevented", e));
          }
        });
        video.addEventListener('error', (e) => {
          if (onError) onError(e);
        });
      } else {
        console.error("HLS is not supported in this browser.");
        if (onError) onError("HLS Not Supported");
      }
    };

    initPlayer();

    return () => {
      // Clear all timeouts and intervals
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
      if (manifestReloadRef.current) {
        clearInterval(manifestReloadRef.current);
      }
      
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      
      // Unlock orientation on unmount
      unlockOrientation();
    };
  }, [src, autoPlay, isLive, hasBackup]);

  return (
    <div className="relative w-full h-full group">
      <video
        ref={videoRef}
        className={`w-full h-full object-contain bg-black ${className}`}
        controls
        playsInline
        poster={poster}
        preload="auto"
      />
      
      {/* Custom Controls Overlay */}
      <div 
        className={`absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'} group-hover:opacity-100`}
        onMouseEnter={() => setShowControls(true)}
        onMouseLeave={() => setShowControls(false)}
      >
        <div className="flex items-center justify-end gap-2">
          {/* Orientation Lock Button (Mobile) */}
          <button
            onClick={isOrientationLocked ? unlockOrientation : lockOrientation}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-lg text-white transition-colors md:hidden"
            title={isOrientationLocked ? "Unlock Rotation" : "Lock to Landscape"}
          >
            <Smartphone size={18} className={isOrientationLocked ? 'text-green-400' : ''} />
          </button>
          
          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-lg text-white transition-colors"
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>
      
      {/* Live Indicator */}
      {isLive && (
        <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600/90 px-3 py-1 rounded-full text-white text-xs font-bold">
          <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
          LIVE
        </div>
      )}
    </div>
  );
}

