const worker = require('./worker');
const types = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  html: 'text/html',
  htm: 'text/html',
};
const magic = {
  'application/pdf': '255044462d',
  'image/png': '89504e470d0a1a0a',
  'image/jpeg': 'ffd8ff',
};
function invalid() {
  throw Object.assign(
    Error(
      'Choose a valid PDF, PNG, JPEG, DOCX, HTML, Markdown or text file up to 8 MB and 60 pages.'
    ),
    { safe: 400 }
  );
}
async function ingest({ content, mime, pages, format }, c) {
  if (
    typeof content !== 'string' ||
    content.length > 11500000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(content)
  )
    invalid();
  const bytes = Buffer.from(content, 'base64');
  if (!bytes.length || bytes.length > 8388608) invalid();
  if (format) {
    if (typeof format !== 'string' || !Object.hasOwn(types, format)) invalid();
    mime = types[format];
    try {
      pages = await worker.run({ op: 'parse', kind: format, content });
    } catch {
      invalid();
    }
  } else if (
    !Object.hasOwn(magic, mime) ||
    !bytes.subarray(0, 8).toString('hex').startsWith(magic[mime]) ||
    (c.ocr === 'off' && mime.startsWith('image/'))
  )
    invalid();
  if (
    !Array.isArray(pages) ||
    !pages.length ||
    pages.length > 60 ||
    pages.some((p) => typeof p !== 'string' || p.includes('\0')) ||
    pages.join('').trim().length <= 10 ||
    pages.join('').length > 300000
  )
    invalid();
  return { bytes, mime, pages };
}
module.exports = { ingest };
