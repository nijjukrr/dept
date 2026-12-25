const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const rawUrl = process.env.SUPABASE_URL;
const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

const isConfigured = Boolean(
  rawUrl &&
  rawKey &&
  rawUrl.startsWith('http') &&
  !rawUrl.includes('your_') &&
  !rawUrl.includes('placeholder') &&
  !rawKey.includes('your_') &&
  !rawKey.includes('placeholder')
);

if (process.env.NODE_ENV === 'production' && (!isConfigured || !(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY))) {
  throw new Error('FATAL: A valid Supabase URL and service role key are required in production.');
}

function toClassRollNo(regNo) {
  const str = String(regNo || '').trim().toUpperCase();
  const fullMatch = str.match(/7140(\d{2})104(\d{3})$/);
  if (fullMatch) return `${fullMatch[1]}CSE${fullMatch[2]}`;
  const tailMatch = str.match(/(\d{3})$/);
  if (tailMatch) return `25CSE${tailMatch[1]}`;
  return str;
}

const SECTION_CLASSES = ['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'];
const CLASS_TEACHER_MAP = {
  'CSE-A': 'ADVISOR CSE-A',
  'CSE-B': 'ADVISOR CSE-B',
  'CSE-C': 'ADVISOR CSE-C',
  'CSE-D': 'ADVISOR CSE-D',
  'CSE-E': 'ADVISOR CSE-E',
};

function getClassBySortedIndex(idx) {
  if (idx < 60) return 'CSE-A';
  if (idx < 120) return 'CSE-B';
  if (idx < 180) return 'CSE-C';
  if (idx < 240) return 'CSE-D';
  return 'CSE-E';
}

function createInMemorySupabase() {
  const tables = {
    users: [],
    students: [],
    faculty: [],
    achievements: [],
    announcements: [],
    teams: [],
    team_members: [],
    academic_students: [],
    student_semester_results: [],
    student_course_results: [],
    student_cgpa_leaderboard: [],
    student_leaderboard: [],
    student_platform_connections: [],
    leaderboard_snapshots: [],
    audit_logs: [],
    od_requests: [],
    notifications: [],
    internship_applications: [],
    placement_prep_progress: [],
  };

  // Seed default 3 login user roles (1 Master Admin, 5 Class Advisors, and MARKS Students)
  const adminHash = bcrypt.hashSync('admin123', 8);
  const advisorHash = bcrypt.hashSync('advisor123', 8);
  const studentHash = bcrypt.hashSync('student123', 8);

  tables.users.push({
    id: 'admin-hod',
    email: 'admin@cse.portal',
    password_hash: adminHash,
    role: 'admin',
    is_hod: true,
    must_change_password: false,
    created_at: new Date().toISOString(),
  });
  tables.faculty.push({
    user_id: 'admin-hod',
    name: 'HOD / MASTER ADMIN',
    designation: 'HOD',
    department: 'CSE',
    advising_class: null,
    advising_batch: null,
    is_hod: true,
  });

  const advisorClasses = [
    { id: 'advisor-a', email: 'advisor-a@cse.portal', name: 'ADVISOR CSE-A', cls: 'CSE-A' },
    { id: 'advisor-b', email: 'advisor-b@cse.portal', name: 'ADVISOR CSE-B', cls: 'CSE-B' },
    { id: 'advisor-c', email: 'advisor-c@cse.portal', name: 'ADVISOR CSE-C', cls: 'CSE-C' },
    { id: 'advisor-d', email: 'advisor-d@cse.portal', name: 'ADVISOR CSE-D', cls: 'CSE-D' },
    { id: 'advisor-e', email: 'advisor-e@cse.portal', name: 'ADVISOR CSE-E', cls: 'CSE-E' },
  ];
  for (const adv of advisorClasses) {
    tables.users.push({
      id: adv.id,
      email: adv.email,
      password_hash: advisorHash,
      role: 'faculty',
      is_hod: false,
      must_change_password: false,
      created_at: new Date().toISOString(),
    });
    tables.faculty.push({
      user_id: adv.id,
      name: adv.name,
      designation: 'Class Advisor',
      department: 'CSE',
      advising_class: adv.cls,
      advising_batch: '2025-2029',
      is_hod: false,
    });
  }

  function recomputeCgpaLeaderboard() {
    const academicByRoll = new Map(tables.academic_students.map(s => [s.roll_no, s]));
    const grouped = new Map();

    for (const r of tables.student_semester_results) {
      const stu = academicByRoll.get(r.roll_no);
      if (!stu) continue;
      const row = {
        roll_no: stu.roll_no,
        reg_no: stu.reg_no || stu.institution_roll_no || '',
        user_id: stu.user_id,
        name: stu.name,
        class: stu.class,
        class_teacher: stu.class_teacher || CLASS_TEACHER_MAP[stu.class] || '',
        batch: stu.batch,
        photo_path: stu.photo_path || '',
        identity_status: stu.identity_status || 'exact_name_match',
        semester: r.semester,
        exam_session: r.exam_session,
        sgpa: r.sgpa,
        cgpa: r.cgpa,
        semester_credits: r.semester_credits,
        earned_credits: r.earned_credits,
        cumulative_credits: r.cumulative_credits,
        batch_rank: 1,
        class_rank: 1,
      };
      const key = `${stu.batch}|${r.semester}|${r.exam_session}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    }

    const leaderboardRows = [];
    for (const groupRows of grouped.values()) {
      groupRows.sort((a, b) => (b.cgpa || 0) - (a.cgpa || 0) || a.roll_no.localeCompare(b.roll_no));
      let batchRank = 0;
      let prevBatchCgpa = null;
      const classCounters = new Map();

      for (const row of groupRows) {
        if (prevBatchCgpa !== row.cgpa) {
          batchRank += 1;
          prevBatchCgpa = row.cgpa;
        }
        row.batch_rank = batchRank;

        const cls = row.class || 'ALL';
        const cState = classCounters.get(cls) || { rank: 0, prev: null };
        if (cState.prev !== row.cgpa) {
          cState.rank += 1;
          cState.prev = row.cgpa;
        }
        classCounters.set(cls, cState);
        row.class_rank = row.class ? cState.rank : null;

        leaderboardRows.push(row);
      }
    }

    tables.student_cgpa_leaderboard = leaderboardRows;
  }

  // Load parsed MARKS PDFs snapshot if available
  const marksSeedPath = path.join(__dirname, 'marks_seed.json');
  if (fs.existsSync(marksSeedPath)) {
    try {
      const seed = JSON.parse(fs.readFileSync(marksSeedPath, 'utf-8'));
      const seenStudents = new Map();

      for (const sem of (seed.semesters || [])) {
        if (!sem.roll_no) continue;
        const regNo = String(sem.roll_no).trim().toUpperCase();
        const classRollNo = toClassRollNo(regNo);
        if (!seenStudents.has(regNo)) {
          const cleanName = String(sem.name || regNo).trim();
          seenStudents.set(regNo, {
            reg_no: regNo,
            roll_no: classRollNo,
            name: cleanName,
            batch: '2025-2029',
            pdf_page: sem.source_rank || 1,
          });
        }

        tables.student_semester_results.push({
          roll_no: classRollNo,
          reg_no: regNo,
          semester: sem.semester,
          exam_session: sem.exam_session,
          sgpa: sem.sgpa,
          cgpa: sem.cgpa,
          semester_credits: sem.semester_credits,
          earned_credits: sem.earned_credits,
          cumulative_credits: sem.cumulative_credits,
          source: sem.source || 'MARKS',
          source_rank: sem.source_rank || 1,
        });
      }

      const sortedStudents = [...seenStudents.values()].sort((a, b) => a.reg_no.localeCompare(b.reg_no));
      sortedStudents.forEach((stu, idx) => {
        const section = getClassBySortedIndex(idx);
        const classTeacher = CLASS_TEACHER_MAP[section] || '';
        tables.users.push({
          id: stu.reg_no,
          email: `${stu.roll_no.toLowerCase()}@cse.portal`,
          password_hash: studentHash,
          role: 'student',
          must_change_password: false,
          created_at: new Date().toISOString(),
        });
        tables.students.push({
          user_id: stu.reg_no,
          name: stu.name,
          roll_no: stu.roll_no,
          reg_no: stu.reg_no,
          year: 1,
          class: section,
          class_teacher: classTeacher,
          batch: stu.batch,
        });
        tables.academic_students.push({
          roll_no: stu.roll_no,
          reg_no: stu.reg_no,
          user_id: stu.reg_no,
          umis_no: stu.reg_no,
          name: stu.name,
          email: '',
          class: section,
          class_teacher: classTeacher,
          batch: stu.batch,
          institution_roll_no: stu.reg_no,
          photo_path: '',
          pdf_page: stu.pdf_page,
          identity_status: 'exact_name_match',
        });
      });

      for (const c of (seed.courses || [])) {
        if (!c.roll_no) continue;
        const regNo = String(c.roll_no).trim().toUpperCase();
        tables.student_course_results.push({
          roll_no: toClassRollNo(regNo),
          reg_no: regNo,
          course_semester: c.course_semester,
          exam_session: c.exam_session,
          course_code: c.course_code,
          course_name: c.course_name,
          credits: c.credits,
          grade: c.grade,
          grade_points: c.grade_points,
          result: c.result,
          pdf_page: c.pdf_page || 1,
        });
      }

      recomputeCgpaLeaderboard();
    } catch (err) {
      console.warn('Warning: failed to load marks_seed.json:', err.message);
    }
  }

  const getTable = (name) => {
    if (!tables[name]) tables[name] = [];
    return tables[name];
  };

  const matchPattern = (val, pattern, caseInsensitive = true) => {
    if (val == null) return false;
    const escaped = String(pattern)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/%/g, '.*')
      .replace(/_/g, '.');
    return new RegExp(`^${escaped}$`, caseInsensitive ? 'i' : '').test(String(val));
  };

  const evalSingleClause = (row, clause) => {
    const parts = clause.split('.');
    if (parts.length < 3) return true;
    const col = parts[0];
    const op = parts[1];
    const val = parts.slice(2).join('.');
    const rowVal = row[col];
    if (op === 'eq') return String(rowVal) === String(val);
    if (op === 'neq') return String(rowVal) !== String(val);
    if (op === 'ilike') return matchPattern(rowVal, val, true);
    if (op === 'like') return matchPattern(rowVal, val, false);
    if (op === 'is') return val === 'null' ? rowVal == null : String(rowVal) === String(val);
    if (op === 'gt') return rowVal != null && rowVal > val;
    if (op === 'gte') return rowVal != null && rowVal >= val;
    if (op === 'lt') return rowVal != null && rowVal < val;
    if (op === 'lte') return rowVal != null && rowVal <= val;
    return true;
  };

  const projectRow = (row, selectCols) => {
    if (!selectCols || selectCols.trim() === '*' || selectCols.includes('(')) return { ...row };
    const cols = selectCols.split(',').map(c => c.trim().split(':')[0].split('!')[0]).filter(Boolean);
    if (cols.length === 0 || cols.includes('*')) return { ...row };
    const out = {};
    for (const c of cols) out[c] = row[c] !== undefined ? row[c] : null;
    return out;
  };

  class QueryBuilder {
    constructor(tableName) {
      this.tableName = tableName;
      this.op = 'select';
      this.selectCols = '*';
      this.selectOpts = {};
      this.payload = null;
      this.upsertOpts = {};
      this.filters = [];
      this.orders = [];
      this.limitCount = null;
      this.rangeBounds = null;
      this.mode = 'many';
    }

    select(cols = '*', opts = {}) {
      if (this.op === 'select') this.selectCols = cols;
      this.selectOpts = opts || {};
      return this;
    }

    insert(rows) {
      this.op = 'insert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }

    update(patch) {
      this.op = 'update';
      this.payload = patch;
      return this;
    }

    upsert(rows, opts = {}) {
      this.op = 'upsert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      this.upsertOpts = opts || {};
      return this;
    }

    delete() {
      this.op = 'delete';
      return this;
    }

    eq(col, val) { this.filters.push(r => r[col] === val); return this; }
    neq(col, val) { this.filters.push(r => r[col] !== val); return this; }
    ilike(col, pat) { this.filters.push(r => matchPattern(r[col], pat, true)); return this; }
    like(col, pat) { this.filters.push(r => matchPattern(r[col], pat, false)); return this; }
    in(col, arr) { this.filters.push(r => Array.isArray(arr) && arr.includes(r[col])); return this; }
    is(col, val) { this.filters.push(r => val === null ? r[col] == null : r[col] === val); return this; }
    not(col, op, val) {
      if (op === 'is' && val === null) this.filters.push(r => r[col] != null);
      else if (op === 'eq') this.filters.push(r => r[col] !== val);
      else if (op === 'in') {
        const list = Array.isArray(val) ? val : String(val).replace(/[()]/g, '').split(',').map(s => s.trim());
        this.filters.push(r => !list.includes(r[col]));
      }
      return this;
    }
    gt(col, val) { this.filters.push(r => r[col] > val); return this; }
    gte(col, val) { this.filters.push(r => r[col] >= val); return this; }
    lt(col, val) { this.filters.push(r => r[col] < val); return this; }
    lte(col, val) { this.filters.push(r => r[col] <= val); return this; }
    match(obj) {
      for (const [k, v] of Object.entries(obj || {})) this.eq(k, v);
      return this;
    }
    or(expr) {
      const clauses = String(expr).split(',').map(s => s.trim()).filter(Boolean);
      this.filters.push(r => clauses.some(c => evalSingleClause(r, c)));
      return this;
    }

    order(col, opts = {}) {
      this.orders.push({ col, ascending: opts.ascending !== false });
      return this;
    }
    limit(n) { this.limitCount = n; return this; }
    range(from, to) { this.rangeBounds = [from, to]; return this; }
    single() { this.mode = 'single'; return this; }
    maybeSingle() { this.mode = 'maybeSingle'; return this; }

    _execute() {
      const rows = getTable(this.tableName);
      const matches = (r) => this.filters.every(fn => fn(r));

      if (this.op === 'insert') {
        const inserted = this.payload.map(item => {
          const row = {
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || new Date().toISOString(),
            ...item,
          };
          rows.push(row);
          return projectRow(row, this.selectCols);
        });
        if (this.tableName === 'student_semester_results' || this.tableName === 'academic_students') {
          recomputeCgpaLeaderboard();
        }
        return this._formatResult(inserted, inserted.length);
      }

      if (this.op === 'upsert') {
        const conflictCols = String(this.upsertOpts.onConflict || 'id')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);

        const out = this.payload.map(item => {
          const hasAllKeys = conflictCols.length > 0 && conflictCols.every(k => item[k] !== undefined);
          const idx = hasAllKeys
            ? rows.findIndex(r => conflictCols.every(k => r[k] === item[k]))
            : -1;
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...item };
            return projectRow(rows[idx], this.selectCols);
          }
          const row = {
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || new Date().toISOString(),
            ...item,
          };
          rows.push(row);
          return projectRow(row, this.selectCols);
        });
        if (this.tableName === 'student_semester_results' || this.tableName === 'academic_students') {
          recomputeCgpaLeaderboard();
        }
        return this._formatResult(out, out.length);
      }

      if (this.op === 'update') {
        const updated = [];
        for (let i = 0; i < rows.length; i++) {
          if (matches(rows[i])) {
            rows[i] = { ...rows[i], ...this.payload };
            updated.push(projectRow(rows[i], this.selectCols));
          }
        }
        if (this.tableName === 'student_semester_results' || this.tableName === 'academic_students') {
          recomputeCgpaLeaderboard();
        }
        return this._formatResult(updated, updated.length);
      }

      if (this.op === 'delete') {
        const deleted = [];
        for (let i = rows.length - 1; i >= 0; i--) {
          if (matches(rows[i])) {
            const removed = rows[i];
            deleted.push(projectRow(removed, this.selectCols));
            rows.splice(i, 1);

            if (this.tableName === 'users' && removed.id) {
              const uid = removed.id;
              tables.students = tables.students.filter(s => s.user_id !== uid);
              tables.faculty = tables.faculty.filter(f => f.user_id !== uid);
              tables.academic_students = tables.academic_students.filter(a => a.user_id !== uid && a.roll_no !== uid);
              tables.student_semester_results = tables.student_semester_results.filter(r => r.roll_no !== uid);
              tables.student_course_results = tables.student_course_results.filter(c => c.roll_no !== uid);
              tables.student_platform_connections = tables.student_platform_connections.filter(p => p.user_id !== uid);
              recomputeCgpaLeaderboard();
            }
          }
        }
        if (this.tableName === 'student_semester_results' || this.tableName === 'academic_students') {
          recomputeCgpaLeaderboard();
        }
        return this._formatResult(deleted, deleted.length);
      }

      // select
      let result = rows.filter(matches);
      const totalCount = result.length;

      if (this.orders.length) {
        result = [...result].sort((a, b) => {
          for (const { col, ascending } of this.orders) {
            if (a[col] === b[col]) continue;
            if (a[col] == null) return 1;
            if (b[col] == null) return -1;
            const cmp = a[col] < b[col] ? -1 : 1;
            return ascending ? cmp : -cmp;
          }
          return 0;
        });
      }

      if (this.rangeBounds) {
        result = result.slice(this.rangeBounds[0], this.rangeBounds[1] + 1);
      } else if (this.limitCount !== null) {
        result = result.slice(0, this.limitCount);
      }

      if (this.selectOpts.head) {
        return { data: null, error: null, count: totalCount };
      }

      const projected = result.map(r => projectRow(r, this.selectCols));
      return this._formatResult(projected, this.selectOpts.count === 'exact' ? totalCount : null);
    }

    _formatResult(list, count) {
      if (this.mode === 'single') {
        if (!list.length) return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
        return { data: list[0], error: null };
      }
      if (this.mode === 'maybeSingle') {
        return { data: list.length ? list[0] : null, error: null };
      }
      return { data: list, error: null, ...(count !== null ? { count } : {}) };
    }

    then(resolve, reject) {
      return Promise.resolve(this._execute()).then(resolve, reject);
    }
  }

  return {
    from: (table) => new QueryBuilder(table),
    rpc: async (fnName, args = {}) => {
      if (fnName === 'delete_faculty_member') {
        const rawTargetId = args.p_target_user_id;
        const facMatch = tables.faculty.find(f => f.id === rawTargetId);
        const targetId = tables.users.some(u => u.id === rawTargetId)
          ? rawTargetId
          : (facMatch?.user_id || rawTargetId);
        const targetUser = tables.users.find(u => u.id === targetId);
        if (!targetUser) {
          return { data: { success: false, code: 'NOT_FOUND', message: 'Target user not found.' }, error: null };
        }
        if (targetUser.role === 'admin') {
          return { data: { success: false, code: 'FORBIDDEN_ADMIN', message: 'Cannot delete an administrator account.' }, error: null };
        }
        if (targetUser.role !== 'faculty') {
          return { data: { success: false, code: 'FORBIDDEN_NON_FACULTY', message: 'Only faculty accounts can be deleted via this endpoint.' }, error: null };
        }
        tables.faculty = tables.faculty.filter(f => f.user_id !== targetId);
        tables.users = tables.users.filter(u => u.id !== targetId);
        return { data: { success: true, message: 'Faculty deleted successfully.' }, error: null };
      }
      return { data: { success: true }, error: null };
    },
    storage: {
      from: () => ({
        upload: async (p) => ({ data: { path: p }, error: null }),
        createSignedUrl: async (p) => ({ data: { signedUrl: `/uploads/${p}` }, error: null }),
        getPublicUrl: (p) => ({ data: { publicUrl: `/uploads/${p}` } }),
        remove: async () => ({ data: [], error: null }),
      }),
    },
  };
}

const supabase = isConfigured
  ? createClient(rawUrl, rawKey)
  : createInMemorySupabase();

// ─── Points calculator ────────────────────────────────────────────────────────
function calcPoints(type, position, duration) {
  switch (type) {
    case 'hackathon':
      if (position === '1st') return 100;
      if (position === '2nd') return 60;
      if (position === '3rd') return 40;
      return 10;
    case 'internship':
      if (duration === 'long') return 70;
      if (duration === 'medium') return 40;
      return 20;
    case 'course': return 15;
    case 'project': return 25;
    case 'certification': return 10;
    default: return 5;
  }
}

// ─── getUserWithScore ─────────────────────────────────────────────────────────
async function getUserWithScore(id) {
  if (id === 'local-portal') {
    return {
      id: 'local-portal',
      role: 'admin',
      is_admin: true,
      is_hod: true,
      name: 'CSE Portal',
      designation: 'HOD',
      department: 'CSE',
      score: 0,
      achievement_count: 0,
    };
  }

  const { data: authUser, error: authErr } = await supabase
    .from('users')
    .select('id, email, role, created_at')
    .eq('id', id)
    .single();

  if (authErr || !authUser) return null;

  let profile = {};
  if (authUser.role === 'student') {
    const { data } = await supabase
      .from('students')
      .select('name, roll_no, reg_no, year, class, class_teacher, batch, date_of_birth, bio, github, linkedin, avatar_url, phone, phone_public, dob_public, instagram, twitter, portfolio')
      .eq('user_id', id)
      .maybeSingle();
    profile = data || {};
  } else {
    const { data } = await supabase
      .from('faculty')
      .select('name, designation, department, avatar_url, advising_class, advising_batch')
      .eq('user_id', id)
      .maybeSingle();
    profile = data || {};
  }

  let score = 0;
  let achievementCount = 0;

  if (authUser.role === 'student') {
    let { data: achs, error: achErr } = await supabase
      .from('achievements')
      .select('points, status, verified, description')
      .eq('user_id', id);

    if (achErr) {
      const fallback = await supabase
        .from('achievements')
        .select('points, verified, description')
        .eq('user_id', id);
      achs = fallback.data || [];
    }

    const approvedAchs = (achs || []).filter(a =>
      (a.status === 'approved' || a.verified === true) &&
      (!a.description || !a.description.trim().toUpperCase().includes('[REJECTED:'))
    );

    score = approvedAchs.reduce((sum, a) => sum + (a.points || 0), 0);
    achievementCount = approvedAchs.length;
  }

  return {
    id: authUser.id,
    email: authUser.email,
    role: authUser.role,
    is_admin: authUser.role !== 'student',
    created_at: authUser.created_at,
    ...profile,
    score,
    achievement_count: achievementCount,
  };
}

// ─── getAdminScope ────────────────────────────────────────────────────────────
async function getAdminScope(userId, role) {
  if (role === 'admin') return { hasFullAccess: true };
  if (role === 'faculty') {
    let { data, error } = await supabase.from('faculty').select('designation, advising_class, advising_batch, is_hod').eq('user_id', userId).maybeSingle();
    if (error && (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('is_hod'))) {
      ({ data, error } = await supabase.from('faculty').select('designation, advising_class, advising_batch').eq('user_id', userId).maybeSingle());
    }
    if (error) throw error;
    if (data?.is_hod || data?.designation?.toUpperCase() === 'HOD') return { hasFullAccess: true };
    return {
      hasFullAccess: false,
      advisingClass: data?.advising_class || null,
      advisingBatch: data?.advising_batch || null
    };
  }
  return { hasFullAccess: false };
}

module.exports = { supabase, calcPoints, getUserWithScore, getAdminScope };
