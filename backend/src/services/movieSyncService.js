import Movie from '../models/Movie.js';
import { isDbReady } from '../config/db.js';
import { detectIndustry } from '../utils/movieFormatter.js';

/**
 * Safely upsert a normalized movie document by unique tmdbId to prevent duplicates.
 */
export const upsertMovie = async (movieData) => {
  if (!isDbReady() || !movieData?.tmdbId) return null;

  const doc = {
    tmdbId: Number(movieData.tmdbId),
    imdbId: movieData.imdbId || null,
    title: movieData.title || 'Untitled',
    overview: movieData.overview || '',
    posterPath: movieData.posterPath || null,
    backdropPath: movieData.backdropPath || null,
    releaseDate: movieData.releaseDate || '',
    releaseYear: movieData.releaseYear || (movieData.releaseDate ? Number(movieData.releaseDate.slice(0, 4)) : null),
    genres: Array.isArray(movieData.genres) ? movieData.genres : [],
    language: movieData.language || '',
    originCountries: Array.isArray(movieData.originCountries) ? movieData.originCountries : [],
    industry: movieData.industry || detectIndustry(movieData),
    rating: typeof movieData.rating === 'number' ? movieData.rating : 0,
    imdbRating: typeof movieData.imdbRating === 'number' ? movieData.imdbRating : null,
    voteCount: movieData.voteCount || 0,
    popularity: movieData.popularity || 0,
    runtime: movieData.runtime || null,
    directors: Array.isArray(movieData.directors)
      ? movieData.directors.map((d) => (typeof d === 'string' ? d : d.name)).filter(Boolean)
      : [],
    cast: Array.isArray(movieData.cast)
      ? movieData.cast.slice(0, 10).map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean)
      : [],
    lastSyncedAt: new Date(),
  };

  return Movie.findOneAndUpdate(
    { tmdbId: doc.tmdbId },
    { $set: doc },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};
