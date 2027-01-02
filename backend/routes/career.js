const express = require('express');
const { rateLimit } = require('express-rate-limit');
const parsePdf = require('../career/pdf');

module.exports = function careerRouter({ authMiddleware, supabase }) {
  const router = express.Router();
  router.use(
    authMiddleware,
    rateLimit({
      windowMs: 60000,
      limit: 90,
      keyGenerator: (req) => String(req.user.id),
      message: { error: 'Too many requests. Try again in one minute.' },
    }),
  );
  router.use(
    '/upload',
    rateLimit({
      windowMs: 60000,
      limit: 8,
      keyGenerator: (req) => String(req.user.id),
      message: { error: 'Upload limit reached. Try again in one minute.' },
    }),
  );
  router.post('/:operation', async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      const { career, check } = await import('../career/service.mjs');
      const { id, role } = req.user;
      check(role === 'student', 'Access denied.', 403);
      if (req.params.operation === 'identity') return res.json({ id, role });
      const rpc = async (args) => {
        const { data, error } = await supabase.rpc(
          ['studio', 'studioSave'].includes(args.op) ? 'career_studio' : 'career_action',
          { actor_id: id, args },
        );
        if (!error) return data;
        if (error.message === 'Stale draft')
          check(false, 'This draft changed in another tab. Reload before saving.', 409);
        if (error.code === '23505')
          check(
            false,
            args.op === 'upload'
              ? 'Choose a different version name.'
              : 'This company and role are already tracked. Edit the existing application.',
            409,
          );
        if (error.code === '23503')
          check(false, 'A version used by an application or past analysis must be kept.', 409);
        if (error.message === 'Forbidden') check(false, 'Access denied.', 403);
        if (error.message === 'Not found') check(false, 'Record unavailable.', 404);
        throw Error('Career storage unavailable');
      };
      const data = await career(req.params.operation, req.body, role !== 'student', rpc, parsePdf);
      res.json(data);
    } catch (error) {
      if ([400, 403, 404, 409, 422].includes(error.status))
        return res.status(error.status).json({ error: error.message });
      res.status(503).json({ error: 'Career tracker is unavailable. Please try again.' });
    }
  });
  return router;
};
