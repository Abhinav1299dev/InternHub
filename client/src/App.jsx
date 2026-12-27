import { Suspense, lazy } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { PortalLayout, PublicLayout } from './components/Layout.jsx';
import { useSession } from './components/session.jsx';
import { Login, Register } from './pages/Account.jsx';
import { Home } from './pages/Home.jsx';
import { Companies as Directory, Company } from './pages/Companies.jsx';
import { InternshipDetail, Internships } from './pages/Internships.jsx';
import { Matching, NotFound, Verify } from './pages/Public.jsx';

const from = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const Dashboard = from(() => import('./pages/Dashboard.jsx'), 'Dashboard');
const Applications = from(() => import('./pages/Applications.jsx'), 'Applications');
const ApplicationDetail = from(() => import('./pages/Applications.jsx'), 'ApplicationDetail');
const Profile = from(() => import('./pages/Profile.jsx'), 'Profile');
const Saved = from(() => import('./pages/Student.jsx'), 'Saved');
const Manage = from(() => import('./pages/Recruiter.jsx'), 'Manage');
const ManageOne = from(() => import('./pages/Recruiter.jsx'), 'ManageOne');
const EditInternship = from(() => import('./pages/Recruiter.jsx'), 'EditInternship');
const Students = from(() => import('./pages/Faculty.jsx'), 'Students');
const Companies = from(() => import('./pages/Admin.jsx'), 'Companies');
const People = from(() => import('./pages/Admin.jsx'), 'People');
const Activity = from(() => import('./pages/Admin.jsx'), 'Activity');

function Only({ roles }) {
  const { user } = useSession();
  const { pathname } = useLocation();
  if (user === undefined) return <div className="loading" role="status">Loading…</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Suspense fallback={<div className="loading" role="status">Loading…</div>}><Outlet /></Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="internships" element={<Internships />} />
        <Route path="internships/:id" element={<InternshipDetail />} />
        <Route path="companies" element={<Directory />} />
        <Route path="companies/:id" element={<Company />} />
        <Route path="how-matching-works" element={<Matching />} />
        <Route path="verify/:code?" element={<Verify />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route element={<Only />}>
        <Route element={<PortalLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="applications" element={<Applications />} />
          <Route path="applications/:id" element={<ApplicationDetail />} />
          <Route path="profile" element={<Profile />} />
          <Route element={<Only roles={['student']} />}><Route path="saved" element={<Saved />} /></Route>
          <Route element={<Only roles={['recruiter']} />}>
            <Route path="manage" element={<Manage />} />
            <Route path="manage/new" element={<EditInternship />} />
            <Route path="manage/:id" element={<ManageOne />} />
            <Route path="manage/:id/edit" element={<EditInternship />} />
          </Route>
          <Route element={<Only roles={['faculty']} />}><Route path="students" element={<Students />} /></Route>
          <Route element={<Only roles={['admin']} />}>
            <Route path="admin/companies" element={<Companies />} />
            <Route path="admin/users" element={<People />} />
            <Route path="admin/activity" element={<Activity />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
