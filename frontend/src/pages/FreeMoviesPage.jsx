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
  Film,
  Play,
} from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { moviesApi } from '../services/moviesApi';
import { FreeMovieCard } from '../components/FreeMovieCard';
import { CarouselSkeleton } from '../components/Skeletons';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useTrailer } from '../context/TrailerContext';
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

// Strictly non-free TMDB fallback card shown when YouTube live search hits quota/rate limits
const TmdbFallbackCard = ({ movie, onTrailer }) => (
  <article className="cinema-card rounded-xl overflow-hidden flex flex-col border-cinema-border/90 hover:border-cinema-gold/50 transition-colors">
    <div className="flex gap-3 p-3.5">
      {movie.posterUrl ? (
        <img
          src={movie.posterUrl}
          alt={movie.title}
          loading="lazy"
          className="w-20 h-28 rounded-lg object-cover border border-cinema-border shrink-0"
        />
      ) : (
        <div className="w-20 h-28 rounded-lg bg-cinema-elevated border border-cinema-border flex items-center justify-center shrink-0">
          <Film className="w-6 h-6 text-cinema-muted opacity-50" />
        </div>
      )}
      <div className="min-w-0 flex-1 flex flex-col justify-between">
        <div>
          <h4 className="font-serif text-lg text-cinema-ink leading-tight line-clamp-2">{movie.title}</h4>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-cinema-muted mt-1">
            {movie.releaseYear && <span>{movie.releaseYear}</span>}
            {movie.rating > 0 && (
              <span className="inline-flex items-center gap-0.5 text-cinema-gold">
                <Star className="w-2.5 h-2.5 fill-current" /> {movie.rating.toFixed(1)} TMDB
              </span>
            )}
          </div>
          {movie.overview && (
            <p className="text-[11px] text-cinema-muted line-clamp-2 mt-1.5 leading-relaxed">
              {movie.overview}
            </p>
          )}
        </div>
      </div>
    </div>

    <div className="px-3.5 pb-3.5 pt-2 border-t border-cinema-border/60 flex items-center gap-2">
      <button
        type="button"
        onClick={() => onTrailer(movie)}
        className="btn-secondary flex-1 py-1.5 rounded-full text-[11px] inline-flex items-center justify-center gap-1"
      >
        <Play className="w-3 h-3 fill-current" /> Trailer
      </button>
      <Link
        to={`/movie/${movie.tmdbId}`}
        className="btn-gold flex-1 py-1.5 rounded-full text-[11px] inline-flex items-center justify-center gap-1"
      >
        Where to Watch →
      </Link>
    </div>
  </article>
);

export const FreeMoviesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const { isAdmin } = useAuth();
  const { openTrailer } = useTrailer();
  const navigate = useNavigate();

  const [category, setCategory] = useState(initialCat);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  // Instant zero-quota MongoDB suggestions (300ms); longer 1000ms idle pause for YouTube API quota protection
  const debouncedSuggest = useDebounce(searchInput, 300);
  const debouncedSearch = useDebounce(searchInput, 1000);
  const activeQuery = (submittedQuery || debouncedSearch).trim();
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef(null);
  const searchSeqRef = useRef(0);
  const lastSearchKeyRef = useRef('');

  const [shelves, setShelves] = useState(null);
  const [listData, setListData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Dynamic YouTube live search state
  const [ytSearch, setYtSearch] = useState({
    loading: false,
    loadingMore: false,
    verified: [],
    unverified: [],
    tmdbFallback: [],
    nextPageToken: null,
    queryUsed: '',
    error: '',
    ytWarning: '',
    searched: false,
  });

  const isSearching = activeQuery.length >= 2 && (submittedQuery.trim().length >= 2 || activeQuery.length >= 3);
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
    if (debouncedSuggest.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    freeMoviesApi
      .suggestions(debouncedSuggest.trim())
      .then(setSuggestions)
      .catch(() => setSuggestions([]));
  }, [debouncedSuggest]);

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

  // Dynamic YouTube Data API v3 search whenever user submits or pauses on a full movie title
  const runYoutubeSearch = useCallback(
    async (pageToken = '', append = false, queryOverride = '', force = false) => {
      const q = (queryOverride || activeQuery).trim();
      if (q.length < 2) {
        lastSearchKeyRef.current = '';
        setYtSearch({
          loading: false,
          loadingMore: false,
          verified: [],
          unverified: [],
          tmdbFallback: [],
          nextPageToken: null,
          queryUsed: '',
          error: '',
          ytWarning: '',
          searched: false,
        });
        return;
      }

      const searchKey = `${q.toLowerCase()}|${filters.industry}|${filters.language}|${filters.genre}|${filters.yearFrom}|${filters.yearTo}|${filters.duration}`;
      if (!append && !force && lastSearchKeyRef.current === searchKey) {
        return;
      }
      if (!append) lastSearchKeyRef.current = searchKey;

      const seq = ++searchSeqRef.current;
      setYtSearch((prev) => ({
        ...prev,
        loading: !append,
        loadingMore: append,
        error: '',
        ytWarning: '',
      }));

      try {
        // Run YouTube live search + zero-quota MongoDB verified search in parallel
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

        if (seq !== searchSeqRef.current) return;

        const ytRes = ytOutcome.status === 'fulfilled' ? ytOutcome.value : null;
        const dbRes = dbOutcome.status === 'fulfilled' ? dbOutcome.value : { results: [] };
        const ytError = ytOutcome.status === 'rejected'
          ? (ytOutcome.reason?.message || 'Live YouTube search is temporarily unavailable.')
          : '';

        // If YouTube live search hits quota/error, fetch real TMDB matches so user NEVER hits a dead end!
        let tmdbFallback = [];
        if (!ytRes && !append) {
          try {
            const tmdbRes = await moviesApi.search(q, 1);
            tmdbFallback = (tmdbRes?.results || []).slice(0, 8);
          } catch {
            tmdbFallback = [];
          }
          if (seq !== searchSeqRef.current) return;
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
            tmdbFallback: append ? prev.tmdbFallback : tmdbFallback,
            nextPageToken: ytRes?.nextPageToken || null,
            queryUsed: ytRes?.queryUsed || q,
            error: '',
            ytWarning: ytError,
            searched: true,
          };
        });
      } catch (err) {
        if (seq !== searchSeqRef.current) return;
        setYtSearch((prev) => ({
          ...prev,
          loading: false,
          loadingMore: false,
          error: err.message || 'YouTube search is temporarily unavailable.',
          searched: true,
        }));
      }
    },
    [activeQuery, filters.industry, filters.language, filters.genre, filters.yearFrom, filters.yearTo, filters.duration]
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
        tmdbFallback: [],
        nextPageToken: null,
        queryUsed: '',
        error: '',
        ytWarning: '',
        searched: false,
      });
    }
  }, [isSearching, runYoutubeSearch]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);
    const trimmed = searchInput.trim();
    if (trimmed.length >= 2) {
      setSubmittedQuery(trimmed);
      runYoutubeSearch('', false, trimmed, true);
    }
  };

  const selectCategory = (id) => {
    setCategory(id);
    setFilters((f) => ({ ...f, page: 1 }));
    if (id === 'all') setSearchParams({});
    else setSearchParams({ category: id });
  };

  const resetAll = () => {
    setCategory('all');
    setSearchInput('');
    setSubmittedQuery('');
    lastSearchKeyRef.current = '';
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
          <form ref={searchRef} onSubmit={handleSearchSubmit} className="relative flex-1 max-w-2xl flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-cinema-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSubmittedQuery('');
                  setShowSuggestions(true);
                }}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search any movie (e.g. Welcome, YJHD)..."
                className="cinema-input w-full rounded-full pl-10 pr-20 py-2.5 text-sm"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSubmittedQuery('');
                    lastSearchKeyRef.current = '';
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
            <button
              type="submit"
              disabled={searchInput.trim().length < 2 || ytSearch.loading}
              className="btn-gold px-4 py-2.5 rounded-full text-xs font-semibold shrink-0 disabled:opacity-50"
            >
              Search
            </button>
          </form>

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
          ) : ytSearch.verified.length === 0 && ytSearch.unverified.length === 0 && ytSearch.tmdbFallback.length === 0 ? (
            <div className="cinema-card rounded-2xl p-12 text-center max-w-lg mx-auto space-y-4">
              {ytSearch.ytWarning ? (
                <>
                  <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
                  <h3 className="font-serif text-2xl text-cinema-ink">Live YouTube Search Temporarily Limited</h3>
                  <p className="text-xs text-cinema-muted leading-relaxed">{ytSearch.ytWarning}</p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${activeQuery} full movie`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-gold px-5 py-2 rounded-full text-xs inline-flex items-center gap-1.5"
                    >
                      Search on YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                    <button onClick={() => runYoutubeSearch('', false, '', true)} className="btn-secondary px-5 py-2 rounded-full text-xs">
                      Retry Search
                    </button>
                    <button onClick={resetAll} className="btn-secondary px-5 py-2 rounded-full text-xs">
                      Browse Free Catalog
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Search className="w-7 h-7 text-cinema-muted mx-auto opacity-60" />
                  <h3 className="font-serif text-3xl text-cinema-ink">No Results Found</h3>
                  <p className="text-xs text-cinema-muted">
                    No full-length movies matched &ldquo;{activeQuery}&rdquo; after filtering out trailers, clips, and short videos.
                  </p>
                  <button onClick={resetAll} className="btn-secondary px-5 py-2 rounded-full text-xs">
                    Clear Search
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              {ytSearch.ytWarning && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5 text-cinema-muted max-w-3xl">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{ytSearch.ytWarning}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${activeQuery} full movie`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary px-3.5 py-1.5 rounded-full text-[11px] inline-flex items-center gap-1"
                    >
                      Search YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      onClick={() => runYoutubeSearch('', false, '', true)}
                      className="text-[11px] text-cinema-gold hover:underline px-1.5"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cinema-muted">
                <span>
                  Search query: <code className="text-cinema-gold">{ytSearch.queryUsed}</code>
                </span>
                <span>
                  {ytSearch.verified.length} verified free
                  {ytSearch.unverified.length > 0 ? ` • ${ytSearch.unverified.length} unverified YouTube results` : ''}
                  {ytSearch.tmdbFallback.length > 0 ? ` • ${ytSearch.tmdbFallback.length} TMDB matches` : ''}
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

              {/* 2. TMDB MATCHES & WHERE TO WATCH (Zero-quota fallback when YouTube live search hits quota) */}
              {ytSearch.tmdbFallback.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h2 className="font-serif text-3xl text-cinema-ink">
                        Matching Movies &amp; Where to Watch ({ytSearch.tmdbFallback.length})
                      </h2>
                      <p className="text-xs text-cinema-muted mt-1">
                        Verified TMDB metadata with official trailers and legal OTT availability in India. Not labeled FREE unless verified by Filmophile.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {ytSearch.tmdbFallback.map((movie) => (
                      <TmdbFallbackCard key={movie.tmdbId} movie={movie} onTrailer={openTrailer} />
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
