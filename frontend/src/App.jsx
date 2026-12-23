import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { BollywoodPage } from './pages/BollywoodPage';
import { HollywoodPage } from './pages/HollywoodPage';
import { AiFinderPage } from './pages/AiFinderPage';
import { TrendingPage } from './pages/TrendingPage';
import { HiddenGemsPage } from './pages/HiddenGemsPage';
import { MovieDetailsPage } from './pages/MovieDetailsPage';
import { MatchPage } from './pages/MatchPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';
import { SearchPage } from './pages/SearchPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { FreeMoviesPage } from './pages/FreeMoviesPage';
import { WatchFreeMoviePage } from './pages/WatchFreeMoviePage';
import { SeriesPage } from './pages/SeriesPage';
import { SeriesDetailsPage } from './pages/SeriesDetailsPage';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/bollywood" element={<BollywoodPage />} />
          <Route path="/hollywood" element={<HollywoodPage />} />
          <Route path="/ai-finder" element={<AiFinderPage />} />
          <Route path="/trending" element={<TrendingPage />} />
          <Route path="/hidden-gems" element={<HiddenGemsPage />} />
          <Route path="/free-movies" element={<FreeMoviesPage />} />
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
    </BrowserRouter>
  );
}
