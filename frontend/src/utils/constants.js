export const MOODS = [
  { id: 'Happy', label: 'Happy', subtitle: 'Light, joyful, uplifting' },
  { id: 'Sad', label: 'Sad', subtitle: 'Tender, cathartic, warm' },
  { id: 'Romantic', label: 'Romantic', subtitle: 'Intimate, heartfelt, swooning' },
  { id: 'Bored', label: 'Bored', subtitle: 'Gripping, fast, surprising' },
  { id: 'Excited', label: 'Excited', subtitle: 'High-energy, bold, thrilling' },
  { id: 'Emotional', label: 'Emotional', subtitle: 'Deeply moving human drama' },
  { id: 'Scared', label: 'Scared', subtitle: 'Chilling, tense, atmospheric' },
  { id: 'Motivated', label: 'Motivated', subtitle: 'Resilient, inspiring triumphs' },
  { id: 'Relaxed', label: 'Relaxed', subtitle: 'Easy, comforting, serene' },
  { id: 'Adventurous', label: 'Adventurous', subtitle: 'Sweeping journeys & worlds' },
  { id: 'Nostalgic', label: 'Nostalgic', subtitle: 'Memory, youth, classic charm' },
  { id: 'Mind-blown', label: 'Mind-blown', subtitle: 'Twists, paradoxes, genius plots' },
  { id: 'Curious', label: 'Curious', subtitle: 'Mysteries waiting to unravel' },
  { id: 'Thoughtful', label: 'Thoughtful', subtitle: 'Lingering, philosophical cinema' },
];

export const GENRES = [
  'Action',
  'Thriller',
  'Romance',
  'Comedy',
  'Horror',
  'Sci-Fi',
  'Mystery',
  'Drama',
  'Crime',
  'Adventure',
  'Fantasy',
  'Psychological thriller',
  'Family',
  'Biography',
  'Animation',
];

export const INDUSTRIES = [
  { id: 'Bollywood', label: 'Bollywood', desc: 'Hindi-language Indian cinema' },
  { id: 'Hollywood', label: 'Hollywood', desc: 'English-language global cinema' },
  { id: 'Both', label: 'Both', desc: 'Best of both worlds' },
];

export const LANGUAGES = [
  { code: '', label: 'Any language' },
  { code: 'hi', label: 'Hindi' },
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'fr', label: 'French' },
  { code: 'es', label: 'Spanish' },
];

export const SORT_OPTIONS = [
  { value: 'popularity.desc', label: 'Most Popular' },
  { value: 'vote_average.desc', label: 'Highest Rated' },
  { value: 'primary_release_date.desc', label: 'Newest First' },
  { value: 'primary_release_date.asc', label: 'Oldest First' },
];

export const ASK_SUGGESTIONS = [
  'Recommend five underrated Bollywood thrillers.',
  'Movies similar to Inception.',
  'Best Hollywood movies after 2020.',
  'Suggest a movie for family night.',
  'I want a movie with an unexpected ending.',
  'Recommend a movie like Interstellar.',
  'Suggest something emotional but inspiring.',
];
