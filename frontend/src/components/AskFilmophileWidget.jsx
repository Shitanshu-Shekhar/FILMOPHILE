import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, X, Sparkles, Star, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { aiApi } from '../services/aiApi';
import { useAuth } from '../context/AuthContext';
import { ASK_SUGGESTIONS } from '../utils/constants';
import { getPosterUrl } from '../utils/image';

export const AskFilmophileWidget = () => {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Welcome to Ask Filmophile. Tell me a mood, a favorite movie, or the kind of ending you crave—and I will fetch verified Bollywood & Hollywood recommendations from TMDB.',
      movies: [],
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!open || !isAuthenticated || conversationId) return;
    aiApi
      .chatHistory()
      .then((list) => {
        if (list?.length && list[0].messages?.length) {
          setConversationId(list[0]._id);
          setMessages(list[0].messages);
        }
      })
      .catch(() => {});
  }, [open, isAuthenticated, conversationId]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userMsg = { role: 'user', content: query, movies: [] };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await aiApi.ask({
        message: query,
        conversationId: conversationId || undefined,
        history: historyPayload,
      });
      if (res.data?.conversationId) setConversationId(res.data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data?.reply || 'Here are some verified recommendations.',
          movies: res.data?.movies || [],
          engineUsed: res.data?.engineUsed,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err?.code === 'TMDB_NOT_CONFIGURED'
              ? 'TMDB API is not configured yet. Add TMDB_API_KEY to backend/.env to fetch real movie recommendations.'
              : err?.message || 'Sorry, I could not process that request right now.',
          movies: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Ask Filmophile AI assistant"
        className="fixed bottom-6 right-6 z-40 btn-primary h-12 px-4 rounded-full shadow-poster flex items-center gap-2 text-sm"
      >
        {open ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
        <span className="hidden sm:inline">{open ? 'Close' : 'Ask Filmophile'}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22 }}
            className="fixed right-4 sm:right-6 bottom-[84px] z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[75vh] h-[560px] cinema-card rounded-2xl shadow-poster flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-cinema-border bg-cinema-elevated/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-cinema-gold/15 border border-cinema-gold/40 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-cinema-gold" />
                </div>
                <div>
                  <h4 className="font-serif text-lg leading-none text-cinema-ink">Ask Filmophile</h4>
                  <p className="text-[11px] text-cinema-muted mt-0.5">Grounded in real TMDB cinema</p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-cinema-muted hover:text-cinema-ink p-1"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-cinema-gold text-[#0e0d0b] font-medium'
                        : 'bg-cinema-elevated text-cinema-ink border border-cinema-border'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {msg.movies?.length > 0 && (
                    <div className="mt-2.5 w-full space-y-2">
                      {msg.movies.map((m) => (
                        <Link
                          key={m.tmdbId}
                          to={`/movie/${m.tmdbId}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-3 p-2 rounded-lg border border-cinema-border bg-cinema-surface hover:border-cinema-gold transition-colors"
                        >
                          <div className="w-10 h-14 rounded overflow-hidden bg-cinema-elevated shrink-0">
                            {getPosterUrl(m, 'w92') && (
                              <img
                                src={getPosterUrl(m, 'w92')}
                                alt={m.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-cinema-ink truncate">
                              {m.title} {m.releaseYear ? `(${m.releaseYear})` : ''}
                            </p>
                            <p className="text-[11px] text-cinema-muted line-clamp-2 mt-0.5">
                              {m.explanation || m.overview}
                            </p>
                            {m.rating > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-cinema-gold mt-1">
                                <Star className="w-2.5 h-2.5 fill-current" /> {m.rating.toFixed(1)} TMDB
                              </span>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-cinema-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cinema-gold" />
                  Searching TMDB &amp; curating picks...
                </div>
              )}

              {messages.length === 1 && !loading && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {ASK_SUGGESTIONS.slice(0, 4).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded-full border border-cinema-border text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 border-t border-cinema-border bg-cinema-surface flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask for a movie vibe..."
                className="cinema-input flex-1 rounded-full px-4 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="btn-primary w-9 h-9 rounded-full flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
