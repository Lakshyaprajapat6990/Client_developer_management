import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/client';
const Ctx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!localStorage.getItem('wh-token')) { setLoading(false); return; }
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => localStorage.removeItem('wh-token')).finally(() => setLoading(false));
  }, []);
  const login = useCallback(async (email, password, portal) => {
    const r = await api.post('/auth/login', { email, password, portal });
    localStorage.setItem('wh-token', r.data.token);
    setUser(r.data.user);
    return r.data.user;
  }, []);
  const logout = useCallback(() => { localStorage.removeItem('wh-token'); setUser(null); }, []);
  return <Ctx.Provider value={{ user, setUser, loading, login, logout }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
