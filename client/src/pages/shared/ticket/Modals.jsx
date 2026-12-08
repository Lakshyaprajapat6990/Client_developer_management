import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, CheckCircle2, RotateCcw } from 'lucide-react';
import api, { errMsg, toForm } from '../../../api/client';
import { StatusBadge, Modal, Field, FilePicker, ErrorBox, Spinner } from '../../../components/ui';
import { PRIORITY, toInputDate } from '../../../utils/format';

function Actions({ onClose, busy, label, disabled }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
      <button className="btn-primary" disabled={busy || disabled}>{busy && <Spinner />}{label}</button>
    </div>
  );
}

function StatusModal({ ticket, target, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [requestInfo, setRequestInfo] = useState(false);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setReason(''); setRequestInfo(false); setFiles([]); setError(''); }, [target]);
  if (!target) return null;
  const needReason = target.status === 'on_hold' || target.reopen;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post(`/tickets/${ticket._id}/status`, toForm({ status: target.status, reason, requestInfo: requestInfo ? 'true' : '' }, files));
      onDone(); onClose();
    } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  const label = target.status === 'on_hold' ? 'Why is this on hold?' : target.status === 'completed' ? 'Completion details (shown to client)' : target.reopen ? 'Why is it being reopened?' : 'Note for the client (optional)';
  return (
    <Modal open onClose={onClose} title={target.title}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-[15px]"><StatusBadge status={ticket.status} size="sm" /> → <StatusBadge status={target.status} size="sm" /></div>
        <Field label={label} required={needReason}>
          <textarea className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required={needReason} autoFocus />
        </Field>
        {target.status === 'on_hold' && (
          <label className="flex items-center gap-3 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={requestInfo} onChange={(e) => setRequestInfo(e.target.checked)} /> I need information from the client (they'll be reminded)</label>
        )}
        {target.status === 'completed' && <Field label="Proof of completion (optional)"><FilePicker files={files} setFiles={setFiles} label="Attach screenshots or files" /></Field>}
        <ErrorBox error={error} />
        <Actions onClose={onClose} busy={busy} label={target.title} />
      </form>
    </Modal>
  );
}

export function DevStatusControl({ ticket, onDone }) {
  const [target, setTarget] = useState(null);
  const s = ticket.status;
  const btn = 'btn !min-h-[50px] text-base shadow-sm';
  return (
    <div className="flex flex-wrap gap-2">
      {s === 'not_started' && <button className={`${btn} bg-yellow-400 hover:bg-yellow-500 text-yellow-950`} onClick={() => setTarget({ status: 'in_progress', title: 'Start work' })}><Play size={20} /> Start work</button>}
      {s === 'on_hold' && <button className={`${btn} bg-yellow-400 hover:bg-yellow-500 text-yellow-950`} onClick={() => setTarget({ status: 'in_progress', title: 'Resume work' })}><Play size={20} /> Resume work</button>}
      {(s === 'in_progress' || s === 'not_started') && <button className={`${btn} bg-sky-300 hover:bg-sky-400 text-sky-950`} onClick={() => setTarget({ status: 'on_hold', title: 'Put on hold' })}><Pause size={20} /> Put on hold</button>}
      {(s === 'in_progress' || s === 'on_hold') && <button className={`${btn} bg-green-600 hover:bg-green-700 text-white`} onClick={() => setTarget({ status: 'completed', title: 'Mark completed' })}><CheckCircle2 size={20} /> Mark completed</button>}
      {s === 'completed' && (
        <>
          <button className={`${btn} bg-yellow-400 hover:bg-yellow-500 text-yellow-950`} onClick={() => setTarget({ status: 'in_progress', title: 'Reopen & continue work', reopen: true })}><RotateCcw size={20} /> Reopen (In Progress)</button>
          <button className="btn-secondary !min-h-[50px]" onClick={() => setTarget({ status: 'not_started', title: 'Reopen to queue', reopen: true })}><RotateCcw size={20} /> Reopen (Not Started)</button>
        </>
      )}
      <StatusModal ticket={ticket} target={target} onClose={() => setTarget(null)} onDone={onDone} />
    </div>
  );
}

export function EditModal({ open, onClose, ticket, onDone }) {
  const [f, setF] = useState({});
  const [projects, setProjects] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError('');
    setF({ title: ticket.title, description: ticket.description, requirements: ticket.requirements, additionalNotes: ticket.additionalNotes, priority: ticket.priority, deadline: toInputDate(ticket.deadline), project: ticket.project._id });
    api.get(`/projects?client=${ticket.client._id}`).then((r) => setProjects(r.data.projects));
  }, [open, ticket]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.patch(`/tickets/${ticket._id}`, { ...f, deadline: f.deadline || null }); onDone(); onClose(); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Edit ${ticket.ticketId}`} wide>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" required><input className="input" value={f.title || ''} onChange={set('title')} required /></Field>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Priority"><select className="input" value={f.priority} onChange={set('priority')}>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></Field>
          <Field label="Deadline"><input type="date" className="input" value={f.deadline || ''} onChange={set('deadline')} /></Field>
          <Field label="Project"><select className="input" value={f.project} onChange={set('project')}>{projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
        </div>
        <Field label="Description" required hint="Previous versions are kept in the activity timeline."><textarea className="input" rows={5} value={f.description || ''} onChange={set('description')} required /></Field>
        <Field label="Requirements"><textarea className="input" rows={4} value={f.requirements || ''} onChange={set('requirements')} /></Field>
        <Field label="Additional notes"><textarea className="input" rows={3} value={f.additionalNotes || ''} onChange={set('additionalNotes')} /></Field>
        <ErrorBox error={error} />
        <Actions onClose={onClose} busy={busy} label="Save changes" />
      </form>
    </Modal>
  );
}

export function SimpleFormModal({ open, onClose, title, label, hint, submitLabel, onSubmit }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setText(''); setFiles([]); setError(''); } }, [open]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await onSubmit(text, files); onClose(); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={label} hint={hint} required><textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} required autoFocus /></Field>
        <FilePicker files={files} setFiles={setFiles} />
        <ErrorBox error={error} />
        <Actions onClose={onClose} busy={busy} label={submitLabel} />
      </form>
    </Modal>
  );
}

export function UploadModal({ open, onClose, ticket, isDev, onDone }) {
  const [files, setFiles] = useState([]);
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setFiles([]); setError(''); setInternal(false); } }, [open]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.post(`/tickets/${ticket._id}/attachments`, toForm({ internal: internal ? 'true' : '' }, files)); onDone(); onClose(); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Upload files">
      <form onSubmit={submit} className="space-y-4">
        <FilePicker files={files} setFiles={setFiles} label="Choose screenshots or documents" />
        {isDev && <label className="flex items-center gap-3 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Private (developer only)</label>}
        <ErrorBox error={error} />
        <Actions onClose={onClose} busy={busy} label="Upload" disabled={!files.length} />
      </form>
    </Modal>
  );
}

export function DeleteModal({ open, onClose, ticket, isDev }) {
  const nav = useNavigate();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setReason(''); setError(''); } }, [open]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.delete(`/tickets/${ticket._id}`, { data: { reason } }); onClose(); nav('/tickets'); } catch (e2) { setError(errMsg(e2)); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Delete ${ticket.ticketId}?`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[15.5px]">
          <span className="font-semibold">“{ticket.title}”</span> will be removed from {isDev ? 'the client’s' : 'your'} task list.
          {isDev ? ' You can restore it later from All tickets → More filters → Show deleted.' : ' Your developer will be notified. If this was a mistake, ask your developer to restore it.'}
        </p>
        <Field label="Reason (optional)"><textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. No longer needed" /></Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Keep task</button>
          <button className="btn-danger" disabled={busy}>{busy && <Spinner />}Delete task</button>
        </div>
      </form>
    </Modal>
  );
}

export function LinkedModal({ open, onClose, ticket }) {
  const nav = useNavigate();
  const [f, setF] = useState({ title: '', description: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api.post(`/tickets/${ticket._id}/linked`, toForm(f)); onClose(); nav(`/tickets/${r.data.ticket._id}`); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`New ticket linked to ${ticket.ticketId}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" required><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
        <Field label="Description" required><textarea className="input" rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required /></Field>
        <Field label="Priority"><select className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></Field>
        <ErrorBox error={error} />
        <Actions onClose={onClose} busy={busy} label="Create linked ticket" />
      </form>
    </Modal>
  );
}
