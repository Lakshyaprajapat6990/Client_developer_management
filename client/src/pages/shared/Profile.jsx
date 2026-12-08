import { useState } from 'react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Field, ErrorBox, Spinner } from '../../components/ui';

export function PasswordForm() {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError(''); setMsg('');
    if (f.newPassword !== f.confirm) return setError('New passwords do not match');
    setBusy(true);
    try { await api.put('/auth/password', f); setMsg('Password changed.'); setF({ currentPassword: '', newPassword: '', confirm: '' }); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="card p-6 space-y-4">
      <h2 className="h2">Change password</h2>
      <Field label="Current password" required><input type="password" autoComplete="current-password" className="input" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} required /></Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="New password" hint="At least 8 characters" required><input type="password" autoComplete="new-password" minLength={8} className="input" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} required /></Field>
        <Field label="Confirm new password" required><input type="password" autoComplete="new-password" className="input" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} required /></Field>
      </div>
      <ErrorBox error={error} />{msg && <p className="text-green-700 dark:text-green-400 font-medium">{msg}</p>}
      <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Update password</button>
    </form>
  );
}
export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user.name, company: user.company || '', phone: user.phone || '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setMsg('');
    try { const r = await api.put('/auth/me', f); setUser(r.data.user); setMsg('Profile saved.'); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-2xl space-y-5 fade-in">
      <h1 className="h1">Profile</h1>
      <form onSubmit={submit} className="card p-6 space-y-4">
        <div className="flex items-center gap-4">
          <span className="h-16 w-16 rounded-2xl bg-brand-600 text-white grid place-items-center text-2xl font-black">{user.name[0]}</span>
          <div><p className="font-bold text-lg">{user.email}</p><p className="muted capitalize">{user.role} account</p></div>
        </div>
        <Field label="Full name" required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Company"><input className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
          <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <ErrorBox error={error} />{msg && <p className="text-green-700 dark:text-green-400 font-medium">{msg}</p>}
        <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save profile</button>
      </form>
      <PasswordForm />
    </div>
  );
}
