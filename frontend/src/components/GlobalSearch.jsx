import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Star, Loader2 } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { moviesApi } from '../services/moviesApi';
import { getPosterUrl } from '../utils/image';

export const GlobalSearch = ({ onNavigate }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounce(query, 320);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!debounced || debounced.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    moviesApi
      .search(debounced.trim(), 1, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResults((data.results || []).slice(0, 6));
          setOpen(true);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.code !== 'ERR_CANCELED') {
          setResults([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [debounced]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    onNavigate?.();
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <Search className="w-4 h-4 text-cinema-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length >= 2) setOpen(true);
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Search movies..."
          aria-label="Global movie search"
          className="cinema-input w-full pl-9 pr-8 py-2 rounded-full text-sm placeholder:text-cinema-muted/80"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-cinema-muted hover:text-cinema-ink"
            aria-label="Clear search"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
          </button>
        )}
      </form>

      {open && query.trim().length >= 2 && (
        <div className="absolute right-0 mt-2 w-full sm:w-96 cinema-card rounded-xl shadow-poster overflow-hidden z-50">
          {loading && results.length === 0 ? (
            <div className="p-4 text-xs text-cinema-muted flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cinema-gold" />
              Searching TMDB...
            </div>
          ) : results.length > 0 ? (
            <>
              <ul className="divide-y divide-cinema-border/60">
                {results.map((movie) => (
                  <li key={movie.tmdbId}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setQuery('');
                        navigate(`/movie/${movie.tmdbId}`);
                        onNavigate?.();
                      }}
                      className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-cinema-elevated transition-colors"
                    >
                      <div className="w-9 h-14 rounded overflow-hidden bg-cinema-elevated shrink-0">
                        {getPosterUrl(movie, 'w92') && (
                          <img
                            src={getPosterUrl(movie, 'w92')}
                            alt={movie.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-cinema-ink truncate">{movie.title}</p>
                        <div className="flex items-center gap-2 text-xs text-cinema-muted mt-0.5">
                          {movie.releaseYear && <span>{movie.releaseYear}</span>}
                          <span>•</span>
                          <span>{movie.industry}</span>
                          {movie.rating > 0 && (
                            <>
                              <span>•</span>
                              <span className="inline-flex items-center gap-0.5 text-cinema-gold">
                                <Star className="w-3 h-3 fill-current" />
                                {movie.rating.toFixed(1)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full py-2.5 text-xs font-medium text-cinema-gold hover:bg-cinema-elevated transition-colors border-t border-cinema-border"
              >
                See all results for "{query}" →
              </button>
            </>
          ) : (
            <div className="p-4 text-xs text-cinema-muted">No matching movies found.</div>
          )}
        </div>
      )}
    </div>
  );
};
