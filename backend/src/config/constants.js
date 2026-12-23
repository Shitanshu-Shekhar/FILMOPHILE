export const MOODS = [
  'Happy',
  'Sad',
  'Romantic',
  'Bored',
  'Excited',
  'Emotional',
  'Scared',
  'Motivated',
  'Relaxed',
  'Adventurous',
  'Nostalgic',
  'Mind-blown',
  'Curious',
  'Thoughtful',
];

export const INDUSTRIES = ['Bollywood', 'Hollywood', 'Both'];

// Canonical TMDB Genre ID mapping
export const TMDB_GENRES = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 14,
  History: 36,
  Horror: 27,
  Music: 10402,
  Mystery: 9648,
  Romance: 10749,
  'Sci-Fi': 878,
  'Science Fiction': 878,
  'TV Movie': 10770,
  Thriller: 53,
  War: 10752,
  Western: 37,
  // Curated composite genres mapped to real TMDB genre IDs + keywords
  'Psychological thriller': 53,
  Biography: 36,
};

export const GENRE_ID_TO_NAME = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

// Mood -> TMDB genre IDs & discovery keywords for fallback + candidate expansion
export const MOOD_TO_PROFILE = {
  Happy: { genres: [35, 10751, 12], keywords: ['feel good', 'uplifting', 'friendship'], minRating: 6.5 },
  Sad: { genres: [18, 10749], keywords: ['emotional', 'love', 'healing'], minRating: 7.0 },
  Romantic: { genres: [10749, 18, 35], keywords: ['romance', 'love story'], minRating: 6.5 },
  Bored: { genres: [28, 53, 878, 12], keywords: ['twist', 'heist', 'fast paced'], minRating: 6.8 },
  Excited: { genres: [28, 12, 878], keywords: ['adrenaline', 'action'], minRating: 6.5 },
  Emotional: { genres: [18, 10749, 10751], keywords: ['family', 'drama', 'tearjerker'], minRating: 7.2 },
  Scared: { genres: [27, 53, 9648], keywords: ['supernatural', 'suspense', 'ghost'], minRating: 6.0 },
  Motivated: { genres: [18, 36], keywords: ['underdog', 'sports', 'biography', 'inspiring'], minRating: 7.2 },
  Relaxed: { genres: [35, 10751, 16, 10749], keywords: ['slice of life', 'warm'], minRating: 6.8 },
  Adventurous: { genres: [12, 14, 878, 28], keywords: ['journey', 'expedition', 'survival'], minRating: 6.5 },
  Nostalgic: { genres: [18, 10749, 35, 10751], keywords: ['coming of age', 'childhood', 'classic'], minRating: 7.0 },
  'Mind-blown': { genres: [878, 53, 9648], keywords: ['plot twist', 'time travel', 'mind bending'], minRating: 7.2 },
  Curious: { genres: [9648, 878, 99, 53], keywords: ['investigation', 'mystery', 'conspiracy'], minRating: 7.0 },
  Thoughtful: { genres: [18, 878, 36, 9648], keywords: ['philosophical', 'existential', 'character study'], minRating: 7.3 },
};

// Strictly distinguish Bollywood (Hindi + Indian origin) from Hollywood (English + major Western origins)
export const INDUSTRY_FILTERS = {
  Bollywood: {
    with_original_language: 'hi',
    with_origin_country: 'IN',
  },
  Hollywood: {
    with_original_language: 'en',
    with_origin_country: 'US|GB|CA|AU|NZ',
  },
};

export const HOLLYWOOD_COUNTRIES = new Set(['US', 'GB', 'CA', 'AU', 'NZ']);

// Authorized Indian OTT provider homepage map (used ONLY as verified official domain fallback when TMDB provides no deep link)
export const VERIFIED_PROVIDER_LINKS = {
  Netflix: 'https://www.netflix.com/in/',
  'Amazon Prime Video': 'https://www.primevideo.com/',
  'Prime Video': 'https://www.primevideo.com/',
  Hotstar: 'https://www.hotstar.com/in',
  'Disney Plus Hotstar': 'https://www.hotstar.com/in',
  JioHotstar: 'https://www.hotstar.com/in',
  JioCinema: 'https://www.jiocinema.com/',
  ZEE5: 'https://www.zee5.com/',
  'Sony Liv': 'https://www.sonyliv.com/',
  'Sony LIV': 'https://www.sonyliv.com/',
  'Apple TV': 'https://tv.apple.com/in',
  'Apple TV+': 'https://tv.apple.com/in',
  'Apple TV Plus': 'https://tv.apple.com/in',
  'Google Play Movies': 'https://play.google.com/store/movies',
  'YouTube': 'https://www.youtube.com/movies',
  'YouTube Premium': 'https://www.youtube.com/movies',
  MUBI: 'https://mubi.com/en/in',
  MXPlayer: 'https://www.mxplayer.in/',
  'MX Player': 'https://www.mxplayer.in/',
  LionsgatePlay: 'https://lionsgateplay.com/',
  'Lionsgate Play': 'https://lionsgateplay.com/',
  'Eros Now': 'https://erosnow.com/',
  Hoichoi: 'https://www.hoichoi.tv/',
  'Bookmyshow Stream': 'https://in.bookmyshow.com/explore/stream',
};

// Verified official YouTube channels permitted for free legal movie checks
export const VERIFIED_FREE_YOUTUBE_CHANNELS = new Set([
  'Shemaroo',
  'Shemaroo Movies',
  'Goldmines',
  'Goldmines Telefilms',
  'Rajshri',
  'YRF',
  'Yash Raj Films',
  'T-Series',
  'Ultra Movie Parlour',
  'Pen Movies',
  'Eros Now',
  'Eros Now Movies Preview',
  'NH Studioz',
  'B4U Movies',
  'YouTube Movies',
  'Sony Pictures Entertainment',
  'Warner Bros. Entertainment',
  'Lionsgate Movies',
  'Paramount Movies',
  'MUBI',
  'Dharma Productions',
  'Red Chillies Entertainment',
  'Zee Music Company',
  'Tips Official',
  'Saregama Music',
  'Saregama Movies',
  'Reliance Entertainment',
]);

export const FEEDBACK_TYPES = ['like', 'dislike', 'watched', 'not_interested'];
