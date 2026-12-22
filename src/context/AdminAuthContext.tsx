import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AdminUser } from '../../shared/types';
import { createAdminApi } from '../lib/api';

interface AdminAuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  api: ReturnType<typeof createAdminApi>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const csrfRef = useRef('');

  const api = useMemo(() => createAdminApi(() => csrfRef.current), []);

  useEffect(() => {
    let mounted = true;
    api
      .me()
      .then((res) => {
        if (!mounted) return;
        csrfRef.current = res.csrfToken;
        setUser(res.user);
      })
      .catch(() => {
        if (!mounted) return;
        csrfRef.current = '';
        setUser(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [api]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    csrfRef.current = res.csrfToken;
    setUser(res.user);
  };

  const logout = async () => {
    await api.logout().catch(() => {});
    csrfRef.current = '';
    setUser(null);
  };

  return (
    <AdminAuthContext.Provider value={{ user, loading, api, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
