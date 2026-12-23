import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTvWatchProviders,
  normalizeSeriesCard,
  resolveProviderOfficialUrl,
} from '../src/services/seriesService.js';

test('normalizeSeriesCard maps TMDB TV fields accurately', () => {
  const card = normalizeSeriesCard({
    id: 103137,
    name: 'Panchayat',
    first_air_date: '2020-04-03',
    genre_ids: [35, 18],
    original_language: 'hi',
    origin_country: ['IN'],
    vote_average: 8.65,
    vote_count: 140,
    poster_path: '/panchayat.jpg',
    backdrop_path: '/bg.jpg',
    overview: 'An engineering graduate joins a remote village panchayat.',
  });

  assert.equal(card.tvId, 103137);
  assert.equal(card.title, 'Panchayat');
  assert.equal(card.releaseYear, 2020);
  assert.equal(card.rating, 8.7);
  assert.deepEqual(card.genres, ['Comedy', 'Drama']);
  assert.equal(card.ratingSource, 'TMDB');
});

test('formatTvWatchProviders extracts India flatrate OTT providers accurately', () => {
  const watch = formatTvWatchProviders(
    {
      results: {
        IN: {
          link: 'https://www.themoviedb.org/tv/103137/watch?locale=IN',
          flatrate: [{ provider_id: 119, provider_name: 'Amazon Prime Video', logo_path: '/prime.png' }],
        },
      },
    },
    'IN'
  );

  assert.equal(watch.country, 'IN');
  assert.equal(watch.hasAnyOption, true);
  assert.equal(watch.primaryProvider.providerName, 'Amazon Prime Video');
  assert.equal(watch.primaryProvider.officialUrl, 'https://www.primevideo.com/');
});

test('resolveProviderOfficialUrl falls back to TMDB watch link without inventing URLs', () => {
  assert.equal(
    resolveProviderOfficialUrl('Unknown Regional OTT', 'https://www.themoviedb.org/tv/1/watch'),
    'https://www.themoviedb.org/tv/1/watch'
  );
  assert.equal(resolveProviderOfficialUrl('Unknown Regional OTT', null), null);
});
