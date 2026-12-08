import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useRealtime, useLiveRefresh } from '../../context/RealtimeContext';
import { Empty, PageLoader, ErrorBox, Pagination } from '../../components/ui';
import { fmtDateTime, ago } from '../../utils/format';

export default function Notifications() {
  const { setUnread } = useRealtime();
  const nav = useNavigate();
  const [page, setPage] = useState(1);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get(`/notifications?page=${page}&limit=25${onlyUnread ? '&unread=true' : ''}`).then((r) => { setD(r.data); setUnread(r.data.unread); }).catch((e) => setError(errMsg(e))), [page, onlyUnread, setUnread]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);
  const open = async (n) => { if (!n.read) await api.post(`/notifications/${n._id}/read`); if (n.link) nav(n.link); else load(); };
  const readAll = async () => { await api.post('/notifications/read-all'); load(); };
  if (error) return <ErrorBox error={error} />;
  if (!d) return <PageLoader />;
  return (
    <div className="space-y-5 fade-in max-w-3xl">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div><h1 className="h1">Notifications</h1><p className="muted mt-1">{d.unread} unread</p></div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => { setOnlyUnread((x) => !x); setPage(1); }}>{onlyUnread ? 'Show all' : 'Unread only'}</button>
          <button className="btn-primary" onClick={readAll} disabled={!d.unread}><CheckCheck size={18} /> Mark all as read</button>
        </div>
      </div>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {d.items.length === 0 && <Empty icon={Bell} title="No notifications" />}
        {d.items.map((n) => (
          <div key={n._id} className={`flex gap-3 px-5 py-4 ${n.read ? '' : 'bg-brand-50/60 dark:bg-brand-500/5'}`}>
            <span className={`mt-2 h-3 w-3 rounded-full shrink-0 ${n.read ? 'bg-slate-200 dark:bg-slate-700' : 'bg-brand-600'}`} aria-label={n.read ? 'Read' : 'Unread'} />
            <button className="flex-1 text-left min-w-0" onClick={() => open(n)}>
              <p className={`text-[16px] ${n.read ? '' : 'font-bold'}`}>{n.title}</p>
              {n.message && <p className="muted line-clamp-2">{n.message}</p>}
              <p className="text-sm muted mt-0.5" title={fmtDateTime(n.createdAt)}>{ago(n.createdAt)}{n.link && <span className="link ml-2">Open ticket →</span>}</p>
            </button>
            {!n.read && <button className="btn-ghost !min-h-[38px] text-sm self-center" onClick={async () => { await api.post(`/notifications/${n._id}/read`); load(); }}>Mark read</button>}
          </div>
        ))}
      </div>
      <Pagination page={d.page} pages={d.pages} onPage={setPage} />
    </div>
  );
}
