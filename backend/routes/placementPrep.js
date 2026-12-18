const express = require('express');
const router = express.Router();
const { supabase } = require('../db/supabase');
const { authMiddleware } = require('../middleware/auth');
const {
  PLACEMENT_COMPANIES,
  PROBLEM_BY_ID,
  UNIQUE_BY_SLUG,
  DSA_SECTION_DEFINITIONS,
  LANGUAGE_TRACK_DEFINITIONS,
  ROADMAP_DEFINITIONS,
  pickBySlugs,
} = require('../data/placementPrepCatalog');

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

async function computeBoardRows() {
  const [{ data: allProgress }, { data: students }] = await Promise.all([
    supabase.from('placement_prep_progress').select('user_id, problem_id, xp, solved_date'),
    supabase.from('students').select('user_id, name, roll_no, reg_no, class, batch'),
  ]);

  const byUser = new Map();
  for (const r of (allProgress || [])) {
    if (!byUser.has(r.user_id)) {
      byUser.set(r.user_id, { xp: 0, solvedSlugs: new Set(), solvedIds: 0, dates: new Set() });
    }
    const entry = byUser.get(r.user_id);
    const canon = PROBLEM_BY_ID.get(r.problem_id);
    entry.xp += canon?.xp || r.xp || 10;
    entry.solvedIds += 1;
    if (canon?.slug) entry.solvedSlugs.add(canon.slug);
    if (r.solved_date) entry.dates.add(r.solved_date);
  }

  const rows = (students || []).map((s) => {
    const agg = byUser.get(s.user_id);
    const xpEarned = agg?.xp || 0;
    const problemsSolved = agg?.solvedSlugs?.size || agg?.solvedIds || 0;
    return {
      user_id: s.user_id,
      name: s.name,
      roll_no: s.roll_no,
      reg_no: s.reg_no,
      class: s.class,
      batch: s.batch,
      xpEarned,
      problemsSolved,
      coins: Math.floor(xpEarned / 10),
      activeDays: agg?.dates?.size || 0,
    };
  });

  rows.sort((a, b) => b.xpEarned - a.xpEarned || b.problemsSolved - a.problemsSolved || (a.roll_no || '').localeCompare(b.roll_no || ''));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

function hydrateProblems(problemList, solvedBySlug, solvedById) {
  return problemList.map((p) => {
    const record = solvedById.get(p.id) || solvedBySlug.get(p.slug);
    return {
      ...p,
      solved: Boolean(record),
      solvedDate: record?.solved_date || null,
    };
  });
}

async function buildTrackerPayload(userId) {
  const [{ data: rows, error }, { data: lcConn }] = await Promise.all([
    supabase
      .from('placement_prep_progress')
      .select('problem_id, company_id, xp, solved_date, solved_at')
      .eq('user_id', userId),
    supabase
      .from('student_platform_connections')
      .select('handle, status, metrics')
      .eq('user_id', userId)
      .eq('platform_code', 'leetcode')
      .maybeSingle(),
  ]);

  if (error) {
    throw new Error('Failed to load placement preparation progress: ' + error.message);
  }

  const solvedRows = rows || [];
  const solvedById = new Map();
  const solvedBySlug = new Map();
  const activityByDate = {};
  let xpEarned = 0;

  for (const r of solvedRows) {
    solvedById.set(r.problem_id, r);
    const canon = PROBLEM_BY_ID.get(r.problem_id);
    if (canon?.slug && !solvedBySlug.has(canon.slug)) {
      solvedBySlug.set(canon.slug, r);
    }
    xpEarned += canon?.xp || r.xp || 10;
    if (r.solved_date) {
      activityByDate[r.solved_date] = (activityByDate[r.solved_date] || 0) + 1;
    }
  }

  // 1. Companies
  const companies = PLACEMENT_COMPANIES.map((c) => {
    const problems = hydrateProblems(c.problems, solvedBySlug, solvedById);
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

  // 2. Unique problems pool & DSA Topic Sections
  const uniqueProblemsAll = hydrateProblems([...UNIQUE_BY_SLUG.values()], solvedBySlug, solvedById);
  const uniqueSolvedCount = uniqueProblemsAll.filter((p) => p.solved).length;
  const uniqueTotalCount = uniqueProblemsAll.length;

  const dsaSections = DSA_SECTION_DEFINITIONS.map((sec) => {
    const topics = sec.topics.map((t) => {
      const filters = t.topicFilters || [t.topicFilter];
      const probs = uniqueProblemsAll.filter((p) => filters.includes(p.topic));
      const easyCount = probs.filter((p) => p.difficulty === 'Easy').length;
      const medCount = probs.filter((p) => p.difficulty === 'Medium').length;
      const hardCount = probs.filter((p) => p.difficulty === 'Hard').length;
      const solvedCount = probs.filter((p) => p.solved).length;
      const totalXp = probs.reduce((acc, p) => acc + p.xp, 0);
      const earnedXp = probs.reduce((acc, p) => (p.solved ? acc + p.xp : acc), 0);
      const progressPct = probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0;
      return {
        id: t.id,
        name: t.name,
        short: t.short,
        easyCount,
        medCount,
        hardCount,
        totalProblems: probs.length,
        solvedCount,
        totalXp,
        earnedXp,
        progressPct,
        completed: probs.length > 0 && solvedCount === probs.length,
        problems: probs,
      };
    });
    const secProblems = topics.reduce((s, t) => s + t.totalProblems, 0);
    const secSolved = topics.reduce((s, t) => s + t.solvedCount, 0);
    return {
      section: sec.section,
      topicCount: topics.length,
      totalProblems: secProblems,
      progressPct: secProblems > 0 ? Math.round((secSolved / secProblems) * 100) : 0,
      topics,
    };
  });

  // 3. Language Tracks
  const languageTracks = LANGUAGE_TRACK_DEFINITIONS.map((lang) => {
    const probs = hydrateProblems(pickBySlugs(lang.slugs), solvedBySlug, solvedById);
    const easyCount = probs.filter((p) => p.difficulty === 'Easy').length;
    const medCount = probs.filter((p) => p.difficulty === 'Medium').length;
    const hardCount = probs.filter((p) => p.difficulty === 'Hard').length;
    const solvedCount = probs.filter((p) => p.solved).length;
    const totalXp = probs.reduce((acc, p) => acc + p.xp, 0);
    const earnedXp = probs.reduce((acc, p) => (p.solved ? acc + p.xp : acc), 0);
    return {
      id: lang.id,
      name: lang.name,
      short: lang.short,
      color: lang.color,
      bgTint: lang.bgTint,
      description: lang.description,
      easyCount,
      medCount,
      hardCount,
      totalProblems: probs.length,
      solvedCount,
      totalXp,
      earnedXp,
      progressPct: probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0,
      problems: probs,
    };
  });

  // 4. Roadmaps
  const roadmaps = ROADMAP_DEFINITIONS.map((rm) => {
    const levels = rm.levels.map((lvl, idx) => {
      const probs = hydrateProblems(pickBySlugs(lvl.slugs), solvedBySlug, solvedById);
      const solvedCount = probs.filter((p) => p.solved).length;
      const progressPct = probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0;
      return {
        id: lvl.id,
        number: idx + 1,
        title: lvl.title,
        description: lvl.description,
        coins: lvl.coins,
        totalProblems: probs.length,
        solvedCount,
        progressPct,
        completed: probs.length > 0 && solvedCount === probs.length,
        problems: probs,
      };
    });
    const totalProblems = levels.reduce((s, l) => s + l.totalProblems, 0);
    const solvedProblems = levels.reduce((s, l) => s + l.solvedCount, 0);
    const completedLevels = levels.filter((l) => l.completed).length;
    const earnedCoins = levels.reduce((s, l) => (l.completed ? s + l.coins : s), 0);
    return {
      id: rm.id,
      name: rm.name,
      statusTag: rm.statusTag,
      coinsReward: rm.coinsReward,
      earnedCoins,
      description: rm.description,
      totalLevels: levels.length,
      completedLevels,
      totalProblems,
      solvedProblems,
      progressPct: totalProblems > 0 ? Math.round((solvedProblems / totalProblems) * 100) : 0,
      levels,
    };
  });

  // 5. Streaks, Daily Goal, Problem of the Day
  const todayStr = toDateStr(new Date());
  const todaySolvedCount = activityByDate[todayStr] || 0;
  const { currentStreak, longestStreak } = computeStreaks(activityByDate, todayStr);
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const problemOfTheDay = uniqueProblemsAll.length > 0 ? uniqueProblemsAll[dayIndex % uniqueProblemsAll.length] : null;

  const totalProblems = companies.reduce((s, c) => s + c.totalProblems, 0);
  const problemsCompleted = companies.reduce((s, c) => s + c.solvedCount, 0);
  const companiesPrepared = companies.filter((c) => c.solvedCount > 0).length;
  const overallPct = totalProblems > 0 ? Math.round((problemsCompleted / totalProblems) * 100) : 0;

  const streakHeatmap = [];
  for (let offset = 27; offset >= 0; offset--) {
    const dStr = addDays(todayStr, -offset);
    streakHeatmap.push({
      date: dStr,
      count: activityByDate[dStr] || 0,
      isToday: offset === 0,
    });
  }

  // 6. Placement & Coding Analysis (100% derived from real user solves & department board)
  const easySolved = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Easy').length;
  const medSolved = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Medium').length;
  const hardSolved = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Hard').length;

  const easyTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Easy').length;
  const medTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Medium').length;
  const hardTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Hard').length;

  const topicGroups = [
    { key: 'Arrays & Strings', filters: ['Arrays', 'Strings'] },
    { key: 'Two Pointers & Sliding Window', filters: ['Two Pointers', 'Sliding Window', 'Hashing', 'Binary Search'] },
    { key: 'Linked List & Stack', filters: ['Linked List', 'Stack & Queue'] },
    { key: 'Trees & Graphs', filters: ['Trees', 'Graphs', 'Heap'] },
    { key: 'DP & Backtracking', filters: ['Dynamic Programming', 'Backtracking', 'Greedy'] },
  ];

  const skillsBreakdown = topicGroups.map((grp) => {
    const pool = uniqueProblemsAll.filter((p) => grp.filters.includes(p.topic));
    const done = pool.filter((p) => p.solved).length;
    const pct = pool.length > 0 ? Math.round((done / pool.length) * 100) : 0;
    const tier = pct >= 75 ? 'STRONG' : pct >= 40 ? 'GOOD' : pct > 0 ? 'GROWING' : 'NOT STARTED';
    return { name: grp.key, solved: done, total: pool.length, pct, tier };
  });

  const tierScore = (tierName) => {
    const subset = companies.filter((c) => c.tier === tierName);
    if (!subset.length) return 0;
    return Math.round(subset.reduce((s, c) => s + c.progressPct, 0) / subset.length);
  };

  const lcSolvedTotal = Number(lcConn?.metrics?.totalSolved || 0);
  const consistencyScore = Math.min(100, Math.round((Object.keys(activityByDate).length / 14) * 100));
  const sheetPct = uniqueTotalCount > 0 ? (uniqueSolvedCount / uniqueTotalCount) * 100 : 0;
  const hireScore = Math.min(
    100,
    Math.round(sheetPct * 0.65 + consistencyScore * 0.2 + Math.min(15, lcSolvedTotal * 0.15))
  );

  const board = await computeBoardRows();
  const myBoardIndex = board.findIndex((b) => b.user_id === userId);
  const myRank = myBoardIndex >= 0 ? myBoardIndex + 1 : board.length;
  const rankPercentile = board.length > 1 ? Math.max(1, Math.round(((board.length - myRank) / board.length) * 100)) : 100;

  const todayMission = uniqueProblemsAll.filter((p) => !p.solved).slice(0, 3);
  const companyRadar = companies.map((c) => {
    const ready = c.progressPct >= 75;
    return {
      id: c.id,
      name: c.name,
      short: c.short,
      color: c.color,
      bgTint: c.bgTint,
      track: c.track,
      tier: c.tier,
      pct: c.progressPct,
      score: c.progressPct,
      ready,
      needPct: Math.max(0, 75 - c.progressPct),
      solvedCount: c.solvedCount,
      totalProblems: c.totalProblems,
    };
  });

  const positives = [];
  const improvements = [];
  if (uniqueSolvedCount > 0) {
    positives.push(`Completed ${uniqueSolvedCount} unique LeetCode interview problems across ${companiesPrepared} companies.`);
  } else {
    positives.push('Ready to start — solve your Problem of the Day or pick a Roadmap level.');
  }
  if (currentStreak > 0) {
    positives.push(`Active coding streak of ${currentStreak} day(s) with ${todaySolvedCount} solved today.`);
  }
  for (const sk of skillsBreakdown) {
    if (sk.pct >= 50) positives.push(`${sk.name}: strong coverage (${sk.solved}/${sk.total} problems solved).`);
    else if (sk.total > 0) improvements.push(`Practice ${sk.name} (${sk.solved}/${sk.total} solved) to raise topic mastery.`);
  }
  if (medSolved + hardSolved < 5) {
    improvements.push('Attempt more Medium & Hard problems from Amazon, Microsoft, or Zoho sheets for product readiness.');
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
      uniqueSolvedCount,
      uniqueTotalCount,
      dailyGoalTarget: 3,
      todaySolvedCount,
      currentStreak,
      longestStreak,
      coins: Math.floor(xpEarned / 10),
      todayStr,
    },
    problemOfTheDay,
    activityByDate,
    streakHeatmap,
    companies,
    languageTracks,
    dsaSections,
    roadmaps,
    analysis: {
      hireScore,
      readyThreshold: 80,
      needPoints: Math.max(0, 80 - hireScore),
      rank: myRank,
      totalStudents: board.length,
      rankPercentile,
      categoryScores: {
        faang: tierScore('faang'),
        product: tierScore('product'),
        service: tierScore('service'),
      },
      todayMission,
      companyRadar,
      codingAnalysis: {
        uniqueSolvedCount,
        uniqueTotalCount,
        easySolved,
        medSolved,
        hardSolved,
        easyTotal,
        medTotal,
        hardTotal,
        consistencyScore,
        leetcodeSolvedExternal: lcSolvedTotal,
        skillsBreakdown,
        positives: positives.slice(0, 3),
        improvements: improvements.slice(0, 3),
      },
    },
    board: board.slice(0, 50),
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
    const matchingIds = [...PROBLEM_BY_ID.values()]
      .filter((p) => p.slug === problem.slug)
      .map((p) => p.id);

    const { data: existingRows } = await supabase
      .from('placement_prep_progress')
      .select('id')
      .eq('user_id', req.user.id)
      .in('problem_id', matchingIds);

    const hasExisting = (existingRows || []).length > 0;
    const shouldMarkSolved = solved !== undefined ? Boolean(solved) : !hasExisting;

    if (shouldMarkSolved) {
      if (!hasExisting) {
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
      }
    } else if (hasExisting) {
      const { error } = await supabase
        .from('placement_prep_progress')
        .delete()
        .eq('user_id', req.user.id)
        .in('problem_id', matchingIds);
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
