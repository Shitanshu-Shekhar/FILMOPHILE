import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tv, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { seriesApi } from '../services/seriesApi';
import { SeriesCard } from './SeriesCard';
import { CarouselSkeleton } from './Skeletons';

const SPOTLIGHT_TABS = [
  { key: 'popularIndian', label: 'Popular Indian' },
  { key: 'trending', label: 'Trending' },
  { key: 'crimeThriller', label: 'Crime & Thriller' },
  { key: 'comedyDrama', label: 'Comedy & Drama' },
  { key: 'international', label: 'International' },
];

export const OttSeriesSpotlight = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('popularIndian');
  const railRef = useRef(null);

  useEffect(() => {
    seriesApi
      .spotlight()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <section className="my-14 sm:my-16">
        <CarouselSkeleton count={5} />
      </section>
    );
  }

  if (!data) return null;

  const items = data[activeTab] || [];

  const scroll = (dir) => {
    if (!railRef.current) return;
    railRef.current.scrollBy({
      left: dir === 'left' ? -railRef.current.clientWidth * 0.78 : railRef.current.clientWidth * 0.78,
      behavior: 'smooth',
    });
  };

  return (
    <section className="my-14 sm:my-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-1.5 inline-flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5" /> Verified India OTT Providers
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl text-cinema-ink leading-tight">
            OTT Web Series Spotlight
          </h2>
          <p className="text-xs sm:text-sm text-cinema-muted mt-1">
            Panchayat, Mirzapur, The Family Man, Scam 1992, Sacred Games &amp; more — with real seasons and official streaming links.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/series"
            className="btn-primary px-5 py-2.5 rounded-full text-xs inline-flex items-center gap-1.5"
          >
            View All Web Series <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={() => scroll('left')}
            aria-label="Scroll OTT series left"
            className="hidden sm:flex w-8 h-8 rounded-full border border-cinema-border items-center justify-center text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll('right')}
            aria-label="Scroll OTT series right"
            className="hidden sm:flex w-8 h-8 rounded-full border border-cinema-border items-center justify-center text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Category Switcher Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-5">
        {SPOTLIGHT_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setActiveTab(t.key);
              railRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
              activeTab === t.key
                ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div ref={railRef} className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar scroll-smooth pb-2">
        {items.map((series) => (
          <SeriesCard key={series.tvId} series={series} />
        ))}
      </div>
    </section>
  );
};
