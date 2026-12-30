import {jsPDF} from 'jspdf';

export function buildSamples() {
  const samples={
    invitation:['Campus innovation day','You are invited to the main auditorium at Demo College.'],
    certificate:['Ari Aster  /  DEMO001','Campus innovation day','Participation certificate'],
    marksheet:['Roll No,Name,Semester,Exam Session,SGPA,CGPA',
      ...['Aster','Brook','Cloud','Dale','Elm'].map((name,i)=>['DEMO00'+(i+1),'Ari '+name,4,'APR 2027',(8+i/10).toFixed(2),(7.9+i/10).toFixed(2)].join(','))],
    schedule:['Classes begin  06-01-2027','CIA I  15-02-2027','CIA II  05-04-2027',
      'Supplementary CIA  15-04-2027','Practical exams  22-04-2027','Theory exams  03-05-2027'],
    circular:['Campus innovation day','All classes are invited to the auditorium.']
  };
  return Object.fromEntries(Object.entries(samples).map(([kind,lines])=>{
    const doc=new jsPDF({putOnlyUsedFonts:true});
    doc.setFontSize(19);
    doc.text('INCEPTRON   /   SAMPLE '+kind.toUpperCase(),18,25);
    doc.setFontSize(11);
    lines.forEach((line,i)=>doc.text(line,18,45+i*10));
    return [kind,Buffer.from(doc.output('arraybuffer')).toString('base64')];
  }));
}
