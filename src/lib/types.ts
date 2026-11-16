export type Role = 'student' | 'teacher' | 'admin';

export type AppView = 'dashboard' | 'documents' | 'requests' | 'filerequests' | 'pbl' | 'people' | 'users' | 'activity' | 'lab' | 'timetable';

export type DocumentCategory = 'assignment' | 'research_paper' | 'notes' | 'project' | 'other';
export type DocumentStatus = 'draft' | 'submitted' | 'approved' | 'needs_changes';

export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  department: string;
  email?: string;
  created_at?: string;
  approval?: 'pending' | 'approved' | 'denied';
};

export type DocumentRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  file_path: string;
  file_type: string;
  file_size: number;
  status: string;
  category: string;
  feedback: string;
  version: number;
  created_at: string;
  updated_at: string;
};

export type RequestRow = {
  id: string;
  requester_id: string;
  requester_email: string;
  document_id: string | null;
  subject: string;
  details: string;
  priority: string;
  status: string;
  created_at: string;
};

export type PblGroup = {
  id: string;
  name: string;
  topic: string;
  supervisor_id: string | null;
  created_by: string;
  created_at: string;
};

export type PblMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type FileRequestRow = {
  id: string;
  teacher_id: string;
  student_id: string;
  title: string;
  category: string;
  instructions: string;
  status: string;
  fulfilled_doc_id: string | null;
  created_at: string;
  updated_at: string;
};

export type DocumentUpdateRow = {
  id: string;
  document_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export const roleLabels: Record<Role, string> = {
  student: 'Student',
  teacher: 'Teacher',
  admin: 'Administrator',
};

export const roleColors: Record<Role, string> = {
  student: 'role-student',
  teacher: 'role-teacher',
  admin: 'role-admin',
};

export const categoryLabels: Record<string, string> = {
  assignment: 'Assignment',
  research_paper: 'Research Paper',
  notes: 'Lecture Notes',
  project: 'Project',
  other: 'Other',
};

export const categoryIcons: Record<string, string> = {
  assignment: 'ClipboardList',
  research_paper: 'FileText',
  notes: 'BookOpen',
  project: 'FolderOpen',
  other: 'FileText',
};

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function friendlyError() {
  return 'Something went wrong. Please try again.';
}
