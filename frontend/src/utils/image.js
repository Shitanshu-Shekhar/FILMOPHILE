const TMDB_IMG = 'https://image.tmdb.org/t/p';

// Rewrite TMDB image size token when posterUrl/backdropUrl already contains a larger size
const resizeTmdbUrl = (url, size) => {
  if (!url) return null;
  if (url.startsWith(`${TMDB_IMG}/`)) {
    return url.replace(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+/, `${TMDB_IMG}/${size}`);
  }
  return url;
};

export const getPosterUrl = (movie, size = 'w342') => {
  if (!movie) return null;
  if (movie.posterPath && !String(movie.posterPath).startsWith('http')) {
    return `${TMDB_IMG}/${size}${movie.posterPath}`;
  }
  if (movie.posterUrl) return resizeTmdbUrl(movie.posterUrl, size);
  if (movie.posterPath) return movie.posterPath;
  return null;
};

export const getBackdropUrl = (movie, size = 'w1280') => {
  if (!movie) return null;
  if (movie.backdropPath && !String(movie.backdropPath).startsWith('http')) {
    return `${TMDB_IMG}/${size}${movie.backdropPath}`;
  }
  if (movie.backdropUrl) return resizeTmdbUrl(movie.backdropUrl, size);
  if (movie.backdropPath) return movie.backdropPath;
  return null;
};
