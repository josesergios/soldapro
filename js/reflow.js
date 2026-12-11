// Turns `pdftotext -layout` output into readable blocks for the phone. Pure module.
const NOISE = [
  /^Este texto não substitui o publicado no DOU/i,
  /^NASA-STD-5006A/,
  /^APPROVED FOR PUBLIC RELEASE/i,
  /^\d+ of \d+$/,
  /^\d{1,3}$/,
];
// Lines that always begin a new paragraph: numbered items, lettered lists, roman lists, bullets.
const STARTS = /^(\d+(\.\d+)+\.?\s|\d+\.\s|[a-z]\)\s|[IVX]+\s[-–]\s|[•\-–]\s|\[[A-Z]+ \d+\])/;
const HEADING = /^(ANEXO\s+(N\.?[º°o]\s*)?\d+(-[A-Z])?$|(\d{1,2}\.\d{1,2}|\d\.)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][^.;:]{2,80}$|APPENDIX [A-Z])/;

/** Returns [{ type: 'h' | 'p' | 'table', text }]. */
export function reflow(raw) {
  const blocks = [];
  let open = null;
  const close = () => {
    if (open) blocks.push(open);
    open = null;
  };
  for (const source of String(raw).replace(/\r/g, '').split(/[\n\f]/)) {
    const line = source.trim();
    if (!line) {
      close();
      continue;
    }
    if (NOISE.some((re) => re.test(line))) continue;
    const columns = /\S {3,}\S/.test(line);
    // Amendment notes after a title ("(alterado pela Portaria…)") do not stop it being a title.
    const title = line.replace(/ {2,}/g, ' ').replace(/\s*\((nova|alterad|inserid|inclu|renumerad|reda|revogad|vide)[^)]*\)?.*$/i, '');
    const heading = HEADING.test(title) && !/\.{4,}/.test(line);
    if (heading) {
      close();
      blocks.push({ type: 'h', text: line.replace(/ {2,}/g, ' ') });
    } else if (columns && !STARTS.test(line)) {
      if (open?.type !== 'table') {
        close();
        open = { type: 'table', text: source.replace(/\s+$/, '') };
      } else open.text += `\n${source.replace(/\s+$/, '')}`;
    } else if (!open || open.type !== 'p' || STARTS.test(line)) {
      close();
      open = { type: 'p', text: line.replace(/ {2,}/g, ' ') };
    } else {
      open.text = open.text.endsWith('-') && /^[a-zà-ú]/.test(line) ? open.text + line : `${open.text} ${line}`;
    }
  }
  close();
  return blocks;
}

/**
 * Table of contents. Documents made of annexes list the first of each annex; the others list the
 * last occurrence of each section number (the first is usually the printed summary).
 */
export function contents(blocks) {
  const headings = blocks.map((b, index) => ({ type: b.type, text: b.text, index })).filter((b) => b.type === 'h');
  const annex = headings.filter((h) => h.text.startsWith('ANEXO'));
  const seen = new Map();
  if (annex.length >= 5) {
    for (const h of annex) {
      const key = h.text.split(' ').slice(0, 3).join(' ');
      if (!seen.has(key)) seen.set(key, h);
    }
  } else {
    for (const h of headings) seen.set(h.text.split(' ')[0], h);
  }
  return [...seen.values()].sort((a, b) => a.index - b.index).map(({ text, index }) => ({ text, index }));
}
