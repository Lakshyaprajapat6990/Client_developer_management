import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer, Download } from 'lucide-react';
import api, { errMsg, downloadUrl } from '../../api/client';
import { PageLoader, ErrorBox, StatusBadge, PriorityBadge } from '../../components/ui';
import { fmtDate, fmtDateTime, STATUS } from '../../utils/format';

function Block({ title, list, accent, render }) {
  return (
    <section className="card p-5" style={accent ? { borderLeft: `5px solid ${accent}` } : undefined}>
      <div className="flex items-baseline justify-between gap-2"><h2 className="h2">{title}</h2><span className="text-3xl font-extrabold">{list.length}</span></div>
      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {list.map((x) => <li key={x._id} className="py-2.5">{render ? render(x) : <TicketLine t={x} />}</li>)}
        </ul>
      )}
    </section>
  );
}
function TicketLine({ t }) {
  return (
    <div className="flex flex-wrap items-center gap-2 justify-between">
      <Link to={`/tickets/${t._id}`} className="min-w-0"><span className="font-mono text-sm muted mr-2">{t.ticketId}</span><span className="font-semibold">{t.title}</span></Link>
      <span className="flex items-center gap-2"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} size="sm" />{t.deadline && <span className="text-sm muted">due {fmtDate(t.deadline)}</span>}</span>
      {t.holdReason && <p className="w-full text-sm muted">On hold: {t.holdReason}</p>}
    </div>
  );
}
export default function DailySummary() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { setD(null); api.get(`/summary?date=${date}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e))); }, [date]);
  const csv = () => downloadUrl(`/summary/csv?date=${date}`, `daily-summary-${date}.csv`).catch((e) => setError(errMsg(e)));
  return (
    <div className="space-y-5 fade-in">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div><h1 className="h1">Daily work summary</h1><p className="muted text-lg mt-1">{new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
        <div className="flex flex-wrap gap-2 no-print">
          <input type="date" className="input !w-auto" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} aria-label="Summary date" />
          <button className="btn-secondary" onClick={() => window.print()}><Printer size={18} /> Print</button>
          <button className="btn-primary" onClick={csv}><Download size={18} /> Export CSV</button>
        </div>
      </div>
      <ErrorBox error={error} />
      {!d ? <PageLoader /> : (
        <div className="grid lg:grid-cols-2 gap-4">
          <Block title="Tickets received" list={d.received} accent="#6366f1" />
          <Block title="Started" list={d.started} accent={STATUS.in_progress.hex} />
          <Block title="Completed" list={d.completed} accent={STATUS.completed.hex} />
          <Block title="Currently in progress" list={d.inProgress} accent={STATUS.in_progress.hex} />
          <Block title="On hold" list={d.onHold} accent={STATUS.on_hold.hex} />
          <Block title="Not started" list={d.notStarted} accent={STATUS.not_started.hex} />
          <Block title="Overdue" list={d.overdue} accent="#e11d48" />
          <Block title={`No activity for ${d.staleHours}h+`} list={d.stale} accent="#64748b" />
          <Block title="New client updates" list={d.clientUpdates} accent="#8b5cf6" render={(a) => (
            <div><p className="font-semibold">{a.ticket && <Link className="link" to={`/tickets/${a.ticket._id}`}>{a.ticket.ticketId}</Link>} · {a.actorName}</p><p className="muted text-sm line-clamp-2">{a.description}</p><p className="text-xs muted">{fmtDateTime(a.createdAt)}</p></div>
          )} />
          <Block title="New change requests" list={d.changeRequests} accent="#f59e0b" render={(c) => (
            <div><p className="font-semibold">{c.ticket && <Link className="link" to={`/tickets/${c.ticket._id}`}>{c.ticket.ticketId}</Link>} · <span className="uppercase text-xs">{c.status}</span></p><p className="muted text-sm line-clamp-2">{c.description}</p></div>
          )} />
        </div>
      )}
    </div>
  );
}
