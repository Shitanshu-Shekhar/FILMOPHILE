import { AlertTriangle, RefreshCw } from 'lucide-react';

export const ConfigNotice = ({ error, onRetry, compact = false }) => {
  const isTmdbMissing = error?.code === 'TMDB_NOT_CONFIGURED';

  return (
    <div
      className={`cinema-card rounded-xl ${
        compact ? 'p-5' : 'p-8 sm:p-10'
      } max-w-2xl mx-auto text-center`}
    >
      <div className="w-11 h-11 rounded-full bg-cinema-gold/10 border border-cinema-gold/30 flex items-center justify-center mx-auto mb-4">
        <AlertTriangle className="w-5 h-5 text-cinema-gold" />
      </div>
      <h3 className="font-serif text-2xl sm:text-3xl text-cinema-ink mb-2">
        {isTmdbMissing ? 'Connect TMDB to Load Live Cinema' : 'Unable to Load Data'}
      </h3>
      <p className="text-sm text-cinema-muted leading-relaxed mb-5">
        {isTmdbMissing
          ? 'FILMOPHILE displays only real, verified movie metadata—never fake placeholders. Add your TMDB_API_KEY (or TMDB_READ_ACCESS_TOKEN) to backend/.env and restart the backend server.'
          : error?.message || 'Something went wrong while fetching movie metadata.'}
      </p>
      {isTmdbMissing && (
        <div className="text-left bg-cinema-elevated border border-cinema-border rounded-lg p-3.5 text-xs font-mono text-cinema-muted mb-5 overflow-x-auto">
          TMDB_API_KEY=your_tmdb_v3_api_key
          <br />
          GEMINI_API_KEY=your_gemini_api_key
          <br />
          MONGODB_URI=mongodb+srv://...
        </div>
      )}
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary px-5 py-2.5 rounded-md text-sm inline-flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      )}
    </div>
  );
};
