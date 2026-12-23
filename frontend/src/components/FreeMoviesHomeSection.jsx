import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PlayCircle, ShieldCheck } from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { FreeMovieCard } from './FreeMovieCard';

const CATEGORY_LINKS = [
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'hollywood', label: 'Hollywood' },
  { id: 'hindi-dubbed', label: 'Hindi Dubbed' },
  { id: 'south-indian', label: 'South Indian' },
  { id: 'classic', label: 'Classics' },
  { id: 'trending', label: 'Trending Free' },
];

export const FreeMoviesHomeSection = () => {
  const [data, setData] = useState(null);

  useEffect(() => {
    freeMoviesApi
      .categories()
      .then(setData)
      .catch(() => setData(null));
  }, []);

  const trending = data?.categories?.trending || [];

  return (
    <section className="my-14 sm:my-16 cinema-card rounded-2xl p-6 sm:p-8 lg:p-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-emerald-500 font-semibold mb-1.5 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Official &amp; Rights-Verified YouTube Cinema
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl text-cinema-ink leading-tight">
            Watch Free Movies Without a Subscription
          </h2>
          <p className="text-sm text-cinema-muted mt-1.5 max-w-2xl">
            Full-length Bollywood, Hollywood, Hindi Dubbed, South Indian, and Classic movies—hand-verified
            for legal free playback in India.
          </p>
        </div>
        <Link
          to="/free-movies"
          className="btn-primary px-5 py-2.5 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0"
        >
          View All Movies <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Category Navigation */}
      <div className="flex flex-wrap gap-2 mb-6">
        {CATEGORY_LINKS.map((cat) => (
          <Link
            key={cat.id}
            to={`/free-movies?category=${cat.id}`}
            className="px-3.5 py-1.5 rounded-full text-xs border border-cinema-border text-cinema-ink hover:border-cinema-gold hover:text-cinema-gold transition-colors"
          >
            {cat.label}
          </Link>
        ))}
      </div>

      {trending.length > 0 ? (
        <div className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-2">
          {trending.slice(0, 10).map((m) => (
            <FreeMovieCard key={m._id || m.youtubeVideoId} movie={m} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-cinema-border bg-cinema-elevated/50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <PlayCircle className="w-5 h-5 text-cinema-gold shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-cinema-ink">
                No unverified streams shown—curated free catalog ready for admin verification
              </p>
              <p className="text-xs text-cinema-muted mt-0.5">
                Only admin-approved, rights-verified, full-length YouTube movies available in India appear here.
              </p>
            </div>
          </div>
          <Link to="/free-movies" className="btn-secondary px-4 py-2 rounded-full text-xs shrink-0">
            Open Free Movies
          </Link>
        </div>
      )}
    </section>
  );
};
