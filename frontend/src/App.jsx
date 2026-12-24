import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HeroSkeleton, CarouselSkeleton } from './components/Skeletons';

// Keep HomePage eager for fastest initial LCP; lazy-load all other routes for dramatic bundle splitting
import { HomePage } from './pages/HomePage';

const BollywoodPage = lazy(() => import('./pages/BollywoodPage').then((m) => ({ default: m.BollywoodPage })));
const HollywoodPage = lazy(() => import('./pages/HollywoodPage').then((m) => ({ default: m.HollywoodPage })));
const AiFinderPage = lazy(() => import('./pages/AiFinderPage').then((m) => ({ default: m.AiFinderPage })));
const TrendingPage = lazy(() => import('./pages/TrendingPage').then((m) => ({ default: m.TrendingPage })));
const HiddenGemsPage = lazy(() => import('./pages/HiddenGemsPage').then((m) => ({ default: m.HiddenGemsPage })));
const MovieDetailsPage = lazy(() => import('./pages/MovieDetailsPage').then((m) => ({ default: m.MovieDetailsPage })));
const MatchPage = lazy(() => import('./pages/MatchPage').then((m) => ({ default: m.MatchPage })));
const WatchlistPage = lazy(() => import('./pages/WatchlistPage').then((m) => ({ default: m.WatchlistPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const SearchPage = lazy(() => import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const FreeMoviesPage = lazy(() => import('./pages/FreeMoviesPage').then((m) => ({ default: m.FreeMoviesPage })));
const WatchFreeMoviePage = lazy(() => import('./pages/WatchFreeMoviePage').then((m) => ({ default: m.WatchFreeMoviePage })));
const SeriesPage = lazy(() => import('./pages/SeriesPage').then((m) => ({ default: m.SeriesPage })));
const SeriesDetailsPage = lazy(() => import('./pages/SeriesDetailsPage').then((m) => ({ default: m.SeriesDetailsPage })));
const DownloadsPage = lazy(() => import('./pages/DownloadsPage').then((m) => ({ default: m.DownloadsPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

const PageFallback = () => (
  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
    <HeroSkeleton />
    <CarouselSkeleton count={6} />
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/bollywood" element={<BollywoodPage />} />
            <Route path="/hollywood" element={<HollywoodPage />} />
            <Route path="/ai-finder" element={<AiFinderPage />} />
            <Route path="/trending" element={<TrendingPage />} />
            <Route path="/hidden-gems" element={<HiddenGemsPage />} />
            <Route path="/free-movies" element={<FreeMoviesPage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/watch/:id" element={<WatchFreeMoviePage />} />
            <Route path="/series" element={<SeriesPage />} />
            <Route path="/series/:tvId" element={<SeriesDetailsPage />} />
            <Route path="/match" element={<MatchPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/movie/:tmdbId" element={<MovieDetailsPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route
              path="/watchlist"
              element={
                <ProtectedRoute>
                  <WatchlistPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
