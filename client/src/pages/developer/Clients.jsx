import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, Users } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { Modal, Field, ErrorBox, Spinner, Empty, PageLoader } from '../../components/ui';
import { STATUS, fmtDate } from '../../utils/format';

export default function Clients() {
  const [clients, setClients] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', email: '', company: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const load = useCallback(() => api.get('/users/clients').then((r) => setClients(r.data.clients)).catch((e) => setError(errMsg(e))), []);
  useEffect(() => { load(); }, [load]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setFormErr('');
    try { await api.post('/users/clients', f); setOpen(false); setF({ name: '', email: '', company: '', password: '' }); load(); } catch (e2) { setFormErr(errMsg(e2)); } finally { setBusy(false); }
  };
  const toggle = async (c) => {
    if (c.isActive && !window.confirm(`Disable ${c.name}? They will no longer be able to sign in.`)) return;
    try { await api.patch(`/users/clients/${c._id}`, { isActive: !c.isActive }); load(); } catch (e) { setError(errMsg(e)); }
  };
  if (!clients) return error ? <ErrorBox error={error} /> : <PageLoader />;
  return (
    <div className="space-y-5 fade-in">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="h1">Clients</h1>
        <button className="btn-primary" onClick={() => setOpen(true)}><UserPlus size={18} /> Add client</button>
      </div>
      <ErrorBox error={error} />
      {clients.length === 0 ? <div className="card"><Empty icon={Users} title="No clients yet" /></div> : (
        <div className="grid md:grid-cols-2 gap-4">
          {clients.map((c) => (
            <div key={c._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-xl">{c.name}</p>
                  <p className="muted truncate">{c.email}{c.company ? ` · ${c.company}` : ''}</p>
                  <p className="text-sm muted">Since {fmtDate(c.createdAt)} · {c.projects} project{c.projects === 1 ? '' : 's'}</p>
                </div>
                <span className={`text-xs font-bold uppercase rounded-md px-2 py-1 ${c.isActive ? 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>{c.isActive ? 'Active' : 'Disabled'}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(STATUS).map(([k, s]) => (
                  <Link key={k} to={`/tickets?client=${c._id}&status=${k}`} className={`rounded-xl px-3 py-2 ${s.soft}`}>
                    <p className={`text-xs font-bold ${s.text}`}>{s.label}</p><p className="text-2xl font-extrabold">{c.stats[k]}</p>
                  </Link>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Link to={`/tickets?client=${c._id}`} className="btn-secondary">View tickets</Link>
                <button className="btn-ghost" onClick={() => toggle(c)}>{c.isActive ? 'Disable access' : 'Enable access'}</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Add a client">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Name" required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Email" required><input type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
          <Field label="Company"><input className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
          <Field label="Temporary password" hint="At least 8 characters. Share it securely; the client can change it in Settings." required><input type="password" autoComplete="new-password" minLength={8} className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></Field>
          <ErrorBox error={formErr} />
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Create client</button></div>
        </form>
      </Modal>
    </div>
  );
}
