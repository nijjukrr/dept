import {roster} from './demo';

const facultyKey = 'inceptron-fictional-faculty-v1';
const initialFaculty = [{id:'demo-advisor',name:'Demo Advisor',email:'demo-advisor@local',designation:'Class Advisor',department:'CSE',advising_class:'CSE-A',advising_batch:'2025-2029'}];
const gradesKey = 'inceptron-fictional-marks-v1';
const readGrades = () => new Map(JSON.parse(sessionStorage.getItem(gradesKey) || '[]'));
const saveGrades = records => sessionStorage.setItem(gradesKey, JSON.stringify([...records]));
const accessible = student => sessionStorage.getItem('SIET_demo_role')==='hod' ||
  (student.class==='CSE-A' && student.batch==='2025-2029');

function insertStudent(input) {
  const roll = (input.roll_no || input.regno || '').trim().toUpperCase();
  if (!input.name?.trim() || !roll || !accessible(input)) throw Error('Check name, roll number, class and batch.');
  if (roster.some(s=>s.roll_no===roll || (input.email && s.email===input.email))) throw Error('Duplicate student.');
  const id=crypto.randomUUID();
  const student={id,user_id:id,name:input.name.trim(),roll_no:roll,reg_no:input.reg_no||input.regno,
    email:input.email,class:input.class,batch:input.batch,role:'student',score:0,achievement_count:0};
  roster.push(student);
  return student;
}

export async function demoAdmin({url,method,data,params={}}) {
  const role=sessionStorage.getItem('SIET_demo_role');
  if (method==='get' && (url.startsWith('/academics/students/') || url==='/academics/me')) {
    const roll=url==='/academics/me'?'DEMO001':decodeURIComponent(url.split('/').pop());
    if (role==='student' && roll!=='DEMO001') return {};
    return readGrades().get(roll)||{};
  }
  if (method==='get' && url.split('?')[0]==='/academics/leaderboard') {
    const filter = new URLSearchParams(url.split('?')[1]);
    const records = readGrades();
    const semester = Number(filter.get('semester'));
    const rows = roster.flatMap(student => {
      const grade = records.get(student.roll_no)?.semesterSummaries.find(g => !semester || g.semester === semester);
      if (!grade || ['batch','class'].some(k => filter.has(k) && filter.get(k)!==student[k])) return [];
      return [{...student,...grade}];
    }).sort((a,b) => b.cgpa-a.cgpa || b.sgpa-a.sgpa || a.roll_no.localeCompare(b.roll_no));
    const counts = new Map();
    rows.forEach((row,i) => {
      row.batch_rank = i+1;
      row.class_rank = (counts.get(row.class)||0)+1;
      counts.set(row.class,row.class_rank);
    });
    const search = (filter.get('search')||'').toLowerCase();
    const matched = rows.filter(r => (r.name+' '+r.roll_no).toLowerCase().includes(search));
    const start = (Number(filter.get('page')||1)-1)*50;
    return {students:matched.slice(start,start+50),total:matched.length,totalPages:Math.max(1,Math.ceil(matched.length/50))};
  }
  if (!['hod','advisor'].includes(role)) return;
  if (url==='/academics/upload-marksheet' && method==='post') {
    if (role !== 'advisor') throw Error('Only class advisors can upload marksheets.');
    const {readMarks}=await import('./demoMarks');
    const rows=await readMarks(data);
    const records=readGrades();
    const unmatched=[];
    let matchedStudents=0;
    for (const row of rows) {
      const s=roster.find(s=>accessible(s) && [s.roll_no,s.reg_no].includes(row.roll) && s.name.trim().toLowerCase()===row.name.toLowerCase());
      if (!s) {unmatched.push({roll_no:row.roll,name:row.name,reason:'Check roll and name'});continue;}
      const summaries=(records.get(s.roll_no)?.semesterSummaries||[]).filter(item=>item.semester!==row.semester);
      summaries.push(row);
      summaries.sort((a,b)=>b.semester-a.semester);
      records.set(s.roll_no,{student:{...s,current_cgpa:summaries[0].cgpa},semesterSummaries:summaries});
      matchedStudents++;
    }
    if (!matchedStudents) throw Error('No records match. Check both the roll numbers and names in the sample.');
    saveGrades(records);
    return {summary:{matchedStudents,unmatched,unmatchedCount:unmatched.length},message:matchedStudents+' demo records updated'};
  }
  if (!url.startsWith('/admin/')) return;
  const body=typeof data==='string'?JSON.parse(data):data;
  const [,,resource,id,action]=url.split('/');
  const teachers=resource==='faculty';
  if (teachers && role!=='hod') throw Error('Only the HOD can manage teachers.');
  if (!teachers && resource!=='students') return;
  const list = teachers ? (JSON.parse(sessionStorage.getItem(facultyKey)) ?? initialFaculty.map(f => ({...f}))) : roster;
  const saveTeachers = () => sessionStorage.setItem(facultyKey, JSON.stringify(list));
  if (method==='get') return list.filter(s=>teachers || (accessible(s) && (!params.class||s.class===params.class) &&
    (!params.batch||s.batch===params.batch) && (s.name+' '+s.roll_no).toLowerCase().includes((params.search||'').toLowerCase()))).map(s=>({...s}));
  if (id==='import' && !teachers && method==='post') {
    const errors=[];
    for (const row of body.students) {
      try {insertStudent(row);} catch (e) {errors.push({name:row.name||'Row '+row._row,reason:e.message});}
    }
    return {success:body.students.length-errors.length,skipped:errors.length,errors};
  }
  if (!id && method==='post') {
    if (!teachers) return insertStudent(body);
    if (!body.name || !body.email || list.some(f=>f.email===body.email)) throw Error('Check teacher name and email.');
    const teacher={...body,id:crypto.randomUUID()};
    delete teacher.password;
    list.push(teacher);
    saveTeachers();
    return teacher;
  }
  const index=list.findIndex(s=>s.id===id);
  if (index<0 || (!teachers && !accessible(list[index]))) throw Error('Record unavailable.');
  if (action==='reset-password') return {temporary_password:'Demo sign-in stays password-free'};
  if (method==='delete') {
    if (!teachers) {
      const records=readGrades();
      records.delete(list[index].roll_no);
      saveGrades(records);
    }
    list.splice(index,1);
    if (teachers) saveTeachers();
    return {success:true};
  }
  if (method==='patch') {
    const changes={...body};
    delete changes.password;
    if (!teachers && !accessible({...list[index],...changes})) throw Error('Choose your assigned class.');
    Object.assign(list[index],changes);
    if (teachers) saveTeachers();
    return {...list[index]};
  }
}
