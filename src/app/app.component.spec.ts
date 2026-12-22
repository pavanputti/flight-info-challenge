import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from './session';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  it('places routed content inside the main landmark', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { user: () => null, authenticated: async () => false },
        },
      ],
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('main router-outlet'),
    ).toBeTruthy();
  });
});
