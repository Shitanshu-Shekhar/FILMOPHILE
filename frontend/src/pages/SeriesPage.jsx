import { useCallback, useEffect, useState } from 'react';
import { Tv, Search, X } from 'lucide-react';
import { seriesApi } from '../services/seriesApi';
import { SeriesCard } from '../components/SeriesCard';
import { SeriesCarousel } from '../components/SeriesCarousel';
import { CarouselSkeleton } from '../components/Skeletons';
import { ConfigNotice } from '../components/ConfigNotice';
import { useDebounce } from '../hooks/useDebounce';

const PLATFORMS = [
  'All Platforms',
  'Amazon Prime Video',
  'Netflix',
  'JioHotstar',
  'Sony Liv',
  'ZEE5',
  'Apple TV+',
];

export const SeriesPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [platform, setPlatform] = useState('All Platforms');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await seriesApi.spotlight();
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    seriesApi
      .search(debouncedSearch.trim(), 1)
      .then((res) => setSearchResults(res.results || []))
      .catch(() => setSearchResults([]))
      .finally(() => setSearching(false));
  }, [debouncedSearch]);

  const filterByPlatform = (list = []) => {
    if (platform === 'All Platforms') return list;
    const pLow = platform.toLowerCase().replace('apple tv+', 'apple tv');
    return list.filter((s) => {
      const allProviders = [
        ...(s.primaryProvider ? [s.primaryProvider.providerName] : []),
        ...(s.providers || []).map((p) => p.providerName),
      ];
      return allProviders.some((name) => name.toLowerCase().includes(pLow));
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="mb-9">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2 inline-flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5" /> Verified India OTT Availability
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
          OTT Web Series
        </h1>
        <p className="text-sm sm:text-base text-cinema-muted mt-2 max-w-2xl leading-relaxed">
          Acclaimed Indian &amp; international series with real season counts, episode guides, and
          verified OTT platforms from TMDB Watch Providers (India).
        </p>
      </header>

      {/* Search + Platform Filter */}
      <div className="cinema-card rounded-xl p-4 sm:p-5 mb-10 space-y-4">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 text-cinema-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any web series (e.g. Panchayat, Breaking Bad)..."
            className="cinema-input w-full rounded-full pl-10 pr-9 py-2.5 text-sm"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-cinema-muted hover:text-cinema-ink"
              aria-label="Clear series search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              onClick={() => setPlatform(p)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                platform === p
                  ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                  : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ConfigNotice error={error} onRetry={load} />
      ) : searchResults !== null ? (
        <section>
          <h2 className="font-serif text-3xl text-cinema-ink mb-6">
            Search Results for &ldquo;{debouncedSearch}&rdquo;
          </h2>
          {searching ? (
            <CarouselSkeleton count={5} />
          ) : filterByPlatform(searchResults).length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
              {filterByPlatform(searchResults).map((s) => (
                <SeriesCard key={s.tvId} series={s} fluid />
              ))}
            </div>
          ) : (
            <p className="text-sm text-cinema-muted py-12 text-center">
              No matching web series found for that query or platform filter.
            </p>
          )}
        </section>
      ) : loading ? (
        <>
          <CarouselSkeleton count={5} />
          <CarouselSkeleton count={5} />
          <CarouselSkeleton count={5} />
        </>
      ) : (
        <>
          <SeriesCarousel
            title="Popular Indian Web Series"
            subtitle="Panchayat, Mirzapur, The Family Man, Farzi, Paatal Lok, Scam 1992, Aspirants, Kota Factory, Sacred Games, Special OPS, Delhi Crime & Asur"
            series={filterByPlatform(data?.popularIndian)}
          />
          <SeriesCarousel title="Trending Web Series" series={filterByPlatform(data?.trending)} />
          <SeriesCarousel title="Crime & Thriller" series={filterByPlatform(data?.crimeThriller)} />
          <SeriesCarousel title="Comedy & Drama" series={filterByPlatform(data?.comedyDrama)} />
          <SeriesCarousel title="Romantic Web Series" series={filterByPlatform(data?.romantic)} />
          <SeriesCarousel title="Hindi Web Series" series={filterByPlatform(data?.hindi)} />
          <SeriesCarousel title="International Web Series" series={filterByPlatform(data?.international)} />
          <SeriesCarousel title="Recently Added" series={filterByPlatform(data?.recentlyAdded)} />
        </>
      )}
    </div>
  );
};
