import { readConfirmation } from './read-confirmation';

describe('Local confirmation import', () => {
  it('reads a synthetic screenshot without uploading it', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 950;
    canvas.height = 250;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 950, 250);
    ctx.fillStyle = 'black';
    ctx.font = '40px Arial';
    ctx.fillText('Flight: DL 204', 40, 75);
    ctx.fillText('Arrival: January 21, 2030 6:20 PM', 40, 155);
    const image = await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!)),
    );
    const result = await readConfirmation(
      new File([image], 'ticket.png', { type: 'image/png' }),
      new AbortController().signal,
    );
    expect(result.flightNumber).toBe('DL 204');
    expect(result.arrivalTime).toBe('18:20');
  }, 30000);

  it('rejects files above the size limit before reading them', async () => {
    const file = new File(['abc'], 'ticket.pdf');
    Object.defineProperty(file, 'size', { value: 11 * 1024 * 1024 });
    await expectAsync(
      readConfirmation(file, new AbortController().signal),
    ).toBeRejectedWithError('size');
  });
});

describe('Document formats', () => {
  it('reads a Word paragraph', async () => {
    const { zipSync, strToU8 } = await import('fflate');
    const doc = zipSync({
      'word/document.xml': strToU8(
        '<w:document xmlns:w="urn:word"><w:p><w:r><w:t>Flight AA 120</w:t></w:r></w:p></w:document>',
      ),
    });
    const result = await readConfirmation(
      new File([doc], 'ticket.docx'),
      new AbortController().signal,
    );
    expect(result.flightNumber).toBe('AA 120');
  });
  it('reads selectable text from a PDF', async () => {
    const stream =
      'BT /F1 16 Tf 30 700 Td (Flight UA 234 Arrival 2030-04-20 15:30) Tj ET';
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
    ];
    let pdf = '%PDF-1.4\n';
    let xref = 'xref\n0 6\n0000000000 65535 f \n';
    objects.forEach((obj, i) => {
      xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
      pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
    });
    pdf +=
      xref +
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
      pdf.length +
      '\n%%EOF';
    const result = await readConfirmation(
      new File([pdf], 'flight.pdf'),
      new AbortController().signal,
    );
    expect(result.flightNumber).toBe('UA 234');
    expect(result.arrivalTime).toBe('15:30');
  }, 15000);
});
