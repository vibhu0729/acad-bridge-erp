import { FormEvent, useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Role = 'student' | 'teacher' | 'admin';
type Profile = { id: string; full_name: string; role: Role; department: string };
type DocumentRow = { id: string; owner_id: string; title: string; description: string; file_path: string; file_type: string; file_size: number; status: string; version: number; created_at: string; updated_at: string };
type RequestRow = { id: string; requester_id: string; document_id: string | null; subject: string; details: string; priority: string; status: string; created_at: string; };

type AppView = 'dashboard' | 'documents' | 'requests' | 'users' | 'activity';

const navItems: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'documents', label: 'Academic files', icon: FolderOpen },
  { id: 'requests', label: 'Requests', icon: Send },
];

const roleLabels: Record<Role, string> = { student: 'Student', teacher: 'Teacher', admin: 'Administrator' };
const roleColors: Record<Role, string> = { student: 'role-student', teacher: 'role-teacher', admin: 'role-admin' };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function friendlyError() { return 'Something went wrong. Please try again.'; }

function App() {
  const [session, setSession] = useState<{ user: { id: string; email?: string } } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [view, setView] = useState<AppView>('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) { setSession(data.session ? { user: data.session.user } : null); setLoading(false); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ? { user: nextSession.user } : null);
      if (!nextSession) { setProfile(null); setDocuments([]); setRequests([]); }
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session) return;
    void loadWorkspace(session.user.id);
  }, [session]);

  async function loadWorkspace(userId: string) {
    setLoading(true); setError('');
    const profileResult = await supabase.from('profiles').select('id, full_name, role, department').eq('id', userId).maybeSingle();
    if (profileResult.error || !profileResult.data) { setError(friendlyError()); setLoading(false); return; }
    const nextProfile = profileResult.data as Profile;
    setProfile(nextProfile);
    const [docsResult, requestsResult] = await Promise.all([
      supabase.from('documents').select('*').order('updated_at', { ascending: false }),
      supabase.from('document_requests').select('*').order('created_at', { ascending: false }),
    ]);
    if (docsResult.error || requestsResult.error) { setError(friendlyError()); setLoading(false); return; }
    setDocuments((docsResult.data ?? []) as DocumentRow[]);
    setRequests((requestsResult.data ?? []) as RequestRow[]);
    if (nextProfile.role === 'admin') {
      const userResult = await supabase.from('profiles').select('id, full_name, role, department').order('full_name');
      if (!userResult.error) setUsers((userResult.data ?? []) as Profile[]);
    }
    setLoading(false);
  }

  async function signOut() { await supabase.auth.signOut(); }

  if (loading && !profile) return <div className="loading-screen"><div className="logo-mark"><GraduationCap size={20} /></div><span>Loading Acad Bridge...</span></div>;
  if (!session || !profile) return <AuthScreen />;

  const pendingRequests = requests.filter((item) => item.status !== 'resolved').length;
  const isStaff = profile.role !== 'student';
  const visibleNav = isStaff ? [...navItems, ...(profile.role === 'admin' ? [{ id: 'users' as AppView, label: 'User management', icon: Users }, { id: 'activity' as AppView, label: 'Audit activity', icon: Activity }] : [])] : navItems;

  return (
    <div className="erp-shell">
      <aside className={mobileNav ? 'sidebar is-open' : 'sidebar'}>
        <div className="sidebar-brand"><span className="logo-mark"><GraduationCap size={19} /></span><div><strong>acad<span>bridge</span></strong><small>Academic operations</small></div><button className="close-nav" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
        <div className="workspace-switcher"><span className="workspace-icon"><BookOpen size={17} /></span><div><strong>Department workspace</strong><small>CSE · 2026 / 27</small></div><ChevronDown size={15} /></div>
        <div className="nav-label">Workspace</div>
        <nav>{visibleNav.map(({ id, label, icon: Icon }) => <button className={view === id ? 'nav-item active' : 'nav-item'} key={id} onClick={() => { setView(id); setMobileNav(false); }}><Icon size={18} /><span>{label}</span>{id === 'requests' && pendingRequests > 0 && <b className="nav-count">{pendingRequests}</b>}</button>)}</nav>
        <div className="sidebar-bottom"><div className="nav-label">System</div><button className="nav-item"><Settings size={18} /><span>Preferences</span></button><div className="sidebar-status"><span className="online-dot" /> All systems operational</div></div>
      </aside>
      <div className="main-area">
        <header className="app-header"><button className="mobile-menu" onClick={() => setMobileNav(true)}><Menu size={21} /></button><div className="breadcrumb"><span>Acad Bridge</span><b>/</b><strong>{visibleNav.find((item) => item.id === view)?.label}</strong></div><div className="header-actions"><div className="header-search"><Search size={17} /><input placeholder="Search workspace" /></div><div className="user-menu"><div className="avatar small-avatar">{(profile.full_name || profile.role).slice(0, 2).toUpperCase()}</div><div className="user-copy"><strong>{profile.full_name || 'New user'}</strong><span>{roleLabels[profile.role]}</span></div><button onClick={signOut} title="Sign out"><LogOut size={17} /></button></div></div></header>
        <main className="workspace-main">
          {error && <div className="error-banner">{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          {view === 'dashboard' && <Dashboard profile={profile} documents={documents} requests={requests} onNavigate={setView} onUpload={() => setShowUpload(true)} />}
          {view === 'documents' && <Documents documents={documents} profile={profile} onUpload={() => setShowUpload(true)} onRefresh={() => loadWorkspace(profile.id)} />}
          {view === 'requests' && <Requests requests={requests} documents={documents} profile={profile} onNew={() => setShowRequest(true)} onRefresh={() => loadWorkspace(profile.id)} />}
          {view === 'users' && profile.role === 'admin' && <UsersView users={users} onRefresh={() => loadWorkspace(profile.id)} />}
          {view === 'activity' && profile.role === 'admin' && <ActivityView />}
        </main>
      </div>
      {showUpload && <UploadModal userId={profile.id} onClose={() => setShowUpload(false)} onSaved={() => { setShowUpload(false); void loadWorkspace(profile.id); }} />}
      {showRequest && <RequestModal userId={profile.id} documents={documents} onClose={() => setShowRequest(false)} onSaved={() => { setShowRequest(false); void loadWorkspace(profile.id); }} />}
    </div>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setMessage(''); const result = mode === 'signin' ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } }); if (result.error) setMessage('We could not complete that request. Check your details and try again.'); else if (mode === 'signup') setMessage('Your account is ready. You can now sign in.'); setBusy(false); }
  return <div className="auth-shell"><div className="auth-visual"><div className="auth-brand"><span className="logo-mark"><GraduationCap size={20} /></span><strong>acad<span>bridge</span></strong></div><div className="auth-visual-copy"><span className="eyebrow"><span className="eyebrow-dot" /> Academic operations platform</span><h1>One workspace.<br /><em>Every contribution.</em></h1><p>Manage academic files, requests and collaboration across your department — with the right access for every role.</p></div><div className="auth-visual-footer"><span>OSDBMS-V-2026-T062</span><span>Graphic Era · Dehradun</span></div></div><div className="auth-panel"><div className="auth-panel-inner"><div className="auth-mobile-brand"><span className="logo-mark"><GraduationCap size={20} /></span><strong>acad<span>bridge</span></strong></div><span className="auth-kicker">{mode === 'signin' ? 'Welcome back' : 'Create your workspace account'}</span><h2>{mode === 'signin' ? 'Sign in to your workspace' : 'Join Acad Bridge'}</h2><p className="auth-subtitle">{mode === 'signin' ? 'Use your department account to continue.' : 'New accounts start with Student access. An administrator can update roles.'}</p><form onSubmit={submit}>{mode === 'signup' && <label>Full name<input required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Aditi Sharma" /></label>}<label>Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@university.edu" /></label><label>Password<input required minLength={6} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>{message && <div className="auth-message">{message}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'} <ChevronDown size={16} className="rotate-right" /></button></form><button className="auth-switch" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); }}>{mode === 'signin' ? 'New to Acad Bridge? Create an account' : 'Already have an account? Sign in'}</button></div></div></div>;
}

function Dashboard({ profile, documents, requests, onNavigate, onUpload, }: { profile: Profile; documents: DocumentRow[]; requests: RequestRow[]; onNavigate: (view: AppView) => void; onUpload: () => void }) {
  const recentDocs = documents.slice(0, 4); const openRequests = requests.filter((item) => item.status !== 'resolved');
  return <><div className="page-heading"><div><span className="page-kicker">{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span><h1>Good morning, {profile.full_name?.split(' ')[0] || 'there'}.</h1><p>Here is what's moving across your academic workspace.</p></div><button className="primary-button" onClick={onUpload}><Plus size={18} /> Upload a file</button></div><div className="metric-grid"><Metric icon={FileText} label="Total files" value={documents.length.toString()} note="in your workspace" /><Metric icon={Clock3} label="Open requests" value={openRequests.length.toString()} note="need attention" accent /><Metric icon={CheckCircle2} label="Approved files" value={documents.filter((doc) => doc.status === 'approved').length.toString()} note="ready to use" /><Metric icon={ShieldCheck} label="Your access" value={roleLabels[profile.role]} note="role verified" /></div><div className="dashboard-grid"><section className="panel recent-panel"><div className="panel-heading"><div><span className="panel-kicker">Workspace activity</span><h2>Recent academic files</h2></div><button className="link-button" onClick={() => onNavigate('documents')}>View all <ArrowDownToLine size={15} className="rotate-up" /></button></div>{recentDocs.length === 0 ? <EmptyState icon={FolderOpen} title="Your workspace is empty" text="Upload your first academic file to get started." action="Upload a file" onClick={onUpload} /> : <div className="file-list">{recentDocs.map((doc) => <FileRow key={doc.id} doc={doc} />)}</div>}</section><section className="panel request-panel"><div className="panel-heading"><div><span className="panel-kicker">Queue</span><h2>Requests needing you</h2></div><button className="link-button" onClick={() => onNavigate('requests')}>Manage <ArrowDownToLine size={15} className="rotate-up" /></button></div>{openRequests.length === 0 ? <EmptyState icon={CheckCircle2} title="All caught up" text="There are no open requests right now." /> : <div className="mini-request-list">{openRequests.slice(0, 3).map((item) => <div className="mini-request" key={item.id}><span className={`priority-dot priority-${item.priority}`} /><div><strong>{item.subject}</strong><small>{formatDate(item.created_at)} · {item.status.replace('_', ' ')}</small></div><MoreHorizontal size={17} /></div>)}</div>}</section></div><section className="quick-section"><div><span className="panel-kicker">Quick actions</span><h2>Keep work moving</h2></div><div className="quick-grid"><button onClick={onUpload}><span className="quick-icon peach"><Upload size={19} /></span><span><strong>Upload academic file</strong><small>Add an assignment, note or resource</small></span><ChevronDown size={17} className="rotate-right" /></button><button onClick={() => onNavigate('requests')}><span className="quick-icon blue"><Send size={19} /></span><span><strong>Review requests</strong><small>Check updates from your workspace</small></span><ChevronDown size={17} className="rotate-right" /></button></div></section></>;
}

function Metric({ icon: Icon, label, value, note, accent }: { icon: typeof FileText; label: string; value: string; note: string; accent?: boolean }) { return <div className={accent ? 'metric accent' : 'metric'}><div className="metric-icon"><Icon size={18} /></div><span>{label}</span><strong>{value}</strong><small>{note}</small></div>; }
function FileRow({ doc }: { doc: DocumentRow }) { return <div className="file-row"><div className="file-icon"><FileText size={18} /></div><div className="file-info"><strong>{doc.title}</strong><span>{formatBytes(doc.file_size)} · Version {doc.version} · Updated {formatDate(doc.updated_at)}</span></div><span className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</span><MoreHorizontal size={18} className="muted-icon" /></div>; }
function EmptyState({ icon: Icon, title, text, action, onClick }: { icon: typeof FolderOpen; title: string; text: string; action?: string; onClick?: () => void }) { return <div className="empty-state"><Icon size={25} /><strong>{title}</strong><p>{text}</p>{action && onClick && <button className="secondary-button" onClick={onClick}>{action}</button>}</div>; }

function Documents({ documents, profile, onUpload, onRefresh }: { documents: DocumentRow[]; profile: Profile; onUpload: () => void; onRefresh: () => void }) { const [query, setQuery] = useState(''); const filtered = documents.filter((doc) => doc.title.toLowerCase().includes(query.toLowerCase())); async function download(doc: DocumentRow) { const { data } = await supabase.storage.from('academic-files').createSignedUrl(doc.file_path, 60); if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer'); } return <><div className="page-heading"><div><span className="page-kicker">File management</span><h1>Academic files</h1><p>Upload, organize and share the work your department depends on.</p></div><button className="primary-button" onClick={onUpload}><Plus size={18} /> Upload a file</button></div><div className="toolbar"><div className="table-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by file name" /></div><div className="filter-pills"><button className="filter-active">All files</button><button>My uploads</button><button>Recently updated</button></div></div><section className="panel table-panel"><div className="table-head"><span>File</span><span>Owner</span><span>Status</span><span>Updated</span><span /></div>{filtered.length === 0 ? <EmptyState icon={FolderOpen} title="No files found" text={query ? 'Try a different search.' : 'Upload a file to populate your workspace.'} action={!query ? 'Upload a file' : undefined} onClick={onUpload} /> : filtered.map((doc) => <div className="table-row" key={doc.id}><div className="table-file"><div className="file-icon"><FileText size={17} /></div><div><strong>{doc.title}</strong><span>{doc.file_type.split('/').pop()?.toUpperCase()} · {formatBytes(doc.file_size)} · v{doc.version}</span></div></div><span>{doc.owner_id === profile.id ? 'You' : 'Department'}</span><span className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</span><span>{formatDate(doc.updated_at)}</span><button className="icon-button" onClick={() => void download(doc)} title="Download"><ArrowDownToLine size={17} /></button></div>)}</section><p className="table-footnote"><ShieldCheck size={14} /> Files are private and access is controlled by your role.</p><button className="hidden-refresh" onClick={onRefresh} aria-label="Refresh files">Refresh</button></>; }

function Requests({ requests, documents, profile, onNew, onRefresh }: { requests: RequestRow[]; documents: DocumentRow[]; profile: Profile; onNew: () => void; onRefresh: () => void }) { const isStaff = profile.role !== 'student'; async function resolve(id: string) { const { error } = await supabase.from('document_requests').update({ status: 'resolved' }).eq('id', id); if (!error) onRefresh(); } return <><div className="page-heading"><div><span className="page-kicker">Workflow queue</span><h1>Requests</h1><p>{isStaff ? 'Review and move academic requests through the department.' : 'Track your academic requests and their progress.'}</p></div><button className="primary-button" onClick={onNew}><Plus size={18} /> New request</button></div><section className="panel request-table-panel"><div className="request-table-head"><span>Request</span><span>Priority</span><span>Status</span><span>Created</span><span /></div>{requests.length === 0 ? <EmptyState icon={Send} title="No requests yet" text="Create a request when you need help with a file or workflow." action="Create request" onClick={onNew} /> : requests.map((request) => <div className="request-table-row" key={request.id}><div className="request-title"><span className={`priority-dot priority-${request.priority}`} /><div><strong>{request.subject}</strong><small>{request.details || 'No additional details'}{request.document_id ? ` · ${documents.find((doc) => doc.id === request.document_id)?.title || 'Linked file'}` : ''}</small></div></div><span className={`priority-text priority-${request.priority}`}>{request.priority}</span><span className={`status-badge status-${request.status}`}>{request.status.replace('_', ' ')}</span><span>{formatDate(request.created_at)}</span>{isStaff && request.status !== 'resolved' ? <button className="resolve-button" onClick={() => void resolve(request.id)}>Resolve</button> : <span />}</div>)}</section></>; }

function UsersView({ users, onRefresh }: { users: Profile[]; onRefresh: () => void }) { async function changeRole(user: Profile, role: Role) { const { error } = await supabase.rpc('set_profile_role', { p_user_id: user.id, p_role: role }); if (!error) onRefresh(); } return <><div className="page-heading"><div><span className="page-kicker">Administration</span><h1>User management</h1><p>Manage access levels across the department workspace.</p></div><div className="admin-count"><Users size={17} /> {users.length} accounts</div></div><section className="panel table-panel"><div className="table-head user-head"><span>User</span><span>Department</span><span>Role</span><span>Joined</span><span /></div>{users.map((user) => <div className="table-row user-row" key={user.id}><div className="table-file"><div className="avatar user-avatar">{(user.full_name || 'NA').slice(0, 2).toUpperCase()}</div><div><strong>{user.full_name || 'Unnamed user'}</strong><span>Account ID · {user.id.slice(0, 8)}</span></div></div><span>{user.department}</span><select value={user.role} onChange={(event) => void changeRole(user, event.target.value as Role)} className={`role-select ${roleColors[user.role]}`}><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Administrator</option></select><span>Active</span><span /></div>)}</section></>; }
function ActivityView() { const [logs, setLogs] = useState<{ id: string; action: string; entity_type: string; created_at: string }[]>([]); useEffect(() => { supabase.from('audit_logs').select('id, action, entity_type, created_at').order('created_at', { ascending: false }).limit(30).then(({ data }) => setLogs(data ?? [])); }, []); return <><div className="page-heading"><div><span className="page-kicker">Administration</span><h1>Audit activity</h1><p>A transparent record of important workspace actions.</p></div></div><section className="panel activity-panel">{logs.length === 0 ? <EmptyState icon={Activity} title="No activity recorded" text="Activity will appear here as actions are logged." /> : logs.map((log) => <div className="activity-row" key={log.id}><span className="activity-icon"><Activity size={16} /></span><div><strong>{log.action}</strong><span>{log.entity_type} · {formatDate(log.created_at)}</span></div></div>)}</section></>; }

function UploadModal({ userId, onClose, onSaved }: { userId: string; onClose: () => void; onSaved: () => void }) { const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); async function submit(event: FormEvent) { event.preventDefault(); if (!file || file.size > 10485760) { setError('Choose a file up to 10 MB.'); return; } setBusy(true); setError(''); const extension = file.name.split('.').pop()?.toLowerCase() || 'file'; const path = `${userId}/${crypto.randomUUID()}.${extension}`; const upload = await supabase.storage.from('academic-files').upload(path, file, { contentType: file.type, upsert: false }); if (upload.error) { setError('The file could not be uploaded.'); setBusy(false); return; } const result = await supabase.from('documents').insert({ title: title.trim() || file.name, description: description.trim(), file_path: path, file_type: file.type || 'application/octet-stream', file_size: file.size }).select().maybeSingle(); if (result.error || !result.data) { await supabase.storage.from('academic-files').remove([path]); setError('The file could not be saved.'); setBusy(false); return; } onSaved(); } return <Modal title="Upload academic file" onClose={onClose}><form className="modal-form" onSubmit={submit}><label>File<input required type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>{file && <div className="selected-file"><FileText size={16} /> {file.name}<span>{formatBytes(file.size)}</span></div>}<label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Operating Systems Assignment" /></label><label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add context for your classmates or teacher" rows={3} /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Uploading...' : 'Upload file'}<Upload size={16} /></button></div></form></Modal>; }
function RequestModal({ userId, documents, onClose, onSaved }: { userId: string; documents: DocumentRow[]; onClose: () => void; onSaved: () => void }) { const [subject, setSubject] = useState(''); const [details, setDetails] = useState(''); const [priority, setPriority] = useState('normal'); const [documentId, setDocumentId] = useState(''); const [busy, setBusy] = useState(false); async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); const { error } = await supabase.from('document_requests').insert({ subject: subject.trim(), details: details.trim(), priority, document_id: documentId || null, requester_id: userId }); if (!error) onSaved(); else setBusy(false); } return <Modal title="Create a request" onClose={onClose}><form className="modal-form" onSubmit={submit}><label>Subject<input required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What do you need help with?" /></label><label>Link a file<span className="select-wrap"><select value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="">No linked file</option>{documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}</select></span></label><label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label><label>Details<textarea required value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Describe the request" rows={4} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Creating...' : 'Create request'}<Send size={16} /></button></div></form></Modal>; }
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal"><div className="modal-header"><div><span className="panel-kicker">Workspace action</span><h2>{title}</h2></div><button onClick={onClose}><X size={19} /></button></div>{children}</div></div>; }

export default App;
