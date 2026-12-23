const TMDB_IMG = 'https://image.tmdb.org/t/p';

export const getPosterUrl = (movie, size = 'w500') => {
  if (!movie) return null;
  if (movie.posterUrl) return movie.posterUrl;
  if (movie.posterPath) return `${TMDB_IMG}/${size}${movie.posterPath}`;
  return null;
};

export const getBackdropUrl = (movie, size = 'w1280') => {
  if (!movie) return null;
  if (movie.backdropUrl) return movie.backdropUrl;
  if (movie.backdropPath) return `${TMDB_IMG}/${size}${movie.backdropPath}`;
  return null;
};
