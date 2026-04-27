import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LogIn, Mail, Lock, ShieldCheck, Package } from 'lucide-react';
import { authApi } from '../lib/api';

export default function AuthGate({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('packrs_token') ?? '');

  const me = useQuery({
    queryKey: ['me', token],
    queryFn:  () => authApi.me(),
    enabled:  Boolean(token),
    retry:    false,
  });

  useEffect(() => {
    if (me.isError) {
      localStorage.removeItem('packrs_token');
      setToken('');
    }
  }, [me.isError]);

  if (token && me.isSuccess) return children;

  return <LoginCard onAuthed={(t) => { localStorage.setItem('packrs_token', t); setToken(t); }} />;
}

function LoginCard({ onAuthed }) {
  const [email, setEmail]       = useState('admin@packrs.co');
  const [password, setPassword] = useState('password');

  const login = useMutation({
    mutationFn: () => authApi.login(email, password),
    onSuccess: (res) => onAuthed(res.token),
  });

  const submit = (e) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50 p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-2xl bg-indigo-600 text-white grid place-items-center shadow-lg shadow-indigo-500/30">
            <Package size={20} />
          </div>
          <div>
            <div className="font-semibold text-slate-900">Packrs CRM</div>
            <div className="text-xs text-slate-500">Courier Operations</div>
          </div>
        </div>

        <form onSubmit={submit} className="glass rounded-2xl p-6">
          <h1 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck size={18} className="text-indigo-500" /> Sign in
          </h1>
          <p className="text-sm text-slate-500 mt-1">Use your Packrs CRM credentials.</p>

          <label className="mt-5 block">
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">Email</span>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white/80 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="you@packrs.co"
              />
            </div>
          </label>

          <label className="mt-3 block">
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">Password</span>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white/80 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="••••••••"
              />
            </div>
          </label>

          {login.isError && (
            <p className="mt-3 text-xs text-red-600">
              {login.error?.response?.data?.message
                ?? login.error?.response?.data?.errors?.email?.[0]
                ?? 'Sign-in failed. Check your credentials.'}
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="btn-primary w-full justify-center mt-5 disabled:opacity-50"
          >
            <LogIn size={14} />
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="mt-4 text-[11px] text-slate-500 text-center">
            Demo: <code className="text-slate-700">admin@packrs.co</code> / <code className="text-slate-700">password</code>
          </p>
        </form>
      </div>
    </div>
  );
}
