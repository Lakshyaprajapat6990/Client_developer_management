import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Field, ErrorBox, Spinner } from '../../components/ui';
import { PasswordForm } from './Profile';

const REMINDER_FIELDS = [
  ['staleHours', 'Remind me about tickets with no updates after (hours)'],
  ['deadlineWarnHours', 'Warn me about deadlines within (hours)'],
  ['unreadClientHours', 'Remind me about unread client updates after (hours)'],
  ['clientInfoReminderHours', 'Remind the client about requested information after (hours)'],
  ['dailySummaryHour', 'Send my daily summary at (hour of day, 0–23)'],
  ['cronMinutes', 'Check for reminders every (minutes)'],
];
function ReminderSettings() {
  const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api.get('/settings/reminders').then((r) => setV(r.data.values)).catch((e) => setError(errMsg(e))); }, []);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setMsg('');
    try { const r = await api.put('/settings/reminders', v); setV(r.data.values); setMsg('Reminder settings saved.'); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  if (!v) return <ErrorBox error={error} />;
  return (
    <form onSubmit={submit} className="card p-6 space-y-4">
      <div><h2 className="h2">Automatic reminders</h2><p className="muted">Reminders skip completed and archived tickets, and each one is sent only once.</p></div>
      <div className="grid sm:grid-cols-2 gap-4">
        {REMINDER_FIELDS.map(([k, l]) => <Field key={k} label={l}><input type="number" className="input" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} /></Field>)}
      </div>
      <ErrorBox error={error} />{msg && <p className="text-green-700 dark:text-green-400 font-medium">{msg}</p>}
      <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save reminder settings</button>
    </form>
  );
}
export default function Settings() {
  const { user, setUser } = useAuth();
  const { dark, toggle } = useTheme();
  const isDev = user.role === 'developer';
  const setEmailPref = async (val) => { const r = await api.put('/auth/me', { preferences: { emailNotifications: val } }); setUser(r.data.user); };
  return (
    <div className="max-w-3xl space-y-5 fade-in">
      <h1 className="h1">Settings</h1>
      <div className="card p-6 space-y-5">
        <h2 className="h2">Appearance & notifications</h2>
        <div className="flex items-center justify-between gap-4">
          <div><p className="font-semibold">Theme</p><p className="muted">Currently {dark ? 'dark' : 'light'} mode</p></div>
          <button className="btn-secondary" onClick={toggle}>{dark ? <Sun size={18} /> : <Moon size={18} />} Switch to {dark ? 'light' : 'dark'}</button>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span><span className="block font-semibold">Email notifications</span><span className="muted">Save your preference — email delivery is not enabled on this server yet; in-app notifications always work.</span></span>
          <input type="checkbox" className="h-6 w-6 accent-brand-600 shrink-0" checked={!!user.preferences?.emailNotifications} onChange={(e) => setEmailPref(e.target.checked)} />
        </label>
      </div>
      {isDev && <ReminderSettings />}
      <PasswordForm />
    </div>
  );
}
