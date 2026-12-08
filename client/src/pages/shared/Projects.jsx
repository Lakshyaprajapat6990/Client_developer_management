import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, PlusCircle } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Empty, PageLoader, ErrorBox, Modal, Field, Spinner } from '../../components/ui';
import { STATUS, fmtDate } from '../../utils/format';

export const PROJECT_STATUS = { active: 'Active', paused: 'Paused', completed: 'Completed', archived: 'Archived' };
function NewProjectModal({ open, onClose, onDone }) {
  const [clients, setClients] = useState([]);
  const [f, setF] = useState({ name: '', description: '', client: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError(''); setF({ name: '', description: '', client: '' });
    api.get('/users/clients').then((r) => { setClients(r.data.clients); if (r.data.clients.length === 1) setF((x) => ({ ...x, client: r.data.clients[0]._id })); });
  }, [open]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.post('/projects', f); onDone(); onClose(); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New project">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Client" required><select className="input" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} required><option value="">Select…</option>{clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
        <Field label="Project name" required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <Field label="Description"><textarea className="input" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Create project</button></div>
      </form>
    </Modal>
  );
}
export default function Projects() {
  const { user } = useAuth();
  const isDev = user.role === 'developer';
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const load = useCallback(() => api.get('/projects').then((r) => setProjects(r.data.projects)).catch((e) => setError(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorBox error={error} />;
  if (!projects) return <PageLoader />;
  return (
    <div className="space-y-5 fade-in">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="h1">{isDev ? 'Projects' : 'My projects'}</h1>
        {isDev && <button className="btn-primary" onClick={() => setOpen(true)}><PlusCircle size={18} /> New project</button>}
      </div>
      {projects.length === 0 ? <div className="card"><Empty icon={FolderKanban} title="No projects yet">{isDev ? 'Create a project for a client.' : 'Projects are created when you submit a task.'}</Empty></div> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <Link key={p._id} to={`/projects/${p._id}`} className="card p-5 hover:shadow-md hover:-translate-y-0.5 transition">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-xl flex items-center gap-2"><FolderKanban size={20} className="text-brand-600" />{p.name}</p>
                <span className="text-xs font-bold uppercase rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1">{PROJECT_STATUS[p.status]}</span>
              </div>
              {isDev && <p className="muted text-sm mt-1">{p.client?.name}</p>}
              {p.description && <p className="mt-2 line-clamp-2">{p.description}</p>}
              <div className="mt-4 flex h-2.5 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {Object.entries(p.stats).map(([k, n]) => n > 0 && <div key={k} style={{ width: `${(n / p.total) * 100}%`, background: STATUS[k].hex }} />)}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-sm">
                {Object.entries(p.stats).map(([k, n]) => <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${STATUS[k].dot}`} />{STATUS[k].label}: <b>{n}</b></span>)}
              </div>
              <p className="text-xs muted mt-3">{p.total} tickets · created {fmtDate(p.createdAt)}</p>
            </Link>
          ))}
        </div>
      )}
      {isDev && <NewProjectModal open={open} onClose={() => setOpen(false)} onDone={load} />}
    </div>
  );
}
