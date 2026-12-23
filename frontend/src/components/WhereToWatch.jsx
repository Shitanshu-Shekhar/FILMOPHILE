import { ExternalLink, ShieldCheck, Tv, PlayCircle, ShoppingBag, Bookmark } from 'lucide-react';
import { safeExternalUrl } from '../utils/formatters';
import { useWatchlist } from '../context/WatchlistContext';

const ProviderBadge = ({ item, actionPrefix }) => {
  const href = safeExternalUrl(item.officialUrl);
  const label =
    item.providerType === 'youtube' && item.availabilityType === 'free'
      ? 'Watch Free on YouTube'
      : `${actionPrefix} ${item.providerName}`;

  const content = (
    <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg border border-cinema-border bg-cinema-elevated hover:border-cinema-gold transition-colors">
      {item.logoUrl ? (
        <img
          src={item.logoUrl}
          alt={item.providerName}
          className="w-8 h-8 rounded-md object-cover shrink-0"
        />
      ) : (
        <div className="w-8 h-8 rounded-md bg-cinema-surface border border-cinema-border flex items-center justify-center shrink-0">
          <PlayCircle className="w-4 h-4 text-cinema-gold" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-cinema-ink truncate">{label}</p>
        <p className="text-[11px] text-cinema-muted truncate">
          {item.channelTitle ? `Official channel: ${item.channelTitle}` : `Source: ${item.verificationSource}`}
        </p>
      </div>
      {href && <ExternalLink className="w-3.5 h-3.5 text-cinema-muted shrink-0" />}
    </div>
  );

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="block">
        {content}
      </a>
    );
  }
  return content;
};

export const WhereToWatch = ({ data, loading, movie }) => {
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const saved = movie ? isInWatchlist(movie.tmdbId) : false;

  if (loading) {
    return (
      <div className="cinema-card rounded-xl p-6 space-y-3">
        <div className="h-6 w-40 skeleton rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="h-14 skeleton rounded-lg" />
          <div className="h-14 skeleton rounded-lg" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { categories, country, lastVerifiedAt, hasAnyOption, attribution, tmdbWatchPage } = data;
  const formattedDate = lastVerifiedAt
    ? new Date(lastVerifiedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Recently';

  return (
    <div className="cinema-card rounded-xl p-6 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl sm:text-3xl text-cinema-ink">Where to Watch</h3>
          <p className="text-xs text-cinema-muted mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cinema-gold" />
            Verified legal availability • Country: <strong className="text-cinema-ink">{country}</strong> • Checked {formattedDate}
          </p>
        </div>
        {safeExternalUrl(tmdbWatchPage) && (
          <a
            href={safeExternalUrl(tmdbWatchPage)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cinema-gold hover:underline inline-flex items-center gap-1"
          >
            View on TMDB <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {!hasAnyOption ? (
        <div className="rounded-lg border border-cinema-border bg-cinema-elevated/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-cinema-ink">
              No verified legal streaming option found
            </p>
            <p className="text-xs text-cinema-muted mt-1">
              Save this film to your watchlist so you can check back as regional OTT rights update.
            </p>
          </div>
          {movie && (
            <button
              onClick={() => toggleWatchlist(movie)}
              className="btn-secondary px-4 py-2 rounded-md text-xs inline-flex items-center gap-2 shrink-0"
            >
              <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
              {saved ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {categories.free?.length > 0 && (
            <div>
              <h4 className="text-xs uppercase tracking-[0.16em] text-cinema-gold font-semibold mb-2.5 flex items-center gap-1.5">
                <PlayCircle className="w-3.5 h-3.5" /> Free (Authorized)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.free.map((item, i) => (
                  <ProviderBadge key={`free-${item.providerName}-${i}`} item={item} actionPrefix="Watch Free on" />
                ))}
              </div>
            </div>
          )}

          {categories.subscription?.length > 0 && (
            <div>
              <h4 className="text-xs uppercase tracking-[0.16em] text-cinema-gold font-semibold mb-2.5 flex items-center gap-1.5">
                <Tv className="w-3.5 h-3.5" /> Subscription OTT
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.subscription.map((item, i) => (
                  <ProviderBadge key={`sub-${item.providerName}-${i}`} item={item} actionPrefix="Watch on" />
                ))}
              </div>
            </div>
          )}

          {(categories.rent?.length > 0 || categories.buy?.length > 0) && (
            <div>
              <h4 className="text-xs uppercase tracking-[0.16em] text-cinema-gold font-semibold mb-2.5 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" /> Rent or Buy
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.rent?.map((item, i) => (
                  <ProviderBadge key={`rent-${item.providerName}-${i}`} item={item} actionPrefix="Rent on" />
                ))}
                {categories.buy?.map((item, i) => (
                  <ProviderBadge key={`buy-${item.providerName}-${i}`} item={item} actionPrefix="Buy on" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-cinema-muted leading-relaxed border-t border-cinema-border/70 pt-3">
        {attribution}
      </p>
    </div>
  );
};
