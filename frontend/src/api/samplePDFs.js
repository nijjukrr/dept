/* global __DEMO_PDFS__ */
// Prepared by Vite. No network request or PDF library is needed on click.
export const samplePDFs = __DEMO_PDFS__;

export function samplePDFFile(kind) {
  const bytes = Uint8Array.from(atob(samplePDFs[kind]), c => c.charCodeAt(0));
  return new File([bytes], 'sample-' + kind + '.pdf', {type: 'application/pdf'});
}
