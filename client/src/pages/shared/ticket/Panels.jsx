import { useRef, useState } from 'react';
import { MessageSquare, History, Lock, GitPullRequest, Reply, Send, Check, CheckCheck, AlarmClock } from 'lucide-react';
import api, { errMsg, toForm } from '../../../api/client';
import { Field, FilePicker, ErrorBox, Spinner, AttachmentChip, Empty, Modal } from '../../../components/ui';
import { STATUS, PRIORITY, fmtDateTime } from '../../../utils/format';

const KIND = {
  progress: { label: 'Progress update', cls: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300' },
  requirement: { label: 'New requirement', cls: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300' },
  info_request: { label: 'Information needed', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  conversation: { label: 'Conversation record', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' },
  completion: { label: 'Completion', cls: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300' },
};
export const ACT_LABEL = {
  ticket_created: 'Ticket created', description_updated: 'Description updated', title_updated: 'Title updated', requirements_updated: 'Requirements updated', notes_updated: 'Notes updated',
  work_started: 'Developer started work', put_on_hold: 'Task put on hold', work_resumed: 'Work resumed', work_completed: 'Work completed', ticket_reopened: 'Task reopened',
  progress_update: 'Progress updated', client_comment: 'Client comment added', developer_comment: 'Developer comment added', requirement_added: 'Requirement added', info_requested: 'Information requested',
  conversation_recorded: 'Conversation recorded', attachment_uploaded: 'Attachment uploaded', deadline_changed: 'Deadline changed', priority_changed: 'Priority changed', project_changed: 'Project changed',
  change_request_submitted: 'Change request submitted', change_request_updated: 'Change request updated', internal_note_added: 'Private note added', reminder_added: 'Reminder set',
  linked_ticket_created: 'Linked ticket created', ticket_archived: 'Ticket archived', ticket_unarchived: 'Ticket restored', project_created: 'Project created', ticket_deleted: 'Task deleted', ticket_restored: 'Task restored', project_status_changed: 'Project status changed',
};
const STATUS_ACTIONS = ['work_started', 'put_on_hold', 'work_resumed', 'work_completed', 'ticket_reopened', 'ticket_created'];
const HIDE_DIFF = ['ticket_created', 'attachment_uploaded', 'change_request_submitted', 'linked_ticket_created'];
const valueText = (v) => {
  if (v == null || v === '') return '—';
  if (STATUS[v]) return `${STATUS[v].color} — ${STATUS[v].label}`;
  if (PRIORITY[v]) return PRIORITY[v].label;
  if (Array.isArray(v)) return v.join(', ');
  const s = String(v);
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
};

export function Conversation({ ticket, comments, isDev, me, onDone }) {
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState('comment');
  const [files, setFiles] = useState([]);
  const [parent, setParent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef();
  const kinds = isDev ? [['comment', 'Reply'], ['progress', 'Progress update'], ['info_request', 'Request information']] : [['comment', 'Comment'], ['requirement', 'Additional requirement']];
  const send = async (e) => {
    e.preventDefault();
    if (!msg.trim() && !files.length) return;
    setBusy(true); setError('');
    try {
      await api.post(`/tickets/${ticket._id}/comments`, toForm({ message: msg, kind, parent: parent?._id }, files));
      setMsg(''); setFiles([]); setParent(null); setKind('comment'); onDone();
    } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  const byId = Object.fromEntries(comments.map((c) => [c._id, c]));
  return (
    <div className="space-y-4">
      {comments.length === 0 && <Empty icon={MessageSquare} title="No messages yet">Start the conversation below.</Empty>}
      <ul className="space-y-3">
        {comments.map((c) => {
          const mine = c.sender._id === me;
          const p = c.parent && byId[c.parent];
          return (
            <li key={c._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[94%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${mine ? 'bg-brand-600 text-white rounded-br-md' : 'bg-slate-100 dark:bg-slate-800 rounded-bl-md'} ${c.unread ? 'ring-2 ring-brand-400' : ''}`}>
                <div className={`flex flex-wrap items-center gap-x-2 text-[13px] ${mine ? 'text-white/85' : 'muted'}`}>
                  <span className="font-semibold">{c.sender.name}</span><span>· {c.sender.role === 'developer' ? 'Developer' : 'Client'}</span><span>· {fmtDateTime(c.createdAt)}</span>
                  {c.unread && <span className="rounded-full bg-brand-600 text-white px-2 text-[11px] font-bold">NEW</span>}
                </div>
                {KIND[c.kind] && <span className={`inline-block mt-1.5 rounded-md px-2 py-0.5 text-xs font-bold ${KIND[c.kind].cls}`}>{KIND[c.kind].label}</span>}
                {p && <div className={`mt-2 border-l-2 pl-2 text-sm ${mine ? 'border-white/50 text-white/85' : 'border-slate-400 muted'}`}>↪ {p.sender.name}: {p.message.slice(0, 100)}</div>}
                <p className="mt-1.5 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">{c.message}</p>
                {c.attachments?.length > 0 && <div className="mt-2 space-y-1.5 text-slate-800 dark:text-slate-100">{c.attachments.map((a) => <AttachmentChip key={a._id} a={a} />)}</div>}
                <div className={`mt-1.5 flex items-center gap-3 text-xs ${mine ? 'text-white/80 justify-end' : 'muted'}`}>
                  {mine && <span className="inline-flex items-center gap-1">{c.readByOther ? <><CheckCheck size={14} /> Read</> : <><Check size={14} /> Sent</>}</span>}
                  <button className="inline-flex items-center gap-1 hover:underline" onClick={() => { setParent(c); box.current?.focus(); }}><Reply size={14} /> Reply</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <form onSubmit={send} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-3 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {kinds.map(([k, l]) => <button type="button" key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`rounded-full px-3 min-h-[38px] text-sm font-semibold ${kind === k ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{l}</button>)}
        </div>
        {parent && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm">
            <span className="truncate">Replying to {parent.sender.name}: {parent.message.slice(0, 80)}</span>
            <button type="button" className="link" onClick={() => setParent(null)}>Cancel</button>
          </div>
        )}
        <textarea ref={box} className="input" rows={3} aria-label="Message" placeholder={kind === 'info_request' ? 'What do you need from the client?' : kind === 'requirement' ? 'Describe the additional requirement…' : 'Write a message…'} value={msg} onChange={(e) => setMsg(e.target.value)} />
        <FilePicker files={files} setFiles={setFiles} label="Add images or files" />
        <ErrorBox error={error} />
        <div className="flex justify-end"><button className="btn-primary" disabled={busy || (!msg.trim() && !files.length)}>{busy ? <Spinner /> : <Send size={18} />} Send</button></div>
      </form>
    </div>
  );
}

export function Timeline({ activity }) {
  if (!activity.length) return <Empty icon={History} title="No activity yet" />;
  return (
    <ol className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-3 space-y-5">
      {activity.map((a) => {
        const st = STATUS_ACTIONS.includes(a.action) && STATUS[a.newValue];
        return (
          <li key={a._id} className="ml-5 relative">
            <span className="absolute -left-[30px] top-1.5 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900" style={{ background: st ? st.hex : a.internal ? '#64748b' : '#6366f1' }} />
            <p className="font-semibold">
              {ACT_LABEL[a.action] || a.action.replace(/_/g, ' ')}
              {a.internal && <span className="ml-2 inline-flex items-center gap-1 text-xs rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5"><Lock size={11} /> Private</span>}
            </p>
            <p className="text-sm muted">{a.actorName} · {fmtDateTime(a.createdAt)}</p>
            {a.description && <p className="mt-1 text-[15px] whitespace-pre-wrap break-words">{a.description}</p>}
            {(a.previousValue != null || a.newValue != null) && !HIDE_DIFF.includes(a.action) && (
              <p className="mt-1 text-sm break-words"><span className="muted">From</span> <span className="line-through decoration-slate-400">{valueText(a.previousValue)}</span> <span className="muted">to</span> <span className="font-semibold">{valueText(a.newValue)}</span></p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Notes({ ticket, notes, onDone }) {
  const [body, setBody] = useState('');
  const [kind, setKind] = useState('note');
  const [remindAt, setRemindAt] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post(`/tickets/${ticket._id}/notes`, toForm({ body, kind, remindAt: remindAt ? new Date(remindAt).toISOString() : '' }, files));
      setBody(''); setFiles([]); setRemindAt(''); onDone();
    } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  const toggleDone = async (n) => { await api.patch(`/notes/${n._id}`, { done: !n.done }); onDone(); };
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 px-4 py-3 text-[15px] flex gap-2"><Lock size={18} className="mt-0.5 shrink-0" /> Private notes are only visible to developers. Clients can never see them.</div>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex gap-1.5">
          {[['note', 'Note'], ['conversation', 'Conversation'], ['reminder', 'Reminder']].map(([k, l]) => (
            <button type="button" key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`rounded-full px-3 min-h-[38px] text-sm font-semibold ${kind === k ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800'}`}>{l}</button>
          ))}
        </div>
        <textarea className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Internal note…" aria-label="Private note" required />
        {kind === 'reminder' && <Field label="Remind me at" required><input type="datetime-local" className="input" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} required /></Field>}
        {kind !== 'reminder' && <FilePicker files={files} setFiles={setFiles} label="Attach private files" />}
        <ErrorBox error={error} />
        <div className="flex justify-end"><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save private {kind}</button></div>
      </form>
      <ul className="space-y-3">
        {notes.map((n) => (
          <li key={n._id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm muted flex flex-wrap items-center gap-x-2">{n.kind === 'reminder' ? <AlarmClock size={15} /> : <Lock size={15} />}{n.author?.name} · {fmtDateTime(n.createdAt)}{n.kind !== 'note' && ` · ${n.kind}`}{n.remindAt && ` · remind ${fmtDateTime(n.remindAt)}`}</p>
              {n.kind === 'reminder' && <button className="btn-secondary !min-h-[34px] !px-3 text-sm" onClick={() => toggleDone(n)}>{n.done ? 'Reopen' : 'Mark done'}</button>}
            </div>
            <p className={`mt-1 whitespace-pre-wrap ${n.done ? 'line-through muted' : ''}`}>{n.body}</p>
            {n.attachments?.length > 0 && <div className="mt-2 space-y-1.5">{n.attachments.map((a) => <AttachmentChip key={a._id} a={{ ...a, internal: true }} />)}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const CR_CLS = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  accepted: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  declined: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  done: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300',
};
export function ChangeRequests({ ticket, list, isDev, onDone }) {
  const [respond, setRespond] = useState(null); // { cr, status }
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.patch(`/tickets/${ticket._id}/change-requests/${respond.cr._id}`, { status: respond.status, response }); setRespond(null); onDone(); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  const open = (cr, status) => { setRespond({ cr, status }); setResponse(''); setError(''); };
  if (!list.length) return <Empty icon={GitPullRequest} title="No change requests">“Request changes” adds modifications without overwriting the original task.</Empty>;
  return (
    <>
      <ul className="space-y-3">
        {list.map((cr) => (
          <li key={cr._id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm muted">{cr.requestedBy?.name} · {fmtDateTime(cr.createdAt)}</p>
              <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${CR_CLS[cr.status]}`}>{cr.status}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap">{cr.description}</p>
            {cr.attachments?.length > 0 && <div className="mt-2 space-y-1.5">{cr.attachments.map((a) => <AttachmentChip key={a._id} a={a} />)}</div>}
            {cr.response && <p className="mt-2 text-[15px] rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2"><span className="font-semibold">Developer response:</span> {cr.response}</p>}
            {isDev && cr.status !== 'done' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {cr.status === 'pending' && <button className="btn-secondary !min-h-[40px] text-sm" onClick={() => open(cr, 'accepted')}>Accept</button>}
                {cr.status === 'pending' && <button className="btn-secondary !min-h-[40px] text-sm" onClick={() => open(cr, 'declined')}>Decline</button>}
                <button className="btn-secondary !min-h-[40px] text-sm" onClick={() => open(cr, 'done')}>Mark done</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Modal open={!!respond} onClose={() => setRespond(null)} title={respond ? `Mark change request ${respond.status}` : ''}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Response to client" hint={respond?.status === 'declined' ? 'Explain why it was declined.' : 'Optional'} required={respond?.status === 'declined'}>
            <textarea className="input" rows={3} value={response} onChange={(e) => setResponse(e.target.value)} required={respond?.status === 'declined'} />
          </Field>
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setRespond(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save</button></div>
        </form>
      </Modal>
    </>
  );
}
