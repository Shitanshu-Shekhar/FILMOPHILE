import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trash2,
  Plus,
  Search,
  ShieldCheck,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { freeMoviesApi } from '../services/freeMoviesApi';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/formatters';

const CATEGORY_OPTIONS = [
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'hollywood', label: 'Hollywood' },
  { id: 'hindi-dubbed', label: 'Hindi Dubbed' },
  { id: 'south-indian', label: 'South Indian' },
  { id: 'classic', label: 'Classic' },
  { id: 'trending', label: 'Trending Free' },
];

export const AdminFreeMoviesPanel = () => {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState('listings');
  const [movies, setMovies] = useState([]);
  const [channels, setChannels] = useState([]);
  const [ytConfigured, setYtConfigured] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  // Manual URL add/inspect state
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [inspected, setInspected] = useState(null);
  const [selectedTmdbId, setSelectedTmdbId] = useState('');
  const [industry, setIndustry] = useState('Bollywood');
  const [language, setLanguage] = useState('hi');
  const [categories, setCategories] = useState(['bollywood']);
  const [isRightsVerified, setIsRightsVerified] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [isFree, setIsFree] = useState(false);
  const [rightsNotes, setRightsNotes] = useState('');
  const [busy, setBusy] = useState(false);

  // Add channel state
  const [channelInput, setChannelInput] = useState('');
  const [channelIndustry, setChannelIndustry] = useState('Bollywood');
  const [channelNotes, setChannelNotes] = useState('');
  const [discovered, setDiscovered] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const [mRes, cRes] = await Promise.all([
        freeMoviesApi.adminListMovies(statusFilter),
        freeMoviesApi.adminChannels(),
      ]);
      setMovies(mRes.data || []);
      setChannels(cRes.data || []);
      setYtConfigured(Boolean(mRes.youtubeConfigured || cRes.youtubeConfigured));
    } catch (err) {
      showToast(err.message || 'Failed to load free movie admin data.', 'error');
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleInspect = async () => {
    if (!youtubeUrl.trim()) return;
    setBusy(true);
    setInspected(null);
    try {
      const data = await freeMoviesApi.adminInspectUrl(youtubeUrl.trim());
      setInspected(data);
      const firstTmdb = data.tmdb?.candidates?.[0];
      if (firstTmdb) setSelectedTmdbId(String(firstTmdb.tmdbId));
      showToast(data.video.exists ? 'YouTube video inspected!' : 'Video not found or deleted.', data.video.exists ? 'success' : 'error');
    } catch (err) {
      showToast(err.message || 'Could not inspect URL.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMovie = async (e) => {
    e.preventDefault();
    if (!selectedTmdbId) {
      showToast('Select or enter a verified TMDB movie ID first.', 'error');
      return;
    }
    setBusy(true);
    try {
      await freeMoviesApi.adminSaveMovie({
        youtubeUrl: youtubeUrl.trim(),
        tmdbId: Number(selectedTmdbId),
        industry,
        language,
        categories,
        isRightsVerified,
        isApproved,
        isFree,
        rightsNotes,
      });
      showToast('Free movie listing saved!', 'success');
      setYoutubeUrl('');
      setInspected(null);
      setSelectedTmdbId('');
      setIsRightsVerified(false);
      setIsApproved(false);
      setIsFree(false);
      setRightsNotes('');
      refresh();
    } catch (err) {
      showToast(err.message || 'Could not save listing.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddChannel = async (e) => {
    e.preventDefault();
    if (!channelInput.trim()) return;
    setBusy(true);
    try {
      await freeMoviesApi.adminAddChannel({
        channelInput: channelInput.trim(),
        industry: channelIndustry,
        rightsNotes: channelNotes,
      });
      setChannelInput('');
      setChannelNotes('');
      showToast('Authorized channel added!', 'success');
      refresh();
    } catch (err) {
      showToast(err.message || 'Could not add channel.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscoverChannel = async (channelId) => {
    setBusy(true);
    setDiscovered([]);
    try {
      const items = await freeMoviesApi.adminDiscoverChannel({ channelId, query: 'full movie', maxResults: 10 });
      setDiscovered(items);
      showToast(`Found ${items.length} full-length candidates for review.`, 'success');
    } catch (err) {
      showToast(err.message || 'Channel discovery failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleFlags = async (m, patch) => {
    try {
      await freeMoviesApi.adminUpdateMovie(m._id, patch);
      showToast('Listing updated.', 'success');
      refresh();
    } catch (err) {
      showToast(err.message || 'Update failed.', 'error');
    }
  };

  const recheck = async (id) => {
    try {
      const res = await freeMoviesApi.adminRecheckMovie(id);
      showToast(`Availability: ${res.data.availabilityStatus}`, 'info');
      refresh();
    } catch (err) {
      showToast(err.message || 'Recheck failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {!ytConfigured && (
        <div className="rounded-xl border border-cinema-gold/40 bg-cinema-gold/10 px-4 py-3 text-xs text-cinema-ink">
          <strong className="text-cinema-gold">YOUTUBE_API_KEY not configured yet.</strong> Add it to{' '}
          <code className="font-mono">backend/.env</code> (and Vercel Environment Variables) to enable live YouTube URL inspection, channel discovery, and periodic availability checks.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'listings', label: `Listings (${movies.length})` },
          { id: 'add', label: 'Add & Verify YouTube URL' },
          { id: 'channels', label: `Authorized Channels (${channels.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
              subTab === t.id
                ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* LISTINGS MODERATION */}
      {subTab === 'listings' && (
        <div className="space-y-4">
          <div className="flex gap-2 text-xs">
            {[
              { id: '', label: 'All' },
              { id: 'approved', label: 'Approved & Live' },
              { id: 'pending', label: 'Pending Verification' },
              { id: 'unavailable', label: 'Unavailable / Rejected' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1 rounded-full border ${
                  statusFilter === f.id ? 'border-cinema-gold text-cinema-gold' : 'border-cinema-border text-cinema-muted'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {movies.length === 0 ? (
            <div className="cinema-card rounded-xl p-8 text-center text-sm text-cinema-muted">
              No free movie listings found in this view. Use <strong>Add &amp; Verify YouTube URL</strong> or scan an authorized channel.
            </div>
          ) : (
            <div className="space-y-3">
              {movies.map((m) => (
                <div key={m._id} className="cinema-card rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-4">
                  <div className="w-16 h-24 rounded overflow-hidden bg-cinema-elevated shrink-0">
                    {(m.posterUrl || m.thumbnailUrl) && (
                      <img src={m.posterUrl || m.thumbnailUrl} alt={m.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-cinema-ink">{m.title} ({m.releaseYear || '—'})</p>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cinema-elevated border border-cinema-border text-cinema-muted">
                        {m.availabilityStatus}
                      </span>
                      {m.isApproved && m.isRightsVerified && m.isFree && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">FREE LIVE</span>
                      )}
                    </div>
                    <p className="text-xs text-cinema-muted truncate">
                      Channel: {m.channelName} • TMDB #{m.tmdbId} • {m.industry} • Checked {formatDate(m.lastVerifiedAt)}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        onClick={() => toggleFlags(m, { isRightsVerified: !m.isRightsVerified })}
                        className={`text-[11px] px-2.5 py-1 rounded-full border ${
                          m.isRightsVerified ? 'border-emerald-500 text-emerald-500' : 'border-cinema-border text-cinema-muted'
                        }`}
                      >
                        {m.isRightsVerified ? '✓ Rights Verified' : 'Verify Rights'}
                      </button>
                      <button
                        onClick={() => toggleFlags(m, { isApproved: !m.isApproved, isFree: !m.isApproved ? true : m.isFree })}
                        className={`text-[11px] px-2.5 py-1 rounded-full border ${
                          m.isApproved ? 'border-cinema-gold text-cinema-gold' : 'border-cinema-border text-cinema-muted'
                        }`}
                      >
                        {m.isApproved ? 'Approved' : 'Approve & Mark Free'}
                      </button>
                      <button
                        onClick={() => toggleFlags(m, { availabilityStatus: 'rejected', isApproved: false })}
                        className="text-[11px] px-2.5 py-1 rounded-full border border-cinema-border text-cinema-muted hover:text-cinema-crimson"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.youtube.com/watch?v=${m.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary p-2 rounded-lg"
                      title="Open on YouTube"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button onClick={() => recheck(m._id)} className="btn-secondary p-2 rounded-lg" title="Re-verify YouTube availability">
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        await freeMoviesApi.adminDeleteMovie(m._id);
                        refresh();
                      }}
                      className="btn-secondary p-2 rounded-lg text-cinema-crimson"
                      title="Remove listing"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ADD & VERIFY URL */}
      {subTab === 'add' && (
        <form onSubmit={handleSaveMovie} className="cinema-card rounded-2xl p-6 space-y-5">
          <h3 className="font-serif text-2xl text-cinema-ink">Add &amp; Verify YouTube Movie</h3>
          <div className="flex gap-2.5">
            <input
              type="text"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="Paste YouTube movie URL (e.g. https://www.youtube.com/watch?v=...)"
              className="cinema-input flex-1 rounded-lg px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              disabled={busy || !youtubeUrl.trim()}
              onClick={handleInspect}
              className="btn-secondary px-5 py-2.5 rounded-lg text-xs inline-flex items-center gap-1.5"
            >
              <Search className="w-4 h-4" /> Inspect Video
            </button>
          </div>

          {inspected && (
            <div className="rounded-xl border border-cinema-border bg-cinema-elevated/60 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-cinema-ink text-sm">{inspected.video.youtubeTitle || 'Video not found'}</strong>
                {inspected.isAuthorizedChannel ? (
                  <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Authorized Channel
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-cinema-crimson font-semibold">
                    <XCircle className="w-3.5 h-3.5" /> Channel not in allowlist
                  </span>
                )}
              </div>
              <p className="text-cinema-muted">
                Channel: <span className="text-cinema-ink">{inspected.video.channelName}</span> • Duration:{' '}
                <span className="text-cinema-ink">{inspected.video.durationMinutes} min</span> • Embeddable:{' '}
                <span className="text-cinema-ink">{inspected.video.embeddable ? 'Yes' : 'No'}</span> • India Available:{' '}
                <span className="text-cinema-ink">{inspected.video.availableInIndia ? 'Yes' : 'No'}</span>
              </p>

              {inspected.tmdb?.candidates?.length > 0 && (
                <div>
                  <p className="uppercase tracking-wider text-cinema-gold mb-2 font-semibold">Select Matching TMDB Movie:</p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {inspected.tmdb.candidates.map((c) => (
                      <button
                        key={c.tmdbId}
                        type="button"
                        onClick={() => setSelectedTmdbId(String(c.tmdbId))}
                        className={`p-2 rounded-lg border text-left flex items-center gap-2.5 ${
                          String(c.tmdbId) === selectedTmdbId
                            ? 'border-cinema-gold bg-cinema-gold/15'
                            : 'border-cinema-border bg-cinema-surface'
                        }`}
                      >
                        <div className="w-8 h-12 rounded bg-cinema-elevated overflow-hidden shrink-0">
                          {c.posterUrl && <img src={c.posterUrl} alt={c.title} className="w-full h-full object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-cinema-ink truncate">{c.title}</p>
                          <p className="text-[11px] text-cinema-muted">#{c.tmdbId} • {c.releaseYear}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-cinema-muted mb-1">Matched TMDB ID</label>
              <input
                required
                type="number"
                value={selectedTmdbId}
                onChange={(e) => setSelectedTmdbId(e.target.value)}
                placeholder="e.g. 27205"
                className="cinema-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-cinema-muted mb-1">Industry</label>
              <select value={industry} onChange={(e) => setIndustry(e.target.value)} className="cinema-input w-full rounded-lg px-3 py-2 text-sm">
                <option value="Bollywood">Bollywood</option>
                <option value="Hollywood">Hollywood</option>
                <option value="Hindi Dubbed">Hindi Dubbed</option>
                <option value="South Indian">South Indian</option>
                <option value="World">World</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-cinema-muted mb-1">Language Code</label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="hi, en, ta, te..."
                className="cinema-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-cinema-muted mb-2">Categories</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((c) => {
                const active = categories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setCategories((prev) =>
                        active ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`px-3 py-1.5 rounded-full text-xs border ${
                      active ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold' : 'border-cinema-border text-cinema-muted'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            value={rightsNotes}
            onChange={(e) => setRightsNotes(e.target.value)}
            placeholder="Rights verification notes (e.g. Official distributor upload on studio channel)..."
            className="cinema-input w-full rounded-lg px-3.5 py-2 text-sm"
          />

          <div className="flex flex-wrap gap-5 text-xs text-cinema-ink">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isRightsVerified} onChange={(e) => setIsRightsVerified(e.target.checked)} className="accent-emerald-500" />
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Distribution rights verified
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" disabled={!isRightsVerified} checked={isApproved && isRightsVerified} onChange={(e) => setIsApproved(e.target.checked)} className="accent-[#C9A96E]" />
              Approve for public listing
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" disabled={!isRightsVerified} checked={isFree && isRightsVerified} onChange={(e) => setIsFree(e.target.checked)} className="accent-emerald-500" />
              Mark FREE (verified legal free)
            </label>
          </div>

          <button type="submit" disabled={busy} className="btn-primary px-6 py-2.5 rounded-full text-sm">
            {busy ? 'Saving...' : 'Save Movie Listing'}
          </button>
        </form>
      )}

      {/* AUTHORIZED CHANNELS */}
      {subTab === 'channels' && (
        <div className="space-y-6">
          <form onSubmit={handleAddChannel} className="cinema-card rounded-2xl p-6 space-y-4">
            <h3 className="font-serif text-2xl text-cinema-ink">Add Authorized YouTube Channel</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                type="text"
                value={channelInput}
                onChange={(e) => setChannelInput(e.target.value)}
                placeholder="@handle, channel URL, or UC... ID"
                className="cinema-input sm:col-span-2 rounded-lg px-3.5 py-2.5 text-sm"
              />
              <select value={channelIndustry} onChange={(e) => setChannelIndustry(e.target.value)} className="cinema-input rounded-lg px-3 py-2 text-sm">
                <option value="Bollywood">Bollywood</option>
                <option value="Hollywood">Hollywood</option>
                <option value="South Indian">South Indian</option>
                <option value="Hindi Dubbed">Hindi Dubbed</option>
                <option value="Classic">Classic</option>
                <option value="Mixed">Mixed</option>
              </select>
            </div>
            <input
              type="text"
              value={channelNotes}
              onChange={(e) => setChannelNotes(e.target.value)}
              placeholder="Studio / licensing notes..."
              className="cinema-input w-full rounded-lg px-3.5 py-2 text-sm"
            />
            <button type="submit" disabled={busy} className="btn-primary px-5 py-2.5 rounded-full text-xs inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Authorized Channel
            </button>
          </form>

          <div className="space-y-3">
            {channels.map((ch) => (
              <div key={ch._id} className="cinema-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {ch.thumbnailUrl ? (
                    <img src={ch.thumbnailUrl} alt={ch.channelName} className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-cinema-elevated flex items-center justify-center">
                      <Radio className="w-4 h-4 text-cinema-gold" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-cinema-ink truncate">{ch.channelName}</p>
                    <p className="text-[11px] text-cinema-muted">{ch.industry} • {ch.channelId}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDiscoverChannel(ch.channelId)}
                    disabled={busy || !ch.isAuthorized}
                    className="btn-secondary px-3 py-1.5 rounded-full text-xs"
                  >
                    Scan Full Movies
                  </button>
                  <button
                    onClick={async () => {
                      await freeMoviesApi.adminToggleChannel(ch._id);
                      refresh();
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs border ${
                      ch.isAuthorized ? 'border-emerald-500 text-emerald-500' : 'border-cinema-border text-cinema-muted'
                    }`}
                  >
                    {ch.isAuthorized ? 'Authorized' : 'Paused'}
                  </button>
                  <button
                    onClick={async () => {
                      await freeMoviesApi.adminDeleteChannel(ch._id);
                      refresh();
                    }}
                    className="btn-secondary p-2 rounded-lg text-cinema-crimson"
                    aria-label="Delete channel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {discovered.length > 0 && (
            <div className="cinema-card rounded-2xl p-6 space-y-4">
              <h4 className="font-serif text-2xl text-cinema-ink">Discovered Candidates (Pending Rights Review)</h4>
              <div className="space-y-3">
                {discovered.map((d) => (
                  <div key={d.youtubeVideoId} className="p-3 rounded-xl bg-cinema-elevated border border-cinema-border flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-cinema-ink truncate">{d.youtubeTitle}</p>
                      <p className="text-cinema-muted">{d.durationMinutes} min • IN: {d.availableInIndia ? 'Yes' : 'No'} • Embed: {d.embeddable ? 'Yes' : 'No'}</p>
                    </div>
                    {d.alreadyAdded ? (
                      <span className="text-emerald-500 font-medium">Already Listed</span>
                    ) : (
                      <button
                        onClick={() => {
                          setYoutubeUrl(`https://www.youtube.com/watch?v=${d.youtubeVideoId}`);
                          setSubTab('add');
                        }}
                        className="btn-primary px-3.5 py-1.5 rounded-full text-xs"
                      >
                        Review &amp; Match TMDB
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
