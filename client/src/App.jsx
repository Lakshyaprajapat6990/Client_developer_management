import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { RealtimeProvider } from './context/RealtimeContext';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';
import Login, { PortalChooser } from './pages/shared/Login';
import ClientDashboard from './pages/client/Dashboard';
import DevDashboard from './pages/developer/Dashboard';
import Tickets from './pages/shared/Tickets';
import NewTicket from './pages/shared/NewTicket';
import TicketDetail from './pages/shared/TicketDetail';
import Projects from './pages/shared/Projects';
import ProjectDetail from './pages/shared/ProjectDetail';
import Notifications from './pages/shared/Notifications';
import Profile from './pages/shared/Profile';
import Settings from './pages/shared/Settings';
import Clients from './pages/developer/Clients';
import Activity from './pages/developer/Activity';
import DailySummary from './pages/developer/DailySummary';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<PortalChooser />} />
        <Route path="/login/client" element={<Login portal="client" />} />
        <Route path="/login/developer" element={<Login portal="developer" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  const isDev = user.role === 'developer';
  return (
    <RealtimeProvider>
      <Routes>
        <Route path="/login/*" element={<Navigate to="/" replace />} />
        <Route element={<Layout />}>
          <Route index element={isDev ? <DevDashboard /> : <ClientDashboard />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="tickets/new" element={<NewTicket />} />
          <Route path="tickets/:id" element={<TicketDetail />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          {isDev && <Route path="clients" element={<Clients />} />}
          {isDev && <Route path="activity" element={<Activity />} />}
          {isDev && <Route path="summary" element={<DailySummary />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </RealtimeProvider>
  );
}
