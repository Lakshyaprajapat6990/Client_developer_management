import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { History, Lock, RotateCcw } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useLiveRefresh } from '../../context/RealtimeContext';
import { Empty, PageLoader, ErrorBox, Pagination } from '../../components/ui';
import { fmtDateTime } from '../../utils/format';
import { ACT_LABEL } from '../shared/ticket/Panels';

export default function Activity() {
  const [sp, setSp] = useSearchParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const key = sp.toString();
  const load = useCallback(() => api.get(`/activity?${key}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e))), [key]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);
  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };
  return (
    <div className="space-y-5 fade-in">
      <h1 className="h1">Activity history</h1>
      <div className="card p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label><span className="label">Who</span><select className="input" value={sp.get('actorRole') || ''} onChange={(e) => set('actorRole', e.target.value)}><option value="">Everyone</option><option value="client">Client</option><option value="developer">Developer</option><option value="system">System</option></select></label>
        <label><span className="label">Event</span><select className="input" value={sp.get('action') || ''} onChange={(e) => set('action', e.target.value)}><option value="">All events</option>{Object.entries(ACT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label><span className="label">From</span><input type="date" className="input" value={sp.get('from') || ''} onChange={(e) => set('from', e.target.value)} /></label>
        <label><span className="label">To</span><input type="date" className="input" value={sp.get('to') || ''} onChange={(e) => set('to', e.target.value)} /></label>
        <button className="btn-ghost" onClick={() => setSp(new URLSearchParams())}><RotateCcw size={18} /> Reset</button>
      </div>
      <ErrorBox error={error} />
      {!d ? <PageLoader /> : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {d.items.length === 0 && <Empty icon={History} title="No activity found" />}
          {d.items.map((a) => (
            <div key={a._id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
              <p className="text-sm muted sm:w-40 shrink-0">{fmtDateTime(a.createdAt)}</p>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">
                  {ACT_LABEL[a.action] || a.action.replace(/_/g, ' ')}
                  {a.ticket && <> · <Link to={`/tickets/${a.ticket._id}`} className="link">{a.ticket.ticketId}</Link> <span className="muted font-normal">{a.ticket.title}</span></>}
                  {!a.ticket && a.project && <span className="muted font-normal"> · {a.project.name}</span>}
                  {a.internal && <Lock size={13} className="inline ml-1.5 text-slate-500" aria-label="Private" />}
                </p>
                {a.description && <p className="muted text-[15px] line-clamp-2">{a.description}</p>}
              </div>
              <p className="text-sm sm:w-40 shrink-0 sm:text-right"><span className="font-medium">{a.actorName}</span> <span className="muted capitalize">({a.actorRole})</span></p>
            </div>
          ))}
        </div>
      )}
      {d && <Pagination page={d.page} pages={d.pages} onPage={(p) => set('page', String(p))} />}
    </div>
  );
}
