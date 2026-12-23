import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ExternalLink, Loader2, Film } from 'lucide-react';
import { moviesApi } from '../services/moviesApi';

const TrailerContext = createContext(null);

export const TrailerProvider = ({ children }) => {
  const [state, setState] = useState({
    open: false,
    loading: false,
    title: '',
    year: null,
    trailer: null,
    error: '',
  });

  const closeTrailer = useCallback(() => {
    setState({ open: false, loading: false, title: '', year: null, trailer: null, error: '' });
  }, []);

  const openTrailer = useCallback(async (movie) => {
    if (!movie) return;
    const year = movie.releaseYear || (movie.releaseDate ? String(movie.releaseDate).slice(0, 4) : null);

    // If movie already has a verified trailer object (e.g., Developer's Choice cards), play immediately!
    if (movie.trailer?.key) {
      setState({
        open: true,
        loading: false,
        title: movie.title,
        year,
        trailer: movie.trailer,
        error: '',
      });
      return;
    }

    setState({ open: true, loading: true, title: movie.title, year, trailer: null, error: '' });
    try {
      const data = await moviesApi.trailer(movie.tmdbId, {
        title: movie.title,
        year: year || '',
      });
      if (data?.key) {
        setState((prev) => ({ ...prev, loading: false, trailer: data }));
      } else {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: 'No official YouTube trailer found for this title.',
        }));
      }
    } catch {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: 'Unable to load the trailer right now. Please try again shortly.',
      }));
    }
  }, []);

  useEffect(() => {
    if (!state.open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeTrailer();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [state.open, closeTrailer]);

  return (
    <TrailerContext.Provider value={{ openTrailer, closeTrailer }}>
      {children}

      <AnimatePresence>
        {state.open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeTrailer}
            className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-2xl overflow-hidden bg-[#0E0E12] border border-cinema-gold/30 shadow-poster"
            >
              {/* Header */}
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#C9A96E] font-semibold">
                    Official Trailer
                  </p>
                  <h3 className="font-serif text-xl sm:text-2xl text-[#F5F1E8] truncate leading-tight">
                    {state.title} {state.year ? `(${state.year})` : ''}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {state.trailer?.url && (
                    <a
                      href={state.trailer.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/20 text-xs text-[#F5F1E8] hover:border-[#C9A96E] hover:text-[#C9A96E] transition-colors"
                    >
                      Open on YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    onClick={closeTrailer}
                    aria-label="Close trailer"
                    className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-[#F5F1E8] hover:border-[#C9A96E] hover:text-[#C9A96E] transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Player Body */}
              <div className="aspect-video w-full bg-black flex items-center justify-center relative">
                {state.loading ? (
                  <div className="text-center space-y-2 text-[#F5F1E8]/75">
                    <Loader2 className="w-7 h-7 animate-spin text-[#C9A96E] mx-auto" />
                    <p className="text-xs">Loading official trailer...</p>
                  </div>
                ) : state.trailer?.key ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${state.trailer.key}?autoplay=1&rel=0&modestbranding=1`}
                    title={state.trailer.name || `${state.title} Trailer`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div className="text-center p-8 space-y-2">
                    <Film className="w-8 h-8 text-[#C9A96E]/60 mx-auto" />
                    <p className="text-sm text-[#F5F1E8]">{state.error || 'Trailer unavailable.'}</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </TrailerContext.Provider>
  );
};

export const useTrailer = () => useContext(TrailerContext);
