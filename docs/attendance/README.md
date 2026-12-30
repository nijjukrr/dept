# INCEPTRON attendance implementation and review

Branch `feature/attendance-management-system` starts at `eace0ff` on `inceptron-next`. The portal uses its existing React router, Axios client, JWT authentication, Express API, Supabase/PostgreSQL schema, student photos, notifications, class assignments and OD decisions. The new page is `/attendance`. This work is local. No production data, database, deployment or main branch has been changed.

## Try the feature with fictional records

1. In one browser tab, choose **Advisor demo → Attendance**. Choose a working date on or before today. Search for DEMO001, select Ari Aster, mark absent and optionally enter a reason. Save a draft. Mark remaining students present and review the class counts before confirming.
2. Log out, choose **Student demo**, then open **Notifications → Marked absent**. Select the day on the calendar. The student sees the reason, credited percentage, remaining allowance, projection, monthly trend and history. Students cannot edit marks.
3. The advisor can open the submitted day and request a correction with a reason. Choose **HOD demo → Attendance Management**. Open the request under **Submissions and correction requests**, amend the mark and confirm the reason. Check the student view again.
4. For the late OD case, submit attendance seven days before today on a working weekday. As HOD, use **OD → Load past event for follow-up**. Return to attendance analytics and review the flagged day. The new OD appears as a locked correction preview. Confirm the change. Approved team members are matched through the existing OD membership too.
5. Use **Analytics** to filter, sort or open student details. Export the filtered rows in any of the three formats. **Extended leave** requires more than ten counted absences by default. A fresh demo starts with no attendance. Demo data stays in this tab, across role changes. Closing the tab clears the demonstration. Only the first fictional student has an interactive inbox. Staff receive threshold alerts for all demo students.

### Screenshots

The advisor view uses a saved draft. The student and HOD views use synthetic multi-week histories with a fixed browser date to illustrate the graphs, statuses and filters.

[Advisor register](teacher.png) · [Student calendar](student.png) · [HOD analytics](hod.png)

## Decisions and calculations

- The portal is scoped to CSE. A class is identified by batch and section, for example 2025-2029 and CSE-A. The existing timeline stores published documents, with no shared attendance term ID. The admin can copy opening and last-working-day dates from a published plan, check them, then create a term for the batch, year and semester. Each batch has its own calendar and may have different rules. Select the relevant batch and semester for department analytics. The department report covers all matching sections of that term.
- Dates use the India calendar. Monday through Friday are normally eligible. Public and college holidays and cancelled dates close a day. A working override, examination or working Saturday opens it. Future days cannot be submitted. Finalized dates cannot be converted to holidays. Drafts do not count.
- New policies default to 120 planned days, 13 permitted absences, an early reminder at 8 and a warning at 10. The admin can set other values when creating the term. Thresholds must be ordered and leave room for extended leave. Terms for the same batch cannot overlap. The policy is fixed on creation to protect historical results. An admin must check that the calendar can accommodate the planned total before starting. Submission stops at the planned day count.
- Present and approved OD earn credit by default. Absent, approved leave and medical leave use the absence allowance by default. The administrator can independently classify OD and each leave type as credit, counted absence, or neither. A finalized day with neither still participates in the denominator. Advisors record leave after institutional approval. There is no separate medical document workflow.
- Current attendance is 100 × credited days / finalized days. No submissions show a dash. A projection assumes all remaining planned days are credited. For 40 credited out of 50 completed, the current value is 80% and the 120-day projection is 91.67%. Thirteen and fourteen absences project to 89.17% and 88.33% respectively when the other days earn credit. The remaining allowance stops at zero. Excess is shown separately.
- The daily register uses a debounced search on the assigned roster and limits initial photo lookups. Pending students require an explicit choice. Undo retains up to 30 recent changes. Teachers can return to saved drafts through Analytics. Save before leaving the page. Final corrections require HOD or admin authorization and a reason. A review with unchanged marks can close an unwarranted request. The original submitter stays on the sheet and the audit identifies the reviewer.
- Analytics include date and class comparisons, daily and monthly credit rates, attendance distribution, repeated absence (at least two actual absences in the selected period), pending registers and risk counts. Department percentages are weighted by finalized student-days. Date filters affect counts and rates. Risk and allowance use the entire semester. Today filters use today's India date. Extended leave includes maximum and violation students too.

### Inbox rules

| New counted total | Student | Assigned advisors | Department heads and CSE administrators |
|---|---|---|---|
| 8 | Early reminder | | |
| 10 | Warning and dashboard alert | | |
| 11 | Extended leave | Alert | |
| 13 | No allowance remaining | Alert | |
| 14 | Limit exceeded | Alert | Alert |

Every newly confirmed actual absence also generates its own notice with date, class, faculty, updated count and percentage. The standard absence notice and a threshold warning can both be correct on one day. Later genuine upward crossings after corrections are new events. A status correction also updates the student's inbox. Read, unread and removal use the existing notification routes. Delivery means an in-app inbox insert. No email or push integration is assumed.

## API and database

All operations below are authenticated JSON POST requests under `/api/attendance/`. The server obtains the actor from the verified session. Database RPCs re-read the actor's current profile. Ordinary authenticated and anonymous database clients have no attendance table access or RPC execution rights. The service key must stay on the server.

| Operation | Caller and inputs | Result |
|---|---|---|
| context | Signed-in scoped user, empty object | Available terms, roles, classes and policy defaults |
| day | Assigned advisor or head, term UUID, section, date | Day roster with draft or signed version, eligibility, OD preview |
| draft, submit | Assigned advisor, term, section, date, version and entries | Atomic sheet version and submission state |
| request | Assigned advisor, signed sheet coordinates, version and reason | One open correction request |
| correct | HOD or admin, signed sheet coordinates, version, reason and entries | Audited correction and recalculation |
| history | Student self or authorized staff, term and student user UUID | Final marks, current and projected totals, calendar and risk |
| summary | Staff, term and optional filters | Sorted page of 25 students plus analytics, sheet list, calendar and pending sections |
| report | HOD or admin, summary filters, report type and format | Private response containing all matching rows, independent of page |
| term | Admin, batch, year, semester, starts, ends, planned, maximum, early, warning, credit, counted | New immutable term policy |
| calendar | Admin, term, date, kind and reason | Calendar exception |

Entries contain `id` (student user UUID), `status` (present, absent, pending, od, leave or medical) and optional `reason`. The first version is 0. Refresh on a 409 stale-write conflict. Validation errors return 400, missing authentication 401, scope violations 403, unavailable records 404, rate limits 429 and unexpected storage failures 503. Limits per user per server instance are 120 attendance calls and 8 reports per minute. Requests use the portal's 2 MB JSON limit.

Summary filters include section, advisor, search (name, register, roll or section), from, to, minPct, maxPct, minDays, maxDays, risk, quick, page, sort and desc. Daily, Monday-based weekly and monthly reports use the selected date and intersect the date range. Semester, class-wise, individual, extended leave, limit exceeded and department-wide reports use the selected range. Class-wise needs a section. Individual needs a student selected in View details. The same filter engine powers exports and analytics. PDF includes an institutional header, filter description, counts and numbered pages. Excel freezes the header and offers filters. CSV quotes fields and neutralizes formula prefixes. No public file URLs or attendance caches are created.

Migration `backend/db/migrations/014_attendance.sql` creates a private RLS-enabled schema containing terms, calendar, sheets, marks, requests, audit and events. It adds two service-only RPCs named `public.attendance_read` and `public.attendance_write`. Existing user UUIDs, notification recipients and OD tables are reused. Unique student/day/term and section/day/term constraints, optimistic versions, transaction locks and full roster checks protect bulk writes. A day is signed only once. Inbox inserts, delivery events and audit records share the write transaction. A notification failure rolls back the entire submission. Confirm the current version before retrying. The event key incorporates the mark, revision, type or threshold, and recipient. Clearing an inbox message does not erase the delivery history. Corrections recalculate from stored marks. There are no saved percentages.

Approved OD dates are matched at write time. Users cannot select an arbitrary OD or overwrite a matching approval with absence. Approval after signing flags the sheet on the next analytics read. The signed history and alerts remain unchanged until authorized reconciliation. The attendance module never rewrites an OD decision.

## Test evidence

| Local check | Result |
|---|---|
| Calculation and policy unit suite | 7 passed. Zero, projections, excess, thresholds, leave rules, holidays, filters, period intersections and CSV safety |
| Disposable PostgreSQL 18 with Express and signed synthetic JWTs | Passed migration, access boundaries, single and concurrent writes, drafts, five threshold levels, failure rollback, safe retry, corrections, holiday locking, late OD, history and schema rollback |
| Report contents | The integration suite parsed the PDF, loaded the XLSX workbook and inspected the CSV for the included and excluded register numbers. Tests also exercised department CSV and each report type through the shared engine |
| Chrome attendance suite | 4 passed in the final run. Included three demo roles, draft, undo, notifications, corrected percentage, filtered downloads, date selection, calendar exception, mobile width, late OD through the existing portal and inbox isolation on a violation |
| Existing portal checks | Backend `npm test` passed in test mode. A separate Chrome run passed 24 checks including the first two attendance cases and 22 existing workflows. Included individual and team OD, approvals, rejection, follow-up, letter and attendance downloads, teacher management, sample marksheets and timeline, achievements, login layouts and cube rotation |
| Coverage boundaries | Skipped the external opportunity feed, temporary platform expiry and the external scanned timetable fixture. Browser checks used the fictional adapter. API tests used real middleware and SQL with a local transport in place of Supabase HTTP |

### Local load measurement

The final disposable dataset contained 400 fictional students and 47,788 signed marks. One CSE summary took 198 ms and the department CSV took 162 ms. The test held 400 connections at a barrier and released them together before JWT validation, with a different user per request and a 12-connection database pool. All 400 returned the expected student's records. The batch finished in 1,892 ms with median 1,320 ms, p95 1,873 ms and p99 1,889 ms. Timing covers authentication, roster checks, SQL, calculations and the local HTTP response after release.

The initial simultaneous connection attempt encountered local connection refusals. The barrier excludes TCP establishment from the measurement. The test covers one burst of reads, not sustained traffic, simultaneous large exports or a hosted deployment. No isolated remote staging environment was used. No production throughput claim follows from these results.

### Reproduce locally

Use Node 24, Chrome and PostgreSQL command-line programs. Run from the repository root with test-only settings and no production credentials. Install dependencies in both service folders using `npm ci --prefix backend` and `npm ci --prefix frontend`. Set `PG_BIN` to the PostgreSQL binary directory if necessary. The Windows test default is PostgreSQL 18. Run as a normal user with permission to create a temporary database cluster.

```sh
npm run test:attendance --prefix backend
npm test --prefix backend
npm run build --prefix frontend
cd frontend
npx eslint src/attendance src/pages/Attendance.jsx src/api/demoAttendance.js tests/attendance.spec.js --ext .jsx,.js
npx playwright test attendance.spec.js --workers=1 --reporter=list
```

Leave `OD_TEST_URL` unset so that Playwright uses a local portal. Set `ATT_SHOTS=1` to refresh the screenshots. The database harness starts an isolated loopback-only cluster and discards its temporary data after the run. It does not use a database URL.

## Deployment and administrator checklist

1. Review the branch and local test evidence. Prepare a separate staging Supabase project with synthetic records and independent signing credentials. Do not point the preview at the college database.
2. Back up the target database and verify restore access. Confirm that the portal schema is current through migration 013, especially users, faculty, students, notifications, OD applications and member IDs. Confirm the database roles `anon`, `authenticated` and `service_role` exist. Review identity and department assignment conventions with the department.
3. In staging, apply [migration 014](../../backend/db/migrations/014_attendance.sql) once as the migration owner. Keep the private schema outside the list of exposed schemas. Refresh the PostgREST schema cache if needed. Confirm the service role can execute the two public functions and anonymous clients cannot. The backend requires the existing server-only Supabase URL and service role key, JWT secret and allowed frontend origin. No new browser secrets are required.
4. Build from a checkout containing both services. The frontend shares pure calculation and export modules under `backend/attendance`. Verify that the hosting build context includes that folder, never the backend environment or private records in public assets. Keep the existing API rewrite to Express. Deploy the API before the UI in staging.
5. Confirm assigned faculty have the correct department, advising batch, section and HOD flag. Confirm active students have a linked user UUID, register number, batch and section. Use a real administrator role in staging to create the term in **Attendance Management → Policy & calendar**. Review the official absence and medical leave rules, semester dates and exceptions with staff. Verify the working-day total and opt in to special Saturdays explicitly. The HOD demo represents the portal's master admin. A faculty HOD cannot change policy.
6. Rehearse absence marking, notification delivery, access boundaries, a concurrent save, late OD, correction, timeline date import, and export in staging with distinct synthetic users. Review logs for accidental sensitive output. Exercise the expected traffic mix there, including concurrent reports. Obtain explicit approval before any production migration, deployment or main merge.
7. To back out, disable attendance writes and revert the application to the previously approved build. Keep the schema while investigating. [Rollback 014](../../backend/db/rollback/014_attendance.sql) drops the two functions and the private attendance schema **including attendance history, audit and events**. Execute only after an authorized backup and restore check. Original OD records and already delivered inbox notifications remain. The local test exercised schema removal, not a production recovery.

### Review boundaries

- The implementation uses the current CSE-only model. A faculty department must be CSE, a section must follow CSE-A style, and a bare master administrator is assumed to manage CSE. Multi-department use requires a department identifier on enrollment and admin records. Historical transfers and roster changes during a draft require administrative review. A user with attendance records is protected against hard deletion by a foreign key.
- One term is selected at a time. There is no combined ranking across different batches and policy periods. Review and finalize dates before creating a term. Changing a signed day's eligibility or replacing a policy retroactively requires a separately reviewed data change.
- The API pages results after aggregating compact scoped history. The day register reads its roster as a single class. Report generation is on demand and in memory. Large exports and hosted request limits need staging measurements before deciding on background jobs. Rate limits are local to each process.
- The targeted frontend lint and production build passed. Vite flagged large chunks, including the lazily loaded spreadsheet export library. Validate PDF font coverage for names written in scripts outside the default PDF font. The browser suite exercised demo data, not live college accounts or hosted infrastructure.

## Change inventory

Implementation and tests are in `1bf41ff8954a8f22e30ed77bc6dbc64a29b8e2af`. The documentation commit contains this file and the three PNGs. Run `git log -2 --oneline` on the delivered branch to identify both commits.

| Area | Added or changed paths |
|---|---|
| Database | `backend/db/migrations/014_attendance.sql`, `backend/db/rollback/014_attendance.sql` |
| Server | `backend/server.js`, `backend/routes/attendance.js`, `backend/attendance/engine.mjs`, `backend/attendance/reports.mjs` |
| Tests | `backend/tests/attendance-db.js`, `backend/tests/attendance-integration.js`, `backend/tests/attendance.test.mjs`, `frontend/tests/attendance.spec.js` |
| Portal | `frontend/src/App.jsx`, `frontend/src/pages/Attendance.jsx`, `frontend/src/pages/Admin.jsx`, `frontend/src/pages/Landing.jsx`, `frontend/src/pages/OdSection.jsx`, `frontend/src/components/NotificationBell.jsx` |
| Components | `frontend/src/attendance/` contains AttendanceLink.jsx, Register.jsx, History.jsx, Overview.jsx, Policy.jsx, common.jsx, data.js and style.css |
| Client and demo | `frontend/src/api/client.js`, `frontend/src/api/demoAttendance.js`, `frontend/src/api/demoNotifications.js` |
| Dependencies and build | Both services' package.json and package-lock.json plus `frontend/vite.config.js` |
| This report | `docs/attendance/README.md`, `teacher.png`, `student.png` and `hod.png` |
