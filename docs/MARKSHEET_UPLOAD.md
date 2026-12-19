# Marksheet upload deployment

- The Vercel preview has a 4.5 MB function request-body limit. Its upload form stops files over 4 MB before sending them. The 311-page sample PDF is about 11 MB and needs the college-hosted backend or a future direct-storage upload workflow.
- The college-hosted backend accepts up to 40 MB per marksheet. Install Python 3 and run `pip install -r backend/requirements.txt` for PDF extraction. A browser timeout does not prove that nothing was saved; check academic records before retrying.
- The server validates file signatures and checks student identity, exam session, course results, and actual SGPA/CGPA values. Unrelated files cannot write fabricated marks.
- Deploy the commit to the college server separately. A Vercel preview update does not update the college-hosted copy.
