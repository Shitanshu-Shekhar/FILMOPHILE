import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

export const Footer = () => (
  <footer className="border-t border-cinema-border bg-cinema-surface/60 mt-20">
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2 space-y-3">
          <BrandMark />
          <p className="font-serif italic text-lg text-cinema-gold">
            "Where Every Mood Finds Its Movie."
          </p>
          <p className="text-xs text-cinema-muted max-w-md leading-relaxed">
            FILMOPHILE is a personalized movie discovery and recommendation platform focused on
            Bollywood and Hollywood cinema. We help you locate verified, legal viewing options
            across OTT platforms and official channels in India. We do not host or stream
            unauthorized content.
          </p>
        </div>

        <div>
          <h4 className="text-xs uppercase tracking-[0.18em] text-cinema-gold font-semibold mb-4">
            Discover
          </h4>
          <ul className="space-y-2.5 text-sm text-cinema-muted">
            <li><Link to="/bollywood" className="hover:text-cinema-ink transition-colors">Bollywood</Link></li>
            <li><Link to="/hollywood" className="hover:text-cinema-ink transition-colors">Hollywood</Link></li>
            <li><Link to="/trending" className="hover:text-cinema-ink transition-colors">Trending</Link></li>
            <li><Link to="/hidden-gems" className="hover:text-cinema-ink transition-colors">Hidden Gems</Link></li>
            <li><Link to="/free-movies" className="hover:text-cinema-ink transition-colors">Watch Free Movies</Link></li>
            <li><Link to="/series" className="hover:text-cinema-ink transition-colors">OTT Web Series</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs uppercase tracking-[0.18em] text-cinema-gold font-semibold mb-4">
            Intelligence
          </h4>
          <ul className="space-y-2.5 text-sm text-cinema-muted">
            <li><Link to="/ai-finder" className="hover:text-cinema-ink transition-colors">AI Movie Finder</Link></li>
            <li><Link to="/match" className="hover:text-cinema-ink transition-colors">Find a Movie Together</Link></li>
            <li><Link to="/profile" className="hover:text-cinema-ink transition-colors">Your Movie DNA</Link></li>
            <li><Link to="/watchlist" className="hover:text-cinema-ink transition-colors">Watchlist</Link></li>
          </ul>
        </div>
      </div>

      <div className="mt-10 pt-6 border-t border-cinema-border/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-cinema-muted">
        <p>© {new Date().getFullYear()} FILMOPHILE. Crafted for cinema lovers.</p>
        <p>
          Movie metadata &amp; watch availability powered by{' '}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noreferrer"
            className="text-cinema-ink underline underline-offset-2 hover:text-cinema-gold"
          >
            TMDB
          </a>
          {' '}&amp; JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </div>
    </div>
  </footer>
);
