import { motion } from 'framer-motion';
import { Clapperboard, Film, Flame, Tv, ExternalLink, ShieldCheck } from 'lucide-react';

// Completely standalone frontend-only directory.
// Zero TMDB, Gemini AI, backend API, or database calls.
// Every link points exclusively to official, authorized movie & series catalogues in India.
const DOWNLOAD_CATEGORIES = [
  {
    id: 'bollywood',
    title: 'Bollywood Movies',
    description:
      'Explore official Hindi cinema catalogues with verified in-app offline download options across major platforms in India.',
    ctaLabel: 'Explore Movies',
    href: 'https://www.zee5.com/movies/hindi',
    image: '/posters/poster-romance.jpg',
    icon: Clapperboard,
    accent: 'from-amber-900/70 via-black/75 to-black/95',
    sources: [
      { label: 'ZEE5 Hindi', href: 'https://www.zee5.com/movies/hindi' },
      { label: 'Prime Video', href: 'https://www.primevideo.com/' },
      { label: 'JioHotstar', href: 'https://www.hotstar.com/in/movies' },
      { label: 'Netflix India', href: 'https://www.netflix.com/in/browse/genre/10463' },
    ],
  },
  {
    id: 'hollywood',
    title: 'Hollywood Movies',
    description:
      'Browse authorized Hollywood blockbusters, digital purchases with offline downloads, and public-domain classics.',
    ctaLabel: 'Explore Movies',
    href: 'https://tv.apple.com/in',
    image: '/posters/poster-scifi.jpg',
    icon: Film,
    accent: 'from-sky-950/75 via-black/75 to-black/95',
    sources: [
      { label: 'Apple TV', href: 'https://tv.apple.com/in' },
      { label: 'Prime Video', href: 'https://www.primevideo.com/' },
      { label: 'Google TV', href: 'https://tv.google/' },
      { label: 'Public Domain (Archive.org)', href: 'https://archive.org/details/feature_films' },
    ],
  },
  {
    id: 'south-indian',
    title: 'South Indian Movies',
    description:
      'Discover authorized South Indian cinema and official Hindi-dubbed catalogues available for legal offline viewing.',
    ctaLabel: 'Explore Movies',
    href: 'https://www.primevideo.com/',
    image: '/posters/poster-action.jpg',
    icon: Flame,
    accent: 'from-rose-950/75 via-black/75 to-black/95',
    sources: [
      { label: 'Prime Video', href: 'https://www.primevideo.com/' },
      { label: 'Netflix India', href: 'https://www.netflix.com/in/' },
      { label: 'JioHotstar', href: 'https://www.hotstar.com/in/movies' },
      { label: 'Sony LIV', href: 'https://www.sonyliv.com/' },
    ],
  },
  {
    id: 'web-series',
    title: 'Web Series',
    description:
      'Access official Indian and international web series destinations that support licensed offline downloads in their apps.',
    ctaLabel: 'Explore Series',
    href: 'https://www.netflix.com/in/browse/genre/83',
    image: '/posters/poster-noir.jpg',
    icon: Tv,
    accent: 'from-emerald-950/75 via-black/75 to-black/95',
    sources: [
      { label: 'Netflix Series', href: 'https://www.netflix.com/in/browse/genre/83' },
      { label: 'Prime Video', href: 'https://www.primevideo.com/' },
      { label: 'JioHotstar', href: 'https://www.hotstar.com/in/shows' },
      { label: 'Sony LIV', href: 'https://www.sonyliv.com/' },
      { label: 'ZEE5', href: 'https://www.zee5.com/web-series' },
    ],
  },
];

export const DownloadsPage = () => {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <header className="max-w-3xl mb-10 sm:mb-12">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2 inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> Authorized External Catalogues
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
          Movie &amp; Series Downloads
        </h1>
        <p className="text-sm sm:text-base text-cinema-muted mt-3 leading-relaxed">
          Choose a category below to visit official, licensed entertainment catalogues that support
          authorized viewing and in-app offline downloads in India. FILMOPHILE does not host or
          distribute copyrighted files directly.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
        {DOWNLOAD_CATEGORIES.map((cat, idx) => {
          const Icon = cat.icon;
          return (
            <motion.article
              key={cat.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              whileHover={{ y: -5 }}
              className="group relative min-h-[340px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-cinema-border hover:border-cinema-gold/60 shadow-poster flex flex-col justify-between p-6 sm:p-8 transition-colors"
            >
              {/* Cinematic Background Artwork */}
              <img
                src={cat.image}
                alt={cat.title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className={`absolute inset-0 bg-gradient-to-t ${cat.accent}`} />

              {/* Top Icon Badge */}
              <div className="relative z-10 flex items-center justify-between gap-4">
                <span className="w-12 h-12 rounded-xl bg-black/55 border border-cinema-gold/40 backdrop-blur-sm flex items-center justify-center text-cinema-gold">
                  <Icon className="w-6 h-6" />
                </span>
                <span className="px-3 py-1 rounded-full bg-black/55 border border-white/15 text-[10px] uppercase tracking-[0.16em] text-[#F5F1E8]/85">
                  Official External Link
                </span>
              </div>

              {/* Content & CTA */}
              <div className="relative z-10 mt-auto pt-16 space-y-4">
                <div>
                  <h2 className="font-serif text-3xl sm:text-4xl text-[#F5F1E8] leading-tight">
                    {cat.title}
                  </h2>
                  <p className="text-sm text-[#F5F1E8]/80 mt-2 max-w-xl leading-relaxed">
                    {cat.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {cat.sources.map((src) => (
                    <a
                      key={src.label}
                      href={src.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] text-[#F5F1E8] transition-colors inline-flex items-center gap-1"
                    >
                      {src.label}
                      <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                    </a>
                  ))}
                </div>

                <div className="pt-2">
                  <a
                    href={cat.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-gold px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                  >
                    {cat.ctaLabel}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </motion.article>
          );
        })}
      </section>

      <footer className="mt-12 rounded-xl border border-cinema-border bg-cinema-surface/70 px-5 py-4 text-xs text-cinema-muted leading-relaxed">
        All links on this page open official external services in a new tab. Offline download
        availability depends on each platform&rsquo;s licensing, device app support, and active plan
        in India.
      </footer>
    </div>
  );
};
