import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import api, { errMsg, toForm } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Field, FilePicker, ErrorBox, Spinner } from '../../components/ui';
import { PRIORITY } from '../../utils/format';

export default function NewTicket() {
  const { user } = useAuth();
  const isDev = user.role === 'developer';
  const nav = useNavigate();
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [f, setF] = useState({ title: '', client: '', project: '', projectName: '', description: '', requirements: '', priority: 'medium', deadline: '', additionalNotes: '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/projects').then((r) => setProjects(r.data.projects));
    if (isDev) api.get('/users/clients').then((r) => { setClients(r.data.clients); if (r.data.clients.length === 1) setF((x) => ({ ...x, client: r.data.clients[0]._id })); });
  }, [isDev]);
  const firstProject = (isDev ? projects.filter((p) => p.client?._id === f.client) : projects)[0]?._id;
  useEffect(() => { if (!f.project && firstProject) setF((x) => ({ ...x, project: firstProject })); }, [firstProject, f.project]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const visibleProjects = isDev ? projects.filter((p) => p.client?._id === f.client) : projects;
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const body = { ...f };
      if (body.project === '__new' || !body.project) delete body.project; else delete body.projectName;
      if (!isDev) delete body.client;
      const r = await api.post('/tickets', toForm(body, files));
      nav(`/tickets/${r.data.ticket._id}`);
    } catch (e2) { setError(errMsg(e2)); setBusy(false); }
  };
  const newProject = !f.project || f.project === '__new';
  return (
    <div className="max-w-3xl mx-auto fade-in">
      <h1 className="h1">Create a new task</h1>
      <p className="muted text-lg mt-1">Describe what you need. It will start as <span className="font-semibold text-red-600">Red — Not Started</span> until work begins.</p>
      <form onSubmit={submit} className="card p-5 sm:p-7 mt-6 space-y-5">
        <Field label="Task title" required><input className="input text-lg" value={f.title} onChange={set('title')} placeholder="e.g. Update homepage banner" required maxLength={200} autoFocus /></Field>
        {isDev && (
          <Field label="Client" required>
            <select className="input" value={f.client} onChange={(e) => setF((x) => ({ ...x, client: e.target.value, project: '' }))} required>
              <option value="">Select client…</option>{clients.map((c) => <option key={c._id} value={c._id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>)}
            </select>
          </Field>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Project" required>
            <select className="input" value={f.project || '__new'} onChange={set('project')}>
              {visibleProjects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              <option value="__new">+ New project…</option>
            </select>
          </Field>
          {newProject && <Field label="New project name" required><input className="input" value={f.projectName} onChange={set('projectName')} required maxLength={120} /></Field>}
        </div>
        <Field label="Detailed description" required hint="What should be done and why?"><textarea className="input" rows={5} value={f.description} onChange={set('description')} required /></Field>
        <Field label="Requirements" hint="List specific requirements, one per line (optional)"><textarea className="input" rows={4} value={f.requirements} onChange={set('requirements')} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Priority">
            <div className="grid grid-cols-4 gap-1.5">
              {Object.entries(PRIORITY).map(([k, p]) => (
                <button type="button" key={k} onClick={() => setF((x) => ({ ...x, priority: k }))} aria-pressed={f.priority === k} className={`rounded-xl min-h-[46px] text-sm font-semibold border transition ${f.priority === k ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-white ring-2 ring-brand-500/30' : 'border-slate-300 dark:border-slate-700'}`}>{p.label}</button>
              ))}
            </div>
          </Field>
          <Field label="Requested deadline"><input type="date" className="input" value={f.deadline} onChange={set('deadline')} min={new Date().toISOString().slice(0, 10)} /></Field>
        </div>
        <Field label="Attachments"><FilePicker files={files} setFiles={setFiles} /></Field>
        <Field label="Additional notes"><textarea className="input" rows={3} value={f.additionalNotes} onChange={set('additionalNotes')} /></Field>
        <ErrorBox error={error} />
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={() => nav(-1)}>Cancel</button>
          <button className="btn-primary !min-h-[52px] !px-6 text-base" disabled={busy}>{busy ? <Spinner /> : <Send size={18} />} Submit task</button>
        </div>
      </form>
    </div>
  );
}
