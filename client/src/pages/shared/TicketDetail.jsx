import { useCallback, useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, RotateCcw, Pencil, MessageSquare, FileText, History, Lock, GitPullRequest, Paperclip, Info, Link2, Archive, ArchiveRestore, ListPlus, Upload, CheckCircle2 } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLiveRefresh, useRealtime } from '../../context/RealtimeContext';
import { StatusBadge, PriorityBadge, DeadlineText, ErrorBox, PageLoader, AttachmentChip, Empty } from '../../components/ui';
import { STATUS, fmtDate, fmtDateTime, ago } from '../../utils/format';
import { DevStatusControl, EditModal, SimpleFormModal, UploadModal, LinkedModal, DeleteModal } from './ticket/Modals';
import { Conversation, Timeline, Notes, ChangeRequests } from './ticket/Panels';
import { toForm } from '../../api/client';

export default function TicketDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { refreshUnread } = useRealtime();
  const nav = useNavigate();
  const isDev = user.role === 'developer';
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('conversation');
  const [modal, setModal] = useState('');
  const load = useCallback(() => api.get(`/tickets/${id}`).then((r) => { setD(r.data); setError(''); }).catch((e) => setError(errMsg(e))), [id]);
  useEffect(() => { setD(null); load().then(() => api.post(`/tickets/${id}/read`).then(refreshUnread).catch(() => {})); }, [id, load, refreshUnread]);
  useLiveRefresh(load, id);
  if (error && !d) return <div className="space-y-4"><Link to="/tickets" className="inline-flex items-center gap-1 muted"><ArrowLeft size={18} /> Back to tickets</Link><ErrorBox error={error} /></div>;
  if (!d) return <PageLoader />;
  const t = d.ticket;
  const s = STATUS[t.status];
  const unreadCount = d.comments.filter((c) => c.unread).length;
  const pendingCR = d.changeRequests.filter((c) => c.status === 'pending').length;
  const tabs = [
    ['conversation', 'Conversation', MessageSquare, d.comments.length, unreadCount],
    ['details', 'Details', FileText],
    ['changes', 'Change requests', GitPullRequest, d.changeRequests.length, isDev ? pendingCR : 0],
    ['files', 'Files', Paperclip, d.attachments.length],
    ['timeline', 'Activity timeline', History, d.activity.length],
    ...(isDev ? [['notes', 'Private notes', Lock, d.notes?.length]] : []),
  ];
  const completionProof = d.attachments.filter((a) => a.context === 'completion');
  const archive = async () => { await api.patch(`/tickets/${t._id}`, { archived: !t.archived }); load(); };
  const restore = async () => { try { await api.post(`/tickets/${t._id}/restore`); load(); } catch (e) { setError(errMsg(e)); } };
  return (
    <div className="space-y-5 fade-in">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 muted hover:text-brand-600"><ArrowLeft size={18} /> Back</button>
      <div className="card overflow-hidden" style={{ borderTop: `6px solid ${s.hex}` }}>
        <div className="p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[15px] font-semibold muted">{t.ticketId}</span>
            <PriorityBadge priority={t.priority} />
            {t.archived && <span className="rounded-md bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-sm font-semibold">Archived</span>}
          </div>
          <h1 className="text-2xl sm:text-[2rem] font-extrabold tracking-tight leading-tight break-words">{t.title}</h1>
          <div className="flex flex-wrap items-center gap-3"><StatusBadge status={t.status} size="lg" /><span className="muted text-[15px]">since {ago(t.statusChangedAt)}</span></div>
          {t.deletedAt && (
            <div className="rounded-xl bg-red-50 dark:bg-red-500/10 text-red-800 dark:text-red-200 px-4 py-3 flex flex-wrap items-center gap-3">
              <Trash2 size={20} className="shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold">Deleted by {t.deletedBy?.name || 'someone'} {ago(t.deletedAt)}</p>
                {t.deleteReason && <p className="whitespace-pre-wrap">{t.deleteReason}</p>}
              </div>
              {isDev && <button className="btn-secondary" onClick={restore}><RotateCcw size={18} /> Restore task</button>}
            </div>
          )}
          {t.status === 'on_hold' && t.holdReason && (
            <div className="rounded-xl bg-sky-50 dark:bg-sky-400/10 text-sky-900 dark:text-sky-100 px-4 py-3 flex gap-2">
              <Info size={20} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{t.infoRequested ? (isDev ? 'Waiting for information from the client' : 'The developer needs information from you') : 'Why this is on hold'}</p>
                <p className="whitespace-pre-wrap">{t.holdReason}</p>
                {!isDev && t.infoRequested && <button className="link mt-1" onClick={() => setTab('conversation')}>Reply in the conversation →</button>}
              </div>
            </div>
          )}
          {t.status === 'completed' && (
            <div className="rounded-xl bg-green-50 dark:bg-green-500/10 text-green-900 dark:text-green-100 px-4 py-3">
              <p className="font-semibold flex items-center gap-2"><CheckCircle2 size={20} /> Completed {fmtDateTime(t.completedAt)}</p>
              {t.completionNote && <p className="mt-1 whitespace-pre-wrap">{t.completionNote}</p>}
              {completionProof.length > 0 && <div className="mt-2 space-y-1.5 text-slate-800 dark:text-slate-100">{completionProof.map((a) => <AttachmentChip key={a._id} a={a} />)}</div>}
            </div>
          )}
          <dl className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-2 text-[15px]">
            <div><dt className="text-[13px] font-bold uppercase muted">Project</dt><dd className="font-semibold"><Link className="link" to={`/projects/${t.project._id}`}>{t.project.name}</Link></dd></div>
            {isDev ? <div><dt className="text-[13px] font-bold uppercase muted">Client</dt><dd className="font-semibold">{t.client.name}</dd></div>
              : <div><dt className="text-[13px] font-bold uppercase muted">Developer</dt><dd className="font-semibold">{t.developer?.name || '—'}</dd></div>}
            <div><dt className="text-[13px] font-bold uppercase muted">Deadline</dt><dd className="font-semibold"><DeadlineText t={t} /></dd></div>
            <div><dt className="text-[13px] font-bold uppercase muted">Created</dt><dd className="font-semibold">{fmtDate(t.createdAt)}</dd></div>
            <div><dt className="text-[13px] font-bold uppercase muted">Last updated</dt><dd className="font-semibold">{ago(t.lastActivityAt)}</dd></div>
          </dl>
          {(t.linkedTicket || d.linkedFrom.length > 0) && (
            <div className="flex flex-wrap gap-2 text-sm">
              {t.linkedTicket && <Link to={`/tickets/${t.linkedTicket._id}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5"><Link2 size={14} /> Follows {t.linkedTicket.ticketId}</Link>}
              {d.linkedFrom.map((l) => <Link key={l._id} to={`/tickets/${l._id}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5"><Link2 size={14} /> Linked: {l.ticketId} · {STATUS[l.status].label}</Link>)}
            </div>
          )}
        </div>
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 px-5 sm:px-7 py-4 flex flex-wrap gap-2 items-center">
          {isDev ? (
            <>
              <DevStatusControl ticket={t} onDone={load} />
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                <button className="btn-secondary" onClick={() => setModal('edit')}><Pencil size={18} /> Edit</button>
                <button className="btn-secondary" onClick={() => setModal('linked')}><Link2 size={18} /> Linked ticket</button>
                {!t.deletedAt && <button className="btn-secondary" onClick={archive}>{t.archived ? <><ArchiveRestore size={18} /> Unarchive</> : <><Archive size={18} /> Archive</>}</button>}
                {!t.deletedAt && <button className="btn-secondary !text-red-600" onClick={() => setModal('delete')}><Trash2 size={18} /> Delete</button>}
              </div>
            </>
          ) : (
            <>
              <button className="btn-primary !min-h-[50px]" onClick={() => setModal('change')}><GitPullRequest size={19} /> Request changes</button>
              <button className="btn-secondary !min-h-[50px]" onClick={() => setModal('requirement')}><ListPlus size={19} /> Add requirement</button>
              <button className="btn-secondary !min-h-[50px]" onClick={() => setModal('upload')}><Upload size={19} /> Upload files</button>
              {t.status === 'not_started' && <button className="btn-secondary !min-h-[50px] !text-red-600 sm:ml-auto" onClick={() => setModal('delete')}><Trash2 size={19} /> Delete task</button>}
              <p className="w-full text-sm muted mt-1">Only your developer can change the status. You'll be notified whenever it changes.{t.status === 'not_started' ? ' You can delete this task until work starts.' : ''}</p>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="flex gap-1 overflow-x-auto px-3 pt-3 border-b border-slate-100 dark:border-slate-800" role="tablist">
          {tabs.map(([k, l, Icon, n, badge]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex items-center gap-2 whitespace-nowrap px-4 min-h-[48px] text-[15px] font-semibold border-b-2 -mb-px transition ${tab === k ? 'border-brand-600 text-brand-700 dark:text-white' : 'border-transparent muted hover:text-slate-800 dark:hover:text-white'}`}>
              <Icon size={18} />{l}{n > 0 && <span className="text-xs rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5">{n}</span>}{badge > 0 && <span className="text-xs rounded-full bg-red-600 text-white px-2 py-0.5">{badge} new</span>}
            </button>
          ))}
        </div>
        <div className="p-4 sm:p-6">
          {tab === 'conversation' && <Conversation ticket={t} comments={d.comments} isDev={isDev} me={user._id} onDone={load} />}
          {tab === 'details' && (
            <div className="space-y-6 max-w-3xl">
              <div><h3 className="font-bold text-lg mb-2">Description</h3><p className="whitespace-pre-wrap leading-relaxed text-[16px]">{t.description}</p></div>
              <div><h3 className="font-bold text-lg mb-2">Requirements</h3>{t.requirements ? <p className="whitespace-pre-wrap leading-relaxed text-[16px]">{t.requirements}</p> : <p className="muted">None specified.</p>}</div>
              {t.additionalNotes && <div><h3 className="font-bold text-lg mb-2">Additional notes</h3><p className="whitespace-pre-wrap leading-relaxed">{t.additionalNotes}</p></div>}
              <p className="text-sm muted">Additional requirements and change requests are kept separately, so the original request is never overwritten.</p>
            </div>
          )}
          {tab === 'changes' && <div className="space-y-4">{!isDev && <button className="btn-primary" onClick={() => setModal('change')}><GitPullRequest size={18} /> Request changes</button>}<ChangeRequests ticket={t} list={d.changeRequests} isDev={isDev} onDone={load} /></div>}
          {tab === 'files' && (
            <div className="space-y-3">
              <button className="btn-secondary" onClick={() => setModal('upload')}><Upload size={18} /> Upload files</button>
              {d.attachments.length ? <div className="grid md:grid-cols-2 gap-2">{d.attachments.map((a) => <AttachmentChip key={a._id} a={a} />)}</div> : <Empty icon={Paperclip} title="No files yet" />}
            </div>
          )}
          {tab === 'timeline' && <Timeline activity={d.activity} />}
          {tab === 'notes' && isDev && <Notes ticket={t} notes={d.notes} onDone={load} />}
        </div>
      </div>

      {isDev && <EditModal open={modal === 'edit'} onClose={() => setModal('')} ticket={t} onDone={load} />}
      <SimpleFormModal open={modal === 'change'} onClose={() => setModal('')} title="Request changes" label="What would you like changed?" hint="This is added to the ticket — the original request stays as it is." submitLabel="Submit change request"
        onSubmit={async (text, files) => { await api.post(`/tickets/${t._id}/change-requests`, toForm({ description: text }, files)); load(); setTab('changes'); }} />
      <SimpleFormModal open={modal === 'requirement'} onClose={() => setModal('')} title="Add a requirement" label="Additional requirement" submitLabel="Add requirement"
        onSubmit={async (text, files) => { await api.post(`/tickets/${t._id}/comments`, toForm({ message: text, kind: 'requirement' }, files)); load(); setTab('conversation'); }} />
      <UploadModal open={modal === 'upload'} onClose={() => setModal('')} ticket={t} isDev={isDev} onDone={load} />
      <DeleteModal open={modal === 'delete'} onClose={() => setModal('')} ticket={t} isDev={isDev} />
      {isDev && <LinkedModal open={modal === 'linked'} onClose={() => setModal('')} ticket={t} />}
    </div>
  );
}
