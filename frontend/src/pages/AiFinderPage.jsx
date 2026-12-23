import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Check, ChevronRight, ChevronLeft, Loader2, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { aiApi } from '../services/aiApi';
import { GENRES, INDUSTRIES, LANGUAGES, MOODS } from '../utils/constants';
import { MovieCard } from '../components/MovieCard';
import { FeedbackButtons } from '../components/FeedbackButtons';
import { ConfigNotice } from '../components/ConfigNotice';

const PROMPT_EXAMPLES = [
  'I want a Bollywood thriller like Drishyam, with a shocking ending and intelligent storytelling.',
  "I'm feeling sad. Suggest a beautiful romantic Hollywood movie.",
  'Suggest an underrated science-fiction movie with an amazing plot.',
];

const INITIAL_FORM = {
  moods: [],
  industry: 'Both',
  genres: [],
  language: '',
  minRating: '6.5',
  yearFrom: '',
  duration: 'any',
  actor: '',
  director: '',
  era: 'any',
  popularityPreference: 'any',
  endingPreference: 'any',
  pacingPreference: 'any',
  prompt: '',
};

const STEPS = [
  { id: 1, title: 'Mood' },
  { id: 2, title: 'Industry' },
  { id: 3, title: 'Genres' },
  { id: 4, title: 'Preferences' },
  { id: 5, title: 'Describe' },
];

export const AiFinderPage = () => {
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => {
    const preMood = searchParams.get('mood');
    const prePrompt = searchParams.get('prompt');
    return {
      ...INITIAL_FORM,
      moods: preMood && MOODS.some((m) => m.id.toLowerCase() === preMood.toLowerCase())
        ? [MOODS.find((m) => m.id.toLowerCase() === preMood.toLowerCase()).id]
        : [],
      prompt: prePrompt || '',
    };
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const preMood = searchParams.get('mood');
    if (preMood) {
      const match = MOODS.find((m) => m.id.toLowerCase() === preMood.toLowerCase());
      if (match) {
        setForm((prev) => ({
          ...prev,
          moods: prev.moods.includes(match.id) ? prev.moods : [match.id],
        }));
      }
    }
  }, [searchParams]);

  const toggleMulti = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((v) => v !== value)
        : [...prev[field], value],
    }));
  };

  const generate = async (overrideForm) => {
    const payload = overrideForm || form;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await aiApi.moodFinder(payload);
      setResult(res.data);
      setStep(6);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setForm(INITIAL_FORM);
    setResult(null);
    setError(null);
    setStep(1);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <header className="text-center max-w-2xl mx-auto mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-cinema-gold font-semibold mb-2 inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> AI Mood-Based Movie Finder
        </p>
        <h1 className="font-serif text-4xl sm:text-6xl text-cinema-ink leading-tight">
          Tell Us How You Feel.
        </h1>
        <p className="text-sm sm:text-base text-cinema-muted mt-3 leading-relaxed">
          Every recommendation is fetched live from TMDB, ranked against your exact taste, and
          validated so no invented titles or fake streaming links ever appear.
        </p>
      </header>

      {/* Progress Indicator */}
      {step <= 5 && (
        <div className="flex items-center justify-center gap-2 sm:gap-3 mb-9 overflow-x-auto pb-1">
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors border ${
                  active
                    ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold font-medium'
                    : done
                    ? 'border-cinema-border text-cinema-ink bg-cinema-elevated'
                    : 'border-transparent text-cinema-muted hover:text-cinema-ink'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-cinema-surface border border-current flex items-center justify-center text-[10px]">
                  {done ? <Check className="w-2.5 h-2.5" /> : s.id}
                </span>
                {s.title}
              </button>
            );
          })}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.section
            key="step-1"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="cinema-card rounded-2xl p-6 sm:p-9"
          >
            <h2 className="font-serif text-3xl text-cinema-ink mb-2">What&apos;s your mood today?</h2>
            <p className="text-sm text-cinema-muted mb-6">Select one or more moods to shape the emotional tone.</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {MOODS.map((m) => {
                const selected = form.moods.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMulti('moods', m.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-cinema-gold bg-cinema-gold/12 shadow-subtle'
                        : 'border-cinema-border bg-cinema-elevated/40 hover:border-cinema-gold/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-cinema-ink">{m.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-cinema-gold shrink-0" />}
                    </div>
                    <p className="text-[11px] text-cinema-muted mt-1 leading-snug">{m.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </motion.section>
        )}

        {step === 2 && (
          <motion.section
            key="step-2"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="cinema-card rounded-2xl p-6 sm:p-9"
          >
            <h2 className="font-serif text-3xl text-cinema-ink mb-2">Which movie industry do you prefer?</h2>
            <p className="text-sm text-cinema-muted mb-6">Choose Bollywood, Hollywood, or a curated blend of both.</p>

            <div className="grid sm:grid-cols-3 gap-4">
              {INDUSTRIES.map((ind) => {
                const active = form.industry === ind.id;
                return (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, industry: ind.id }))}
                    className={`p-6 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-cinema-gold bg-cinema-gold/12'
                        : 'border-cinema-border bg-cinema-elevated/40 hover:border-cinema-gold/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-serif text-2xl text-cinema-ink">{ind.label}</span>
                      {active && <Check className="w-4 h-4 text-cinema-gold" />}
                    </div>
                    <p className="text-xs text-cinema-muted">{ind.desc}</p>
                  </button>
                );
              })}
            </div>
          </motion.section>
        )}

        {step === 3 && (
          <motion.section
            key="step-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="cinema-card rounded-2xl p-6 sm:p-9"
          >
            <h2 className="font-serif text-3xl text-cinema-ink mb-2">What type of movie do you want?</h2>
            <p className="text-sm text-cinema-muted mb-6">Pick as many genres as you like—or skip to stay open.</p>

            <div className="flex flex-wrap gap-2.5">
              {GENRES.filter((g) => g !== 'Animation').map((g) => {
                const selected = form.genres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleMulti('genres', g)}
                    className={`px-4 py-2 rounded-full text-sm border transition-colors ${
                      selected
                        ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold font-medium'
                        : 'border-cinema-border text-cinema-ink hover:border-cinema-gold/60'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </motion.section>
        )}

        {step === 4 && (
          <motion.section
            key="step-4"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="cinema-card rounded-2xl p-6 sm:p-9"
          >
            <h2 className="font-serif text-3xl text-cinema-ink mb-2">Fine-tune your preferences</h2>
            <p className="text-sm text-cinema-muted mb-6">Every field is optional—set only what matters tonight.</p>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Language</label>
                <select
                  value={form.language}
                  onChange={(e) => setForm((p) => ({ ...p, language: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Minimum TMDB Rating</label>
                <select
                  value={form.minRating}
                  onChange={(e) => setForm((p) => ({ ...p, minRating: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="0">Any rating</option>
                  <option value="6">6.0+</option>
                  <option value="6.5">6.5+</option>
                  <option value="7">7.0+</option>
                  <option value="7.5">7.5+</option>
                  <option value="8">8.0+</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Release Year From</label>
                <input
                  type="number"
                  min="1930"
                  max={new Date().getFullYear()}
                  value={form.yearFrom}
                  onChange={(e) => setForm((p) => ({ ...p, yearFrom: e.target.value }))}
                  placeholder="e.g. 2015"
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Duration</label>
                <select
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="any">Any duration</option>
                  <option value="short">Crisp (under 100 min)</option>
                  <option value="medium">Standard (95–140 min)</option>
                  <option value="long">Epic (135+ min)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Era</label>
                <select
                  value={form.era}
                  onChange={(e) => setForm((p) => ({ ...p, era: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="any">Old or new</option>
                  <option value="classic">Classic (pre-2006)</option>
                  <option value="modern">Modern (2015+)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Popularity</label>
                <select
                  value={form.popularityPreference}
                  onChange={(e) => setForm((p) => ({ ...p, popularityPreference: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="any">Any</option>
                  <option value="popular">Popular crowd-pleasers</option>
                  <option value="underrated">Underrated hidden gems</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Ending Preference</label>
                <select
                  value={form.endingPreference}
                  onChange={(e) => setForm((p) => ({ ...p, endingPreference: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="any">Surprise me</option>
                  <option value="happy">Warm / happy ending</option>
                  <option value="unexpected">Unexpected twist</option>
                  <option value="bittersweet">Bittersweet</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Pacing</label>
                <select
                  value={form.pacingPreference}
                  onChange={(e) => setForm((p) => ({ ...p, pacingPreference: e.target.value }))}
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                >
                  <option value="any">Any pace</option>
                  <option value="slow">Slow-paced &amp; atmospheric</option>
                  <option value="balanced">Balanced</option>
                  <option value="fast">Fast-paced &amp; gripping</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Favourite Actor</label>
                <input
                  type="text"
                  value={form.actor}
                  onChange={(e) => setForm((p) => ({ ...p, actor: e.target.value }))}
                  placeholder="e.g. Tabu, Cillian Murphy"
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">Favourite Director</label>
                <input
                  type="text"
                  value={form.director}
                  onChange={(e) => setForm((p) => ({ ...p, director: e.target.value }))}
                  placeholder="e.g. Sriram Raghavan, Christopher Nolan"
                  className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </motion.section>
        )}

        {step === 5 && (
          <motion.section
            key="step-5"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="cinema-card rounded-2xl p-6 sm:p-9"
          >
            <h2 className="font-serif text-3xl text-cinema-ink mb-2">Describe your ideal movie</h2>
            <p className="text-sm text-cinema-muted mb-5">
              Speak naturally—mention references, twists, tone, or exactly what you&apos;re craving.
            </p>

            <textarea
              rows={4}
              value={form.prompt}
              onChange={(e) => setForm((p) => ({ ...p, prompt: e.target.value }))}
              placeholder="Describe the perfect movie you want to watch..."
              className="cinema-input w-full rounded-xl p-4 text-sm leading-relaxed resize-none"
            />

            <div className="mt-4">
              <p className="text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-2">Try an example:</p>
              <div className="flex flex-wrap gap-2">
                {PROMPT_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, prompt: ex }))}
                    className="text-left text-xs px-3 py-1.5 rounded-lg border border-cinema-border text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
                  >
                    &ldquo;{ex}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Step Controls */}
      {step <= 5 && (
        <div className="flex items-center justify-between mt-6 gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="btn-secondary px-5 py-2.5 rounded-full text-sm inline-flex items-center gap-1.5 disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </button>

          <div className="flex items-center gap-2.5">
            {step < 5 && (
              <button
                type="button"
                onClick={() => generate()}
                disabled={loading}
                className="text-xs text-cinema-gold hover:underline px-3 py-2"
              >
                Skip &amp; Find Now
              </button>
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="btn-primary px-6 py-2.5 rounded-full text-sm inline-flex items-center gap-1.5"
              >
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => generate()}
                className="btn-primary px-7 py-3 rounded-full text-sm inline-flex items-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {loading ? 'Curating Your Picks...' : 'Generate Recommendations'}
              </button>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="mt-10 cinema-card rounded-2xl p-10 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-cinema-gold mx-auto" />
          <p className="font-serif text-2xl text-cinema-ink">Reading your mood &amp; querying TMDB...</p>
          <p className="text-xs text-cinema-muted">Validating real candidate IDs before presenting your lineup.</p>
        </div>
      )}

      {error && (
        <div className="mt-8">
          <ConfigNotice error={error} onRetry={() => generate()} />
        </div>
      )}

      {step === 6 && result && (
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="cinema-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-cinema-gold font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                {result.engineUsed === 'gemini' ? 'Ranked by Google Gemini' : 'Hybrid Cinema Engine (Fallback Mode)'}
                <span className="text-cinema-muted font-normal normal-case tracking-normal">
                  • Evaluated {result.totalCandidatesEvaluated} verified TMDB candidates
                </span>
              </div>
              <h2 className="font-serif text-3xl text-cinema-ink leading-snug">
                {result.curatorNote}
              </h2>
              {result.interpretedIntent?.genres?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {result.interpretedIntent.industry && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-cinema-gold/15 text-cinema-gold">
                      {result.interpretedIntent.industry}
                    </span>
                  )}
                  {result.interpretedIntent.genres.map((g) => (
                    <span key={g} className="px-2.5 py-0.5 rounded-full text-[11px] bg-cinema-elevated border border-cinema-border text-cinema-ink">
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button onClick={() => setStep(1)} className="btn-secondary px-4 py-2.5 rounded-full text-xs">
                Refine Inputs
              </button>
              <button onClick={resetAll} className="btn-primary px-4 py-2.5 rounded-full text-xs inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" /> Start Over
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
            {result.recommendations.map((movie) => (
              <div key={movie.tmdbId} className="space-y-3">
                <MovieCard
                  movie={movie}
                  fluid
                  matchScore={movie.matchScore}
                  explanation={movie.explanation}
                  moodTag={movie.moodTag}
                />
                <FeedbackButtons movie={movie} compact />
              </div>
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
};
