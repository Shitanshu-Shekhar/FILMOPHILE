import { useCallback, useEffect, useState } from 'react';
import { moviesApi } from '../services/moviesApi';
import { MovieCarousel } from '../components/MovieCarousel';
import { MovieCard } from '../components/MovieCard';
import { FilterBar } from '../components/FilterBar';
import { CarouselSkeleton } from '../components/Skeletons';
import { ConfigNotice } from '../components/ConfigNotice';
import { useDebounce } from '../hooks/useDebounce';

const EMPTY_FILTERS = {
  genre: '',
  yearFrom: '',
  yearTo: '',
  minRating: '',
  actor: '',
  director: '',
  language: '',
  sortBy: 'popularity.desc',
  page: 1,
};

export const BollywoodPage = () => {
  const [sections, setSections] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filteredData, setFilteredData] = useState(null);
  const [filtering, setFiltering] = useState(false);

  const debouncedActor = useDebounce(filters.actor, 400);
  const debouncedDirector = useDebounce(filters.director, 400);

  const isFiltering = Boolean(
    filters.genre ||
      filters.yearFrom ||
      filters.yearTo ||
      filters.minRating ||
      debouncedActor ||
      debouncedDirector ||
      filters.language ||
      filters.sortBy !== 'popularity.desc'
  );

  const loadSections = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await moviesApi.bollywood();
      setSections(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  useEffect(() => {
    if (!isFiltering) {
      setFilteredData(null);
      return;
    }
    let cancelled = false;
    setFiltering(true);
    moviesApi
      .discover({
        industry: 'Bollywood',
        genre: filters.genre || undefined,
        yearFrom: filters.yearFrom || undefined,
        yearTo: filters.yearTo || undefined,
        minRating: filters.minRating || undefined,
        actor: debouncedActor || undefined,
        director: debouncedDirector || undefined,
        language: filters.language || undefined,
        sortBy: filters.sortBy,
        page: filters.page,
        minVotes: filters.sortBy === 'vote_average.desc' ? 40 : 10,
      })
      .then((data) => {
        if (!cancelled) setFilteredData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setFiltering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    isFiltering,
    filters.genre,
    filters.yearFrom,
    filters.yearTo,
    filters.minRating,
    filters.language,
    filters.sortBy,
    filters.page,
    debouncedActor,
    debouncedDirector,
  ]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <header className="mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2">
          Hindi Cinema • Indian Origin
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
          Bollywood Collection
        </h1>
        <p className="text-sm sm:text-base text-cinema-muted mt-3 max-w-2xl leading-relaxed">
          Dedicated Hindi-language Indian cinema—carefully separated from regional Indian industries.
          Use the language filter anytime you want to branch out.
        </p>
      </header>

      <FilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_FILTERS)}
      />

      {error ? (
        <ConfigNotice error={error} onRetry={loadSections} />
      ) : isFiltering ? (
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-serif text-3xl text-cinema-ink">
              Filtered Results
              {filteredData && (
                <span className="text-base font-sans text-cinema-muted ml-2">
                  ({filteredData.totalResults.toLocaleString()} titles)
                </span>
              )}
            </h2>
          </div>

          {filtering ? (
            <CarouselSkeleton count={6} />
          ) : filteredData?.results?.length ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
                {filteredData.results.map((movie) => (
                  <MovieCard key={movie.tmdbId} movie={movie} fluid />
                ))}
              </div>
              {filteredData.totalPages > 1 && (
                <div className="flex justify-center items-center gap-4 mt-10">
                  <button
                    disabled={filters.page <= 1}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                    className="btn-secondary px-4 py-2 rounded-lg text-xs disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-cinema-muted">
                    Page {filteredData.page} of {filteredData.totalPages}
                  </span>
                  <button
                    disabled={filters.page >= filteredData.totalPages}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                    className="btn-secondary px-4 py-2 rounded-lg text-xs disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-cinema-muted py-12 text-center">
              No Bollywood films matched those filters. Try widening the year or rating range.
            </p>
          )}
        </section>
      ) : loading ? (
        <>
          <CarouselSkeleton />
          <CarouselSkeleton />
          <CarouselSkeleton />
        </>
      ) : (
        <>
          <MovieCarousel title="Trending Bollywood" movies={sections?.trending} />
          <MovieCarousel title="Latest Bollywood Releases" movies={sections?.latest} />
          <MovieCarousel title="Highest-Rated Bollywood" movies={sections?.highestRated} />
          <MovieCarousel title="Underrated Bollywood Gems" subtitle="Loved by viewers, missed by the crowd" movies={sections?.underrated} />
          <MovieCarousel title="Crime Thrillers" movies={sections?.crimeThrillers} />
          <MovieCarousel title="Psychological Thrillers" movies={sections?.psychologicalThrillers} />
          <MovieCarousel title="Romantic Movies" movies={sections?.romance} />
          <MovieCarousel title="Action Movies" movies={sections?.action} />
          <MovieCarousel title="Classic Bollywood" subtitle="Timeless Hindi cinema pre-2006" movies={sections?.classics} />
          <MovieCarousel title="Comedy" movies={sections?.comedy} />
          <MovieCarousel title="Family Movies" movies={sections?.family} />
          <MovieCarousel title="Horror Movies" movies={sections?.horror} />
        </>
      )}
    </div>
  );
};
