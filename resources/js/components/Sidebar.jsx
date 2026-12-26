import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { authApi } from '../lib/api';
import { useMe } from '../lib/me';
import { menuFor, placeOf } from '../lib/menu';
import { spring } from '../lib/motion';
import logo from '../assets/packrs-logo.png';
import Icon from './Icon';

const FOLDED = 'support.menu.folded';
const readFolded = () => { try { return JSON.parse(localStorage.getItem(FOLDED)) ?? []; } catch { return []; } };

const Count = ({ n, className = 'ml-auto' }) => (
  <b className={`${className} rounded-full bg-sun px-2 text-xs font-semibold leading-5 text-ink`}>
    {n}<span className="sr-only"> wait for a ticket</span>
  </b>
);

/** Brings the page somebody is on into view in a list that scrolls. */
function useInView(on) {
  const el = useRef(null);
  useEffect(() => { if (on) el.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [on]);
  return el;
}

function Item({ to, label, icon, on, waiting }) {
  const el = useInView(on);
  return (
    <Link ref={el} to={to} aria-current={on ? 'page' : undefined}
      className={`relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15.5px] font-medium lg:min-h-[38px] ${on ? 'text-ink' : 'text-[#c6cedd] hover:bg-white/10 hover:text-white'}`}>
      {on && <motion.span layoutId="here" transition={spring} className="absolute inset-0 rounded-xl bg-sun" />}
      {icon ? <span className="relative"><Icon name={icon} /></span> : <span className="w-[19px] shrink-0" />}
      <span className="relative min-w-0 truncate">{label}</span>
      {waiting > 0 && <Count n={waiting} className={`relative ml-auto ${on ? '!bg-ink !text-sun' : ''}`} />}
    </Link>
  );
}

/** Every page, in groups that fold. The side menu on a computer, and the same list as a drawer on a phone. */
export default function Sidebar({ open = false, onClose = () => {}, waiting = 0 }) {
  const { me, may } = useMe();
  const { pathname } = useLocation();
  const [folded, setFolded] = useState(readFolded);
  const menu = menuFor(may);
  const here = placeOf(menu, pathname)?.tab;

  function fold(key) {
    const next = folded.includes(key) ? folded.filter((k) => k !== key) : [...folded, key];
    setFolded(next);
    try { localStorage.setItem(FOLDED, JSON.stringify(next)); } catch { /* the choice lasts until the page closes */ }
  }
  async function signOut() {
    await authApi.logout();
    localStorage.removeItem('packrs_token');
    location.reload();
  }

  return (
    <>
      <div onClick={onClose} aria-hidden="true" className={`fixed inset-0 z-40 bg-ink/60 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      <aside className={`on-ink fixed inset-y-0 left-0 z-50 flex w-72 max-w-[84vw] shrink-0 flex-col bg-ink pt-[max(1rem,env(safe-area-inset-top))] text-white transition-[transform,visibility] duration-200 dark:border-r dark:border-slate-200 lg:visible lg:static lg:z-auto lg:w-60 lg:max-w-none lg:translate-x-0 ${open ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="mb-3 flex items-center gap-3 px-6">
          <img src={logo} alt="Packrs Courier" width="84" height="41" />
          <span className="border-l border-white/25 pl-3 text-[15px] text-[#c6cedd]">Support</span>
          <button type="button" onClick={onClose} aria-label="Close menu" className="-mr-3 ml-auto grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 lg:hidden"><Icon name="close" /></button>
        </div>
        <motion.nav layoutScroll aria-label="Main" className="menu-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {menu.map((group) => {
            const count = group.key === 'today' ? waiting : 0;
            if (group.tabs.length === 1) return <Item key={group.key} to={group.to} label={group.tabs[0].label} icon={group.icon} on={group.tabs[0] === here} waiting={count} />;
            const shut = folded.includes(group.key);
            return (
              <section key={group.key} aria-label={group.label} className="mt-1">
                <button type="button" onClick={() => fold(group.key)} aria-expanded={!shut} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15.5px] font-semibold hover:bg-white/10 lg:min-h-[38px]">
                  <Icon name={group.icon} />{group.label}
                  <span className={`ml-auto text-[#8fa0bd] transition-transform ${shut ? '' : 'rotate-180'}`}><Icon name="fold" size={16} /></span>
                </button>
                {group.tabs.filter((t) => !shut || t === here).map((t) => <Item key={t.to} to={t.to} label={t.label} on={t === here} />)}
              </section>
            );
          })}
        </motion.nav>
        <div className="flex items-center gap-2 border-t border-white/15 px-6 py-3 text-sm">
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{me?.name}</div>
            <div className="truncate text-[#a9b5ca]">{me?.email}</div>
          </div>
          <button type="button" onClick={signOut} className="-mr-3 min-h-[44px] shrink-0 rounded-xl px-3 font-medium hover:bg-white/10">Sign out</button>
        </div>
      </aside>
    </>
  );
}

/** On a phone: the four a person needs most, always in reach of a thumb. */
export function BottomBar({ onMore, waiting = 0 }) {
  const { may } = useMe();
  const { pathname } = useLocation();
  const menu = menuFor(may);
  const here = placeOf(menu, pathname)?.group.key;
  const four = menu.slice(0, 4);
  const cls = 'relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ';
  const lit = (on) => (on ? 'text-sun' : 'text-[#c6cedd]');

  return (
    <nav aria-label="Main, short" className="on-ink flex shrink-0 bg-ink px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {four.map((x) => (
        <Link key={x.key} to={x.to} aria-current={x.key === here ? 'page' : undefined} className={cls + lit(x.key === here)}>
          {x.key === here && <motion.span layoutId="here-short" transition={spring} className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-sun" />}
          <Icon name={x.icon} />{x.label}
          {x.key === 'today' && waiting > 0 && <Count n={waiting} className="absolute left-[calc(50%+6px)] top-1" />}
        </Link>
      ))}
      <button type="button" onClick={onMore} className={cls + lit(!four.some((x) => x.key === here))}><Icon name="more" />All pages</button>
    </nav>
  );
}

/** On a phone and a tablet, where the side menu is away: the pages of this group. */
export function Tabs() {
  const { may } = useMe();
  const { pathname } = useLocation();
  const place = placeOf(menuFor(may), pathname);
  const el = useInView(place?.tab.to);
  if (!place || place.group.tabs.length < 2) return null;

  return (
    <nav aria-label={place.group.label} className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-surface px-2 sm:px-6 lg:hidden">
      {place.group.tabs.map((t) => (
        <Link key={t.to} ref={t === place.tab ? el : null} to={t.to} aria-current={t === place.tab ? 'page' : undefined}
          className={`relative flex min-h-[46px] shrink-0 items-center px-2.5 text-[15.5px] font-medium ${t === place.tab ? '' : 'soft'}`}>
          {t.label}
          {t === place.tab && <motion.span layoutId="tab" transition={spring} className="absolute inset-x-2.5 bottom-0 h-1 rounded-t bg-sun-deep dark:bg-sun" />}
        </Link>
      ))}
    </nav>
  );
}
