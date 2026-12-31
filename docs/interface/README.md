# Inceptron interface review

The redesign lives on `improve-ui`. The starting commit was `847a24d41d38db3df1da7f21c793d5e78eb5580`. It already contained attendance. The first redesigned build was `b9c4a1fd548d60ede0c1bc18ca83e36e24be9554`. The final implementation commit is `64ee76e322677eb139e712899f42f46041b7a7b4`. The subsequent documentation commit contains this review and its evidence. Run `git rev-parse improve-ui` for the tip including the review. No merge to main or production release was performed.

[Watch the walkthrough](walkthrough.mp4) · [Files changed since the original commit](files.txt)

## Visual comparison

| View | Original | Redesign |
| --- | --- | --- |
| Desktop, 1440 × 960 | [29 captures](before/grid-1440.png) | [33 captures](after/grid-1440.png) |
| Tablet, 834 × 960 | [29 captures](before/grid-834.png) | [33 captures](after/grid-834.png) |
| Phone, 390 × 844 | [29 captures](before/grid-390.png) | [33 captures](after/grid-390.png) |
| Student overview | [Before](before/Student-home-1440.webp) | [After](after/Student-home-1440.webp) |
| Advisor register | [Before](before/Advisor-attendance-1440.webp) | [After](after/Advisor-attendance-1440.webp) |
| HOD reports | [Before](before/HOD-attendance-1440.webp) | [After](after/HOD-attendance-1440.webp) |

The [original](before/) and [updated](after/) directories contain full viewport images. The updated set adds views of admin and leaderboard tabs. Screenshots use fictional demo accounts. The snapshots cover the visual pass, with additional checks after the keyboard and layout fixes. Motion can land on a different scene in each capture. See the [dark sign-in](after/dark-login.webp), [sculpture](after/dark-sculpture.webp) and [HOD overview](after/dark-hod.webp).

## What changed

- **Sign-in and identity.** The supplied Sri Shakthi Tech Park photograph anchors the sign-in page and the overview. A plane follows a curved path. A circular reveal introduces the stacked Inceptron mark, then a rotating network globe. The form stays in place. The three passwordless demo entries remain separate from college authentication. The former remember-me checkbox did not control storage. It was removed and session behavior is unchanged.
- **Motion.** The first supplied recording showed kinetic type and architectural movement. The second showed a circular transition and objects that remained in motion after load. I used the [MotionSites gallery](https://motionsites.ai/) and [dashboard examples](https://motionsites.ai/dashboards) as visual references. The artwork and controller use original SVG, CSS keyframes, Canvas 2D with perspective projection, and Framer Motion for transitions and motion preferences. No template assets or new hosted service are required. The gallery advances every 5.5 seconds on sign-in and 8.2 seconds on the overview. It pauses offscreen or in a hidden tab. Pause persists locally. Keyboard users can focus the gallery and use arrows, Home and End.
- **System.** Local variable DM Sans and italic Fraunces, graphite ink `#202322`, warm off-white `#f7f7f4`, terracotta `#c3421b` and a dark `#1b1e21` surface. Existing alternate accents remain selectable. Shared styles cover type, spacing, corners, elevation, forms, status, dialogs, empty states and transitions. The navigation becomes an icon rail at tablet widths and a dialog on small screens.
- **Overview.** Attendance, OD status, upcoming milestones and progress use the existing endpoints. Students see their own progress. Advisors see class work and the HOD sees department work. The cards have role-specific links, queue filters, loading and retry states. The earlier generic shortcuts, unearned accolades and unsupported success claims have been removed. The desktop branding retains the draggable looping cube.
- **Working pages.** Sign-in, activation, password change, dashboard, attendance calendar, register and reports, OD applications and review, semester plans, student directory, staff tabs and leaderboards share navigation and responsive styles. The semester view shows progress and an upcoming filter. Opportunities, teams, profiles, profile editing, coding profiles and appearance inherit the shared styles and controls. The existing business workflows still handle data. No API, database, authentication or permission changes were introduced by the redesign.
- **Reusable pieces.** Identity and CampusTime, Scenes and the sculpture renderer, the command palette, the sidebar, overview sections, DataGrid and Roster. The tables support sorting, sticky headers, column choices and keyboard scrolling. Column preferences save labels only. Ctrl/Cmd + K opens role-specific search. Arrow keys select a result, Enter opens it and Escape dismisses the dialog.

## Validation

**Build and workflows.** The production build passed with Vite 5.4.21. Its size warning includes the PDF and ExcelJS bundles (about 501 kB and 938 kB minified). [All 35 distinct browser scenarios](tests.md) passed across several Chrome runs. A subset was repeated after each relevant change. Across development and production-preview runs, the scenarios included all three demo logins, sample marksheet processing and re-upload, academic results, staff and student management, achievement decisions, temporary coding connections, HOD verification and expiry, links to external opportunities and the semester plan. The cloud machine had Chromium, so Playwright now supports a custom executable path. The Windows checks used Chrome.

- **OD and attendance.** Individual and team applications, attached proof, field errors, advisor review, HOD decision, rejection alerts, post-event follow-up, approved letter and exports, alerts, register submission and correction, holidays, warning thresholds and filtered HOD reports were exercised with demo data. The cloud run caught a fixed-size attendance ring overflowing at 390px. Its width now respects the available space. The Cloud test for deleting a fictional student failed after adding a teacher. The management menu now follows its row when scroll events fire. Both HOD management scenarios subsequently passed twice in fresh Chrome runs.
- **Semester plan.** The two-page scanned PDF initially timed out during concurrent screen capture. A dedicated run passed in about 108 seconds, checking seven milestones, staff review, publication and student visibility. Scanned-PDF recognition remains slow. The sample timeline also passed without requiring this PDF.
- **Screens.** All 99 redesigned light-mode viewport snapshots had content and no document-wide horizontal overflow at capture time. Wide tables scroll inside their panels. The review found a compressed first roster column, corrected in the updated 390px capture. Sorting was exercised and a hidden column stayed hidden after reload. Real college sign-in, account activation with a valid token, forced password change, production integrations and real academic records were excluded. The invalid activation state was captured. Placement Prep remains behind its existing flag. No standalone Judge0 editor route was available.
- **Accessibility.** Browser checks exercised scene navigation, reduced motion, pause across routes, Escape and focus return from the phone drawer, the photo dialog, command search and keyboard route selection. The visual system uses focus outlines, labelled controls and text summaries of attendance. These checks do not establish WCAG 2.2 AA conformance. Screen reader, forced-colour, physical device and full cross-browser audits remain open.
- **External data.** The opportunities test failed in Cloud without the local feed and passed in Chrome with the project's public feed running. Coding-stat tests use controlled responses. No personal platform profile was queried as part of these checks.
- **Code checks.** The frontend lint command and Git whitespace checks passed. Demo teacher updates still remove passwords before storing account details.

### Performance

[First browser observations](initial-performance.json) come from Playwright against the loopback production preview using Chrome 159 on Windows with no artificial throttling. Each role started with a new browser context at each size. The script samples sign-in, scene changes, overview reload and keyboard search. LCP is the last reported largest contentful paint. CLS here sums shifts without recent input over each short measurement window. Peak input durations come from the Event Timing API with a 16 ms threshold and an interaction ID. They are a laboratory approximation of INP. There is no 75th-percentile field dataset.

| Measure | 1440 × 960 | 390 × 844 |
| --- | --- | --- |
| Recorded LCP range | 1,008–2,820 ms | 480–1,076 ms |
| Largest observed CLS | 0.0685 | 0 |
| Longest observed interaction | 1,360 ms | 144 ms |

The first desktop login returned no LCP entry and had the slowest interaction. The first desktop student overview reached 2,820 ms LCP and 328 ms for its slowest interaction. The other ten page samples stayed at or below 144 ms per interaction. The results miss the requested 2.5 s LCP and 200 ms responsiveness goals on some desktop samples. The design batches globe rendering, defers the first 3D drawing until sized, pauses hidden scenes and uses deferred routes. Further profiling of cold browser startup on representative devices is warranted.

A [repeat run](before-sidebar-fix.json) exposed desktop layout shift up to 0.135. A trace showed the sidebar animating the padding of the entire app. Reserving its width immediately removed that shift. In the [final run](performance.json), all twelve loads reported LCP between 200 and 1,112 ms and the largest CLS was below 0.001. The first desktop login interaction reached 496 ms, still above the requested 200 ms. The other eleven screens had peak observed input durations between 24 and 144 ms. Runs varied with machine load. These results describe local Chrome and cannot predict production latency.

The walkthrough is a 19-second recording of a local Chrome session using the Student demo. It was captured before the final sidebar timing change. The capture and measurement scripts and browser tests are listed in the file manifest. The review assets live under `docs/interface` outside the frontend build.

## Reproduce locally

From the repository root, use a recent Node version and a Chrome installation.

```sh
cd frontend
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open [the login page](http://127.0.0.1:4173/login). Choose Student, submit an OD with sample proof, then log out and switch to Advisor and HOD in the same tab. Review the forwarded request, download attendance, and return to Student for the letter. To try the semester plan, publish a sample schedule as Advisor and switch to Student. Demo state is scoped to this browser tab. College login and live opportunity listings need the existing backend at localhost port 5000. Use the approved development configuration for that service.

Run `npx playwright test --workers=1` from frontend for the development server, or set `OD_TEST_URL` to the preview URL. The scanned schedule test requires `TIMETABLE_PDF` pointing to the local two-page assessment PDF. The optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selects a Chromium binary for cloud tests. No institutional PDF is committed. The scripts in `frontend/review` use Chrome for local captures. Run `node review/inspect.mjs after`, `node review/details.mjs`, `node review/sheets.mjs after`, `node review/measure.mjs` and `node review/film.mjs` with the preview running. Recording also requires ffmpeg.
