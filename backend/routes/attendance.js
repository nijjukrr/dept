const express = require('express');
const { rateLimit } = require('express-rate-limit');

// Inject dependencies so the integration suite never opens a college connection.
module.exports = function attendanceRouter({ authMiddleware, supabase }) {
  const router = express.Router();
  router.use(
    authMiddleware,
    rateLimit({
      windowMs: 60000,
      limit: 120,
      keyGenerator: (req) => String(req.user.id),
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many attendance requests. Please retry in one minute.' },
    }),
  );
  const reports = rateLimit({
    windowMs: 60000,
    limit: 8,
    keyGenerator: (req) => String(req.user.id),
    message: { error: 'Please wait before generating another report.' },
  });
  router.post('/report', reports);
  router.post('/:action', async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      const { defaults, check, query, validate } = await import('../attendance/engine.mjs');
      const action = req.params.action,
        b = req.body || {};
      const uid = req.user.id;
      const read = ['context', 'summary', 'history', 'day', 'report'].includes(action);
      check(read || ['term', 'calendar', 'draft', 'submit', 'request', 'correct'].includes(action));
      const admin = req.user.role === 'admin';
      const head = admin || (req.user.role === 'faculty' && req.user.is_hod);
      const teacher =
        req.user.role === 'faculty' && !head && req.user.advising_class && req.user.advising_batch;
      const allowed = {
        context: true,
        history: true,
        summary: head || teacher,
        day: head || teacher,
        report: head,
        term: admin,
        calendar: admin,
        draft: teacher,
        submit: teacher,
        request: teacher,
        correct: head,
      };
      check(allowed[action], 'Not authorised for this attendance action.', 403);
      if (b.department && b.department !== 'CSE') check(false, 'Outside attendance scope.', 403);
      if (action !== 'context') validate(action, b);
      if (action === 'day') check(b.section && b.date);
      if (
        (teacher && b.section && b.section !== req.user.advising_class) ||
        (req.user.role === 'student' && b.student && b.student !== uid)
      )
        check(false, 'Outside attendance scope.', 403);
      if (b.section && !/^CSE-[A-Z0-9]+$/.test(b.section)) check(false, 'Outside attendance scope.', 403);
      const args = action === 'context' ? {} : { ...b, action };
      if (action !== 'context')
        for (const k of ['term', 'student'])
          if (args[k])
            check(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(args[k]), 'Invalid identifier.');
      const { data, error } = await supabase.rpc(read ? 'attendance_read' : 'attendance_write', {
        actor_id: uid,
        args,
      });
      if (error) {
        if (error.code === '42501') return res.status(403).json({ error: 'Outside your attendance scope.' });
        if (error.code === '23505')
          return res.status(409).json({ error: 'This attendance entry already exists.' });
        if (error.code === 'P0001') return res.status(409).json({ error: error.message });
        if (/^(22|23)/.test(error.code))
          return res.status(400).json({ error: 'Check attendance dates, roster and policy.' });
        throw Error('Attendance storage unavailable');
      }
      if (action === 'context') return res.json({ ...data, defaults });
      if (!read) return res.json(data);
      // Department reads encode dates as offsets and statuses as initials, with no private notes.
      const dates = [],
        statuses = { p: 'present', a: 'absent', l: 'leave', m: 'medical', o: 'od' };
      for (const row of data.rows)
        if (typeof row.marks === 'string') {
          row.marks = row.marks.split(',').map((item) => {
            const offset = Number(item.slice(0, -1));
            const day = (dates[offset] ??= new Date(Date.parse(data.term.starts) + 86400000 * offset)
              .toISOString()
              .slice(0, 10));
            return [day, statuses[item.at(-1)]];
          });
        }
      const output = query(data, b, action);
      if (action === 'report') {
        const { render } = await import('../attendance/reports.mjs');
        const { mime, bytes } = await render(output, b);
        return res
          .attachment('attendance-' + output.from + '.' + b.format)
          .type(mime)
          .send(Buffer.from(bytes));
      }
      res.json(output);
    } catch (err) {
      if ([400, 403, 404, 409].includes(err.status))
        return res.status(err.status).json({ error: err.message });
      res
        .status(503)
        .json({ error: 'Unable to complete attendance request. Reload to verify before retrying.' });
    }
  });
  return router;
};
