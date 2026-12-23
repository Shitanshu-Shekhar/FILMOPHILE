import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MovieCard } from './MovieCard';

export const MovieCarousel = ({ title, subtitle, movies = [], action }) => {
  const railRef = useRef(null);

  if (!movies || movies.length === 0) return null;

  const scroll = (dir) => {
    if (!railRef.current) return;
    const distance = railRef.current.clientWidth * 0.78;
    railRef.current.scrollBy({ left: dir === 'left' ? -distance : distance, behavior: 'smooth' });
  };

  return (
    <section className="mb-12 sm:mb-14">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-cinema-ink leading-tight">{title}</h2>
          {subtitle && <p className="text-xs sm:text-sm text-cinema-muted mt-1">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {action}
          <button
            onClick={() => scroll('left')}
            aria-label={`Scroll ${title} left`}
            className="hidden sm:flex w-8 h-8 rounded-full border border-cinema-border items-center justify-center text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll('right')}
            aria-label={`Scroll ${title} right`}
            className="hidden sm:flex w-8 h-8 rounded-full border border-cinema-border items-center justify-center text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar scroll-smooth pb-2"
      >
        {movies.map((movie) => (
          <MovieCard key={movie.tmdbId} movie={movie} />
        ))}
      </div>
    </section>
  );
};
