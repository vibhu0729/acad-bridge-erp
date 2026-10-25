import { FormEvent, useEffect, useRef, useState } from 'react';
import { Send, Upload, X, FileText, RotateCcw, CheckCircle2, MessageSquare, Users as UsersIcon } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  categoryLabels, DocumentRow, DocumentUpdateRow, formatBytes, formatDate, formatDateTime, Profile,
} from '@/lib/types';

export function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-header">
          <div>
            {subtitle && <span className="panel-kicker">{subtitle}</span>}
            <h2>{title}</h2>
          </div>
          <button onClick={onClose}><X size={19} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function UploadModal({ userId, subtitle, onClose, onSaved }: { userId: string; subtitle?: string; onClose: () => void; onSaved: (docId?: string) => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('assignment');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || file.size > 10485760) { setError('Choose a file up to 10 MB.'); return; }
    setBusy(true); setError('');
    const extension = file.name.split('.').pop()?.toLowerCase() || 'file';
    const path = `${userId}/${crypto.randomUUID()}.${extension}`;
    const upload = await supabase.storage.from('academic-files').upload(path, file, { contentType: file.type, upsert: false });
    if (upload.error) { setError('The file could not be uploaded.'); setBusy(false); return; }
    const result = await supabase.from('documents').insert({
      title: title.trim() || file.name,
      description: description.trim(),
      category,
      file_path: path,
      file_type: file.type || 'application/octet-stream',
      file_size: file.size,
    }).select().maybeSingle();
    if (result.error || !result.data) {
      await supabase.storage.from('academic-files').remove([path]);
      setError('The file could not be saved.');
      setBusy(false); return;
    }
    onSaved(result.data.id);
  }

  return (
    <Modal title="Upload academic file" subtitle={subtitle || 'Add to workspace'} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>File<input required type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        {file && <div className="selected-file"><FileText size={16} /> {file.name}<span>{formatBytes(file.size)}</span></div>}
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Operating Systems Assignment 3" /></label>
        <label>Category
          <span className="select-wrap"><select value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></span>
        </label>
        <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add context for your classmates or teacher" rows={3} /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Uploading...' : 'Upload file'}<Upload size={16} /></button>
        </div>
      </form>
    </Modal>
  );
}

export function RequestModal({ userId, email, documents, onClose, onSaved }: { userId: string; email: string; documents: DocumentRow[]; onClose: () => void; onSaved: () => void }) {
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState('normal');
  const [documentId, setDocumentId] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('document_requests').insert({
      subject: subject.trim(),
      details: details.trim(),
      priority,
      document_id: documentId || null,
      requester_id: userId,
      requester_email: email,
    });
    if (!error) onSaved();
    else setBusy(false);
  }

  return (
    <Modal title="Create a request" subtitle="Ask for help" onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Subject<input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="What do you need help with?" /></label>
        <label>Link a file<span className="select-wrap"><select value={documentId} onChange={(e) => setDocumentId(e.target.value)}>
          <option value="">No linked file</option>
          {documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
        </select></span></label>
        <label>Priority<select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
        </select></label>
        <label>Details<textarea required value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Describe the request" rows={4} /></label>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Creating...' : 'Create request'}<Send size={16} /></button>
        </div>
      </form>
    </Modal>
  );
}

export function ReviewModal({ doc, onClose, onSaved }: { doc: DocumentRow; onClose: () => void; onSaved: () => void }) {
  const [feedback, setFeedback] = useState(doc.feedback || '');
  const [busy, setBusy] = useState(false);

  async function updateStatus(newStatus: string) {
    setBusy(true);
    const { error } = await supabase.from('documents').update({ status: newStatus, feedback: feedback.trim(), updated_at: new Date().toISOString() }).eq('id', doc.id);
    if (!error) onSaved();
    else setBusy(false);
  }

  return (
    <Modal title={doc.title} subtitle="Review submission" onClose={onClose}>
      <div className="modal-form">
        <div className="review-meta">
          <div className="review-meta-item"><span>Category</span><strong>{categoryLabels[doc.category] || doc.category}</strong></div>
          <div className="review-meta-item"><span>Size</span><strong>{formatBytes(doc.file_size)}</strong></div>
          <div className="review-meta-item"><span>Version</span><strong>v{doc.version}</strong></div>
          <div className="review-meta-item"><span>Current status</span><strong className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</strong></div>
        </div>
        {doc.description && <div className="review-description"><span>Description</span><p>{doc.description}</p></div>}
        {doc.feedback && <div className="review-description"><span>Teacher feedback</span><p>{doc.feedback}</p></div>}
        <label>Teacher feedback<textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Write feedback for the student..." rows={4} /></label>
        <div className="modal-actions review-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="review-btn needs-changes" disabled={busy} onClick={() => void updateStatus('needs_changes')}><RotateCcw size={15} /> Request changes</button>
          <button className="review-btn approve" disabled={busy} onClick={() => void updateStatus('approved')}><CheckCircle2 size={15} /> Approve</button>
        </div>
      </div>
    </Modal>
  );
}

export function CreateGroupModal({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    const { error: err } = await supabase.from('pbl_groups').insert({
      name: name.trim(),
      topic: topic.trim(),
      supervisor_id: profile.id,
      created_by: profile.id,
    });
    if (err) { setError('Could not create the group.'); setBusy(false); return; }
    onSaved();
  }

  return (
    <Modal title="Create PBL group" subtitle="Project-based learning" onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Group name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cloud Computing Team" /></label>
        <label>Topic / project area<input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Serverless architecture research" /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Creating...' : 'Create group'}<UsersIcon size={16} /></button>
        </div>
      </form>
    </Modal>
  );
}

export function FileRequestModal({ profile, students, onClose, onSaved }: { profile: Profile; students: Profile[]; onClose: () => void; onSaved: () => void }) {
  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('research_paper');
  const [instructions, setInstructions] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!studentId) { setError('Select a student.'); return; }
    setBusy(true); setError('');
    const { error: err } = await supabase.from('file_requests').insert({
      teacher_id: profile.id,
      student_id: studentId,
      title: title.trim(),
      category,
      instructions: instructions.trim(),
    });
    if (err) { setError('Could not send the request.'); setBusy(false); return; }
    onSaved();
  }

  return (
    <Modal title="Request a file from a student" subtitle="Teacher action" onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Student<span className="select-wrap"><select required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">Select a student...</option>
          {students.filter((s) => s.role === 'student').map((s) => <option key={s.id} value={s.id}>{s.full_name || 'Unnamed'}</option>)}
        </select></span></label>
        <label>File title<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Research paper on blockchain" /></label>
        <label>Category<span className="select-wrap"><select value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></span></label>
        <label>Instructions<textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Tell the student what to upload..." rows={3} /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Sending...' : 'Send request'}<Send size={16} /></button>
        </div>
      </form>
    </Modal>
  );
}

export function UpdatesModal({ doc, profile, onClose, onSaved }: { doc: DocumentRow; profile: Profile; onClose: () => void; onSaved: () => void }) {
  const [updates, setUpdates] = useState<DocumentUpdateRow[]>([]);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.from('document_updates').select('*').eq('document_id', doc.id).order('created_at', { ascending: true }).then(({ data }) => {
      setUpdates(data ?? []);
      setLoading(false);
    });
  }, [doc.id]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [updates]);

  async function post(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    const { data, error: err } = await supabase.from('document_updates').insert({
      document_id: doc.id,
      author_id: profile.id,
      body: body.trim(),
    }).select().maybeSingle();
    if (!err && data) { setUpdates([...updates, data as DocumentUpdateRow]); setBody(''); }
    setBusy(false);
  }

  return (
    <Modal title={doc.title} subtitle="Research paper updates" onClose={onClose}>
      <div className="modal-form">
        <div className="review-meta">
          <div className="review-meta-item"><span>Category</span><strong>{categoryLabels[doc.category] || doc.category}</strong></div>
          <div className="review-meta-item"><span>Status</span><strong className={`status-badge status-${doc.status}`}>{doc.status.replace('_', ' ')}</strong></div>
        </div>
        {doc.feedback && <div className="review-description"><span>Teacher feedback</span><p>{doc.feedback}</p></div>}
        <label>Updates & discussion</label>
        <div className="updates-thread" ref={scrollRef}>
          {loading && <div className="updates-empty">Loading updates...</div>}
          {!loading && updates.length === 0 && <div className="updates-empty"><MessageSquare size={22} /> No updates yet. Start the conversation.</div>}
          {updates.map((u) => (
            <div key={u.id} className={`update-item ${u.author_id === profile.id ? 'own' : ''}`}>
              <div className="update-avatar">{profile.id === u.author_id ? (profile.full_name || 'You').slice(0, 2).toUpperCase() : '--'}</div>
              <div className="update-body">
                <p>{u.body}</p>
                <small>{formatDateTime(u.created_at)}</small>
              </div>
            </div>
          ))}
        </div>
        <form className="updates-compose" onSubmit={post}>
          <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write an update or question..." />
          <button className="primary-button" disabled={busy || !body.trim()}><Send size={15} /></button>
        </form>
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
