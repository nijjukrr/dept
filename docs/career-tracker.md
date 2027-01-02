# Personal Career Assistant · Career Application Tracker

## Try it locally

1. Run `npm run dev` in `frontend` and choose Student demo. Open Career tracker from Explore or Live Opportunities.
2. Under Resumes, use Data portfolio and upload it. Repeat for Web portfolio. Both are fictional TXT samples. The first upload becomes the default.
3. Choose Add application, fill the sample job, select Data portfolio and compare with Web portfolio. Analyze, inspect both estimates, then save with your preferred version.
4. In Applications, open the role. Update the status to Applied, Shortlisted and Interview. Add a round, then edit it to record feedback and a follow-up. Record Offer, Rejected or Withdrawn when appropriate.
5. Open Dashboard and Skill gaps. Use Edit & compare to try another resume. Analysis history preserves the posting that produced each result. A changed description creates a new analysis. Use the same posting for comparisons.
6. In Compare resumes, select up to 20 jobs. The first selected version is the baseline. Review the scores and individual differences. Advisor and HOD accounts cannot access this workspace.

Demo records use session storage. Anyone with the tab can switch roles, so use only fictional files and notes. Browsers impose storage quotas and may restore a previous tab. Clear site data to remove a restored demo session.

## Import a posting and choose a resume

1. Choose **Smart Job Import** and a source, or **Add application** for a manual entry. Paste a WhatsApp message, a WhatsApp share URL containing text, a LinkedIn job link or a copied posting. For a social media screenshot, paste into the text box, drop the image on the import panel or use **Screenshot or PDF**. No access to your chats or social accounts is needed.
2. Check the text for OCR mistakes and remove personal details from forwarded messages. Images (PNG, JPEG and WebP) and PDFs up to 8 MB and eight pages are read locally. English OCR handles images and pages with little embedded text. Crop screenshots to the listing. Password-protected PDFs need an unlocked copy.
3. Select **Fill job details**. Review company, role, description, skills, location, pay and deadline. Indian numeric dates use day/month/year. Filling again replaces the job fields and keeps private notes. Confirm the original text and corrected draft before saving. Pictures and posting PDFs stay on the device. The saved record retains extracted text, source name, original link and filename where supplied. Remove personal information before import.
4. With one resume selected, choose **Analyze match**. With several, use **Find best resume** for a ranked list, then choose a version. Ties are shown together. You can still compare two versions side by side. No eligibility gate or automated hiring decision is applied.
5. Save the application. Apply through the employer separately. The dashboard shows upcoming dates. **Calendar (.ics)** exports one all-day event with a reminder for the preceding morning. Import it into your calendar and check its alert settings. Changes in the portal do not sync to a downloaded file.

Public link lookup supports canonical LinkedIn jobs and Greenhouse board links. The browser sends only the job ID and, for Greenhouse, the board name to `POST /api/public/job-import`. The server uses fixed hosts without credentials or redirects. Access restrictions, shortened links and sign-in walls can require a screenshot or pasted text. Use the local backend on port 5000 for public lookups.

## Manual outcomes and reminders

Under Applications, open a job, edit its status, add optional notes or a proof link, and select **Update status**. Offers, rejections and withdrawals ask for confirmation. Use **Edit & compare** for the private job, contact and source details. Original text remains separate. The portal does not read or send email. Recruiter email, subject and reference link are ordinary optional fields.

Use **Personal reminders** for the assessment deadline, follow-up, resume review and skill practice. Clear a date to remove it. Dashboard dates omit closed applications. Interview dates and follow-ups come from saved rounds. Records have one stable opportunity ID from first save through later outcomes. Each distinct analyzed snapshot remains in history. Comparing a later upload does not switch the version on an application.

## Evaluation

Choose **Compare resumes**, select jobs and one or more versions, then **Evaluate selection**. Versions are analyzed sequentially. Each version is stored transactionally and duplicate snapshots are ignored. If a run is interrupted, retry it. Averages use jobs that scored for all selected versions. The table identifies rows that need more detail. Select another comparison version to see gains, losses and factor differences relative to the first. Analytics compares the oldest and newest evaluated version for each current posting. The demo uses fictional data. For signed-in students the posting source and status are self-reported.

## Portal integration

- `frontend/src/App.jsx` lazy-loads the protected `/career` workspace. Navigation and opportunity links are in `components/Navbar.jsx` and `pages/Updates.jsx`.
- `frontend/src/career/` contains Career (dashboard, table and navigation), Editor (versions, application form, results, history and rounds), Reports (charts, comparison, gaps and explanations) and scoped styling. Query views are overview, applications, new, edit, details, resumes, evaluate, analytics and gaps. Details and edit take the application id.
- `frontend/src/api/client.js` sends only demo requests to `demoCareer.js`. For college accounts the same calls use the existing authenticated Axios client and Express JWT middleware.
- `backend/server.js` mounts `routes/career.js`. `backend/career/service.mjs` validates input, prepares analyses and computes dashboard data. `match.mjs` implements matching, comparisons and aggregation. `pdf.js` isolates PDF parsing in a short-lived Node child with an empty environment and timeout. The deployment target needs to support child processes and bundle the PDF parser. This has been tested locally.
- `backend/db/migrations/015_career.sql` is additive. Review it after the existing portal migrations in an isolated Supabase environment. It creates the career schema and five RLS tables (resumes, applications, analyses, events and interviews) plus a service-role-only RPC. Next apply `016_personal_career.sql` on an isolated database for testing. It adds the immutable import source, target role, reminder and status details, versioned analysis metadata and a private activity table. It replaces the dispatcher with student-only access. Existing records are retained. No new credentials or external AI service are needed.

## API

All operations are JSON POSTs below `/api/career/`. The server loads the current identity from the portal. Clients never supply a student identifier or a score.

| Operation | Request and result |
| --- | --- |
| list | Empty object returns the student's version metadata, applications, saved analyses, events, rounds and statistics. |
| upload | Name, optional target role, filename, MIME and base64 content. A private version ID is returned. |
| file, default, delete | resume_id retrieves owner-only download data, sets default or deletes an unused version. |
| analyze | job, resume_id and optional compare_id. Returns one or two previews and the comparison without committing a draft. |
| save | Same input plus optional app_id on edit or reviewed origin on import. Creates or edits one job. Saves distinct results and any warning in the response. Failed scoring keeps the application available for edits and retry. |
| status | app_id, status, optional reason and proof link. Final outcomes also require confirmation. Appends a change to the event log. Duplicate consecutive statuses do nothing. |
| interview | app_id, details and optional round_id to update an existing interview. |
| preview | resume_id returns the owner's extracted resume text. |
| evaluate | resume_id and 1–20 distinct saved application IDs in ids. Computes and stores separate scores and returns results with a timestamp. |
| reminders | app_id and a reminders object with optional assessment, followup, review and practice dates. Replaces the private reminder schedule. |

One student may have one tracked record per normalized company and title. Use a distinct requisition in the title for a separate opening. Job descriptions and private notes live on the application. Analyses preserve the relevant title, company, description and explicit skills as a snapshot. Joint owner keys keep references within one account. The database rejects conflicting inserts and retains versions used by existing analyses. Deleting the underlying student cascades through the module.

## Evaluation and interpretation

Scores are **internal keyword-overlap estimates**. They cannot predict hiring decisions, verify experience or establish genuine proficiency. The rule set maps common aliases and detects skill names in the posting plus manually specified requirements. It filters common boilerplate, ranks up to 20 frequent substantive words and checks heading-delimited sections. Context, synonyms, unusual headings and optional skills can produce errors. Check the original posting and add only truthful evidence.

| Component | Weight | Evidence |
| --- | ---: | --- |
| Skills | 45 | Identified skills found anywhere in the resume |
| Keywords | 25 | Job keywords found in the resume |
| Experience | 12 | Skill and keyword coverage inside work or internship sections |
| Projects | 10 | The same coverage in project sections |
| Education | 8 | Education terms from the description found in the education section |

Each component rounds its matched proportion to a percentage. Components without targets have zero weight. The final score is the rounded weighted mean of available components. Formatting warnings do not subtract points. Dashboard scores use current selections, version charts average historical analyses, and milestone conversions count unique submissions that reached a stage.

See [20-job evidence](career-evaluation.md). The experiment compares two deliberately different fictional portfolios on identical public descriptions. The job mix favors infrastructure roles. This measures sensitivity to evidence, not predictive accuracy. It does not submit applications.

## Local verification

- In backend, `npm run test:career` runs validation and scoring tests followed by a disposable local PostgreSQL cluster using the existing test helper. Set PG_BIN to the PostgreSQL binaries if needed. Tests use the real middleware and router with a local SQL transport and fictional accounts.
- `npm run evaluate:career -- --fetch` refreshes the public Greenhouse descriptions for the 20 IDs in `tests/career-evaluation.mjs`. This sends no resumes. Postings can change or disappear. `npm run evaluate:career` replays the local cache without networking. Full normalized inputs and per-factor records stay in ignored `backend/node_modules/.career-evaluation/results.json`. The committed report includes links and content digests instead of reproducing entire third-party descriptions.
- In frontend, run `npx playwright test tests/career` for student workflows, staff denial, responsive checks, confirmations, imports, reminders and comparisons. The broader portal suite needs the public opportunities feed and TIMETABLE_PDF.

## Reference decisions

Reviewed [Resume-Matcher at 0732f44](https://github.com/srbhr/Resume-Matcher/tree/0732f44c19febc00709c35403a86156bef369433) and its [product flow](https://resumematcher.fyi/). Its Next.js, FastAPI and SQLite setup offers document conversion, PDF/DOCX parsing, configurable model providers including local Ollama, Docker deployment, resume tailoring and a tracking board. The reviewed ATS service uses weighted text checks. No vector index or model inference is needed for this portal's estimates.

The web Studio uses the upstream React templates and selected utilities. The [desktop workspace](resume-matcher-desktop.md) also runs the pinned Next.js editor, FastAPI document services, tracker and background queue under a separate profile per student. See [source and modifications](../frontend/src/career/upstream/ORIGIN.md) and [license](../frontend/src/career/upstream/LICENSE).

## Resume studio

1. Sign in as a student or use **Student demo** with fictional files. In **Career tracker → Resumes**, upload an unlocked text PDF, DOCX or UTF-8 TXT (1 MB, up to six PDF pages, 40–50,000 extracted characters). The demo offers **Use Web portfolio → Upload version**. A scanned resume needs separate text extraction. Job posting OCR is independent.
2. Choose **Add application → Fill sample job → Save application → Tailor resume** in the demo. A saved job and a master version identify a unique draft. Open **Resume studio** directly to work on a general resume. Edit the plain-text sections, add your own, reorder them or hide one. Review the conversion against the original. A blank line separates multiple jobs or projects. Use vertical bars between a heading, organization and dates. Certain two-column templates have fixed columns.
3. Under **Writing settings**, choose a trusted offline model server running on the same device. Check the connection and save the model. The desktop test uses Ollama on 127.0.0.1 port 11434 with qwen3-vl:2b. LM Studio on 1234 and llama.cpp on 8080 require model listing, OpenAI-compatible structured responses and browser access from the portal origin. These two adapters have not been tested with live models. Disable any remote forwarding on your local server. The app does not accept a custom inference URL, API key or remote model service. The local service can see the submitted text. Never use personal files in the demo.
4. **Tailor from master** sends eligible summary, project and experience lines to the local writer in relevance order, seven per batch, together with the target role and optional tailoring preferences. It can also reorder existing skills. Review each change. Novel terms, changed numbers and some changes in meaning block acceptance. Rejected changes leave the source line intact. Regeneration creates a fresh proposal from the original after confirmation. Manual edits replace pending suggestions. Click **Save draft** before navigating. You can also select up to 20 jobs and start a sequential queue. The studio must be open to run it. After interruption, select the same master and start again. Existing drafts are skipped.
5. Choose **Design** for ten templates, A4 or Letter, typography, spacing, accent and portrait options. **ATS** calculates a separate weighted text estimate with keyword coverage (40), skills (20), role (15), sections (15) and date consistency (10). Unavailable dimensions are omitted. Inspect PDF word recovery and reading order, particularly in multi-column documents. Scores cannot predict hiring decisions.
6. Generate and edit a cover letter in **Letter** and practice questions under **Interview**. Compare the text with the original. Automated checks can miss invented claims or incorrectly flag legitimate revisions, especially outside English. Confirm all facts before approval. Approval never changes the application outcome.
7. **Download resume PDF** or **Download letter PDF** produces a selectable-text document from measured browser positions. Built-in PDF fonts, icons, colors and decorations can differ from the preview. For non-Latin scripts, complex links and precise browser typography use **Print / Save PDF**. **Save as version** uploads the approved resume PDF through the existing private endpoint and offers to link it to the job. **Board** records only manually confirmed stage changes.
8. Real accounts require migrations 015, 016 and **017_resume_studio.sql** in order. The last adds career.studio with RLS and a service-role RPC. POST /career/studio loads and POST /career/studioSave saves a revision. Settings use a private slot, jobs and versions require composite owner keys, and stale updates are rejected. No production database was modified. The demo uses the existing tab store and shares its storage quota. Avoid simultaneous edits.
9. Run npm run test:career and npm run evaluate:career under backend. Under frontend run npm run lint, npm run build and npx playwright test tests/career --workers=1. The studio test defaults to a fictional deterministic model. Set CAREER_LOCAL_AI=1 to exercise the real installed Ollama model instead.

The browser Studio has English controls and a writing-language selector. For multilingual controls, the background worker, rich-text builder, agent tools and Python document conversion, launch [Resume Matcher desktop](resume-matcher-desktop.md). Students record outcomes manually. Gmail and eligibility screening are excluded.
