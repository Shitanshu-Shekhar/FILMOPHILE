import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { moviesApi } from '../services/moviesApi';
import { MovieCard } from '../components/MovieCard';
import { CarouselSkeleton } from '../components/Skeletons';
import { ConfigNotice } from '../components/ConfigNotice';
import { EmptyState } from '../components/EmptyState';

export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const [input, setInput] = useState(query);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setInput(query);
    if (!query.trim()) {
      setData(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    moviesApi
      .search(query.trim(), page, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setData(res);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.code !== 'ERR_CANCELED') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [query, page]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    setParams({ q: input.trim(), page: '1' });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <h1 className="font-serif text-4xl sm:text-5xl text-cinema-ink mb-6">Search Cinema</h1>
      <form onSubmit={handleSubmit} className="max-w-2xl flex gap-2.5 mb-10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-cinema-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search Bollywood & Hollywood movies..."
            className="cinema-input w-full rounded-full pl-11 pr-4 py-3 text-sm"
          />
        </div>
        <button type="submit" className="btn-primary px-6 py-3 rounded-full text-sm">
          Search
        </button>
      </form>

      {error ? (
        <ConfigNotice error={error} />
      ) : loading ? (
        <CarouselSkeleton count={6} />
      ) : !query.trim() ? (
        <EmptyState
          icon={Search}
          title="Search by movie title"
          description="Find Bollywood classics, Hollywood blockbusters, or hidden gems directly from TMDB."
        />
      ) : data?.results?.length ? (
        <>
          <p className="text-xs text-cinema-muted mb-6">
            Showing {data.totalResults.toLocaleString()} results for &ldquo;{query}&rdquo;
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {data.results.map((m) => (
              <MovieCard key={m.tmdbId} movie={m} fluid />
            ))}
          </div>
          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-12">
              <button
                disabled={page <= 1}
                onClick={() => setParams({ q: query, page: String(page - 1) })}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-cinema-muted">
                Page {data.page} of {data.totalPages}
              </span>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setParams({ q: query, page: String(page + 1) })}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={Search}
          title="No matches found"
          description={`We couldn't find any movie matching "${query}". Try a different spelling or keyword.`}
        />
      )}
    </div>
  );
};
