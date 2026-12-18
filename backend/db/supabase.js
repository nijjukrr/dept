const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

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
  };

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
        return this._formatResult(inserted, inserted.length);
      }

      if (this.op === 'upsert') {
        const conflictKey = this.upsertOpts.onConflict || 'id';
        const out = this.payload.map(item => {
          const idx = item[conflictKey] !== undefined
            ? rows.findIndex(r => r[conflictKey] === item[conflictKey])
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
        return this._formatResult(updated, updated.length);
      }

      if (this.op === 'delete') {
        const deleted = [];
        for (let i = rows.length - 1; i >= 0; i--) {
          if (matches(rows[i])) {
            deleted.push(projectRow(rows[i], this.selectCols));
            rows.splice(i, 1);
          }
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
    rpc: async () => ({ data: { success: true }, error: null }),
    storage: {
      from: () => ({
        upload: async (path) => ({ data: { path }, error: null }),
        createSignedUrl: async (path) => ({ data: { signedUrl: `/uploads/${path}` }, error: null }),
        getPublicUrl: (path) => ({ data: { publicUrl: `/uploads/${path}` } }),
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
      if (duration === 'long')   return 70;
      if (duration === 'medium') return 40;
      return 20;
    case 'course':        return 15;
    case 'project':       return 25;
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
      .select('name, roll_no, reg_no, year, class, batch, date_of_birth, bio, github, linkedin, avatar_url, phone, phone_public, dob_public, instagram, twitter, portfolio')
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
    const { data } = await supabase.from('faculty').select('designation, advising_class, advising_batch').eq('user_id', userId).single();
    if (data?.designation?.toUpperCase() === 'HOD') return { hasFullAccess: true };
    return {
      hasFullAccess: false,
      advisingClass: data?.advising_class || null,
      advisingBatch: data?.advising_batch || null
    };
  }
  return { hasFullAccess: false };
}

module.exports = { supabase, calcPoints, getUserWithScore, getAdminScope };
