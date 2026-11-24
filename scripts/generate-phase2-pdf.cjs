const PDFDocument = require('pdfkit');
const fs = require('fs');

const output = 'public/Acadbridge_.pdf';
const WIDTH = 1280;
const HEIGHT = 720;
const doc = new PDFDocument({ size: [WIDTH, HEIGHT], margin: 0, autoFirstPage: false });
doc.pipe(fs.createWriteStream(output));

const NAVY = '#173f73';
const BLUE = '#2a558a';
const ORANGE = '#e36b4b';
const DARK = '#1f2d3d';
const GREY = '#617083';
const LIGHT = '#edf3f9';
const PALE = '#f7fafc';
const LINE = '#cdd9e5';
const GREEN = '#3d806b';

function addPage(title, page) {
  doc.addPage();
  doc.rect(0, 0, WIDTH, 6).fill(NAVY);
  doc.font('Helvetica-Bold').fontSize(34).fillColor(NAVY).text(title, 80, 72, { width: 1000 });
  doc.moveTo(80, 148).lineTo(1200, 148).lineWidth(2).strokeColor(NAVY).stroke();
  footer(page);
}

function footer(page) {
  doc.font('Helvetica').fontSize(13).fillColor(NAVY)
    .text('Department of Computer Science & Engineering | Graphic Era (Deemed to be University)', 24, 684, { width: 1040 });
  doc.text(`${page}/17`, 1165, 684, { width: 80, align: 'right' });
}

function logo(x, y, scale = 1) {
  doc.roundedRect(x, y, 52 * scale, 52 * scale, 8 * scale).fill(ORANGE);
  doc.font('Helvetica-Bold').fontSize(32 * scale).fillColor('#ffffff').text('A', x + 15 * scale, y + 8 * scale);
  doc.font('Helvetica-Bold').fontSize(22 * scale).fillColor(NAVY).text('acadbridge', x + 70 * scale, y + 14 * scale);
}

function box(x, y, w, h, fill = LIGHT, radius = 9) {
  doc.roundedRect(x, y, w, h, radius).fillAndStroke(fill, '#e3ebf3');
}

function label(text, x, y, w, color = BLUE, size = 24) {
  doc.font('Helvetica').fontSize(size).fillColor(color).text(text, x, y, { width: w });
}

function bold(text, x, y, w, size = 22, color = DARK) {
  doc.font('Helvetica-Bold').fontSize(size).fillColor(color).text(text, x, y, { width: w });
}

function para(text, x, y, w, size = 20, color = DARK, options = {}) {
  doc.font('Helvetica').fontSize(size).fillColor(color).text(text, x, y, { width: w, lineGap: options.lineGap ?? 4, align: options.align });
}

function bullet(text, x, y, w, size = 20, color = DARK) {
  doc.fillColor(NAVY).circle(x + 8, y + 11, 5).fill();
  para(text, x + 24, y, w - 24, size, color, { lineGap: 3 });
}

function numbered(n, text, x, y, w, size = 20) {
  bold(`${n}.`, x, y, 30, size, NAVY);
  para(text, x + 34, y, w - 34, size, DARK, { lineGap: 3 });
}

function arrow(x1, y1, x2, y2, color = ORANGE) {
  doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(3).strokeColor(color).stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const size = 10;
  doc.moveTo(x2, y2).lineTo(x2 - size * Math.cos(angle - Math.PI / 6), y2 - size * Math.sin(angle - Math.PI / 6)).lineTo(x2 - size * Math.cos(angle + Math.PI / 6), y2 - size * Math.sin(angle + Math.PI / 6)).closePath().fill(color);
}

function pill(text, x, y, w, color = NAVY) {
  doc.roundedRect(x, y, w, 30, 15).fill(color);
  doc.font('Helvetica-Bold').fontSize(14).fillColor('#ffffff').text(text, x, y + 8, { width: w, align: 'center' });
}

function tableHeader(labels, xs, y, widths) {
  doc.rect(xs[0] - 8, y - 8, xs[xs.length - 1] - xs[0] + widths[widths.length - 1] + 16, 42).fill(NAVY);
  labels.forEach((text, i) => bold(text, xs[i], y, widths[i], 16, '#ffffff'));
}

function tableRow(values, xs, y, widths, height = 54) {
  doc.rect(xs[0] - 8, y - 8, xs[xs.length - 1] - xs[0] + widths[widths.length - 1] + 16, height).fill(PALE).stroke(LINE);
  values.forEach((text, i) => para(text, xs[i], y, widths[i], 16, DARK, { lineGap: 2 }));
}

// 1. Cover
{
  doc.addPage();
  doc.rect(0, 0, WIDTH, 6).fill(NAVY);
  logo(90, 78, 1.1);
  doc.circle(1165, 90, 34).fill(LIGHT).stroke(LINE);
  doc.font('Helvetica-Bold').fontSize(18).fillColor(NAVY).text('GEU', 1142, 82);
  doc.font('Helvetica-Bold').fontSize(56).fillColor(NAVY).text('PROJECT-BASED LEARNING', 175, 184, { width: 930, align: 'center' });
  doc.font('Helvetica').fontSize(34).fillColor('#111111').text('PHASE-II EVALUATION', 300, 276, { width: 680, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(30).fillColor(GREY).text('AcadBridge:', 196, 344);
  doc.font('Helvetica-Bold').fontSize(30).fillColor('#111111').text(' Student-Teacher Interaction Platform', 380, 344);
  doc.font('Helvetica').fontSize(28).fillColor(NAVY).text('Team ID: T062', 0, 397, { width: WIDTH, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(22).fillColor('#111111').text('Department of Computer Science & Engineering', 0, 540, { width: WIDTH, align: 'center' });
  doc.font('Helvetica').fontSize(20).fillColor('#222222').text('Graphic Era (Deemed to be University), Dehradun', 0, 574, { width: WIDTH, align: 'center' });
  doc.font('Helvetica').fontSize(18).fillColor('#222222').text('Academic Session 2026-27', 0, 607, { width: WIDTH, align: 'center' });
}

// 2. Team
addPage('Team & Mentor Details', 2);
box(68, 210, 555, 232);
label('Team Information', 80, 225, 480, BLUE, 28);
bold('Team Name:', 80, 276, 180, 21); label('QueryCrew', 280, 276, 280, DARK, 21);
bold('Team ID:', 80, 311, 180, 21); label('T062', 280, 311, 280, DARK, 21);
bold('Semester:', 80, 346, 180, 21); label('5th', 280, 346, 280, DARK, 21);
bold('Section:', 80, 381, 180, 21); label('MI2, E, H', 280, 381, 280, DARK, 21);
bold('Project:', 80, 416, 180, 21); label('AcadBridge', 280, 416, 280, DARK, 21);
box(650, 210, 565, 232);
label('Team Members', 666, 225, 500, BLUE, 28);
numbered(1, 'Vibhu Sharma - 24021055 (Team Lead)', 670, 282, 500, 20);
numbered(2, 'Rakshit Sharma - 240211352', 670, 325, 500, 20);
numbered(3, 'Vansh Jain - 240211250', 670, 368, 500, 20);
box(68, 470, 1147, 105);
label('Mentor', 80, 485, 200, BLUE, 27);
bold('Mr. Manoj Diwakar', 80, 529, 500, 22);
para('AcadBridge is a multi-user academic workspace for secure file workflows, teacher-student collaboration, operating-system demonstrations, and database-backed access control.', 80, 615, 1110, 18, GREY);

// 3. Recap
addPage('Phase-I Recap & Phase-II Implementation', 3);
box(68, 190, 1147, 150);
label('Phase-I Status', 80, 205, 500, BLUE, 27);
para('Phase-I established the AcadBridge concept as a shared academic workspace. Phase-II turns that idea into a working multi-user prototype with authentication, role-aware access, file workflows, requests, collaboration, database security, and OS demonstrations.', 80, 248, 1090, 20);
bold('Feedback Incorporated', 80, 390, 440, 24, NAVY);
bold('Implemented in Phase-II', 650, 390, 500, 24, NAVY);
bullet('Clarify user roles and access permissions.', 82, 440, 480, 18);
bullet('Explain how files are submitted and shared.', 82, 493, 480, 18);
bullet('Show the system workflow and working prototype.', 82, 546, 480, 18);
bullet('Email/password sign-in with student, teacher, and admin roles.', 652, 440, 530, 18);
bullet('Secure file workspace with review status, feedback, categories, and version number.', 652, 493, 530, 18);
bullet('PBL groups, file requests, timetable generation, resource locking, and database statistics.', 652, 546, 530, 18);

// 4. Problem and objectives
addPage('Problem Statement & Finalized Objectives', 4);
box(68, 190, 1147, 135);
label('Problem Statement', 80, 205, 500, BLUE, 27);
para('Students and teachers need one trusted workspace to organize academic files, submit work, request documents, review progress, and collaborate. Shared resources also need clear role permissions, approval workflows, concurrency protection, and a reliable history of changes.', 80, 248, 1090, 21);
bold('Finalized Objectives', 80, 368, 600, 27, NAVY);
numbered(1, 'Provide sign-in and role-based access for students, teachers, and administrators.', 100, 420, 1080, 19);
numbered(2, 'Support file upload, download, organization, version tracking, submission, and teacher feedback.', 100, 462, 1080, 19);
numbered(3, 'Allow controlled sharing through requests, PBL groups, and role-aware database policies.', 100, 504, 1080, 19);
numbered(4, 'Demonstrate OS concepts: CPU scheduling, mutual exclusion, leases, race prevention, and concurrency.', 100, 546, 1080, 19);
numbered(5, 'Demonstrate DBMS concepts: relational schema, constraints, triggers, RLS, indexes, functions, and audit logs.', 100, 588, 1080, 19);

// 5. ER model
addPage('Database ER Model - PostgreSQL', 5);
para('AcadBridge uses a relational PostgreSQL database. Each operational area is represented by connected tables with primary keys, foreign keys, constraints, and role-aware policies.', 80, 178, 1100, 19, GREY);
box(80, 245, 215, 132, LIGHT); bold('PROFILES', 98, 262, 180, 20, NAVY); label('users, roles, approval', 98, 305, 180, 14); label('department, email', 98, 335, 180, 14);
box(370, 220, 225, 165, '#f1f7f4'); bold('DOCUMENTS', 390, 238, 190, 20, GREEN); label('owner, title, category', 390, 278, 190, 14); label('status, feedback, version', 390, 307, 190, 14); label('storage path, dates', 390, 336, 190, 14);
box(675, 220, 225, 165, LIGHT); bold('REQUESTS', 695, 238, 190, 20, NAVY); label('document requests', 695, 278, 190, 14); label('teacher file requests', 695, 307, 190, 14); label('priority, status', 695, 336, 190, 14);
box(980, 245, 215, 132, '#fff3ed'); bold('AUDIT LOGS', 998, 262, 180, 20, ORANGE); label('actor, action, time', 998, 305, 180, 14); label('admin visibility', 998, 335, 180, 14);
arrow(295, 310, 370, 300); arrow(595, 300, 675, 300); arrow(900, 300, 980, 310);
box(220, 480, 235, 120, '#fff3ed'); bold('PBL GROUPS', 240, 498, 200, 20, ORANGE); label('topics, supervisors', 240, 538, 190, 14); label('messages, senders', 240, 566, 190, 14);
box(530, 480, 235, 120, LIGHT); bold('RESOURCE LOCKS', 550, 498, 205, 20, NAVY); label('holder and lease', 550, 538, 190, 17); label('one active holder', 550, 566, 190, 17);
box(840, 480, 235, 120, '#f1f7f4'); bold('TIMETABLE', 860, 498, 200, 20, GREEN); label('sections, subjects', 860, 538, 190, 17); label('generated entries', 860, 566, 190, 17);
arrow(478, 385, 340, 480); arrow(655, 385, 650, 480); arrow(828, 385, 950, 480);

// 6 architecture
addPage('Updated System Architecture / Workflow', 6);
box(80, 212, 200, 110, LIGHT); bold('React client', 100, 238, 160, 24, NAVY); label('role-aware UI', 100, 280, 160, 17);
box(365, 212, 200, 110, '#fff3ed'); bold('Supabase Auth', 385, 238, 165, 24, ORANGE); label('email/password', 385, 280, 160, 17);
box(650, 212, 220, 110, '#f1f7f4'); bold('PostgreSQL', 670, 238, 180, 24, GREEN); label('RLS + functions', 670, 280, 180, 17);
box(955, 212, 220, 110, LIGHT); bold('Private Storage', 975, 238, 180, 24, NAVY); label('signed downloads', 975, 280, 180, 17);
arrow(280, 267, 365, 267); arrow(565, 267, 650, 267); arrow(870, 267, 955, 267);
box(120, 405, 1030, 190, PALE);
label('Request workflow', 150, 425, 300, BLUE, 25);
numbered(1, 'User signs in; the profile role and approval state are loaded.', 165, 470, 470, 18);
numbered(2, 'The client reads and writes only through authenticated database access.', 165, 514, 470, 18);
numbered(3, 'Row Level Security checks role, ownership, and approval before each operation.', 165, 558, 470, 18);
numbered(4, 'Files, reviews, locks, requests, PBL messages, and timetable rows persist in PostgreSQL.', 680, 470, 420, 18);
numbered(5, 'Administrative actions are recorded in the audit log.', 680, 514, 420, 18);
numbered(6, 'OS Lab exposes scheduling, locking, and database statistics using live workspace data.', 680, 558, 420, 18);

// 7 modules
addPage('Module Design & Functional Requirements', 7);
bold('Major Modules', 80, 192, 430, 26, NAVY);
bold('Functional Requirements', 650, 192, 500, 26, NAVY);
numbered(1, 'Authentication and admin approval gate', 90, 245, 470, 20);
numbered(2, 'Academic document workspace', 90, 294, 470, 20);
numbered(3, 'Student requests and teacher file requests', 90, 343, 470, 20);
numbered(4, 'PBL groups and shared messages', 90, 392, 470, 20);
numbered(5, 'System Lab: scheduling, locks, storage statistics', 90, 441, 470, 20);
numbered(6, 'Timetable maker and admin user management', 90, 490, 470, 20);
box(660, 230, 540, 345, LIGHT);
bullet('Students upload assignments, research papers, notes, and projects.', 680, 258, 500, 18);
bullet('Teachers review files, provide feedback, and request specific uploads.', 680, 320, 500, 18);
bullet('Administrators approve accounts, assign roles, view activity, and generate timetables.', 680, 382, 500, 18);
bullet('All approved users see only the records allowed by their role and ownership.', 680, 444, 500, 18);
bullet('The database remains the final authority for access decisions.', 680, 506, 500, 18);

// 8 stack
addPage('Technology Stack & Development Methodology', 8);
box(68, 205, 555, 360);
label('Technology Stack', 84, 222, 460, BLUE, 28);
bullet('Frontend: React + TypeScript with Vite', 90, 280, 480, 20);
bullet('UI: responsive CSS, Lucide icons, role-aware navigation', 90, 330, 480, 20);
bullet('Database: PostgreSQL through Supabase', 90, 380, 480, 20);
bullet('Authentication: Supabase email/password auth', 90, 430, 480, 20);
bullet('Storage: private academic-files bucket with signed URLs', 90, 480, 480, 20);
bullet('Source structure: React views, shared types, scheduling and timetable utilities', 90, 530, 480, 20);
box(650, 205, 565, 360);
label('Development Methodology', 666, 222, 500, BLUE, 28);
numbered(1, 'Requirements and academic workflow analysis', 675, 282, 500, 20);
numbered(2, 'Relational schema and security policy design', 675, 334, 500, 20);
numbered(3, 'Role-aware module and interface development', 675, 386, 500, 20);
numbered(4, 'OS and DBMS concept demonstrations with live data', 675, 438, 500, 20);
numbered(5, 'Workflow validation, build verification, and documentation', 675, 490, 500, 20);

// 9 course concepts
addPage('Implementation of PBL Course Concepts', 9);
tableHeader(['Course', 'Concepts implemented in AcadBridge', 'Project area'], [90, 300, 925], 205, [190, 590, 250]);
tableRow(['Operating\nSystems', 'CPU scheduling of documents and requests; FCFS, SJF, Priority, and Round Robin; mutual exclusion with lease-based resource locks; race prevention; process states through approval workflow; concurrency.'], [90, 300, 925], 264, [190, 590, 250], 142);
tableRow(['DBMS', 'Relational PostgreSQL tables; primary and foreign keys; constraints; trigger-created profiles; stored functions; Row Level Security; indexes; audit logs; private storage; database catalog statistics.'], [90, 300, 925], 422, [190, 590, 250], 142);
box(80, 595, 1120, 55, LIGHT);
label('Course connection', 100, 608, 210, BLUE, 20);
para('The project uses database operations to enforce correctness and operating-system ideas to explain how shared work is scheduled and synchronized.', 320, 608, 840, 18);

// 10 scheduling
addPage('Operating Systems Lab - CPU Scheduling', 10);
box(70, 190, 1140, 125, '#f1f7f4');
label('Review-queue scheduler', 90, 208, 500, GREEN, 27);
para('Open documents, submission requests, and teacher file requests are treated as processes. File size estimates burst time and ticket priority influences process priority.', 90, 250, 1080, 20);
pill('FCFS', 95, 360, 145, NAVY); pill('SJF', 270, 360, 145, BLUE); pill('Priority', 445, 360, 145, ORANGE); pill('Round Robin', 620, 360, 185, GREEN);
label('Each algorithm produces a Gantt chart and reports:', 95, 425, 620, 21, DARK);
bullet('Average waiting time', 110, 470, 300, 19);
bullet('Average turnaround time', 110, 520, 330, 19);
bullet('Completion time per process', 505, 470, 330, 19);
bullet('Context switches for Round Robin', 505, 520, 370, 19);
box(920, 350, 250, 210, LIGHT);
label('OS mapping', 940, 372, 200, BLUE, 22);
para('A document or request waits in a ready queue, receives CPU-like service, completes, or remains pending. Round Robin uses a 2-tick quantum to demonstrate fairness and context switching.', 940, 420, 205, 18, DARK, { lineGap: 4 });

// 11 locking
addPage('Operating Systems Lab - Mutual Exclusion & Locks', 11);
box(75, 195, 500, 355, LIGHT);
label('Critical section', 98, 220, 400, BLUE, 27);
para('Only one user should hold an editing lock for a document at a time. The database-backed lock manager makes this rule atomic.', 98, 270, 430, 20);
numbered(1, 'User calls acquire_resource_lock().', 105, 352, 415, 19);
numbered(2, 'A unique active-lock index allows one holder.', 105, 397, 415, 19);
numbered(3, 'A competing request receives LOCK_HELD.', 105, 442, 415, 19);
numbered(4, 'The holder releases it or the lease expires.', 105, 487, 415, 19);
box(650, 230, 190, 100, '#f1f7f4'); bold('User A', 700, 260, 100, 25, GREEN); label('holds lock', 690, 300, 120, 17);
box(950, 230, 190, 100, '#fff3ed'); bold('User B', 1000, 260, 100, 25, ORANGE); label('requests lock', 975, 300, 140, 17);
arrow(840, 280, 950, 280, ORANGE);
box(770, 405, 260, 125, NAVY); bold('resource_locks', 800, 430, 200, 23, '#ffffff'); label('holder + expiry + status', 790, 475, 220, 17, '#ffffff');
arrow(745, 330, 850, 405, NAVY); arrow(1045, 330, 950, 405, NAVY);
box(655, 575, 500, 55, LIGHT);
para('The 2-minute lease reclaims stale locks after a crash or disconnect, preventing a permanent wait.', 675, 590, 460, 18);

// 12 DBMS
addPage('DBMS Implementation - Integrity, Security & Performance', 12);
box(68, 190, 550, 375, LIGHT);
label('Data integrity', 88, 210, 450, BLUE, 27);
bullet('Primary keys identify every row.', 90, 265, 470, 19);
bullet('Foreign keys connect profiles, files, requests, messages, and timetable rows.', 90, 315, 470, 19);
bullet('CHECK constraints restrict document status, roles, approvals, and request states.', 90, 365, 470, 19);
bullet('Trigger creates a pending profile after signup.', 90, 415, 470, 19);
bullet('Stored functions protect role and approval changes.', 90, 465, 470, 19);
bullet('Indexes support owner, status, request, and timestamp queries.', 90, 515, 470, 19);
box(650, 190, 565, 375, '#f1f7f4');
label('Security and observability', 670, 210, 500, GREEN, 27);
bullet('Row Level Security filters every database operation.', 672, 265, 490, 19);
bullet('Students access their own files; staff coordinate academic work; admins manage the workspace.', 672, 315, 490, 19);
bullet('Approval state is checked before workspace data is available.', 672, 385, 490, 19);
bullet('Audit logs record important administrative activity.', 672, 435, 490, 19);
bullet('System Lab reads pg_catalog statistics for rows, scans, indexes, and table size.', 672, 485, 490, 19);

// 13 progress
addPage('Development & Implementation Progress', 13);
tableHeader(['Module', 'Status', 'Current implementation'], [90, 385, 585], 200, [265, 180, 570]);
tableRow(['Authentication and approval', 'Implemented', 'Sign-in, signup, pending approval, approved and denied states.'], [90, 385, 585], 260, [265, 180, 570], 58);
tableRow(['File workspace', 'Implemented', 'Upload, categories, status, feedback, version number, private storage.'], [90, 385, 585], 326, [265, 180, 570], 58);
tableRow(['Requests and collaboration', 'Implemented', 'Document requests, teacher file requests, PBL groups, and messages.'], [90, 385, 585], 392, [265, 180, 570], 58);
tableRow(['OS + DBMS System Lab', 'Implemented', 'Scheduling algorithms, locks with leases, and database storage statistics.'], [90, 385, 585], 458, [265, 180, 570], 58);
tableRow(['Timetable maker', 'Implemented', 'Admin setup and conflict-aware generation for sections and subjects.'], [90, 385, 585], 524, [265, 180, 570], 58);
box(185, 600, 910, 70, LIGHT);
para('Current prototype status: core academic, OS, and DBMS workflows are implemented and connected to the managed database.', 205, 615, 870, 17, DARK, { align: 'center' });

// 14 demo
addPage('Working Prototype / Demonstration', 14);
bold('Implemented Features', 80, 198, 450, 27, NAVY);
bullet('Student and teacher sign-in with role selection during signup.', 92, 250, 470, 19);
bullet('Admin user-management queue for approving accounts and changing roles.', 92, 302, 470, 19);
bullet('Academic files with categories, review status, feedback, and secure download.', 92, 354, 470, 19);
bullet('Requests, teacher file requests, and fulfilment by uploading a document.', 92, 406, 470, 19);
bullet('PBL group spaces with shared student-teacher messages.', 92, 458, 470, 19);
bullet('System Lab and timetable maker available from the workspace navigation.', 92, 510, 470, 19);
box(650, 190, 540, 365, LIGHT);
label('Prototype screens', 675, 210, 450, BLUE, 27);
box(690, 270, 210, 205, '#19383e');
label('acadbridge', 710, 290, 170, 17, '#ffffff');
label('One workspace.', 710, 345, 170, 21, '#ffffff');
label('Every contribution.', 710, 373, 180, 21, ORANGE);
pill('Sign in', 730, 425, 125, ORANGE);
box(940, 270, 210, 205, '#ffffff');
label('Dashboard', 960, 292, 160, 18, NAVY);
box(960, 335, 160, 30, LIGHT); label('Documents', 975, 342, 130, 14, DARK);
box(960, 377, 160, 30, LIGHT); label('System Lab', 975, 384, 130, 14, DARK);
box(960, 419, 160, 30, LIGHT); label('Timetable', 975, 426, 130, 14, DARK);
para('The demonstration explains how the same workspace exposes different actions to students, teachers, and administrators.', 675, 515, 490, 18, GREY);

// 15 validation
addPage('Testing, Results & Validation', 15);
tableHeader(['Validation area', 'Expected result', 'Current result'], [90, 385, 820], 205, [275, 415, 360]);
tableRow(['Authentication', 'Approved users can enter; pending users wait for approval.', 'Implemented in the prototype.'], [90, 385, 820], 264, [275, 415, 360], 56);
tableRow(['File workflow', 'Users can upload, view, review, and fulfil requests.', 'Implemented with database-backed records.'], [90, 385, 820], 330, [275, 415, 360], 56);
tableRow(['Access control', 'Role and ownership rules restrict records.', 'Enforced by PostgreSQL RLS.'], [90, 385, 820], 396, [275, 415, 360], 56);
tableRow(['OS scheduling', 'Four scheduling algorithms produce metrics and a Gantt chart.', 'Available in System Lab.'], [90, 385, 820], 462, [275, 415, 360], 56);
tableRow(['Resource locking', 'Only one active holder can edit a resource.', 'Lease-based lock workflow implemented.'], [90, 385, 820], 528, [275, 415, 360], 56);
box(85, 620, 1110, 42, '#f1f7f4');
para('Validation focus: correctness of role access, persistence, concurrency handling, timetable generation, and visible user feedback.', 105, 632, 1070, 17, DARK, { align: 'center' });

// 16 contribution
addPage('Individual Contribution', 16);
tableHeader(['Member', 'Role', 'Technical contribution'], [100, 330, 510], 205, [210, 150, 650]);
tableRow(['Vibhu Sharma', 'Team Lead', 'Authentication, admin approval gate, role management, workspace integration, and overall project coordination.'], [100, 330, 510], 264, [210, 150, 650], 92);
tableRow(['Rakshit Sharma', 'Team Member', 'Teacher and student workflows, document requests, file requests, PBL interaction, and interface flows.'], [100, 330, 510], 370, [210, 150, 650], 92);
tableRow(['Vansh Jain', 'Team Member', 'DBMS responsibility, relational schema, security policies, database functions, and teacher-student workflow support.'], [100, 330, 510], 476, [210, 150, 650], 92);
box(120, 605, 1040, 48, LIGHT);
para('Each member should be prepared to explain and demonstrate their individual technical contribution.', 145, 620, 990, 18, DARK, { align: 'center' });

// 17 roadmap / closing
addPage('Challenges, Roadmap & Expected Outcomes', 17);
box(70, 190, 520, 310, LIGHT);
label('Challenges addressed', 90, 210, 450, BLUE, 26);
bullet('Designing role-aware workflows for three user types.', 95, 265, 450, 19);
bullet('Keeping file access secure while supporting collaboration.', 95, 315, 450, 19);
bullet('Making locks and approval decisions atomic at the database layer.', 95, 365, 450, 19);
bullet('Connecting academic workflows with visible OS and DBMS demonstrations.', 95, 415, 450, 19);
box(650, 190, 560, 310, '#f1f7f4');
label('Phase-III roadmap', 670, 210, 500, GREEN, 26);
numbered(1, 'Expand multi-user testing with more sample accounts and files.', 675, 265, 500, 19);
numbered(2, 'Add more reporting and teacher review analytics.', 675, 315, 500, 19);
numbered(3, 'Improve timetable constraints and export options.', 675, 365, 500, 19);
numbered(4, 'Complete final documentation, screenshots, and demonstration script.', 675, 415, 500, 19);
box(155, 535, 970, 115, '#fff3ed');
logo(190, 550, 0.55);
bold('Expected outcome:', 360, 565, 230, 21, ORANGE);
para('A secure, database-backed academic platform that clearly demonstrates OS scheduling, synchronization, concurrency, and DBMS design in one working project.', 600, 555, 490, 15, DARK, { lineGap: 3 });

// finish

doc.end();
console.log(`Updated ${output}`);
