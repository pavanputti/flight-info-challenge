import { extractFlight } from './confirmation';

async function recognize(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const { createWorker, OEM } = (await import('tesseract.js')).default;
  signal.throwIfAborted();
  const worker = await createWorker(['eng', 'spa'], OEM.LSTM_ONLY, {
    workerPath: '/reader/worker.min.js',
    langPath: '/reader',
    corePath: '/reader/tesseract-core-lstm.wasm.js',
    workerBlobURL: false,
  });
  const stop = () => void worker.terminate();
  signal.addEventListener('abort', stop, { once: true });
  try {
    signal.throwIfAborted();
    return (await worker.recognize(canvas)).data.text;
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
  }
}

async function readPdf(file: File, signal: AbortSignal) {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = '/reader/pdf.worker.min.mjs';
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    maxImageSize: 20000000,
  });
  try {
    const doc = await task.promise;
    let text = '';
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let part = content.items
        .map((item) =>
          'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '',
        )
        .join('');
      if (!/\b(arriv\w*|llegada|flight|vuelo)\b/i.test(part)) {
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(3, 2000 / Math.max(base.width, base.height)),
        });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        part += '\n' + (await recognize(canvas, signal));
      }
      text += '\n' + part;
      page.cleanup();
    }
    return text;
  } finally {
    await task.destroy();
  }
}

async function readWord(file: File) {
  const { unzipSync, strFromU8 } = await import('fflate');
  const path = 'word/document.xml';
  const entry = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => f.name === path && f.originalSize < 4000000,
  })[path];
  if (!entry) throw new Error('invalid');
  const xml = new DOMParser().parseFromString(
    strFromU8(entry),
    'application/xml',
  );
  return Array.from(
    xml.getElementsByTagNameNS('*', 'p'),
    (p) => p.textContent,
  ).join('\n');
}

export async function readConfirmation(file: File, signal: AbortSignal) {
  const ext = /\.(pdf|docx|txt|jpg|jpeg|png|webp)$/i
    .exec(file.name)?.[1]
    .toLowerCase();
  if (!ext) throw new Error('unsupported');
  if (!file.size) throw new Error('blank');
  if (file.size > 10 * 1024 * 1024) throw new Error('size');

  // A renamed file can bypass the picker's extension filter.
  const header = String.fromCharCode(
    ...new Uint8Array(await file.slice(0, 1024).arrayBuffer()),
  );
  const matches: Record<string, boolean> = {
    pdf: header.includes('%PDF-'),
    docx: header.startsWith('PK\x03\x04'),
    txt: !header.includes('\x00') && !header.startsWith('%PDF-'),
    jpg: header.startsWith('\xff\xd8\xff'),
    jpeg: header.startsWith('\xff\xd8\xff'),
    png: header.startsWith('\x89PNG\r\n\x1a\n'),
    webp: header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP',
  };
  if (!matches[ext]) throw new Error('invalid');
  let text: string;
  if (ext === 'pdf') text = await readPdf(file, signal);
  else if (ext === 'txt') text = await file.text();
  else if (ext === 'docx') text = await readWord(file);
  else {
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(2, 2400 / Math.max(image.width, image.height));
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    text = await recognize(canvas, signal);
  }
  signal.throwIfAborted();
  const result = extractFlight(text.slice(0, 100000));
  if (!Object.keys(result).length) throw new Error('empty');
  return result;
}
