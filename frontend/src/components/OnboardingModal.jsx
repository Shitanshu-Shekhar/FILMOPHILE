import { useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/authApi';
import { useToast } from '../context/ToastContext';
import { GENRES, INDUSTRIES } from '../utils/constants';

export const OnboardingModal = () => {
  const { user, showOnboarding, setShowOnboarding, updateUser } = useAuth();
  const { showToast } = useToast();

  const [industry, setIndustry] = useState('Both');
  const [genres, setGenres] = useState(['Thriller', 'Drama']);
  const [actors, setActors] = useState('');
  const [favouriteMovies, setFavouriteMovies] = useState('');
  const [languages, setLanguages] = useState(['en', 'hi']);
  const [saving, setSaving] = useState(false);

  if (!showOnboarding || !user) return null;

  const toggleItem = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const actorList = actors
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const favMovieList = favouriteMovies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title, idx) => ({ tmdbId: -(idx + 1), title, posterPath: null }));

      const res = await authApi.completeOnboarding({
        preferredIndustries: [industry],
        favouriteGenres: genres,
        favouriteActors: actorList,
        favouriteMovies: favMovieList,
        preferredLanguages: languages,
      });
      updateUser(res.user);
      setShowOnboarding(false);
      showToast('Your cinema profile is ready. Welcome to FILMOPHILE!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12 }}
          className="cinema-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 relative"
        >
          <button
            onClick={() => setShowOnboarding(false)}
            className="absolute top-5 right-5 text-cinema-muted hover:text-cinema-ink"
            aria-label="Skip onboarding"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-cinema-gold font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Personalize FILMOPHILE
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-cinema-ink mb-2">
            Craft Your Taste Profile
          </h2>
          <p className="text-sm text-cinema-muted mb-6">
            A quick calibration so our AI understands your cinema instincts from day one.
          </p>

          <div className="space-y-6">
            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-cinema-muted mb-2.5">
                Bollywood or Hollywood?
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {INDUSTRIES.map((ind) => (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => setIndustry(ind.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      industry === ind.id
                        ? 'border-cinema-gold bg-cinema-gold/10'
                        : 'border-cinema-border hover:border-cinema-gold/50'
                    }`}
                  >
                    <p className="text-sm font-medium text-cinema-ink flex items-center justify-between">
                      {ind.label}
                      {industry === ind.id && <Check className="w-3.5 h-3.5 text-cinema-gold" />}
                    </p>
                    <p className="text-[11px] text-cinema-muted mt-0.5">{ind.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-cinema-muted mb-2.5">
                Favourite Genres
              </label>
              <div className="flex flex-wrap gap-2">
                {GENRES.slice(0, 14).map((g) => {
                  const active = genres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleItem(genres, setGenres, g)}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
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

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-cinema-muted mb-2">
                  Favourite Actors (comma-separated)
                </label>
                <input
                  type="text"
                  value={actors}
                  onChange={(e) => setActors(e.target.value)}
                  placeholder="Irrfan Khan, Leonardo DiCaprio..."
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-cinema-muted mb-2">
                  Favourite Movies
                </label>
                <input
                  type="text"
                  value={favouriteMovies}
                  onChange={(e) => setFavouriteMovies(e.target.value)}
                  placeholder="Drishyam, Inception, Swades..."
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-cinema-muted mb-2.5">
                Preferred Languages
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { code: 'hi', label: 'Hindi' },
                  { code: 'en', label: 'English' },
                  { code: 'ta', label: 'Tamil' },
                  { code: 'te', label: 'Telugu' },
                  { code: 'ml', label: 'Malayalam' },
                  { code: 'ko', label: 'Korean' },
                ].map((l) => {
                  const active = languages.includes(l.code);
                  return (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => toggleItem(languages, setLanguages, l.code)}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                        active
                          ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                          : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-cinema-border">
              <button
                type="button"
                onClick={() => setShowOnboarding(false)}
                className="btn-secondary px-4 py-2.5 rounded-lg text-sm"
              >
                Skip for now
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="btn-primary px-6 py-2.5 rounded-lg text-sm"
              >
                {saving ? 'Saving...' : 'Save Taste Profile'}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
