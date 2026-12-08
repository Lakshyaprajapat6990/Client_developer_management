import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X, Loader2, Paperclip, Download, Eye, FileText, Upload, Inbox, ChevronLeft, ChevronRight, AlertTriangle, Circle, PlayCircle, PauseCircle, CheckCircle2 } from 'lucide-react';
import { STATUS, PRIORITY, bytes, fmtDateTime, ACCEPT, isOverdue, fmtDate } from '../utils/format';
import { downloadFile, fetchFileBlob, errMsg } from '../api/client';

const STATUS_ICON = { not_started: Circle, in_progress: PlayCircle, on_hold: PauseCircle, completed: CheckCircle2 };
export function StatusBadge({ status, size = 'md' }) {
  const s = STATUS[status]; if (!s) return null;
  const Icon = STATUS_ICON[status];
  const sz = size === 'lg' ? 'text-base px-4 py-2 gap-2' : size === 'sm' ? 'text-[13px] px-2.5 py-1 gap-1.5' : 'text-sm px-3 py-1.5 gap-1.5';
  return (
    <span className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset whitespace-nowrap ${s.badge} ${sz}`} title={`${s.color} — ${s.label}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} aria-hidden />
      <Icon size={size === 'lg' ? 18 : 15} className="hidden sm:block" aria-hidden />
      {s.label}
    </span>
  );
}
export function PriorityBadge({ priority }) {
  const p = PRIORITY[priority]; if (!p) return null;
  return <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[13px] font-semibold ${p.cls}`}>{p.label}</span>;
}
export function DeadlineText({ t }) {
  if (!t.deadline) return <span className="muted">No deadline</span>;
  const od = isOverdue(t);
  return <span className={od ? 'text-red-600 dark:text-red-400 font-semibold inline-flex items-center gap-1' : ''}>{od && <AlertTriangle size={15} />}{fmtDate(t.deadline)}{od && ' · Overdue'}</span>;
}
export function Spinner({ className = '' }) { return <Loader2 className={`animate-spin ${className}`} size={20} />; }
export function PageLoader() { return <div className="flex justify-center py-24 text-brand-600"><Spinner className="!w-8 !h-8" /></div>; }
export function ErrorBox({ error }) { return error ? <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 px-4 py-3 text-[15px]">{error}</div> : null; }
export function Empty({ icon: Icon = Inbox, title, children }) {
  return (
    <div className="text-center py-12 px-4">
      <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 grid place-items-center text-slate-400"><Icon size={24} /></div>
      <p className="font-semibold">{title}</p>
      {children && <div className="muted mt-1 text-[15px]">{children}</div>}
    </div>
  );
}
export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`relative card fade-in w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} max-h-[92vh] overflow-y-auto rounded-b-none sm:rounded-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
          <h2 className="h2">{title}</h2>
          <button className="btn-ghost !min-h-[40px] !px-2" onClick={onClose} aria-label="Close"><X size={22} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
export function Field({ label, hint, children, required }) {
  return (
    <label className="block">
      <span className="label">{label}{required && <span className="text-red-500"> *</span>}</span>
      {children}
      {hint && <span className="block text-[13px] muted mt-1">{hint}</span>}
    </label>
  );
}
export function FilePicker({ files, setFiles, label = 'Attach files' }) {
  const ref = useRef();
  const [drag, setDrag] = useState(false);
  const add = (list) => setFiles((f) => [...f, ...Array.from(list)].slice(0, 10));
  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        onClick={() => ref.current.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && ref.current.click()}
        className={`flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 cursor-pointer transition ${drag ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-slate-300 dark:border-slate-700 hover:border-brand-500'}`}
      >
        <Upload className="text-brand-600 shrink-0" size={22} />
        <div className="text-[15px]"><span className="font-semibold">{label}</span><span className="muted block text-[13px]">Images, PDF, Word, Excel or ZIP · tap or drop files</span></div>
        <input ref={ref} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm">
              <Paperclip size={15} className="shrink-0" /><span className="truncate flex-1">{f.name}</span><span className="muted">{bytes(f.size)}</span>
              <button type="button" className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
const previewable = (m) => ['image/png', 'image/jpeg', 'application/pdf'].includes(m);
export function AttachmentChip({ a }) {
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState('');
  const open = async () => { try { setPreview(await fetchFileBlob(a._id, true)); } catch (e) { setErr(errMsg(e)); } };
  return (
    <>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 bg-white dark:bg-slate-900">
        <div className="h-9 w-9 shrink-0 rounded-lg bg-brand-50 dark:bg-brand-500/10 grid place-items-center text-brand-600"><FileText size={18} /></div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{a.originalName}</p>
          <p className="text-[13px] muted truncate">{bytes(a.size)} · {a.uploadedBy?.name ? `${a.uploadedBy.name} · ` : ''}{fmtDateTime(a.createdAt)}{a.internal ? ' · Private' : ''}</p>
          {err && <p className="text-[13px] text-red-600">{err}</p>}
        </div>
        {previewable(a.mimeType) && <button className="btn-ghost !min-h-[40px] !px-2.5" onClick={open} aria-label={`Preview ${a.originalName}`}><Eye size={18} /></button>}
        <button className="btn-ghost !min-h-[40px] !px-2.5" onClick={() => downloadFile(a._id, a.originalName).catch((e) => setErr(errMsg(e)))} aria-label={`Download ${a.originalName}`}><Download size={18} /></button>
      </div>
      <Modal open={!!preview} onClose={() => { URL.revokeObjectURL(preview); setPreview(null); }} title={a.originalName} wide>
        {preview && (a.mimeType === 'application/pdf' ? <iframe src={preview} title={a.originalName} className="w-full h-[70vh] rounded-lg" /> : <img src={preview} alt={a.originalName} className="max-h-[70vh] mx-auto rounded-lg" />)}
      </Modal>
    </>
  );
}
export function StatCard({ label, value, status, icon: Icon, to, accent }) {
  const s = status && STATUS[status];
  const inner = (
    <div className={`card p-5 h-full transition hover:shadow-md hover:-translate-y-0.5 ${s ? s.soft : ''}`} style={s ? { borderLeft: `5px solid ${s.hex}` } : accent ? { borderLeft: `5px solid ${accent}` } : undefined}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-bold uppercase tracking-wide muted">{label}</p>
        {Icon && <Icon size={20} className={s ? s.text : 'text-slate-400'} />}
      </div>
      <p className="mt-2 text-4xl font-extrabold tracking-tight">{value ?? '—'}</p>
      {s && <p className={`mt-1 text-sm font-semibold ${s.text}`}>{s.color}</p>}
    </div>
  );
  return to ? <Link to={to} className="block">{inner}</Link> : inner;
}
export function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 py-4">
      <button className="btn-secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={18} /> Previous</button>
      <span className="muted text-[15px]">Page {page} of {pages}</span>
      <button className="btn-secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight size={18} /></button>
    </div>
  );
}
export function Section({ title, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3"><h2 className="h2">{title}</h2>{action}</div>
      <div className="px-2 pb-3">{children}</div>
    </section>
  );
}
export function TicketRow({ t, extra }) {
  return (
    <Link to={`/tickets/${t._id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
      <span className={`h-10 w-1.5 rounded-full shrink-0 ${STATUS[t.status]?.dot}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[16px] truncate">{t.title}</p>
        <p className="text-[13px] muted truncate">{t.ticketId}{t.project?.name ? ` · ${t.project.name}` : ''}{extra ? ` · ${extra}` : ''}</p>
      </div>
      <div className="hidden sm:block"><PriorityBadge priority={t.priority} /></div>
      <StatusBadge status={t.status} size="sm" />
    </Link>
  );
}
