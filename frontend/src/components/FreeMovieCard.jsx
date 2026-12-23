import { Link } from 'react-router-dom';
import { Play, Star, ShieldCheck, Clock, Film } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatRuntime } from '../utils/formatters';

export const FreeMovieCard = ({ movie, fluid = false }) => {
  const artwork = movie.posterUrl || movie.thumbnailUrl;
  const runtimeLabel = formatRuntime(movie.runtime || movie.youtubeDurationMinutes);
  const isVerifiedFree = Boolean(movie.isFree && movie.isRightsVerified && movie.isApproved);

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={fluid ? 'w-full min-w-0' : 'shrink-0 w-[180px] sm:w-[205px] md:w-[220px]'}
    >
      <Link to={`/watch/${movie._id || movie.youtubeVideoId}`} className="group block focus:outline-none">
        <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-cinema-elevated border border-cinema-border shadow-poster">
          {artwork ? (
            <img
              src={artwork}
              alt={movie.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-cinema-muted">
              <Film className="w-7 h-7 mb-2 opacity-50" />
              <span className="text-xs leading-snug">{movie.title}</span>
            </div>
          )}

          {/* Hover Play Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-4">
            <div className="w-12 h-12 rounded-full bg-cinema-gold text-[#0e0d0b] flex items-center justify-center shadow-poster transform scale-90 group-hover:scale-100 transition-transform">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </div>
            <span className="mt-2.5 text-xs font-semibold text-[#F5F1E8] tracking-wide">
              Watch Now
            </span>
            {movie.channelName && (
              <span className="mt-1 text-[10px] text-[#F5F1E8]/70 truncate max-w-full">
                {movie.channelName}
              </span>
            )}
          </div>

          {/* Strictly show FREE badge ONLY on verified, approved free movies */}
          {isVerifiedFree && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold tracking-wider shadow">
              FREE
            </span>
          )}

          {movie.embeddable === false && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/80 border border-white/15 text-[9px] text-[#F5F1E8]">
              YouTube
            </span>
          )}
        </div>

        <div className="pt-2.5 space-y-1">
          <h4 className="text-sm font-medium text-cinema-ink truncate group-hover:text-cinema-gold transition-colors">
            {movie.title}
          </h4>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-cinema-muted">
            {movie.releaseYear && <span>{movie.releaseYear}</span>}
            {movie.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-cinema-ink/90">
                <Star className="w-3 h-3 text-cinema-gold fill-cinema-gold" />
                {Number(movie.rating).toFixed(1)}
              </span>
            )}
            {runtimeLabel && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {runtimeLabel}
              </span>
            )}
          </div>
          <p className="text-[11px] text-cinema-muted truncate inline-flex items-center gap-1 max-w-full">
            <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
            <span className="truncate">{movie.channelName}</span>
          </p>
        </div>
      </Link>
    </motion.div>
  );
};
