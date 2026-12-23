import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Bookmark, Clock, Calendar, Globe, Star, Play, Sparkles, User, Trash2 } from 'lucide-react';
import { moviesApi } from '../services/moviesApi';
import { getBackdropUrl, getPosterUrl } from '../utils/image';
import { formatDate, formatLanguage, formatRuntime } from '../utils/formatters';
import { useWatchlist } from '../context/WatchlistContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { WhereToWatch } from '../components/WhereToWatch';
import { FeedbackButtons } from '../components/FeedbackButtons';
import { MovieCarousel } from '../components/MovieCarousel';
import { ConfigNotice } from '../components/ConfigNotice';

export const MovieDetailsPage = () => {
  const { tmdbId } = useParams();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [movie, setMovie] = useState(null);
  const [watchData, setWatchData] = useState(null);
  const [reviewsData, setReviewsData] = useState({ reviews: [], averageRating: null, count: 0 });
  const [loading, setLoading] = useState(true);
  const [watchLoading, setWatchLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 8, title: '', body: '', containsSpoilers: false });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadMovie = useCallback(async () => {
    setLoading(true);
    setError(null);
    setShowTrailer(false);
    try {
      const details = await moviesApi.details(tmdbId);
      setMovie(details);

      setWatchLoading(true);
      moviesApi
        .whereToWatch(tmdbId, {
          title: details.title,
          year: details.releaseYear || '',
          region: 'IN',
        })
        .then(setWatchData)
        .catch(() => setWatchData(null))
        .finally(() => setWatchLoading(false));

      moviesApi
        .reviews(tmdbId)
        .then(setReviewsData)
        .catch(() => {});
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tmdbId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadMovie();
  }, [loadMovie]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to post a review.', 'info');
      return;
    }
    setSubmittingReview(true);
    try {
      await moviesApi.saveReview(tmdbId, {
        ...reviewForm,
        rating: Number(reviewForm.rating),
        movieTitle: movie.title,
        posterPath: movie.posterPath,
      });
      const updated = await moviesApi.reviews(tmdbId);
      setReviewsData(updated);
      setReviewForm({ rating: 8, title: '', body: '', containsSpoilers: false });
      showToast('Your review has been published.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    try {
      await moviesApi.deleteReview(tmdbId);
      const updated = await moviesApi.reviews(tmdbId);
      setReviewsData(updated);
      showToast('Review deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete review.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 space-y-6">
        <div className="h-[420px] rounded-2xl skeleton" />
        <div className="h-8 w-1/3 rounded skeleton" />
        <div className="h-24 w-2/3 rounded skeleton" />
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-20">
        <ConfigNotice error={error} onRetry={loadMovie} />
      </div>
    );
  }

  const saved = isInWatchlist(movie.tmdbId);
  const backdrop = getBackdropUrl(movie, 'original');
  const poster = getPosterUrl(movie, 'w500');

  return (
    <div>
      {/* Cinematic Backdrop Header */}
      <section className="relative border-b border-cinema-border overflow-hidden">
        {backdrop && (
          <img
            src={backdrop}
            alt={movie.title}
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/80 to-[#0A0A0C]/45" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
            {/* Poster */}
            <div className="w-48 sm:w-60 lg:w-72 shrink-0 rounded-lg overflow-hidden border border-white/15 shadow-poster bg-[#16161a]">
              {poster ? (
                <img src={poster} alt={movie.title} className="w-full h-auto object-cover" />
              ) : (
                <div className="aspect-[2/3] flex items-center justify-center text-white/40 text-xs">
                  No poster available
                </div>
              )}
            </div>

            {/* Metadata */}
            <div className="flex-1 text-[#F5F1E8] space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#C9A96E] font-semibold mb-2">
                  <span>{movie.industry}</span>
                  {movie.genres?.length > 0 && <span>• {movie.genres.join(' / ')}</span>}
                </div>
                <h1 className="font-serif text-4xl sm:text-6xl leading-[1.05] text-[#F5F1E8]">
                  {movie.title}
                </h1>
                {movie.tagline && (
                  <p className="font-serif italic text-xl text-[#F5F1E8]/75 mt-2">
                    &ldquo;{movie.tagline}&rdquo;
                  </p>
                )}
              </div>

              {/* Meta Row */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#F5F1E8]/80">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#C9A96E]" />
                  {formatDate(movie.releaseDate)}
                </span>
                {movie.runtime && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#C9A96E]" />
                    {formatRuntime(movie.runtime)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#C9A96E]" />
                  {formatLanguage(movie.language)}
                </span>
              </div>

              {/* Ratings */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="px-4 py-2 rounded-lg bg-black/50 border border-white/15 flex items-center gap-2.5">
                  <Star className="w-4 h-4 text-[#C9A96E] fill-[#C9A96E]" />
                  <div>
                    <p className="text-base font-semibold leading-none">
                      {movie.rating > 0 ? movie.rating.toFixed(1) : 'NR'}{' '}
                      <span className="text-xs font-normal text-[#F5F1E8]/60">/ 10</span>
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-[#F5F1E8]/60 mt-0.5">
                      TMDB ({movie.voteCount.toLocaleString()} votes)
                    </p>
                  </div>
                </div>

                {movie.imdbRating && (
                  <div className="px-4 py-2 rounded-lg bg-black/50 border border-[#C9A96E]/40 flex items-center gap-2.5">
                    <div>
                      <p className="text-base font-semibold leading-none text-[#C9A96E]">
                        {movie.imdbRating.toFixed(1)}{' '}
                        <span className="text-xs font-normal text-[#F5F1E8]/60">/ 10</span>
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-[#F5F1E8]/60 mt-0.5">
                        IMDb (via OMDb)
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Overview */}
              {movie.overview && (
                <p className="text-sm sm:text-base text-[#F5F1E8]/85 leading-relaxed max-w-3xl">
                  {movie.overview}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => toggleWatchlist(movie)}
                  className="btn-primary px-6 py-3 rounded-full text-sm inline-flex items-center gap-2"
                >
                  <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
                  {saved ? 'Saved in Watchlist' : 'Add to Watchlist'}
                </button>
                {movie.trailer && (
                  <button
                    onClick={() => setShowTrailer((v) => !v)}
                    className="px-6 py-3 rounded-full text-sm font-medium border border-white/25 bg-black/40 hover:border-[#C9A96E] text-[#F5F1E8] inline-flex items-center gap-2 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {showTrailer ? 'Hide Trailer' : 'Watch Official Trailer'}
                  </button>
                )}
              </div>

              {/* Taste Feedback */}
              <div className="pt-2">
                <FeedbackButtons movie={movie} />
              </div>

              {/* Directors / Production */}
              <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-white/15 text-xs text-[#F5F1E8]/80 max-w-2xl">
                {movie.directors?.length > 0 && (
                  <div>
                    <span className="uppercase tracking-wider text-[#C9A96E] block mb-1">Director</span>
                    <p className="text-sm text-[#F5F1E8]">{movie.directors.map((d) => d.name).join(', ')}</p>
                  </div>
                )}
                {movie.productionCompanies?.length > 0 && (
                  <div>
                    <span className="uppercase tracking-wider text-[#C9A96E] block mb-1">Production</span>
                    <p className="text-sm text-[#F5F1E8]">
                      {movie.productionCompanies.slice(0, 3).map((p) => p.name).join(', ')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {showTrailer && movie.trailer && (
            <div className="mt-10 aspect-video max-w-4xl rounded-xl overflow-hidden border border-white/15 shadow-poster bg-black">
              <iframe
                src={`${movie.trailer.embedUrl}?autoplay=1`}
                title={movie.trailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 space-y-14">
        {/* Where to Watch */}
        <WhereToWatch data={watchData} loading={watchLoading} movie={movie} />

        {/* Editorial Why Watch Note */}
        <div className="cinema-card rounded-xl p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-cinema-gold/12 border border-cinema-gold/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-cinema-gold" />
          </div>
          <div>
            <h3 className="font-serif text-2xl text-cinema-ink">Why FILMOPHILE Highlights This Film</h3>
            <p className="text-sm text-cinema-muted leading-relaxed mt-1">
              {movie.genres?.length
                ? `A ${movie.industry === 'World' ? 'notable' : movie.industry} ${movie.genres.slice(0, 2).join(' & ').toLowerCase()} entry`
                : 'A noteworthy film'}
              {movie.releaseYear ? ` from ${movie.releaseYear}` : ''}
              {movie.directors?.length ? `, directed by ${movie.directors[0].name}` : ''}
              {movie.rating > 0 ? `, holding a ${movie.rating.toFixed(1)}/10 TMDB score across ${movie.voteCount.toLocaleString()} audience votes.` : '.'}
              {movie.keywords?.length ? ` Notable themes: ${movie.keywords.slice(0, 4).join(', ')}.` : ''}
            </p>
          </div>
        </div>

        {/* Cast */}
        {movie.cast?.length > 0 && (
          <section>
            <h2 className="font-serif text-3xl text-cinema-ink mb-5">Cast</h2>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {movie.cast.map((member) => (
                <div key={member.id} className="shrink-0 w-32 sm:w-36">
                  <div className="aspect-[2/3] rounded-lg overflow-hidden bg-cinema-elevated border border-cinema-border mb-2 flex items-center justify-center">
                    {member.profileUrl ? (
                      <img src={member.profileUrl} alt={member.name} loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-8 h-8 text-cinema-muted/50" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-cinema-ink truncate">{member.name}</p>
                  <p className="text-[11px] text-cinema-muted truncate">{member.character}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Similar Movies */}
        {movie.similar?.length > 0 && (
          <MovieCarousel
            title="Similar Movies"
            subtitle="Because cinema speaks in echoes"
            movies={movie.similar}
          />
        )}

        {/* User Reviews */}
        <section className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-3xl text-cinema-ink">Community Reviews</h2>
              <p className="text-xs text-cinema-muted mt-1">
                {reviewsData.count > 0
                  ? `${reviewsData.count} review${reviewsData.count > 1 ? 's' : ''} • Average ${reviewsData.averageRating}/10`
                  : 'Be the first Filmophile member to share your thoughts.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleReviewSubmit} className="cinema-card rounded-xl p-5 sm:p-6 space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
                  Your Rating (1–10)
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  step="0.5"
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm((f) => ({ ...f, rating: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
                  Headline (optional)
                </label>
                <input
                  type="text"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Sum up your impression..."
                  className="cinema-input w-full rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <textarea
              required
              rows={3}
              value={reviewForm.body}
              onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))}
              placeholder={isAuthenticated ? 'Write your review...' : 'Sign in to share your review...'}
              className="cinema-input w-full rounded-lg p-3.5 text-sm resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-cinema-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={reviewForm.containsSpoilers}
                  onChange={(e) => setReviewForm((f) => ({ ...f, containsSpoilers: e.target.checked }))}
                  className="accent-[#C9A96E]"
                />
                Contains spoilers
              </label>
              <button
                type="submit"
                disabled={submittingReview}
                className="btn-primary px-5 py-2 rounded-full text-xs"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </div>
          </form>

          {reviewsData.reviews.length > 0 && (
            <div className="grid md:grid-cols-2 gap-4">
              {reviewsData.reviews.map((rev) => (
                <div key={rev.id} className="cinema-card rounded-xl p-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-cinema-ink">{rev.authorName}</p>
                      <p className="text-[11px] text-cinema-muted">{formatDate(rev.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cinema-gold/15 text-cinema-gold text-xs font-semibold">
                        <Star className="w-3 h-3 fill-current" /> {rev.rating}/10
                      </span>
                      {user && rev.userId === user.id && (
                        <button
                          onClick={handleDeleteReview}
                          className="text-cinema-muted hover:text-cinema-crimson"
                          aria-label="Delete my review"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {rev.title && <h4 className="font-serif text-xl text-cinema-ink">{rev.title}</h4>}
                  {rev.containsSpoilers && (
                    <span className="inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-cinema-crimson/15 text-cinema-crimson">
                      Spoiler Notice
                    </span>
                  )}
                  <p className="text-sm text-cinema-muted leading-relaxed">{rev.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
