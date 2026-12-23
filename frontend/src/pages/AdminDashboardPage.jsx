import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Shield, CheckCircle2, XCircle, AlertTriangle, PlayCircle, BarChart3 } from 'lucide-react';
import { adminApi } from '../services/userApi';
import { AdminFreeMoviesPanel } from '../components/AdminFreeMoviesPanel';
import { formatDate } from '../utils/formatters';

export const AdminDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState(() => (searchParams.get('tab') === 'free-movies' ? 'free-movies' : 'overview'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const switchTab = (next) => {
    setTab(next);
    if (next === 'free-movies') setSearchParams({ tab: 'free-movies' });
    else setSearchParams({});
  };

  useEffect(() => {
    adminApi
      .overview()
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14">
        <div className="h-96 skeleton rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14">
        <div className="cinema-card rounded-xl p-8 text-center text-sm text-cinema-crimson">
          {error.message || 'Unable to load admin overview.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2 inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" /> Administration
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-cinema-ink">Platform Observatory</h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => switchTab('overview')}
            className={`px-4 py-2 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 ${
              tab === 'overview' ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold' : 'border-cinema-border text-cinema-muted'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Overview
          </button>
          <button
            onClick={() => switchTab('free-movies')}
            className={`px-4 py-2 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 ${
              tab === 'free-movies' ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold' : 'border-cinema-border text-cinema-muted'
            }`}
          >
            <PlayCircle className="w-3.5 h-3.5" /> Free Movies Verification
          </button>
        </div>
      </header>

      {tab === 'free-movies' ? (
        <AdminFreeMoviesPanel />
      ) : (
        <>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Registered Users', value: data.summary.totalUsers },
          { label: 'Movies Synced', value: data.summary.totalMoviesCached },
          { label: 'AI Recommendations', value: data.summary.totalRecommendations },
          { label: 'Streaming Records', value: data.summary.totalStreamingRecords },
        ].map((kpi) => (
          <div key={kpi.label} className="cinema-card rounded-xl p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted">{kpi.label}</p>
            <p className="font-serif text-4xl text-cinema-ink mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Integration & Cache Health */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="cinema-card rounded-xl p-5 space-y-3">
          <h3 className="font-serif text-2xl text-cinema-ink">Integrations Status</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {Object.entries(data.integrations).map(([key, ok]) => (
              <div key={key} className="flex items-center justify-between p-3 rounded-lg bg-cinema-elevated border border-cinema-border">
                <span className="uppercase text-xs tracking-wider text-cinema-ink">{key}</span>
                {ok ? (
                  <CheckCircle2 className="w-4 h-4 text-cinema-gold" />
                ) : (
                  <XCircle className="w-4 h-4 text-cinema-muted" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="cinema-card rounded-xl p-5 space-y-3">
          <h3 className="font-serif text-2xl text-cinema-ink">Cache Hit Rates</h3>
          <div className="space-y-2.5 text-xs">
            {Object.entries(data.caches).map(([name, st]) => (
              <div key={name} className="flex items-center justify-between p-3 rounded-lg bg-cinema-elevated border border-cinema-border">
                <span className="uppercase tracking-wider text-cinema-ink font-medium">{name} cache</span>
                <span className="text-cinema-muted">
                  {st.size} entries • {st.hits} hits / {st.misses} misses ({st.hitRate}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Tables */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="cinema-card rounded-xl p-5">
          <h3 className="font-serif text-2xl text-cinema-ink mb-3">Most Searched</h3>
          <ul className="space-y-2 text-xs">
            {data.topSearches.length ? data.topSearches.map((s) => (
              <li key={s.query} className="flex justify-between border-b border-cinema-border/60 pb-1.5">
                <span className="text-cinema-ink truncate">{s.query}</span>
                <span className="text-cinema-gold">{s.count}</span>
              </li>
            )) : <li className="text-cinema-muted">No search logs yet.</li>}
          </ul>
        </div>

        <div className="cinema-card rounded-xl p-5">
          <h3 className="font-serif text-2xl text-cinema-ink mb-3">Popular Genres</h3>
          <ul className="space-y-2 text-xs">
            {data.popularGenres.length ? data.popularGenres.map((g) => (
              <li key={g.genre} className="flex justify-between border-b border-cinema-border/60 pb-1.5">
                <span className="text-cinema-ink">{g.genre}</span>
                <span className="text-cinema-gold">{g.count}</span>
              </li>
            )) : <li className="text-cinema-muted">No genre activity yet.</li>}
          </ul>
        </div>

        <div className="cinema-card rounded-xl p-5">
          <h3 className="font-serif text-2xl text-cinema-ink mb-3">Most Recommended</h3>
          <ul className="space-y-2 text-xs">
            {data.mostRecommended.length ? data.mostRecommended.map((m) => (
              <li key={m.tmdbId} className="flex justify-between border-b border-cinema-border/60 pb-1.5">
                <span className="text-cinema-ink truncate">{m.title}</span>
                <span className="text-cinema-gold">{m.count}</span>
              </li>
            )) : <li className="text-cinema-muted">No recommendations yet.</li>}
          </ul>
        </div>
      </div>

      {/* API Errors & Streaming Status */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="cinema-card rounded-xl p-5">
          <h3 className="font-serif text-2xl text-cinema-ink mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-cinema-crimson" /> API Failure Monitor
          </h3>
          {data.recentErrors.length ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.recentErrors.map((err) => (
                <div key={err._id} className="p-2.5 rounded-lg bg-cinema-elevated border border-cinema-border text-xs">
                  <div className="flex justify-between text-cinema-crimson font-medium">
                    <span>{err.service.toUpperCase()}</span>
                    <span className="text-cinema-muted">{formatDate(err.createdAt)}</span>
                  </div>
                  <p className="text-cinema-muted mt-1 break-words">{err.errorMessage}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-cinema-muted">No API failures logged recently.</p>
          )}
        </div>

        <div className="cinema-card rounded-xl p-5">
          <h3 className="font-serif text-2xl text-cinema-ink mb-3">Streaming Availability Status</h3>
          {data.streamingStats.length ? (
            <ul className="space-y-2.5 text-xs">
              {data.streamingStats.map((s) => (
                <li key={s._id} className="flex items-center justify-between p-3 rounded-lg bg-cinema-elevated border border-cinema-border">
                  <span className="uppercase tracking-wider text-cinema-ink font-medium">{s._id}</span>
                  <span className="text-cinema-muted">
                    {s.count} verified • latest {formatDate(s.latestVerified)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-cinema-muted">No streaming availability records verified yet.</p>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
