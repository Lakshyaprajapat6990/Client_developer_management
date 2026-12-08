import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, PlusCircle, Ticket as TicketIcon } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLiveRefresh } from '../../context/RealtimeContext';
import { StatusBadge, PriorityBadge, DeadlineText, Pagination, Empty, PageLoader, ErrorBox } from '../../components/ui';
import { STATUS, PRIORITY, fmtDate, ago } from '../../utils/format';

const SORTS = { newest: 'Newest first', oldest: 'Oldest first', priority: 'Highest priority', deadline: 'Nearest deadline', updated: 'Recently updated' };
const FILTER_KEYS = ['q', 'status', 'priority', 'project', 'client', 'createdFrom', 'createdTo', 'deadlineFrom', 'deadlineTo', 'updatedFrom', 'updatedTo', 'overdue', 'sort', 'page', 'archived', 'deleted'];
export default function Tickets() {
  const { user } = useAuth();
  const isDev = user.role === 'developer';
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [showMore, setShowMore] = useState(false);
  const [q, setQ] = useState(sp.get('q') || '');
  const params = Object.fromEntries(FILTER_KEYS.filter((k) => sp.get(k)).map((k) => [k, sp.get(k)]));
  const key = sp.toString();
  const load = useCallback(() => { api.get(`/tickets?${key}`).then((r) => setData(r.data)).catch((e) => setError(errMsg(e))); }, [key]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setQ(sp.get('q') || ''); }, [sp]);
  useLiveRefresh(load);
  useEffect(() => {
    api.get('/projects').then((r) => setProjects(r.data.projects));
    if (isDev) api.get('/users/clients').then((r) => setClients(r.data.clients));
  }, [isDev]);
  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };
  const statuses = (params.status || '').split(',').filter(Boolean);
  const toggleStatus = (s) => set('status', (statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s]).join(','));
  const activeCount = Object.keys(params).filter((k) => !['sort', 'page'].includes(k)).length;
  const title = params.deleted === 'true' ? 'Deleted tickets' : statuses.length === 1 ? `${STATUS[statuses[0]].label} tickets` : isDev ? 'All tickets' : 'My tickets';
  return (
    <div className="space-y-5 fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h1">{title}</h1>{data && <p className="muted mt-1">{data.total} ticket{data.total === 1 ? '' : 's'}</p>}</div>
        <Link to="/tickets/new" className="btn-primary"><PlusCircle size={18} /> New ticket</Link>
      </div>
      <div className="card p-4 space-y-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); set('q', q.trim()); }}>
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input !pl-10" placeholder="Search by ticket ID, title, project or description" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          </div>
          <button className="btn-primary">Search</button>
        </form>
        <div className="flex flex-wrap gap-2 items-center">
          {Object.entries(STATUS).map(([k, s]) => (
            <button key={k} onClick={() => toggleStatus(k)} aria-pressed={statuses.includes(k)} className={`inline-flex items-center gap-2 rounded-full px-3.5 min-h-[40px] text-sm font-semibold ring-1 ring-inset transition ${statuses.includes(k) ? s.badge + ' ring-2' : 'ring-slate-200 dark:ring-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              <span className={`h-3 w-3 rounded-full ${s.dot}`} />{s.color} · {s.label}
            </button>
          ))}
          <select className="input !w-auto !min-h-[40px]" value={params.sort || 'newest'} onChange={(e) => set('sort', e.target.value)} aria-label="Sort">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn-ghost !min-h-[40px]" onClick={() => setShowMore((s) => !s)}><SlidersHorizontal size={18} /> More filters</button>
          {activeCount > 0 && <button className="btn-ghost !min-h-[40px] text-red-600" onClick={() => { setSp(new URLSearchParams()); setQ(''); }}><RotateCcw size={18} /> Reset filters ({activeCount})</button>}
        </div>
        {showMore && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label><span className="label">Priority</span><select className="input" value={params.priority || ''} onChange={(e) => set('priority', e.target.value)}><option value="">Any</option>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}<option value="urgent,high">Urgent + High</option></select></label>
            <label><span className="label">Project</span><select className="input" value={params.project || ''} onChange={(e) => set('project', e.target.value)}><option value="">Any</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.name}{isDev && p.client ? ` (${p.client.name})` : ''}</option>)}</select></label>
            {isDev && <label><span className="label">Client</span><select className="input" value={params.client || ''} onChange={(e) => set('client', e.target.value)}><option value="">Any</option>{clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>}
            <label className="flex items-end gap-2 pb-3"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={params.overdue === 'true'} onChange={(e) => set('overdue', e.target.checked ? 'true' : '')} /> Overdue only</label>
            {[['created', 'Created'], ['deadline', 'Deadline'], ['updated', 'Last updated']].map(([k, l]) => (
              <div key={k} className="sm:col-span-2 lg:col-span-2 grid grid-cols-2 gap-2">
                <label><span className="label">{l} from</span><input type="date" className="input" value={params[`${k}From`] || ''} onChange={(e) => set(`${k}From`, e.target.value)} /></label>
                <label><span className="label">{l} to</span><input type="date" className="input" value={params[`${k}To`] || ''} onChange={(e) => set(`${k}To`, e.target.value)} /></label>
              </div>
            ))}
            {isDev && <label className="flex items-end gap-2 pb-3"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={params.archived === 'true'} onChange={(e) => set('archived', e.target.checked ? 'true' : '')} /> Include archived</label>}
            {isDev && <label className="flex items-end gap-2 pb-3"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={params.deleted === 'true'} onChange={(e) => set('deleted', e.target.checked ? 'true' : '')} /> Show deleted only</label>}
          </div>
        )}
      </div>
      <ErrorBox error={error} />
      {!data ? <PageLoader /> : data.items.length === 0 ? (
        <div className="card"><Empty icon={TicketIcon} title="No tickets match">{activeCount ? 'Try resetting the filters.' : 'Create a ticket to get started.'}</Empty></div>
      ) : (
        <>
          <div className="card overflow-hidden hidden md:block">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-[13px] uppercase tracking-wide muted">
                <tr><th className="px-4 py-3">Ticket</th><th className="px-4 py-3">Project</th>{isDev && <th className="px-4 py-3">Client</th>}<th className="px-4 py-3">Status</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Deadline</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.items.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="px-4 py-3.5 max-w-[340px]" style={{ boxShadow: `inset 4px 0 0 ${STATUS[t.status].hex}` }}>
                      <Link to={`/tickets/${t._id}`} className="block"><span className="text-[13px] font-mono muted">{t.ticketId}</span><span className="block font-semibold text-[16px] truncate hover:text-brand-600">{t.title}</span></Link>
                    </td>
                    <td className="px-4 py-3.5">{t.project?.name}</td>
                    {isDev && <td className="px-4 py-3.5">{t.client?.name}</td>}
                    <td className="px-4 py-3.5"><StatusBadge status={t.status} size="sm" /></td>
                    <td className="px-4 py-3.5"><PriorityBadge priority={t.priority} /></td>
                    <td className="px-4 py-3.5 whitespace-nowrap">{fmtDate(t.createdAt)}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">{ago(t.lastActivityAt)}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap"><DeadlineText t={t} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden space-y-3">
            {data.items.map((t) => (
              <Link key={t._id} to={`/tickets/${t._id}`} className="card block p-4" style={{ borderLeft: `5px solid ${STATUS[t.status].hex}` }}>
                <div className="flex justify-between gap-2"><span className="font-mono text-sm muted">{t.ticketId}</span><PriorityBadge priority={t.priority} /></div>
                <p className="font-bold text-lg mt-1">{t.title}</p>
                <p className="muted text-sm">{t.project?.name}{isDev ? ` · ${t.client?.name}` : ''}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><StatusBadge status={t.status} /><span className="text-sm"><DeadlineText t={t} /></span></div>
                <p className="text-xs muted mt-2">Created {fmtDate(t.createdAt)} · Updated {ago(t.lastActivityAt)}</p>
              </Link>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onPage={(p) => set('page', String(p))} />
        </>
      )}
    </div>
  );
}
