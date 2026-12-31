# Browser checks

The table combines passing Chrome runs on the feature branch. Repeated cases show the last recorded passing duration. The runs used synthetic demo accounts.

| Test file | Scenario | Time |
| --- | --- | --- |
| attendance.spec.js | advisor drafts and submits, student reads alert, head reviews correction and exports | 11.9s |
| attendance.spec.js | approved team OD credits both members and matches the student letter and HOD downloads | 22.3s |
| attendance.spec.js | crossing 14 days alerts staff for both students and shows only the signed-in student’s warning | 7.3s |
| attendance.spec.js | past OD in the existing portal flags a late approval and credits it only after HOD review | 8.0s |
| attendance.spec.js | semester analytics, extended filter, responsive student calendar and holiday | 5.7s |
| desktop-workflows.spec.js | advisor approves certificate and student is notified | 7.6s |
| desktop-workflows.spec.js | Advisor can process and re-upload the sample marksheet from the home shortcut | 7.7s |
| desktop-workflows.spec.js | advisor rejects certificate and student is notified | 8.0s |
| desktop-workflows.spec.js | advisor uploads sample schedule and marks then student reads them | 6.9s |
| desktop-workflows.spec.js | Friday OD leads to a Monday meeting, advisor reminder and HOD confirmation | 11.5s |
| desktop-workflows.spec.js | HOD adds teacher and deletes fictional student | 4.2s |
| desktop-workflows.spec.js | HOD can load a past OD and import a sample student CSV | 4.1s |
| desktop-workflows.spec.js | HOD home shortcut manages a demo teacher | 5.5s |
| desktop-workflows.spec.js | OD rejection reaches both student and advisor | 7.7s |
| home-desktop.spec.js | all dashboard shortcuts form two equal rows without clipped labels | 5.5s |
| home-desktop.spec.js | cube loops through hover and resumes after drag in dark | 9.0s |
| home-desktop.spec.js | cube loops through hover and resumes after drag in light | 8.6s |
| home-desktop.spec.js | home uses role headings and the cube rotates without interaction | 4.5s |
| home-desktop.spec.js | public demo counts display without issuing college points | 5.6s |
| motion-demo.spec.js | animated sign-in, pause across login and workspace search | 7.3s |
| motion-demo.spec.js | mobile drawer closes with Escape and on route change | 3.1s |
| od-demo.spec.js | individual student proof, advisor review, HOD approval, letter and attendance export | 6.4s |
| od-demo.spec.js | login layout dark at 1280 | 568ms |
| od-demo.spec.js | login layout dark at 390 | 527ms |
| od-demo.spec.js | login layout light at 1280 | 516ms |
| od-demo.spec.js | login layout light at 390 | 516ms |
| od-demo.spec.js | OD highlights each short field, blocks today and accepts tomorrow in India | 2.4s |
| od-demo.spec.js | student demo shows updates in all categories and remembers applications | 7.7s |
| od-demo.spec.js | team student proof, advisor review, HOD approval, letter and attendance export | 9.9s |
| portal-demo.spec.js | HOD reviews a student demo profile in the same tab until expiry | 13.7s |
| portal-demo.spec.js | staff publish semester plans and students retain internship access | 21.3s |
| portal-demo.spec.js | temporary achievement and coding profile expire after five minutes | 9.5s |
| scene-controls.spec.js | login scene controls wrap around and support keyboard navigation | 418ms |
| scene-controls.spec.js | scene honors reduced motion and keeps controls usable | 434ms |
| timeline.spec.js | staff reviews the scanned assessment schedule before students see it | 1.8m |
