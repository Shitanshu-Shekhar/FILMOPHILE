import User from '../models/User.js';
import UserPreference from '../models/UserPreference.js';
import WatchHistory from '../models/WatchHistory.js';
import Watchlist from '../models/Watchlist.js';

const countMapToSorted = (map, limit = 6) =>
  Object.entries(map)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

/**
 * Compute "Your Movie DNA" analytics strictly from persisted MongoDB interactions & preferences.
 */
export const computeMovieDna = async (userId) => {
  const [user, prefs, history, watchlist] = await Promise.all([
    User.findById(userId).lean(),
    UserPreference.findOne({ userId }).lean(),
    WatchHistory.find({ userId }).populate('movieId').lean(),
    Watchlist.find({ userId }).populate('movieId').lean(),
  ]);

  if (!user) return null;

  const genreCounts = {};
  const industryCounts = { Bollywood: 0, Hollywood: 0, World: 0 };
  const languageCounts = {};
  const actorCounts = {};
  const directorCounts = {};
  let runtimeTotal = 0;
  let runtimeCount = 0;
  let ratingTotal = 0;
  let ratingCount = 0;
  let popularCount = 0;
  let underratedCount = 0;

  const bump = (map, key, weight = 1) => {
    if (!key) return;
    map[key] = (map[key] || 0) + weight;
  };

  // Seed baseline from explicit user profile preferences
  (user.favouriteGenres || []).forEach((g) => bump(genreCounts, g, 3));
  (prefs?.favouriteGenres || []).forEach((g) => bump(genreCounts, g, 2));
  (user.favouriteActors || []).forEach((a) => bump(actorCounts, a, 3));
  (user.favouriteDirectors || []).forEach((d) => bump(directorCounts, d, 3));
  (user.preferredLanguages || []).forEach((l) => bump(languageCounts, l, 2));

  if (user.preferredIndustries?.includes('Bollywood')) industryCounts.Bollywood += 2;
  if (user.preferredIndustries?.includes('Hollywood')) industryCounts.Hollywood += 2;

  const aggregateMovie = (movie, weight = 1, isLiked = false) => {
    if (!movie) return;
    (movie.genres || []).forEach((g) => bump(genreCounts, g, weight));
    if (movie.industry && industryCounts[movie.industry] !== undefined) {
      industryCounts[movie.industry] += weight;
    }
    if (movie.language) bump(languageCounts, movie.language, weight);
    (movie.cast || []).slice(0, 4).forEach((c) => bump(actorCounts, c, weight));
    (movie.directors || []).forEach((d) => bump(directorCounts, d, weight));

    if (movie.runtime) {
      runtimeTotal += movie.runtime;
      runtimeCount += 1;
    }
    if (isLiked && movie.rating) {
      ratingTotal += movie.rating;
      ratingCount += 1;
    }
    if (movie.voteCount > 3000) popularCount += 1;
    else if (movie.voteCount > 0) underratedCount += 1;
  };

  for (const entry of history) {
    if (entry.feedback === 'dislike' || entry.feedback === 'not_interested') continue;
    const weight = entry.feedback === 'like' ? 3 : entry.feedback === 'watched' ? 2 : 1;
    aggregateMovie(entry.movieId, weight, entry.feedback === 'like' || entry.feedback === 'watched');
  }

  for (const item of watchlist) {
    aggregateMovie(item.movieId, 1.5, false);
  }

  const favouriteIndustry =
    industryCounts.Bollywood === industryCounts.Hollywood
      ? 'Balanced (Bollywood & Hollywood)'
      : industryCounts.Bollywood > industryCounts.Hollywood
      ? 'Bollywood'
      : 'Hollywood';

  const avgRuntime = runtimeCount ? Math.round(runtimeTotal / runtimeCount) : null;
  const preferredDurationLabel = !avgRuntime
    ? prefs?.preferredDuration || 'Flexible'
    : avgRuntime < 110
    ? `Crisp (${avgRuntime}m avg)`
    : avgRuntime <= 145
    ? `Standard (${avgRuntime}m avg)`
    : `Epic (${avgRuntime}m avg)`;

  const totalPopSample = popularCount + underratedCount;
  const mainstreamScore = totalPopSample ? Math.round((popularCount / totalPopSample) * 100) : 50;

  const topGenres = countMapToSorted(genreCounts, 6);
  const storytellingStyles = new Set(prefs?.storytellingStyles || []);
  const topGenreNames = topGenres.slice(0, 3).map((g) => g.name);
  if (topGenreNames.some((g) => ['Thriller', 'Mystery', 'Crime'].includes(g))) storytellingStyles.add('Plot-Driven Suspense');
  if (topGenreNames.some((g) => ['Drama', 'Romance'].includes(g))) storytellingStyles.add('Character-Rich Emotion');
  if (topGenreNames.some((g) => ['Sci-Fi', 'Fantasy'].includes(g))) storytellingStyles.add('World-Building & Concept');
  if (topGenreNames.some((g) => ['Comedy', 'Family'].includes(g))) storytellingStyles.add('Warm & Engaging');

  return {
    description: 'Your Movie DNA shows what kind of cinema you naturally enjoy.',
    favouriteIndustry,
    industryBreakdown: [
      { name: 'Bollywood', value: industryCounts.Bollywood },
      { name: 'Hollywood', value: industryCounts.Hollywood },
      { name: 'World', value: industryCounts.World },
    ],
    favouriteGenres: topGenres,
    favouriteActors: countMapToSorted(actorCounts, 6),
    favouriteDirectors: countMapToSorted(directorCounts, 6),
    preferredLanguages: countMapToSorted(languageCounts, 5),
    storytellingStyles: [...storytellingStyles].slice(0, 4),
    preferredDuration: preferredDurationLabel,
    popularityPreference: {
      label:
        mainstreamScore >= 65
          ? 'Crowd Favorites'
          : mainstreamScore <= 35
          ? 'Hidden Gem Hunter'
          : 'Balanced Explorer',
      popularPercent: mainstreamScore,
      underratedPercent: 100 - mainstreamScore,
    },
    averageRatingOfLiked: ratingCount ? Number((ratingTotal / ratingCount).toFixed(1)) : null,
    stats: {
      watchedCount: history.filter((h) => h.feedback === 'watched').length,
      likedCount: history.filter((h) => h.feedback === 'like').length,
      watchlistCount: watchlist.length,
      viewedCount: history.length,
    },
  };
};
