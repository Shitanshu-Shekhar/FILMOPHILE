import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Star, Clock, Play, ExternalLink, ShieldCheck, Bookmark } from 'lucide-react';
import { motion } from 'framer-motion';
import { moviesApi } from '../services/moviesApi';
import { useWatchlist } from '../context/WatchlistContext';
import { useTrailer } from '../context/TrailerContext';
import { formatRuntime, safeExternalUrl } from '../utils/formatters';

export const DeveloperPicksSection = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const { openTrailer } = useTrailer();

  useEffect(() => {
    moviesApi
      .developerPicks()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <section className="my-16">
        <div className="h-[520px] rounded-3xl skeleton" />
      </section>
    );
  }

  if (!data?.movies?.length) return null;

  const { meta, movies } = data;
  const collagePosters = movies.filter((m) => m.posterUrl).slice(0, 8);

  return (
    <section className="relative my-16 sm:my-20 rounded-3xl overflow-hidden border border-cinema-gold/30 bg-[#0A0A0C] shadow-poster">
      {/* Dynamic Ranbir Kapoor Movie Collage Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-20">
        <div className="grid grid-cols-4 gap-3 -rotate-6 scale-125 -translate-y-8">
          {collagePosters.map((m) => (
            <div key={`bg-${m.tmdbId}`} className="aspect-[2/3] rounded-lg overflow-hidden">
              <img
                src={m.backdropUrl || m.posterUrl}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Rich Obsidian & Warm Champagne Scrims */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A0A0C]/95 via-[#0A0A0C]/90 to-[#0A0A0C]" />
      <div
        className="pointer-events-none absolute -top-32 right-0 w-[480px] h-[480px] rounded-full blur-[130px] opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(201,169,110,0.45) 0%, transparent 70%)' }}
      />
      <div className="pointer-events-none absolute inset-0 film-grain" />

      <div className="relative z-10 p-6 sm:p-9 lg:p-12 space-y-9">
        {/* Header / Personal Branding */}
        <header className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C9A96E]/15 border border-[#C9A96E]/55 text-[11px] uppercase tracking-[0.2em] text-[#E2C58A] font-semibold">
            <Award className="w-3.5 h-3.5" />
            {meta.badge} • {meta.subtitle}
          </div>

          <h2 className="font-serif text-3xl sm:text-5xl text-[#F5F1E8] leading-[1.05]">
            {meta.title}
          </h2>

          <p className="font-serif italic text-lg sm:text-xl text-[#F5F1E8]/80 leading-relaxed max-w-2xl">
            &ldquo;{meta.quote}&rdquo;
          </p>
        </header>

        {/* 8-Film Curated Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {movies.map((movie, idx) => {
            const isFree = Boolean(movie.freeYoutube?.isVerifiedFree);
            const ottUrl = safeExternalUrl(movie.ott?.officialUrl);
            const saved = isInWatchlist(movie.tmdbId);

            return (
              <motion.article
                key={movie.tmdbId}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: idx * 0.04 }}
                className="group rounded-2xl overflow-hidden bg-[#131317] border border-white/10 hover:border-[#C9A96E]/60 transition-all duration-300 flex flex-col shadow-poster"
              >
                <Link to={`/movie/${movie.tmdbId}`} className="relative aspect-[2/3] overflow-hidden bg-[#19191f] block">
                  {movie.posterUrl && (
                    <img
                      src={movie.posterUrl}
                      alt={movie.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />

                  {/* Gold Developer's Choice Badge */}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-sm border border-[#C9A96E]/60 text-[10px] font-semibold tracking-wider text-[#E2C58A] inline-flex items-center gap-1">
                    <Award className="w-2.5 h-2.5" /> Developer&apos;s Choice
                  </span>

                  {/* Emerald FREE badge ONLY when legally verified free on official YouTube in India */}
                  {isFree && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold tracking-wider shadow">
                      FREE
                    </span>
                  )}

                  {/* Watchlist Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleWatchlist({
                        tmdbId: movie.tmdbId,
                        title: movie.title,
                        posterPath: movie.posterPath,
                        releaseDate: movie.releaseDate,
                        genres: movie.genres,
                        rating: movie.rating,
                        language: movie.language,
                        industry: movie.industry,
                      });
                    }}
                    aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}
                    className={`absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      saved
                        ? 'bg-[#C9A96E] text-[#0e0d0b]'
                        : 'bg-black/70 text-[#F5F1E8] border border-white/20 hover:border-[#C9A96E]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                  </button>

                  {/* OTT Logo Pill when available */}
                  {!isFree && movie.ott?.logoUrl && (
                    <div
                      title={`Available on ${movie.ott.providerName}`}
                      className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 pr-2 rounded-md bg-black/80 backdrop-blur-sm border border-white/15 overflow-hidden"
                    >
                      <img src={movie.ott.logoUrl} alt={movie.ott.providerName} className="w-6 h-6 object-cover" />
                      <span className="text-[10px] text-[#F5F1E8] truncate max-w-[95px]">
                        {movie.ott.providerName.replace('Amazon ', '')}
                      </span>
                    </div>
                  )}
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <Link
                      to={`/movie/${movie.tmdbId}`}
                      className="block font-serif text-2xl leading-tight text-[#F5F1E8] group-hover:text-[#E2C58A] transition-colors truncate"
                    >
                      {movie.title}
                    </Link>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#F5F1E8]/70">
                      {movie.releaseYear && <span>{movie.releaseYear}</span>}
                      {movie.runtime && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#C9A96E]" /> {formatRuntime(movie.runtime)}
                        </span>
                      )}
                      {movie.rating > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#F5F1E8]">
                          <Star className="w-3 h-3 text-[#C9A96E] fill-[#C9A96E]" />
                          {Number(movie.rating).toFixed(1)}
                          {movie.imdbRating ? ` • IMDb ${movie.imdbRating.toFixed(1)}` : ' TMDB'}
                        </span>
                      )}
                    </div>

                    {movie.genres?.length > 0 && (
                      <p className="text-[11px] text-[#C9A96E]/85 truncate">
                        {movie.genres.slice(0, 3).join(' • ')}
                      </p>
                    )}

                    {movie.overview && (
                      <p className="text-xs text-[#F5F1E8]/65 line-clamp-2 leading-relaxed pt-0.5">
                        {movie.overview}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => openTrailer(movie)}
                      className="w-full py-2 rounded-full border border-[#C9A96E]/60 bg-[#C9A96E]/15 text-[#E2C58A] hover:bg-[#C9A96E] hover:text-[#0e0d0b] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Watch Official Trailer
                    </button>

                    {isFree ? (
                      <Link
                        to={`/watch/${movie.freeYoutube.freeMovieId}`}
                        className="w-full py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Watch Free on YouTube
                      </Link>
                    ) : ottUrl ? (
                      <a
                        href={ottUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary w-full py-2 rounded-full text-xs inline-flex items-center justify-center gap-1.5"
                      >
                        Explore OTT ({movie.ott.providerName.replace('Amazon ', '')})
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}

                    <Link
                      to={`/movie/${movie.tmdbId}`}
                      className="w-full py-2 rounded-full border border-white/20 text-[#F5F1E8] hover:border-[#C9A96E] hover:text-[#E2C58A] text-xs font-medium text-center block transition-colors"
                    >
                      View Details
                    </Link>

                    {isFree && (
                      <p className="text-[10px] text-emerald-400/90 text-center inline-flex items-center justify-center gap-1 w-full">
                        <ShieldCheck className="w-3 h-3" /> Verified on {movie.freeYoutube.channelName}
                      </p>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
