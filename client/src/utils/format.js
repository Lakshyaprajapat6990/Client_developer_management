export const STATUS = {
  not_started: { label: 'Not Started', color: 'Red', hex: '#DC2626', badge: 'bg-red-50 text-red-700 ring-red-600/25 dark:bg-red-500/10 dark:text-red-300', dot: 'bg-st-red', soft: 'bg-red-50 dark:bg-red-500/10', text: 'text-red-600 dark:text-red-400' },
  in_progress: { label: 'In Progress', color: 'Yellow', hex: '#EAB308', badge: 'bg-yellow-50 text-yellow-800 ring-yellow-500/30 dark:bg-yellow-500/10 dark:text-yellow-300', dot: 'bg-st-yellow', soft: 'bg-yellow-50 dark:bg-yellow-500/10', text: 'text-yellow-600 dark:text-yellow-400' },
  on_hold: { label: 'On Hold', color: 'Light Blue', hex: '#38BDF8', badge: 'bg-sky-50 text-sky-800 ring-sky-400/40 dark:bg-sky-400/10 dark:text-sky-300', dot: 'bg-st-blue', soft: 'bg-sky-50 dark:bg-sky-400/10', text: 'text-sky-600 dark:text-sky-400' },
  completed: { label: 'Completed', color: 'Green', hex: '#22C55E', badge: 'bg-green-50 text-green-700 ring-green-600/25 dark:bg-green-500/10 dark:text-green-300', dot: 'bg-st-green', soft: 'bg-green-50 dark:bg-green-500/10', text: 'text-green-600 dark:text-green-400' },
};
export const STATUS_KEYS = Object.keys(STATUS);
export const PRIORITY = {
  low: { label: 'Low', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  medium: { label: 'Medium', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300' },
  high: { label: 'High', cls: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300' },
  urgent: { label: 'Urgent', cls: 'bg-rose-600 text-white' },
};
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
export const ago = (d) => {
  if (!d) return '—';
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(d);
};
export const bytes = (n = 0) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const isOverdue = (t) => t.deadline && t.status !== 'completed' && new Date(t.deadline) < new Date();
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const ACCEPT = '.jpg,.jpeg,.png,.pdf,.doc,.docx,.xls,.xlsx,.zip';
