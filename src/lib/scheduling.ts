export type SchedulableJob = {
  id: string;
  label: string;
  priority: number; // higher = more important
  burst: number; // estimated burst (ticks)
  arrival: number;
};

export type SchedAlgorithm = 'fcfs' | 'sjf' | 'priority' | 'rr';

export const algorithmLabels: Record<SchedAlgorithm, string> = {
  fcfs: 'First-Come, First-Served',
  sjf: 'Shortest Job First',
  priority: 'Priority',
  rr: 'Round Robin',
};

export const algorithmNotes: Record<SchedAlgorithm, string> = {
  fcfs: 'Non-preemptive. Jobs run in arrival order — simple, but a long job head-of-line blocks short ones (convoy effect).',
  sjf: 'Non-preemptive. The shortest pending job runs first — optimal average waiting time, but long jobs can starve.',
  priority: 'Non-preemptive. Highest-priority job runs first — matches how staff should weigh high-priority tickets.',
  rr: 'Preemptive with a 2-tick quantum. Fair turnaround for everyone, at the cost of context-switch overhead.',
};

export type GanttSlice = { jobId: string; label: string; start: number; end: number };

export type SchedResult = {
  gantt: GanttSlice[];
  perJob: Record<string, { start: number; completion: number; turnaround: number; waiting: number }>;
  avgWaiting: number;
  avgTurnaround: number;
  contextSwitches: number;
};

const QUANTUM = 2;

export function simulate(jobs: SchedulableJob[], algorithm: SchedAlgorithm, quantum: number = QUANTUM): SchedResult {
  const pending = jobs.map((j) => ({ ...j, remaining: j.burst }));
  const gantt: GanttSlice[] = [];
  const perJob: SchedResult['perJob'] = {};
  let now = 0;
  let contextSwitches = 0;

  const arrived = (t: number) => pending.filter((j) => j.arrival <= t && j.remaining > 0);
  const pick = (t: number): (typeof pending)[number] | undefined => {
    const ready = arrived(t);
    if (ready.length === 0) return undefined;
    if (algorithm === 'fcfs') return ready.sort((a, b) => a.arrival - b.arrival)[0];
    if (algorithm === 'sjf') return ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival)[0];
    return ready.sort((a, b) => b.priority - a.priority || a.arrival - b.arrival)[0];
  };

  if (algorithm !== 'rr') {
    for (;;) {
      const job = pick(now);
      if (!job) break;
      const start = now;
      now += job.remaining;
      job.remaining = 0;
      gantt.push({ jobId: job.id, label: job.label, start, end: now });
      perJob[job.id] = {
        start,
        completion: now,
        turnaround: now - job.arrival,
        waiting: now - job.arrival - job.burst,
      };
    }
  } else {
    const queue = [...pending].sort((a, b) => a.arrival - b.arrival);
    const readyQueue: typeof queue = [];
    let cursor = 0;
    for (;;) {
      while (cursor < queue.length && queue[cursor].arrival <= now) readyQueue.push(queue[cursor++]);
      const job = readyQueue.shift();
      if (!job) {
        if (cursor >= queue.length) break;
        now = queue[cursor].arrival;
        continue;
      }
      const run = Math.min(quantum, job.remaining);
      const start = now;
      now += run;
      job.remaining -= run;
      gantt.push({ jobId: job.id, label: job.label, start, end: now });
      contextSwitches += 1;
      while (cursor < queue.length && queue[cursor].arrival <= now) readyQueue.push(queue[cursor++]);
      if (job.remaining > 0) {
        readyQueue.push(job);
      } else {
        perJob[job.id] = {
          start: gantt.find((g) => g.jobId === job.id)!.start,
          completion: now,
          turnaround: now - job.arrival,
          waiting: now - job.arrival - job.burst,
        };
      }
    }
  }

  const ids = Object.keys(perJob);
  return {
    gantt,
    perJob,
    avgWaiting: ids.length ? ids.reduce((s, id) => s + perJob[id].waiting, 0) / ids.length : 0,
    avgTurnaround: ids.length ? ids.reduce((s, id) => s + perJob[id].turnaround, 0) / ids.length : 0,
    contextSwitches,
  };
}
