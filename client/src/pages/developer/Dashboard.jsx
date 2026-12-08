import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Layers, Circle, PlayCircle, PauseCircle, CheckCircle2, AlertTriangle, BellRing, PlusCircle, Zap, ListTodo, CalendarCheck, RefreshCw, Clock, AlarmClock, Check } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useLiveRefresh } from '../../context/RealtimeContext';
import { StatCard, Section, TicketRow, Empty, PageLoader, ErrorBox } from '../../components/ui';
import { ago, fmtDate, fmtDateTime } from '../../utils/format';

const ACTION_LABEL = { client_comment: 'commented', requirement_added: 'added a requirement', attachment_uploaded: 'uploaded files', change_request_submitted: 'requested a change', ticket_created: 'created a ticket' };
export default function DevDashboard() {
  const { openQuick } = useOutletContext();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/dashboard/developer').then((r) => setD(r.data)).catch((e) => setError(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);
  if (error) return <ErrorBox error={error} />;
  if (!d) return <PageLoader />;
  const c = d.counts;
  const doneReminder = async (id) => { await api.patch(`/notes/${id}`, { done: true }); load(); };
  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div><h1 className="h1">Control center</h1><p className="muted text-lg mt-1">{c.newClientUpdates > 0 ? `${c.newClientUpdates} ticket${c.newClientUpdates > 1 ? 's have' : ' has'} unread client updates.` : 'No unread client updates.'} {c.overdue > 0 && <span className="text-red-600 dark:text-red-400 font-semibold">{c.overdue} overdue.</span>}</p></div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <StatCard label="Total" value={c.total} icon={Layers} to="/tickets" accent="#6366f1" />
        <StatCard label="Not started" value={c.not_started} status="not_started" icon={Circle} to="/tickets?status=not_started" />
        <StatCard label="In progress" value={c.in_progress} status="in_progress" icon={PlayCircle} to="/tickets?status=in_progress" />
        <StatCard label="On hold" value={c.on_hold} status="on_hold" icon={PauseCircle} to="/tickets?status=on_hold" />
        <StatCard label="Completed" value={c.completed} status="completed" icon={CheckCircle2} to="/tickets?status=completed" />
        <StatCard label="Overdue" value={c.overdue} icon={AlertTriangle} to="/tickets?overdue=true" accent="#e11d48" />
        <StatCard label="New client updates" value={c.newClientUpdates} icon={BellRing} accent="#8b5cf6" />
      </div>
      <div className="card p-4 flex flex-wrap gap-2">
        <span className="font-bold self-center mr-2">Quick actions</span>
        <Link to="/tickets/new" className="btn-secondary"><PlusCircle size={18} /> Create Ticket</Link>
        <Link to="/tickets?status=not_started,in_progress,on_hold&sort=priority" className="btn-secondary"><RefreshCw size={18} /> Update Status</Link>
        <button onClick={openQuick} className="btn-secondary"><Zap size={18} /> Add Progress Update</button>
        <Link to="/tickets?status=not_started,in_progress,on_hold" className="btn-secondary"><ListTodo size={18} /> View Pending Tasks</Link>
        <Link to="/summary" className="btn-secondary"><CalendarCheck size={18} /> View Daily Summary</Link>
      </div>
      {d.unreadTickets.length > 0 && (
        <Section title="Needs your attention — unread client updates" className="border-violet-300 dark:border-violet-500/40">
          {d.unreadTickets.map((t) => <TicketRow key={t._id} t={t} extra={`client active ${ago(t.lastClientActivityAt)}`} />)}
        </Section>
      )}
      <div className="grid xl:grid-cols-2 gap-6">
        <Section title="Priority tasks" action={<Link to="/tickets?priority=urgent,high&status=not_started,in_progress,on_hold" className="link text-sm">View all</Link>}>
          {d.priority.length ? d.priority.map((t) => <TicketRow key={t._id} t={t} extra={t.deadline ? `due ${fmtDate(t.deadline)}` : ''} />) : <Empty title="No urgent or high-priority tasks" />}
        </Section>
        <Section title="Recent client activity" action={<Link to="/activity?actorRole=client" className="link text-sm">View all</Link>}>
          {d.clientActivity.length ? d.clientActivity.map((a) => (
            <Link key={a._id} to={`/tickets/${a.ticket?._id}`} className="block rounded-xl px-3 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <p><span className="font-semibold">{a.actorName}</span> {ACTION_LABEL[a.action] || a.action.replace(/_/g, ' ')} <span className="muted">on {a.ticket?.ticketId}</span></p>
              <p className="muted text-sm line-clamp-1">{a.description}</p>
              <p className="text-xs muted">{ago(a.createdAt)}</p>
            </Link>
          )) : <Empty title="No client activity yet" />}
        </Section>
        <Section title="Recent tickets" action={<Link to="/tickets" className="link text-sm">All tickets</Link>}>
          {d.recent.length ? d.recent.map((t) => <TicketRow key={t._id} t={t} extra={ago(t.createdAt)} />) : <Empty title="No tickets yet" />}
        </Section>
        <Section title="Upcoming deadlines (7 days)">
          {d.upcoming.length ? d.upcoming.map((t) => <TicketRow key={t._id} t={t} extra={`due ${fmtDate(t.deadline)}`} />) : <Empty icon={Clock} title="Nothing due in the next 7 days" />}
        </Section>
        <Section title={`No updates for ${d.staleHours}h+`} action={<Link to="/settings" className="link text-sm">Change period</Link>}>
          {d.stale.length ? d.stale.map((t) => <TicketRow key={t._id} t={t} extra={`last activity ${ago(t.lastActivityAt)}`} />) : <Empty icon={Check} title="Every open ticket has recent activity" />}
        </Section>
        <Section title="My reminders" action={<button onClick={openQuick} className="link text-sm">Add reminder</button>}>
          {d.reminders.length ? d.reminders.map((r) => (
            <div key={r._id} className="flex items-start gap-3 rounded-xl px-3 py-3">
              <AlarmClock size={20} className={new Date(r.remindAt) < new Date() ? 'text-red-600 mt-0.5' : 'text-brand-600 mt-0.5'} />
              <div className="flex-1 min-w-0">
                <p className="font-medium">{r.body}</p>
                <p className="text-sm muted">{fmtDateTime(r.remindAt)}{r.ticket && <> · <Link className="link" to={`/tickets/${r.ticket._id}`}>{r.ticket.ticketId}</Link></>}</p>
              </div>
              <button className="btn-secondary !min-h-[38px] !px-3 text-sm" onClick={() => doneReminder(r._id)}><Check size={16} /> Done</button>
            </div>
          )) : <Empty icon={AlarmClock} title="No open reminders" />}
        </Section>
      </div>
    </div>
  );
}
