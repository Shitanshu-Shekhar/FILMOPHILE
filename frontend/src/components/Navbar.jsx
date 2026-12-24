import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Sun, Moon, Bookmark, User, LogOut, Shield, Users } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandMark } from './BrandMark';
import { GlobalSearch } from './GlobalSearch';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/bollywood', label: 'Bollywood' },
  { to: '/hollywood', label: 'Hollywood' },
  { to: '/series', label: 'Series' },
  { to: '/free-movies', label: 'Free Movies' },
  { to: '/downloads', label: 'Downloads' },
  { to: '/ai-finder', label: 'AI Finder' },
  { to: '/trending', label: 'Trending' },
  { to: '/watchlist', label: 'Watchlist' },
];

export const Navbar = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setProfileOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-cinema-bg/92 backdrop-blur-md border-b border-cinema-border/80">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-4">
        <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
          <BrandMark />
        </Link>

        <nav className="hidden xl:flex items-center gap-2.5 2xl:gap-4 shrink-0">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `text-[12px] 2xl:text-[13px] font-medium whitespace-nowrap transition-colors relative py-1 ${
                  isActive
                    ? 'text-cinema-gold'
                    : 'text-cinema-muted hover:text-cinema-ink'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-1 xl:flex-initial justify-end min-w-0">
          <div className="hidden md:block w-36 lg:w-40 xl:w-36 2xl:w-56 shrink-0">
            <GlobalSearch />
          </div>

          <Link
            to="/match"
            title="Find a Movie Together"
            className="hidden sm:inline-flex shrink-0 items-center justify-center w-9 h-9 rounded-full border border-cinema-border text-cinema-muted hover:text-cinema-gold hover:border-cinema-gold transition-colors"
            aria-label="Find a movie together"
          >
            <Users className="w-4 h-4" />
          </Link>

          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 shrink-0 rounded-full border border-cinema-border flex items-center justify-center text-cinema-muted hover:text-cinema-gold hover:border-cinema-gold transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {isAuthenticated ? (
            <div className="relative shrink-0">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-cinema-border hover:border-cinema-gold transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-cinema-gold/20 text-cinema-gold text-xs font-semibold flex items-center justify-center">
                  {user.name?.charAt(0)?.toUpperCase() || 'F'}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-cinema-ink max-w-[90px] truncate">
                  {user.name?.split(' ')[0]}
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 cinema-card rounded-xl shadow-poster z-50 py-1.5 text-sm">
                    <div className="px-3.5 py-2 border-b border-cinema-border">
                      <p className="font-medium text-cinema-ink truncate">{user.name}</p>
                      <p className="text-xs text-cinema-muted truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-cinema-ink hover:bg-cinema-elevated"
                    >
                      <User className="w-4 h-4 text-cinema-gold" /> Profile & Movie DNA
                    </Link>
                    <Link
                      to="/watchlist"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-cinema-ink hover:bg-cinema-elevated"
                    >
                      <Bookmark className="w-4 h-4 text-cinema-gold" /> Watchlist
                    </Link>
                    <Link
                      to="/match"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-cinema-ink hover:bg-cinema-elevated"
                    >
                      <Users className="w-4 h-4 text-cinema-gold" /> Find Together
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-cinema-ink hover:bg-cinema-elevated"
                      >
                        <Shield className="w-4 h-4 text-cinema-gold" /> Admin Dashboard
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-cinema-crimson hover:bg-cinema-elevated border-t border-cinema-border mt-1 pt-2"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <Link to="/auth" className="btn-primary shrink-0 px-4 py-2 rounded-full text-xs whitespace-nowrap">
              Sign In
            </Link>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="xl:hidden w-9 h-9 rounded-full border border-cinema-border flex items-center justify-center text-cinema-ink"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="xl:hidden overflow-hidden border-t border-cinema-border bg-cinema-surface"
          >
            <div className="px-4 py-4 space-y-4">
              <div className="md:hidden">
                <GlobalSearch onNavigate={() => setMobileOpen(false)} />
              </div>
              <nav className="grid grid-cols-2 gap-1.5">
                {NAV_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-cinema-gold/15 text-cinema-gold'
                          : 'text-cinema-ink hover:bg-cinema-elevated'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
                <NavLink
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-cinema-ink hover:bg-cinema-elevated"
                >
                  Profile
                </NavLink>
                <NavLink
                  to="/match"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-cinema-ink hover:bg-cinema-elevated"
                >
                  Match Together
                </NavLink>
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
