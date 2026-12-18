# Inceptron: placement interview walkthrough

This guide is for the isolated project demo. Its student, advisor, and HOD records are fictional. Do not describe demo records as real departmental outcomes.

## Three-minute walkthrough

1. **Problem (20 seconds).** Academic marks, coding practice, placement readiness, and on-duty approvals are usually kept in separate tools. Inceptron puts those workflows in one role-based portal.
2. **Architecture (30 seconds).** React and Vite render the client. Express serves the API. Supabase PostgreSQL stores users, students, academic results, coding progress, OD requests, and notifications. The app is deployed on Vercel.
3. **Student view (60 seconds).** Sign in to the demo, open Placement Prep, and show the HireScore, company readiness, coding analysis, and practice links. Explain which values come from stored records and which depend on external coding-platform sync.
4. **Academic flow (30 seconds).** Show semester SGPA/CGPA. Explain that the marksheet importer matches a student by roll or register number and persists the parsed result.
5. **Role workflow (40 seconds).** Explain the OD path: student submits, the assigned class advisor reviews, and the HOD records the post-event decision. Each transition creates a role-specific notification. Advisor queries are scoped to their class.
6. **Engineering evidence (40 seconds).** Show the API route, database migration, and a meaningful test for one feature you personally implemented. Mention the lint, frontend build, backend test suite, and hosted pilot checks.

## Architecture

```mermaid
flowchart LR
    Browser[React + Vite client] --> API[Express API]
    API --> DB[(Supabase PostgreSQL)]
    API --> Providers[External coding platforms]
    API --> Auth[JWT and role checks]
```

## Questions to prepare for

| Interview question | What to explain |
| --- | --- |
| How do you prevent an advisor seeing another class? | The API derives class scope from the authenticated advisor record and filters queries; the client is not the authority. |
| How is a mark uploaded? | The server parses the file, matches identities, writes semester and course results, and reports unmatched rows. |
| How do external platform failures affect scores? | Sync failures preserve the last known metrics rather than inventing a new score. |
| Why use a separate pilot database? | Demo writes stay away from real student records and session signing uses a separate key. |
| What would you improve next? | Add real account onboarding and credential delivery, run a full production migration rehearsal, and monitor deployment errors. |

## Before the interview

- Open the demo link in a private browser window and check the student sign-in button.
- Practice the walkthrough in under three minutes.
- Be precise about your own contribution and collaborators' work.
- Keep production student details, secrets, and real credentials out of slides and recordings.
