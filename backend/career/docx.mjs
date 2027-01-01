import { Unzip, UnzipInflate } from 'fflate';
import { SaxesParser } from 'saxes';

// Stream just the text parts. Never resolve package references, DTDs or linked objects.
export function docxText(bytes) {
  let total = 0,
    entries = 0;
  const parts = new Map();
  const invalid = () => {
    throw Error('Invalid or oversized Word document');
  };
  const zip = new Unzip((file) => {
    if (++entries > 512 || /vbaProject|word\/embeddings/i.test(file.name)) invalid();
    if (!/^word\/(?:document|header\d+|footer\d+)\.xml$/.test(file.name)) return;
    if (parts.has(file.name) || file.originalSize > 3000000) invalid();
    const xml = new SaxesParser();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let reading = false,
      result = '';
    xml.on('doctype', invalid);
    xml.on('opentag', ({ name }) => {
      if (name === 'w:t') reading = true;
      if (name === 'w:br' || name === 'w:p') result += '\n';
      if (name === 'w:tab') result += ' ';
    });
    xml.on('closetag', ({ name }) => {
      if (name === 'w:t') reading = false;
    });
    xml.on('text', (s) => {
      if (reading) result += s;
    });
    file.ondata = (error, chunk, last) => {
      if (error || (total += chunk.length) > 3000000) invalid();
      xml.write(decoder.decode(chunk, { stream: !last }));
      if (last) {
        xml.close();
        parts.set(file.name, result.trim());
      }
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 2048)
    zip.push(bytes.subarray(i, i + 2048), i + 2048 >= bytes.length);
  if (!parts.has('word/document.xml')) invalid();
  return ['header', 'document', 'footer']
    .flatMap((kind) => [...parts].filter(([name]) => name.startsWith('word/' + kind)).map(([, s]) => s))
    .join('\n');
}
