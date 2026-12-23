import { SlidersHorizontal, X } from 'lucide-react';
import { GENRES, LANGUAGES, SORT_OPTIONS } from '../utils/constants';

export const FilterBar = ({ filters, onChange, onReset, hideLanguage = false }) => {
  const update = (key, value) => onChange({ ...filters, [key]: value, page: 1 });

  const hasActive = Boolean(
    filters.genre ||
      filters.yearFrom ||
      filters.yearTo ||
      filters.minRating ||
      filters.actor ||
      filters.director ||
      filters.language ||
      filters.runtimeMax ||
      (filters.sortBy && filters.sortBy !== 'popularity.desc')
  );

  return (
    <div className="cinema-card rounded-xl p-4 sm:p-5 mb-8">
      <div className="flex items-center justify-between gap-3 mb-4">
        <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-cinema-gold font-semibold">
          <SlidersHorizontal className="w-3.5 h-3.5" /> Filter &amp; Sort
        </span>
        {hasActive && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-cinema-muted hover:text-cinema-ink inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Clear filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-3">
        <select
          value={filters.genre || ''}
          onChange={(e) => update('genre', e.target.value)}
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Filter by genre"
        >
          <option value="">All Genres</option>
          {GENRES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <input
          type="number"
          min="1920"
          max={new Date().getFullYear()}
          value={filters.yearFrom || ''}
          onChange={(e) => update('yearFrom', e.target.value)}
          placeholder="Year from"
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Release year from"
        />

        <input
          type="number"
          min="1920"
          max={new Date().getFullYear()}
          value={filters.yearTo || ''}
          onChange={(e) => update('yearTo', e.target.value)}
          placeholder="Year to"
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Release year to"
        />

        <select
          value={filters.minRating || ''}
          onChange={(e) => update('minRating', e.target.value)}
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Minimum rating"
        >
          <option value="">Any Rating</option>
          <option value="6">6.0+ TMDB</option>
          <option value="7">7.0+ TMDB</option>
          <option value="7.5">7.5+ TMDB</option>
          <option value="8">8.0+ TMDB</option>
        </select>

        <input
          type="text"
          value={filters.actor || ''}
          onChange={(e) => update('actor', e.target.value)}
          placeholder="Actor name..."
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Filter by actor"
        />

        <input
          type="text"
          value={filters.director || ''}
          onChange={(e) => update('director', e.target.value)}
          placeholder="Director name..."
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Filter by director"
        />

        {!hideLanguage ? (
          <select
            value={filters.language || ''}
            onChange={(e) => update('language', e.target.value)}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
            aria-label="Filter by language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        ) : (
          <select
            value={filters.runtimeMax || ''}
            onChange={(e) => update('runtimeMax', e.target.value)}
            className="cinema-input rounded-lg px-3 py-2 text-xs"
            aria-label="Max runtime"
          >
            <option value="">Any Runtime</option>
            <option value="100">Under 100 min</option>
            <option value="130">Under 130 min</option>
            <option value="160">Under 160 min</option>
          </select>
        )}

        <select
          value={filters.sortBy || 'popularity.desc'}
          onChange={(e) => update('sortBy', e.target.value)}
          className="cinema-input rounded-lg px-3 py-2 text-xs"
          aria-label="Sort movies"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
};
