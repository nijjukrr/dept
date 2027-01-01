# Career Application Tracker

## Try it locally

1. Run `npm run dev` in `frontend` and choose Student demo. Open Career tracker from Explore or Live Opportunities.
2. Under Resumes, use Data portfolio and upload it. Repeat for Web portfolio. Both are fictional TXT samples. The first upload becomes the default.
3. Choose Add application, fill the sample job, select Data portfolio and compare with Web portfolio. Analyze, inspect both estimates, then save with your preferred version.
4. In Applications, open the role. Update the status to Applied, Shortlisted and Interview. Add a round, then edit it to record feedback and a follow-up. Record Offer, Rejected or Withdrawn when appropriate.
5. Open Dashboard and Skill gaps. Use Edit & compare to try another resume. Analysis history preserves the posting that produced each result. A changed description creates a new analysis. Use the same posting for comparisons.
6. Log out in the same tab and use Advisor or HOD demo. Open Placement analytics. The fictional class shares aggregate counters with the student demo. No college API is called for these records.

Demo records use session storage. Anyone with the tab can switch roles, so use only fictional files and notes. Browsers impose storage quotas and may restore a previous tab. Clear site data to remove a restored demo session.

## Import a posting and choose a resume

1. Open **Add application → Smart job import**. Paste a WhatsApp message, a WhatsApp share URL containing text, a LinkedIn job link or a copied posting. For a social media screenshot, paste into the text box, drop the image on the import panel or use **Screenshot or PDF**. No access to your chats or social accounts is needed.
2. Check the text for OCR mistakes and remove personal details from forwarded messages. Images (PNG, JPEG and WebP) and PDFs up to 8 MB and eight pages are read locally. English OCR handles images and pages with little embedded text. Crop screenshots to the listing. Password-protected PDFs need an unlocked copy.
3. Select **Fill job details**. Review company, role, description, skills, location, pay and deadline. Indian numeric dates use day/month/year. Filling again replaces the job fields and keeps private notes. Imported text is a draft until you save.
4. With one resume selected, choose **Analyze match**. With several, use **Find best resume** for a ranked list, then choose a version. Ties are shown together. You can still compare two versions side by side. No eligibility gate or automated hiring decision is applied.
5. Save the application. Apply through the employer separately. The dashboard shows upcoming dates. **Calendar (.ics)** exports one all-day event with a reminder for the preceding morning. Import it into your calendar and check its alert settings. Changes in the portal do not sync to a downloaded file.

For a LinkedIn job URL without enough text, the browser sends only the numeric job ID to `POST /api/public/job-import`. The backend tries a fixed public LinkedIn URL and reads structured JobPosting data. It does not forward credentials or follow redirects. Private, shortened, expired and sign-in-only links may need copied text or a screenshot. Keep the URL on its own line and add the posting underneath. The local Vite proxy expects the backend on port 5000 for public lookups.

## Optional Gmail tracking

Open **Gmail updates**. The demo has a fictional sample and manual subject entry. It never connects to a real mailbox. College students can also use manual subject entry without configuring Google. Include the company in the sender or subject and the role if the company has several saved applications.

For a live connection, enable the Gmail API in a Google Cloud project and configure the consent screen and authorized test users. Create a **Web application** OAuth client with the exact JavaScript origin for your frontend, including its port. Set `VITE_GOOGLE_CLIENT_ID` in `frontend/.env.local` and restart Vite or rebuild. Never put a client secret in this file. Review Google's [restricted scope requirements](https://developers.google.com/workspace/gmail/api/auth/scopes) before public use.

Choose **Load Google sign-in → Connect Gmail** and grant access. The [browser token flow](https://developers.google.com/identity/oauth2/web/guides/use-token-model) uses `gmail.metadata`. The app checks up to 25 recent inbox messages on connection, on **Check now** and every five minutes while this view is visible. It requests sender, subject, date and ID, without bodies or attachments. The access token and headers stay in page memory. Leaving the view stops checks and discards them. **Disconnect Gmail** also requests Google permission revocation. Reconnect after expiry.

Suggestions use English subject phrases and company names. Ambiguous matches, closed applications and earlier stages are skipped. The student checks the original message, then confirms or dismisses the suggestion. Confirmation sends only the application ID and chosen status to the existing tracker. Dismissals last for the current view. Use the manual status control for missed messages or corrections. There is no background mailbox service.

## Portal integration

- `frontend/src/App.jsx` lazy-loads the protected `/career` workspace. Navigation and opportunity links are in `components/Navbar.jsx` and `pages/Updates.jsx`.
- `frontend/src/career/` contains Career (dashboard, table and navigation), Editor (versions, application form, results, history and rounds), Reports (charts, comparison, gaps and explanations) and scoped styling. Query views are overview, applications, new, edit, details, resumes and gaps. Details and edit take the application id.
- `frontend/src/api/client.js` sends only demo requests to `demoCareer.js`. For college accounts the same calls use the existing authenticated Axios client and Express JWT middleware.
- `backend/server.js` mounts `routes/career.js`. `backend/career/service.mjs` validates input, prepares analyses and computes dashboard data. `match.mjs` implements matching, comparisons and aggregation. `pdf.js` isolates PDF parsing in a short-lived Node child with an empty environment and timeout. The deployment target needs to support child processes and bundle the PDF parser. This has been tested locally.
- `backend/db/migrations/015_career.sql` is additive. Review it after the existing portal migrations in an isolated Supabase environment. It creates the career schema and five RLS tables (resumes, applications, analyses, events and interviews) plus a service-role-only RPC. No new credentials or external AI service are needed.

## API

All operations are JSON POSTs below `/api/career/`. The server loads the current identity from the portal. Clients never supply a student identifier or a score.

| Operation | Request and result |
| --- | --- |
| list | Empty object returns the student's version metadata, applications, saved analyses, events, rounds and statistics. |
| upload | Name, filename, MIME and base64 content. A private version ID is returned. |
| file, default, delete | resume_id retrieves owner-only download data, sets default or deletes an unused version. |
| analyze | job, resume_id and optional compare_id. Returns one or two previews and the comparison without committing a draft. |
| save | Same input plus optional app_id. Creates or edits one job. Saves distinct results and any warning in the response. Failed scoring keeps the application available for edits and retry. |
| status | app_id and status. Appends a change to the event log. Duplicate consecutive statuses do nothing. |
| interview | app_id, details and optional round_id to update an existing interview. |
| placement | Empty object returns aggregates only. CSE advisors are limited to their assigned class and batch. CSE heads and admins see department aggregates. The portal has no separate placement-officer role. |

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
- In frontend, run `npx playwright test tests/career.spec.js tests/career-import.spec.js` for role privacy, comparisons, reminders, email suggestions, LinkedIn fallback and real document extraction from generated fixtures. For the isolated Gmail test, set `VITE_GOOGLE_CLIENT_ID=career-test.apps.googleusercontent.com` in a test shell and run `npx playwright test tests/career-gmail.spec.js` against a fresh Vite test server. The test intercepts Google requests with fictional responses. The original browser suite also needs the public opportunities feed and TIMETABLE_PDF for its scanned timetable case.

## Reference decisions

Reviewed [Resume-Matcher at 0732f44](https://github.com/srbhr/Resume-Matcher/tree/0732f44c19febc00709c35403a86156bef369433) and its [product flow](https://resumematcher.fyi/). Its Next.js, FastAPI and SQLite setup offers document conversion, PDF/DOCX parsing, configurable model providers including local Ollama, Docker deployment, resume tailoring and a tracking board. The reviewed ATS service uses weighted text checks. No vector index or model inference is needed for this portal's estimates.

This integration independently implements the ideas of a saved job snapshot, explainable matching, revision review and follow-up tracking. It imports no upstream source, model, assets or server. Running a separate personal tool would not by itself enforce the portal's class and owner boundaries. Future redistribution of upstream code must follow [Apache 2.0 section 4](https://www.apache.org/licenses/LICENSE-2.0), including license, relevant notices, attribution and identification of changes.

Files are limited to UTF-8 TXT or unlocked text PDFs, 1 MB, up to 6 PDF pages, 40–50,000 extracted characters. Downloads are attachment blobs, never public URLs. File checks and process limits reduce risk but are not malware scanning. No DOCX, OCR, external AI, email reminders or automated submission is included. Small-group aggregates may allow inferences. No individual student drill-down is exposed.
