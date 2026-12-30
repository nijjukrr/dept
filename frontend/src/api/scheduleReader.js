import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import language from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';

GlobalWorkerOptions.workerSrc = pdfWorker;

function dates(text) {
  const result = [];
  for (const [,day,month,year] of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b/g)) {
    const iso = [year,month.padStart(2,'0'),day.padStart(2,'0')].join('-');
    if (Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso)) result.push(iso);
  }
  return result;
}

function label(text) {
  if (/submission|portal entry|curriculum/i.test(text)) return null;
  if (/classes|reopen|opening/i.test(text)) return 'Classes begin';
  if (/supplementary/i.test(text)) return 'Supplementary CIA';
  if (/last working/i.test(text)) return 'Last working day';
  if (/practical.*exam|project exam|semester internal/i.test(text)) return 'Practical and project exams';
  if (/semester theory|theory exam/i.test(text)) return 'Theory exams begin';
  const cia = text.match(/C[I1]A\s*[-–:]?\s*([I1T]{1,3}|[23])/i);
  if (cia) return 'CIA ' + (['2','3'].includes(cia[1]) ? 'I'.repeat(Number(cia[1])) : 'I'.repeat(cia[1].length));
  return null;
}

async function lines(worker, canvas, left, top, width, height) {
  const rectangle = {left: Math.round(left*canvas.width), top: Math.round(top*canvas.height),
    width: Math.floor(width*canvas.width), height: Math.floor(height*canvas.height)};
  const {data} = await worker.recognize(canvas,{rectangle},{blocks:true,text:true});
  return (data.blocks || []).flatMap(block => block.paragraphs.flatMap(p => p.lines.map(line =>
    ({text:line.text.trim(), y:(line.bbox.y0 + line.bbox.y1)/2}))));
}

async function scan(worker,canvas) {
  const header = await lines(worker,canvas,0,0,1,0.27);
  const heading = header.map(l=>l.text).join(' ');
  const events = [];
  if (/attendance.*(?:mark|calculation)|course details/i.test(heading)) return {heading,events};
  // Read the two timetable columns independently to keep dates aligned with wrapped labels.
  const names = await lines(worker,canvas,0.049,0.278,0.433,0.565);
  const column = await lines(worker,canvas,0.487,0.278,0.128,0.565);
  const rows = column.filter(l=>dates(l.text).length);
  if (rows.length >= 4) {
    for (const line of names) {
      const title = label(line.text);
      if (!title) continue;
      const nearest = rows.reduce((a,b)=>Math.abs(a.y-line.y)<Math.abs(b.y-line.y)?a:b);
      if (Math.abs(nearest.y-line.y)>canvas.height*0.024) continue;
      const index = rows.indexOf(nearest);
      const start = dates(nearest.text)[0];
      const range = /to|–/i.test(nearest.text) || (title === 'Practical and project exams' &&
        rows[index+1]?.y - nearest.y < canvas.height*0.03);
      const end = dates(nearest.text)[1] || (range ? dates(rows[index+1]?.text || '')[0] : '');
      if (title === 'Practical and project exams' && events.some(e=>e.title===title)) continue;
      events.push({title,start,end:end || ''});
    }
  }
  if (events.length < 2) {
    const page = await lines(worker,canvas,0,0,1,1);
    for (const line of page) {
      const [start,end] = dates(line.text);
      const title = label(line.text);
      if (start && title && !/attendance|mark|portal|with effect/i.test(line.text)) events.push({title,start,end:end || ''});
    }
  }
  return {heading,events};
}

export async function extractSchedule(file, progress) {
  if (file.size > 15 * 1024 * 1024) throw Error('Choose a PDF under 15 MB.');
  const documentTask = getDocument({data:await file.arrayBuffer(),isEvalSupported:false});
  let worker;
  try {
    const pdf = await documentTask.promise;
    if (pdf.numPages > 10) throw Error('Choose a schedule of up to ten pages.');
    // Read dated text rows directly. Reserve OCR for scans and complex tables.
    if (pdf.numPages===1) {
      const page=await pdf.getPage(1);
      const {items}=await page.getTextContent();
      const rows=items.map(item=>({title:label(item.str),dates:dates(item.str)})).filter(row=>row.title && row.dates.length);
      if (rows.length>=3) return {title:file.name.replace(/\.pdf$/i,''),events:rows.map(row=>({
        title:row.title,start:row.dates[0],end:row.dates[1]||''
      })).sort((a,b)=>a.start.localeCompare(b.start))};
    }
    const langPath = new URL('.', new URL(language,location.href)).href;
    worker = await createWorker('eng',1,{workerPath,corePath,langPath,workerBlobURL:false});
    await worker.setParameters({tessedit_pageseg_mode:'6'});
    const events = [];
    let title = '';
    for (let i=1;i<=pdf.numPages;i++) {
      progress('Reading page ' + i + ' of ' + pdf.numPages);
      const page = await pdf.getPage(i);
      const size = page.getViewport({scale:1});
      const viewport = page.getViewport({scale:Math.min(1785/size.width,2600/size.height)});
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({canvas,viewport}).promise;
      const result = await scan(worker,canvas);
      const semesters = result.heading.match(/semesters?[: ]+([IVX]+)\s*(?:&|and)\s*([IVX]+)/i);
      const year = result.heading.match(/20\d\d\s*[-–]\s*20\d\d/);
      if (semesters) title = 'Semesters ' + semesters[1] + ' & ' + semesters[2] + (year ? ' · '+year[0] : '');
      events.push(...result.events);
      canvas.width = 0;
    }
    const unique = new Map(events.map(event=>[event.title+event.start,event]));
    const sorted = [...unique.values()].sort((a,b)=>a.start.localeCompare(b.start));
    const pair = file.name.match(/semesters?\s+([IVX]+)\s*(?:&|and)\s*(?:semester\s+)?([IVX]+)/i);
    if (!title && pair) title = 'Semesters '+pair[1]+' & '+pair[2];
    if (title && !/20\d\d/.test(title) && sorted.length) {
      const years = [...new Set(sorted.map(e=>e.start.slice(0,4)))];
      title += ' · '+years.join('–');
    }
    return {title:title || file.name.replace(/\.pdf$/i,''), events:sorted};
  } finally {
    await worker?.terminate();
    await documentTask.destroy();
  }
}
