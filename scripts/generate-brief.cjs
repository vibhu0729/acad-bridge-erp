const PDFDocument = require('pdfkit');
const fs = require('fs');

const doc = new PDFDocument({ size: 'A4', margins: { top: 56, bottom: 56, left: 60, right: 60 } });
doc.pipe(fs.createWriteStream('AcadBridge_Project_Brief.pdf'));

const INK = '#1f2d30';
const MUTED = '#5d6f6d';
const ACCENT = '#2e6e66';
const LINE = '#d9e2e0';

function h1(text) {
  doc.moveDown(0.8).fontSize(17).fillColor(ACCENT).font('Helvetica-Bold').text(text, { characterSpacing: 0.2 });
  doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).lineWidth(0.8).strokeColor(LINE).stroke();
  doc.moveDown(0.5).font('Helvetica');
}
function h2(text) {
  doc.moveDown(0.5).fontSize(12.5).fillColor(INK).font('Helvetica-Bold').text(text);
  doc.moveDown(0.15).font('Helvetica');
}
function body(text) {
  doc.fontSize(10.5).fillColor(INK).text(text, { lineGap: 2.5 });
  doc.moveDown(0.3);
}
function bullet(text) {
  doc.fontSize(10.5).fillColor(INK).text(text, { indent: 14, bulletRadius: 1.8, lineGap: 2.2 });
}
function muted(text) {
  doc.fontSize(9).fillColor(MUTED).text(text, { lineGap: 2 });
  doc.moveDown(0.4);
}

// ---------- Title ----------
doc.fontSize(24).fillColor(INK).font('Helvetica-Bold').text('ACAD BRIDGE', { characterSpacing: 1.5 });
doc.fontSize(15).fillColor(ACCENT).text('Department Academic Workflow Platform', { characterSpacing: 0.3 });
doc.moveDown(0.4);
muted('A full-stack ERP-style web application demonstrating Operating System and DBMS concepts in a production scenario');
muted('Project code: OSDBMS-V-2026-T062  ·  Graphic Era (Deemed to be University), Dehradun  ·  Database: PostgreSQL (Supabase)');

// ---------- 1. Introduction ----------
h1('1. Project Overview');
body('Acad Bridge is a department-level academic workspace where students and teachers of a department interact in one shared platform. Students upload research papers and assignments for review, teachers review submissions and request files from students, both collaborate in Project-Based Learning (PBL) group chats, and a weekly timetable can be generated. An administrator oversees the entire system: approving new accounts, managing roles, and auditing every important action.');
body('Every new signup (student or teacher) is a PENDING account. The account request goes to the administrator, who approves or denies it from the User Management page after checking the requested role. Only approved accounts can access workspace data, and this rule is enforced inside the database itself, not just in the application screens.');
h2('Main modules');
bullet('Authentication and role-based onboarding (student / teacher / admin) with admin approval gate');
bullet('Academic file management with upload, versioning, review status and teacher feedback');
bullet('Request management: student-initiated requests and teacher-initiated file requests');
bullet('PBL interaction: shared group chat spaces for project-based learning');
bullet('System Lab: a demonstration of file/resource locking between concurrent users');
bullet('Timetable maker: automatic generation of a conflict-free weekly schedule');
bullet('Administration: user management with approval queue, role assignment, and audit logs');

// ---------- 2. DBMS ----------
doc.addPage();
h1('2. DBMS Concepts Implemented');
h2('2.1 Relational schema and keys (ER model)');
body('The database is a relational PostgreSQL database. Core entities and their relationships:');
bullet('profiles (1 : 1 with auth user) — id as PRIMARY KEY referencing auth.users(id) ON DELETE CASCADE');
bullet('documents (M : 1 with profiles) — owner_id foreign key; each academic file belongs to one owner');
bullet('document_requests (M : 1 with profiles, optional M : 1 with documents) — student requests on files');
bullet('file_requests (M : 1 with profiles on both sides) — teacher_id asks student_id for a file');
bullet('pbl_groups (M : 1 with profiles as supervisor/creator) and pbl_messages (M : 1 group, M : 1 sender)');
bullet('document_updates — comment thread (M : 1 with documents and author)');
bullet('audit_logs — append-only log of administrative actions (M : 1 with actor)');
body('Foreign key constraints with ON DELETE CASCADE guarantee referential integrity: deleting a user or document automatically removes dependent rows in a controlled way instead of leaving orphan records.');
h2('2.2 Constraints and data integrity (DDL)');
bullet('PRIMARY KEY and FOREIGN KEY constraints on every table');
bullet('CHECK constraints enforce valid domains, e.g. document status IN (draft, submitted, approved, needs_changes), file_size BETWEEN 0 AND 10 MB, approval IN (pending, approved, denied)');
bullet('NOT NULL and DEFAULT values keep every row in a valid state at insert time');
bullet('UNIQUE constraint on resource locks (one lock holder per resource) — used as a database-level mutex');
h2('2.3 Triggers (event-driven procedures)');
body('A database trigger on_auth_user_created fires AFTER INSERT ON auth.users. It executes handle_new_user(), which automatically creates a profile row for every new signup, reads the role the user requested (student or teacher) from the signup metadata, and inserts the profile with approval = pending. This shows data derived automatically at the database layer without any application code.');
h2('2.4 Stored functions (procedures) and privilege model');
bullet('current_user_role() — returns the caller role; SECURITY DEFINER function with a fixed search_path');
bullet('set_profile_role(user, role) — admin-only procedure for role management; raises an exception for non-admins');
bullet('set_user_approval(user, state, role) — admin-only procedure implementing the approve/deny workflow; prevents an admin from changing their own approval state');
bullet('is_approved() — boolean check used inside every security policy');
bullet('Privileges are granted per role (GRANT ... TO authenticated), including column-level grants such as UPDATE(full_name, department) so users can never update their own role column directly');
h2('2.5 Row Level Security (fine-grained, per-row authorization)');
body('Row Level Security (RLS) is the strongest DBMS feature in this project: authorization rules are attached to the table itself, so every SELECT/INSERT/UPDATE/DELETE is automatically filtered by the database engine, regardless of which client sends the query.');
bullet('Ownership policies, e.g. a student sees only documents WHERE owner_id = auth.uid(), while teachers/admins see all');
bullet('The approval gate: every workspace policy additionally requires is_approved(), so a pending or denied account cannot read or write any workspace data even with direct database access');
bullet('Separate USING (read filter) and WITH CHECK (write filter) clauses per command (SELECT, INSERT, UPDATE, DELETE) instead of a single blanket rule');
h2('2.6 Indexing');
body('Explicit indexes are created on frequently filtered/joined columns: documents(owner_id), documents(status), document_requests(requester_id), document_requests(status), audit_logs(created_at DESC). This keeps list views fast as the tables grow, an application of query optimization.');
h2('2.7 Transactions and ACID properties');
bullet('Atomicity: multi-row operations (e.g. creating a lock row, updating a request and its document together) run in single transactions; a failure rolls the whole operation back');
bullet('Consistency: constraints + triggers + policies guarantee the database moves only between valid states');
bullet('Concurrency: handled with database-level locking (Section 3) instead of application-level guesses');
bullet('Durability: committed data is persisted by PostgreSQL with write-ahead logging on the managed Supabase instance');
h2('2.8 Audit logging (accountability)');
body('An append-only audit_logs table records who did what, when: admin approvals, role changes, reviews. Only admins can read it, giving the system a complete, tamper-resistant history — the DBMS equivalent of an accountability journal.');

// ---------- 3. OS ----------
doc.addPage();
h1('3. Operating System Concepts Implemented');
h2('3.1 Mutual exclusion and critical sections (resource locking)');
body('The System Lab demonstrates the classic OS problem: two users must not edit the same academic resource at the same time. The solution is a lock manager built on the resource_locks table — a database-backed mutex:');
bullet('acquire_resource_lock() is the entry to the critical section: it tries to take the lock for (user, resource)');
bullet('A UNIQUE constraint on resource_id makes the database itself the arbiter: if user B tries to acquire while user A holds it, the INSERT violates uniqueness and the call fails with LOCK_HELD — this is mutual exclusion enforced atomically by the DBMS kernel, avoiding the TOCTOU (check-then-act) race condition');
bullet('release_resource_lock() exits the critical section; only the lock holder (or an admin) may release it');
h2('3.2 Deadlock avoidance with leases (TTL)');
body('A crashed or disconnected user could hold a lock forever — the equivalent of a process dying while holding a semaphore. Each lock carries lease_expires_at (a 2-minute lease) and every acquire attempt first runs expire_stale_locks(), which reclaims expired leases. The holder periodically renews its lease (re-acquire extends expiry), exactly like lease-based distributed locking or watchdog renewal in OS schedulers. This guarantees liveness: no permanent deadlock, and a stale holder cannot block others.');
h2('3.3 Race conditions and atomic operations');
body('All lock decisions happen inside a single atomic database operation (the UNIQUE-constrained insert / conditional UPDATE ... RETURNING), never as a client-side "check then insert". This demonstrates the OS principle that a critical section must be entered through an indivisible (atomic) primitive.');
h2('3.4 Process states and admission control (approval workflow)');
body('The account approval gate is a state machine managed by the database:');
body('signup  ->  PENDING  --admin approves-->  APPROVED  --admin denies-->  DENIED');
bullet('A pending account is "blocked at the entry gate": it can authenticate but every resource access policy fails, like a process admitted to the system but waiting for a resource permit');
bullet('Transition rules live in the set_user_approval() procedure — only the admin (the "scheduler" of the system) can move an account between states');
h2('3.5 Scheduling (timetable generation)');
body('The timetable maker solves a constrained scheduling problem similar to CPU/task scheduling: classes (tasks) must be placed into weekly time slots without two sections or teachers overlapping in one slot (conflict-free allocation). The scheduling module backtracks over slot choices and validates hard constraints before placing an entry, illustrating resource allocation and scheduling under constraints.');
h2('3.6 Concurrency and multi-user environment');
body('The whole application is a concurrent multi-user system: many students and teachers operate on shared tables simultaneously. The database serializes conflicting writes, the lock table coordinates shared-resource access, and realtime chat (PBL groups) demonstrates inter-process communication style message passing between users.');
h2('3.7 Protection and access control (security rings)');
body('Roles (student / teacher / admin) mirror OS protection domains: each role has a strictly larger set of permitted operations, and role switching is only possible through a privileged, admin-only procedure — the database equivalent of a system call gate rather than direct memory (table) access.');

// ---------- 4. Security & stack ----------
h1('4. Security Summary');
bullet('Password authentication handled by the Supabase auth service; passwords are stored only as salted hashes');
bullet('All authorization enforced by Row Level Security inside PostgreSQL — the client cannot bypass it');
bullet('Column-level privileges prevent users from escalating their own role');
bullet('Private file storage: uploads live in user-scoped folders, downloads use short-lived signed URLs');
bullet('Generic error messages in the UI avoid leaking internal details to end users');

h1('5. Technology Stack');
bullet('Frontend: React + TypeScript (Vite), modern component design with role-aware navigation');
bullet('Backend / DBMS: PostgreSQL (Supabase) — tables, constraints, triggers, stored functions, Row Level Security, indexes, audit logs');
bullet('File storage: private bucket with signed-URL downloads');
bullet('Hosting model: serverless — the browser talks directly to the database under RLS, so the DBMS itself is the application server');

doc.moveDown(1);
doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).lineWidth(0.8).strokeColor(LINE).stroke();
doc.moveDown(0.5);
muted('Acad Bridge — Project Brief. Focus: OS and DBMS concepts. Generated for academic evaluation.');

doc.end();
console.log('PDF written');
