# Resume Matcher in INCEPTRON

The desktop launcher runs the [Resume Matcher 1.4.0 source](https://github.com/srbhr/Resume-Matcher/tree/0732f44c19febc00709c35403a86156bef369433) on the student's computer. The ordinary website keeps the browser [Resume studio](career-tracker.md#resume-studio). The full editor requires the local launcher. See the [license](../frontend/src/career/upstream/LICENSE) and [modifications](../frontend/src/career/upstream/ORIGIN.md).

## Start locally

Use Python 3.14, Node and npm, a current Chrome installation and a local Ollama installation. The upstream UI specifies Node 26.15.1. This Windows build also ran on Node 24.20.0. Install the usual portal dependencies first. Run these commands from the repository root.

```powershell
npm run build:frontend
npm run career:setup
ollama pull qwen3-vl:2b
npm run career:desktop
```

Skip the model download if it is already installed. Keep Ollama running on 127.0.0.1 port 11434. Setup needs network access for the pinned source archive, locked npm and Python packages, and Chromium for PDF rendering. It verifies the source tree before applying local changes in the ignored `scratch/matcher` folder. Never start a second setup while using the editor. For later sessions run only `npm run career:desktop`. Use the printed loopback address, normally [the local login](http://127.0.0.1:4187/login). The launcher serves the last frontend build. Rebuild after changing the portal.

## Try a job with fictional data

1. Choose **Student demo → Career tracker → Resumes → Use Web portfolio → Upload version**. Under **Add application**, use **Fill sample job** or paste a posting and save. The portal also supports images, PDF postings, forwarded messages and public links. If a site requires a login, paste the text.
2. Open **Resume Matcher**. Pick a saved resume and job. **Edit a private copy** opens a structured copy of the extracted text. Check headings and dates after conversion. Reopening the same source returns that copy with its edits. **Open full editor** also supports its own file uploads, and **Build from scratch** opens the guided wizard. Private editor uploads stay in that editor.
3. In **Settings**, check Ollama and the model. Choose prompts, writing language and UI language. The eight UI translations are English, Arabic, Spanish, French, Japanese, Korean, Brazilian Portuguese and Chinese. Actual writing quality depends on the selected model. The local Qwen adapter handles the installed model's structured response limits.
4. **Tailor** lets you review changes interactively. **Queue saved job** sends the selected job and master copy to the background worker. Leave the desktop process running. Finished jobs have separate resumes, and the editor records a **Saved** card. Neither path submits an application. Check dates, names, amounts and new claims before using any output. AI safeguards can miss mistakes.
5. Open the result, review the differences and edit sections with the rich-text controls. Check the paginated preview, templates, spacing, photo, ATS feedback and word order in the exported PDF. Try cover letters, interview notes and follow-ups. The tracker supports manual stage changes. **Full screen** expands the editor, and Escape returns to the portal.
6. Download the PDF inside the editor. To save a copy in INCEPTRON, save the document first, expand **Save a finished PDF back to INCEPTRON**, then **Refresh editor documents**, select the document, name it and choose **Import PDF as version**. Normal portal limits apply, including a 1 MB, six-page text PDF limit. Keep the original version. The portal retains its own history, reminders, outcomes and comparisons across up to 20 postings. The two boards do not automatically synchronize edits or outcomes.

## Privacy and lifetime

- Use fictional records in demos. The default launcher runs on loopback and serves demo data only. Each demo tab receives a random capability. Closing a tab can lose access to that demo's editor. Editor data, including demo data and settings, persists on disk under `scratch/matcher/private`. Logging out closes access without erasing those files. Use the editor's reset controls before signing out to clear a test profile.
- For college accounts use `npm run career:desktop -- --college` with the existing authenticated portal API running on 127.0.0.1 port 5000, a same-origin portal build and the [career database prerequisites](career-tracker.md#resume-studio). The server obtains the student identity from the authenticated API. Browser-supplied account IDs cannot choose a college profile. The desktop editor has its own private SQLite data directory per profile. The desktop integration requires no additional database migration.
- This is for a trusted personal computer. Do not publish the launcher, forward its ports, run the upstream API on its own or share the working directory. OS users with filesystem access can read local files. Up to four profiles run concurrently. One-time entry tickets expire after 30 seconds. Profiles time out two hours after the last portal bridge action, including while editing inside the frame. Save regularly. Queued work needs an active profile.
- The default editor allows local Ollama or paired agent mode. Use an offline model and disable remote forwarding. The optional `--allow-fictional-cloud` switch enables upstream hosted provider settings in a separate demo profile. These providers can receive the document text. Only use synthetic data. Never put real student data or shared API credentials in the demo. College profiles retain the local-only policy.
- **Pair an MCP client** supplies a one-use configuration valid for 60 seconds. Use a trusted offline client. Pairing permits reading, creating, changing, exporting and deleting that profile's editor documents. The client disconnects when the local workspace closes. Do not save pairing codes in the repository.
- Gmail, eligibility screening and automatic hiring decisions are excluded.

## Regression checks

Run these in a second PowerShell window while the default desktop launcher is running. The queue and live Studio checks need local Ollama. The browser adapter runs upstream interaction tests through an authenticated temporary profile. Two screenshot references are macOS-only.

```powershell
npm run lint:frontend
npm run test:career --prefix backend
node --test backend/tests/matcher-college.cjs
$env:MATCHER_PORT='4187'
$env:MATCHER_QUEUE='1'
$env:MATCHER_WRITING='1'
node backend/tests/matcher-desktop.cjs
node backend/tests/matcher-browser.cjs
Set-Location frontend
$env:OD_TEST_URL='http://127.0.0.1:4187'
$env:MATCHER_DESKTOP='1'
npx playwright test tests/career --workers=1
$env:CAREER_LOCAL_AI='1'
npx playwright test tests/career-studio.spec.js --workers=1
```
