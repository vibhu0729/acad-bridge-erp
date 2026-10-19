import { FormEvent, useState } from 'react';
import { Send, Upload, X, FileText, Star, RotateCcw, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { categoryLabels, DocumentRow, formatBytes } from '@/lib/types';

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

export function UploadModal({ userId, onClose, onSaved }: { userId: string; onClose: () => void; onSaved: () => void }) {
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
    onSaved();
  }

  return (
    <Modal title="Upload academic file" subtitle="Add to workspace" onClose={onClose}>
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
