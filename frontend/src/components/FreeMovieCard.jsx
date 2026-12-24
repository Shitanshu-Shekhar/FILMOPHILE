import { memo, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Star, ShieldCheck, Clock, Film, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatRuntime } from '../utils/formatters';

const LANG_LABELS = {
  hi: 'Hindi',
  en: 'English',
  es: 'Spanish',
  zh: 'Chinese',
};

const FreeMovieCardInner = ({ movie, fluid = false }) => {
  // Ordered fallback chain so every movie card always displays a crisp, loaded image
  const candidates = useMemo(() => {
    const list = [];
    if (movie.posterUrl) list.push(movie.posterUrl);
    if (movie.thumbnailUrl && !list.includes(movie.thumbnailUrl)) list.push(movie.thumbnailUrl);
    if (movie.youtubeVideoId) {
      const hq = `https://i.ytimg.com/vi/${movie.youtubeVideoId}/hqdefault.jpg`;
      if (!list.includes(hq)) list.push(hq);
    }
    return list;
  }, [movie.posterUrl, movie.thumbnailUrl, movie.youtubeVideoId]);

  const [imgIdx, setImgIdx] = useState(0);
  const artwork = candidates[imgIdx] || null;

  const runtimeLabel = formatRuntime(movie.runtime || movie.youtubeDurationMinutes);
  const isVerifiedFree = Boolean(movie.isFree && movie.isRightsVerified && movie.isApproved);
  const isOtt = movie.sourceType === 'ott' && movie.watchUrl;
  const platformName = movie.platform || movie.channelName || 'Verified Source';
  const langLabel =
    LANG_LABELS[movie.language] ||
    LANG_LABELS[movie.originalLanguage] ||
    (movie.language ? movie.language.toUpperCase() : '');
  const primaryGenre = Array.isArray(movie.genre) && movie.genre.length > 0 ? movie.genre[0] : '';
  const hasImdb = Number(movie.imdbRating) > 0;
  const displayRating = hasImdb ? Number(movie.imdbRating).toFixed(1) : movie.rating > 0 ? Number(movie.rating).toFixed(1) : null;
  const ratingSource = hasImdb ? 'IMDb' : 'TMDB';
  const isAdSupported = movie.availabilityType === 'free_with_ads';

  const Wrapper = isOtt ? 'a' : Link;
  const wrapperRest = isOtt
    ? { href: movie.watchUrl, target: '_blank', rel: 'noopener noreferrer' }
    : { to: `/watch/${movie._id || movie.youtubeVideoId}` };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={fluid ? 'w-full min-w-0 flex flex-col' : 'shrink-0 w-[188px] sm:w-[212px] md:w-[228px] flex flex-col'}
    >
      <Wrapper {...wrapperRest} className="group block focus:outline-none flex-1">
        <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-cinema-elevated border border-cinema-border shadow-poster">
          {artwork ? (
            <img
              src={artwork}
              alt={movie.title}
              width={342}
              height={513}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => {
                if (imgIdx < candidates.length - 1) setImgIdx((i) => i + 1);
                else setImgIdx(candidates.length);
              }}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-cinema-muted">
              <Film className="w-7 h-7 mb-2 opacity-50" />
              <span className="text-xs leading-snug">{movie.title}</span>
            </div>
          )}

          {/* Hover Play Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-4">
            <div className="w-12 h-12 rounded-full bg-cinema-gold text-[#0e0d0b] flex items-center justify-center shadow-poster transform scale-90 group-hover:scale-100 transition-transform">
              {isOtt ? <ExternalLink className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </div>
            <span className="mt-2.5 text-xs font-semibold text-[#F5F1E8] tracking-wide">
              Watch Now
            </span>
            <span className="mt-1 text-[10px] text-[#F5F1E8]/75 truncate max-w-full">
              {platformName}
            </span>
          </div>

          {/* Strictly show FREE / FREE WITH ADS badge ONLY on verified, approved free movies */}
          {isVerifiedFree && (
            <span
              className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[9px] font-bold tracking-wider shadow ${
                isAdSupported
                  ? 'bg-emerald-700/95 text-white border border-emerald-300/30'
                  : 'bg-emerald-600 text-white'
              }`}
              title={isAdSupported ? 'Verified Free with Ads' : 'Verified Free to Watch'}
            >
              {isAdSupported ? 'FREE • ADS' : 'FREE'}
            </span>
          )}

          {/* Verified Rating Pill */}
          {displayRating && (
            <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/80 border border-white/15 text-[10px] text-[#F5F1E8] font-medium inline-flex items-center gap-1">
              <Star className="w-2.5 h-2.5 text-cinema-gold fill-cinema-gold" />
              {displayRating}
              <span className="text-[8px] text-[#F5F1E8]/65">{ratingSource}</span>
            </span>
          )}

          {/* Bottom gradient platform bar */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2.5 pt-6 pb-2 flex items-center justify-between gap-1">
            <span className="text-[10px] text-[#F5F1E8]/90 font-medium truncate inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">{platformName}</span>
            </span>
            {langLabel && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/15 text-[#F5F1E8] shrink-0">
                {langLabel}
              </span>
            )}
          </div>
        </div>

        <div className="pt-2.5 space-y-1">
          <h4 className="text-sm font-medium text-cinema-ink truncate group-hover:text-cinema-gold transition-colors">
            {movie.title}
          </h4>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-cinema-muted">
            {movie.releaseYear && <span>{movie.releaseYear}</span>}
            {primaryGenre && (
              <>
                <span className="opacity-40">•</span>
                <span className="truncate max-w-[90px]">{primaryGenre}</span>
              </>
            )}
            {runtimeLabel && (
              <>
                <span className="opacity-40">•</span>
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" /> {runtimeLabel}
                </span>
              </>
            )}
          </div>
        </div>
      </Wrapper>

      {/* Explicit Watch Now button for OTT-grade usability on touch & desktop */}
      <Wrapper
        {...wrapperRest}
        className="mt-2 py-1.5 px-3 rounded-full border border-cinema-border hover:border-cinema-gold hover:bg-cinema-gold/10 text-[11px] font-medium text-cinema-ink hover:text-cinema-gold transition-colors inline-flex items-center justify-center gap-1.5"
      >
        {isOtt ? <ExternalLink className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
        <span>Watch Now</span>
      </Wrapper>
    </motion.div>
  );
};

export const FreeMovieCard = memo(FreeMovieCardInner);
