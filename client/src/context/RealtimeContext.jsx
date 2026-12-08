import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../api/client';
import { useAuth } from './AuthContext';
const Ctx = createContext(null);
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState([]);
  const listeners = useRef(new Set());
  const refreshUnread = useCallback(() => api.get('/notifications?limit=1').then((r) => setUnread(r.data.unread)).catch(() => {}), []);
  const toast = useCallback((t) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((x) => [...x, { id, ...t }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.duration || 5000);
  }, []);
  useEffect(() => {
    if (!user) return;
    refreshUnread();
    const s = io({ auth: { token: localStorage.getItem('wh-token') } });
    s.on('notification', (n) => { setUnread((u) => u + 1); toast({ title: n.title, message: n.message, link: n.link }); listeners.current.forEach((fn) => fn({ type: 'notification', n })); });
    s.on('ticket:updated', (p) => listeners.current.forEach((fn) => fn({ type: 'ticket', id: p.id })));
    return () => s.disconnect();
  }, [user, refreshUnread, toast]);
  const subscribe = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn); }, []);
  return <Ctx.Provider value={{ unread, setUnread, refreshUnread, subscribe, toast, toasts, setToasts }}>{children}</Ctx.Provider>;
}
export const useRealtime = () => useContext(Ctx);
// Re-run `fn` whenever anything relevant changes in real time.
export function useLiveRefresh(fn, ticketId) {
  const { subscribe } = useRealtime();
  useEffect(() => subscribe((e) => { if (!ticketId || e.type === 'notification' || e.id === ticketId) fn(); }), [subscribe, fn, ticketId]);
}
