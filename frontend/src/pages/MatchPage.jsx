import { useState } from 'react';
import { Users, Sparkles, Loader2, HeartHandshake } from 'lucide-react';
import { motion } from 'framer-motion';
import { aiApi } from '../services/aiApi';
import { GENRES, MOODS } from '../utils/constants';
import { MovieCard } from '../components/MovieCard';
import { ConfigNotice } from '../components/ConfigNotice';

const PersonPanel = ({ title, value, onChange }) => {
  const toggle = (field, item) => {
    const list = value[field];
    onChange({
      ...value,
      [field]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
    });
  };

  return (
    <div className="cinema-card rounded-2xl p-6 space-y-5">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-cinema-gold font-semibold mb-1">{title}</p>
        <input
          type="text"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          placeholder="Name"
          className="cinema-input w-full rounded-lg px-3.5 py-2 text-sm mt-1"
        />
      </div>

      <div>
        <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
          Preferred Industry
        </label>
        <div className="grid grid-cols-3 gap-2">
          {['Bollywood', 'Hollywood', 'Both'].map((ind) => (
            <button
              key={ind}
              type="button"
              onClick={() => onChange({ ...value, industry: ind })}
              className={`py-2 rounded-lg text-xs border transition-colors ${
                value.industry === ind
                  ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold font-medium'
                  : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
              }`}
            >
              {ind}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
          Favourite Genres
        </label>
        <div className="flex flex-wrap gap-1.5">
          {GENRES.slice(0, 12).map((g) => {
            const active = value.genres.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => toggle('genres', g)}
                className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                  active
                    ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                    : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
          Current Mood
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MOODS.slice(0, 8).map((m) => {
            const active = value.moods.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggle('moods', m.id)}
                className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                  active
                    ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                    : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const MatchPage = () => {
  const [personA, setPersonA] = useState({ name: 'Viewer 1', industry: 'Bollywood', genres: ['Thriller', 'Mystery'], moods: ['Curious'] });
  const [personB, setPersonB] = useState({ name: 'Viewer 2', industry: 'Hollywood', genres: ['Thriller', 'Sci-Fi'], moods: ['Mind-blown'] });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleMatch = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await aiApi.match({ personA, personB });
      setResult(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <header className="text-center max-w-2xl mx-auto mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2 inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" /> Two-Person Movie Matching
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink">Find a Movie Together</h1>
        <p className="text-sm sm:text-base text-cinema-muted mt-3">
          Enter both tastes below. FILMOPHILE finds the cinematic overlap and ranks verified films
          you will both genuinely enjoy.
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <PersonPanel title="Viewer One" value={personA} onChange={setPersonA} />
        <PersonPanel title="Viewer Two" value={personB} onChange={setPersonB} />
      </div>

      <div className="text-center mb-12">
        <button
          onClick={handleMatch}
          disabled={loading}
          className="btn-primary px-8 py-3.5 rounded-full text-sm inline-flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HeartHandshake className="w-4 h-4" />}
          {loading ? 'Calculating Shared Taste...' : 'Find Our Movie Match'}
        </button>
      </div>

      {error && <ConfigNotice error={error} onRetry={handleMatch} />}

      {result && (
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="cinema-card rounded-2xl p-7 sm:p-9 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <p className="text-[11px] uppercase tracking-[0.18em] text-cinema-gold font-semibold inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {result.engineUsed === 'gemini' ? 'Ranked by Gemini AI' : 'Hybrid Compatibility Engine'}
              </p>
              <h2 className="font-serif text-3xl text-cinema-ink">{result.summary}</h2>
              {result.sharedGenres?.length > 0 && (
                <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1">
                  <span className="text-xs text-cinema-muted self-center">Shared genres:</span>
                  {result.sharedGenres.map((g) => (
                    <span key={g} className="px-2.5 py-0.5 rounded-full text-xs bg-cinema-gold/15 text-cinema-gold border border-cinema-gold/30">
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="shrink-0 w-32 h-32 rounded-full border-2 border-cinema-gold flex flex-col items-center justify-center bg-cinema-elevated">
              <span className="font-serif text-4xl text-cinema-gold leading-none">
                {result.compatibilityScore}%
              </span>
              <span className="text-[10px] uppercase tracking-wider text-cinema-muted mt-1">
                Compatibility
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {result.recommendations.map((m) => (
              <MovieCard
                key={m.tmdbId}
                movie={m}
                fluid
                matchScore={m.matchScore}
                explanation={m.explanation}
                moodTag={m.moodTag}
              />
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
};
