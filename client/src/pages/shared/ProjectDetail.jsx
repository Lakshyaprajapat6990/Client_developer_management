import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, PlusCircle } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Section, TicketRow, Empty, PageLoader, ErrorBox } from '../../components/ui';
import { fmtDate, ago } from '../../utils/format';
import { PROJECT_STATUS } from './Projects';
import { ACT_LABEL } from './ticket/Panels';

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isDev = user.role === 'developer';
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api.get(`/projects/${id}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e))), [id]);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorBox error={error} />;
  if (!d) return <PageLoader />;
  const p = d.project;
  const save = async () => {
    try { await api.patch(`/projects/${id}`, edit); setEdit(null); load(); } catch (e) { setError(errMsg(e)); }
  };
  return (
    <div className="space-y-5 fade-in">
      <Link to="/projects" className="inline-flex items-center gap-1 muted hover:text-brand-600"><ArrowLeft size={18} /> Projects</Link>
      <div className="card p-6 space-y-3">
        {edit ? (
          <div className="space-y-3">
            <input className="input text-xl font-bold" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Project name" />
            <textarea className="input" rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} aria-label="Description" />
            <select className="input !w-auto" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })} aria-label="Project status">{Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <div className="flex gap-2"><button className="btn-primary" onClick={save}>Save</button><button className="btn-secondary" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="h1">{p.name}</h1>
              <div className="flex gap-2">
                <span className="self-center text-sm font-bold uppercase rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1">{PROJECT_STATUS[p.status]}</span>
                {isDev && <button className="btn-secondary" onClick={() => setEdit({ name: p.name, description: p.description, status: p.status })}>Edit</button>}
                <Link to="/tickets/new" className="btn-primary"><PlusCircle size={18} /> New ticket</Link>
              </div>
            </div>
            {p.description && <p className="text-lg whitespace-pre-wrap">{p.description}</p>}
            <p className="muted">{isDev ? `Client: ${p.client?.name} · ` : ''}Created {fmtDate(p.createdAt)}</p>
          </>
        )}
      </div>
      <div className="grid lg:grid-cols-5 gap-5">
        <Section title={`Tickets (${d.tickets.length})`} className="lg:col-span-3" action={<Link to={`/tickets?project=${p._id}`} className="link text-sm">Filter view</Link>}>
          {d.tickets.length ? d.tickets.map((t) => <TicketRow key={t._id} t={t} extra={`updated ${ago(t.updatedAt)}`} />) : <Empty title="No tickets in this project" />}
        </Section>
        <Section title="Project activity" className="lg:col-span-2">
          {d.activity.length ? (
            <ul className="space-y-1">
              {d.activity.map((a) => (
                <li key={a._id} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <p className="font-medium">{ACT_LABEL[a.action] || a.action.replace(/_/g, ' ')}{a.ticket && <> · <Link className="link" to={`/tickets/${a.ticket._id}`}>{a.ticket.ticketId}</Link></>}</p>
                  <p className="text-sm muted">{a.actorName} · {ago(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="No activity yet" />}
        </Section>
      </div>
    </div>
  );
}
