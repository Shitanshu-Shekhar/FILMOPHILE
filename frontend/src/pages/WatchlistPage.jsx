import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { userApi } from '../services/userApi';
import { MovieCard } from '../components/MovieCard';
import { EmptyState } from '../components/EmptyState';
import { CarouselSkeleton } from '../components/Skeletons';
import { useWatchlist } from '../context/WatchlistContext';

export const WatchlistPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { watchlistIds } = useWatchlist();
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    userApi
      .watchlist()
      .then(setItems)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [watchlistIds]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <header className="mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2">
          Personal Queue
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink">Your Watchlist</h1>
        <p className="text-sm text-cinema-muted mt-2">
          {items.length} saved film{items.length === 1 ? '' : 's'} waiting for the right evening.
        </p>
      </header>

      {loading ? (
        <CarouselSkeleton count={5} />
      ) : error ? (
        <EmptyState
          icon={Bookmark}
          title="Unable to load watchlist"
          description={error.message}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Your watchlist is empty"
          description="Bookmark films across Bollywood, Hollywood, or the AI Movie Finder to build your personal screening queue."
          actionLabel="Find My Movie"
          onAction={() => navigate('/ai-finder')}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {items.map((movie) => (
            <MovieCard key={movie.tmdbId} movie={movie} fluid />
          ))}
        </div>
      )}
    </div>
  );
};
