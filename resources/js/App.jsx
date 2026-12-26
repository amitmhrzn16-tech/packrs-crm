import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import Ask from './components/Ask';
import AuthGate from './components/AuthGate';
import Band from './components/Band';
import ChatWatcher from './components/ChatWatcher';
import Sidebar, { BottomBar, Tabs } from './components/Sidebar';
import { Empty, Page } from './components/ui';
import { careApi } from './lib/api';
import { useMe } from './lib/me';
import { arrive } from './lib/motion';
import Dashboard from './pages/Dashboard';
import Tickets from './pages/Tickets';
import Analytics from './pages/Analytics';
import Automation from './pages/Automation';
import Vendors from './pages/Vendors';
import Team from './pages/Team';
import Settings from './pages/Settings';
import Todos from './pages/Todos';
import Chat from './pages/Chat';
import RateCalculator from './pages/RateCalculator';
import TicketView from './pages/TicketView';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthGate><Shell /></AuthGate>
    </MotionConfig>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const { may } = useMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const problems = useQuery({ queryKey: ['problems'], queryFn: careApi.problems, enabled: may('tickets.view'), refetchInterval: 60_000 });
  const waiting = problems.data?.data.length ?? 0;
  useEffect(() => setMenuOpen(false), [pathname]);

  // Escape closes the box on top, wherever the box comes from.
  useEffect(() => {
    const press = (e) => {
      if (e.key !== 'Escape') return;
      [...document.querySelectorAll('[data-modal]')].at(-1)?.click();
      setMenuOpen(false);
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, []);

  return (
    <div className="flex h-full bg-surface text-slate-900 dark:bg-ink">
      <ChatWatcher />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} waiting={waiting} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Band />
        <Tabs />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <motion.div key={pathname} {...arrive}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/tickets" element={<Tickets />} />
              <Route path="/tickets/:id" element={<TicketView />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/vendors" element={<Vendors />} />
              <Route path="/team" element={<Team />} />
              <Route path="/todos" element={<Todos />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/rates" element={<RateCalculator />} />
              <Route path="/automation" element={<Automation />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Page><Empty>This page isn't here. Pick another one from the menu.</Empty></Page>} />
            </Routes>
          </motion.div>
        </main>
        <BottomBar onMore={() => setMenuOpen(true)} waiting={waiting} />
      </div>
      <Ask />
    </div>
  );
}
