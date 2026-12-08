import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FolderKanban, Ticket, PlusCircle, Bell, User, Settings, LogOut, Menu, X, Sun, Moon, Circle, PlayCircle, PauseCircle, CheckCircle2, Users, History, CalendarCheck, Search, Zap, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useRealtime } from '../context/RealtimeContext';
import api from '../api/client';
import { ago } from '../utils/format';
import QuickUpdate from './QuickUpdate';

const CLIENT_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/tickets', label: 'My Tickets', icon: Ticket, end: true },
  { to: '/tickets/new', label: 'Create New Ticket', icon: PlusCircle },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];
const DEV_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tickets', label: 'All Tickets', icon: Ticket, end: true, exactSearch: '' },
  { to: '/tickets?status=not_started', label: 'Not Started', icon: Circle, color: 'text-st-red', exactSearch: '?status=not_started' },
  { to: '/tickets?status=in_progress', label: 'In Progress', icon: PlayCircle, color: 'text-st-yellow', exactSearch: '?status=in_progress' },
  { to: '/tickets?status=on_hold', label: 'On Hold', icon: PauseCircle, color: 'text-st-blue', exactSearch: '?status=on_hold' },
  { to: '/tickets?status=completed', label: 'Completed', icon: CheckCircle2, color: 'text-st-green', exactSearch: '?status=completed' },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/activity', label: 'Activity History', icon: History },
  { to: '/summary', label: 'Daily Summary', icon: CalendarCheck },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function NavItems({ items, onNavigate }) {
  const { unread } = useRealtime();
  const loc = useLocation();
  return items.map((n) => {
    const manualActive = n.exactSearch !== undefined ? loc.pathname === '/tickets' && loc.search === n.exactSearch : undefined;
    return (
      <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}
        className={({ isActive }) => {
          const active = manualActive !== undefined ? manualActive : isActive;
          return `flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-[15px] font-medium transition ${active ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`;
        }}>
        <n.icon size={20} className={n.color} />
        <span className="flex-1">{n.label}</span>
        {n.badge && unread > 0 && <span className="rounded-full bg-red-600 text-white text-xs font-bold px-2 py-0.5">{unread > 99 ? '99+' : unread}</span>}
      </NavLink>
    );
  });
}
function Bellmenu() {
  const { unread, setUnread, subscribe } = useRealtime();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef();
  const nav = useNavigate();
  const load = () => api.get('/notifications?limit=8').then((r) => { setItems(r.data.items); setUnread(r.data.unread); });
  useEffect(() => { if (open) load(); }, [open]); // eslint-disable-line
  useEffect(() => subscribe((e) => { if (open && e.type === 'notification') load(); }), [open, subscribe]); // eslint-disable-line
  useEffect(() => { const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false); document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const go = async (n) => { if (!n.read) await api.post(`/notifications/${n._id}/read`); setOpen(false); setUnread((u) => Math.max(0, u - (n.read ? 0 : 1))); if (n.link) nav(n.link); };
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost !px-2.5 relative" onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${unread} unread`}>
        <Bell size={22} />
        {unread > 0 && <span className="absolute top-1 right-1 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold grid place-items-center">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[min(92vw,400px)] card shadow-xl z-40 fade-in overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <p className="font-bold">Notifications</p>
            <button className="link text-sm inline-flex items-center gap-1" onClick={async () => { await api.post('/notifications/read-all'); setUnread(0); load(); }}><CheckCheck size={16} /> Mark all as read</button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && <p className="p-6 text-center muted">You're all caught up.</p>}
            {items.map((n) => (
              <button key={n._id} onClick={() => go(n)} className={`w-full text-left px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex gap-3 ${n.read ? '' : 'bg-brand-50/60 dark:bg-brand-500/5'}`}>
                <span className={`mt-2 h-2.5 w-2.5 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-brand-600'}`} />
                <span className="min-w-0"><span className="block font-semibold text-[15px]">{n.title}</span>{n.message && <span className="block muted text-sm truncate">{n.message}</span>}<span className="block text-xs muted mt-0.5">{ago(n.createdAt)}</span></span>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block text-center py-3 link text-sm">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
function Toasts() {
  const { toasts, setToasts } = useRealtime();
  const nav = useNavigate();
  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[60] space-y-2 sm:w-96" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="card shadow-xl px-4 py-3 fade-in flex gap-3 items-start">
          <Bell size={18} className="text-brand-600 mt-0.5 shrink-0" />
          <button className="text-left flex-1 min-w-0" onClick={() => { if (t.link) nav(t.link); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>
            <p className="font-semibold text-[15px]">{t.title}</p>{t.message && <p className="muted text-sm line-clamp-2">{t.message}</p>}
          </button>
          <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="muted"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
function GlobalSearch() {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  return (
    <form className="relative hidden md:block flex-1 max-w-md" onSubmit={(e) => { e.preventDefault(); nav(`/tickets?q=${encodeURIComponent(q.trim())}`); }}>
      <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className="input !pl-10 !min-h-[42px] !bg-slate-100 dark:!bg-slate-800 !border-transparent" placeholder="Search tickets by ID, title, project…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tickets" />
    </form>
  );
}
export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const [mobile, setMobile] = useState(false);
  const [quick, setQuick] = useState(false);
  const nav = useNavigate();
  const isDev = user.role === 'developer';
  const items = isDev ? DEV_NAV : CLIENT_NAV;
  const doLogout = () => { logout(); nav('/login'); };
  const sidebar = (onNavigate) => (
    <div className="flex flex-col h-full">
      <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 px-3 py-4 mb-2">
        <span className="h-9 w-9 rounded-xl bg-brand-600 grid place-items-center text-white font-black">W</span>
        <span><span className="block font-extrabold text-lg leading-tight">Workflow Hub</span><span className="block text-xs muted">{isDev ? 'Developer workspace' : 'Client portal'}</span></span>
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-y-auto"><NavItems items={items} onNavigate={onNavigate} /></nav>
      <div className="border-t border-slate-200 dark:border-slate-800 pt-3 mt-3 space-y-0.5">
        <div className="px-3 py-2"><p className="font-semibold truncate">{user.name}</p><p className="text-sm muted truncate">{user.email}</p></div>
        <button onClick={doLogout} className="w-full flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-[15px] font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10"><LogOut size={20} /> Logout</button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="no-print hidden lg:block fixed inset-y-0 left-0 w-72 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pb-4">{sidebar()}</aside>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setMobile(false)} />
          <aside className="absolute inset-y-0 left-0 w-[85vw] max-w-xs bg-white dark:bg-slate-900 px-4 pb-4 fade-in">
            <button className="absolute right-3 top-4 btn-ghost !px-2" onClick={() => setMobile(false)} aria-label="Close menu"><X size={22} /></button>
            {sidebar(() => setMobile(false))}
          </aside>
        </div>
      )}
      <header className="no-print sticky top-0 z-30 flex items-center gap-3 px-4 sm:px-6 h-16 bg-white/85 dark:bg-slate-950/85 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <button className="lg:hidden btn-ghost !px-2" onClick={() => setMobile(true)} aria-label="Open menu"><Menu size={24} /></button>
        <GlobalSearch />
        <div className="flex-1 md:hidden" />
        <div className="flex items-center gap-1 ml-auto">
          {isDev ? (
            <button className="btn-primary" onClick={() => setQuick(true)}><Zap size={18} /><span className="hidden sm:inline">Quick Update</span></button>
          ) : (
            <Link to="/tickets/new" className="btn-primary"><PlusCircle size={18} /><span className="hidden sm:inline">New Task</span></Link>
          )}
          <button className="btn-ghost !px-2.5" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>{dark ? <Sun size={21} /> : <Moon size={21} />}</button>
          <Bellmenu />
        </div>
      </header>
      <main className="px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] mx-auto"><Outlet context={{ openQuick: () => setQuick(true) }} /></main>
      {isDev && <QuickUpdate open={quick} onClose={() => setQuick(false)} />}
      <Toasts />
    </div>
  );
}
