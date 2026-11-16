import { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, BookOpen, CheckCircle2, ChevronDown, ClipboardList,
  FileText, FolderOpen, GraduationCap, LayoutDashboard, MessageSquare, MoreHorizontal, Plus,
  Search, Send, ShieldCheck, Upload, Users, X, RotateCcw, Mail, Users as UsersIcon, MessageCircle, Send as SendIcon,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  AppView, categoryLabels, DocumentRow, FileRequestRow, formatBytes, formatDate, formatDateTime,
  friendlyError, PblGroup, PblMessage, Profile, RequestRow, Role, roleColors, roleLabels,
} from '@/lib/types';
import { ReviewModal, UpdatesModal } from '@/components/Modals';

const categoryIcon: Record<string, typeof FileText> = {
  assignment: ClipboardList,
  research_paper: FileText,
  notes: BookOpen,
  project: FolderOpen,
  other: FileText,
};

function EmptyState({ icon: Icon, title, text, action, onClick }: { icon: typeof FolderOpen; title: string; text: string; action?: string; onClick?: () => void }) {
  return (
    <div className="empty-state">
      <Icon size={25} />
      <strong>{title}</strong>
      <p>{text}</p>
      {action && onClick && <button className="secondary-button" onClick={onClick}>{action}</button>}
    </div>
  );
}

export function Dashboard({
  profile, documents, requests, people, fileRequests, pblGroups, onNavigate, onUpload,
}: {
  profile: Profile; documents: DocumentRow[]; requests: RequestRow[]; people: Profile[];
  fileRequests: FileRequestRow[]; pblGroups: PblGroup[];
  onNavigate: (view: AppView) => void; onUpload: () => void;
}) {
  const isStudent = profile.role === 'student';
  const myDocs = isStudent ? documents.filter((d) => d.owner_id === profile.id) : documents;
  const recentDocs = myDocs.slice(0, 4);
  const openRequests = requests.filter((r) => r.status !== 'resolved');
  const studentCount = people.filter((p) => p.role === 'student').length;
  const teacherCount = people.filter((p) => p.role === 'teacher').length;
  const pendingSubmissions = documents.filter((d) => d.status === 'submitted').length;
  const myFileRequests = isStudent
    ? fileRequests.filter((r) => r.student_id === profile.id && r.status === 'open')
    : fileRequests.filter((r) => r.status === 'open');

  const greeting = isStudent
    ? `Welcome back, ${profile.full_name?.split(' ')[0] || 'student'}.`
    : `Good morning, ${profile.full_name?.split(' ')[0] || 'there'}.`;

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span>
          <h1>{greeting}</h1>
          <p>{isStudent ? 'Submit your research papers and track your progress.' : 'Review submissions, manage files, and guide your students.'}</p>
        </div>
        <button className="primary-button" onClick={onUpload}><Plus size={18} /> Upload a file</button>
      </div>

      <div className="metric-grid">
        <Metric icon={FileText} label={isStudent ? 'My files' : 'Total files'} value={myDocs.length.toString()} note="in workspace" />
        <Metric icon={Send} label="Open requests" value={openRequests.length.toString()} note="need attention" accent />
        <Metric icon={CheckCircle2} label="Approved files" value={myDocs.filter((d) => d.status === 'approved').length.toString()} note="ready to use" />
        {!isStudent ? (
          <Metric icon={Users} label="Pending reviews" value={pendingSubmissions.toString()} note="awaiting review" />
        ) : (
          <Metric icon={ShieldCheck} label="Your access" value={roleLabels[profile.role]} note="role verified" />
        )}
      </div>

      <div className="dashboard-grid">
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">{isStudent ? 'My submissions' : 'Workspace activity'}</span>
              <h2>{isStudent ? 'My recent files' : 'Recent academic files'}</h2>
            </div>
            <button className="link-button" onClick={() => onNavigate('documents')}>View all <ArrowDownToLine size={15} className="rotate-up" /></button>
          </div>
          {recentDocs.length === 0 ? (
            <EmptyState icon={FolderOpen} title={isStudent ? 'No submissions yet' : 'No files yet'} text={isStudent ? 'Upload your first research paper or assignment.' : 'Upload a file to get started.'} action="Upload a file" onClick={onUpload} />
          ) : (
            <div className="file-list">
              {recentDocs.map((doc) => <FileRowCompact key={doc.id} doc={doc} />)}
            </div>
          )}
        </section>

        <section className="panel request-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">Queue</span>
              <h2>Requests</h2>
            </div>
            <button className="link-button" onClick={() => onNavigate('requests')}>Manage <ArrowDownToLine size={15} className="rotate-up" /></button>
          </div>
          {openRequests.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All caught up" text="No open requests right now." />
          ) : (
            <div className="mini-request-list">
              {openRequests.slice(0, 3).map((item) => (
                <div className="mini-request" key={item.id}>
                  <span className={`priority-dot priority-${item.priority}`} />
                  <div>
                    <strong>{item.subject}</strong>
                    <small>{formatDate(item.created_at)} · {item.status.replace('_', ' ')}</small>
                  </div>
                  <MoreHorizontal size={17} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {!isStudent && (
        <div className="dashboard-grid" style={{ marginTop: 24, gridTemplateColumns: '1fr 1fr' }}>
          <section className="panel">
            <div className="panel-heading"><div><span className="panel-kicker">Directory</span><h2>People overview</h2></div>
              <button className="link-button" onClick={() => onNavigate('people')}>View all <ArrowDownToLine size={15} className="rotate-up" /></button>
            </div>
            <div className="people-mini-stats">
              <div className="people-stat"><GraduationCap size={20} /><strong>{studentCount}</strong><span>Students</span></div>
              <div className="people-stat"><BookOpen size={20} /><strong>{teacherCount}</strong><span>Teachers</span></div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><span className="panel-kicker">Pending</span><h2>Submissions to review</h2></div></div>
            <div className="file-list">
              {documents.filter((d) => d.status === 'submitted').slice(0, 3).map((doc) => (
                <FileRowCompact key={doc.id} doc={doc} />
              ))}
              {documents.filter((d) => d.status === 'submitted').length === 0 && (
                <EmptyState icon={CheckCircle2} title="No pending reviews" text="All submissions have been reviewed." />
              )}
            </div>
          </section>
        </div>
      )}

      <section className="quick-section">
        <div><span className="panel-kicker">Quick actions</span><h2>Keep work moving</h2></div>
        <div className="quick-grid">
          <button onClick={onUpload}>
            <span className="quick-icon peach"><Upload size={19} /></span>
            <span><strong>Upload academic file</strong><small>{isStudent ? 'Submit a research paper or assignment' : 'Add a note or resource'}</small></span>
            <ChevronDown size={17} className="rotate-right" />
          </button>
          <button onClick={() => onNavigate('requests')}>
            <span className="quick-icon blue"><Send size={19} /></span>
            <span><strong>{isStudent ? 'Submit a request' : 'Review requests'}</strong><small>{isStudent ? 'Ask your teacher for help' : 'Check updates from students'}</small></span>
            <ChevronDown size={17} className="rotate-right" />
          </button>
          <button onClick={() => onNavigate('pbl')}>
            <span className="quick-icon peach"><MessageCircle size={19} /></span>
            <span><strong>PBL interaction</strong><small>{pblGroups.length} groups available</small></span>
            <ChevronDown size={17} className="rotate-right" />
          </button>
          <button onClick={() => onNavigate('filerequests')}>
            <span className="quick-icon blue"><FileText size={19} /></span>
            <span><strong>{isStudent ? 'File requests from teacher' : 'Request files from students'}</strong><small>{myFileRequests.length} open</small></span>
            <ChevronDown size={17} className="rotate-right" />
          </button>
        </div>
      </section>
    </>
  );
}

function Metric({ icon: Icon, label, value, note, accent }: { icon: typeof FileText; label: string; value: string; note: string; accent?: boolean }) {
  return (
    <div className={accent ? 'metric accent' : 'metric'}>
      <div className="metric-icon"><Icon size={18} /></div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function FileRowCompact({ doc }: { doc: DocumentRow }) {
  const Icon = categoryIcon[doc.category] || FileText;
  return (
    <div className="file-row">
      <div className="file-icon"><Icon size={18} /></div>
      <div className="file-info">
        <strong>{doc.title}</strong>
        <span>{categoryLabels[doc.category]} · {formatBytes(doc.file_size)} · Updated {formatDate(doc.updated_at)}</span>
      </div>
      <span className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</span>
      <MoreHorizontal size={18} className="muted-icon" />
    </div>
  );
}

export function Documents({
  documents, profile, people, onUpload, onRefresh,
}: {
  documents: DocumentRow[]; profile: Profile; people: Profile[];
  onUpload: () => void; onRefresh: () => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [reviewDoc, setReviewDoc] = useState<DocumentRow | null>(null);
  const [updatesDoc, setUpdatesDoc] = useState<DocumentRow | null>(null);

  const isStudent = profile.role === 'student';
  const visible = isStudent ? documents.filter((d) => d.owner_id === profile.id) : documents;
  const filtered = visible.filter((doc) => {
    const matchesQuery = doc.title.toLowerCase().includes(query.toLowerCase());
    if (filter === 'all') return matchesQuery;
    if (filter === 'mine') return matchesQuery && doc.owner_id === profile.id;
    if (filter === 'submitted') return matchesQuery && doc.status === 'submitted';
    if (filter === 'approved') return matchesQuery && doc.status === 'approved';
    if (filter === 'research') return matchesQuery && doc.category === 'research_paper';
    return matchesQuery;
  });

  function ownerName(ownerId: string) {
    if (ownerId === profile.id) return 'You';
    const person = people.find((p) => p.id === ownerId);
    return person?.full_name || 'Department member';
  }

  async function download(doc: DocumentRow) {
    const { data } = await supabase.storage.from('academic-files').createSignedUrl(doc.file_path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function submitForReview(doc: DocumentRow) {
    const { error } = await supabase.from('documents').update({ status: 'submitted', updated_at: new Date().toISOString() }).eq('id', doc.id);
    if (!error) onRefresh();
  }

  const filterPills = isStudent
    ? [
        { id: 'all', label: 'All my files' },
        { id: 'submitted', label: 'Submitted' },
        { id: 'approved', label: 'Approved' },
        { id: 'research', label: 'Research papers' },
      ]
    : [
        { id: 'all', label: 'All files' },
        { id: 'submitted', label: 'Pending review' },
        { id: 'approved', label: 'Approved' },
        { id: 'research', label: 'Research papers' },
      ];

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">File management</span>
          <h1>Academic files</h1>
          <p>{isStudent ? 'Submit your research papers and assignments for review.' : 'All uploaded research papers and files in one place.'}</p>
        </div>
        <button className="primary-button" onClick={onUpload}><Plus size={18} /> Upload a file</button>
      </div>

      <div className="toolbar">
        <div className="table-search">
          <Search size={17} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by file name" />
        </div>
        <div className="filter-pills">
          {filterPills.map((pill) => (
            <button key={pill.id} className={filter === pill.id ? 'filter-active' : ''} onClick={() => setFilter(pill.id)}>{pill.label}</button>
          ))}
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-head">
          <span>File</span>
          <span>Owner</span>
          <span>Category</span>
          <span>Status</span>
          <span />
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No files found" text={query ? 'Try a different search.' : 'Upload a file to populate your workspace.'} action={!query ? 'Upload a file' : undefined} onClick={onUpload} />
        ) : (
          filtered.map((doc) => {
            const Icon = categoryIcon[doc.category] || FileText;
            return (
              <div className="table-row" key={doc.id}>
                <div className="table-file">
                  <div className="file-icon"><Icon size={17} /></div>
                  <div>
                    <strong>{doc.title}</strong>
                    <span>{doc.file_type.split('/').pop()?.toUpperCase()} · {formatBytes(doc.file_size)} · v{doc.version}</span>
                  </div>
                </div>
                <span className="owner-name">{ownerName(doc.owner_id)}</span>
                <span className="category-badge">{categoryLabels[doc.category]}</span>
                <span className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</span>
                <div className="row-actions">
                  <button className="icon-button" onClick={() => setUpdatesDoc(doc)} title="Updates & discussion"><MessageSquare size={16} /></button>
                  {isStudent && doc.status === 'draft' && (
                    <button className="row-action-btn submit" onClick={() => void submitForReview(doc)} title="Submit for review">Submit</button>
                  )}
                  {!isStudent && (doc.status === 'submitted' || doc.status === 'needs_changes' || doc.status === 'approved') && (
                    <button className="row-action-btn review" onClick={() => setReviewDoc(doc)} title="Review">Review</button>
                  )}
                  <button className="icon-button" onClick={() => void download(doc)} title="Download"><ArrowDownToLine size={17} /></button>
                </div>
              </div>
            );
          })
        )}
      </section>
      <p className="table-footnote"><ShieldCheck size={14} /> Files are private and access is controlled by your role. Research paper updates are visible to both student and teacher.</p>

      {reviewDoc && (
        <ReviewModal doc={reviewDoc} onClose={() => setReviewDoc(null)} onSaved={() => { setReviewDoc(null); onRefresh(); }} />
      )}
      {updatesDoc && (
        <UpdatesModal doc={updatesDoc} profile={profile} onClose={() => setUpdatesDoc(null)} onSaved={() => { setUpdatesDoc(null); onRefresh(); }} />
      )}
    </>
  );
}

export function Requests({
  requests, documents, profile, onNew, onRefresh,
}: {
  requests: RequestRow[]; documents: DocumentRow[]; profile: Profile;
  onNew: () => void; onRefresh: () => void;
}) {
  const isStaff = profile.role !== 'student';
  const visible = isStaff ? requests : requests.filter((r) => r.requester_id === profile.id);

  async function resolve(id: string) {
    const { error } = await supabase.from('document_requests').update({ status: 'resolved' }).eq('id', id);
    if (!error) onRefresh();
  }

  async function startProgress(id: string) {
    const { error } = await supabase.from('document_requests').update({ status: 'in_progress' }).eq('id', id);
    if (!error) onRefresh();
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">Workflow queue</span>
          <h1>Requests</h1>
          <p>{isStaff ? 'Review and respond to student and colleague requests.' : 'Track your requests and their progress.'}</p>
        </div>
        <button className="primary-button" onClick={onNew}><Plus size={18} /> New request</button>
      </div>

      <section className="panel request-table-panel">
        <div className="request-table-head">
          <span>Request</span>
          <span>From</span>
          <span>Priority</span>
          <span>Status</span>
          <span />
        </div>
        {visible.length === 0 ? (
          <EmptyState icon={Send} title="No requests yet" text={isStaff ? 'Student requests will appear here.' : 'Create a request when you need help.'} action="Create request" onClick={onNew} />
        ) : (
          visible.map((request) => (
            <div className="request-table-row" key={request.id}>
              <div className="request-title">
                <span className={`priority-dot priority-${request.priority}`} />
                <div>
                  <strong>{request.subject}</strong>
                  <small>{request.details || 'No additional details'}{request.document_id ? ` · ${documents.find((d) => d.id === request.document_id)?.title || 'Linked file'}` : ''}</small>
                </div>
              </div>
              <span className="requester-email">{request.requester_email || 'Department member'}</span>
              <span className={`priority-text priority-${request.priority}`}>{request.priority}</span>
              <span className={`status-badge status-${request.status}`}>{request.status.replace('_', ' ')}</span>
              <div className="row-actions">
                {isStaff && request.status === 'open' && (
                  <button className="row-action-btn progress" onClick={() => void startProgress(request.id)}>Start</button>
                )}
                {isStaff && request.status !== 'resolved' && (
                  <button className="row-action-btn resolve" onClick={() => void resolve(request.id)}>Resolve</button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}

export function People({ people, profile }: { people: Profile[]; profile: Profile }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const isStaff = profile.role !== 'student';

  const filtered = people.filter((p) => {
    const matchesQuery = p.full_name.toLowerCase().includes(query.toLowerCase()) || (p.email || '').toLowerCase().includes(query.toLowerCase());
    if (filter === 'all') return matchesQuery;
    if (filter === 'students') return matchesQuery && p.role === 'student';
    if (filter === 'teachers') return matchesQuery && p.role === 'teacher';
    return matchesQuery;
  });

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">Department directory</span>
          <h1>People</h1>
          <p>{isStaff ? 'Connect with students and colleagues in your department.' : 'Browse teachers and fellow students.'}</p>
        </div>
        <div className="admin-count"><UsersIcon size={17} /> {people.length} members</div>
      </div>

      <div className="toolbar">
        <div className="table-search">
          <Search size={17} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or email" />
        </div>
        <div className="filter-pills">
          <button className={filter === 'all' ? 'filter-active' : ''} onClick={() => setFilter('all')}>Everyone</button>
          <button className={filter === 'students' ? 'filter-active' : ''} onClick={() => setFilter('students')}>Students</button>
          <button className={filter === 'teachers' ? 'filter-active' : ''} onClick={() => setFilter('teachers')}>Teachers</button>
        </div>
      </div>

      <div className="people-grid">
        {filtered.map((person) => (
          <div className="people-card" key={person.id}>
            <div className="people-card-top">
              <div className="avatar people-avatar">{(person.full_name || 'NA').slice(0, 2).toUpperCase()}</div>
              <span className={`role-badge ${roleColors[person.role]}`}>{roleLabels[person.role]}</span>
            </div>
            <strong>{person.full_name || 'Unnamed member'}</strong>
            <span className="people-dept">{person.department}</span>
            {person.email && <div className="people-email"><Mail size={13} /> {person.email}</div>}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="panel" style={{ gridColumn: '1 / -1' }}>
            <EmptyState icon={Users} title="No people found" text="Try a different search or filter." />
          </div>
        )}
      </div>
    </>
  );
}

export function UsersView({ users, onRefresh }: { users: Profile[]; onRefresh: () => void }) {
  const [approving, setApproving] = useState<string | null>(null);
  const [roleChoice, setRoleChoice] = useState<Record<string, Role>>({});

  async function changeRole(user: Profile, role: Role) {
    const { error } = await supabase.rpc('set_profile_role', { p_user_id: user.id, p_role: role });
    if (!error) onRefresh();
  }

  async function setApproval(user: Profile, approval: 'approved' | 'denied') {
    setApproving(user.id);
    const { error } = await supabase.rpc('set_user_approval', {
      p_user_id: user.id,
      p_approval: approval,
      p_role: approval === 'approved' ? (roleChoice[user.id] ?? user.role) : null,
    });
    setApproving(null);
    if (error) return;
    onRefresh();
  }

  const pending = users.filter((u) => u.approval === 'pending');

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">Administration</span>
          <h1>User management</h1>
          <p>Manage access levels across the department workspace.</p>
        </div>
        <div className="admin-count"><Users size={17} /> {users.length} accounts</div>
      </div>

      {pending.length > 0 && (
        <section className="panel approval-panel">
          <div className="approval-panel-head">
            <div>
              <span className="panel-kicker">Needs your decision</span>
              <h2>Pending access requests <b className="nav-count">{pending.length}</b></h2>
            </div>
          </div>
          {pending.map((user) => (
            <div className="approval-row" key={user.id}>
              <div className="avatar user-avatar">{(user.full_name || 'NA').slice(0, 2).toUpperCase()}</div>
              <div className="approval-info">
                <strong>{user.full_name || 'Unnamed user'}</strong>
                <span>Requested role: <b className="approval-role">{roleLabels[user.role]}</b></span>
              </div>
              <select
                className="role-select role-student"
                value={roleChoice[user.id] ?? user.role}
                onChange={(e) => setRoleChoice((prev) => ({ ...prev, [user.id]: e.target.value as Role }))}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
              <div className="approval-actions">
                <button className="row-action-btn resolve" disabled={approving === user.id} onClick={() => void setApproval(user, 'approved')}>Approve</button>
                <button className="row-action-btn review" disabled={approving === user.id} onClick={() => void setApproval(user, 'denied')}>Deny</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="panel table-panel">
        <div className="table-head user-head">
          <span>User</span><span>Department</span><span>Role</span><span>Joined</span><span />
        </div>
        {users.map((user) => (
          <div className="table-row user-row" key={user.id}>
            <div className="table-file">
              <div className="avatar user-avatar">{(user.full_name || 'NA').slice(0, 2).toUpperCase()}</div>
              <div><strong>{user.full_name || 'Unnamed user'}</strong><span>Account ID · {user.id.slice(0, 8)}</span></div>
            </div>
            <span>{user.department}</span>
            <select value={user.role} onChange={(e) => void changeRole(user, e.target.value as Role)} className={`role-select ${roleColors[user.role]}`}>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
              <option value="admin">Administrator</option>
            </select>
            <span>{user.created_at ? formatDate(user.created_at) : 'Active'}</span>
            <span />
          </div>
        ))}
      </section>
    </>
  );
}

export function FileRequests({
  fileRequests, profile, people, documents, onNew, onRefresh, onFulfill,
}: {
  fileRequests: FileRequestRow[]; profile: Profile; people: Profile[];
  documents: DocumentRow[]; onNew: () => void; onRefresh: () => void;
  onFulfill: (fr: FileRequestRow) => void;
}) {
  const isStaff = profile.role !== 'student';
  const visible = isStaff ? fileRequests : fileRequests.filter((r) => r.student_id === profile.id);

  function personName(id: string) {
    if (id === profile.id) return 'You';
    return people.find((p) => p.id === id)?.full_name || 'Department member';
  }

  function fulfilledDocTitle(id: string | null) {
    if (!id) return null;
    return documents.find((d) => d.id === id)?.title || 'Submitted file';
  }

  async function cancelRequest(id: string) {
    const { error } = await supabase.from('file_requests').update({ status: 'cancelled' }).eq('id', id);
    if (!error) onRefresh();
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">Teacher-initiated file requests</span>
          <h1>File requests</h1>
          <p>{isStaff ? 'Ask students to upload specific files or research papers.' : 'Files your teacher has asked you to upload.'}</p>
        </div>
        {isStaff && <button className="primary-button" onClick={onNew}><Plus size={18} /> Request a file</button>}
      </div>

      <section className="panel table-panel">
        <div className="table-head filerequest-head">
          <span>Requested file</span>
          <span>{isStaff ? 'Student' : 'Teacher'}</span>
          <span>Category</span>
          <span>Status</span>
          <span />
        </div>
        {visible.length === 0 ? (
          <EmptyState icon={Send} title="No file requests" text={isStaff ? 'Request a file from a student to get started.' : 'Your teacher has not requested any files yet.'} action={isStaff ? 'Request a file' : undefined} onClick={onNew} />
        ) : (
          visible.map((fr) => (
            <div className="table-row filerequest-row" key={fr.id}>
              <div className="table-file">
                <div className="file-icon"><FileText size={17} /></div>
                <div>
                  <strong>{fr.title}</strong>
                  <span>{fr.instructions ? fr.instructions : 'No additional instructions'} · {formatDate(fr.created_at)}</span>
                </div>
              </div>
              <span className="owner-name">{isStaff ? personName(fr.student_id) : personName(fr.teacher_id)}</span>
              <span className="category-badge">{categoryLabels[fr.category]}</span>
              <span className={`status-badge status-${fr.status === 'fulfilled' ? 'approved' : fr.status === 'cancelled' ? 'needs_changes' : 'open'}`}>{fr.status}</span>
              <div className="row-actions">
                {!isStaff && fr.status === 'open' && (
                  <button className="row-action-btn submit" onClick={() => onFulfill(fr)}>Upload</button>
                )}
                {fr.status === 'fulfilled' && fulfilledDocTitle(fr.fulfilled_doc_id) && (
                  <span className="fulfilled-doc">{fulfilledDocTitle(fr.fulfilled_doc_id)}</span>
                )}
                {isStaff && fr.status === 'open' && (
                  <button className="row-action-btn resolve" onClick={() => void cancelRequest(fr.id)}>Cancel</button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}

export function Pbl({
  profile, onNew,
}: {
  profile: Profile; onNew: () => void;
}) {
  const [groups, setGroups] = useState<PblGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState<PblGroup | null>(null);
  const [messages, setMessages] = useState<PblMessage[]>([]);
  const [body, setBody] = useState('');
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [people, setPeople] = useState<Profile[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isStaff = profile.role !== 'student';

  useEffect(() => {
    supabase.from('pbl_groups').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      setGroups(data ?? []);
    });
    supabase.from('profiles').select('id, full_name, role, department, created_at').then(({ data }) => {
      setPeople(data ?? []);
    });
  }, []);

  useEffect(() => {
    if (!activeGroup) return;
    setLoadingMsgs(true);
    supabase.from('pbl_messages').select('*').eq('group_id', activeGroup.id).order('created_at', { ascending: true }).then(({ data }) => {
      setMessages(data ?? []);
      setLoadingMsgs(false);
    });
  }, [activeGroup]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!body.trim() || !activeGroup) return;
    const { data } = await supabase.from('pbl_messages').insert({
      group_id: activeGroup.id,
      sender_id: profile.id,
      body: body.trim(),
    }).select().maybeSingle();
    if (data) { setMessages([...messages, data as PblMessage]); setBody(''); }
  }

  function senderName(id: string) {
    if (id === profile.id) return 'You';
    return people.find((p) => p.id === id)?.full_name || 'Member';
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">Project-based learning</span>
          <h1>PBL interaction</h1>
          <p>Collaborate on projects with students and teachers in shared group spaces.</p>
        </div>
        {isStaff && <button className="primary-button" onClick={onNew}><Plus size={18} /> Create group</button>}
      </div>

      <div className="pbl-layout">
        <aside className="pbl-sidebar">
          <div className="pbl-sidebar-head"><span>Groups</span><b>{groups.length}</b></div>
          {groups.length === 0 ? (
            <div className="pbl-empty">
              <MessageCircle size={22} />
              <p>{isStaff ? 'Create the first PBL group.' : 'No PBL groups yet. Ask your teacher to create one.'}</p>
            </div>
          ) : (
            groups.map((g) => (
              <button key={g.id} className={activeGroup?.id === g.id ? 'pbl-group-item active' : 'pbl-group-item'} onClick={() => setActiveGroup(g)}>
                <div className="pbl-group-icon"><Users size={16} /></div>
                <div>
                  <strong>{g.name}</strong>
                  <small>{g.topic || 'No topic set'}</small>
                </div>
              </button>
            ))
          )}
        </aside>

        <section className="pbl-chat-panel">
          {!activeGroup ? (
            <div className="pbl-no-chat">
              <MessageCircle size={32} />
              <strong>Select a group to start chatting</strong>
              <p>PBL groups let students and teachers discuss projects and share progress.</p>
            </div>
          ) : (
            <>
              <div className="pbl-chat-head">
                <div>
                  <strong>{activeGroup.name}</strong>
                  <span>{activeGroup.topic}</span>
                </div>
              </div>
              <div className="pbl-messages" ref={scrollRef}>
                {loadingMsgs && <div className="pbl-msg-empty">Loading messages...</div>}
                {!loadingMsgs && messages.length === 0 && <div className="pbl-msg-empty"><MessageSquare size={22} /> No messages yet. Say hello!</div>}
                {messages.map((m) => (
                  <div key={m.id} className={`pbl-msg ${m.sender_id === profile.id ? 'own' : ''}`}>
                    <div className="pbl-msg-avatar">{senderName(m.sender_id).slice(0, 2).toUpperCase()}</div>
                    <div className="pbl-msg-body">
                      <div className="pbl-msg-meta"><strong>{senderName(m.sender_id)}</strong><small>{formatDateTime(m.created_at)}</small></div>
                      <p>{m.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <form className="pbl-compose" onSubmit={send}>
                <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type a message..." />
                <button className="primary-button" disabled={!body.trim()}><SendIcon size={15} /></button>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  );
}

export function ActivityView() {
  const [logs, setLogs] = useState<{ id: string; action: string; entity_type: string; created_at: string }[]>([]);
  useEffect(() => {
    supabase.from('audit_logs').select('id, action, entity_type, created_at').order('created_at', { ascending: false }).limit(30).then(({ data }) => setLogs(data ?? []));
  }, []);
  return (
    <>
      <div className="page-heading">
        <div><span className="page-kicker">Administration</span><h1>Audit activity</h1><p>A transparent record of important workspace actions.</p></div>
      </div>
      <section className="panel activity-panel">
        {logs.length === 0 ? (
          <EmptyState icon={Activity} title="No activity recorded" text="Activity will appear here as actions are logged." />
        ) : (
          logs.map((log) => (
            <div className="activity-row" key={log.id}>
              <span className="activity-icon"><Activity size={16} /></span>
              <div><strong>{log.action}</strong><span>{log.entity_type} · {formatDateTime(log.created_at)}</span></div>
            </div>
          ))
        )}
      </section>
    </>
  );
}
