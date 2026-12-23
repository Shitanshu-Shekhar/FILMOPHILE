import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  PlayCircle,
  SlidersHorizontal,
  X,
  Shield,
  Loader2,
  ExternalLink,
  AlertTriangle,
  Clock,
  Star,
} from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { FreeMovieCard } from '../components/FreeMovieCard';
import { CarouselSkeleton } from '../components/Skeletons';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { GENRES, LANGUAGES } from '../utils/constants';
import { formatRuntime } from '../utils/formatters';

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
        <button onClick={onSeeAll} className="text-xs text-cinema-gold hover:underline shrink-0">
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

// Strictly distinct card for unverified YouTube search hits:
// NO FREE badge and NO Filmophile embedded player — only external Open on YouTube link!
const UnverifiedYouTubeCard = ({ item }) => (
  <article className="cinema-card rounded-xl overflow-hidden flex flex-col border-dashed border-cinema-border/90 hover:border-cinema-gold/50 transition-colors">
    <div className="relative aspect-video bg-cinema-elevated overflow-hidden">
      {item.thumbnailUrl && (
        <img
          src={item.thumbnailUrl}
          alt={item.youtubeTitle}
          loading="lazy"
          className="w-full h-full object-cover"
        />
      )}
      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 border border-white/15 text-[10px] font-medium text-amber-300">
        {item.isAuthorizedChannel ? 'Authorized Channel • Pending Review' : 'Unverified Result'}
      </span>
      {item.durationMinutes > 0 && (
        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[10px] text-[#F5F1E8] inline-flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" /> {formatRuntime(item.durationMinutes)}
        </span>
      )}
    </div>

    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
      <div className="space-y-1.5">
        <div className="flex items-start gap-2.5">
          {item.posterUrl && (
            <img
              src={item.posterUrl}
              alt={item.title}
              loading="lazy"
              className="w-9 h-14 rounded object-cover border border-cinema-border shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-medium text-cinema-ink line-clamp-2 leading-snug">
              {item.title}
            </h4>
            <p className="text-[11px] text-cinema-muted truncate mt-0.5">{item.channelName}</p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-cinema-muted mt-0.5">
              {item.releaseYear && <span>{item.releaseYear}</span>}
              {item.rating > 0 && (
                <span className="inline-flex items-center gap-0.5 text-cinema-gold">
                  <Star className="w-2.5 h-2.5 fill-current" /> {item.rating.toFixed(1)} TMDB
                </span>
              )}
              {!item.availableInIndia && (
                <span className="text-cinema-crimson">Region restricted in IN</span>
              )}
            </div>
          </div>
        </div>
        {item.description && (
          <p className="text-[11px] text-cinema-muted line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-cinema-border/60">
        <a
          href={item.youtubeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary flex-1 py-1.5 rounded-full text-xs inline-flex items-center justify-center gap-1.5"
        >
          Open on YouTube <ExternalLink className="w-3 h-3" />
        </a>
        {item.tmdbId && (
          <Link
            to={`/movie/${item.tmdbId}`}
            className="text-[11px] text-cinema-gold hover:underline px-2 shrink-0"
          >
            TMDB →
          </Link>
        )}
      </div>
    </div>
  </article>
);

export const FreeMoviesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [category, setCategory] = useState(initialCat);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  // 500ms debounce to respect YouTube Data API v3 quota
  const debouncedSearch = useDebounce(searchInput, 500);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef(null);

  const [shelves, setShelves] = useState(null);
  const [listData, setListData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Dynamic YouTube live search state
  const [ytSearch, setYtSearch] = useState({
    loading: false,
    loadingMore: false,
    verified: [],
    unverified: [],
    nextPageToken: null,
    queryUsed: '',
    error: '',
    searched: false,
  });

  const isSearching = debouncedSearch.trim().length >= 2;
  const isFiltered =
    category !== 'all' ||
    Boolean(
      filters.industry !== 'All' ||
        filters.language ||
        filters.genre ||
        filters.yearFrom ||
        filters.yearTo ||
        filters.duration ||
        filters.sortBy !== 'newest'
    );

  useEffect(() => {
    setCategory(searchParams.get('category') || 'all');
  }, [searchParams]);

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false);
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

  // Load curated MongoDB catalog shelves or filtered DB list
  const loadCatalog = useCallback(async () => {
    if (isSearching) return;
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
  }, [isSearching, isFiltered, category, filters]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Dynamic YouTube Data API v3 search whenever user searches a movie name
  const runYoutubeSearch = useCallback(
    async (pageToken = '', append = false) => {
      const q = debouncedSearch.trim();
      if (q.length < 2) {
        setYtSearch({
          loading: false,
          loadingMore: false,
          verified: [],
          unverified: [],
          nextPageToken: null,
          queryUsed: '',
          error: '',
          searched: false,
        });
        return;
      }

      setYtSearch((prev) => ({
        ...prev,
        loading: !append,
        loadingMore: append,
        error: '',
      }));

      try {
        // Also search local MongoDB verified catalog in parallel; never drop verified results if YouTube hits quota
        const [ytOutcome, dbOutcome] = await Promise.allSettled([
          freeMoviesApi.youtubeSearch({
            q,
            pageToken: pageToken || undefined,
            industry: filters.industry !== 'All' ? filters.industry : undefined,
            language: filters.language || undefined,
            genre: filters.genre || undefined,
            yearFrom: filters.yearFrom || undefined,
            yearTo: filters.yearTo || undefined,
            duration: filters.duration || undefined,
          }),
          append
            ? Promise.resolve({ results: [] })
            : freeMoviesApi.list({
                search: q,
                industry: filters.industry !== 'All' ? filters.industry : undefined,
                language: filters.language || undefined,
                genre: filters.genre || undefined,
                yearFrom: filters.yearFrom || undefined,
                yearTo: filters.yearTo || undefined,
                duration: filters.duration || undefined,
              }),
        ]);

        const ytRes = ytOutcome.status === 'fulfilled' ? ytOutcome.value : null;
        const dbRes = dbOutcome.status === 'fulfilled' ? dbOutcome.value : { results: [] };
        const ytError = ytOutcome.status === 'rejected'
          ? (ytOutcome.reason?.message || 'Live YouTube search is temporarily unavailable.')
          : '';

        if (!ytRes && !append && (dbRes.results || []).length === 0) {
          throw new Error(ytError);
        }

        // Deduplicate verified free movies across MongoDB + YouTube matches
        setYtSearch((prev) => {
          const baseVerified = append ? prev.verified : [...(dbRes.results || [])];
          const seenVerified = new Set(baseVerified.map((m) => m.youtubeVideoId));
          for (const v of ytRes?.verified || []) {
            if (!seenVerified.has(v.youtubeVideoId)) {
              seenVerified.add(v.youtubeVideoId);
              baseVerified.push(v);
            }
          }

          const baseUnverified = append ? [...prev.unverified] : [];
          const seenUnverified = new Set(baseUnverified.map((m) => m.youtubeVideoId));
          for (const u of ytRes?.unverified || []) {
            if (!seenVerified.has(u.youtubeVideoId) && !seenUnverified.has(u.youtubeVideoId)) {
              seenUnverified.add(u.youtubeVideoId);
              baseUnverified.push(u);
            }
          }

          return {
            loading: false,
            loadingMore: false,
            verified: baseVerified,
            unverified: baseUnverified,
            nextPageToken: ytRes?.nextPageToken || null,
            queryUsed: ytRes?.queryUsed || q,
            error: '',
            ytWarning: ytError,
            searched: true,
          };
        });
      } catch (err) {
        setYtSearch((prev) => ({
          ...prev,
          loading: false,
          loadingMore: false,
          error: err.message || 'YouTube search is temporarily unavailable.',
          searched: true,
        }));
      }
    },
    [debouncedSearch, filters.industry, filters.language, filters.genre, filters.yearFrom, filters.yearTo, filters.duration]
  );

  useEffect(() => {
    if (isSearching) {
      runYoutubeSearch('', false);
    } else {
      setYtSearch({
        loading: false,
        loadingMore: false,
        verified: [],
        unverified: [],
        nextPageToken: null,
        queryUsed: '',
        error: '',
        searched: false,
      });
    }
  }, [isSearching, runYoutubeSearch]);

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
          <ShieldCheck className="w-3.5 h-3.5" /> Verified Free Cinema • Dynamic YouTube Movie Search
        </p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
              Watch Free Movies
            </h1>
            <p className="text-sm sm:text-base text-cinema-muted mt-2 max-w-2xl leading-relaxed">
              Browse our rights-verified free catalog or search YouTube live for any Bollywood,
              Hollywood, Hindi Dubbed, or South Indian movie. Unverified search results are strictly
              separated and never labeled FREE.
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

      {/* Dynamic Smart Search & Filters */}
      <div className="cinema-card rounded-xl p-4 sm:p-5 mb-9 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div ref={searchRef} className="relative flex-1 max-w-2xl">
            <Search className="w-4 h-4 text-cinema-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder="Search any movie on YouTube & Filmophile (e.g. Welcome, Magadheera, Rockstar)..."
              className="cinema-input w-full rounded-full pl-10 pr-24 py-2.5 text-sm"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-xs text-cinema-muted hover:text-cinema-gold transition-colors"
                aria-label="Clear search"
              >
                {ytSearch.loading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-cinema-gold" /> : <X className="w-3.5 h-3.5" />}
                <span>Clear</span>
              </button>
            )}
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
                    <span className="ml-auto text-[10px] text-emerald-500 font-semibold">FREE</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-cinema-gold font-semibold inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </span>
            {(isFiltered || isSearching) && (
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

      {/* DYNAMIC LIVE YOUTUBE SEARCH RESULTS */}
      {isSearching ? (
        <div className="space-y-12">
          {ytSearch.loading ? (
            <div className="cinema-card rounded-2xl p-12 text-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin text-cinema-gold mx-auto" />
              <p className="font-serif text-2xl text-cinema-ink">
                Searching YouTube &amp; verifying rights...
              </p>
              <p className="text-xs text-cinema-muted">
                Checking duration (&ge;45 min), India availability, trailers/clips exclusion &amp; TMDB metadata.
              </p>
            </div>
          ) : ytSearch.error ? (
            <div className="cinema-card rounded-2xl p-8 text-center max-w-xl mx-auto space-y-3">
              <AlertTriangle className="w-6 h-6 text-cinema-gold mx-auto" />
              <p className="text-sm text-cinema-ink">{ytSearch.error}</p>
              <button onClick={() => runYoutubeSearch('', false)} className="btn-secondary px-5 py-2 rounded-full text-xs">
                Retry Search
              </button>
            </div>
          ) : ytSearch.verified.length === 0 && ytSearch.unverified.length === 0 ? (
            <div className="cinema-card rounded-2xl p-12 text-center max-w-lg mx-auto space-y-3">
              <Search className="w-7 h-7 text-cinema-muted mx-auto opacity-60" />
              <h3 className="font-serif text-3xl text-cinema-ink">No Results Found</h3>
              <p className="text-xs text-cinema-muted">
                No full-length movies matched &ldquo;{debouncedSearch}&rdquo; after filtering out trailers, clips, and short videos.
              </p>
              <button onClick={() => setSearchInput('')} className="btn-secondary px-5 py-2 rounded-full text-xs">
                Clear Search
              </button>
            </div>
          ) : (
            <>
              {ytSearch.ytWarning && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-3 text-xs text-cinema-muted">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{ytSearch.ytWarning}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cinema-muted">
                <span>
                  Dynamic YouTube query: <code className="text-cinema-gold">{ytSearch.queryUsed}</code>
                </span>
                <span>
                  {ytSearch.verified.length} verified free • {ytSearch.unverified.length} unverified YouTube results
                </span>
              </div>

              {/* 1. VERIFIED FREE RESULTS (FREE badge + Filmophile player) */}
              {ytSearch.verified.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-500" />
                    <h2 className="font-serif text-3xl text-cinema-ink">
                      Verified Free Movies ({ytSearch.verified.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
                    {ytSearch.verified.map((movie) => (
                      <FreeMovieCard key={movie._id || movie.youtubeVideoId} movie={movie} fluid />
                    ))}
                  </div>
                </section>
              )}

              {/* 2. UNVERIFIED YOUTUBE RESULTS (Strictly separated — NO FREE badge, NO embedded player) */}
              {ytSearch.unverified.length > 0 && (
                <section className="space-y-5">
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-semibold text-cinema-ink">
                        Unverified YouTube Results ({ytSearch.unverified.length})
                      </p>
                      <p className="text-cinema-muted mt-0.5">
                        These long-form YouTube videos are shown directly from search results without a{' '}
                        <strong>FREE</strong> badge or Filmophile player because legal free distribution rights have not been verified by an administrator.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {ytSearch.unverified.map((item) => (
                      <UnverifiedYouTubeCard key={item.youtubeVideoId} item={item} />
                    ))}
                  </div>
                </section>
              )}

              {/* Load More Pagination */}
              {ytSearch.nextPageToken && (
                <div className="text-center pt-2">
                  <button
                    disabled={ytSearch.loadingMore}
                    onClick={() => runYoutubeSearch(ytSearch.nextPageToken, true)}
                    className="btn-secondary px-7 py-2.5 rounded-full text-sm inline-flex items-center gap-2"
                  >
                    {ytSearch.loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                    {ytSearch.loadingMore ? 'Loading more...' : 'Load More Results'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : loading ? (
        <>
          <CarouselSkeleton count={6} />
          <CarouselSkeleton count={6} />
        </>
      ) : !isFiltered ? (
        totalApproved === 0 ? (
          <div className="cinema-card rounded-2xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
            <ShieldCheck className="w-7 h-7 text-emerald-500 mx-auto" />
            <h2 className="font-serif text-3xl text-cinema-ink">Verified Free Catalog Is Being Curated</h2>
            <p className="text-sm text-cinema-muted">
              Use the search bar above to search YouTube live, or approve movies in the Admin Console.
            </p>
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
        </>
      ) : (
        <div className="cinema-card rounded-2xl p-10 text-center max-w-lg mx-auto space-y-3">
          <PlayCircle className="w-6 h-6 text-cinema-gold mx-auto" />
          <h3 className="font-serif text-2xl text-cinema-ink">No matching verified free movies</h3>
          <button onClick={resetAll} className="btn-secondary px-5 py-2 rounded-full text-xs">
            Clear Filters
          </button>
        </div>
      )}
    </div>
  );
};
