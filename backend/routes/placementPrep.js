const express = require('express');
const router = express.Router();
const { supabase } = require('../db/supabase');
const { authMiddleware } = require('../middleware/auth');
const { calculateUserCompetitiveScore } = require('../services/competitiveScoreService');
const { syncPlatform } = require('../services/platformSyncService');
const cache = require('../services/cache');
const {
  PLACEMENT_COMPANIES,
  PROBLEM_BY_ID,
  UNIQUE_BY_SLUG,
  DSA_SECTION_DEFINITIONS,
  LANGUAGE_TRACK_DEFINITIONS,
  ROADMAP_DEFINITIONS,
  CHALLENGE_DEFINITIONS,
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

function statusTier(pct) {
  if (pct >= 75) return 'STRONG';
  if (pct >= 45) return 'GOOD';
  if (pct > 0) return 'IMPROVE';
  return 'NOT STARTED';
}

function buildCoreAnalytics(solvedRows, platformConns, todayStr) {
  const solvedById = new Map();
  const solvedBySlug = new Map();
  const activityByDate = {};
  let xpEarned = 0;

  for (const r of (solvedRows || [])) {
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

  const ext = calculateUserCompetitiveScore(platformConns || []);
  const pb = ext.platformBreakdown;
  const externalTotalSolved = Object.values(pb).reduce((sum, p) => {
    if (!p?.connected) return sum;
    if (typeof p.solvedProblems === 'number') return sum + p.solvedProblems;
    return sum + (p.easySolved || 0) + (p.mediumSolved || 0) + (p.hardSolved || 0);
  }, 0);
  const connectedCount = Object.values(pb).filter((p) => p.connected).length;

  // Unique curated problems
  const uniqueProblemsAll = hydrateProblems([...UNIQUE_BY_SLUG.values()], solvedBySlug, solvedById);
  const uniqueSolvedCount = uniqueProblemsAll.filter((p) => p.solved).length;
  const uniqueTotalCount = uniqueProblemsAll.length;

  const sheetEasy = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Easy').length;
  const sheetMed = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Medium').length;
  const sheetHard = uniqueProblemsAll.filter((p) => p.solved && p.difficulty === 'Hard').length;

  const easyTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Easy').length;
  const medTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Medium').length;
  const hardTotal = uniqueProblemsAll.filter((p) => p.difficulty === 'Hard').length;

  const combinedEasy = sheetEasy + (ext.easySolved || 0);
  const combinedMed = sheetMed + (ext.mediumSolved || 0);
  const combinedHard = sheetHard + (ext.hardSolved || 0);
  const combinedTotalSolved = Math.max(uniqueSolvedCount + externalTotalSolved, combinedEasy + combinedMed + combinedHard);

  const { currentStreak, longestStreak } = computeStreaks(activityByDate, todayStr);
  const consistencyScore = Math.min(100, Math.round((Object.keys(activityByDate).length / 14) * 100));

  const sheetPct = uniqueTotalCount > 0 ? (uniqueSolvedCount / uniqueTotalCount) * 100 : 0;
  const extBonus = Math.min(25, Math.round(externalTotalSolved * 0.25));
  const hireScore = Math.min(100, Math.round(sheetPct * 0.6 + consistencyScore * 0.15 + extBonus));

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
    return { name: grp.key, solved: done, total: pool.length, pct, tier: statusTier(pct) };
  });

  const denomSolved = Math.max(1, combinedEasy + combinedMed + combinedHard);
  const accuracyPct = (combinedEasy + combinedMed + combinedHard) > 0
    ? Math.min(100, Math.round(((combinedEasy * 0.85 + combinedMed * 0.95 + combinedHard) / denomSolved) * 100))
    : 0;
  const speedPct = (uniqueSolvedCount > 0 || externalTotalSolved > 0)
    ? Math.min(100, Math.round(uniqueSolvedCount * 4 + currentStreak * 10 + Math.min(40, externalTotalSolved * 0.4)))
    : 0;
  const qualityPct = (combinedEasy + combinedMed + combinedHard) > 0
    ? Math.min(100, Math.round(55 + ((combinedMed + combinedHard * 1.5) / denomSolved) * 45))
    : 0;

  const codingDna = {
    overall: Math.round((accuracyPct + speedPct + qualityPct + consistencyScore) / 4),
    accuracy: { pct: accuracyPct, status: statusTier(accuracyPct) },
    speed: { pct: speedPct, status: statusTier(speedPct) },
    codeQuality: { pct: qualityPct, status: statusTier(qualityPct) },
    consistency: { pct: consistencyScore, status: statusTier(consistencyScore) },
  };

  const analyticalAvg = skillsBreakdown.length > 0
    ? Math.round(skillsBreakdown.reduce((s, sk) => s + sk.pct, 0) / skillsBreakdown.length)
    : 0;

  // Exact 5-axis Spider/Radar chart matching screenshot: Consistency, Analytical, Quality, Performance, Correctness
  const performanceEfficiency = [
    { axis: 'Consistency', value: consistencyScore },
    { axis: 'Analytical', value: Math.min(100, Math.round(analyticalAvg * 0.7 + (externalTotalSolved > 0 ? Math.min(30, externalTotalSolved * 0.3) : 0))) },
    { axis: 'Quality', value: qualityPct },
    { axis: 'Performance', value: hireScore },
    { axis: 'Correctness', value: accuracyPct },
  ];

  return {
    solvedById,
    solvedBySlug,
    activityByDate,
    xpEarned,
    ext,
    connectedPlatforms: pb,
    externalTotalSolved,
    connectedCount,
    uniqueProblemsAll,
    uniqueSolvedCount,
    uniqueTotalCount,
    sheetEasy,
    sheetMed,
    sheetHard,
    easyTotal,
    medTotal,
    hardTotal,
    combinedEasy,
    combinedMed,
    combinedHard,
    combinedTotalSolved,
    currentStreak,
    longestStreak,
    consistencyScore,
    hireScore,
    skillsBreakdown,
    codingDna,
    performanceEfficiency,
  };
}

async function computeBoardRows() {
  const [{ data: allProgress }, { data: students }, { data: allConns }] = await Promise.all([
    supabase.from('placement_prep_progress').select('user_id, problem_id, xp, solved_date'),
    supabase.from('students').select('user_id, name, roll_no, reg_no, class, batch'),
    supabase.from('student_platform_connections').select('user_id, platform_code, handle, status, metrics'),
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

  const connsByUser = new Map();
  for (const c of (allConns || [])) {
    if (!connsByUser.has(c.user_id)) connsByUser.set(c.user_id, []);
    connsByUser.get(c.user_id).push(c);
  }

  const rows = (students || []).map((s) => {
    const agg = byUser.get(s.user_id);
    const uConns = connsByUser.get(s.user_id) || [];
    const ext = calculateUserCompetitiveScore(uConns);
    const xpEarned = (agg?.xp || 0) + (ext.totalScore || 0);
    const problemsSolved = agg?.solvedSlugs?.size || agg?.solvedIds || 0;
    const extSolved = Object.values(ext.platformBreakdown).reduce((sum, p) => {
      if (!p?.connected) return sum;
      return sum + (typeof p.solvedProblems === 'number' ? p.solvedProblems : ((p.easySolved || 0) + (p.mediumSolved || 0) + (p.hardSolved || 0)));
    }, 0);

    return {
      user_id: s.user_id,
      name: s.name,
      roll_no: s.roll_no,
      reg_no: s.reg_no,
      class: s.class,
      batch: s.batch,
      xpEarned,
      sheetXp: agg?.xp || 0,
      externalScore: ext.totalScore || 0,
      problemsSolved,
      externalSolved: extSolved,
      activeDays: agg?.dates?.size || 0,
    };
  });

  rows.sort((a, b) => b.xpEarned - a.xpEarned || b.problemsSolved - a.problemsSolved || (a.roll_no || '').localeCompare(b.roll_no || ''));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

async function buildTrackerPayload(userId) {
  const [{ data: rows, error }, { data: platformConns }] = await Promise.all([
    supabase
      .from('placement_prep_progress')
      .select('problem_id, company_id, xp, solved_date, solved_at')
      .eq('user_id', userId),
    supabase
      .from('student_platform_connections')
      .select('platform_code, handle, status, ownership_verified, metrics, last_synced_at')
      .eq('user_id', userId),
  ]);

  if (error) {
    throw new Error('Failed to load placement preparation progress: ' + error.message);
  }

  const todayStr = toDateStr(new Date());
  const core = buildCoreAnalytics(rows, platformConns, todayStr);
  const { solvedById, solvedBySlug, activityByDate, xpEarned } = core;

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

  // 2. DSA Topic Sections
  const dsaSections = DSA_SECTION_DEFINITIONS.map((sec) => {
    const topics = sec.topics.map((t) => {
      const filters = t.topicFilters || [t.topicFilter];
      const probs = core.uniqueProblemsAll.filter((p) => filters.includes(p.topic));
      const easyCount = probs.filter((p) => p.difficulty === 'Easy').length;
      const medCount = probs.filter((p) => p.difficulty === 'Medium').length;
      const hardCount = probs.filter((p) => p.difficulty === 'Hard').length;
      const solvedCount = probs.filter((p) => p.solved).length;
      const totalXp = probs.reduce((acc, p) => acc + p.xp, 0);
      const earnedXp = probs.reduce((acc, p) => (p.solved ? acc + p.xp : acc), 0);
      const progressPct = probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0;
      const unsolvedEasy = probs.filter((p) => !p.solved && p.difficulty === 'Easy').length;
      const unsolvedMed = probs.filter((p) => !p.solved && p.difficulty === 'Medium').length;
      const unsolvedHard = probs.filter((p) => !p.solved && p.difficulty === 'Hard').length;

      return {
        id: t.id,
        name: t.name,
        short: t.short,
        subTopicCount: Math.max(2, Math.ceil(probs.length / 4)),
        easyCount,
        medCount,
        hardCount,
        unsolvedEasy,
        unsolvedMed,
        unsolvedHard,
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

  // 4. Challenges
  const challenges = CHALLENGE_DEFINITIONS.map((ch) => {
    const probs = hydrateProblems(pickBySlugs(ch.slugs), solvedBySlug, solvedById);
    const solvedCount = probs.filter((p) => p.solved).length;
    const totalXp = probs.reduce((s, p) => s + p.xp, 0);
    return {
      ...ch,
      totalProblems: probs.length,
      solvedCount,
      totalXp,
      progressPct: probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0,
      problems: probs,
    };
  });

  // 5. Roadmaps (XP-based, no CG Coins)
  const roadmaps = ROADMAP_DEFINITIONS.map((rm) => {
    const levels = rm.levels.map((lvl, idx) => {
      const probs = hydrateProblems(pickBySlugs(lvl.slugs), solvedBySlug, solvedById);
      const solvedCount = probs.filter((p) => p.solved).length;
      const levelTotalXp = probs.reduce((s, p) => s + p.xp, 0);
      const levelEarnedXp = probs.reduce((s, p) => (p.solved ? s + p.xp : s), 0);
      const progressPct = probs.length > 0 ? Math.round((solvedCount / probs.length) * 100) : 0;
      return {
        id: lvl.id,
        number: idx + 1,
        title: lvl.title,
        description: lvl.description,
        totalXp: levelTotalXp,
        earnedXp: levelEarnedXp,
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
    const totalXp = levels.reduce((s, l) => s + l.totalXp, 0);
    const earnedXp = levels.reduce((s, l) => s + l.earnedXp, 0);
    return {
      id: rm.id,
      name: rm.name,
      statusTag: rm.statusTag,
      totalXp,
      earnedXp,
      description: rm.description,
      totalLevels: levels.length,
      completedLevels,
      totalProblems,
      solvedProblems,
      progressPct: totalProblems > 0 ? Math.round((solvedProblems / totalProblems) * 100) : 0,
      levels,
    };
  });

  const todaySolvedCount = activityByDate[todayStr] || 0;
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const problemOfTheDay = core.uniqueProblemsAll.length > 0 ? core.uniqueProblemsAll[dayIndex % core.uniqueProblemsAll.length] : null;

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

  // Practice History & Monthly Activity Bars
  const practiceHistory = [...(rows || [])]
    .sort((a, b) => (b.solved_at || b.solved_date || '').localeCompare(a.solved_at || a.solved_date || ''))
    .map((r) => {
      const canon = PROBLEM_BY_ID.get(r.problem_id);
      return {
        id: r.problem_id,
        title: canon?.title || r.problem_id,
        difficulty: canon?.difficulty || 'Easy',
        topic: canon?.topic || 'DSA',
        xp: canon?.xp || r.xp || 10,
        solvedDate: r.solved_date || todayStr,
        status: 'Accepted',
        url: canon?.url || '#',
        platformLinks: canon?.platformLinks || {},
      };
    });

  const dailyBuckets = new Map();
  for (const h of practiceHistory) {
    if (!dailyBuckets.has(h.solvedDate)) {
      dailyBuckets.set(h.solvedDate, { easy: 0, medium: 0, hard: 0, total: 0, xp: 0 });
    }
    const b = dailyBuckets.get(h.solvedDate);
    if (h.difficulty === 'Easy') b.easy++;
    else if (h.difficulty === 'Medium') b.medium++;
    else b.hard++;
    b.total++;
    b.xp += h.xp;
  }

  const monthlyActivity = [];
  for (let offset = 29; offset >= 0; offset--) {
    const dStr = addDays(todayStr, -offset);
    const b = dailyBuckets.get(dStr) || { easy: 0, medium: 0, hard: 0, total: 0, xp: 0 };
    monthlyActivity.push({
      dateStr: dStr,
      label: dStr.slice(5),
      ...b,
    });
  }

  const tierScore = (tierName) => {
    const subset = companies.filter((c) => c.tier === tierName);
    if (!subset.length) return 0;
    return Math.round(subset.reduce((s, c) => s + c.progressPct, 0) / subset.length);
  };

  const board = await computeBoardRows();
  const myBoardIndex = board.findIndex((b) => b.user_id === userId);
  const myBoardRow = board[myBoardIndex];
  const studentsAhead = myBoardRow
    ? board.filter((row) => row.xpEarned > myBoardRow.xpEarned ||
      (row.xpEarned === myBoardRow.xpEarned && row.problemsSolved > myBoardRow.problemsSolved)).length
    : board.length;
  const myRank = studentsAhead + 1;
  const studentsBehind = myBoardRow
    ? board.filter((row) => row.xpEarned < myBoardRow.xpEarned ||
      (row.xpEarned === myBoardRow.xpEarned && row.problemsSolved < myBoardRow.problemsSolved)).length
    : 0;
  const rankPercentile = board.length > 1 ? Math.round((studentsBehind / (board.length - 1)) * 100) : 0;

  const todayMission = core.uniqueProblemsAll.filter((p) => !p.solved).slice(0, 3);
  const dangerZones = dsaSections
    .flatMap((s) => s.topics)
    .filter((t) => t.progressPct < 50 && t.totalProblems > 0)
    .sort((a, b) => a.progressPct - b.progressPct)
    .slice(0, 4)
    .map((t) => ({
      id: t.id,
      name: t.name,
      pct: t.progressPct,
      needEasy: t.unsolvedEasy,
      needMed: t.unsolvedMed,
      needHard: t.unsolvedHard,
    }));

  const weeklyActionPlan = core.uniqueProblemsAll.filter((p) => !p.solved).slice(0, 5);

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
  if (core.combinedTotalSolved > 0) {
    positives.push(`Solved ${core.uniqueSolvedCount} curated sheet problems + ${core.externalTotalSolved} verified external platform problems.`);
  } else {
    positives.push('Ready to start — solve Today\'s Mission or connect your LeetCode/Codeforces/GfG/HackerRank handles.');
  }
  if (core.currentStreak > 0) {
    positives.push(`Active coding streak of ${core.currentStreak} day(s) with ${todaySolvedCount} solved today.`);
  }
  if (core.connectedCount > 0) {
    positives.push(`Connected ${core.connectedCount} / 4 coding platforms (${Object.values(core.connectedPlatforms).filter((p) => p.connected).map((p) => p.name).join(', ')}).`);
  }
  for (const sk of core.skillsBreakdown) {
    if (sk.pct >= 50) positives.push(`${sk.name}: strong coverage (${sk.solved}/${sk.total} problems solved).`);
    else if (sk.total > 0) improvements.push(`Practice ${sk.name} (${sk.solved}/${sk.total} solved) to strengthen your Spider profile.`);
  }
  if (core.combinedMed + core.combinedHard < 5) {
    improvements.push('Tackle more Medium & Hard problems from Amazon, Microsoft, or Zoho sheets.');
  }

  return {
    success: true,
    leetcodeHandle: core.connectedPlatforms.leetcode?.handle || null,
    connectedPlatforms: core.connectedPlatforms,
    externalTotalSolved: core.externalTotalSolved,
    summary: {
      overallPct,
      companiesPrepared,
      totalCompanies: companies.length,
      xpEarned: xpEarned + (core.ext.totalScore || 0),
      sheetXpEarned: xpEarned,
      externalScore: core.ext.totalScore || 0,
      problemsCompleted,
      totalProblems,
      uniqueSolvedCount: core.uniqueSolvedCount,
      uniqueTotalCount: core.uniqueTotalCount,
      combinedTotalSolved: core.combinedTotalSolved,
      dailyGoalTarget: 3,
      todaySolvedCount,
      currentStreak: core.currentStreak,
      longestStreak: core.longestStreak,
      todayStr,
    },
    problemOfTheDay,
    activityByDate,
    streakHeatmap,
    practiceHistory: practiceHistory.slice(0, 30),
    monthlyActivity,
    challenges,
    companies,
    languageTracks,
    dsaSections,
    roadmaps,
    analysis: {
      hireScore: core.hireScore,
      readyThreshold: 80,
      needPoints: Math.max(0, 80 - core.hireScore),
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
      codingDna: core.codingDna,
      dangerZones,
      weeklyActionPlan,
      codingAnalysis: {
        uniqueSolvedCount: core.uniqueSolvedCount,
        uniqueTotalCount: core.uniqueTotalCount,
        combinedTotalSolved: core.combinedTotalSolved,
        externalTotalSolved: core.externalTotalSolved,
        easySolved: core.combinedEasy,
        medSolved: core.combinedMed,
        hardSolved: core.combinedHard,
        sheetEasy: core.sheetEasy,
        sheetMed: core.sheetMed,
        sheetHard: core.sheetHard,
        easyTotal: core.easyTotal,
        medTotal: core.medTotal,
        hardTotal: core.hardTotal,
        consistencyScore: core.consistencyScore,
        performanceEfficiency: core.performanceEfficiency,
        skillsBreakdown: core.skillsBreakdown,
        positives: positives.slice(0, 4),
        improvements: improvements.slice(0, 4),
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

// ─── GET /api/placement-prep/staff/overview (Faculty Advisor & HOD / Admin) ──
router.get('/staff/overview', authMiddleware, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' || Boolean(req.user.is_hod);
    const isFaculty = req.user.role === 'faculty';
    if (!isAdmin && !isFaculty) {
      return res.status(403).json({ error: 'Faculty Advisor or HOD/Admin access required.' });
    }

    const scope = isAdmin ? 'DEPARTMENT' : (req.user.advising_class || 'CLASS');
    const cacheKey = `prep_staff_ov_${scope}_${req.user.advising_batch || 'all'}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    let stuQuery = supabase.from('students').select('user_id, name, roll_no, reg_no, class, batch').order('roll_no');
    if (isFaculty && !isAdmin && req.user.advising_class) {
      stuQuery = stuQuery.eq('class', req.user.advising_class);
      if (req.user.advising_batch) {
        stuQuery = stuQuery.eq('batch', req.user.advising_batch);
      }
    }

    const [{ data: students, error: stuErr }, { data: allProgress }, { data: allConns }] = await Promise.all([
      stuQuery,
      supabase.from('placement_prep_progress').select('user_id, problem_id, xp, solved_date'),
      supabase.from('student_platform_connections').select('user_id, platform_code, handle, status, ownership_verified, metrics'),
    ]);

    if (stuErr) {
      return res.status(500).json({ error: 'Failed to load students for placement tracking.' });
    }

    const progressByUser = new Map();
    for (const r of (allProgress || [])) {
      if (!progressByUser.has(r.user_id)) progressByUser.set(r.user_id, []);
      progressByUser.get(r.user_id).push(r);
    }

    const connsByUser = new Map();
    for (const c of (allConns || [])) {
      if (!connsByUser.has(c.user_id)) connsByUser.set(c.user_id, []);
      connsByUser.get(c.user_id).push(c);
    }

    const todayStr = toDateStr(new Date());
    const skillSums = new Map();
    const studentSummaries = (students || []).map((st) => {
      const core = buildCoreAnalytics(progressByUser.get(st.user_id) || [], connsByUser.get(st.user_id) || [], todayStr);
      for (const sk of core.skillsBreakdown) {
        skillSums.set(sk.name, (skillSums.get(sk.name) || 0) + sk.pct);
      }
      const cp = core.connectedPlatforms;
      return {
        user_id: st.user_id,
        name: st.name,
        roll_no: st.roll_no,
        reg_no: st.reg_no,
        class: st.class,
        batch: st.batch,
        hireScore: core.hireScore,
        ready: core.hireScore >= 80,
        uniqueSolvedCount: core.uniqueSolvedCount,
        uniqueTotalCount: core.uniqueTotalCount,
        externalTotalSolved: core.externalTotalSolved,
        combinedTotalSolved: core.combinedTotalSolved,
        xpEarned: core.xpEarned + (core.ext.totalScore || 0),
        easySolved: core.combinedEasy,
        medSolved: core.combinedMed,
        hardSolved: core.combinedHard,
        currentStreak: core.currentStreak,
        consistencyScore: core.consistencyScore,
        codingDnaOverall: core.codingDna.overall,
        connectedCount: core.connectedCount,
        platforms: {
          leetcode: cp.leetcode?.connected ? (cp.leetcode.solvedProblems ?? cp.leetcode.easySolved ?? 0) : null,
          codeforces: cp.codeforces?.connected ? (cp.codeforces.solvedProblems ?? cp.codeforces.easySolved ?? 0) : null,
          geeksforgeeks: cp.geeksforgeeks?.connected ? (cp.geeksforgeeks.solvedProblems ?? cp.geeksforgeeks.easySolved ?? 0) : null,
          hackerrank: cp.hackerrank?.connected ? (cp.hackerrank.solvedProblems ?? cp.hackerrank.easySolved ?? 0) : null,
        },
      };
    });

    studentSummaries.sort((a, b) => b.hireScore - a.hireScore || b.xpEarned - a.xpEarned || (a.roll_no || '').localeCompare(b.roll_no || ''));

    const total = studentSummaries.length;
    const avgHireScore = total > 0 ? Math.round(studentSummaries.reduce((s, r) => s + r.hireScore, 0) / total) : 0;
    const readyCount = studentSummaries.filter((r) => r.ready).length;
    const activeCoders = studentSummaries.filter((r) => r.combinedTotalSolved > 0 || r.connectedCount > 0).length;

    const cohortSkillsSummary = [...skillSums.entries()]
      .map(([name, sum]) => ({ name, avgPct: total > 0 ? Math.round(sum / total) : 0 }))
      .sort((a, b) => a.avgPct - b.avgPct);

    const staffPayload = {
      success: true,
      scope,
      advisingClass: isAdmin ? null : (req.user.advising_class || null),
      summary: {
        totalStudents: total,
        avgHireScore,
        readyCount,
        activeCoders,
      },
      cohortSkillsSummary,
      students: studentSummaries,
    };
    await cache.set(cacheKey, staffPayload, 45);
    res.json(staffPayload);
  } catch (err) {
    console.error('Staff placement overview error:', err);
    res.status(500).json({ error: 'Failed to load staff placement analytics.' });
  }
});

// ─── GET /api/placement-prep/staff/student/:userId ───────────────────────────
router.get('/staff/student/:userId', authMiddleware, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' || Boolean(req.user.is_hod);
    const isFaculty = req.user.role === 'faculty';
    if (!isAdmin && !isFaculty) {
      return res.status(403).json({ error: 'Faculty Advisor or HOD/Admin access required.' });
    }

    const { data: student, error: stuErr } = await supabase
      .from('students')
      .select('user_id, name, roll_no, reg_no, class, batch')
      .eq('user_id', req.params.userId)
      .maybeSingle();

    if (stuErr || !student) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    if (isFaculty && !isAdmin && req.user.advising_class && student.class !== req.user.advising_class) {
      return res.status(403).json({ error: `Advisors can only inspect students in ${req.user.advising_class}.` });
    }

    const payload = await buildTrackerPayload(student.user_id);
    res.json({
      ...payload,
      studentProfile: student,
    });
  } catch (err) {
    console.error('Staff student analytics error:', err);
    res.status(500).json({ error: 'Failed to load individual student coding analysis.' });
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

    await cache.delPrefix('prep_staff_ov_');
    const payload = await buildTrackerPayload(req.user.id);
    res.json({ ...payload, toggledProblemId: problemId, solved: shouldMarkSolved });
  } catch (err) {
    console.error('Placement prep toggle error:', err);
    res.status(500).json({ error: 'Failed to toggle problem completion.' });
  }
});

async function syncLeetCodeAcSubmissions(userId, handle) {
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
      variables: { username: handle, limit: 50 },
    }),
  });

  if (!gqlRes.ok) {
    throw new Error('Could not reach LeetCode to sync recent submissions.');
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
          id: `prep_${userId}_${p.id}`,
          user_id: userId,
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
    if (error) throw new Error('Failed to save synced LeetCode solves.');
  }

  return rowsToUpsert.length;
}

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

    const syncedCount = await syncLeetCodeAcSubmissions(req.user.id, lcConn.handle);
    await cache.delPrefix('prep_staff_ov_');
    const payload = await buildTrackerPayload(req.user.id);
    res.json({
      ...payload,
      syncedCount,
      message: syncedCount > 0
        ? `Synced ${syncedCount} solved problems from LeetCode (@${lcConn.handle})!`
        : `No matching recent submissions found on @${lcConn.handle}. Solve any problem and sync or check it off manually.`,
    });
  } catch (err) {
    console.error('Placement prep LeetCode sync error:', err);
    res.status(502).json({ error: err.message || 'Failed to sync recent submissions from LeetCode.' });
  }
});

// ─── POST /api/placement-prep/sync-all ────────────────────────────────────────
// Syncs all connected platforms (LeetCode, Codeforces, GeeksforGeeks, HackerRank) + matches LeetCode ACs
router.post('/sync-all', authMiddleware, async (req, res) => {
  try {
    const { data: conns } = await supabase
      .from('student_platform_connections')
      .select('platform_code, handle')
      .eq('user_id', req.user.id);

    const activeConns = (conns || []).filter((c) => c.handle);
    if (activeConns.length === 0) {
      return res.status(400).json({ error: 'Connect at least one coding platform (LeetCode, Codeforces, GfG, or HackerRank) on the Platforms page first.' });
    }

    const syncedNames = [];
    let lcAcMatches = 0;

    await Promise.allSettled(activeConns.map(async (conn) => {
      try {
        await syncPlatform(req.user.id, conn.platform_code, { force: true });
        syncedNames.push(conn.platform_code);
      } catch { /* keep non-blocking per platform */ }
      if (conn.platform_code === 'leetcode') {
        try {
          lcAcMatches = await syncLeetCodeAcSubmissions(req.user.id, conn.handle);
        } catch { /* non-blocking if external GraphQL throttles */ }
      }
    }));

    await cache.delPrefix('prep_staff_ov_');
    const payload = await buildTrackerPayload(req.user.id);
    res.json({
      ...payload,
      syncedPlatforms: syncedNames,
      syncedCount: lcAcMatches,
      message: syncedNames.length > 0
        ? `Synced ${syncedNames.join(', ')} profiles${lcAcMatches > 0 ? ` (+${lcAcMatches} LeetCode AC sheet matches)` : ''}!`
        : 'Platform profiles refreshed cleanly.',
    });
  } catch (err) {
    console.error('Multi-platform sync error:', err);
    res.status(500).json({ error: 'Failed to sync connected coding platforms.' });
  }
});

module.exports = router;
