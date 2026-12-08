import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Layers, Circle, PlayCircle, PauseCircle, CheckCircle2, MessageSquare, AlertCircle, FolderKanban } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLiveRefresh } from '../../context/RealtimeContext';
import { StatCard, Section, TicketRow, Empty, PageLoader, ErrorBox } from '../../components/ui';
import { ago, STATUS } from '../../utils/format';

export default function ClientDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/dashboard/client').then((r) => setD(r.data)).catch((e) => setError(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);
  if (error) return <ErrorBox error={error} />;
  if (!d) return <PageLoader />;
  const c = d.counts;
  const hour = new Date().getHours();
  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="h1">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]}</h1>
          <p className="muted text-lg mt-1">Here's where every one of your tasks stands.</p>
        </div>
        <Link to="/tickets/new" className="btn-primary !min-h-[56px] !px-6 text-lg !rounded-2xl"><PlusCircle size={22} /> Create New Task</Link>
      </div>
      {d.pending.length > 0 && (
        <div className="card p-5 border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10">
          <div className="flex items-center gap-2 font-bold text-sky-800 dark:text-sky-200 text-lg"><AlertCircle size={22} /> Your developer is waiting for your response</div>
          <ul className="mt-3 space-y-2">
            {d.pending.map((t) => (
              <li key={t._id}><Link to={`/tickets/${t._id}`} className="block rounded-xl bg-white dark:bg-slate-900 px-4 py-3 hover:shadow">
                <span className="font-semibold">{t.ticketId} · {t.title}</span>{t.holdReason && <span className="block muted text-[15px]">{t.holdReason}</span>}
              </Link></li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard label="Total tickets" value={c.total} icon={Layers} to="/tickets" accent="#6366f1" />
        <StatCard label="Not started" value={c.not_started} status="not_started" icon={Circle} to="/tickets?status=not_started" />
        <StatCard label="In progress" value={c.in_progress} status="in_progress" icon={PlayCircle} to="/tickets?status=in_progress" />
        <StatCard label="On hold" value={c.on_hold} status="on_hold" icon={PauseCircle} to="/tickets?status=on_hold" />
        <StatCard label="Completed" value={c.completed} status="completed" icon={CheckCircle2} to="/tickets?status=completed" />
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Section title="Recently updated" action={<Link to="/tickets?sort=updated" className="link text-sm">View all</Link>}>
          {d.recent.length ? d.recent.map((t) => <TicketRow key={t._id} t={t} extra={`updated ${ago(t.lastActivityAt)}`} />) : <Empty title="No tasks yet">Create your first task to get started.</Empty>}
        </Section>
        <Section title="Latest developer messages">
          {d.messages.length ? d.messages.map((m) => (
            <Link key={m._id} to={`/tickets/${m.ticket?._id}`} className="flex gap-3 rounded-xl px-3 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <MessageSquare size={20} className="text-brand-600 mt-1 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] muted">{m.sender?.name} · {m.ticket?.ticketId} · {ago(m.createdAt)}</p>
                <p className={`line-clamp-2 ${m.unread ? 'font-semibold' : ''}`}>{m.message}</p>
              </div>
              {m.unread && <span className="mt-2 h-2.5 w-2.5 rounded-full bg-brand-600 shrink-0" title="Unread" />}
            </Link>
          )) : <Empty icon={MessageSquare} title="No messages yet" />}
        </Section>
      </div>
      <Section title="Project overview" action={<Link to="/projects" className="link text-sm">All projects</Link>}>
        {d.projects.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3">
            {d.projects.map((p) => {
              const total = Object.values(p.stats).reduce((a, b) => a + b, 0);
              return (
                <Link key={p._id} to={`/projects/${p._id}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-brand-400 transition">
                  <p className="font-bold text-lg flex items-center gap-2"><FolderKanban size={18} className="text-brand-600" />{p.name}</p>
                  <p className="muted text-sm">{total} ticket{total === 1 ? '' : 's'}</p>
                  <div className="mt-3 flex h-2.5 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                    {Object.entries(p.stats).map(([k, n]) => n > 0 && <div key={k} style={{ width: `${(n / total) * 100}%`, background: STATUS[k].hex }} title={`${STATUS[k].label}: ${n}`} />)}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                    {Object.entries(p.stats).map(([k, n]) => <span key={k} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${STATUS[k].dot}`} />{STATUS[k].label} {n}</span>)}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : <Empty icon={FolderKanban} title="No projects yet" />}
      </Section>
    </div>
  );
}
