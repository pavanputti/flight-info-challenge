import { requireGuest } from './session';
import { Routes } from '@angular/router';
import { Login } from './login';
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Sign in | Cala' },
  {
    path: 'flight',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Flight details | Cala',
  },
  { path: '**', redirectTo: 'login' },
];
