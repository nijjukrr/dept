export async function readMarks(form) {
  const file=form.get('file');
  if (!file || file.size>4194304) throw Error('Choose a marksheet up to 4 MB.');
  let rows;
  if (/\.xlsx$/i.test(file.name)) {
    const {default:read}=await import('read-excel-file');
    rows=await read(file);
  } else {
    let text;
    if (/\.pdf$/i.test(file.name)) {
      const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');
      GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      const task=getDocument({data:await file.arrayBuffer(),isEvalSupported:false});
      try {
        const pdf=await task.promise;
        if (pdf.numPages>10) throw Error('Use up to 10 pages.');
        const lines=[];
        for(let i=1;i<=pdf.numPages;i++){
          const page=await pdf.getPage(i);
          const {items}=await page.getTextContent();
          lines.push(...items.map(item=>item.str).filter(line=>line.includes(',')));
        }
        text=lines.join('\n');
      } finally { await task.destroy(); }
    } else if (/\.csv$/i.test(file.name)) text=await file.text();
    else throw Error('Choose CSV, XLSX or a text PDF in the sample format.');
    rows=text.trim().split(/\r?\n/).map(line=>line.split(','));
  }
  const headers=(rows.shift()||[]).map(key=>String(key).toLowerCase().replace(/[^a-z]/g,''));
  if (!rows.length) throw Error('No marks found. Use the sample marksheet format.');
  return rows.map((cells,i)=>{
    const get=(...names)=>String(cells[headers.findIndex(h=>names.includes(h))]??'').trim().replace(/^"|"$/g,'');
    const semester=Number(form.get('semester')||get('semester','sem'));
    const exam_session=form.get('exam_session')||get('examsession','session');
    const sgpa=get('sgpa'),cgpa=get('cgpa'),roll=get('rollno','rollnumber','regno','registerno','registernumber').toUpperCase(),name=get('name','studentname');
    if (!roll || !name || !exam_session || !Number.isInteger(semester) || semester<1 || semester>8 ||
      ![sgpa,cgpa].every(v=>v!=='' && Number(v)>=0 && Number(v)<=10))
      throw Error('Invalid marksheet row '+(i+2)+'. Use the sample column names and grades from 0 to 10.');
    return {roll,name,semester,exam_session,sgpa:Number(sgpa),cgpa:Number(cgpa)};
  });
}
