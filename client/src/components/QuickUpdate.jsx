import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquarePlus, ListPlus, Phone, GitPullRequest, AlarmClock, Image, PlusCircle } from 'lucide-react';
import api, { errMsg, toForm } from '../api/client';
import { Modal, Field, FilePicker, ErrorBox, Spinner } from './ui';
import { useRealtime } from '../context/RealtimeContext';

const TYPES = [
  { k: 'progress', label: 'Progress update', icon: MessageSquarePlus },
  { k: 'requirement', label: 'Client requirement', icon: ListPlus },
  { k: 'conversation', label: 'Record conversation', icon: Phone },
  { k: 'change', label: 'Change request', icon: GitPullRequest },
  { k: 'reminder', label: 'Reminder', icon: AlarmClock },
  { k: 'screenshot', label: 'Attach screenshot', icon: Image },
  { k: 'ticket', label: 'New ticket', icon: PlusCircle },
];
export default function QuickUpdate({ open, onClose, presetTicket }) {
  const [type, setType] = useState('progress');
  const [tickets, setTickets] = useState([]);
  const [ticket, setTicket] = useState(presetTicket || '');
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [remindAt, setRemindAt] = useState('');
  const [shareConv, setShareConv] = useState(false);
  const [linked, setLinked] = useState(false);
  const [linkedTitle, setLinkedTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useRealtime();
  const nav = useNavigate();
  useEffect(() => {
    if (!open) return;
    setError(''); setTicket(presetTicket || '');
    api.get('/tickets?limit=100&sort=updated').then((r) => setTickets(r.data.items));
  }, [open, presetTicket]);
  const reset = () => { setText(''); setFiles([]); setRemindAt(''); setLinked(false); setLinkedTitle(''); setShareConv(false); };
  const needsTicket = !['reminder', 'ticket'].includes(type);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (type === 'ticket') { onClose(); nav('/tickets/new'); return; }
    if (needsTicket && !ticket) return setError('Choose the ticket this update belongs to');
    setBusy(true);
    try {
      const base = `/tickets/${ticket}`;
      if (type === 'progress' || type === 'requirement') await api.post(`${base}/comments`, toForm({ message: text, kind: type }, files));
      else if (type === 'conversation') {
        if (shareConv) await api.post(`${base}/comments`, toForm({ message: text, kind: 'conversation' }, files));
        else await api.post(`${base}/notes`, toForm({ body: text, kind: 'conversation' }, files));
      } else if (type === 'change') await api.post(`${base}/change-requests`, toForm({ description: text }, files));
      else if (type === 'screenshot') await api.post(`${base}/attachments`, toForm({}, files));
      else if (type === 'reminder') {
        const at = new Date(remindAt).toISOString();
        if (ticket) await api.post(`${base}/notes`, toForm({ body: text, kind: 'reminder', remindAt: at }));
        else await api.post('/notes/reminders', { body: text, remindAt: at });
      }
      if (linked && ticket) {
        const r = await api.post(`${base}/linked`, toForm({ title: linkedTitle, description: text || linkedTitle, priority: 'medium' }));
        toast({ title: `Linked ticket ${r.data.ticket.ticketId} created`, link: `/tickets/${r.data.ticket._id}` });
      }
      toast({ title: 'Update saved' });
      reset(); onClose();
    } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Quick Update" wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TYPES.map((t) => (
            <button type="button" key={t.k} onClick={() => setType(t.k)} className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold transition ${type === t.k ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-white' : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'}`}>
              <t.icon size={20} />{t.label}
            </button>
          ))}
        </div>
        {type !== 'ticket' && (
          <Field label={type === 'reminder' ? 'Related ticket (optional)' : 'Ticket'} required={needsTicket}>
            <select className="input" value={ticket} onChange={(e) => setTicket(e.target.value)}>
              <option value="">{needsTicket ? 'Select a ticket…' : 'No ticket (general reminder)'}</option>
              {tickets.map((t) => <option key={t._id} value={t._id}>{t.ticketId} — {t.title}</option>)}
            </select>
          </Field>
        )}
        {type === 'ticket' && <p className="muted">Opens the full ticket form so you can create a task for a client.</p>}
        {!['screenshot', 'ticket'].includes(type) && (
          <Field label={{ progress: 'What did you do?', requirement: 'Requirement from the client', conversation: 'Conversation summary', change: 'What needs to change?', reminder: 'Remind me to…' }[type]} required>
            <textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} required autoFocus />
          </Field>
        )}
        {type === 'reminder' && <Field label="When" required><input type="datetime-local" className="input" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} required /></Field>}
        {type === 'conversation' && (
          <label className="flex items-center gap-3 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={shareConv} onChange={(e) => setShareConv(e.target.checked)} /> Share with client (otherwise saved as a private note)</label>
        )}
        {!['reminder', 'ticket'].includes(type) && <FilePicker files={files} setFiles={setFiles} label={type === 'screenshot' ? 'Choose screenshots' : 'Attach files (optional)'} />}
        {needsTicket && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-2">
            <label className="flex items-center gap-3 text-[15px] font-medium"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={linked} onChange={(e) => setLinked(e.target.checked)} /> This needs new work — create a linked ticket</label>
            {linked && <input className="input" placeholder="Title for the new ticket" value={linkedTitle} onChange={(e) => setLinkedTitle(e.target.value)} required />}
          </div>
        )}
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || (type === 'screenshot' && !files.length)}>{busy && <Spinner />}{type === 'ticket' ? 'Open ticket form' : 'Save update'}</button>
        </div>
      </form>
    </Modal>
  );
}
