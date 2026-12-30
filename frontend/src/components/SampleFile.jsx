import {useState} from 'react';
import {roster} from '../api/demo';

export default function SampleFile({kind,target}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if (!sessionStorage.getItem('SIET_demo_role')) return null;
  async function attach(event) {
    const input=document.querySelector(target);
    setBusy(true);
    setError('');
    try {
      let file;
      if (kind==='roster') {
        file=new File(['name,regno,email,class,batch,dateOfBirth,password\nSam Example,DEMO026,sam@example.invalid,CSE-A,2025-2029,2007-01-01,sample-only'], 'sample-roster.csv',{type:'text/csv'});
      } else {
        const {jsPDF}=await import('jspdf');
        const doc=new jsPDF();
        doc.setFontSize(19);
        doc.text('INCEPTRON   /   SAMPLE '+kind.toUpperCase(),18,25);
        doc.setFontSize(11);
        let lines=['Ari Aster  /  DEMO001','Campus innovation day','Participation certificate'];
        if (kind==='marksheet') lines=['Roll No,Name,Semester,Exam Session,SGPA,CGPA',
          ...roster.slice(0,5).map((s,i)=>[s.roll_no,s.name,4,'APR 2027',(8+i/10).toFixed(2),(7.9+i/10).toFixed(2)].join(','))];
        if (kind==='schedule') lines=['Classes begin  06-01-2027','CIA I  15-02-2027','CIA II  05-04-2027',
          'Supplementary CIA  15-04-2027','Practical exams  22-04-2027','Theory exams  03-05-2027'];
        if (kind==='circular') lines=['Campus innovation day','All classes are invited to the auditorium.'];
        lines.forEach((line,i)=>doc.text(line,18,45+i*10));
        file=new File([doc.output('arraybuffer')],'sample-'+kind+'.pdf',{type:'application/pdf'});
      }
      const transfer=new DataTransfer();
      transfer.items.add(file);
      input.files=transfer.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    } catch {setError('Could not attach sample. Try again.');}
    finally {setBusy(false);}
  }
  return <div className="sample-file">
    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={attach}>Use sample {kind}</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}
