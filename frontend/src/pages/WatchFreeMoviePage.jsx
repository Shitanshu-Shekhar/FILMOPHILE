import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock, Calendar, Globe, ShieldCheck, ExternalLink, Bookmark } from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { YouTubeCinemaPlayer } from '../components/YouTubeCinemaPlayer';
import { FreeMovieCard } from '../components/FreeMovieCard';
import { FeedbackButtons } from '../components/FeedbackButtons';
import { useWatchlist } from '../context/WatchlistContext';
import { formatDate, formatLanguage, formatRuntime } from '../utils/formatters';

export const WatchFreeMoviePage = () => {
  const { id } = useParams();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLoading(true);
    setError(null);
    freeMoviesApi
      .byId(id)
      .then((res) => {
        setData(res);
        // Background silent availability verification (throttled server-side to protect quota)
        freeMoviesApi.verifyAvailability(res.movie._id).then((check) => {
          if (check.rechecked && check.data) {
            setData((prev) => (prev ? { ...prev, movie: check.data } : prev));
          }
        }).catch(() => {});
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="aspect-video w-full rounded-2xl skeleton" />
        <div className="h-9 w-80 skeleton rounded" />
      </div>
    );
  }

  if (error || !data?.movie) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-4xl text-cinema-ink">Movie Unavailable</h1>
        <p className="text-sm text-cinema-muted">
          {error?.message || 'This verified free movie listing could not be found or is no longer approved.'}
        </p>
        <Link to="/free-movies" className="btn-primary px-6 py-2.5 rounded-full text-sm inline-block">
          Browse Free Movies
        </Link>
      </div>
    );
  }

  const { movie, tmdbDetails, related, youtubeUrl } = data;
  const saved = isInWatchlist(movie.tmdbId);
  const poster = tmdbDetails?.posterUrl || movie.posterUrl || movie.thumbnailUrl;
  const overview = tmdbDetails?.overview || movie.overview || movie.description;
  const runtime = tmdbDetails?.runtime || movie.runtime || movie.youtubeDurationMinutes;
  const rating = tmdbDetails?.rating || movie.rating || 0;
  const genres = tmdbDetails?.genres?.length ? tmdbDetails.genres : movie.genre || [];

  const watchlistPayload = {
    tmdbId: movie.tmdbId,
    title: movie.title,
    posterPath: tmdbDetails?.posterPath || null,
    releaseDate: tmdbDetails?.releaseDate || movie.releaseDate || '',
    genres,
    rating,
    language: movie.language,
    industry: movie.industry,
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/free-movies"
          className="inline-flex items-center gap-2 text-xs text-cinema-muted hover:text-cinema-gold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Watch Free Movies
        </Link>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold tracking-wider">
            FREE • VERIFIED
          </span>
          <span className="text-[11px] text-cinema-muted">
            Verified {formatDate(movie.lastVerifiedAt)}
          </span>
        </div>
      </div>

      {/* Cinema Player */}
      <YouTubeCinemaPlayer movie={movie} />

      {/* Movie Details */}
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6">
            {poster && (
              <div className="w-36 sm:w-44 shrink-0 rounded-lg overflow-hidden border border-cinema-border shadow-poster bg-cinema-elevated">
                <img src={poster} alt={movie.title} className="w-full h-auto object-cover" />
              </div>
            )}
            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-cinema-gold font-semibold">
                <span>{movie.industry}</span>
                {genres.length > 0 && <span>• {genres.join(' / ')}</span>}
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl text-cinema-ink leading-tight">
                {movie.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-cinema-muted">
                {movie.releaseYear && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-cinema-gold" /> {movie.releaseYear}
                  </span>
                )}
                {runtime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cinema-gold" /> {formatRuntime(runtime)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-cinema-gold" /> {formatLanguage(movie.language)}
                </span>
                {(movie.imdbRating > 0 || rating > 0) && (
                  <span className="inline-flex items-center gap-1 text-cinema-ink font-medium">
                    <Star className="w-3.5 h-3.5 text-cinema-gold fill-cinema-gold" />{' '}
                    {movie.imdbRating > 0
                      ? `${Number(movie.imdbRating).toFixed(1)} IMDb`
                      : `${Number(rating).toFixed(1)} TMDB`}
                  </span>
                )}
              </div>

              {overview && (
                <p className="text-sm text-cinema-muted leading-relaxed pt-1">{overview}</p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  onClick={() => toggleWatchlist(watchlistPayload)}
                  className="btn-primary px-5 py-2.5 rounded-full text-xs inline-flex items-center gap-1.5"
                >
                  <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                  {saved ? 'In Watchlist' : 'Add to Watchlist'}
                </button>
                {(movie.tmdbId || movie.imdbId) && (
                  <Link
                    to={`/movie/${movie.tmdbId || movie.imdbId}`}
                    className="btn-secondary px-5 py-2.5 rounded-full text-xs"
                  >
                    Full Details &amp; Reviews
                  </Link>
                )}
              </div>
              <div className="pt-1">
                <FeedbackButtons movie={watchlistPayload} compact />
              </div>
            </div>
          </div>
        </div>

        {/* Rights & Channel Verification Card */}
        <aside className="cinema-card rounded-2xl p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-emerald-500 text-xs uppercase tracking-[0.16em] font-semibold">
            <ShieldCheck className="w-4 h-4" /> Authorized Source
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-cinema-border/60 pb-2">
              <span className="text-cinema-muted">Platform / Channel</span>
              <span className="text-cinema-ink font-medium text-right">{movie.platform || movie.channelName}</span>
            </div>
            <div className="flex justify-between border-b border-cinema-border/60 pb-2">
              <span className="text-cinema-muted">Availability</span>
              <span className="text-emerald-400 font-medium">
                {movie.availabilityType === 'free' ? 'Free to Watch' : 'Free with Ads'}
              </span>
            </div>
            <div className="flex justify-between border-b border-cinema-border/60 pb-2">
              <span className="text-cinema-muted">Region</span>
              <span className="text-cinema-ink font-medium">
                {movie.availableInIndia ? 'Available in India' : 'Restricted in India'}
              </span>
            </div>
            <div className="flex justify-between border-b border-cinema-border/60 pb-2">
              <span className="text-cinema-muted">Playback</span>
              <span className="text-cinema-ink font-medium">
                {movie.embeddable ? 'Embedded + YouTube' : 'Open on YouTube only'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-cinema-muted">Last Verified</span>
              <span className="text-cinema-ink">{formatDate(movie.lastVerifiedAt)}</span>
            </div>
          </div>
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary w-full py-2.5 rounded-full text-xs inline-flex items-center justify-center gap-2"
          >
            Open on YouTube <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <p className="text-[11px] text-cinema-muted leading-relaxed">
            Playback is provided via the official YouTube IFrame Player API. FILMOPHILE does not
            host, copy, or bypass rights restrictions on any movie.
          </p>
        </aside>
      </div>

      {/* Related Free Recommendations */}
      {related?.length > 0 && (
        <section>
          <h2 className="font-serif text-3xl text-cinema-ink mb-5">More Free Movies You May Like</h2>
          <div className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-2">
            {related.map((m) => (
              <FreeMovieCard key={m._id || m.youtubeVideoId} movie={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
