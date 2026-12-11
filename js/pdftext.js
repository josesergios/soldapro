// Extracts the text of a PDF in the browser with pdf.js (Mozilla, Apache-2.0), loaded only when needed.
let lib;

async function load() {
  lib ||= import('../vendor/pdfjs/pdf.min.mjs').then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
    return m;
  });
  return lib;
}

/**
 * Reads every page. `onProgress(done, total)` is called after each one.
 * Returns { text, pages }; `text` is empty for scanned PDFs, which carry images instead of text.
 */
export async function extractText(blob, onProgress = () => {}) {
  const pdfjs = await load();
  const task = pdfjs.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false });
  const pdf = await task.promise;
  try {
    const parts = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      parts.push(content.items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join(''));
      page.cleanup();
      onProgress(n, pdf.numPages);
    }
    const text = parts.join('\n\n');
    return { text: text.replace(/\s/g, '').length < 10 * pdf.numPages ? '' : text, pages: pdf.numPages };
  } finally {
    await task.destroy();
  }
}
