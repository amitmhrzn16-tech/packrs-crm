import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, Ticket, BarChart3, Users, Settings, Package, Building2, LogOut, ListTodo, MessageSquare, Calculator,
} from 'lucide-react';
import { authApi } from '../lib/api';
import NotificationBell from './NotificationBell';

const NAV = [
  { to: '/',             label: 'Dashboard',   icon: LayoutDashboard,   perm: 'dashboard.view' },
  { to: '/tickets',      label: 'Tickets',     icon: Ticket,            perm: 'tickets.view' },
  { to: '/vendors',      label: 'Clients & Vendors', icon: Building2,   perm: 'vendors.view' },
  { to: '/analytics',    label: 'Analytics',   icon: BarChart3,         perm: 'analytics.view' },
  { to: '/team',         label: 'Team',        icon: Users,             perm: 'team.view' },
  { to: '/chat',         label: 'Team chat',   icon: MessageSquare,     perm: 'dashboard.view' },
  { to: '/todos',        label: 'To-dos',      icon: ListTodo,          perm: 'dashboard.view' },
  { to: '/rates',        label: 'Rate calculator', icon: Calculator,    perm: 'rates.view' },
  { to: '/settings',     label: 'Settings',    icon: Settings,          perm: 'settings.view' },
];

export default function Sidebar() {
  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });

  const logout = async () => {
    await authApi.logout();
    localStorage.removeItem('packrs_token');
    location.reload();
  };

  return (
    <aside className="w-64 shrink-0 h-screen sticky top-0 bg-slate-900 text-slate-100 flex flex-col border-r border-slate-800">
      <div className="px-6 py-6 flex items-center gap-3 border-b border-slate-800">
        <div className="h-9 w-9 rounded-xl bg-emerald-500 grid place-items-center shadow-lg shadow-emerald-500/20">
          <Package size={18} />
        </div>
        <div>
          <div className="font-semibold tracking-tight">Packrs CRM</div>
          <div className="text-xs text-slate-400">Courier Operations</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV.filter(({ perm }) => {
          if (!perm) return true;
          if (!me.data) return true; // show everything until /me responds
          if (me.data.is_admin || me.data.role === 'admin') return true;
          return (me.data.permissions ?? []).includes(perm);
        }).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                isActive
                  ? 'bg-emerald-500/10 text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-emerald-400"
                  />
                )}
                <Icon size={18} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 grid place-items-center text-xs font-semibold">
            {me.data?.name?.split(' ').map((n) => n[0]).slice(0, 2).join('') ?? '··'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{me.data?.name ?? '—'}</div>
            <div className="text-xs text-slate-400 truncate">{me.data?.email ?? ''}</div>
          </div>
          <NotificationBell />
          <button
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
