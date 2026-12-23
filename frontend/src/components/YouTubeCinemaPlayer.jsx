import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, AlertTriangle, PlayCircle, ShieldCheck } from 'lucide-react';

let ytApiPromise = null;

const loadYouTubeIframeApi = () => {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve(window.YT);
    };
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.body.appendChild(script);
    }
  });
  return ytApiPromise;
};

/**
 * Official YouTube IFrame Player API wrapper.
 * Never bypasses YouTube playback restrictions; gracefully falls back to "Open on YouTube".
 */
export const YouTubeCinemaPlayer = ({ movie }) => {
  const containerRef = useRef(null);
  const playerMountRef = useRef(null);
  const playerInstanceRef = useRef(null);
  const [playerError, setPlayerError] = useState(null);

  const videoId = movie?.youtubeVideoId;
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  const canAttemptEmbed =
    movie &&
    movie.embeddable !== false &&
    movie.availabilityStatus === 'available' &&
    movie.availableInIndia !== false;

  useEffect(() => {
    setPlayerError(null);
    if (!canAttemptEmbed || !videoId || !playerMountRef.current) return undefined;

    let cancelled = false;
    loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !playerMountRef.current) return;
      try {
        playerInstanceRef.current?.destroy?.();
      } catch {
        // ignore cleanup
      }

      playerInstanceRef.current = new YT.Player(playerMountRef.current, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 0,
          rel: 0,
          modestbranding: 1,
          fs: 1,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onError: (event) => {
            const code = event?.data;
            if (code === 101 || code === 150) {
              setPlayerError({
                title: 'Embedding Disabled by Rights Holder',
                message: 'The official uploader allows playback directly on YouTube rather than inside embedded players.',
              });
            } else if (code === 100) {
              setPlayerError({
                title: 'Video Unavailable or Removed',
                message: 'This video may have been deleted or set to private on YouTube.',
              });
            } else {
              setPlayerError({
                title: 'Playback Restricted',
                message: 'YouTube could not play this video in the embedded player. Try opening it directly on YouTube.',
              });
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      try {
        playerInstanceRef.current?.destroy?.();
      } catch {
        // ignore cleanup
      }
      playerInstanceRef.current = null;
    };
  }, [canAttemptEmbed, videoId]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      el.requestFullscreen?.();
    }
  };

  if (!canAttemptEmbed || playerError) {
    let title = playerError?.title || 'Watch on YouTube';
    let message =
      playerError?.message ||
      'This verified movie requires direct playback on YouTube.';

    if (!playerError) {
      if (movie?.availabilityStatus === 'region_blocked' || movie?.availableInIndia === false) {
        title = 'Region Restricted in India';
        message = 'This movie is currently restricted in India by the rights holder. FILMOPHILE never bypasses regional restrictions.';
      } else if (movie?.availabilityStatus === 'private') {
        title = 'Video Marked Private';
        message = 'The uploader has set this video to private. It is no longer publicly streamable.';
      } else if (movie?.availabilityStatus === 'deleted') {
        title = 'Video No Longer Available';
        message = 'This video has been removed from YouTube.';
      } else if (movie?.embeddable === false || movie?.availabilityStatus === 'embed_disabled') {
        title = 'Embedding Disabled by Rights Holder';
        message = 'This verified free movie is still available—click below to watch it legally directly on YouTube.';
      }
    }

    return (
      <div className="aspect-video w-full rounded-2xl overflow-hidden border border-cinema-border bg-[#0C0C10] relative flex items-center justify-center p-6 sm:p-10 text-center">
        {(movie?.backdropUrl || movie?.thumbnailUrl) && (
          <img
            src={movie.backdropUrl || movie.thumbnailUrl}
            alt={movie.title}
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-sm"
          />
        )}
        <div className="relative z-10 max-w-md space-y-4">
          <div className="w-14 h-14 rounded-full bg-cinema-gold/15 border border-cinema-gold/40 flex items-center justify-center mx-auto">
            {movie?.embeddable === false ? (
              <PlayCircle className="w-7 h-7 text-cinema-gold" />
            ) : (
              <AlertTriangle className="w-7 h-7 text-cinema-gold" />
            )}
          </div>
          <h3 className="font-serif text-3xl text-[#F5F1E8]">{title}</h3>
          <p className="text-sm text-[#F5F1E8]/75 leading-relaxed">{message}</p>
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary px-6 py-3 rounded-full text-sm inline-flex items-center gap-2"
          >
            Open on YouTube <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        className="relative aspect-video w-full rounded-2xl overflow-hidden border border-cinema-border bg-black shadow-poster"
      >
        <div ref={playerMountRef} className="w-full h-full" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-cinema-muted px-1">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          Streaming legally via official YouTube player • Channel:{' '}
          <strong className="text-cinema-ink">{movie.channelName}</strong>
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center gap-1 hover:text-cinema-gold transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
          </button>
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-cinema-gold hover:underline"
          >
            Open on YouTube <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
