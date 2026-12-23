import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { Page } from './pages';
import { Session } from './session';

describe('Homepage banner', () => {
  async function render(narrow: boolean, reduced: boolean) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: Page }]),
        { provide: Session, useValue: { user: () => null } },
      ],
    });
    const media = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query) => {
      const matches = query.includes('reduced-motion') ? reduced : narrow;
      return media(matches ? 'all' : 'not all');
    });
    const fixture = await RouterTestingHarness.create('/');
    fixture.detectChanges();
    const root: HTMLElement = fixture.routeNativeElement!;
    return {
      fixture,
      video: root.querySelector('video')!,
      button: root.querySelector<HTMLButtonElement>('button.motion')!,
    };
  }

  it('offers manual playback on small screens with reduced motion', async () => {
    const { video, button } = await render(true, true);
    expect(video.poster).toContain('coast-tall.jpg');
    expect(video.src).toContain('coast-tall.mp4');
    expect(video.autoplay).toBeFalse();
    const play = spyOn(video, 'play').and.resolveTo();
    button.click();
    expect(play).toHaveBeenCalled();
  });

  it('loops silently and offers a pause action on wide screens', async () => {
    const { fixture, video, button } = await render(false, false);
    expect(video.src).toContain('coast-wide.mp4');
    expect(
      video.autoplay && video.loop && video.muted && video.playsInline,
    ).toBeTrue();
    spyOnProperty(video, 'paused').and.returnValue(false);
    const pause = spyOn(video, 'pause');
    video.dispatchEvent(new Event('playing'));
    fixture.detectChanges();
    expect(button.getAttribute('aria-label')).toContain('Pause');
    button.click();
    expect(pause).toHaveBeenCalled();
  });
});
