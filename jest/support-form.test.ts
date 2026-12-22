import { TestBed } from '@angular/core/testing';
import { SupportForm } from '../src/app/support-form';

describe('Mochi support form', () => {
  function setup() {
    const fixture = TestBed.createComponent(SupportForm);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const submitted = jest.fn();
    form.submitted.subscribe(submitted);
    return { fixture, form, submitted };
  }

  it('shows required errors on submit and focuses the first invalid field', () => {
    const { fixture, form, submitted } = setup();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('.error')).toBeNull();
    form.submit();
    fixture.detectChanges();
    expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3);
    expect(document.activeElement?.id).toBe('support-name');
    expect(submitted).not.toHaveBeenCalled();
  });

  it('rejects whitespace, malformed email, and invalid optional phone numbers', () => {
    const { form, submitted } = setup();
    form.form.setValue({
      name: '  ',
      email: 'invalid',
      phone: 'abc',
      description: '  ',
    });
    form.submit();
    for (const field of form.fields)
      expect(form.form.controls[field].invalid).toBe(true);
    expect(submitted).not.toHaveBeenCalled();
  });

  it.each(['', '+1 (202) 555-0123'])(
    'accepts a valid request with phone "%s"',
    (phone) => {
      const { form } = setup();
      form.form.setValue({
        name: 'Sam',
        phone,
        email: 'sam@example.com',
        description: 'When is check-in?',
      });
      expect(form.form.valid).toBe(true);
    },
  );
});
