import { useCallback, useEffect, useState } from 'react';
import { moviesApi } from '../services/moviesApi';
import { MovieCard } from '../components/MovieCard';
import { CarouselSkeleton } from '../components/Skeletons';
import { ConfigNotice } from '../components/ConfigNotice';

export const TrendingPage = () => {
  const [industry, setIndustry] = useState('All');
  const [windowMode, setWindowMode] = useState('week');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await moviesApi.trending({
        window: windowMode,
        page,
        industry: industry === 'All' ? undefined : industry,
      });
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [industry, windowMode, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2">
            Live Pulse
          </p>
          <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink">Trending Cinema</h1>
          <p className="text-sm text-cinema-muted mt-2">
            The films drawing global conversation right now—live from TMDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['All', 'Bollywood', 'Hollywood'].map((ind) => (
            <button
              key={ind}
              onClick={() => {
                setIndustry(ind);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                industry === ind
                  ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                  : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
              }`}
            >
              {ind}
            </button>
          ))}
          {industry === 'All' && (
            <div className="flex rounded-full border border-cinema-border p-0.5 ml-1">
              {['day', 'week'].map((w) => (
                <button
                  key={w}
                  onClick={() => {
                    setWindowMode(w);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-xs capitalize transition-colors ${
                    windowMode === w ? 'bg-cinema-elevated text-cinema-ink font-medium' : 'text-cinema-muted'
                  }`}
                >
                  {w === 'day' ? 'Today' : 'This Week'}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {error ? (
        <ConfigNotice error={error} onRetry={load} />
      ) : loading ? (
        <CarouselSkeleton count={6} />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {(data?.results || []).map((movie) => (
              <MovieCard key={movie.tmdbId} movie={movie} fluid />
            ))}
          </div>

          {data?.totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-12">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-cinema-muted">
                Page {data.page} of {data.totalPages}
              </span>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
