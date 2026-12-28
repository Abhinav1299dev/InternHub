import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { ago, initials } from '../utils/format.js';
import { Icon } from './Icon.jsx';
import { useSession } from './session.jsx';
import { useDismiss } from './ui.jsx';

export const NAV = {
  student: [['/dashboard', 'Overview'], ['/internships', 'Find internships'], ['/applications', 'My applications'], ['/saved', 'Saved'], ['/profile', 'Profile and résumé']],
  recruiter: [['/dashboard', 'Overview'], ['/manage', 'Internships'], ['/applications', 'Applicants'], ['/profile', 'Company profile']],
  faculty: [['/dashboard', 'Overview'], ['/applications', 'Approvals and applications'], ['/students', 'Students'], ['/profile', 'Profile']],
  admin: [['/dashboard', 'Overview'], ['/admin/companies', 'Companies'], ['/admin/users', 'People'], ['/applications', 'Applications'], ['/admin/activity', 'Activity log'], ['/profile', 'Profile']],
};
const PORTAL = { student: 'Student', recruiter: 'Recruiter', faculty: 'Faculty', admin: 'Placement office' };

export function Brand() {
  return <Link to="/" className="brand"><img src="/icon.svg" alt="" width="28" height="28" />InternHub</Link>;
}

function Bell() {
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const box = useDismiss(open, useCallback(() => setOpen(false), []));
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const load = () => document.visibilityState === 'visible' && api.get('/notifications').then(setData, () => {});
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [pathname]);

  const toggle = () => {
    if (!open && data.unread) api.post('/notifications/read').then(() => setData((d) => ({ ...d, unread: 0 })), () => {});
    setOpen(!open);
  };
  return (
    <div className="menu" ref={box}>
      <button className="icon-btn" aria-expanded={open} aria-label={`Notifications, ${data.unread} unread`} onClick={toggle}><Icon name="bell" size={22} />{data.unread > 0 && <b>{data.unread}</b>}</button>
      {open && (
        <div className="menu-list wide-list">
          <h2>Notifications</h2>
          {data.notifications.length === 0 && <p>Nothing yet. Changes to your applications will show up here.</p>}
          <ul>{data.notifications.map((n) => (
            <li key={n.id} className={n.read_at ? '' : 'new'}>
              <button onClick={() => { setOpen(false); if (n.link) navigate(n.link); }}>{n.title}<span>{ago(n.created_at)}</span></button>
            </li>
          ))}</ul>
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const { user, logout } = useSession();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const box = useDismiss(open, close);
  const navigate = useNavigate();
  return (
    <div className="menu" ref={box}>
      <button className="account-btn" aria-expanded={open} aria-label={`Account menu for ${user.full_name}`} onClick={() => setOpen(!open)}><span className="avatar">{initials(user.full_name)}</span><Icon name="down" size={16} /></button>
      {open && (
        <div className="menu-list">
          <p><strong>{user.full_name}</strong><span>{user.email}</span></p>
          <ul>
            {NAV[user.role].filter(([to]) => to !== '/internships').map(([to, label]) => <li key={to}><Link to={to} onClick={close}>{label}</Link></li>)}
            <li className="apart"><button onClick={async () => { await logout(); navigate('/'); }}>Log out</button></li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { user, meta } = useSession();
  return (
    <header className="top">
      {meta.demo && <p className="demo-note">This is a demo. The people and companies are made up, so please do not enter real details.</p>}
      <div className="top-in">
        <Brand />
        <nav aria-label="Main">
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
          <NavLink to="/internships">Internships</NavLink>
          <NavLink to="/companies">Companies</NavLink>
          <NavLink to="/verify">Verify an NOC</NavLink>
        </nav>
        <div className="top-end">
          {user ? <><Bell /><AccountMenu /></> : user === null && (
            <>
              <Link className="btn plain" to="/login">Log in</Link>
              <Link className="btn" to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

const FOOT = [
  ['Students', [['/internships', 'Search internships'], ['/companies', 'Browse companies'], ['/how-matching-works', 'How matching works'], ['/register', 'Create an account']]],
  ['Companies', [['/register?as=recruiter', 'Post an internship'], ['/login', 'Recruiter login']]],
  ['Colleges', [['/verify', 'Verify an NOC'], ['/login', 'Faculty login']]],
];

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-in">
        <div className="foot-about"><Brand /><p>Internships, applications and college approval in one place.</p></div>
        {FOOT.map(([title, links]) => (
          <nav key={title} aria-label={title}><h2>{title}</h2><ul>{links.map(([to, label]) => <li key={label}><Link to={to}>{label}</Link></li>)}</ul></nav>
        ))}
        <p className="foot-note">First built by a team of five for Smart India Hackathon 2025. The companies and people shown here are made up.</p>
      </div>
    </footer>
  );
}

function Scroll() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function PublicLayout() {
  return <><Scroll /><a className="skip" href="#main">Skip to content</a><Header /><main id="main"><Outlet /></main><Footer /></>;
}

export function PortalLayout() {
  const { user } = useSession();
  return (
    <>
      <Scroll /><a className="skip" href="#main">Skip to content</a>
      <Header />
      <div className="portal">
        <aside>
          <p className="who"><strong>{user.full_name}</strong><span>{PORTAL[user.role]}</span></p>
          <nav aria-label={`${PORTAL[user.role]} menu`}>{NAV[user.role].map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>
        </aside>
        <main id="main"><Outlet /></main>
      </div>
    </>
  );
}
