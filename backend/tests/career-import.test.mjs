import test from 'node:test';
import assert from 'node:assert/strict';
import { importJob, linkedIn } from '../../frontend/src/career/importJob.mjs';
import { calendarFile } from '../../frontend/src/career/calendar.mjs';
import { mailSuggestions, readInbox, suggestedStage } from '../../frontend/src/career/mail.mjs';
import publicJob from '../routes/publicJob.js';

test('forwarded WhatsApp fields, formatting, Indian dates, no chat header or eligibility line', () => {
  const job = importJob(
    '[30/12/2026, 11:23 AM] Alice: *Example Studio is hiring Frontend intern*\n📍Location: Chennai\n*Skills:* React | CSS | JavaScript\nCTC: 6 LPA\nLast date to apply: 10/04/2031\nApply: https://example.test/jobs\nEligibility: 9 CGPA',
  );
  assert.equal(job.company, 'Example Studio');
  assert.equal(job.title, 'Frontend intern');
  assert.equal(job.deadline, '2031-04-10');
  assert.equal(job.skills, 'React, CSS, JavaScript');
  assert.equal(job.location, 'Chennai');
  assert.equal(job.salary, '6 LPA');
  assert.equal(job.link, 'https://example.test/jobs');
  assert.doesNotMatch(job.description, /Alice|Eligibility|CGPA/);
  assert.equal(importJob('Apply by 21st March 2031').deadline, '2031-03-21');
  assert.equal(importJob('Deadline: 31/02/2031').deadline, undefined);
});
test('WhatsApp share links and copied LinkedIn details work offline', () => {
  const text = 'Example Studio\nData Analyst\nEasy Apply\nAbout the job\nBuild SQL reports.';
  const draft = importJob('https://wa.me/?text=' + encodeURIComponent(text));
  assert.equal(draft.title, 'Data Analyst');
  assert.equal(draft.company, 'Example Studio');
  assert.equal(draft.link, undefined);
  assert.deepEqual(importJob('https://wa.me/123456'), {});
});
test('LinkedIn canonicalizes job IDs, strips tracking and rejects other hosts and user info', () => {
  const job = importJob('https://in.linkedin.com/jobs/view/data-intern-at-sample-co-4321987650/?trk=123');
  assert.equal(job.link, 'https://www.linkedin.com/jobs/view/4321987650/');
  assert.equal(job.title, 'Data Intern');
  assert.equal(job.company, 'Sample Co');
  assert.equal(linkedIn('https://www.linkedin.com/jobs/search/?currentJobId=12345678').id, '12345678');
  for (const link of [
    'https://linkedin.com.evil.test/jobs/view/12345678',
    'https://a@linkedin.com/jobs/view/12345678',
    'http://linkedin.com/jobs/view/12345678',
    'https://lnkd.in/test',
  ])
    assert.deepEqual(linkedIn(link), {});
});
test('public listing loads only fixed URLs, extracts a bounded JobPosting, refuses walls and oversize responses', async () => {
  const html = (data) => new Response(data, { headers: { 'Content-Type': 'text/html' } });
  await assert.rejects(
    publicJob.lookup('http://127.0.0.1/', () => assert.fail('invalid URL must not load')),
    /Invalid job ID/,
  );
  const response = await publicJob.lookup('12345678', async (url, opts) => {
    assert.equal(url, 'https://www.linkedin.com/jobs/view/12345678/');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.credentials, 'omit');
    return html(
      '<script type="application/ld+json">' +
        JSON.stringify({
          '@graph': [
            {
              '@type': 'JobPosting',
              title: 'Analyst',
              hiringOrganization: { name: 'Studio' },
              description: '<p>SQL &amp; Python</p>',
              validThrough: '2031-05-25T23:59:59Z',
            },
          ],
        }) +
        '</script>',
    );
  });
  assert.equal(response.description, 'SQL & Python');
  assert.equal(response.deadline, '2031-05-25');
  assert.equal(response.company, 'Studio');
  assert.equal(await publicJob.lookup('12345678', async () => html('Sign in')), null);
  assert.equal(await publicJob.lookup('12345678', async () => html('x'.repeat(1500001))), null);
});
test('conservative mail matching avoids ambiguous jobs, earlier stages, closed apps, old and duplicate messages', () => {
  const app = {
    id: '1',
    status: 'Applied',
    job: { company: 'Example Studio', title: 'Design Intern' },
    events: [{ created_at: '2029-01-01' }],
  };
  const other = { ...app, id: '2', job: { ...app.job, title: 'Web Intern' } };
  const mail = {
    subject: 'Interview invitation',
    from: 'HR <hr@examplestudio.test>',
    time: Date.parse('2030-01-01'),
  };
  assert.deepEqual(mailSuggestions([mail], [app]), []);
  mail.from = 'Example Studio';
  assert.deepEqual(mailSuggestions([mail], [app, other]), []);
  mail.subject += ' for Web Intern';
  const rows = mailSuggestions([mail, mail], [app, other]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].app.id, '2');
  assert.equal(rows[0].stage, 'Interview');
  assert.equal(other.status, 'Applied');
  for (const status of ['Withdrawn', 'Rejected', 'Offer', 'Interview'])
    assert.deepEqual(mailSuggestions([mail], [{ ...other, status }]), []);
  assert.deepEqual(mailSuggestions([{ ...mail, time: 1 }], [other]), []);
  assert.equal(suggestedStage('Not shortlisted for position'), 'Rejected');
  assert.equal(suggestedStage('Tips for your online assessment'), undefined);
  assert.equal(suggestedStage('Application received'), 'Applied');
  assert.equal(suggestedStage('Job offer'), 'Offer');
});
test('Gmail only fetches selected headers without search, message text or attachments', async () => {
  const rows = await readInbox('fake', new AbortController().signal, async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer fake');
    const u = new URL(url);
    assert.equal(u.origin, 'https://gmail.googleapis.com');
    assert.equal(u.searchParams.has('q'), false);
    if (u.pathname.endsWith('/messages')) {
      assert.equal(u.searchParams.get('labelIds'), 'INBOX');
      return Response.json({ messages: [{ id: 'm' }] });
    }
    assert.equal(u.searchParams.get('format'), 'metadata');
    assert.deepEqual(u.searchParams.getAll('metadataHeaders'), ['Subject', 'From']);
    return Response.json({
      id: 'm',
      internalDate: '1000',
      snippet: 'private',
      payload: { headers: [{ name: 'Subject', value: 'Job offer' }] },
    });
  });
  assert.deepEqual(rows, [{ id: 'm', time: 1000, subject: 'Job offer', from: '' }]);
  await assert.rejects(
    readInbox('expired', null, async () => new Response('', { status: 401 })),
    /expired/,
  );
});
test('calendar reminders are all-day with alarms and prevent newline injection', () => {
  const file = calendarFile({
    id: '1',
    key: 'deadline',
    date: '2031-04-01',
    label: 'Apply by',
    job: { company: 'Test\nATTENDEE:abc', title: 'Job; Dev' },
  });
  assert.match(file, /DTSTART;VALUE=DATE:20310401/);
  assert.match(file, /BEGIN:VALARM/);
  assert.doesNotMatch(file, /\nATTENDEE:/);
});
