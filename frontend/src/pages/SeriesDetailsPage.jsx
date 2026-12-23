import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Calendar, Globe, Layers, Play, User, Tv, Clock } from 'lucide-react';
import { seriesApi } from '../services/seriesApi';
import { WhereToWatch } from '../components/WhereToWatch';
import { SeriesCarousel } from '../components/SeriesCarousel';
import { ConfigNotice } from '../components/ConfigNotice';
import { formatDate, formatLanguage, formatRuntime } from '../utils/formatters';

export const SeriesDetailsPage = () => {
  const { tvId } = useParams();
  const [series, setSeries] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);

  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasonData, setSeasonData] = useState(null);
  const [seasonLoading, setSeasonLoading] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLoading(true);
    setError(null);
    setShowTrailer(false);
    seriesApi
      .details(tvId)
      .then((res) => {
        setSeries(res);
        const firstSeason = res.seasons?.[0]?.seasonNumber || 1;
        setSelectedSeason(firstSeason);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [tvId]);

  useEffect(() => {
    if (!series || !selectedSeason) return;
    let cancelled = false;
    setSeasonLoading(true);
    seriesApi
      .season(tvId, selectedSeason)
      .then((res) => {
        if (!cancelled) setSeasonData(res);
      })
      .catch(() => {
        if (!cancelled) setSeasonData(null);
      })
      .finally(() => {
        if (!cancelled) setSeasonLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tvId, series, selectedSeason]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="h-[420px] rounded-2xl skeleton" />
        <div className="h-8 w-1/3 rounded skeleton" />
      </div>
    );
  }

  if (error || !series) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-20">
        <ConfigNotice error={error} />
      </div>
    );
  }

  return (
    <div>
      {/* Cinematic Backdrop Header */}
      <section className="relative border-b border-cinema-border overflow-hidden">
        {series.backdropUrl && (
          <img
            src={series.backdropUrl}
            alt={series.title}
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/80 to-[#0A0A0C]/45" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <Link
            to="/series"
            className="inline-flex items-center gap-1.5 text-xs text-[#F5F1E8]/75 hover:text-[#C9A96E] mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to OTT Web Series
          </Link>

          <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
            <div className="w-48 sm:w-60 lg:w-72 shrink-0 rounded-lg overflow-hidden border border-white/15 shadow-poster bg-[#16161a]">
              {series.posterUrl ? (
                <img src={series.posterUrl} alt={series.title} className="w-full h-auto object-cover" />
              ) : (
                <div className="aspect-[2/3] flex items-center justify-center text-white/40">
                  <Tv className="w-10 h-10" />
                </div>
              )}
            </div>

            <div className="flex-1 text-[#F5F1E8] space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#C9A96E] font-semibold mb-2">
                  <span>Web Series</span>
                  {series.genres?.length > 0 && <span>• {series.genres.join(' / ')}</span>}
                </div>
                <h1 className="font-serif text-4xl sm:text-6xl leading-[1.05] text-[#F5F1E8]">
                  {series.title}
                </h1>
                {series.tagline && (
                  <p className="font-serif italic text-xl text-[#F5F1E8]/75 mt-2">
                    &ldquo;{series.tagline}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#F5F1E8]/80">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#C9A96E]" />
                  {formatDate(series.firstAirDate)}
                </span>
                {series.numberOfSeasons && (
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#C9A96E]" />
                    {series.numberOfSeasons} Season{series.numberOfSeasons > 1 ? 's' : ''}
                    {series.numberOfEpisodes ? ` (${series.numberOfEpisodes} Episodes)` : ''}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#C9A96E]" />
                  {formatLanguage(series.language)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="px-4 py-2 rounded-lg bg-black/50 border border-white/15 flex items-center gap-2.5">
                  <Star className="w-4 h-4 text-[#C9A96E] fill-[#C9A96E]" />
                  <div>
                    <p className="text-base font-semibold leading-none">
                      {series.rating > 0 ? series.rating.toFixed(1) : 'NR'}{' '}
                      <span className="text-xs font-normal text-[#F5F1E8]/60">/ 10</span>
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-[#F5F1E8]/60 mt-0.5">
                      TMDB ({series.voteCount.toLocaleString()} votes)
                    </p>
                  </div>
                </div>
                {series.status && (
                  <span className="px-3 py-1.5 rounded-full bg-black/50 border border-white/15 text-xs text-[#F5F1E8]/80">
                    {series.status}
                  </span>
                )}
              </div>

              {series.overview && (
                <p className="text-sm sm:text-base text-[#F5F1E8]/85 leading-relaxed max-w-3xl">
                  {series.overview}
                </p>
              )}

              {series.trailer && (
                <button
                  onClick={() => setShowTrailer((v) => !v)}
                  className="px-6 py-3 rounded-full text-sm font-medium border border-white/25 bg-black/40 hover:border-[#C9A96E] text-[#F5F1E8] inline-flex items-center gap-2 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {showTrailer ? 'Hide Trailer' : 'Watch Official Trailer'}
                </button>
              )}

              {series.creators?.length > 0 && (
                <div className="pt-4 border-t border-white/15 text-xs">
                  <span className="uppercase tracking-wider text-[#C9A96E] block mb-1">Created By</span>
                  <p className="text-sm text-[#F5F1E8]">{series.creators.map((c) => c.name).join(', ')}</p>
                </div>
              )}
            </div>
          </div>

          {showTrailer && series.trailer && (
            <div className="mt-10 aspect-video max-w-4xl rounded-xl overflow-hidden border border-white/15 shadow-poster bg-black">
              <iframe
                src={`${series.trailer.embedUrl}?autoplay=1`}
                title={series.trailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        {/* Verified India OTT Providers (reuses existing WhereToWatch component) */}
        <WhereToWatch data={series.whereToWatch} loading={false} movie={null} />

        {/* Seasons & Episodes Browser */}
        {series.seasons?.length > 0 && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl text-cinema-ink">Seasons &amp; Episodes</h2>
                <p className="text-xs text-cinema-muted mt-1">
                  Episode guides fetched live from TMDB. Episodes stream strictly on official OTT platforms above.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {series.seasons.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSeason(s.seasonNumber)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      selectedSeason === s.seasonNumber
                        ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                        : 'border-cinema-border text-cinema-muted hover:text-cinema-ink'
                    }`}
                  >
                    Season {s.seasonNumber}
                  </button>
                ))}
              </div>
            </div>

            {seasonLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 skeleton rounded-xl" />
                ))}
              </div>
            ) : seasonData?.episodes?.length > 0 ? (
              <div className="space-y-3">
                {seasonData.episodes.map((ep) => (
                  <div key={ep.id} className="cinema-card rounded-xl p-4 flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-48 aspect-video rounded-lg overflow-hidden bg-cinema-elevated shrink-0">
                      {ep.stillUrl ? (
                        <img src={ep.stillUrl} alt={ep.name} loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-cinema-muted text-xs">
                          Ep {ep.episodeNumber}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-serif text-xl text-cinema-ink">
                          {ep.episodeNumber}. {ep.name}
                        </h4>
                        <div className="flex items-center gap-3 text-[11px] text-cinema-muted">
                          {ep.runtime && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {formatRuntime(ep.runtime)}
                            </span>
                          )}
                          {ep.rating > 0 && (
                            <span className="inline-flex items-center gap-1 text-cinema-gold font-medium">
                              <Star className="w-3 h-3 fill-current" /> {ep.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>
                      {ep.airDate && <p className="text-[11px] text-cinema-muted">{formatDate(ep.airDate)}</p>}
                      <p className="text-xs sm:text-sm text-cinema-muted leading-relaxed">
                        {ep.overview || 'No episode description available yet.'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-cinema-muted">No episode details published for this season yet.</p>
            )}
          </section>
        )}

        {/* Cast */}
        {series.cast?.length > 0 && (
          <section>
            <h2 className="font-serif text-3xl text-cinema-ink mb-5">Cast</h2>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {series.cast.map((member) => (
                <div key={member.id} className="shrink-0 w-32 sm:w-36">
                  <div className="aspect-[2/3] rounded-lg overflow-hidden bg-cinema-elevated border border-cinema-border mb-2 flex items-center justify-center">
                    {member.profileUrl ? (
                      <img src={member.profileUrl} alt={member.name} loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-8 h-8 text-cinema-muted/50" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-cinema-ink truncate">{member.name}</p>
                  <p className="text-[11px] text-cinema-muted truncate">{member.character}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Similar Web Series */}
        {series.similar?.length > 0 && (
          <SeriesCarousel
            title="Similar Web Series"
            subtitle="More acclaimed shows you may love"
            series={series.similar}
          />
        )}
      </div>
    </div>
  );
};
