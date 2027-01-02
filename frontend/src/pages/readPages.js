import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import language from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';

GlobalWorkerOptions.workerSrc = pdfWorker;

export async function readPages(file, progress, signal, ocr) {
  let worker, task;
  async function recognize(canvas) {
    if (ocr === 'off')
      throw Error('Scan recognition is off. Use a searchable PDF or a text document.');
    signal.throwIfAborted();
    progress('Reading text with English OCR…');
    const langPath = new URL('.', new URL(language, location.href)).href;
    worker ??= await createWorker('eng', 1, {
      workerPath,
      corePath,
      langPath,
      workerBlobURL: false,
    });
    signal.throwIfAborted();
    await worker.setParameters({ tessedit_pageseg_mode: '6' });
    return (await worker.recognize(canvas)).data.text;
  }
  try {
    if (file.type !== 'application/pdf') {
      const bitmap = await createImageBitmap(file);
      try {
        if (bitmap.width * bitmap.height > 24000000)
          throw new Error('Crop the image to the relevant area first.');
        const canvas = document.createElement('canvas');
        const scale = Math.min(2, 2000 / bitmap.width, 3200 / bitmap.height);
        canvas.width = bitmap.width * scale;
        canvas.height = bitmap.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return [await recognize(canvas)];
      } finally {
        bitmap.close();
      }
    }
    task = getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      maxImageSize: 24000000,
    });
    const pdf = await task.promise;
    if (pdf.numPages > 60) throw new Error('Choose a PDF with up to 60 pages.');
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      signal.throwIfAborted();
      progress('Reading page ' + i + ' of ' + pdf.numPages + '…');
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      let text = '',
        y;
      for (const item of items) {
        if (!item.str) continue;
        const next = item.transform[5];
        text += (y !== undefined && Math.abs(y - next) > 3 ? '\n' : ' ') + item.str;
        y = next;
      }
      if (text.trim().length < 20) {
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(1800 / size.width, 2600 / size.height),
        });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        text = await recognize(canvas);
        canvas.width = 0;
      }
      pages.push(text);
      page.cleanup();
    }
    return pages;
  } finally {
    await worker?.terminate();
    await task?.destroy();
  }
}
