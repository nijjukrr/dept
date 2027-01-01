const { fork } = require('node:child_process');

if (require.main !== module) {
  module.exports = function parsePdf(bytes) {
    return new Promise((resolve, reject) => {
      // Native PDF dependencies must not share the web server's address space.
      const worker = fork(__filename, [], {
        windowsHide: true,
        execArgv: ['--max-old-space-size=128'],
        env: {},
        serialization: 'advanced',
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      });
      const timer = setTimeout(() => worker.kill(), 12000);
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => {
        clearTimeout(timer);
        reject(new Error('PDF parsing stopped.'));
      });
      worker.send(bytes);
    });
  };
} else {
  const { PDFParse } = require('pdf-parse');
  process.once('message', async (workerData) => {
    const pdf = new PDFParse({ data: workerData, isEvalSupported: false, stopAtErrors: true });
    try {
      const { total } = await pdf.getInfo();
      if (total > 6) throw Error('Page limit');
      const result = await pdf.getText({ pageJoiner: '' });
      process.send(result.text, () => process.disconnect());
    } finally {
      await pdf.destroy();
    }
  });
}
