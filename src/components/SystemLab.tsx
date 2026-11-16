import { useEffect, useMemo, useState } from 'react';
import {
  Activity, Cpu, Database, FileText, Gauge, KeyRound, Lock, LockOpen, Play, RefreshCw, Timer, Zap,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  DocumentRow, FileRequestRow, formatDateTime, Profile, RequestRow,
} from '@/lib/types';
import {
  algorithmLabels, algorithmNotes, SchedAlgorithm, SchedResult, SchedulableJob, simulate,
} from '@/lib/scheduling';

type LockRow = {
  id: string;
  resource_id: string;
  resource_title: string;
  holder_id: string;
  holder_name: string;
  acquired_at: string;
  lease_expires_at: string;
  status: string;
};

type StorageStat = {
  table_name: string;
  live_rows: number;
  seq_scans: number;
  index_scans: number;
  index_count: number;
  total_size: string;
};

const algorithms: SchedAlgorithm[] = ['fcfs', 'sjf', 'priority', 'rr'];

export function SystemLab({ profile, documents, requests, fileRequests, onRefresh }: {
  profile: Profile; documents: DocumentRow[]; requests: RequestRow[]; fileRequests: FileRequestRow[];
  onRefresh: () => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="page-kicker">OS + DBMS · live on your data</span>
          <h1>System Lab</h1>
          <p>Your workspace is the input: submissions become processes, reviews take real locks, and the database reports its own internals.</p>
        </div>
        <button className="primary-button" onClick={onRefresh}><RefreshCw size={16} /> Refresh data</button>
      </div>

      <SchedulerLab profile={profile} documents={documents} requests={requests} fileRequests={fileRequests} />
      <LockLab profile={profile} documents={documents} />
      <StorageLab />
    </>
  );
}

function SchedulerLab({ profile, documents, requests, fileRequests }: {
  profile: Profile; documents: DocumentRow[]; requests: RequestRow[]; fileRequests: FileRequestRow[];
}) {
  const [algorithm, setAlgorithm] = useState<SchedAlgorithm>('fcfs');
  const [quantum, setQuantum] = useState(2);

  const jobs: SchedulableJob[] = useMemo(() => {
    const staff = profile.role !== 'student';
    const docJobs: SchedulableJob[] = (staff ? documents : documents.filter((d) => d.owner_id === profile.id))
      .filter((d) => d.status !== 'approved')
      .map((d) => ({
        id: `doc-${d.id}`,
        label: d.title,
        priority: d.status === 'submitted' ? 3 : 1,
        burst: Math.max(1, Math.min(8, Math.round(d.file_size / 200_000) || 2)),
        arrival: Math.floor((Date.now() - new Date(d.created_at).getTime()) / 3_600_000),
      }));
    const reqJobs: SchedulableJob[] = requests
      .filter((r) => (staff || r.requester_id === profile.id) && r.status !== 'resolved')
      .map((r) => ({
        id: `req-${r.id}`,
        label: `Request: ${r.subject}`,
        priority: r.priority === 'high' ? 4 : r.priority === 'low' ? 1 : 2,
        burst: r.priority === 'high' ? 5 : 3,
        arrival: Math.floor((Date.now() - new Date(r.created_at).getTime()) / 3_600_000),
      }));
    const frJobs: SchedulableJob[] = fileRequests
      .filter((fr) => (staff || fr.student_id === profile.id) && fr.status === 'open')
      .map((fr) => ({
        id: `fr-${fr.id}`,
        label: `File request: ${fr.title}`,
        priority: 2,
        burst: 2,
        arrival: Math.floor((Date.now() - new Date(fr.created_at).getTime()) / 3_600_000),
      }));
    return [...docJobs, ...reqJobs, ...frJobs].slice(0, 8);
  }, [documents, requests, fileRequests, profile]);

  const result: SchedResult = useMemo(
    () => simulate(jobs, algorithm, quantum),
    [jobs, algorithm, quantum],
  );

  return (
    <section className="panel lab-panel">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">Operating systems · CPU scheduling</span>
          <h2>Review-queue scheduler</h2>
          <p className="lab-sub">Each open submission and request is a process. Burst is estimated from file size and ticket priority.</p>
        </div>
        <div className="lab-algo-picker">
          {algorithms.map((algo) => (
            <button key={algo} className={algorithm === algo ? 'lab-algo active' : 'lab-algo'} onClick={() => setAlgorithm(algo)}>
              {algorithmLabels[algo]}
            </button>
          ))}
        </div>
      </div>

      {algorithm === 'rr' && (
        <div className="lab-quantum">
          <label htmlFor="lab-quantum">Time quantum: {quantum} tick{quantum > 1 ? 's' : ''}</label>
          <input id="lab-quantum" type="range" min={1} max={5} value={quantum} onChange={(e) => setQuantum(Number(e.target.value))} />
        </div>
      )}

      <p className="lab-note">{algorithmNotes[algorithm]}</p>

      {jobs.length === 0 ? (
        <div className="empty-state"><Cpu size={25} /><strong>Nothing in the queue</strong><p>Upload a file or create a request, then come back — those items become schedulable processes.</p></div>
      ) : (
        <>
          <div className="lab-metrics">
            <div className="lab-metric"><Timer size={16} /><div><span>Avg waiting time</span><strong>{result.avgWaiting.toFixed(1)}</strong></div></div>
            <div className="lab-metric"><Gauge size={16} /><div><span>Avg turnaround</span><strong>{result.avgTurnaround.toFixed(1)}</strong></div></div>
            <div className="lab-metric"><Zap size={16} /><div><span>Context switches</span><strong>{result.contextSwitches}</strong></div></div>
            <div className="lab-metric"><Activity size={16} /><div><span>Processes</span><strong>{jobs.length}</strong></div></div>
          </div>

          <div className="gantt">
            <div className="gantt-title">Gantt chart</div>
            <div className="gantt-track">
              {result.gantt.map((slice, i) => (
                <div
                  className="gantt-slice"
                  key={`${slice.jobId}-${i}`}
                  style={{ flexGrow: slice.end - slice.start }}
                  title={`${slice.label}: ticks ${slice.start}–${slice.end}`}
                >
                  <span className="gantt-label">{slice.label.length > 22 ? `${slice.label.slice(0, 20)}…` : slice.label}</span>
                  <span className="gantt-ticks">{slice.start}–{slice.end}</span>
                </div>
              ))}
              {result.gantt.length === 0 && <div className="gantt-empty">No runnable processes.</div>}
            </div>
            <div className="gantt-axis"><span>0</span><span>{Math.max(...result.gantt.map((g) => g.end), 0)}</span></div>
          </div>

          <div className="lab-process-table">
            <div className="lab-pt-head"><span>Process</span><span>Arrival</span><span>Burst</span><span>Priority</span><span>Completion</span><span>Waiting</span><span>Turnaround</span></div>
            {jobs.map((job) => {
              const stats = result.perJob[job.id];
              return (
                <div className="lab-pt-row" key={job.id}>
                  <span className="lab-pt-name">{job.label}</span>
                  <span>{job.arrival}</span>
                  <span>{job.burst}</span>
                  <span>P{job.priority}</span>
                  <span>{stats?.completion ?? '—'}</span>
                  <span>{stats?.waiting ?? '—'}</span>
                  <span>{stats?.turnaround ?? '—'}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function LockLab({ profile, documents }: { profile: Profile; documents: DocumentRow[] }) {
  const [locks, setLocks] = useState<LockRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const isStaff = profile.role !== 'student';
  const visible = isStaff ? documents : documents.filter((d) => d.owner_id === profile.id);
  const heldByMe = (docId: string) => locks.some((l) => l.resource_id === docId && l.holder_id === profile.id && l.status === 'held');
  const heldByOther = (docId: string) => locks.find((l) => l.resource_id === docId && l.holder_id !== profile.id && l.status === 'held');

  async function loadLocks() {
    const { data } = await supabase.from('resource_locks').select('*').order('acquired_at', { ascending: false }).limit(30);
    setLocks((data ?? []) as LockRow[]);
  }

  useEffect(() => {
    void loadLocks();
    const timer = window.setInterval(() => void loadLocks(), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  async function acquire(doc: DocumentRow) {
    setBusyId(doc.id); setMessage('');
    const { data, error } = await supabase.rpc('acquire_resource_lock', { p_resource_id: doc.id, p_resource_title: doc.title });
    if (error) {
      setMessage(error.message.includes('LOCK_HELD')
        ? 'Mutual exclusion enforced: another user currently holds this document. Wait for their lease to expire.'
        : 'Could not acquire the lock.');
    } else if (data) {
      setMessage(`Lease acquired. You hold this document until ${formatDateTime((data as LockRow).lease_expires_at)}.`);
    }
    setBusyId(null);
    void loadLocks();
  }

  async function release(docId: string) {
    setBusyId(docId);
    await supabase.rpc('release_resource_lock', { p_resource_id: docId });
    setBusyId(null);
    void loadLocks();
  }

  return (
    <section className="panel lab-panel">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">Operating systems · synchronization</span>
          <h2>Lock manager</h2>
          <p className="lab-sub">Acquiring a lock takes a 2-minute lease. The database's unique index guarantees only one holder at a time — mutual exclusion, enforced by a constraint, not by trust.</p>
        </div>
        <span className="lab-chip"><Lock size={13} /> leases auto-expire</span>
      </div>

      {message && <div className="lab-message">{message}</div>}

      <div className="lab-lock-list">
        {visible.slice(0, 6).map((doc) => {
          const mine = heldByMe(doc.id);
          const other = heldByOther(doc.id);
          return (
            <div className="lab-lock-row" key={doc.id}>
              <div className="file-icon"><FileText size={17} /></div>
              <div className="lab-lock-info">
                <strong>{doc.title}</strong>
                <span>{other ? `Held by ${other.holder_name} · expires ${formatDateTime(other.lease_expires_at)}` : mine ? 'Held by you' : 'Unlocked'}</span>
              </div>
              {mine ? (
                <button className="row-action-btn resolve" disabled={busyId === doc.id} onClick={() => void release(doc.id)}><LockOpen size={13} /> Release</button>
              ) : other ? (
                <span className="lab-chip locked"><Lock size={13} /> locked</span>
              ) : (
                <button className="row-action-btn review" disabled={busyId === doc.id} onClick={() => void acquire(doc)}><KeyRound size={13} /> Acquire</button>
              )}
            </div>
          );
        })}
        {visible.length === 0 && <div className="empty-state"><Lock size={22} /><strong>No documents</strong><p>Upload a file to try the lock manager.</p></div>}
      </div>
    </section>
  );
}

function StorageLab() {
  const [stats, setStats] = useState<StorageStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.rpc('db_storage_stats').then(({ data }) => {
      setStats((data ?? []) as StorageStat[]);
      setLoading(false);
    });
  }, []);

  return (
    <section className="panel lab-panel">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">DBMS · storage &amp; access paths</span>
          <h2>Database internals</h2>
          <p className="lab-sub">Live numbers from the database's own statistics collector: how many rows each table holds, whether the planner reads them via index or full scan, and how much space they occupy.</p>
        </div>
        <span className="lab-chip"><Database size={13} /> pg_catalog</span>
      </div>
      {loading ? (
        <div className="empty-state"><Database size={22} /><strong>Reading catalog…</strong></div>
      ) : stats.length === 0 ? (
        <div className="empty-state"><Database size={22} /><strong>No statistics yet</strong><p>The database collects these numbers as the workspace is used.</p></div>
      ) : (
        <div className="lab-stats-table">
          <div className="lab-st-head"><span>Table</span><span>Rows</span><span>Seq scans</span><span>Index scans</span><span>Indexes</span><span>Size</span></div>
          {stats.map((s) => (
            <div className="lab-st-row" key={s.table_name}>
              <span className="lab-pt-name">{s.table_name}</span>
              <span>{s.live_rows}</span>
              <span>{s.seq_scans}</span>
              <span>{s.index_scans}</span>
              <span>{s.index_count}</span>
              <span>{s.total_size}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
