import { Link } from 'react-router-dom';

export const NotFoundPage = () => (
  <div className="min-h-[65vh] flex flex-col items-center justify-center text-center px-4 py-20">
    <p className="text-xs uppercase tracking-[0.24em] text-cinema-gold font-semibold mb-3">404</p>
    <h1 className="font-serif text-5xl sm:text-6xl text-cinema-ink mb-3">Scene Missing</h1>
    <p className="text-sm text-cinema-muted max-w-md mb-8">
      The reel you were looking for could not be found. Let&apos;s get you back to the main feature.
    </p>
    <Link to="/" className="btn-primary px-6 py-3 rounded-full text-sm">
      Return Home
    </Link>
  </div>
);
