# Department production rollout

The public project demo and the department production deployment use different Supabase projects. Keep fictional demo accounts and its one-click sign-in out of production.

## Current release gates

1. Verify the 311 proposed student addresses against an official institutional directory or roster. The local review file is `C:\Users\nijju\csmin\dept-email-review.csv`; it is outside the Git repository and contains no passwords. Two names require manual review. A valid-looking address does not prove that the mailbox belongs to the student.
   - After obtaining the official roster, a HOD can submit batches of up to 25 to `POST /api/admin/accounts/verify-student-emails` with `confirmed_against_official_roster: true` and `students: [{roll_no, reg_no, email}]`. This changes only matching student accounts. For either of the two names needing manual review, include `manual_review: true` only after checking the exact mailbox in the directory. Inspect the response's `errors` field; HTTP 207 means a partial result.
   - The generated review CSV is a proposal, not an approved import. Do not send it to the verification endpoint unchanged.
2. Obtain valid, separate HOD and five class-advisor addresses. The supplied HOD example contains two `@` symbols, so it cannot be used. Do not derive staff addresses from the student rule.
3. Configure an institutional sender for individual invitation links. No sender is connected yet. Do not send an activation link to an unverified address or use a shared initial password to open a student account.
4. Check the current Supabase backup/restore plan and apply migration `008_account_activation.sql` to production. Test the migration on the isolated pilot first.
5. Set `PUBLIC_APP_URL` to the final production URL, verify that the URL is accessible to intended users, and issue a small batch of one-time links. Each link expires after 48 hours and can be redeemed once to create a private password.
   - A HOD can submit up to 25 verified student IDs to `POST /api/admin/accounts/activation-links` with `user_ids: ["..."]`. Deliver each returned link only to its matching verified mailbox using the institutional sender. The endpoint returns the raw link once and does not store a reusable copy.
6. Run student, advisor, and HOD workflow checks with approved test accounts, then monitor `/api/health`, Vercel runtime errors, and Supabase issues during rollout.

## Account safety

- The production roster currently contains 311 students and six staff accounts with shared default passwords and placeholder `@cse.portal` addresses. Keep production access restricted until individual activation is complete.
- Admin-created and reset accounts require a password change before using protected API routes. The portal's activation endpoint stores only a hash of each link token.
- The HOD-only activation-link endpoint refuses student accounts that lack a roster-verified institutional address or pending activation status. It returns links for private institutional delivery; it does not send email.
- Staff email changes need an ownership-verification method through the institutional sender before they can be enabled.

## Marksheet upload deployment

- The Vercel preview has a 4.5 MB function request-body limit, so the upload form stops files over 4 MB before sending them. The 311-page sample PDF is about 11 MB and needs the college-hosted backend or a future direct-storage upload workflow.
- The college-hosted backend accepts up to 40 MB per marksheet. It needs Python 3 and `pip install -r backend/requirements.txt` for PDF extraction. The browser waits longer for college-hosted processing than for the preview; a timeout does not prove that nothing was saved, so check records before retrying.
- The server validates file signatures and checks for student identity, exam session, course results, and real SGPA/CGPA values. An unrelated PDF or spreadsheet cannot write fabricated marks; invalid documents return an error.
- Deploy this code to the college server separately. Pushing the staging branch updates the Vercel preview, not the college-hosted copy.

## Verification record

Record the production commit, migration result, recipient-list approval, first-login test, class-isolation test, health response, and rollback deployment before opening access to the full cohort.
