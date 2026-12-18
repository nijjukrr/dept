require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in backend/.env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function deterministicUuid(seedStr) {
  const hex = crypto.createHash('md5').update(String(seedStr)).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function toClassRollNo(regNo) {
  const str = String(regNo || '').trim().toUpperCase();
  const fullMatch = str.match(/7140(\d{2})104(\d{3})$/);
  if (fullMatch) return `${fullMatch[1]}CSE${fullMatch[2]}`;
  const tailMatch = str.match(/(\d{3})$/);
  if (tailMatch) return `25CSE${tailMatch[1]}`;
  return str;
}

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

async function upsertInBatches(table, rows, onConflict, batchSize = 250) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) {
      throw new Error(`Upsert failed on ${table} (batch ${i}): ${error.message}`);
    }
  }
}

async function main() {
  console.log('Seeding Supabase:', SUPABASE_URL);

  const adminHash = bcrypt.hashSync('admin123', 8);
  const advisorHash = bcrypt.hashSync('advisor123', 8);
  const studentHash = bcrypt.hashSync('student123', 8);

  const adminId = deterministicUuid('siet-cse:admin-hod');
  const advisors = [
    { key: 'advisor-a', email: 'advisor-a@cse.portal', name: 'ADVISOR CSE-A', cls: 'CSE-A' },
    { key: 'advisor-b', email: 'advisor-b@cse.portal', name: 'ADVISOR CSE-B', cls: 'CSE-B' },
    { key: 'advisor-c', email: 'advisor-c@cse.portal', name: 'ADVISOR CSE-C', cls: 'CSE-C' },
    { key: 'advisor-d', email: 'advisor-d@cse.portal', name: 'ADVISOR CSE-D', cls: 'CSE-D' },
    { key: 'advisor-e', email: 'advisor-e@cse.portal', name: 'ADVISOR CSE-E', cls: 'CSE-E' },
  ];

  const userRows = [
    {
      id: adminId,
      email: 'admin@cse.portal',
      password_hash: adminHash,
      role: 'admin',
      is_hod: true,
      must_change_password: false,
    },
    ...advisors.map((a) => ({
      id: deterministicUuid(`siet-cse:${a.key}`),
      email: a.email,
      password_hash: advisorHash,
      role: 'faculty',
      is_hod: false,
      must_change_password: false,
    })),
  ];

  const facultyRows = [
    {
      user_id: adminId,
      name: 'HOD / MASTER ADMIN',
      designation: 'HOD',
      department: 'CSE',
      advising_class: null,
      advising_batch: null,
      is_hod: true,
    },
    ...advisors.map((a) => ({
      user_id: deterministicUuid(`siet-cse:${a.key}`),
      name: a.name,
      designation: 'Class Advisor',
      department: 'CSE',
      advising_class: a.cls,
      advising_batch: '2025-2029',
      is_hod: false,
    })),
  ];

  const marksSeedPath = path.join(__dirname, 'marks_seed.json');
  const seed = JSON.parse(fs.readFileSync(marksSeedPath, 'utf-8'));

  const seenStudents = new Map();
  const semesterRowsMap = new Map();

  for (const sem of seed.semesters || []) {
    if (!sem.roll_no) continue;
    const regNo = String(sem.roll_no).trim().toUpperCase();
    const classRollNo = toClassRollNo(regNo);
    if (!seenStudents.has(regNo)) {
      seenStudents.set(regNo, {
        user_id: deterministicUuid(`siet-cse:student:${regNo}`),
        reg_no: regNo,
        roll_no: classRollNo,
        name: String(sem.name || regNo).trim(),
        batch: '2025-2029',
        pdf_page: sem.source_rank || 1,
      });
    }
    const semKey = `${classRollNo}|${sem.semester}|${sem.exam_session}`;
    semesterRowsMap.set(semKey, {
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
  const studentRows = [];
  const academicRows = [];

  sortedStudents.forEach((stu, idx) => {
    const section = getClassBySortedIndex(idx);
    const classTeacher = CLASS_TEACHER_MAP[section] || '';

    userRows.push({
      id: stu.user_id,
      email: `${stu.roll_no.toLowerCase()}@cse.portal`,
      password_hash: studentHash,
      role: 'student',
      is_hod: false,
      must_change_password: false,
    });

    studentRows.push({
      user_id: stu.user_id,
      name: stu.name,
      roll_no: stu.roll_no,
      reg_no: stu.reg_no,
      year: 1,
      class: section,
      class_teacher: classTeacher,
      batch: stu.batch,
    });

    academicRows.push({
      roll_no: stu.roll_no,
      reg_no: stu.reg_no,
      user_id: stu.user_id,
      umis_no: stu.reg_no,
      name: stu.name,
      email: `${stu.roll_no.toLowerCase()}@cse.portal`,
      class: section,
      class_teacher: classTeacher,
      batch: stu.batch,
      institution_roll_no: stu.reg_no,
      photo_path: '',
      pdf_page: stu.pdf_page,
      identity_status: 'exact_name_match',
    });
  });

  const courseRowsMap = new Map();
  for (const c of seed.courses || []) {
    if (!c.roll_no) continue;
    const regNo = String(c.roll_no).trim().toUpperCase();
    const classRollNo = toClassRollNo(regNo);
    const key = `${classRollNo}|${c.course_semester}|${c.exam_session}|${c.course_code}`;
    courseRowsMap.set(key, {
      roll_no: classRollNo,
      reg_no: regNo,
      course_semester: c.course_semester,
      exam_session: c.exam_session,
      course_code: c.course_code,
      course_name: c.course_name,
      credits: c.credits ?? 0,
      grade: c.grade,
      grade_points: c.grade_points ?? 0,
      result: c.result,
      pdf_page: c.pdf_page || 1,
    });
  }

  console.log(`Upserting ${userRows.length} users...`);
  await upsertInBatches('users', userRows, 'email');

  console.log(`Upserting ${facultyRows.length} faculty...`);
  await upsertInBatches('faculty', facultyRows, 'user_id');

  console.log(`Upserting ${studentRows.length} students...`);
  await upsertInBatches('students', studentRows, 'user_id');

  console.log(`Upserting ${academicRows.length} academic_students...`);
  await upsertInBatches('academic_students', academicRows, 'roll_no');

  const semesterRows = [...semesterRowsMap.values()];
  console.log(`Upserting ${semesterRows.length} student_semester_results...`);
  await upsertInBatches('student_semester_results', semesterRows, 'roll_no,semester,exam_session');

  const courseRows = [...courseRowsMap.values()];
  console.log(`Upserting ${courseRows.length} student_course_results...`);
  await upsertInBatches('student_course_results', courseRows, 'roll_no,course_semester,exam_session,course_code');

  console.log('Done seeding Supabase cleanly!');
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
