import { labels } from './engine.mjs';
const institution = 'Sri Shakthi Institute of Engineering and Technology';
const department = 'Computer Science and Engineering';
const columns = [
  'Student',
  'Roll',
  'Register',
  'Section',
  'Days',
  'Present',
  'OD',
  'Absent',
  'Counted',
  'Attendance %',
  'Left',
  'Semester risk',
  'Day status',
  'Advisor',
  'Updated',
];
const safe = (v) => (typeof v === 'string' && /^[\s]*[=+@-]/.test(v) ? "'" + v : v);
export async function render(data, b) {
  const { term: t, rows, totals } = data;
  const title = b.report + ' attendance report';
  const filters = Object.entries(b)
    .filter(([k, v]) => !['term', 'page', 'format', 'report', 'action'].includes(k) && v !== '' && v != null)
    .map(([k, v]) => k + '=' + v)
    .join(', ');
  const details = [
    institution,
    department + ' | ' + t.year + ' | Semester ' + t.semester + ' | Batch ' + t.batch,
    data.from + ' to ' + data.to + ' | Generated ' + new Date().toISOString(),
    rows.length +
      ' students | ' +
      totals.completed +
      ' eligible student-days | ' +
      (totals.percent == null ? 'No submissions' : totals.percent + '% credited'),
    'Filters: ' + (filters || 'All'),
  ];
  const records = rows.map((r) => [
    r.name,
    r.roll_no,
    r.reg_no || '',
    r.section,
    r.completed,
    r.present,
    r.od,
    r.missed,
    r.absent,
    r.percent,
    r.left,
    r.risk,
    labels[r.status] || '',
    r.advisor || '',
    r.updated?.slice(0, 10) || '',
  ]);
  if (b.format === 'csv') {
    const lines = [[title], ...details.map((s) => [s]), columns, ...records];
    const csv = lines
      .map((line) => line.map((v) => '"' + String(safe(v) ?? '').replaceAll('"', '""') + '"').join(','))
      .join('\r\n');
    return { mime: 'text/csv;charset=utf-8', bytes: new TextEncoder().encode('\ufeff' + csv) };
  }
  if (b.format === 'xlsx') {
    const { default: Excel } = await import('exceljs');
    const book = new Excel.Workbook();
    const sheet = book.addWorksheet('Attendance', { views: [{ state: 'frozen', ySplit: 7 }] });
    sheet.columns = columns.map((header, i) => ({
      width: [30, 17, 20, 14, 10, 12, 9, 12, 12, 18, 10, 26, 19, 28, 16][i],
    }));
    for (const line of [title, ...details]) {
      const r = sheet.addRow([line]);
      sheet.mergeCells(r.number, 1, r.number, columns.length);
      r.height = r.number === 6 ? 40 : 19;
      r.getCell(1).alignment = { wrapText: true };
    }
    sheet.addRow(columns);
    sheet.addRows(records);
    sheet.autoFilter = 'A7:O7';
    for (const i of [1, 7]) {
      const row = sheet.getRow(i);
      row.height = 25;
      row.eachCell((c) => {
        c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF125344' } };
      });
    }
    return {
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes: await book.xlsx.writeBuffer(),
    };
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
  const widths = [184, 93, 43, 45, 35, 47, 51, 60, 35, 115, 70];
  const headings = [
    'Student / register / roll',
    'Section',
    'Days',
    'Here',
    'OD',
    'Away',
    'Counted',
    'Rate',
    'Left',
    'Semester risk',
    'Day',
  ];
  const lines = pdf.setFontSize(9).splitTextToSize(details[4], 776);
  const top = 128 + lines.length * 11;
  const pages = [[]];
  let y = top;
  records.forEach((r) => {
    const cells = [
      [r[0], r[2], r[1]].filter(Boolean).join(' / '),
      r[3],
      ...r.slice(4, 9),
      r[9] == null ? '-' : r[9] + '%',
      ...r.slice(10, 13),
    ];
    const wrapped = cells.map((v, i) => pdf.splitTextToSize(String(v), widths[i] - 9));
    const height = 12 + 11 * Math.max(...wrapped.map((x) => x.length));
    if (y + height > 550) {
      pages.push([]);
      y = top;
    }
    pages.at(-1).push({ wrapped, height, y });
    y += height;
  });
  pages.forEach((page, index) => {
    if (index) pdf.addPage();
    pdf.setFillColor('#103f37').rect(0, 0, 842, 61, 'F');
    pdf.setTextColor('#ffffff').setFontSize(10).text(institution, 28, 21).setFontSize(19).text(title, 28, 46);
    pdf
      .setTextColor('#163e39')
      .setFontSize(10)
      .text(details[1], 28, 78)
      .text(details[3], 810, 78, { align: 'right' });
    pdf.setFontSize(9).text(details[2], 28, 93).text(lines, 28, 106);
    pdf.setFillColor('#d9f3ea').rect(28, top - 20, 778, 20, 'F');
    let x = 28;
    headings.forEach((v, i) => {
      pdf.text(v, x + 4, top - 7);
      x += widths[i];
    });
    page.forEach(({ wrapped, height, y }, j) => {
      if (j % 2) pdf.setFillColor('#f2f7f6').rect(28, y, 778, height, 'F');
      x = 28;
      wrapped.forEach((v, i) => {
        if (v.length) pdf.text(v, x + 4, y + 14);
        x += widths[i];
      });
    });
    if (!page.length) pdf.text('No matching students', 32, top + 24);
    pdf.text(
      'Confidential  |  Here = present, Away = absent. Counted includes policy-defined leave. Remaining allowance is semester-wide.',
      28,
      575,
    );
    pdf.text('Page ' + (index + 1) + ' / ' + pages.length, 810, 575, { align: 'right' });
  });
  return { mime: 'application/pdf', bytes: new Uint8Array(pdf.output('arraybuffer')) };
}
