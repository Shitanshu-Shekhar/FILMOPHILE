import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Play, Compass, Star, ChevronLeft, ChevronRight, Pause } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getBackdropUrl, getPosterUrl } from '../utils/image';

const ARTWORK_POSTERS = [
  { src: '/posters/poster-noir.jpg', label: 'Noir Mystery', mood: 'Curious' },
  { src: '/posters/poster-scifi.jpg', label: 'Epic Sci-Fi', mood: 'Mind-blown' },
  { src: '/posters/poster-romance.jpg', label: 'Timeless Romance', mood: 'Romantic' },
  { src: '/posters/poster-thriller.jpg', label: 'Mind Thriller', mood: 'Scared' },
  { src: '/posters/poster-adventure.jpg', label: 'Grand Journey', mood: 'Adventurous' },
  { src: '/posters/poster-action.jpg', label: 'High-Stakes Action', mood: 'Excited' },
];

const QUICK_MOODS = [
  { label: 'Mind-blown', mood: 'Mind-blown' },
  { label: 'Romantic', mood: 'Romantic' },
  { label: 'Emotional', mood: 'Emotional' },
  { label: 'Scared', mood: 'Scared' },
  { label: 'Nostalgic', mood: 'Nostalgic' },
  { label: 'Adventurous', mood: 'Adventurous' },
];

const PosterColumn = ({ posters, trackClass }) => (
  <div className="flex flex-col gap-4 overflow-hidden">
    <div className={`flex flex-col gap-4 ${trackClass}`}>
      {[...posters, ...posters].map((poster, i) => (
        <div
          key={`${poster.src}-${i}`}
          className="relative aspect-[2/3] w-full rounded-lg overflow-hidden border border-white/10 shadow-poster bg-[#121216] shrink-0"
        >
          <img
            src={poster.src}
            alt={poster.label}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        </div>
      ))}
    </div>
  </div>
);

export const HeroSpotlight = ({ featured, featuredList = [] }) => {
  const slides = featuredList.length > 0
    ? featuredList.filter((m) => m?.backdropPath || m?.posterUrl).slice(0, 5)
    : featured
    ? [featured]
    : [];

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const hasLiveSlides = slides.length > 0;
  const currentSlide = hasLiveSlides ? slides[activeIndex % slides.length] : null;
  const isOmdbSlide = currentSlide?.dataSource === 'omdb';
  const backdrop = currentSlide && !isOmdbSlide ? getBackdropUrl(currentSlide, 'w1280') : null;

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  // Use REAL live movie posters in the drifting wall whenever available, otherwise bespoke cinema artworks
  const livePosters = featuredList
    .filter((m) => m?.posterUrl || m?.posterPath)
    .slice(0, 12)
    .map((m) => ({ src: getPosterUrl(m, 'w342'), label: m.title, mood: m.genres?.[0] || 'Cinema' }));

  const wallPool = livePosters.length >= 6 ? livePosters : ARTWORK_POSTERS;
  const pick = (offset) => [
    wallPool[offset % wallPool.length],
    wallPool[(offset + 3) % wallPool.length],
    wallPool[(offset + 6) % wallPool.length],
  ];
  const col1 = pick(0);
  const col2 = pick(1);
  const col3 = pick(2);
  const col4 = pick(4);

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full min-h-[600px] h-[calc(100vh-4rem)] max-h-[760px] flex items-end overflow-hidden border-b border-cinema-border bg-[#0A0A0C]"
    >
      {hasLiveSlides && backdrop ? (
        <AnimatePresence mode="wait">
          <motion.img
            key={currentSlide.tmdbId}
            src={backdrop}
            alt={currentSlide.title}
            width={1280}
            height={720}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="absolute inset-0 w-full h-full object-cover object-top ken-burns"
          />
        </AnimatePresence>
      ) : (
        <div className="poster-wall-container absolute inset-0 overflow-hidden">
          <div className="absolute -inset-y-24 -right-12 left-[28%] sm:left-[32%] lg:left-[36%] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 -rotate-6 opacity-85">
            <PosterColumn posters={col1} trackClass="poster-track-up" />
            <PosterColumn posters={col2} trackClass="poster-track-down" />
            <div className="hidden sm:block overflow-hidden">
              <PosterColumn posters={col3} trackClass="poster-track-up-slow" />
            </div>
            <div className="hidden lg:block overflow-hidden">
              <PosterColumn posters={col4} trackClass="poster-track-down" />
            </div>
          </div>
          <div className="hidden md:block absolute -left-16 -top-10 w-64 aspect-[2/3] rotate-6 opacity-20 blur-[1px] pointer-events-none">
            <img src="/posters/poster-thriller.jpg" alt="" className="w-full h-full object-cover rounded-xl" />
          </div>
        </div>
      )}

      <div
        className="projector-glow pointer-events-none absolute -top-24 left-1/4 w-[520px] h-[520px] rounded-full blur-[120px]"
        style={{ background: 'radial-gradient(circle, rgba(201,169,110,0.28) 0%, rgba(168,50,51,0.10) 45%, transparent 72%)' }}
      />

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/55 to-[#0A0A0C]/25" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/78 to-[#0A0A0C]/10" />
      <div className="pointer-events-none absolute inset-0 film-grain" />

      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12 pt-20 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-sm border border-[#C9A96E]/45 text-[11px] uppercase tracking-[0.2em] text-[#C9A96E] mb-4"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Where Every Mood Finds Its Movie
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.04 }}
            className="font-serif text-5xl sm:text-6xl lg:text-[70px] leading-[0.98] text-[#F5F1E8] tracking-tight drop-shadow-sm"
          >
            Your Next Favourite Movie Is Waiting.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="mt-4 text-base sm:text-lg text-[#F5F1E8]/82 leading-relaxed max-w-xl"
          >
            Tell us how you feel. Tell us what you love. Let AI discover your next unforgettable
            movie across Bollywood &amp; Hollywood.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            className="mt-6 flex flex-wrap items-center gap-3.5"
          >
            <Link
              to="/ai-finder"
              className="btn-primary px-6 py-3.5 rounded-full text-sm inline-flex items-center gap-2 shadow-poster"
            >
              <Sparkles className="w-4 h-4" />
              Find My Movie
            </Link>
            <Link
              to="/bollywood"
              className="px-6 py-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2 border border-white/25 text-[#F5F1E8] bg-black/45 backdrop-blur-sm hover:bg-black/70 hover:border-[#C9A96E] transition-colors"
            >
              <Compass className="w-4 h-4" />
              Explore Movies
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.16 }}
            className="mt-6 pt-4 border-t border-white/15"
          >
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9A96E]/90 mb-2.5">
              Jump right in by mood
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_MOODS.map((item) => (
                <Link
                  key={item.mood}
                  to={`/ai-finder?mood=${encodeURIComponent(item.mood)}`}
                  className="px-3.5 py-1.5 rounded-full text-xs text-[#F5F1E8]/85 bg-black/45 backdrop-blur-sm border border-white/15 hover:border-[#C9A96E] hover:text-[#C9A96E] transition-all hover:-translate-y-0.5"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </motion.div>
        </div>

        {hasLiveSlides && currentSlide && (
          <motion.div
            key={currentSlide.tmdbId}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="shrink-0 w-full lg:w-[320px] lg:mb-14 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 p-4 space-y-3"
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#C9A96E] font-semibold">
              <span>Featured Tonight</span>
              <span className="inline-flex items-center gap-1 text-[#F5F1E8]/60">
                {paused && <Pause className="w-2.5 h-2.5" />}
                {activeIndex + 1} / {slides.length}
              </span>
            </div>

            <Link to={`/movie/${currentSlide.tmdbId}`} className="block group">
              <h3 className="font-serif text-2xl text-[#F5F1E8] group-hover:text-[#C9A96E] transition-colors leading-tight">
                {currentSlide.title}
              </h3>
              <div className="flex items-center gap-2 text-xs text-[#F5F1E8]/75 mt-1">
                {currentSlide.releaseYear && <span>{currentSlide.releaseYear}</span>}
                {currentSlide.genres?.[0] && (
                  <>
                    <span>•</span>
                    <span>{currentSlide.genres[0]}</span>
                  </>
                )}
                {currentSlide.rating > 0 && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-[#C9A96E]">
                      <Star className="w-3 h-3 fill-current" />
                      {currentSlide.rating.toFixed(1)}
                    </span>
                  </>
                )}
              </div>
            </Link>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <Link
                to={`/movie/${currentSlide.tmdbId}`}
                className="text-xs font-medium text-[#C9A96E] hover:underline inline-flex items-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" /> View Details
              </Link>
              {slides.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={goPrev}
                    aria-label="Previous featured movie"
                    className="w-7 h-7 rounded-full border border-white/20 flex items-center justify-center text-[#F5F1E8] hover:border-[#C9A96E]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={goNext}
                    aria-label="Next featured movie"
                    className="w-7 h-7 rounded-full border border-white/20 flex items-center justify-center text-[#F5F1E8] hover:border-[#C9A96E]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {slides.length > 1 && (
              <div className="flex gap-1.5 pt-0.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.tmdbId}
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Spotlight ${idx + 1}: ${s.title}`}
                    className={`h-1 rounded-full transition-all ${
                      idx === activeIndex ? 'flex-1 bg-[#C9A96E]' : 'w-5 bg-white/25 hover:bg-white/45'
                    }`}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </section>
  );
};
