import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMe } from '../lib/me';
import { menuFor, placeOf } from '../lib/menu';
import { arrive } from '../lib/motion';
import Icon from './Icon';
import NewTicketWatcher from './NewTicketWatcher';
import NotificationBell from './NotificationBell';
import { topButton } from './ui';

/** Each group of the menu has its own colour, as in the marketing system. */
const SKIES = { today: '#d4ebfb', tickets: '#ffd9e3', vendors: '#e0d6ff', team: '#bfe9e3', reports: '#ffe26b', setup: '#d3e2ff', lost: '#d6e6fa' };

export function ThemeToggle({ className = '' }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  function flip() {
    document.documentElement.classList.toggle('dark', !dark);
    try { localStorage.setItem('support.theme', dark ? 'light' : 'dark'); } catch { /* until the page closes */ }
    setDark(!dark);
  }
  return <button type="button" onClick={flip} aria-label={dark ? 'Light colours' : 'Dark colours'} title={dark ? 'Light colours' : 'Dark colours'} className={`${topButton} ${className}`}><Icon name={dark ? 'light' : 'dark'} /></button>;
}

/** The top of every page: its name, in the colour of its group. */
export default function Band() {
  const { me, may } = useMe();
  const { pathname } = useLocation();
  const place = placeOf(menuFor(may), pathname);
  const today = pathname === '/';
  const title = today ? `Hello, ${me?.name?.split(' ')[0] ?? ''}` : place?.tab.label ?? 'Not found';

  return (
    <header key={title} className="band shrink-0" style={{ '--sky': SKIES[place?.group.key ?? 'lost'] }}>
      <motion.div {...arrive} className="min-w-0">
        <h1 className="display truncate">{title}</h1>
        {today && <p className="mt-1 text-[15px] sm:text-[17px]">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
      </motion.div>
      <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex items-center gap-1.5 sm:right-5">
        <NewTicketWatcher />
        <NotificationBell />
        <ThemeToggle />
      </div>
    </header>
  );
}
