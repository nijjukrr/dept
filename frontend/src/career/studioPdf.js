import { jsPDF } from 'jspdf';

// Read the unscaled layout in document order. Keep text selectable for ATS parsers.
export function renderPdf(node, { width, height, margin, starts }) {
  const doc = new jsPDF({ unit: 'pt', format: [width * 0.75, height * 0.75], compress: true });
  for (let i = 1; i < starts.length; i++) doc.addPage();
  const rect = node.getBoundingClientRect();
  const at = (y) => starts.findLastIndex((t) => t <= y + 0.1);
  const x = (box) => (box.left - rect.left + margin) * 0.75;
  const y = (box, page) => (box.top - rect.top + margin - starts[page]) * 0.75;
  const color = (s) => (s.match(/\d+/g) || ['0', '0', '0']).slice(0, 3).map(Number);
  for (const el of node.querySelectorAll('*')) {
    const box = el.getBoundingClientRect();
    const page = at(box.top - rect.top);
    if (page < 0 || !box.width) continue;
    doc.setPage(page + 1);
    if (el.matches('img[data-resume-photo]') && el.complete)
      doc.addImage(el.src, x(box), y(box, page), box.width * 0.75, box.height * 0.75);
    const style = getComputedStyle(el);
    if (parseFloat(style.borderBottomWidth) > 0 && box.height < 180) {
      doc.setDrawColor(...color(style.borderBottomColor));
      const line = y(box, page) + box.height * 0.75;
      doc.line(x(box), line, x(box) + box.width * 0.75, line);
    }
  }
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const style = getComputedStyle(n.parentElement);
    const size = parseFloat(style.fontSize) * 0.75;
    const family = /mono/i.test(style.fontFamily)
      ? 'courier'
      : /georgia|times|^serif/i.test(style.fontFamily)
        ? 'times'
        : 'helvetica';
    doc.setFont(
      family,
      (parseInt(style.fontWeight) >= 600 ? 'bold' : '') + (style.fontStyle === 'italic' ? 'italic' : '') ||
        'normal',
    );
    doc.setFontSize(size);
    doc.setTextColor(...color(style.color));
    const lines = [];
    for (const m of n.textContent.matchAll(/\S+/gu)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      const boxes = range.getClientRects();
      if (!boxes.length) continue;
      if (boxes.length > 1)
        throw Error('A long word wraps across lines. Use Print / Save PDF for the exact layout.');
      const box = boxes[0];
      const prev = lines.at(-1);
      if (prev && Math.abs(prev.box.top - box.top) < 1) {
        prev.text += ' ' + m[0];
        prev.right = box.right;
      } else lines.push({ box, text: m[0], right: box.right });
    }
    for (const { box, text, right } of lines) {
      const page = at(box.top - rect.top + box.height / 2);
      if (page < 0) continue;
      const value = text
        .replaceAll('ﬁ', 'fi')
        .replaceAll('ﬂ', 'fl')
        .replace(/\u00a0/g, ' ');
      if (/[^\x20-\xff\u2010-\u2027€]/u.test(value))
        throw Error('Use Print / Save PDF to preserve non-Latin characters and symbols.');
      doc.setPage(page + 1);
      doc.text(value, x(box), y(box, page) + size * 0.88, {
        horizontalScale: Math.min(1, ((right - box.left) * 0.75) / Math.max(doc.getTextWidth(value), 1)),
      });
    }
  }
  return doc;
}
export async function inspectPdf(pdf, expected) {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = getDocument({ data: new Uint8Array(pdf.output('arraybuffer')), isEvalSupported: false });
  try {
    const result = await task.promise;
    let text = '';
    for (let i = 1; i <= result.numPages; i++) {
      const page = await result.getPage(i);
      text += (await page.getTextContent()).items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n';
    }
    const compact = (s) => s.toLowerCase().replace(/\s/g, '');
    const parsed = compact(text);
    const words = expected.split(/\s+/).filter((w) => w.length > 2);
    const missing = words.filter((w) => !parsed.includes(compact(w)));
    return { text, missing, coverage: Math.round(100 * (1 - missing.length / Math.max(1, words.length))) };
  } finally {
    await task.destroy();
  }
}
