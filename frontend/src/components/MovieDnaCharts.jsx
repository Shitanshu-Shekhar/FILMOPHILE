import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { formatLanguage } from '../utils/formatters';

const GOLD_PALETTE = ['#C9A96E', '#9E2A2B', '#6F6A61', '#E2C99A', '#4B4740'];

export const MovieDnaCharts = ({ dna }) => {
  if (!dna) return null;

  const industryData = (dna.industryBreakdown || []).filter((d) => d.value > 0);
  const genreData = dna.favouriteGenres || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cinema-card rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted">Favourite Industry</p>
          <p className="font-serif text-2xl text-cinema-ink mt-1">{dna.favouriteIndustry}</p>
        </div>
        <div className="cinema-card rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted">Preferred Duration</p>
          <p className="font-serif text-2xl text-cinema-ink mt-1">{dna.preferredDuration}</p>
        </div>
        <div className="cinema-card rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted">Taste Style</p>
          <p className="font-serif text-2xl text-cinema-ink mt-1">{dna.popularityPreference?.label}</p>
        </div>
        <div className="cinema-card rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted">Avg Liked Rating</p>
          <p className="font-serif text-2xl text-cinema-gold mt-1">
            {dna.averageRatingOfLiked ? `${dna.averageRatingOfLiked} / 10` : 'Rate a film'}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Genre Affinity Bar Chart */}
        <div className="lg:col-span-2 cinema-card rounded-xl p-5">
          <h4 className="font-serif text-2xl text-cinema-ink mb-4">Genre Affinity</h4>
          {genreData.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={genreData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgb(var(--color-surface))',
                      border: '1px solid rgb(var(--color-border))',
                      borderRadius: '8px',
                      color: 'rgb(var(--color-ink))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#C9A96E" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-cinema-muted py-12 text-center">
              Explore, like, and watchlist movies to illuminate your genre affinity chart.
            </p>
          )}
        </div>

        {/* Industry Mix */}
        <div className="cinema-card rounded-xl p-5">
          <h4 className="font-serif text-2xl text-cinema-ink mb-4">Cinema Split</h4>
          {industryData.length > 0 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={industryData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {industryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={GOLD_PALETTE[idx % GOLD_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgb(var(--color-surface))',
                      border: '1px solid rgb(var(--color-border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-cinema-muted py-12 text-center">No split recorded yet.</p>
          )}
          <div className="flex flex-wrap justify-center gap-3 mt-2 text-xs text-cinema-muted">
            {industryData.map((item, idx) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: GOLD_PALETTE[idx % GOLD_PALETTE.length] }}
                />
                {item.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Popular vs Underrated slider & Taste Pills */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="cinema-card rounded-xl p-5 space-y-4">
          <h4 className="font-serif text-xl text-cinema-ink">Popular vs. Underrated</h4>
          <div>
            <div className="flex justify-between text-xs text-cinema-muted mb-1.5">
              <span>Mainstream ({dna.popularityPreference?.popularPercent ?? 50}%)</span>
              <span>Hidden Gems ({dna.popularityPreference?.underratedPercent ?? 50}%)</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-cinema-elevated overflow-hidden border border-cinema-border">
              <div
                className="h-full bg-cinema-gold transition-all duration-500"
                style={{ width: `${dna.popularityPreference?.popularPercent ?? 50}%` }}
              />
            </div>
          </div>
          {dna.storytellingStyles?.length > 0 && (
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
                Storytelling Styles
              </p>
              <div className="flex flex-wrap gap-2">
                {dna.storytellingStyles.map((s) => (
                  <span
                    key={s}
                    className="px-3 py-1 rounded-full text-xs bg-cinema-gold/10 border border-cinema-gold/30 text-cinema-gold"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="cinema-card rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="uppercase tracking-[0.14em] text-cinema-muted mb-2">Favourite Actors</p>
              {dna.favouriteActors?.length ? (
                <ul className="space-y-1 text-cinema-ink">
                  {dna.favouriteActors.slice(0, 4).map((a) => (
                    <li key={a.name} className="truncate">{a.name}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-cinema-muted">Add actors in Preferences</p>
              )}
            </div>
            <div>
              <p className="uppercase tracking-[0.14em] text-cinema-muted mb-2">Favourite Directors</p>
              {dna.favouriteDirectors?.length ? (
                <ul className="space-y-1 text-cinema-ink">
                  {dna.favouriteDirectors.slice(0, 4).map((d) => (
                    <li key={d.name} className="truncate">{d.name}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-cinema-muted">Watch films to discover</p>
              )}
            </div>
          </div>
          {dna.preferredLanguages?.length > 0 && (
            <div className="pt-2 border-t border-cinema-border/70">
              <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">
                Languages
              </p>
              <div className="flex flex-wrap gap-1.5">
                {dna.preferredLanguages.map((l) => (
                  <span key={l.name} className="px-2.5 py-1 rounded bg-cinema-elevated text-xs text-cinema-ink">
                    {formatLanguage(l.name)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
