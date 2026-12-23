import { useState } from 'react';
import { ThumbsUp, ThumbsDown, Check, Ban } from 'lucide-react';
import { userApi } from '../services/userApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const FeedbackButtons = ({ movie, compact = false }) => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const send = async (feedback) => {
    if (!isAuthenticated) {
      showToast('Sign in to teach FILMOPHILE your taste.', 'info');
      return;
    }
    setBusy(true);
    try {
      await userApi.feedback({
        tmdbId: Number(movie.tmdbId),
        feedback,
        movie: {
          tmdbId: Number(movie.tmdbId),
          title: movie.title,
          posterPath: movie.posterPath || null,
          backdropPath: movie.backdropPath || null,
          releaseDate: movie.releaseDate || '',
          genres: movie.genres || [],
          rating: movie.rating || 0,
          voteCount: movie.voteCount || 0,
          language: movie.language || '',
          industry: movie.industry || 'Other',
          runtime: movie.runtime || null,
        },
      });
      setSelected(feedback);
      const messages = {
        like: 'Liked! Future picks will lean this way.',
        dislike: 'Noted. We will dial down similar picks.',
        watched: 'Marked as watched & added to your Movie DNA.',
        not_interested: 'Hidden from future AI recommendations.',
      };
      showToast(messages[feedback], 'success');
    } catch (err) {
      showToast(err.message || 'Could not save feedback.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const options = [
    { key: 'like', label: 'Like', icon: ThumbsUp },
    { key: 'dislike', label: 'Dislike', icon: ThumbsDown },
    { key: 'watched', label: 'Watched', icon: Check },
    { key: 'not_interested', label: 'Not interested', icon: Ban },
  ];

  return (
    <div className={`flex flex-wrap gap-1.5 ${compact ? '' : 'gap-2'}`}>
      {options.map(({ key, label, icon: Icon }) => {
        const active = selected === key;
        return (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => send(key)}
            title={label}
            className={`inline-flex items-center gap-1.5 rounded-full border transition-colors ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
            } ${
              active
                ? 'border-cinema-gold bg-cinema-gold/15 text-cinema-gold'
                : 'border-cinema-border text-cinema-muted hover:text-cinema-ink hover:border-cinema-gold/60'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
};
