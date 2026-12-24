import { TestBed } from '@angular/core/testing';
import { ProfileName } from '../src/app/profile-name';
import { Session } from '../src/app/session';
jest.mock('../src/app/session', () => ({ Session: class {} }));

describe('Profile name', () => {
  const session = { user: () => ({ displayName: 'Alex' }), rename: jest.fn() };
  let editor: ProfileName;
  beforeEach(() => {
    jest.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: Session, useValue: session }],
    });
    editor = TestBed.createComponent(ProfileName).componentInstance;
    editor.toggle(true);
  });
  it('discards a canceled draft', () => {
    editor.name = 'Draft';
    editor.toggle(false);
    expect(editor.name).toBe('Alex');
    expect(session.rename).not.toHaveBeenCalled();
  });
  it('validates and saves a trimmed name', async () => {
    editor.name = '123';
    await editor.save();
    expect(session.rename).not.toHaveBeenCalled();
    editor.name = '  María  ';
    await editor.save();
    expect(session.rename).toHaveBeenCalledWith('María');
    expect(editor.saved()).toBe(true);
    expect(editor.editing()).toBe(false);
  });
  it('keeps the draft open when saving fails', async () => {
    session.rename.mockRejectedValueOnce(new Error());
    await editor.save();
    expect(editor.error()).toBeTruthy();
    expect(editor.editing()).toBe(true);
  });
});
