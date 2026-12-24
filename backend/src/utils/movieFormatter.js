import { GENRE_ID_TO_NAME, HOLLYWOOD_COUNTRIES } from '../config/constants.js';
import { env } from '../config/env.js';

export const buildImageUrl = (path, size = 'w500') => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${env.tmdbImageBaseUrl}/${size}${path}`;
};

export const detectIndustry = (raw) => {
  if (!raw) return 'Other';
  const lang = raw.original_language || raw.language || '';
  const origins = raw.origin_country || raw.production_countries?.map((c) => c.iso_3166_1) || [];

  if (lang === 'hi') {
    if (!origins.length || origins.includes('IN')) return 'Bollywood';
  }
  if (lang === 'en') {
    if (!origins.length || origins.some((c) => HOLLYWOOD_COUNTRIES.has(c))) return 'Hollywood';
  }
  return 'World';
};

export const normalizeMovieCard = (raw) => {
  if (!raw || !raw.id) return null;

  const genres = Array.isArray(raw.genres) && raw.genres.length > 0
    ? raw.genres.map((g) => (typeof g === 'string' ? g : g.name)).filter(Boolean)
    : (raw.genre_ids || []).map((id) => GENRE_ID_TO_NAME[id]).filter(Boolean);

  const releaseDate = raw.release_date || '';
  const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) : null;

  return {
    tmdbId: Number(raw.id),
    imdbId: raw.imdb_id || raw.external_ids?.imdb_id || null,
    title: raw.title || raw.original_title || 'Untitled',
    originalTitle: raw.original_title || raw.title || '',
    overview: raw.overview || '',
    posterPath: raw.poster_path || null,
    posterUrl: buildImageUrl(raw.poster_path, 'w342'),
    backdropPath: raw.backdrop_path || null,
    backdropUrl: buildImageUrl(raw.backdrop_path, 'w1280'),
    releaseDate,
    releaseYear,
    genres,
    genreIds: raw.genre_ids || (raw.genres || []).map((g) => g.id).filter(Boolean),
    language: raw.original_language || '',
    originCountries: raw.origin_country || raw.production_countries?.map((c) => c.iso_3166_1) || [],
    industry: detectIndustry(raw),
    rating: typeof raw.vote_average === 'number' ? Number(raw.vote_average.toFixed(1)) : 0,
    ratingSource: 'TMDB',
    voteCount: raw.vote_count || 0,
    popularity: raw.popularity || 0,
    runtime: raw.runtime || null,
  };
};

export const normalizeMovieDetails = (raw, omdbData = null) => {
  const base = normalizeMovieCard(raw);
  if (!base) return null;

  const credits = raw.credits || {};
  const crew = credits.crew || [];
  const cast = (credits.cast || []).slice(0, 14).map((member) => ({
    id: member.id,
    name: member.name,
    character: member.character || '',
    profileUrl: buildImageUrl(member.profile_path, 'w185'),
  }));

  const directors = crew
    .filter((c) => c.job === 'Director')
    .map((c) => ({
      id: c.id,
      name: c.name,
      profileUrl: buildImageUrl(c.profile_path, 'w185'),
    }));

  const writers = crew
    .filter((c) => ['Writer', 'Screenplay', 'Story'].includes(c.job))
    .slice(0, 4)
    .map((c) => c.name);

  const videos = raw.videos?.results || [];
  const officialTrailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
    null;

  const trailer = officialTrailer
    ? {
        key: officialTrailer.key,
        name: officialTrailer.name,
        url: `https://www.youtube.com/watch?v=${officialTrailer.key}`,
        embedUrl: `https://www.youtube.com/embed/${officialTrailer.key}`,
      }
    : null;

  const productionCompanies = (raw.production_companies || []).map((p) => ({
    id: p.id,
    name: p.name,
    logoUrl: buildImageUrl(p.logo_path, 'w185'),
    country: p.origin_country || '',
  }));

  const keywords = (raw.keywords?.keywords || raw.keywords?.results || []).map((k) => k.name);
  const similar = (raw.similar?.results || raw.recommendations?.results || [])
    .slice(0, 16)
    .map(normalizeMovieCard)
    .filter(Boolean);

  // Only include IMDb rating when legally retrieved from OMDb using verified imdb_id
  const imdbRating =
    omdbData?.imdbRating && omdbData.imdbRating !== 'N/A'
      ? Number(omdbData.imdbRating)
      : null;

  return {
    ...base,
    posterUrl: buildImageUrl(raw.poster_path, 'w500'),
    tagline: raw.tagline || '',
    runtime: raw.runtime || null,
    status: raw.status || '',
    budget: raw.budget || 0,
    revenue: raw.revenue || 0,
    spokenLanguages: (raw.spoken_languages || []).map((l) => l.english_name || l.name).filter(Boolean),
    productionCountries: (raw.production_countries || []).map((c) => c.name).filter(Boolean),
    productionCompanies,
    imdbId: raw.imdb_id || raw.external_ids?.imdb_id || omdbData?.imdbID || null,
    imdbRating,
    imdbVotes: omdbData?.imdbVotes && omdbData.imdbVotes !== 'N/A' ? omdbData.imdbVotes : null,
    ratingSource: imdbRating ? 'TMDB & IMDb (via OMDb)' : 'TMDB',
    awards: omdbData?.Awards && omdbData.Awards !== 'N/A' ? omdbData.Awards : null,
    cast,
    directors,
    writers: [...new Set(writers)],
    keywords,
    trailer,
    similar,
  };
};
