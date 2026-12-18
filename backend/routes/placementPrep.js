const express = require('express');
const router = express.Router();
const { supabase } = require('../db/supabase');
const { authMiddleware } = require('../middleware/auth');
const { PLACEMENT_COMPANIES, PROBLEM_BY_ID } = require('../data/placementPrepCatalog');

function toDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toDateStr(dt);
}

function computeStreaks(activityByDate, todayStr) {
  const activeDates = Object.keys(activityByDate)
    .filter((d) => (activityByDate[d] || 0) > 0)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i++) {
    if (addDays(activeDates[i - 1], 1) === activeDates[i]) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  let currentStreak = 0;
  let cursor = activityByDate[todayStr] > 0 ? todayStr : addDays(todayStr, -1);
  if (activityByDate[cursor] > 0) {
    while (activityByDate[cursor] > 0) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }
  }

  return { currentStreak, longestStreak };
}

async function buildTrackerPayload(userId) {
  const [{ data: rows, error }, { data: lcConn }] = await Promise.all([
    supabase
      .from('placement_prep_progress')
      .select('problem_id, company_id, xp, solved_date, solved_at')
      .eq('user_id', userId),
    supabase
      .from('student_platform_connections')
      .select('handle, status')
      .eq('user_id', userId)
      .eq('platform_code', 'leetcode')
      .maybeSingle(),
  ]);

  if (error) {
    throw new Error('Failed to load placement preparation progress: ' + error.message);
  }

  const solvedRows = rows || [];
  const solvedMap = new Map();
  const activityByDate = {};
  let xpEarned = 0;

  for (const r of solvedRows) {
    solvedMap.set(r.problem_id, r);
    const canon = PROBLEM_BY_ID.get(r.problem_id);
    xpEarned += canon?.xp || r.xp || 10;
    if (r.solved_date) {
      activityByDate[r.solved_date] = (activityByDate[r.solved_date] || 0) + 1;
    }
  }

  const companies = PLACEMENT_COMPANIES.map((c) => {
    const problems = c.problems.map((p) => {
      const record = solvedMap.get(p.id);
      return {
        ...p,
        solved: Boolean(record),
        solvedDate: record?.solved_date || null,
      };
    });
    const solvedCount = problems.filter((p) => p.solved).length;
    const earnedXp = problems.reduce((sum, p) => (p.solved ? sum + p.xp : sum), 0);
    const progressPct = c.totalProblems > 0 ? Math.round((solvedCount / c.totalProblems) * 100) : 0;

    return {
      ...c,
      problems,
      solvedCount,
      earnedXp,
      progressPct,
      completed: solvedCount === c.totalProblems && c.totalProblems > 0,
    };
  });

  const totalProblems = companies.reduce((s, c) => s + c.totalProblems, 0);
  const problemsCompleted = companies.reduce((s, c) => s + c.solvedCount, 0);
  const companiesPrepared = companies.filter((c) => c.solvedCount > 0).length;
  const overallPct = totalProblems > 0 ? Math.round((problemsCompleted / totalProblems) * 100) : 0;

  const todayStr = toDateStr(new Date());
  const todaySolvedCount = activityByDate[todayStr] || 0;
  const { currentStreak, longestStreak } = computeStreaks(activityByDate, todayStr);

  // Build 28-day heatmap ending today
  const streakHeatmap = [];
  for (let offset = 27; offset >= 0; offset--) {
    const dStr = addDays(todayStr, -offset);
    streakHeatmap.push({
      date: dStr,
      count: activityByDate[dStr] || 0,
      isToday: offset === 0,
    });
  }

  return {
    success: true,
    leetcodeHandle: lcConn?.handle || null,
    summary: {
      overallPct,
      companiesPrepared,
      totalCompanies: companies.length,
      xpEarned,
      problemsCompleted,
      totalProblems,
      dailyGoalTarget: 3,
      todaySolvedCount,
      currentStreak,
      longestStreak,
      coins: Math.floor(xpEarned / 10),
      todayStr,
    },
    activityByDate,
    streakHeatmap,
    companies,
  };
}

// ─── GET /api/placement-prep ──────────────────────────────────────────────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    const payload = await buildTrackerPayload(req.user.id);
    res.json(payload);
  } catch (err) {
    console.error('Placement prep load error:', err);
    res.status(500).json({ error: err.message || 'Failed to load placement preparation tracker.' });
  }
});

// ─── POST /api/placement-prep/toggle ──────────────────────────────────────────
router.post('/toggle', authMiddleware, async (req, res) => {
  try {
    const { problem_id: problemId, solved } = req.body;
    if (!problemId || !PROBLEM_BY_ID.has(problemId)) {
      return res.status(400).json({ error: 'Valid problem_id is required.' });
    }

    const problem = PROBLEM_BY_ID.get(problemId);
    const { data: existing } = await supabase
      .from('placement_prep_progress')
      .select('id')
      .eq('user_id', req.user.id)
      .eq('problem_id', problemId)
      .maybeSingle();

    const shouldMarkSolved = solved !== undefined ? Boolean(solved) : !existing;

    if (shouldMarkSolved) {
      const todayStr = toDateStr(new Date());
      const { error } = await supabase.from('placement_prep_progress').upsert({
        id: `prep_${req.user.id}_${problemId}`,
        user_id: req.user.id,
        company_id: problem.company_id,
        problem_id: problemId,
        xp: problem.xp,
        solved_date: todayStr,
        solved_at: new Date().toISOString(),
      }, { onConflict: 'user_id,problem_id' });
      if (error) return res.status(500).json({ error: 'Failed to save progress.' });
    } else if (existing) {
      const { error } = await supabase
        .from('placement_prep_progress')
        .delete()
        .eq('user_id', req.user.id)
        .eq('problem_id', problemId);
      if (error) return res.status(500).json({ error: 'Failed to update progress.' });
    }

    const payload = await buildTrackerPayload(req.user.id);
    res.json({ ...payload, toggledProblemId: problemId, solved: shouldMarkSolved });
  } catch (err) {
    console.error('Placement prep toggle error:', err);
    res.status(500).json({ error: 'Failed to toggle problem completion.' });
  }
});

// ─── POST /api/placement-prep/sync-leetcode ───────────────────────────────────
router.post('/sync-leetcode', authMiddleware, async (req, res) => {
  try {
    const { data: lcConn } = await supabase
      .from('student_platform_connections')
      .select('handle')
      .eq('user_id', req.user.id)
      .eq('platform_code', 'leetcode')
      .maybeSingle();

    if (!lcConn?.handle) {
      return res.status(400).json({ error: 'Connect your LeetCode handle on the Platforms page first.' });
    }

    const gqlRes = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Referer': 'https://leetcode.com',
      },
      body: JSON.stringify({
        query: `query recentAcSubmissions($username: String!, $limit: Int!) {
          recentAcSubmissionList(username: $username, limit: $limit) {
            id
            title
            titleSlug
            timestamp
          }
        }`,
        variables: { username: lcConn.handle, limit: 50 },
      }),
    });

    if (!gqlRes.ok) {
      return res.status(502).json({ error: 'Could not reach LeetCode to sync recent submissions.' });
    }

    const gqlJson = await gqlRes.json();
    const acList = gqlJson?.data?.recentAcSubmissionList || [];
    const solvedSlugDates = new Map();
    for (const sub of acList) {
      if (!sub?.titleSlug) continue;
      const d = sub.timestamp ? toDateStr(new Date(Number(sub.timestamp) * 1000)) : toDateStr(new Date());
      if (!solvedSlugDates.has(sub.titleSlug)) {
        solvedSlugDates.set(sub.titleSlug, d);
      }
    }

    const rowsToUpsert = [];
    for (const c of PLACEMENT_COMPANIES) {
      for (const p of c.problems) {
        if (solvedSlugDates.has(p.slug)) {
          rowsToUpsert.push({
            id: `prep_${req.user.id}_${p.id}`,
            user_id: req.user.id,
            company_id: c.id,
            problem_id: p.id,
            xp: p.xp,
            solved_date: solvedSlugDates.get(p.slug),
            solved_at: new Date().toISOString(),
          });
        }
      }
    }

    if (rowsToUpsert.length > 0) {
      const { error } = await supabase
        .from('placement_prep_progress')
        .upsert(rowsToUpsert, { onConflict: 'user_id,problem_id' });
      if (error) return res.status(500).json({ error: 'Failed to save synced LeetCode solves.' });
    }

    const payload = await buildTrackerPayload(req.user.id);
    res.json({
      ...payload,
      syncedCount: rowsToUpsert.length,
      message: rowsToUpsert.length > 0
        ? `Synced ${rowsToUpsert.length} solved company problems from LeetCode (@${lcConn.handle})!`
        : `No matching recent submissions found on @${lcConn.handle}. Solve any problem and sync or check it off manually.`,
    });
  } catch (err) {
    console.error('Placement prep LeetCode sync error:', err);
    res.status(500).json({ error: 'Failed to sync recent submissions from LeetCode.' });
  }
});

module.exports = router;
