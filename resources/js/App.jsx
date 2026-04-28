import { Routes, Route } from 'react-router-dom';
import AuthGate from './components/AuthGate';
import ChatWatcher from './components/ChatWatcher';
import NewTicketWatcher from './components/NewTicketWatcher';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Tickets from './pages/Tickets';
import Analytics from './pages/Analytics';
import Vendors from './pages/Vendors';
import Team from './pages/Team';
import Settings from './pages/Settings';
import Todos from './pages/Todos';
import Chat from './pages/Chat';
import RateCalculator from './pages/RateCalculator';
import TicketView from './pages/TicketView';

export default function App() {
  return (
    <AuthGate>
      <NewTicketWatcher />
      <ChatWatcher />
      <div className="min-h-screen flex bg-slate-50">
        <Sidebar />
        <main className="flex-1 min-w-0">
          <Routes>
            <Route path="/"          element={<Dashboard />} />
            <Route path="/tickets"        element={<Tickets />} />
            <Route path="/tickets/:id"    element={<TicketView />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/vendors"   element={<Vendors />} />
            <Route path="/team"      element={<Team />} />
            <Route path="/todos"     element={<Todos />} />
            <Route path="/chat"      element={<Chat />} />
            <Route path="/rates"     element={<RateCalculator />} />
            <Route path="/settings"  element={<Settings />} />
          </Routes>
        </main>
      </div>
    </AuthGate>
  );
}
