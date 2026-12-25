import { Language } from './language';

describe('Language across tabs', () => {
  const key = 'cala.language';
  let original: string;
  beforeEach(() => {
    original = document.documentElement.lang;
  });
  afterEach(() => {
    document.documentElement.lang = original;
  });

  it('applies the latest stored language without writing it back', () => {
    const read = spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    const write = spyOn(Storage.prototype, 'setItem');
    const lang = new Language();
    read.and.returnValue('es');
    lang.sync(new StorageEvent('storage', { key: 'cala.theme' }));
    expect(lang.es()).toBeFalse();
    lang.sync(new StorageEvent('storage', { key, newValue: 'en' }));
    expect(lang.es()).toBeTrue();
    expect(document.documentElement.lang).toBe('es');
    read.and.returnValue(null);
    lang.sync(new StorageEvent('storage'));
    expect(document.documentElement.lang).toBe('en');
    expect(write).not.toHaveBeenCalled();
  });

  it('keeps a local choice when storage is blocked', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('Unavailable');
    spyOn(Storage.prototype, 'setItem').and.throwError('Unavailable');
    const lang = new Language();
    lang.set(true);
    lang.restore();
    expect(lang.text('English', 'Español')).toBe('Español');
    expect(document.documentElement.lang).toBe('es');
  });
});
