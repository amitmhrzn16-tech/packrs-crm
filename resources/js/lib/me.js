import { useQuery } from '@tanstack/react-query';
import { authApi } from './api';

/** Who is signed in, and what they may do. An admin may do everything. */
export function useMe() {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const admin = Boolean(me && (me.is_admin || me.role === 'admin'));
  return { me, admin, may: (perm) => admin || (me?.permissions ?? []).includes(perm) };
}
