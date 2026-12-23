import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, PlayCircle, SlidersHorizontal, X, Shield } from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { FreeMovieCard } from '../components/FreeMovieCard';
import { CarouselSkeleton } from '../components/Skeletons';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { GENRES, LANGUAGES } from '../utils/constants';

const CATEGORIES = [
  { id: 'all', label: 'All Free Movies' },
  { id: 'bollywood', label: 'Free Bollywood Movies' },
  { id: 'hollywood', label: 'Free Hollywood Movies' },
  { id: 'hindi-dubbed', label: 'Hindi Dubbed Movies' },
  { id: 'south-indian', label: 'South Indian Movies' },
  { id: 'classic', label: 'Classic Movies' },
  { id: 'trending', label: 'Trending Free Movies' },
];

const EMPTY_FILTERS = {
  industry: 'All',
  language: '',
  genre: '',
  yearFrom: '',
  yearTo: '',
  duration: '',
  sortBy: 'newest',
  page: 1,
};

const Shelf = ({ title, movies, onSeeAll }) => {
  if (!movies || movies.length === 0) return null;
  return (
    <section className="mb-12">
      <div className="flex items-end justify-between gap-4 mb-5">
        <h2 className="font-serif text-2xl sm:text-3xl text-cinema-ink">{title}</h2>
        <button
          onClick={onSeeAll}
          className="text-xs text-cinema-gold hover:underline shrink-0"
        >
          View category →
        </button>
      </div>
      <div className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-2">
        {movies.map((m) => (
          <FreeMovieCard key={m._id || m.youtubeVideoId} movie={m} />
        ))}
      </div>
    </section>
  );
};

export const FreeMoviesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [category, setCategory] = useState(initialCat);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef(null);

  const [shelves, setShelves] = useState(null);
  const [listData, setListData] = useState(null);
  const [loading, setLoading] = useState(true);

  const isFiltered =
    category !== 'all' ||
    Boolean(
      debouncedSearch.trim() ||
        filters.industry !== 'All' ||
        filters.language ||
        filters.genre ||
        filters.yearFrom ||
        filters.yearTo ||
        filters.duration ||
        filters.sortBy !== 'newest'
    );

  useEffect(() => {
    const paramCat = searchParams.get('category') || 'all';
    setCategory(paramCat);
  }, [searchParams]);

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (debouncedSearch.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    freeMoviesApi
      .suggestions(debouncedSearch.trim())
      .then(setSuggestions)
      .catch(() => setSuggestions([]));
  }, [debouncedSearch]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (!isFiltered) {
        const data = await freeMoviesApi.categories();
        setShelves(data);
        setListData(null);
      } else {
        const data = await freeMoviesApi.list({
          category: category !== 'all' ? category : undefined,
          industry: filters.industry !== 'All' ? filters.industry : undefined,
          language: filters.language || undefined,
          genre: filters.genre || undefined,
          yearFrom: filters.yearFrom || undefined,
          yearTo: filters.yearTo || undefined,
          duration: filters.duration || undefined,
          search: debouncedSearch.trim() || undefined,
          sortBy: filters.sortBy,
          page: filters.page,
        });
        setListData(data);
      }
    } catch {
      setShelves(null);
      setListData({ results: [], totalResults: 0, page: 1, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  }, [isFiltered, category, filters, debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectCategory = (id) => {
    setCategory(id);
    setFilters((f) => ({ ...f, page: 1 }));
    if (id === 'all') setSearchParams({});
    else setSearchParams({ category: id });
  };

  const resetAll = () => {
    setCategory('all');
    setSearchInput('');
    setFilters(EMPTY_FILTERS);
    setSearchParams({});
  };

  const totalApproved = shelves?.totalApproved ?? listData?.totalResults ?? 0;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <header className="mb-9">
        <p className="text-[11px] uppercase tracking-[0.22em] text-emerald-500 font-semibold mb-2 inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> 100% Verified Legal Free Streaming • YouTube Official Channels
        </p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
              Watch Free Movies
            </h1>
            <p className="text-sm sm:text-base text-cinema-muted mt-2 max-w-2xl leading-relaxed">
              Full-length Bollywood, Hollywood, Hindi Dubbed, South Indian, and Classic movies—verified
              for authorized free playback in India. Zero trailers, zero unauthorized uploads.
            </p>
          </div>
          {isAdmin && (
            <Link
              to="/admin?tab=free-movies"
              className="btn-secondary px-4 py-2.5 rounded-full text-xs inline-flex items-center gap-2 shrink-0"
            >
              <Shield className="w-3.5 h-3.5 text-cinema-gold" /> Manage &amp; Verify Free Movies
            </Link>
          )}
        </div>
      </header>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 mb-6">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => selectCategory(c.id)}
            className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
              category === c.id
                ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Smart Search & Filters */}
      <div className="cinema-card rounded-xl p-4 sm:p-5 mb-9 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div ref={searchRef} className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-cinema-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder="Search verified free movies or official channels..."
              className="cinema-input w-full rounded-full pl-10 pr-4 py-2.5 text-sm"
            />
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 cinema-card rounded-xl shadow-poster z-30 overflow-hidden divide-y divide-cinema-border/60">
                {suggestions.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => {
                      setShowSuggestions(false);
                      navigate(`/watch/${s._id}`);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-cinema-elevated flex items-center gap-3 text-xs"
                  >
                    <PlayCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="font-medium text-cinema-ink truncate">{s.title}</span>
                    {s.releaseYear && <span className="text-cinema-muted">{s.releaseYear}</span>}
                    <span className="ml-auto text-[10px] text-cinema-muted truncate max-w-[120px]">
                      {s.channelName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-cinema-gold font-semibold inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </span>
            {isFiltered && (
              <button
                onClick={resetAll}
                className="text-xs text-cinema-muted hover:text-cinema-ink inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            value={filters.industry}
            onChange={(e) => setFilters((f) => ({ ...f, industry: e.target.value, page: 1 }))}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="All">All Industries</option>
            <option value="Bollywood">Bollywood</option>
            <option value="Hollywood">Hollywood</option>
            <option value="Hindi Dubbed">Hindi Dubbed</option>
            <option value="South Indian">South Indian</option>
          </select>

          <select
            value={filters.language}
            onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value, page: 1 }))}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>

          <select
            value={filters.genre}
            onChange={(e) => setFilters((f) => ({ ...f, genre: e.target.value, page: 1 }))}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="">All Genres</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <input
            type="number"
            min="1930"
            max={new Date().getFullYear()}
            value={filters.yearFrom}
            onChange={(e) => setFilters((f) => ({ ...f, yearFrom: e.target.value, page: 1 }))}
            placeholder="Year from"
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          />

          <select
            value={filters.duration}
            onChange={(e) => setFilters((f) => ({ ...f, duration: e.target.value, page: 1 }))}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="">Any Duration</option>
            <option value="short">Under 110 min</option>
            <option value="medium">100–150 min</option>
            <option value="long">145+ min</option>
          </select>

          <select
            value={filters.sortBy}
            onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value, page: 1 }))}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
          >
            <option value="newest">Recently Added</option>
            <option value="trending">Trending Free</option>
            <option value="rating">Highest Rated</option>
            <option value="year_desc">Newest Release</option>
            <option value="year_asc">Classic First</option>
            <option value="title">A – Z</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <>
          <CarouselSkeleton count={6} />
          <CarouselSkeleton count={6} />
        </>
      ) : !isFiltered ? (
        totalApproved === 0 ? (
          <div className="cinema-card rounded-2xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6 text-emerald-500" />
            </div>
            <h2 className="font-serif text-3xl text-cinema-ink">
              Verified Free Catalog Is Being Curated
            </h2>
            <p className="text-sm text-cinema-muted leading-relaxed">
              FILMOPHILE only displays full-length movies after an administrator verifies the
              authorized YouTube channel, distribution rights, TMDB match, and India availability.
              No unverified videos or dummy movies are ever shown.
            </p>
            {shelves && !shelves.youtubeConfigured && (
              <p className="text-xs text-cinema-gold bg-cinema-gold/10 border border-cinema-gold/30 rounded-lg px-4 py-2.5 inline-block">
                Tip: Add <code className="font-mono">YOUTUBE_API_KEY</code> in <code className="font-mono">backend/.env</code> &amp; Vercel to enable YouTube verification &amp; channel discovery.
              </p>
            )}
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {isAdmin ? (
                <Link to="/admin?tab=free-movies" className="btn-primary px-6 py-2.5 rounded-full text-sm">
                  Open Admin Verification Console
                </Link>
              ) : (
                <Link to="/ai-finder" className="btn-primary px-6 py-2.5 rounded-full text-sm">
                  Explore AI Movie Finder
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <Shelf title="Trending Free Movies" movies={shelves?.categories?.trending} onSeeAll={() => selectCategory('trending')} />
            <Shelf title="Free Bollywood Movies" movies={shelves?.categories?.bollywood} onSeeAll={() => selectCategory('bollywood')} />
            <Shelf title="Free Hollywood Movies" movies={shelves?.categories?.hollywood} onSeeAll={() => selectCategory('hollywood')} />
            <Shelf title="Hindi Dubbed Movies" movies={shelves?.categories?.hindiDubbed} onSeeAll={() => selectCategory('hindi-dubbed')} />
            <Shelf title="South Indian Movies" movies={shelves?.categories?.southIndian} onSeeAll={() => selectCategory('south-indian')} />
            <Shelf title="Classic Movies" movies={shelves?.categories?.classic} onSeeAll={() => selectCategory('classic')} />
          </>
        )
      ) : listData?.results?.length > 0 ? (
        <>
          <p className="text-xs text-cinema-muted mb-6">
            Showing {listData.totalResults} verified free movie{listData.totalResults === 1 ? '' : 's'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {listData.results.map((movie) => (
              <FreeMovieCard key={movie._id || movie.youtubeVideoId} movie={movie} fluid />
            ))}
          </div>
          {listData.totalPages > 1 && (
            <div className="flex justify-center items-center gap-4 mt-12">
              <button
                disabled={filters.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-cinema-muted">
                Page {listData.page} of {listData.totalPages}
              </span>
              <button
                disabled={filters.page >= listData.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="btn-secondary px-4 py-2 rounded-full text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="cinema-card rounded-2xl p-10 text-center max-w-lg mx-auto space-y-3">
          <PlayCircle className="w-6 h-6 text-cinema-gold mx-auto" />
          <h3 className="font-serif text-2xl text-cinema-ink">No matching verified free movies</h3>
          <p className="text-xs text-cinema-muted">
            Try clearing filters or browsing another category.
          </p>
          <button onClick={resetAll} className="btn-secondary px-5 py-2 rounded-full text-xs">
            Clear Filters
          </button>
        </div>
      )}
    </div>
  );
};
