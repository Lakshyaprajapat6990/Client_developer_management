import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../api/client';
import { useAuth } from './AuthContext';
const Ctx = createContext(null);
const POLLING = import.meta.env.VITE_REALTIME === 'polling';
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
    if (!user) return undefined;
    refreshUnread();
    const emit = (e) => listeners.current.forEach((fn) => fn(e));
    const onNotification = (n) => { toast({ title: n.title, message: n.message, link: n.link }); emit({ type: 'notification', n }); };
    if (POLLING) {
      // Serverless hosting (Vercel) has no websockets: check for news every 30 seconds instead.
      let newest = null;
      const tick = async () => {
        if (document.hidden) return;
        try {
          const r = await api.get('/notifications?limit=10');
          setUnread(r.data.unread);
          const items = r.data.items;
          if (newest) items.filter((n) => new Date(n.createdAt) > newest && !n.read).reverse().forEach(onNotification);
          if (items[0]) newest = new Date(items[0].createdAt); else newest = newest || new Date(0);
          emit({ type: 'poll' });
        } catch { /* offline or logged out */ }
      };
      tick();
      const id = setInterval(tick, 30000);
      const onVisible = () => { if (!document.hidden) tick(); };
      document.addEventListener('visibilitychange', onVisible);
      return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
    }
    const s = io({ auth: { token: localStorage.getItem('wh-token') } });
    s.on('notification', (n) => { setUnread((u) => u + 1); onNotification(n); });
    s.on('ticket:updated', (p) => emit({ type: 'ticket', id: p.id }));
    return () => s.disconnect();
  }, [user, refreshUnread, toast]);
  const subscribe = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn); }, []);
  return <Ctx.Provider value={{ unread, setUnread, refreshUnread, subscribe, toast, toasts, setToasts }}>{children}</Ctx.Provider>;
}
export const useRealtime = () => useContext(Ctx);
// Re-run `fn` whenever anything relevant changes in real time.
export function useLiveRefresh(fn, ticketId) {
  const { subscribe } = useRealtime();
  useEffect(() => subscribe((e) => { if (!ticketId || e.type !== 'ticket' || e.id === ticketId) fn(); }), [subscribe, fn, ticketId]);
}
