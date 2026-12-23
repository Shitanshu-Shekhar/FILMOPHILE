import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRegionAllowed,
  cleanTitleForTmdbMatch,
  extractYoutubeVideoId,
  isExcludedVideoTitle,
  parseIsoDurationToMinutes,
} from '../src/services/youtubeService.js';

test('extractYoutubeVideoId handles watch, short, embed, and raw IDs', () => {
  assert.equal(extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYoutubeVideoId('not-a-valid-url'), null);
});

test('parseIsoDurationToMinutes parses feature-length and short durations', () => {
  assert.equal(parseIsoDurationToMinutes('PT2H14M30S'), 135);
  assert.equal(parseIsoDurationToMinutes('PT58M10S'), 58);
  assert.equal(parseIsoDurationToMinutes('PT2M35S'), 3);
  assert.equal(parseIsoDurationToMinutes('PT45S'), 1);
});

test('isExcludedVideoTitle filters trailers, teasers, shorts, songs, and clips', () => {
  assert.equal(isExcludedVideoTitle('Drishyam Official Trailer 2015'), true);
  assert.equal(isExcludedVideoTitle('Pathaan Full Video Song | Jhoome Jo'), true);
  assert.equal(isExcludedVideoTitle('Best Comedy Scene Clip #Shorts'), true);
  assert.equal(isExcludedVideoTitle('Lagaan (2001) Full Movie | Official Studio'), false);
});

test('checkRegionAllowed verifies India playback restrictions accurately', () => {
  assert.equal(checkRegionAllowed({ regionRestriction: { allowed: ['IN', 'US'] } }, 'IN').available, true);
  assert.equal(checkRegionAllowed({ regionRestriction: { allowed: ['US', 'GB'] } }, 'IN').available, false);
  assert.equal(checkRegionAllowed({ regionRestriction: { blocked: ['IN'] } }, 'IN').available, false);
  assert.equal(checkRegionAllowed({}, 'IN').available, true);
});

test('cleanTitleForTmdbMatch strips noisy YouTube tokens and extracts release year', () => {
  const result = cleanTitleForTmdbMatch('Drishyam (2015) Full Movie HD | Hindi Thriller');
  assert.equal(result.cleanedTitle, 'Drishyam');
  assert.equal(result.extractedYear, 2015);
});
