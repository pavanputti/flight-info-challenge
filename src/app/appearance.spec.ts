import { Appearance } from './appearance';

describe('Appearance', () => {
  const root = document.documentElement;
  let original: string | undefined;
  beforeEach(() => {
    original = root.dataset['theme'];
  });
  afterEach(() => {
    if (original) root.dataset['theme'] = original;
    else delete root.dataset['theme'];
  });

  it('defaults to Light when preferences are missing or invalid', () => {
    const read = spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    expect(new Appearance().choice()).toBe('light');
    read.and.returnValue('bad value');
    expect(new Appearance().choice()).toBe('light');
  });

  it('honors a saved System preference', () => {
    spyOn(Storage.prototype, 'getItem').and.returnValue('system');
    expect(new Appearance().choice()).toBe('system');
    expect(root.dataset['theme']).toBe('system');
  });

  it('writes the explicit choice and restores it on startup', () => {
    const write = spyOn(Storage.prototype, 'setItem');
    const read = spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    new Appearance().select('dark');
    expect(write).toHaveBeenCalledWith('cala.theme', 'dark');
    read.and.returnValue('dark');
    expect(new Appearance().choice()).toBe('dark');
    expect(root.dataset['theme']).toBe('dark');
  });

  it('still switches appearance when browser storage is unavailable', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('Unavailable');
    spyOn(Storage.prototype, 'setItem').and.throwError('Unavailable');
    const appearance = new Appearance();
    expect(appearance.choice()).toBe('light');
    appearance.select('dark');
    expect(root.dataset['theme']).toBe('dark');
  });
});
