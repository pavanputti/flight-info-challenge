import { Language } from './language';
import { TestBed } from '@angular/core/testing';
import { FlightImport } from './flight-import';

describe('Flight upload feedback', () => {
  it('identifies unsupported formats in both languages and clears errors on retry', async () => {
    const fixture = TestBed.createComponent(FlightImport);
    const upload = fixture.componentInstance;
    const original = TestBed.inject(Language).es();
    const prefill = jasmine.createSpy('prefill');
    upload.prefill.subscribe(prefill);
    const read = async (name: string, body: string) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([body], name));
      await upload.read(transfer.files);
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('[role="status"]').textContent;
    };
    try {
      TestBed.inject(Language).es.set(false);
      for (const name of [
        'test.csv',
        'photo.gif',
        'report.pdf.exe',
        'noextension',
      ]) {
        const message = await read(name, 'Flight DL 204');
        expect(message).toContain('Unsupported file type');
        expect(message).toContain('PDF, DOCX, TXT, JPG, JPEG, PNG or WebP');
      }
      expect(await read('empty.txt', '')).toContain('file is empty');
      expect(await read('broken.pdf', 'not a PDF')).toContain(
        'wrong extension',
      );
      expect(await read('note.txt', 'Hello')).toContain(
        'No flight details found',
      );
      TestBed.inject(Language).es.set(true);
      expect(await read('ticket.xls', 'Flight DL 204')).toContain(
        'Tipo de archivo no admitido',
      );
      expect(prefill).not.toHaveBeenCalled();
      await read('ticket.TXT', 'Flight DL 204');
      expect(upload.error()).toBe('');
      expect(prefill).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ flightNumber: 'DL 204' }),
      );
    } finally {
      TestBed.inject(Language).es.set(original);
    }
  });
});
