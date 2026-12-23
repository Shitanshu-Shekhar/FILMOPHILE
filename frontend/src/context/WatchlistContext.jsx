import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { userApi } from '../services/userApi';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WatchlistContext = createContext(null);

export const WatchlistProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [watchlistIds, setWatchlistIds] = useState(new Set());

  const refreshIds = useCallback(async () => {
    if (!isAuthenticated) {
      setWatchlistIds(new Set());
      return;
    }
    try {
      const ids = await userApi.watchlistIds();
      setWatchlistIds(new Set(ids));
    } catch {
      // ignore transient error
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshIds();
  }, [refreshIds]);

  const isInWatchlist = useCallback((tmdbId) => watchlistIds.has(Number(tmdbId)), [watchlistIds]);

  const toggleWatchlist = useCallback(
    async (movie) => {
      if (!isAuthenticated) {
        showToast('Sign in to save films to your Watchlist.', 'info');
        return false;
      }
      const id = Number(movie.tmdbId);
      const alreadySaved = watchlistIds.has(id);

      // Optimistic update
      setWatchlistIds((prev) => {
        const next = new Set(prev);
        if (alreadySaved) next.delete(id);
        else next.add(id);
        return next;
      });

      try {
        if (alreadySaved) {
          await userApi.removeWatchlist(id);
          showToast(`Removed "${movie.title}" from Watchlist.`, 'info');
        } else {
          await userApi.addWatchlist({
            tmdbId: id,
            title: movie.title,
            posterPath: movie.posterPath || null,
            backdropPath: movie.backdropPath || null,
            releaseDate: movie.releaseDate || '',
            genres: movie.genres || [],
            rating: movie.rating || 0,
            language: movie.language || '',
            industry: movie.industry || 'Other',
          });
          showToast(`Saved "${movie.title}" to Watchlist.`, 'success');
        }
        return !alreadySaved;
      } catch (err) {
        // Revert optimistic update
        setWatchlistIds((prev) => {
          const next = new Set(prev);
          if (alreadySaved) next.add(id);
          else next.delete(id);
          return next;
        });
        showToast(err.message || 'Could not update Watchlist.', 'error');
        return alreadySaved;
      }
    },
    [isAuthenticated, watchlistIds, showToast]
  );

  return (
    <WatchlistContext.Provider value={{ watchlistIds, isInWatchlist, toggleWatchlist, refreshIds }}>
      {children}
    </WatchlistContext.Provider>
  );
};

export const useWatchlist = () => useContext(WatchlistContext);
