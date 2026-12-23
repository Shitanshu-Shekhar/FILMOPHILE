import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, Users, AlertTriangle, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { moviesApi } from '../services/moviesApi';
import { HeroSpotlight } from '../components/HeroSpotlight';
import { MovieCarousel } from '../components/MovieCarousel';
import { FreeMoviesHomeSection } from '../components/FreeMoviesHomeSection';
import { OttSeriesSpotlight } from '../components/OttSeriesSpotlight';
import { DeveloperPicksSection } from '../components/DeveloperPicksSection';
import { CarouselSkeleton, HeroSkeleton } from '../components/Skeletons';

const MOOD_SHOWCASE = [
  {
    mood: 'Mind-blown',
    title: 'Reality-Bending Cinema',
    desc: 'Twist-layered narratives and vast cosmic mysteries.',
    image: '/posters/poster-scifi.jpg',
  },
  {
    mood: 'Romantic',
    title: 'Lantern-Lit Love Stories',
    desc: 'Lush frames, aching nostalgia, and unforgettable longing.',
    image: '/posters/poster-romance.jpg',
  },
  {
    mood: 'Curious',
    title: 'Rain-Soaked Whodunits',
    desc: 'Razor-sharp investigations with endings you never see coming.',
    image: '/posters/poster-noir.jpg',
  },
  {
    mood: 'Scared',
    title: 'Into the Velvet Dark',
    desc: 'Atmospheric chills and slow-burn tension built to linger.',
    image: '/posters/poster-thriller.jpg',
  },
  {
    mood: 'Adventurous',
    title: 'Beyond the Horizon',
    desc: 'Sweeping journeys across peaks, rails, and untamed worlds.',
    image: '/posters/poster-adventure.jpg',
  },
  {
    mood: 'Excited',
    title: 'Midnight Adrenaline',
    desc: 'Pulse-pounding chases, sharp heists, and kinetic storytelling.',
    image: '/posters/poster-action.jpg',
  },
];

const MoodShowcaseSection = () => (
  <section className="my-14 sm:my-16">
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-1.5">
          Curated Cinema Atmospheres
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl text-cinema-ink leading-tight">
          Choose Your Tonight Mood
        </h2>
      </div>
      <Link
        to="/ai-finder"
        className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1"
      >
        Full AI Finder <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>

    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {MOOD_SHOWCASE.map((item, idx) => (
        <motion.div
          key={item.mood}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, delay: idx * 0.05 }}
        >
          <Link
            to={`/ai-finder?mood=${encodeURIComponent(item.mood)}`}
            className="group relative block aspect-[2/3] rounded-xl overflow-hidden border border-cinema-border shadow-poster bg-[#121216]"
          >
            <img
              src={item.image}
              alt={item.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-3.5 space-y-1">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#E2C58A] font-semibold drop-shadow">
                {item.mood}
              </p>
              <h3 className="font-serif text-lg sm:text-xl leading-tight text-[#F5F1E8] group-hover:text-[#E2C58A] transition-colors drop-shadow">
                {item.title}
              </h3>
              <p className="text-[11px] text-[#F5F1E8]/75 line-clamp-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                {item.desc}
              </p>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  </section>
);

const DualFeatureBanners = () => (
  <section className="grid md:grid-cols-2 gap-5 my-16">
    <div className="relative overflow-hidden cinema-card rounded-2xl p-8 sm:p-10 flex flex-col justify-between gap-6 group">
      <img
        src="/posters/poster-thriller.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-30 group-hover:scale-105 transition-all duration-700 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C]/92 via-[#0A0A0C]/78 to-[#0A0A0C]/45 pointer-events-none" />
      <div className="relative z-10">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9A96E] font-semibold mb-3 inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Primary Feature
        </p>
        <h3 className="font-serif text-3xl sm:text-4xl text-[#F5F1E8] leading-tight">
          Not sure what to watch tonight?
        </h3>
        <p className="text-sm text-[#F5F1E8]/75 mt-3 leading-relaxed">
          Describe a feeling, reference a film like Drishyam or Inception, and let our Gemini-powered
          engine match you with real, verified TMDB picks and legal Indian streaming links.
        </p>
      </div>
      <div className="relative z-10">
        <Link to="/ai-finder" className="btn-primary px-6 py-3 rounded-full text-sm inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4" /> Open AI Movie Finder
        </Link>
      </div>
    </div>

    <div className="relative overflow-hidden cinema-card rounded-2xl p-8 sm:p-10 flex flex-col justify-between gap-6 group">
      <img
        src="/posters/poster-romance.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-22 group-hover:opacity-32 group-hover:scale-105 transition-all duration-700 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C]/92 via-[#0A0A0C]/78 to-[#0A0A0C]/45 pointer-events-none" />
      <div className="relative z-10">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9A96E] font-semibold mb-3 inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" /> Two-Person Matching
        </p>
        <h3 className="font-serif text-3xl sm:text-4xl text-[#F5F1E8] leading-tight">
          Find a Movie Together
        </h3>
        <p className="text-sm text-[#F5F1E8]/75 mt-3 leading-relaxed">
          Two different moods, one screen. Enter both sets of favourite genres and industries
          to calculate your compatibility score and unlock films you will both love.
        </p>
      </div>
      <div className="relative z-10">
        <Link
          to="/match"
          className="px-6 py-3 rounded-full text-sm font-medium inline-flex items-center gap-2 border border-white/25 text-[#F5F1E8] bg-black/45 hover:border-[#C9A96E] transition-colors"
        >
          <Users className="w-4 h-4" /> Start Movie Match
        </Link>
      </div>
    </div>
  </section>
);

export const HomePage = () => {
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await moviesApi.home();
      setFeed(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  if (loading) {
    return (
      <div>
        <HeroSkeleton />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <CarouselSkeleton />
          <CarouselSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div>
      <HeroSpotlight
        featured={feed?.featured}
        featuredList={feed?.popularThisWeek || []}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {error ? (
          <>
            <div className="mt-8 cinema-card rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-2 border-l-cinema-gold">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-cinema-gold shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-cinema-ink">
                    {error?.code === 'TMDB_NOT_CONFIGURED'
                      ? 'Connect TMDB to stream live movie catalogs & posters'
                      : 'Unable to reach live movie data'}
                  </p>
                  <p className="text-xs text-cinema-muted mt-0.5">
                    {error?.code === 'TMDB_NOT_CONFIGURED'
                      ? 'Add TMDB_API_KEY (plus optional GEMINI_API_KEY & MONGODB_URI) to backend/.env — FILMOPHILE never displays fake movie titles or ratings.'
                      : error?.message}
                  </p>
                </div>
              </div>
              <button
                onClick={loadFeed}
                className="btn-secondary px-4 py-2 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>

            <MoodShowcaseSection />
            <FreeMoviesHomeSection />
            <DeveloperPicksSection />
            <OttSeriesSpotlight />
            <DualFeatureBanners />
          </>
        ) : (
          <div className="pt-8">
            {feed?.dataSource === 'omdb' && (
              <div className="mb-8 rounded-xl border border-cinema-gold/30 bg-cinema-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-cinema-ink">
                  <strong className="text-cinema-gold">Live via OMDb &amp; Gemini</strong> — real IMDb posters, ratings &amp; AI recommendations are active.
                </span>
                <span className="text-cinema-muted">
                  Add <code className="text-cinema-gold">TMDB_API_KEY</code> in <code className="text-cinema-ink">backend/.env</code> for expanded TMDB catalogs &amp; India OTT links.
                </span>
              </div>
            )}
            {feed?.recommendedForYou?.length > 0 && (
              <MovieCarousel
                title="Recommended for You"
                subtitle="Curated from your Movie DNA & favourite genres"
                movies={feed.recommendedForYou}
                action={
                  <Link to="/ai-finder" className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1 mr-2">
                    Refine with AI <ArrowRight className="w-3 h-3" />
                  </Link>
                }
              />
            )}

            <MovieCarousel
              title="Popular This Week"
              subtitle="What cinema lovers around the world are talking about"
              movies={feed?.popularThisWeek}
              action={
                <Link to="/trending" className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1 mr-2">
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              }
            />

            <MoodShowcaseSection />

            <FreeMoviesHomeSection />

            <DeveloperPicksSection />

            <OttSeriesSpotlight />

            <MovieCarousel
              title="Trending Bollywood"
              subtitle="Authentic Hindi-language Indian cinema"
              movies={feed?.trendingBollywood}
              action={
                <Link to="/bollywood" className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1 mr-2">
                  Explore Bollywood <ArrowRight className="w-3 h-3" />
                </Link>
              }
            />

            <MovieCarousel
              title="Trending Hollywood"
              subtitle="Standout English-language global releases"
              movies={feed?.trendingHollywood}
              action={
                <Link to="/hollywood" className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1 mr-2">
                  Explore Hollywood <ArrowRight className="w-3 h-3" />
                </Link>
              }
            />

            <DualFeatureBanners />

            <MovieCarousel
              title="Hidden Gems"
              subtitle="Acclaimed, under-the-radar films deserving a wider audience"
              movies={feed?.hiddenGems}
              action={
                <Link to="/hidden-gems" className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1 mr-2">
                  See all <ArrowRight className="w-3 h-3" />
                </Link>
              }
            />

            <MovieCarousel
              title="Top-Rated Thrillers"
              subtitle="Tight pacing, sharp suspense, unforgettable payoffs"
              movies={feed?.topThrillers}
            />

            <MovieCarousel
              title="Recently Released"
              subtitle="Fresh theatrical and digital premieres"
              movies={feed?.recentlyReleased}
            />
          </div>
        )}
      </div>
    </div>
  );
};
