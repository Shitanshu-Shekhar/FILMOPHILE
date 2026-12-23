import axios from 'axios';
import { env, isOmdbConfigured } from '../config/env.js';
import { HOLLYWOOD_COUNTRIES } from '../config/constants.js';
import { omdbCache } from '../utils/cache.js';
import { AppError } from '../utils/errors.js';

// Verified real IMDb IDs used solely as live lookup seeds against OMDb API (zero hardcoded movie metadata).
const SEED_BOLLYWOOD = {
  trending: ['tt15354916', 'tt12844910', 'tt13751694', 'tt23849204', 'tt21626284', 'tt21908648', 'tt27540542', 'tt27510174', 'tt15732324', 'tt26233598'],
  thrillers: ['tt4430212', 'tt8108198', 'tt1821480', 'tt7019842', 'tt2072227', 'tt5286444', 'tt3495030', 'tt14293496', 'tt15501640', 'tt4364194'],
  romance: ['tt0112870', 'tt0420332', 'tt1093370', 'tt2178470', 'tt0292490', 'tt3175038', 'tt1187043', 'tt0456144', 'tt4981966', 'tt3569782'],
  action: ['tt12844910', 'tt15354916', 'tt13751694', 'tt7430722', 'tt4535650', 'tt6108090', 'tt1954470', 'tt11663228', 'tt1600194', 'tt1667838'],
  classics: ['tt0073707', 'tt0169102', 'tt0292490', 'tt0367110', 'tt0405508', 'tt0374887', 'tt0112870', 'tt0248126', 'tt0150992', 'tt0109117'],
  comedy: ['tt1187043', 'tt0456144', 'tt1981677', 'tt2338151', 'tt12361178', 'tt9052870', 'tt27540542', 'tt21626284', 'tt8108202', 'tt10280296'],
  horror: ['tt8239946', 'tt8108202', 'tt1491044', 'tt27510174', 'tt16379564', 'tt1806913', 'tt1937149', 'tt0364725', 'tt2356180', 'tt1180583'],
  family: ['tt0986264', 'tt1187043', 'tt5074352', 'tt3863552', 'tt23849204', 'tt2338151', 'tt21626284', 'tt10324144', 'tt2082197', 'tt1981677'],
  underrated: ['tt2350496', 'tt4635372', 'tt1639426', 'tt8239946', 'tt5713232', 'tt3767372', 'tt10280296', 'tt14293496', 'tt1280558', 'tt2181931'],
};

const SEED_HOLLYWOOD = {
  trending: ['tt15239678', 'tt15398776', 'tt1517268', 'tt9362722', 'tt1877830', 'tt1160419', 'tt6710474', 'tt10872600', 'tt1630029', 'tt2382320'],
  sciFi: ['tt1375666', 'tt0816692', 'tt2543164', 'tt0470752', 'tt1856101', 'tt0133093', 'tt15239678', 'tt1160419', 'tt1454468', 'tt0366627'],
  thrillers: ['tt1130884', 'tt2267998', 'tt0482571', 'tt0114369', 'tt1392214', 'tt0209144', 'tt0364569', 'tt2582802', 'tt1068680', 'tt0993846'],
  action: ['tt1392190', 'tt2911666', 'tt0468569', 'tt1745960', 'tt4912910', 'tt1877830', 'tt0172495', 'tt0440963', 'tt3498820', 'tt4154796'],
  mystery: ['tt8946378', 'tt0114369', 'tt1392214', 'tt1130884', 'tt2267998', 'tt0443706', 'tt0209144', 'tt0482571', 'tt0137523', 'tt0114814'],
  romance: ['tt3783958', 'tt0338013', 'tt0332280', 'tt0112471', 'tt1022603', 'tt0414387', 'tt1798709', 'tt0119217', 'tt2194499', 'tt0211915'],
  comedy: ['tt2278388', 'tt0993846', 'tt1119646', 'tt1517268', 'tt8946378', 'tt0365748', 'tt1631867', 'tt2582496', 'tt0387808', 'tt0118715'],
  horror: ['tt5052448', 'tt7784604', 'tt1457767', 'tt0081505', 'tt0070047', 'tt8772262', 'tt3235888', 'tt6644200', 'tt1396484', 'tt0365748'],
  animation: ['tt4633694', 'tt9362722', 'tt0245429', 'tt0910970', 'tt2380307', 'tt2096673', 'tt0114709', 'tt1049413', 'tt2948356', 'tt0892769'],
  crime: ['tt0068646', 'tt0110912', 'tt0407887', 'tt0113277', 'tt0099685', 'tt0111161', 'tt0114814', 'tt0468569', 'tt0477348', 'tt0993846'],
  underrated: ['tt0470752', 'tt1392214', 'tt1979320', 'tt0364569', 'tt2866360', 'tt0443706', 'tt1856101', 'tt2543164', 'tt2582782', 'tt0970416'],
};

const omdbGet = async (params) => {
  if (!isOmdbConfigured()) {
    throw new AppError('OMDb API is not configured.', 503, 'OMDB_NOT_CONFIGURED');
  }
  const cacheKey = `omdb:${JSON.stringify(params)}`;
  const cached = omdbCache.get(cacheKey);
  if (cached) return cached;

  const { data } = await axios.get('https://www.omdbapi.com/', {
    params: { apikey: env.omdbApiKey, ...params },
    timeout: 8000,
  });
  if (data?.Response === 'True') {
    omdbCache.set(cacheKey, data, env.streamingCacheTtl);
    return data;
  }
  return null;
};

const detectOmdbIndustry = (raw) => {
  const langs = (raw.Language || '').toLowerCase();
  const countries = (raw.Country || '').toLowerCase();
  if (langs.includes('hindi') && countries.includes('india')) return 'Bollywood';
  if (langs.includes('english')) {
    const western = ['united states', 'usa', 'united kingdom', 'uk', 'canada', 'australia', 'new zealand'];
    if (western.some((w) => countries.includes(w)) || !countries) return 'Hollywood';
  }
  if ([...HOLLYWOOD_COUNTRIES].some((c) => countries.includes(c.toLowerCase()))) return 'Hollywood';
  return 'World';
};

const parseRuntimeMinutes = (runtime) => {
  if (!runtime || runtime === 'N/A') return null;
  const m = String(runtime).match(/(\d+)/);
  return m ? Number(m[1]) : null;
};

export const normalizeOmdbMovie = (raw, detailed = false) => {
  if (!raw || !raw.imdbID || !raw.Title) return null;
  if (raw.Type && raw.Type !== 'movie') return null;
  const poster = raw.Poster && raw.Poster !== 'N/A' ? raw.Poster : null;
  const rating = raw.imdbRating && raw.imdbRating !== 'N/A' ? Number(raw.imdbRating) : 0;
  const votesRaw = raw.imdbVotes && raw.imdbVotes !== 'N/A' ? Number(String(raw.imdbVotes).replace(/,/g, '')) : 0;
  const yearNum = raw.Year ? Number(String(raw.Year).slice(0, 4)) : null;
  const genres = raw.Genre && raw.Genre !== 'N/A' ? raw.Genre.split(',').map((g) => g.trim()).filter(Boolean) : [];
  const primaryLang = raw.Language && raw.Language !== 'N/A' ? raw.Language.split(',')[0].trim() : '';

  const base = {
    tmdbId: raw.imdbID, // Use verified IMDb ID as route key when running in OMDb fallback mode
    imdbId: raw.imdbID,
    title: raw.Title,
    originalTitle: raw.Title,
    overview: raw.Plot && raw.Plot !== 'N/A' ? raw.Plot : '',
    posterPath: poster,
    posterUrl: poster,
    backdropPath: poster,
    backdropUrl: poster,
    releaseDate: raw.Released && raw.Released !== 'N/A' ? raw.Released : (yearNum ? `${yearNum}` : ''),
    releaseYear: yearNum && !Number.isNaN(yearNum) ? yearNum : null,
    genres,
    genreIds: [],
    language: primaryLang.toLowerCase() === 'hindi' ? 'hi' : primaryLang.toLowerCase() === 'english' ? 'en' : primaryLang,
    originCountries: raw.Country && raw.Country !== 'N/A' ? raw.Country.split(',').map((c) => c.trim()) : [],
    industry: detectOmdbIndustry(raw),
    rating,
    imdbRating: rating || null,
    imdbVotes: raw.imdbVotes && raw.imdbVotes !== 'N/A' ? raw.imdbVotes : null,
    ratingSource: 'IMDb (via OMDb)',
    voteCount: votesRaw || 0,
    popularity: votesRaw || 0,
    runtime: parseRuntimeMinutes(raw.Runtime),
    dataSource: 'omdb',
  };

  if (!detailed) return base;

  return {
    ...base,
    tagline: '',
    status: 'Released',
    budget: 0,
    revenue: 0,
    spokenLanguages: raw.Language && raw.Language !== 'N/A' ? raw.Language.split(',').map((s) => s.trim()) : [],
    productionCountries: base.originCountries,
    productionCompanies: raw.Production && raw.Production !== 'N/A' ? [{ id: 1, name: raw.Production, logoUrl: null }] : [],
    awards: raw.Awards && raw.Awards !== 'N/A' ? raw.Awards : null,
    cast: raw.Actors && raw.Actors !== 'N/A'
      ? raw.Actors.split(',').map((name, idx) => ({ id: idx + 1, name: name.trim(), character: '', profileUrl: null }))
      : [],
    directors: raw.Director && raw.Director !== 'N/A'
      ? raw.Director.split(',').map((name, idx) => ({ id: idx + 1, name: name.trim(), profileUrl: null }))
      : [],
    writers: raw.Writer && raw.Writer !== 'N/A' ? raw.Writer.split(',').map((s) => s.trim()) : [],
    keywords: [],
    trailer: null,
    similar: [],
  };
};

export const fetchOmdbById = async (imdbId, detailed = false) => {
  const data = await omdbGet({ i: imdbId, plot: detailed ? 'full' : 'short' });
  return normalizeOmdbMovie(data, detailed);
};

export const fetchOmdbByTitle = async (title, year = null) => {
  const params = { t: String(title).trim(), type: 'movie', plot: 'short' };
  if (year) params.y = String(year);
  const data = await omdbGet(params);
  return normalizeOmdbMovie(data, false);
};

const fetchManyByIds = async (ids = [], requiredIndustry = null) => {
  const unique = [...new Set(ids)];
  const settled = await Promise.allSettled(unique.map((id) => fetchOmdbById(id, false)));
  return settled
    .filter((r) => r.status === 'fulfilled' && r.value && r.value.posterUrl)
    .map((r) => r.value)
    .filter((m) => !requiredIndustry || m.industry === requiredIndustry);
};

export const searchOmdbMovies = async (query, page = 1) => {
  if (!query || !String(query).trim()) return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  const data = await omdbGet({ s: String(query).trim(), type: 'movie', page: Number(page) || 1 });
  if (!data?.Search?.length) return { page: 1, totalPages: 1, totalResults: 0, results: [] };

  // Enrich top results in parallel for real ratings & genres
  const enriched = await Promise.allSettled(
    data.Search.slice(0, 12).map((item) => fetchOmdbById(item.imdbID, false))
  );
  const results = enriched
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);

  const totalResults = Number(data.totalResults) || results.length;
  return {
    page: Number(page) || 1,
    totalPages: Math.max(1, Math.ceil(totalResults / 10)),
    totalResults,
    results,
    dataSource: 'omdb',
  };
};

export const getOmdbHomeFeed = async () => {
  const [
    bollywoodTrending,
    hollywoodTrending,
    hiddenGemsBol,
    hiddenGemsHol,
    thrillersBol,
    thrillersHol,
  ] = await Promise.all([
    fetchManyByIds(SEED_BOLLYWOOD.trending, 'Bollywood'),
    fetchManyByIds(SEED_HOLLYWOOD.trending, 'Hollywood'),
    fetchManyByIds(SEED_BOLLYWOOD.underrated, 'Bollywood'),
    fetchManyByIds(SEED_HOLLYWOOD.underrated, 'Hollywood'),
    fetchManyByIds(SEED_BOLLYWOOD.thrillers.slice(0, 6), 'Bollywood'),
    fetchManyByIds(SEED_HOLLYWOOD.thrillers.slice(0, 6), 'Hollywood'),
  ]);

  const popularThisWeek = [...hollywoodTrending.slice(0, 6), ...bollywoodTrending.slice(0, 6)];
  const featured =
    hollywoodTrending.find((m) => m.posterUrl && m.overview) ||
    bollywoodTrending[0] ||
    null;

  return {
    dataSource: 'omdb',
    featured,
    popularThisWeek,
    trendingBollywood: bollywoodTrending,
    trendingHollywood: hollywoodTrending,
    hiddenGems: [...hiddenGemsBol.slice(0, 6), ...hiddenGemsHol.slice(0, 6)],
    topThrillers: [...thrillersBol, ...thrillersHol],
    recentlyReleased: [...popularThisWeek].sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0)),
  };
};

export const getOmdbBollywoodSections = async () => {
  const [trending, classics, romance, action, crimeThrillers, comedy, horror, family, underrated] =
    await Promise.all([
      fetchManyByIds(SEED_BOLLYWOOD.trending, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.classics, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.romance, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.action, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.thrillers, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.comedy, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.horror, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.family, 'Bollywood'),
      fetchManyByIds(SEED_BOLLYWOOD.underrated, 'Bollywood'),
    ]);

  return {
    dataSource: 'omdb',
    trending,
    latest: [...trending].sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0)),
    classics,
    romance,
    action,
    crimeThrillers,
    psychologicalThrillers: [...crimeThrillers].reverse(),
    horror,
    comedy,
    family,
    underrated,
    highestRated: [...trending, ...classics, ...crimeThrillers]
      .filter((m, idx, arr) => arr.findIndex((x) => x.imdbId === m.imdbId) === idx)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 12),
  };
};

export const getOmdbHollywoodSections = async () => {
  const [trending, action, sciFi, psychologicalThrillers, mystery, horror, romance, comedy, animation, crime, underrated] =
    await Promise.all([
      fetchManyByIds(SEED_HOLLYWOOD.trending),
      fetchManyByIds(SEED_HOLLYWOOD.action),
      fetchManyByIds(SEED_HOLLYWOOD.sciFi),
      fetchManyByIds(SEED_HOLLYWOOD.thrillers),
      fetchManyByIds(SEED_HOLLYWOOD.mystery),
      fetchManyByIds(SEED_HOLLYWOOD.horror),
      fetchManyByIds(SEED_HOLLYWOOD.romance),
      fetchManyByIds(SEED_HOLLYWOOD.comedy),
      fetchManyByIds(SEED_HOLLYWOOD.animation),
      fetchManyByIds(SEED_HOLLYWOOD.crime),
      fetchManyByIds(SEED_HOLLYWOOD.underrated),
    ]);

  return {
    dataSource: 'omdb',
    trending,
    latest: [...trending].sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0)),
    action,
    sciFi,
    psychologicalThrillers,
    mystery,
    horror,
    romance,
    comedy,
    animation,
    adventure: sciFi.slice(0, 8),
    fantasy: animation.slice(0, 6),
    crime,
    underrated,
  };
};

export const getOmdbTrending = async (industry) => {
  if (industry === 'Bollywood') return { page: 1, totalPages: 1, totalResults: SEED_BOLLYWOOD.trending.length, results: await fetchManyByIds(SEED_BOLLYWOOD.trending), dataSource: 'omdb' };
  if (industry === 'Hollywood') return { page: 1, totalPages: 1, totalResults: SEED_HOLLYWOOD.trending.length, results: await fetchManyByIds(SEED_HOLLYWOOD.trending), dataSource: 'omdb' };
  const results = await fetchManyByIds([...SEED_HOLLYWOOD.trending, ...SEED_BOLLYWOOD.trending]);
  return { page: 1, totalPages: 1, totalResults: results.length, results, dataSource: 'omdb' };
};

export const getOmdbHiddenGems = async (industry, genre) => {
  const ids =
    industry === 'Bollywood'
      ? SEED_BOLLYWOOD.underrated
      : industry === 'Hollywood'
      ? SEED_HOLLYWOOD.underrated
      : [...SEED_BOLLYWOOD.underrated, ...SEED_HOLLYWOOD.underrated];
  let results = await fetchManyByIds(ids);
  if (genre) {
    results = results.filter((m) => m.genres.some((g) => g.toLowerCase().includes(genre.toLowerCase())));
  }
  return { page: 1, totalPages: 1, totalResults: results.length, results, dataSource: 'omdb' };
};

export const getOmdbDiscover = async (filters = {}) => {
  const poolIds =
    filters.industry === 'Bollywood'
      ? [...SEED_BOLLYWOOD.trending, ...SEED_BOLLYWOOD.thrillers, ...SEED_BOLLYWOOD.romance, ...SEED_BOLLYWOOD.action, ...SEED_BOLLYWOOD.classics, ...SEED_BOLLYWOOD.comedy, ...SEED_BOLLYWOOD.horror, ...SEED_BOLLYWOOD.underrated]
      : filters.industry === 'Hollywood'
      ? [...SEED_HOLLYWOOD.trending, ...SEED_HOLLYWOOD.sciFi, ...SEED_HOLLYWOOD.thrillers, ...SEED_HOLLYWOOD.action, ...SEED_HOLLYWOOD.mystery, ...SEED_HOLLYWOOD.romance, ...SEED_HOLLYWOOD.comedy, ...SEED_HOLLYWOOD.horror, ...SEED_HOLLYWOOD.animation, ...SEED_HOLLYWOOD.crime, ...SEED_HOLLYWOOD.underrated]
      : [...SEED_BOLLYWOOD.trending, ...SEED_HOLLYWOOD.trending, ...SEED_BOLLYWOOD.thrillers, ...SEED_HOLLYWOOD.sciFi];

  let results = await fetchManyByIds([...new Set(poolIds)].slice(0, 36));
  if (filters.genre) {
    const gLower = filters.genre.toLowerCase().replace('psychological ', '');
    results = results.filter((m) => m.genres.some((g) => g.toLowerCase().includes(gLower)));
  }
  if (filters.yearFrom) results = results.filter((m) => (m.releaseYear || 0) >= Number(filters.yearFrom));
  if (filters.yearTo) results = results.filter((m) => (m.releaseYear || 9999) <= Number(filters.yearTo));
  if (filters.minRating) results = results.filter((m) => (m.rating || 0) >= Number(filters.minRating));
  if (filters.actor) results = results.filter((m) => JSON.stringify(m).toLowerCase().includes(filters.actor.toLowerCase()));
  if (filters.director) results = results.filter((m) => JSON.stringify(m).toLowerCase().includes(filters.director.toLowerCase()));

  if (filters.sortBy === 'vote_average.desc') results.sort((a, b) => b.rating - a.rating);
  else if (filters.sortBy === 'primary_release_date.desc') results.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));
  else if (filters.sortBy === 'primary_release_date.asc') results.sort((a, b) => (a.releaseYear || 9999) - (b.releaseYear || 9999));

  return { page: 1, totalPages: 1, totalResults: results.length, results, dataSource: 'omdb' };
};

export const verifyTitlesWithOmdb = async (suggestions = []) => {
  const verified = [];
  const seen = new Set();
  const settled = await Promise.allSettled(
    suggestions.slice(0, 14).map((s) => fetchOmdbByTitle(s.title, s.year || null))
  );
  for (let i = 0; i < settled.length; i += 1) {
    const r = settled[i];
    if (r.status === 'fulfilled' && r.value && !seen.has(r.value.imdbId)) {
      seen.add(r.value.imdbId);
      verified.push({
        ...r.value,
        matchScore: Math.min(99, Math.max(65, Number(suggestions[i]?.matchScore) || 88)),
        explanation: suggestions[i]?.explanation || `Real IMDb match (${r.value.rating}/10).`,
        moodTag: suggestions[i]?.moodTag || r.value.genres?.[0] || 'Curated Pick',
      });
    }
  }
  return verified;
};
