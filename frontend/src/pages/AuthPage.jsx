import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BrandMark } from '../components/BrandMark';

export const AuthPage = () => {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
        showToast('Welcome back to FILMOPHILE.', 'success');
      } else {
        await register(form);
        showToast('Account created! Let us calibrate your taste.', 'success');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-14">
      <div className="cinema-card rounded-2xl p-8 sm:p-10 w-full max-w-md space-y-7">
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-3">
            <BrandMark />
          </div>
          <h1 className="font-serif text-4xl text-cinema-ink">
            {mode === 'login' ? 'Welcome Back' : 'Join Filmophile'}
          </h1>
          <p className="text-sm text-cinema-muted">
            {mode === 'login'
              ? 'Access your Watchlist, Movie DNA, and AI history.'
              : 'Build a personal cinema companion tailored to every mood.'}
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-full border border-cinema-border p-1 bg-cinema-elevated/50">
          {['login', 'register'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError('');
              }}
              className={`py-2 rounded-full text-xs font-medium capitalize transition-colors ${
                mode === m ? 'bg-cinema-gold text-[#0e0d0b]' : 'text-cinema-muted hover:text-cinema-ink'
              }`}
            >
              {m === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-cinema-crimson/12 border border-cinema-crimson/40 text-xs text-cinema-crimson">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
                Full Name
              </label>
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Aarav Mehta"
                className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
              Email Address
            </label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="you@example.com"
              className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-cinema-muted mb-1.5">
              Password
            </label>
            <input
              required
              type="password"
              minLength={mode === 'register' ? 6 : 1}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="••••••••"
              className="cinema-input w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 rounded-full text-sm inline-flex items-center justify-center gap-2 mt-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
