# Personal Career Assistant · local verification

Branch `feature/career-smart-job-import` extends the tracker in `edb4e59`. The existing [tracker guide](career-tracker.md) describes the request fields and setup. No production migration, deployment, push or merge was performed.

## Resume Studio update

The local Studio changes extend `5383128`. The [Studio guide](career-tracker.md#resume-studio) covers the workflow, installed-model requirements and remaining differences from upstream.

| Area | Files and behavior |
|---|---|
| Private storage | New `backend/db/migrations/017_resume_studio.sql`. The `career_studio` RPC enforces student ownership and revisions. Prior migrations stay intact. |
| API | Updated `backend/routes/career.js` and `backend/career/service.mjs`. Added authenticated POST operations `/career/studio` and `/career/studioSave` under the existing API prefix. Existing upload accepts text DOCX via new `backend/career/docx.mjs`. Both package manifests and locks declare fflate and saxes. |
| Student interface | Updated `Career.jsx`, `Editor.jsx` and `api/demoCareer.js`. New `Studio.jsx`, `StudioControls.jsx`, `StudioPreview.jsx`, `studioModel.js`, `localWriter.js`, `studioPdf.js` and `studio.css` add the Studio and Board views under /career. |
| Reuse | [Upstream inventory and license](../frontend/src/career/upstream/ORIGIN.md). The existing import, scoring, reminders, comparison and reports modules were preserved. |
| Verification | Extended `backend/tests/career-integration.js`, added `frontend/tests/career-studio.spec.js` and fixed timing in `frontend/tests/career.spec.js`. The comparison check waits for the saved page before counting its score. |

The local Qwen test uses fictional material. It goes from DOCX to suggested changes, a cover letter and interview notes, edits the draft, checks pagination and PDF extraction, reloads the saved draft and exports both PDFs. It verifies a new PDF version can be linked without changing the original and manually moves the application on the board. The deterministic fixture also tests rejection of fabricated numbers and multi-job queuing. Real model results vary and require review.

The 20-job replay uses the original tracker scoring model. Systems averaged 21.3 and Web 14.3. Switching to Web increased the estimate for seven postings, decreased it for twelve and tied once. See the [comparison breakdown](career-evaluation.md).

## Earlier tracker verification

### Student flow

Open **Career tracker → Resumes**. Upload one or more named versions. Choose **Smart Job Import**, select a source, and paste a posting, upload a screenshot or PDF, or enter a supported link. Correct the draft and confirm the original text before saving. The first save pairs a job with a resume. **Applications** opens the source, current draft, analysis history, manual statuses, proof links, reminders and interview rounds. Offers, rejections and withdrawals require confirmation.

**Compare resumes** evaluates one or more versions on 1–20 saved jobs. The first selected version provides a baseline. Expanding each change reveals differences in skill and keyword coverage and the factors that changed. **Analytics** shows source, status, company, month, skill gaps, version averages and changes across versions. The student dashboard shows the highest mean version, strongest match, recent postings and upcoming dates. No academic screening, mailbox access or automatic selection decisions are part of the workflow.

The [Resume Matcher product](https://resumematcher.fyi/) and its [Apache-2.0 repository](https://github.com/srbhr/Resume-Matcher/tree/0732f44c19febc00709c35403a86156bef369433) informed the review flow, exact keyword highlighting, missing evidence and version comparison. INCEPTRON retains its own matcher, React interface, Express authentication and PostgreSQL storage. The subsequent [Studio integration](career-tracker.md#resume-studio) imports the Apache-licensed template and review components.

## Change inventory

| Change | Files |
| --- | --- |
| Added | `backend/db/migrations/016_personal_career.sql`, `frontend/src/career/Activity.jsx`, `frontend/src/career/Evaluate.jsx`, `frontend/tests/career-personal.spec.js`, this report |
| Updated backend | `backend/career/service.mjs`, `backend/routes/career.js`, `backend/routes/publicJob.js`, `backend/tests/career-import.test.mjs`, `backend/tests/career-integration.js` |
| Updated frontend | `frontend/src/career/{Career.jsx,Editor.jsx,JobImport.jsx,Reports.jsx,career.css,importJob.mjs}`, `frontend/src/api/demoCareer.js`, `frontend/src/components/Navbar.jsx`, `frontend/.env.example`, `frontend/tests/{career-import.spec.js,career.spec.js}` |
| Updated guide | `docs/career-tracker.md` |
| Removed | `frontend/src/career/GmailUpdates.jsx`, `frontend/src/career/mail.mjs`, `frontend/tests/career-gmail.spec.js` and the email OAuth configuration |
| Preserved | Migration 015, existing career tables and historical rows, matching weights, resume PDF parser, posting OCR worker, calendar export, 20-job evaluation script, portal authentication, unrelated modules |

The new migration extends existing tables, creates an owner-scoped activity history, and updates the service-only RPC. Test it after 015 before enabling the new backend. New POST operations under `/api/career/` are `preview`, `evaluate` and `reminders`. Upload, analysis, save, list and status operations now include additional fields. Staff placement access is denied. `/api/public/job-import` also supports Greenhouse. Text recognition runs on the device. Source text, reference and filename are retained separately from edits. Raw job screenshots and PDFs are not stored.

## Verification

- The production build and ESLint passed. Vite reported large chunks.
- All six career browser tests passed on the final local production build. These cover document extraction, invalid files, manual correction, source retention, preview, comparison, reminders, outcomes, staff denial, keyboard use and narrow screens.
- The wider portal run passed 40 of 41 browser tests. The Updates test could not reach the public opportunities backend on port 5000. Its separate browser check with fictional feed responses passed for all three categories and persisted application state. This does not verify the live feed.
- Backend regression and attendance suites passed. The scanned timetable test used a generated local fixture. No production accounts or records were used.
- All 11 career unit tests and the isolated PostgreSQL integration suite passed. Tests included migration 016, authentication, cross-owner file and job denial, staff denial, duplicate prevention, status confirmation, edited snapshots, retry after scoring failure and two resumes across 20 jobs.
- Replaying the [20 cached public job descriptions](career-evaluation.md) with fictional Systems and Web resumes produced 21.3% and 14.3% average compatibility. Systems ranged from 2% to 49%, Web from 3% to 50%. Switching to Web improved seven, reduced twelve and left one unchanged. These are text comparisons. There were no submissions or hiring outcomes.
- A public Greenhouse job lookup returned a title, company and description. LinkedIn rate-limited the earlier live check. Blocked or private links need pasted text or a screenshot. The online lookup requires the backend. English OCR can misread scans. DOCX text extraction is supported. Image-only resumes require OCR before upload. Demo records are temporary and subject to the browser storage quota.
