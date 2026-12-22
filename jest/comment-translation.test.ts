import { TestBed } from '@angular/core/testing';
import { CommentTranslation } from '../src/app/comment-translation';

describe('Comment translation', () => {
  afterEach(() => Reflect.deleteProperty(window, 'Translator'));
  it('defaults to Spanish, requires opt-in, and drops stale translations', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({
        translate: async () => 'Necesito una cuna.',
        destroy: jest.fn(),
      });
    Object.defineProperty(window, 'Translator', {
      configurable: true,
      value: { create },
    });
    const fixture = TestBed.createComponent(CommentTranslation);
    const source = 'I need a crib.';
    fixture.componentRef.setInput('original', source);
    fixture.detectChanges();
    const translation = fixture.componentInstance;
    await translation.translate();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ sourceLanguage: 'en', targetLanguage: 'es' }),
    );
    expect(translation.forSubmission(source)).toBe(source);
    translation.include.set(true);
    expect(translation.forSubmission(source)).toBe(
      source + '\n\nTraducción al español: Necesito una cuna.',
    );
    fixture.componentRef.setInput('original', 'No crib needed.');
    fixture.detectChanges();
    expect(translation.draft()).toBe('');
    expect(translation.include()).toBe(false);
  });
  it('keeps the original available without a translation engine', async () => {
    const fixture = TestBed.createComponent(CommentTranslation);
    fixture.componentRef.setInput('original', 'Hola');
    fixture.detectChanges();
    const translation = fixture.componentInstance;
    translation.target = 'en';
    await translation.translate();
    expect(translation.failed()).toBe(true);
    expect(translation.forSubmission('Hola')).toBe('Hola');
  });
});
