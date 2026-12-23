import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dna, Sparkles, Clock, Bookmark, Settings, Check, Heart } from 'lucide-react';
import { userApi } from '../services/userApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MovieDnaCharts } from '../components/MovieDnaCharts';
import { MovieCarousel } from '../components/MovieCarousel';
import { GENRES } from '../utils/constants';
import { formatDate } from '../utils/formatters';

export const ProfilePage = () => {
  const { updateUser, setShowOnboarding } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('dna');
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [prefsForm, setPrefsForm] = useState({
    name: '',
    preferredIndustries: ['Both'],
    favouriteGenres: [],
    favouriteActors: '',
    favouriteDirectors: '',
  });

  useEffect(() => {
    setLoading(true);
    userApi
      .dashboard()
      .then((data) => {
        setDashboard(data);
        setPrefsForm({
          name: data.user?.name || '',
          preferredIndustries: data.user?.preferredIndustries || ['Both'],
          favouriteGenres: data.user?.favouriteGenres || [],
          favouriteActors: (data.user?.favouriteActors || []).join(', '),
          favouriteDirectors: (data.user?.favouriteDirectors || []).join(', '),
        });
      })
      .catch((err) => showToast(err.message || 'Could not load profile.', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const savePreferences = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await userApi.updateProfile({
        name: prefsForm.name,
        preferredIndustries: prefsForm.preferredIndustries,
        favouriteGenres: prefsForm.favouriteGenres,
        favouriteActors: prefsForm.favouriteActors.split(',').map((s) => s.trim()).filter(Boolean),
        favouriteDirectors: prefsForm.favouriteDirectors.split(',').map((s) => s.trim()).filter(Boolean),
      });
      updateUser(res.user);
      const refreshed = await userApi.dashboard();
      setDashboard(refreshed);
      showToast('Preferences updated and Movie DNA recalculated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 space-y-5">
        <div className="h-12 w-64 skeleton rounded" />
        <div className="h-64 skeleton rounded-2xl" />
      </div>
    );
  }

  const dna = dashboard?.movieDna;
  const user = dashboard?.user;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-cinema-border">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-cinema-gold/15 border border-cinema-gold/40 flex items-center justify-center font-serif text-3xl text-cinema-gold">
            {user?.name?.charAt(0)?.toUpperCase() || 'F'}
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-cinema-gold font-semibold">
              Cinema Profile
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-cinema-ink leading-tight">
              {user?.name}
            </h1>
            <p className="text-xs text-cinema-muted mt-0.5">{user?.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-center">
          <div className="cinema-card rounded-xl px-4 py-2.5">
            <p className="font-serif text-2xl text-cinema-ink">{dna?.stats?.watchlistCount || 0}</p>
            <p className="text-[10px] uppercase tracking-wider text-cinema-muted">Watchlist</p>
          </div>
          <div className="cinema-card rounded-xl px-4 py-2.5">
            <p className="font-serif text-2xl text-cinema-ink">{dna?.stats?.watchedCount || 0}</p>
            <p className="text-[10px] uppercase tracking-wider text-cinema-muted">Watched</p>
          </div>
          <div className="cinema-card rounded-xl px-4 py-2.5">
            <p className="font-serif text-2xl text-cinema-gold">{dna?.stats?.likedCount || 0}</p>
            <p className="text-[10px] uppercase tracking-wider text-cinema-muted">Liked</p>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'dna', label: 'Your Movie DNA', icon: Dna },
          { id: 'activity', label: 'Watch History', icon: Clock },
          { id: 'ai', label: 'AI History', icon: Sparkles },
          { id: 'settings', label: 'Preferences', icon: Settings },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-xs font-medium border inline-flex items-center gap-2 transition-colors ${
              tab === id
                ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
        <button
          onClick={() => setShowOnboarding(true)}
          className="px-4 py-2 rounded-full text-xs border border-cinema-border text-cinema-muted hover:text-cinema-gold hover:border-cinema-gold transition-colors ml-auto"
        >
          Recalibrate Taste Wizard
        </button>
      </div>

      {tab === 'dna' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-3xl text-cinema-ink">Your Movie DNA</h2>
            <p className="text-sm text-cinema-muted mt-1">
              Your Movie DNA shows what kind of cinema you naturally enjoy.
            </p>
          </div>
          <MovieDnaCharts dna={dna} />
        </section>
      )}

      {tab === 'activity' && (
        <section className="space-y-8">
          {dashboard?.likedMovies?.length > 0 && (
            <MovieCarousel title="Liked Films" movies={dashboard.likedMovies} />
          )}
          {dashboard?.watchedMovies?.length > 0 && (
            <MovieCarousel title="Watched Movies" movies={dashboard.watchedMovies} />
          )}
          {dashboard?.recentlyViewed?.length > 0 ? (
            <MovieCarousel title="Recently Viewed" movies={dashboard.recentlyViewed} />
          ) : (
            <div className="cinema-card rounded-xl p-10 text-center space-y-3">
              <Heart className="w-6 h-6 text-cinema-gold mx-auto" />
              <p className="font-serif text-2xl text-cinema-ink">No viewing history yet</p>
              <p className="text-sm text-cinema-muted">
                Open movie details, mark films as watched, or like recommendations to populate your timeline.
              </p>
              <Link to="/ai-finder" className="btn-primary px-5 py-2 rounded-full text-xs inline-block mt-2">
                Discover Movies
              </Link>
            </div>
          )}
        </section>
      )}

      {tab === 'ai' && (
        <section className="space-y-4">
          <h2 className="font-serif text-3xl text-cinema-ink">AI Recommendation History</h2>
          {dashboard?.recommendationHistory?.length > 0 ? (
            <div className="space-y-4">
              {dashboard.recommendationHistory.map((item) => (
                <div key={item._id} className="cinema-card rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="uppercase tracking-wider text-cinema-gold font-semibold">
                      {item.source?.replace('_', ' ')} • {item.engineUsed === 'gemini' ? 'Gemini AI' : 'Hybrid Engine'}
                    </span>
                    <span className="text-cinema-muted">{formatDate(item.createdAt)}</span>
                  </div>
                  {item.inputPreferences?.prompt && (
                    <p className="text-sm italic text-cinema-ink">&ldquo;{item.inputPreferences.prompt}&rdquo;</p>
                  )}
                  {item.inputPreferences?.message && (
                    <p className="text-sm italic text-cinema-ink">&ldquo;{item.inputPreferences.message}&rdquo;</p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(item.recommendations || []).map((r) => (
                      <Link
                        key={r.tmdbId}
                        to={`/movie/${r.tmdbId}`}
                        className="px-3 py-1 rounded-full text-xs bg-cinema-elevated border border-cinema-border hover:border-cinema-gold transition-colors text-cinema-ink"
                      >
                        {r.title}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="cinema-card rounded-xl p-10 text-center space-y-3">
              <Bookmark className="w-6 h-6 text-cinema-gold mx-auto" />
              <p className="font-serif text-2xl text-cinema-ink">No AI sessions recorded yet</p>
              <Link to="/ai-finder" className="btn-primary px-5 py-2 rounded-full text-xs inline-block">
                Try AI Movie Finder
              </Link>
            </div>
          )}
        </section>
      )}

      {tab === 'settings' && (
        <form onSubmit={savePreferences} className="cinema-card rounded-2xl p-6 sm:p-8 max-w-2xl space-y-6">
          <h2 className="font-serif text-3xl text-cinema-ink">Account Preferences</h2>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Name</label>
            <input
              type="text"
              value={prefsForm.name}
              onChange={(e) => setPrefsForm((f) => ({ ...f, name: e.target.value }))}
              className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
              Preferred Industry
            </label>
            <div className="flex gap-2">
              {['Bollywood', 'Hollywood', 'Both'].map((ind) => {
                const active = prefsForm.preferredIndustries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setPrefsForm((f) => ({ ...f, preferredIndustries: [ind] }))}
                    className={`px-4 py-2 rounded-lg text-xs border transition-colors ${
                      active
                        ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold font-medium'
                        : 'border-cinema-border text-cinema-muted'
                    }`}
                  >
                    {ind}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
              Favourite Genres
            </label>
            <div className="flex flex-wrap gap-2">
              {GENRES.slice(0, 14).map((g) => {
                const active = prefsForm.favouriteGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setPrefsForm((f) => ({
                        ...f,
                        favouriteGenres: active
                          ? f.favouriteGenres.filter((x) => x !== g)
                          : [...f.favouriteGenres, g],
                      }))
                    }
                    className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      active
                        ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                        : 'border-cinema-border text-cinema-muted'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 inline mr-1" />}
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
                Favourite Actors
              </label>
              <input
                type="text"
                value={prefsForm.favouriteActors}
                onChange={(e) => setPrefsForm((f) => ({ ...f, favouriteActors: e.target.value }))}
                placeholder="Comma-separated"
                className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
                Favourite Directors
              </label>
              <input
                type="text"
                value={prefsForm.favouriteDirectors}
                onChange={(e) => setPrefsForm((f) => ({ ...f, favouriteDirectors: e.target.value }))}
                placeholder="Comma-separated"
                className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 rounded-full text-sm">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}
    </div>
  );
};
