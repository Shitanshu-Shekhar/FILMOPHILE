import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ExternalLink, Layers, Tv } from 'lucide-react';
import { motion } from 'framer-motion';
import { safeExternalUrl } from '../utils/formatters';
import { getPosterUrl } from '../utils/image';

const SeriesCardInner = ({ series, fluid = false }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const poster = getPosterUrl(series, 'w342');
  const provider = series.primaryProvider || series.providers?.[0] || null;
  const watchUrl = safeExternalUrl(provider?.officialUrl);
  const seasonLabel = series.numberOfSeasons
    ? `${series.numberOfSeasons} Season${series.numberOfSeasons > 1 ? 's' : ''}`
    : null;

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={fluid ? 'w-full min-w-0 flex flex-col' : 'shrink-0 w-[195px] sm:w-[215px] md:w-[230px] flex flex-col'}
    >
      <Link to={`/series/${series.tvId}`} className="group block focus:outline-none">
        <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-cinema-elevated border border-cinema-border shadow-poster">
          {poster && !imgFailed ? (
            <img
              src={poster}
              alt={series.title}
              width={342}
              height={513}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-cinema-muted">
              <Tv className="w-7 h-7 mb-2 opacity-50" />
              <span className="text-xs leading-snug">{series.title}</span>
            </div>
          )}

          {/* Hover Overview */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3.5">
            {series.overview && (
              <p className="text-[11px] leading-relaxed text-[#F5F1E8]/90 line-clamp-3 mb-1.5">
                {series.overview}
              </p>
            )}
            <span className="text-[11px] text-cinema-gold font-medium">
              View seasons &amp; episodes →
            </span>
          </div>

          {/* Verified OTT Platform Logo Badge (strictly from TMDB Watch Providers IN) */}
          {provider?.logoUrl && (
            <div
              title={`Available on ${provider.providerName} (TMDB Watch Providers)`}
              className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pr-2 rounded-md bg-black/80 backdrop-blur-sm border border-white/15 overflow-hidden shadow"
            >
              <img
                src={provider.logoUrl}
                alt={provider.providerName}
                className="w-7 h-7 object-cover"
              />
              <span className="text-[10px] font-medium text-[#F5F1E8] max-w-[90px] truncate">
                {provider.providerName.replace('Amazon ', '')}
              </span>
            </div>
          )}

          {/* Season Count Pill */}
          {seasonLabel && (
            <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-black/80 border border-cinema-gold/40 text-[10px] font-medium text-cinema-gold inline-flex items-center gap-1">
              <Layers className="w-2.5 h-2.5" /> {seasonLabel}
            </span>
          )}
        </div>
      </Link>

      <div className="pt-2.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <Link
            to={`/series/${series.tvId}`}
            className="block text-sm font-medium text-cinema-ink truncate hover:text-cinema-gold transition-colors"
          >
            {series.title}
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-cinema-muted">
            {series.releaseYear && <span>{series.releaseYear}</span>}
            {series.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-cinema-ink/90">
                <Star className="w-3 h-3 text-cinema-gold fill-cinema-gold" />
                {Number(series.rating).toFixed(1)}
                <span className="text-[10px] text-cinema-muted">TMDB</span>
              </span>
            )}
          </div>
          {series.genres?.[0] && (
            <p className="text-[11px] text-cinema-muted truncate">
              {series.genres.slice(0, 2).join(' • ')}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            to={`/series/${series.tvId}`}
            className="btn-secondary flex-1 py-1.5 rounded-full text-[11px] text-center truncate"
          >
            View Details
          </Link>
          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary flex-1 py-1.5 rounded-full text-[11px] inline-flex items-center justify-center gap-1 truncate"
            >
              Watch Now <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export const SeriesCard = memo(SeriesCardInner);
