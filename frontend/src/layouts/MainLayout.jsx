import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { AskFilmophileWidget } from '../components/AskFilmophileWidget';
import { OnboardingModal } from '../components/OnboardingModal';

export const MainLayout = () => (
  <div className="min-h-screen flex flex-col bg-cinema-bg text-cinema-ink">
    <Navbar />
    <main className="flex-1">
      <Outlet />
    </main>
    <Footer />
    <AskFilmophileWidget />
    <OnboardingModal />
  </div>
);
