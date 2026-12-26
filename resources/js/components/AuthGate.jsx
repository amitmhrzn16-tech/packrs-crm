import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import logo from '../assets/packrs-logo.png';
import { authApi } from '../lib/api';
import { wordsOf } from '../lib/care';
import { arrive } from '../lib/motion';
import { SIGN_IN } from '../lib/scenes';
import { ThemeToggle } from './Band';
import Scene from './Scene';
import { Trouble } from './ui';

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
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');

  const login = useMutation({
    mutationFn: () => authApi.login(email, password),
    onSuccess: (res) => onAuthed(res.token),
  });

  const submit = (e) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <div className="grid min-h-full bg-surface dark:bg-ink lg:grid-cols-[minmax(0,1.35fr)_minmax(400px,1fr)]">
      <header className="band band-door" style={{ '--sky': SIGN_IN.sky }}>
        <Scene scene={SIGN_IN} plays />
        <motion.div {...arrive} className="relative z-[2]">
          <img src={logo} alt="Packrs Courier" width="116" height="56" className="mb-5 rounded-xl bg-ink px-3 py-1.5" />
          <p className="display max-w-[21ch]">Every problem has a name on it.</p>
        </motion.div>
      </header>

      <main className="relative grid content-center px-6 py-10 sm:px-12">
        <ThemeToggle className="!absolute right-4 top-4" />
        <form onSubmit={submit} className="mx-auto grid w-full max-w-sm gap-5">
          <div>
            <h1 className="display text-[2.1rem]">Sign in</h1>
            <p className="soft mt-1.5">Packrs support</p>
          </div>
          <label className="text-sm font-medium">Email
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1.5 text-base" />
          </label>
          <label className="text-sm font-medium">Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1.5 text-base" />
          </label>
          {login.isError && <Trouble>{wordsOf(login.error)}</Trouble>}
          <button type="submit" disabled={login.isPending} className="btn-main min-h-[50px] text-base">{login.isPending ? 'Signing in' : 'Sign in'}</button>
        </form>
      </main>
    </div>
  );
}
