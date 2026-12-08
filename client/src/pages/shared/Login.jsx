import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, Code2, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../api/client';
import { ErrorBox, Spinner } from '../../components/ui';
import { STATUS } from '../../utils/format';

function Shell({ children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-500 text-white">
        <div className="flex items-center gap-2.5"><span className="h-10 w-10 rounded-xl bg-white/15 grid place-items-center font-black">W</span><span className="text-xl font-extrabold">Workflow Hub</span></div>
        <div>
          <h1 className="text-4xl font-extrabold leading-tight">Every task, update and change request — in one place.</h1>
          <p className="mt-4 text-lg text-white/80">Nothing gets forgotten. Always know what has been received, what is in progress, what is blocked and what is done.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 max-w-md">
            {Object.entries(STATUS).map(([k, s]) => (
              <div key={k} className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2.5"><span className="h-3.5 w-3.5 rounded-full" style={{ background: s.hex }} /><span className="font-semibold">{s.label}</span></div>
            ))}
          </div>
        </div>
        <p className="text-white/60 text-sm">Secure client & developer portal</p>
      </div>
      <div className="flex items-center justify-center p-6">{children}</div>
    </div>
  );
}
export function PortalChooser() {
  return (
    <Shell>
      <div className="w-full max-w-md fade-in">
        <h1 className="h1">Welcome to Workflow Hub</h1>
        <p className="muted mt-2 text-lg">Choose how you want to sign in.</p>
        <div className="mt-8 space-y-3">
          {[{ to: '/login/client', icon: Briefcase, t: 'Client Login', d: 'Create tasks, share updates and track progress' }, { to: '/login/developer', icon: Code2, t: 'Developer Login', d: 'Manage tickets, statuses and client updates' }].map((o) => (
            <Link key={o.to} to={o.to} className="card p-5 flex items-center gap-4 hover:border-brand-500 hover:shadow-md transition group">
              <span className="h-12 w-12 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 grid place-items-center"><o.icon size={24} /></span>
              <span className="flex-1"><span className="block font-bold text-lg">{o.t}</span><span className="muted">{o.d}</span></span>
              <ArrowRight className="text-slate-400 group-hover:text-brand-600 transition" />
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}
export default function Login({ portal }) {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await login(email, password, portal); nav('/'); } catch (e2) { setError(errMsg(e2)); } finally { setBusy(false); }
  };
  const isDev = portal === 'developer';
  return (
    <Shell>
      <form onSubmit={submit} className="w-full max-w-md fade-in space-y-5">
        <Link to="/login" className="inline-flex items-center gap-1 muted hover:text-brand-600"><ArrowLeft size={18} /> Back</Link>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-100 px-3 py-1 text-sm font-semibold">{isDev ? <Code2 size={16} /> : <Briefcase size={16} />}{isDev ? 'Developer portal' : 'Client portal'}</span>
          <h1 className="h1 mt-3">{isDev ? 'Developer sign in' : 'Client sign in'}</h1>
          <p className="muted mt-1 text-lg">{isDev ? 'Your control center for every client task.' : 'Track your tasks and talk to your developer.'}</p>
        </div>
        <label className="block"><span className="label">Email</span><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="block"><span className="label">Password</span><input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <ErrorBox error={error} />
        <button className="btn-primary w-full !min-h-[50px] text-base" disabled={busy}>{busy && <Spinner />}Sign in</button>
      </form>
    </Shell>
  );
}
