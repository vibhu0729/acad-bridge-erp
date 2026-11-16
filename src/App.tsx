import { FormEvent, useEffect, useState } from 'react';
import {
  Activity, BookOpen, ChevronDown, Cpu, FileText, GraduationCap, LayoutDashboard,
  LogOut, Menu, MessageCircle, Search, Send, FolderOpen, Settings, ShieldCheck,
  Users, X, CalendarDays,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  AppView, DocumentRow, FileRequestRow, friendlyError, PblGroup, Profile, RequestRow, Role, roleLabels,
} from '@/lib/types';
import { UploadModal, RequestModal, CreateGroupModal, FileRequestModal } from '@/components/Modals';
import {
  ActivityView, Dashboard, Documents, FileRequests, Pbl, People, Requests, UsersView,
} from '@/components/Views';
import { SystemLab } from '@/components/SystemLab';
import { Timetable } from '@/components/Timetable';

const navItems: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'documents', label: 'Academic files', icon: FolderOpen },
  { id: 'requests', label: 'Requests', icon: Send },
  { id: 'filerequests', label: 'File requests', icon: FileText },
  { id: 'pbl', label: 'PBL interaction', icon: MessageCircle },
  { id: 'people', label: 'People', icon: Users },
  { id: 'lab', label: 'System Lab', icon: Cpu },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
];

function App() {
  const [session, setSession] = useState<{ user: { id: string; email?: string } } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [fileRequests, setFileRequests] = useState<FileRequestRow[]>([]);
  const [pblGroups, setPblGroups] = useState<PblGroup[]>([]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [view, setView] = useState<AppView>('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showFileRequest, setShowFileRequest] = useState(false);
  const [fulfillTarget, setFulfillTarget] = useState<FileRequestRow | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) { setSession(data.session ? { user: data.session.user } : null); setLoading(false); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ? { user: nextSession.user } : null);
      if (!nextSession) { setProfile(null); setDocuments([]); setRequests([]); setFileRequests([]); setPblGroups([]); setPeople([]); setUsers([]); }
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session) return;
    void loadWorkspace(session.user.id, session.user.email);
  }, [session]);

  useEffect(() => {
    if (profile?.approval !== 'pending' || !session) return;
    const timer = window.setInterval(() => void loadWorkspace(session.user.id, session.user.email), 15_000);
    return () => window.clearInterval(timer);
  }, [profile?.approval, session]);

  async function loadWorkspace(userId: string, userEmail?: string) {
    setLoading(true); setError('');
    const profileResult = await supabase.from('profiles').select('id, full_name, role, department, created_at, approval').eq('id', userId).maybeSingle();
    if (profileResult.error || !profileResult.data) { setError(friendlyError()); setLoading(false); return; }
    const nextProfile = { ...profileResult.data, email: userEmail } as Profile;
    setProfile(nextProfile);
    const [docsResult, requestsResult, fileReqResult, pblResult, peopleResult] = await Promise.all([
      supabase.from('documents').select('*').order('updated_at', { ascending: false }),
      supabase.from('document_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('file_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('pbl_groups').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, role, department, created_at, approval').order('full_name'),
    ]);
    if (docsResult.error || requestsResult.error) { setError(friendlyError()); setLoading(false); return; }
    setDocuments((docsResult.data ?? []) as DocumentRow[]);
    setRequests((requestsResult.data ?? []) as RequestRow[]);
    setFileRequests((fileReqResult.data ?? []) as FileRequestRow[]);
    setPblGroups((pblResult.data ?? []) as PblGroup[]);
    if (!peopleResult.error) {
      const peopleData = (peopleResult.data ?? []) as Profile[];
      setPeople(peopleData);
      if (nextProfile.role === 'admin') setUsers(peopleData);
    }
    setLoading(false);
  }

  async function signOut() { await supabase.auth.signOut(); }

  if (loading && !profile) return <div className="loading-screen"><div className="logo-mark"><GraduationCap size={20} /></div><span>Loading Acad Bridge...</span></div>;
  if (!session || !profile) return <AuthScreen />;
  if (profile.approval === 'pending') return <ApprovalScreen kind="pending" name={profile.full_name} onSignOut={signOut} />;
  if (profile.approval === 'denied') return <ApprovalScreen kind="denied" name={profile.full_name} onSignOut={signOut} />;

  const pendingRequests = requests.filter((item) => item.status !== 'resolved').length;
  const isStaff = profile.role !== 'student';
  const visibleNav = [
    ...navItems,
    ...(profile.role === 'admin' ? [{ id: 'users' as AppView, label: 'User management', icon: Users }, { id: 'activity' as AppView, label: 'Audit activity', icon: Activity }] : []),
  ];

  return (
    <div className="erp-shell">
      <aside className={mobileNav ? 'sidebar is-open' : 'sidebar'}>
        <div className="sidebar-brand">
          <span className="logo-mark"><GraduationCap size={19} /></span>
          <div><strong>acad<span>bridge</span></strong><small>Academic operations</small></div>
          <button className="close-nav" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>
        <div className="workspace-switcher">
          <span className="workspace-icon"><BookOpen size={17} /></span>
          <div><strong>Department workspace</strong><small>{profile.department.slice(0, 20)}</small></div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">Workspace</div>
        <nav>
          {visibleNav.map(({ id, label, icon: Icon }) => (
            <button className={view === id ? 'nav-item active' : 'nav-item'} key={id} onClick={() => { setView(id); setMobileNav(false); }}>
              <Icon size={18} /><span>{label}</span>
              {id === 'requests' && pendingRequests > 0 && <b className="nav-count">{pendingRequests}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-label">System</div>
          <button className="nav-item"><Settings size={18} /><span>Preferences</span></button>
          <div className="sidebar-status"><span className="online-dot" /> All systems operational</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="app-header">
          <button className="mobile-menu" onClick={() => setMobileNav(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Acad Bridge</span><b>/</b><strong>{visibleNav.find((item) => item.id === view)?.label}</strong></div>
          <div className="header-actions">
            <div className="header-search"><Search size={17} /><input placeholder="Search workspace" /></div>
            <div className="user-menu">
              <div className="avatar small-avatar">{(profile.full_name || profile.role).slice(0, 2).toUpperCase()}</div>
              <div className="user-copy"><strong>{profile.full_name || 'New user'}</strong><span>{roleLabels[profile.role]}</span></div>
              <button onClick={signOut} title="Sign out"><LogOut size={17} /></button>
            </div>
          </div>
        </header>

        <main className="workspace-main">
          {error && <div className="error-banner">{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          {toast && <div className="tt-toast">{toast}<button onClick={() => setToast('')}><X size={15} /></button></div>}
          {view === 'dashboard' && <Dashboard profile={profile} documents={documents} requests={requests} people={people} fileRequests={fileRequests} pblGroups={pblGroups} onNavigate={setView} onUpload={() => setShowUpload(true)} />}
          {view === 'documents' && <Documents documents={documents} profile={profile} people={people} onUpload={() => setShowUpload(true)} onRefresh={() => void loadWorkspace(profile.id, profile.email)} />}
          {view === 'requests' && <Requests requests={requests} documents={documents} profile={profile} onNew={() => setShowRequest(true)} onRefresh={() => void loadWorkspace(profile.id, profile.email)} />}
          {view === 'filerequests' && <FileRequests fileRequests={fileRequests} profile={profile} people={people} documents={documents} onNew={() => setShowFileRequest(true)} onRefresh={() => void loadWorkspace(profile.id, profile.email)} onFulfill={(fr) => setFulfillTarget(fr)} />}
          {view === 'pbl' && <Pbl profile={profile} onNew={() => setShowCreateGroup(true)} />}
          {view === 'people' && <People people={people} profile={profile} />}
          {view === 'lab' && <SystemLab profile={profile} documents={documents} requests={requests} fileRequests={fileRequests} onRefresh={() => void loadWorkspace(profile.id, profile.email)} />}
          {view === 'timetable' && <Timetable profile={profile} people={people} onToast={(msg) => setToast(msg)} />}
          {view === 'users' && profile.role === 'admin' && <UsersView users={users} onRefresh={() => void loadWorkspace(profile.id, profile.email)} />}
          {view === 'activity' && profile.role === 'admin' && <ActivityView />}
        </main>
      </div>

      {(showUpload || fulfillTarget) && (
        <UploadModal
          userId={profile.id}
          subtitle={fulfillTarget ? `Fulfills: ${fulfillTarget.title}` : undefined}
          onClose={() => { setShowUpload(false); setFulfillTarget(null); }}
          onSaved={async (docId?: string) => {
            setShowUpload(false);
            if (fulfillTarget && docId) {
              await supabase.from('file_requests').update({ status: 'fulfilled', fulfilled_doc_id: docId, updated_at: new Date().toISOString() }).eq('id', fulfillTarget.id);
              setFulfillTarget(null);
            }
            void loadWorkspace(profile.id, profile.email);
          }}
        />
      )}
      {showRequest && <RequestModal userId={profile.id} email={profile.email || ''} documents={documents} onClose={() => setShowRequest(false)} onSaved={() => { setShowRequest(false); void loadWorkspace(profile.id, profile.email); }} />}
      {showCreateGroup && <CreateGroupModal profile={profile} onClose={() => setShowCreateGroup(false)} onSaved={() => { setShowCreateGroup(false); void loadWorkspace(profile.id, profile.email); }} />}
      {showFileRequest && <FileRequestModal profile={profile} students={people} onClose={() => setShowFileRequest(false)} onSaved={() => { setShowFileRequest(false); void loadWorkspace(profile.id, profile.email); }} />}
    </div>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage('');
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, requested_role: role } } });
    if (result.error) {
      setMessage('We could not complete that request. Check your details and try again.');
    } else if (mode === 'signup') {
      setMessage('Your account request was sent. An administrator will review it shortly.');
      setMode('signin');
    }
    setBusy(false);
  }

  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="auth-brand"><span className="logo-mark"><GraduationCap size={20} /></span><strong>acad<span>bridge</span></strong></div>
        <div className="auth-visual-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> Academic operations platform</span>
          <h1>One workspace.<br /><em>Every contribution.</em></h1>
          <p>Students submit research papers, teachers review and guide — all in one shared department platform with the right access for every role.</p>
        </div>
        <div className="auth-visual-footer"><span>OSDBMS-V-2026-T062</span><span>Graphic Era · Dehradun</span></div>
      </div>
      <div className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><span className="logo-mark"><GraduationCap size={20} /></span><strong>acad<span>bridge</span></strong></div>
          <span className="auth-kicker">{mode === 'signin' ? 'Welcome back' : 'Create your workspace account'}</span>
          <h2>{mode === 'signin' ? 'Sign in to your workspace' : 'Join Acad Bridge'}</h2>
          <p className="auth-subtitle">{mode === 'signin' ? 'Use your student or teacher account to continue.' : 'Choose your role to get the right workspace experience.'}</p>
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <>
                <label>Full name<input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Aditi Sharma" /></label>
                <label>I am a...
                  <div className="role-selector">
                    <button type="button" className={role === 'student' ? 'role-option active student' : 'role-option'} onClick={() => setRole('student')}>
                      <GraduationCap size={20} />
                      <span><strong>Student</strong><small>Submit research papers & assignments</small></span>
                    </button>
                    <button type="button" className={role === 'teacher' ? 'role-option active teacher' : 'role-option'} onClick={() => setRole('teacher')}>
                      <BookOpen size={20} />
                      <span><strong>Teacher</strong><small>Review submissions & guide students</small></span>
                    </button>
                  </div>
                </label>
              </>
            )}
            <label>Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" /></label>
            <label>Password<input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>
            {message && <div className="auth-message">{message}</div>}
            <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'} <ChevronDown size={16} className="rotate-right" /></button>
          </form>
          {mode === 'signup' && <p className="auth-approval-note">New accounts are reviewed by an administrator before gaining workspace access.</p>}
          <button className="auth-switch" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); }}>
            {mode === 'signin' ? 'New to Acad Bridge? Create an account' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ApprovalScreen({ kind, name, onSignOut }: { kind: 'pending' | 'denied'; name: string; onSignOut: () => void }) {
  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="auth-brand"><span className="logo-mark"><GraduationCap size={20} /></span><strong>acad<span>bridge</span></strong></div>
        <div className="auth-visual-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> Account under review</span>
          <h1>{kind === 'pending' ? <em>Almost there.</em> : 'Access denied.'}</h1>
          <p>{kind === 'pending'
            ? 'Your account request has been sent to the administrator. You will get workspace access once it is approved.'
            : 'The administrator has not granted your account access to this workspace. Please contact them if you believe this is a mistake.'}</p>
        </div>
        <div className="auth-visual-footer"><span>OSDBMS-V-2026-T062</span><span>Graphic Era · Dehradun</span></div>
      </div>
      <div className="auth-panel">
        <div className="auth-panel-inner">
          <span className="auth-kicker">{kind === 'pending' ? 'Waiting for approval' : 'Request denied'}</span>
          <h2>{kind === 'pending' ? `Hello, ${name || 'there'}!` : 'Hello.'}</h2>
          <p className="auth-subtitle">{kind === 'pending'
            ? 'Your sign-up was successful. An administrator checks every new account before it can use the workspace.'
            : 'You can still sign out below, or contact the administrator to review this decision.'}</p>
          <div className={`approval-state ${kind}`}>
            <ShieldCheck size={18} />
            <span>{kind === 'pending' ? 'Approval pending — we will check this page again automatically.' : 'This account has been denied access.'}</span>
          </div>
          <button className="secondary-button approval-signout" onClick={onSignOut}><LogOut size={15} /> Sign out</button>
        </div>
      </div>
    </div>
  );
}

export default App;
