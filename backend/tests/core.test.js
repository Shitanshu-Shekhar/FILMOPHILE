import test from 'node:test';
import assert from 'node:assert/strict';
import { detectIndustry, normalizeMovieCard } from '../src/utils/movieFormatter.js';
import { fallbackInterpretPreferences } from '../src/services/geminiService.js';
import { resolveGenreIds } from '../src/services/tmdbService.js';

test('detectIndustry strictly distinguishes Bollywood vs Hollywood vs World', () => {
  assert.equal(detectIndustry({ original_language: 'hi', origin_country: ['IN'] }), 'Bollywood');
  assert.equal(detectIndustry({ original_language: 'ta', origin_country: ['IN'] }), 'World');
  assert.equal(detectIndustry({ original_language: 'te', origin_country: ['IN'] }), 'World');
  assert.equal(detectIndustry({ original_language: 'en', origin_country: ['US'] }), 'Hollywood');
  assert.equal(detectIndustry({ original_language: 'en', origin_country: ['GB'] }), 'Hollywood');
  assert.equal(detectIndustry({ original_language: 'ko', origin_country: ['KR'] }), 'World');
});

test('normalizeMovieCard maps TMDB fields accurately without inventing data', () => {
  const card = normalizeMovieCard({
    id: 27205,
    title: 'Inception',
    original_language: 'en',
    origin_country: ['US', 'GB'],
    genre_ids: [28, 878, 12],
    release_date: '2010-07-15',
    vote_average: 8.367,
    vote_count: 35000,
    poster_path: '/poster.jpg',
    backdrop_path: '/backdrop.jpg',
    overview: 'A thief who steals corporate secrets...',
  });

  assert.equal(card.tmdbId, 27205);
  assert.equal(card.industry, 'Hollywood');
  assert.equal(card.releaseYear, 2010);
  assert.equal(card.rating, 8.4);
  assert.equal(card.ratingSource, 'TMDB');
  assert.deepEqual(card.genres, ['Action', 'Sci-Fi', 'Adventure']);
});

test('fallbackInterpretPreferences parses Bollywood thriller prompt accurately', () => {
  const intent = fallbackInterpretPreferences({
    prompt: 'I want a Bollywood thriller like Drishyam, with a shocking ending',
  });
  assert.equal(intent.industry, 'Bollywood');
  assert.ok(intent.genres.includes('Thriller'));
  assert.ok(intent.referenceTitles.some((t) => t.toLowerCase().includes('drishyam')));
});

test('fallbackInterpretPreferences detects underrated sci-fi and year filters', () => {
  const intent = fallbackInterpretPreferences({
    prompt: 'Suggest an underrated science-fiction movie after 2015',
  });
  assert.equal(intent.popularityPreference, 'underrated');
  assert.equal(intent.yearFrom, 2015);
  assert.ok(intent.genres.includes('Sci-Fi'));
});

test('resolveGenreIds resolves named genres to TMDB numeric IDs', () => {
  assert.deepEqual(resolveGenreIds('Thriller,Sci-Fi,Romance'), [53, 878, 10749]);
});
