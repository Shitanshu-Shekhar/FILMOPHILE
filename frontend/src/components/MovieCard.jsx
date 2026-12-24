import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Star, Film, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import { getPosterUrl } from '../utils/image';
import { useWatchlist } from '../context/WatchlistContext';
import { useTrailer } from '../context/TrailerContext';

const MovieCardInner = ({ movie, matchScore, explanation, moodTag, fluid = false }) => {
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const { openTrailer } = useTrailer();
  const poster = getPosterUrl(movie, 'w342');
  const [imgFailed, setImgFailed] = useState(false);
  const saved = isInWatchlist(movie.tmdbId);
  const year = movie.releaseYear || (movie.releaseDate ? movie.releaseDate.slice(0, 4) : null);
  const primaryGenre = movie.genres?.[0];

  const handleBookmark = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWatchlist(movie);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={fluid ? 'w-full min-w-0' : 'shrink-0 w-[160px] sm:w-[190px] md:w-[205px]'}
    >
      <Link to={`/movie/${movie.tmdbId}`} className="group block focus:outline-none">
        <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden bg-cinema-elevated border border-cinema-border/70 shadow-poster">
          {poster && !imgFailed ? (
            <img
              src={poster}
              alt={movie.title}
              width={342}
              height={513}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-cinema-muted">
              <Film className="w-7 h-7 mb-2 opacity-50" />
              <span className="text-xs leading-snug">{movie.title}</span>
            </div>
          )}

          {/* Subtle bottom vignette on hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3.5">
            {movie.overview && (
              <p className="text-[11px] leading-relaxed text-[#F5F1E8]/90 line-clamp-3 mb-2">
                {movie.overview}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 text-[11px] text-cinema-gold font-medium">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openTrailer(movie);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cinema-gold text-[#0e0d0b] font-semibold hover:opacity-90 transition-opacity"
              >
                <Play className="w-2.5 h-2.5 fill-current" /> Trailer
              </button>
              <span>Details →</span>
            </div>
          </div>

          {/* Match score badge for AI picks */}
          {matchScore && (
            <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 border border-cinema-gold/50 text-[10px] font-semibold tracking-wide text-cinema-gold">
              {matchScore}% Match
            </div>
          )}

          {/* Watchlist button */}
          <button
            onClick={handleBookmark}
            aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
              saved
                ? 'bg-cinema-gold text-[#0e0d0b]'
                : 'bg-black/65 text-[#F5F1E8] hover:bg-black/90 border border-white/15'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="pt-2.5 space-y-1">
          <h4 className="text-sm font-medium text-cinema-ink truncate group-hover:text-cinema-gold transition-colors">
            {movie.title}
          </h4>
          <div className="flex items-center gap-2 text-[11px] text-cinema-muted">
            {year && <span>{year}</span>}
            {year && movie.rating > 0 && <span className="opacity-40">•</span>}
            {movie.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-cinema-ink/90">
                <Star className="w-3 h-3 text-cinema-gold fill-cinema-gold" />
                {Number(movie.rating).toFixed(1)}
                <span className="text-[10px] text-cinema-muted">{movie.ratingSource || 'TMDB'}</span>
              </span>
            )}
          </div>
          {primaryGenre && (
            <p className="text-[11px] text-cinema-muted truncate">{moodTag || primaryGenre}</p>
          )}
          {explanation && (
            <p className="text-xs text-cinema-muted leading-relaxed pt-1 line-clamp-3">
              {explanation}
            </p>
          )}
        </div>
      </Link>
    </motion.div>
  );
};

export const MovieCard = memo(MovieCardInner);
