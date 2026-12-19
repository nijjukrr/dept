const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const xlsx = require('xlsx');
const { supabase } = require('../db/supabase');
const cache = require('./cache');

function invalidMarksheet(message) {
  const error = new Error(message);
  error.code = 'INVALID_MARKSHEET';
  return error;
}

/**
 * Normalizes student name for fuzzy matching (removes dots, titles, extra spaces)
 */
function cleanName(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .replace(/[.\-_,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pre-fetches all academic students to allow fast, resilient matching by roll_no, institution_roll_no, or name.
 */
async function loadStudentLookupMap() {
  const { data, error } = await supabase
    .from('academic_students')
    .select('roll_no, reg_no, name, umis_no, institution_roll_no, class, batch');

  if (error || !data) {
    throw new Error('Failed to load academic students for matching: ' + (error?.message || 'unknown error'));
  }

  const byRoll = new Map();
  const byCleanName = new Map();

  for (const s of data) {
    if (s.roll_no) byRoll.set(s.roll_no.trim().toUpperCase(), s);
    if (s.reg_no) byRoll.set(s.reg_no.trim().toUpperCase(), s);
    if (s.institution_roll_no) byRoll.set(s.institution_roll_no.trim().toUpperCase(), s);
    if (s.umis_no) byRoll.set(s.umis_no.trim().toUpperCase(), s);

    const cName = cleanName(s.name);
    if (cName) {
      if (!byCleanName.has(cName)) byCleanName.set(cName, []);
      byCleanName.get(cName).push(s);
    }
  }

  return { byRoll, byCleanName, allStudents: data };
}

/**
 * Matches a student record from roll number or name
 */
function matchStudent(lookup, { rollNo, name }) {
  const { byRoll, byCleanName } = lookup;

  if (rollNo) {
    const cleanRoll = rollNo.toString().trim().toUpperCase();
    if (byRoll.has(cleanRoll)) return byRoll.get(cleanRoll);
  }

  if (name) {
    const cName = cleanName(name);
    const matches = byCleanName.get(cName);
    if (matches && matches.length === 1) return matches[0];

    // Substring or token match if exact clean name didn't resolve uniquely
    for (const [key, candidates] of byCleanName.entries()) {
      if (key === cName || key.startsWith(cName) || cName.startsWith(key)) {
        if (candidates.length === 1) return candidates[0];
      }
    }
  }

  return null;
}

/**
 * Parses a PDF marksheet using python script helper
 */
async function parsePdfMarksheet(filePath) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, '../scripts/parseMarksheetPdf.py');
    const py = spawn('python', [scriptPath, filePath]);
    let settled = false;
    const fail = (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    };
    const timer = setTimeout(() => {
      py.kill();
      fail(new Error('PDF processing exceeded the server time limit. Upload a smaller marksheet batch.'));
    }, process.env.VERCEL ? 90_000 : 180_000);

    let stdout = '';
    let stderr = '';

    py.stdout.on('data', (d) => { stdout += d.toString(); });
    py.stderr.on('data', (d) => { stderr += d.toString(); });

    py.on('error', (error) => {
      clearTimeout(timer);
      fail(new Error(`PDF processing is unavailable on this server: ${error.message}`));
    });
    py.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      if (code !== 0) {
        return fail(new Error(`PDF parser exited with code ${code}: ${stderr}`));
      }
      try {
        const parsed = JSON.parse(stdout);
        settled = true;
        resolve(parsed);
      } catch (err) {
        fail(new Error(`Failed to parse PDF parser output: ${err.message}`));
      }
    });
  });
}

/**
 * Parses an Excel (.xlsx / .xls) or CSV buffer into structured rows
 */
function parseSpreadsheet(buffer, filename = 'sheet.xlsx') {
  const workbook = xlsx.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const rawRows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
  return rawRows;
}

/**
 * Processes marksheet spreadsheet rows, matches students, extracts results, and updates DB.
 */
async function processSpreadsheetMarksheet(buffer, filename, defaultOptions = {}) {
  const rawRows = parseSpreadsheet(buffer, filename);
  if (!rawRows || rawRows.length === 0) {
    throw invalidMarksheet('The spreadsheet has no readable marksheet rows.');
  }

  const matchedSemesters = [];
  const unmatchedRows = [];

  // Identify column headers
  const sample = rawRows[0] || {};
  const headers = Object.keys(sample);

  const rollCol = headers.find(h => /reg(ister)?(_|\s)?(no|number)?|roll(_|\s)?(no|number)?/i.test(h));
  const nameCol = headers.find(h => /name|student(_|\s)?name|candidate(_|\s)?name/i.test(h));
  const sgpaCol = headers.find(h => /sgpa|sem(ester)?(_|\s)?gpa/i.test(h) && !/cgpa|cumulative/i.test(h));
  const cgpaCol = headers.find(h => /cgpa|cumulative(_|\s)?gpa/i.test(h));
  const credCol = headers.find(h => /credits?(_|\s)?earned|earned(_|\s)?credits?|total(_|\s)?credits?/i.test(h));
  const semesterCol = headers.find(h => /^sem(ester)?(\s|_)*(no|number)?$/i.test(h.trim()));
  const sessionCol = headers.find(h => /^exam(\s|_)*session$/i.test(h.trim()));

  if (!rollCol || !sgpaCol || !cgpaCol) {
    throw invalidMarksheet('This spreadsheet does not contain student identity and grade columns. Upload a department marksheet.');
  }
  const lookup = await loadStudentLookupMap();

  for (let idx = 0; idx < rawRows.length; idx++) {
    const row = rawRows[idx];
    const semesterNumber = Number(defaultOptions.semester || (semesterCol && row[semesterCol]));
    const examSession = String(defaultOptions.exam_session || (sessionCol && row[sessionCol]) || '').trim().toUpperCase();
    if (!Number.isInteger(semesterNumber) || semesterNumber < 1 || semesterNumber > 8 || !/^(NOV|APR|MAY|DEC)\s+20\d{2}$/.test(examSession)) {
      unmatchedRows.push({ row: idx + 2, reason: 'Semester and exam session are required; select them or include them as columns.' });
      continue;
    }
    const rowRoll = rollCol ? String(row[rollCol]).trim() : '';
    const rowName = nameCol ? String(row[nameCol]).trim() : '';

    if (!rowRoll && !rowName) continue;

    const matched = rowRoll ? lookup.byRoll.get(rowRoll.toUpperCase()) : null;
    if (!matched || (rowName && cleanName(matched.name) !== cleanName(rowName))) {
      unmatchedRows.push({
        row: idx + 2,
        rollNo: rowRoll || 'N/A',
        name: rowName || 'N/A',
        reason: 'Roll/register number or student name does not match the department roster'
      });
      continue;
    }

    const studentRoll = matched.roll_no;

    // A spreadsheet must provide the actual GPA values. Course credits and
    // cumulative grades cannot be inferred safely from arbitrary columns.
    const parsedSgpa = sgpaCol && row[sgpaCol] !== '' ? Number(row[sgpaCol]) : null;
    const parsedCgpa = cgpaCol && row[cgpaCol] !== '' ? Number(row[cgpaCol]) : null;
    const earnedCredits = credCol && row[credCol] !== '' ? Number(row[credCol]) : null;

    if (!Number.isFinite(parsedSgpa) || parsedSgpa < 0 || parsedSgpa > 10 ||
        !Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
      unmatchedRows.push({ row: idx + 2, rollNo: rowRoll, name: rowName, reason: 'Missing or invalid SGPA/CGPA; no marks were saved.' });
      continue;
    }

    matchedSemesters.push({
      roll_no: studentRoll,
      reg_no: matched.reg_no || matched.institution_roll_no || null,
      semester: semesterNumber,
      exam_session: examSession,
      sgpa: parsedSgpa,
      cgpa: parsedCgpa,
      semester_credits: null,
      earned_credits: Number.isInteger(earnedCredits) && earnedCredits >= 0 ? earnedCredits : null,
      cumulative_credits: null,
      source: filename,
      source_rank: idx + 1
    });

  }

  // Upsert to Supabase
  if (!matchedSemesters.length) throw invalidMarksheet('No valid student marksheet records were found. Check the student IDs, semester, session, and grades.');
  if (matchedSemesters.length > 0) {
    const semDeduped = [...new Map(matchedSemesters.map(s => [`${s.roll_no}|${s.semester}|${s.exam_session}`, s])).values()];
    const { error: semErr } = await supabase
      .from('student_semester_results')
      .upsert(semDeduped, { onConflict: 'roll_no,semester,exam_session' });
    if (semErr) throw new Error('Failed to update semester results: ' + semErr.message);
  }

  // Clear cache
  await cache.delPrefix('academics:');

  return {
    totalRows: rawRows.length,
    matchedStudents: matchedSemesters.length,
    coursesUpdated: 0,
    semestersUpdated: matchedSemesters.length,
    unmatchedCount: unmatchedRows.length,
    unmatched: unmatchedRows.slice(0, 20)
  };
}

/**
 * Processes a PDF marksheet file buffer, extracts results, matches students, and updates DB.
 */
async function processPdfMarksheet(filePath, originalFilename = 'marksheet.pdf', defaultOptions = {}) {
  const parsed = await parsePdfMarksheet(filePath);
  if (!parsed.success) {
    throw invalidMarksheet(parsed.error || 'This PDF is not a recognizable marksheet.');
  }

  const lookup = await loadStudentLookupMap();

  const semestersToUpsert = [];
  const coursesToUpsert = [];
  const unmatchedPages = (parsed.unmatched_pages || []).map(page => ({ page, reason: 'Page is not a recognizable marksheet.' }));
  const acceptedSourceRolls = new Set();

  for (const s of (parsed.semesters || [])) {
    const matched = s.roll_no ? lookup.byRoll.get(String(s.roll_no).toUpperCase()) : null;
    if (matched && (!s.name || cleanName(matched.name) === cleanName(s.name))) {
      acceptedSourceRolls.add(String(s.roll_no).toUpperCase());
      semestersToUpsert.push({
        roll_no: matched.roll_no,
        reg_no: matched.reg_no || matched.institution_roll_no || null,
        semester: defaultOptions.semester ? parseInt(defaultOptions.semester, 10) : s.semester,
        exam_session: defaultOptions.exam_session || s.exam_session,
        sgpa: s.sgpa,
        cgpa: s.cgpa,
        semester_credits: s.semester_credits,
        earned_credits: s.earned_credits,
        cumulative_credits: s.cumulative_credits,
        source: originalFilename,
        source_rank: s.source_rank
      });
    } else {
      unmatchedPages.push({ rollNo: s.roll_no, name: s.name, page: s.source_rank, reason: 'Student identity does not match the department roster.' });
    }
  }

  for (const c of (parsed.courses || [])) {
    if (!acceptedSourceRolls.has(String(c.roll_no || '').toUpperCase())) continue;
    const matched = matchStudent(lookup, { rollNo: c.roll_no });
    if (matched) {
      coursesToUpsert.push({
        roll_no: matched.roll_no,
        reg_no: matched.reg_no || matched.institution_roll_no || null,
        course_semester: defaultOptions.semester ? parseInt(defaultOptions.semester, 10) : c.course_semester,
        exam_session: defaultOptions.exam_session || c.exam_session,
        course_code: c.course_code,
        course_name: c.course_name,
        credits: c.credits,
        grade: c.grade,
        grade_points: c.grade_points,
        result: c.result,
        pdf_page: c.pdf_page
      });
    }
  }

  // Batch upsert to database
  const uniqueSemesters = [...new Map(semestersToUpsert.map(s => [`${s.roll_no}|${s.semester}|${s.exam_session}`, s])).values()];
  const uniqueCourses = [...new Map(coursesToUpsert.map(c => [`${c.roll_no}|${c.course_code}|${c.exam_session}`, c])).values()];
  if (!uniqueSemesters.length) throw invalidMarksheet('No valid student marksheet records matched the department roster. Nothing was saved.');

  if (uniqueSemesters.length > 0) {
    const BATCH = 100;
    for (let i = 0; i < uniqueSemesters.length; i += BATCH) {
      const batch = uniqueSemesters.slice(i, i + BATCH);
      const { error } = await supabase
        .from('student_semester_results')
        .upsert(batch, { onConflict: 'roll_no,semester,exam_session' });
      if (error) throw new Error('Failed to upsert semester results: ' + error.message);
    }
  }

  if (uniqueCourses.length > 0) {
    const BATCH = 200;
    for (let i = 0; i < uniqueCourses.length; i += BATCH) {
      const batch = uniqueCourses.slice(i, i + BATCH);
      const { error } = await supabase
        .from('student_course_results')
        .upsert(batch, { onConflict: 'roll_no,course_code,exam_session' });
      if (error) throw new Error('Failed to upsert course results: ' + error.message);
    }
  }

  // Invalidate academics cache
  await cache.delPrefix('academics:');

  return {
    totalRecords: parsed.semesters?.length || 0,
    matchedStudents: uniqueSemesters.length,
    coursesUpdated: uniqueCourses.length,
    semestersUpdated: uniqueSemesters.length,
    unmatchedCount: unmatchedPages.length,
    unmatched: unmatchedPages.slice(0, 20)
  };
}

module.exports = {
  loadStudentLookupMap,
  matchStudent,
  parseSpreadsheet,
  processSpreadsheetMarksheet,
  processPdfMarksheet
};
