const path = require('path');

function validateMarksheetFile(file) {
  if (!file?.buffer?.length) return 'Select a non-empty marksheet file.';
  const ext = path.extname(file.originalname || '').toLowerCase();
  const buffer = file.buffer;
  if (ext === '.pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-' ? null : 'The file is not a valid PDF.';
  if (ext === '.xlsx') return buffer.subarray(0, 2).toString('ascii') === 'PK' ? null : 'The file is not a valid Excel workbook.';
  if (ext === '.xls') return buffer.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1' ? null : 'The file is not a valid legacy Excel workbook.';
  if (ext === '.csv') {
    const sample = buffer.subarray(0, Math.min(buffer.length, 4096)).toString('utf8');
    return !sample.includes('\0') && sample.includes(',') ? null : 'The file is not a readable CSV marksheet.';
  }
  return 'Upload a marksheet as PDF, Excel, or CSV.';
}

module.exports = { validateMarksheetFile };
